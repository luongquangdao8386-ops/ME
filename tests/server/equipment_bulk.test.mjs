import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid } from '../helpers.mjs';

const item = (extra = {}) => ({ equipment_id: uuid(), name_vi: 'Máy nén khí', ...extra });

test('equipment.createMany: nhiều máy một lượt — mã tự cấp liên tiếp, mã tay, QR từng máy, một dòng nhật ký, đồng bộ đủ', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const boot = c.call('sync.bootstrap', {});
  const cursor = Number(boot.data.sync_cursor);
  // Mã tay TB-0002 nằm giữa: mã tự cấp phải bỏ qua TB-0002
  const items = [item({ name_vi: 'Bơm 1', model: 'P-100', manufacture_year: 2020, install_date: '2024-05-01', criticality: 'HIGH' }),
    item({ name_vi: 'Bơm 2', equipment_code: 'tb-0002' }), item({ name_zh: '空压机', status: 'STANDBY' }), item({ name_vi: 'Quạt' })];
  const r = c.write('equipment.createMany', { items });
  assert.equal(r.ok, true, JSON.stringify(r));
  const rows = env.rows('Equipment');
  assert.equal(rows.length, 4);
  const codes = items.map((it) => rows.find((x) => x.equipment_id === it.equipment_id).equipment_code);
  assert.deepEqual(codes, ['TB-0001', 'TB-0002', 'TB-0003', 'TB-0004']);
  const first = rows.find((x) => x.equipment_id === items[0].equipment_id);
  assert.equal(first.model, 'P-100');
  assert.equal(first.manufacture_year, 2020);
  assert.equal(first.install_date, '2024-05-01');
  assert.equal(first.status, 'RUNNING');
  assert.equal(rows.find((x) => x.equipment_id === items[2].equipment_id).status, 'STANDBY');
  assert.equal(env.rows('QrRegistry').length, 4);
  assert.equal(r.data.items.length, 4);
  assert.ok(r.data.items.every((x) => x.qr_key && x.record_version === 1));
  const audits = env.rows('AuditLogs').filter((x) => x.action === 'equipment.createMany');
  assert.equal(audits.length, 1);
  const ch = c.call('sync.changes', { cursor });
  assert.equal(ch.data.changes.filter((x) => x.entity_type === 'EQUIPMENT').length, 4);
  // Lần sau tự cấp tiếp TB-0005
  const r2 = c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy 5' });
  assert.equal(r2.data.display_code, 'TB-0005');
});

test('equipment.createMany: lỗi theo dòng → không ghi máy nào; gửi lại cùng ID báo ID_EXISTS; giới hạn 50; quyền như Thêm', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const bad = c.write('equipment.createMany', { items: [item(), item({ name_vi: '', install_date: '31/02/2026' }), item({ equipment_code: 'X1' }), item({ equipment_code: 'x1' })] });
  assert.equal(bad.code, 'VALIDATION_ERROR');
  const by = bad.errors.map((e) => `${e.row}:${e.field}:${e.code}`);
  assert.ok(by.includes('1:name:REQUIRED_ONE_LANGUAGE'), by.join(' '));
  assert.ok(by.includes('1:install_date:INVALID_DATE'), by.join(' '));
  assert.ok(by.includes('3:equipment_code:CODE_DUPLICATE'), by.join(' '));
  assert.equal(env.rows('Equipment').length, 0);
  // Khu vực không có (dưới khóa) → lỗi đúng dòng, không ghi
  const ref = c.write('equipment.createMany', { items: [item(), item({ location_id: uuid() })] });
  assert.equal(ref.code, 'VALIDATION_ERROR');
  assert.equal(ref.errors[0].row, 1);
  assert.equal(ref.errors[0].field, 'location_id');
  assert.equal(env.rows('Equipment').length, 0);
  // Ghi xong rồi gửi lại cùng ID (app mất phản hồi, bấm Lưu lần nữa) → mọi dòng ID_EXISTS
  const its = [item(), item({ equipment_code: 'MNK-01' })];
  assert.equal(c.write('equipment.createMany', { items: its }).ok, true);
  const again = c.write('equipment.createMany', { items: its });
  assert.equal(again.code, 'VALIDATION_ERROR');
  assert.ok(again.errors.some((e) => e.code === 'ID_EXISTS'));
  // Mã tay trùng máy đã có
  const dup = c.write('equipment.createMany', { items: [item({ equipment_code: 'MNK-01' })] });
  assert.equal(dup.errors[0].code, 'CODE_DUPLICATE');
  const many = c.write('equipment.createMany', { items: Array.from({ length: 51 }, () => item()) });
  assert.equal(many.errors[0].code, 'BULK_TOO_LARGE');
  assert.equal(env.rows('Equipment').length, 2);
  const kt = userClient(env, 'KT-01', 2, '246813', 'KY_THUAT');
  assert.equal(kt.write('equipment.createMany', { items: [item()] }).code, 'FORBIDDEN');
});

test('equipment.createMany: 50 máy một lượt, dịch tên cùng một hạn giờ (hết giờ → chờ dịch nền)', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const items = Array.from({ length: 50 }, (_, i) => item({ name_vi: 'Máy số ' + (i + 1) }));
  const r = c.write('equipment.createMany', { items });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const rows = env.rows('Equipment');
  assert.equal(rows.length, 50);
  assert.ok(rows.every((x) => x.i18n_meta && x.i18n_meta.name && ['MACHINE', 'PENDING', 'GLOSSARY'].includes(x.i18n_meta.name.state)));
  assert.equal(new Set(rows.map((x) => x.equipment_code)).size, 50);
});
