// d4.27: lưu trữ theo năm — chuyển nhật ký, thao tác, dòng nhập Excel cũ sang tệp lưu trữ (Backups/LuuTru); sao lưu trước;
// chạy theo bước; chỉ Quản trị, PIN; chỉ năm đã kết thúc từ 01/02 năm sau.
// Tách điện nước – Phiên 2 (d4.46): bỏ các bước chỉ số, ảnh chỉ số, sheet Tổng kết/Cân bằng (điện nước chuyển sang app Checksheet);
// chỉ số còn trong sheet MeterReadings (dữ liệu thử) không bị đụng tới.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };

/** Hôm nay 05/02/2027. Dữ liệu cũ chèn thẳng: nhật ký, thao tác, lô nhập 2026; một chỉ số + ảnh chỉ số 2026 (dữ liệu thử điện nước) */
function setup() {
  const env = freshServer({ now: '2027-02-05T22:00:00+07:00' });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const c3 = userClient(env, 'U-C3', 3, '694127');
  const g = env.g;
  g.dbReset_();
  g.withWriteLock_(() => {
    const rid = uuid();
    g.insertRows_('MeterReadings', [{ reading_id: rid, meter_id: uuid(), measured_at: '2026-11-10T08:00:00+07:00', cumulative_value: 1000 }]);
    g.insertRows_('Documents', [{ document_id: uuid(), entity_type: 'METER_READING', entity_id: rid, kind: 'PHOTO_METER', drive_file_id: 'f_x', title_vi: 'Ảnh', active: true, created_at: '2026-11-10T08:00:00+07:00' }]);
    g.insertRows_('AuditLogs', [1, 2, 3].map((i) => ({ audit_id: uuid(), occurred_at: `2026-06-0${i}T09:00:00+07:00`, user_id: 'x', action: 'equipment.edit' })));
    g.insertRows_('Operations', [
      { operation_id: uuid(), received_at: '2026-05-01T09:00:00+07:00', state: 'COMMITTED', action: 'equipment.edit' },
      { operation_id: uuid(), received_at: '2026-05-02T09:00:00+07:00', state: 'PREPARED', action: 'equipment.edit' }
    ]);
    const b1 = uuid(), b2 = uuid();
    g.insertRows_('ImportBatches', [
      { import_batch_id: b1, module: 'equipment', imported_at: '2026-04-01T09:00:00+07:00', status: 'COMMITTED' },
      { import_batch_id: b2, module: 'equipment', imported_at: '2026-04-02T09:00:00+07:00', status: 'PENDING_APPROVAL' }
    ]);
    g.insertRows_('ImportRows', [
      { import_row_id: uuid(), import_batch_id: b1, row_number: 2 }, { import_row_id: uuid(), import_batch_id: b1, row_number: 3 },
      { import_row_id: uuid(), import_batch_id: b2, row_number: 2 }
    ]);
  });
  g.dbReset_();
  return { env, c, c3 };
}

const runAll = (c) => {
  let r;
  for (let i = 0; i < 30; i++) {
    r = ok(c.call('archive.step', {})).data.run;
    if (r.phase === 'DONE' || r.phase === 'FAILED') return r;
  }
  return r;
};

test('xem trước: năm 2026 chọn được từ 01/02/2027, đếm dòng sẽ chuyển (nhật ký, thao tác, dòng nhập); chỉ Quản trị; bắt đầu cần PIN; năm chưa tới hạn bị chặn', () => {
  const { env, c, c3 } = setup();
  const v = ok(c.call('archive.view', {})).data;
  assert.equal(v.years.length, 1);
  const y = v.years[0];
  assert.equal(y.year, 2026);
  assert.equal(y.allowed, true);
  assert.deepEqual(Object.keys(y.counts).sort(), ['AuditLogs', 'ImportRows', 'Operations'], 'không còn chỉ số/ảnh chỉ số');
  assert.equal(y.counts.Operations, 1, 'thao tác PREPARED giữ lại');
  assert.equal(y.counts.ImportRows, 2, 'chỉ lô đã xong');
  assert.ok(y.counts.AuditLogs >= 3);
  assert.equal(c3.call('archive.view', {}).code, 'FORBIDDEN');
  assert.equal(c.write('archive.start', { year: 2026 }).code, 'REAUTH_REQUIRED');
  assert.equal(c.write('archive.start', { year: 2027 }, { reauth_token: c.reauth() }).code, 'VALIDATION_ERROR', 'năm chưa kết thúc');
  env.clock.offset = Date.parse('2027-01-20T10:00:00+07:00') - Date.now(); env.g.dbReset_();
  const r = c.write('archive.start', { year: 2026 }, { reauth_token: c.reauth() });
  assert.equal(r.code, 'VALIDATION_ERROR');
  assert.equal(r.errors[0].code, 'ARCHIVE_TOO_EARLY');
});

test('chạy: sao lưu trước, chép sang tệp lưu trữ từng bảng rồi xóa khỏi bảng chính; không có Tổng kết/Cân bằng; chỉ số không bị đụng; không chạy lại cùng năm', () => {
  const { env, c } = setup();
  ok(c.write('archive.start', { year: 2026 }, { reauth_token: c.reauth() }));
  const run = runAll(c);
  assert.equal(run.phase, 'DONE', JSON.stringify(run));
  assert.deepEqual(run.phases, ['BACKUP', 'AUDIT', 'OPERATIONS', 'IMPORT_ROWS', 'DONE']);
  assert.deepEqual(run.moved, { AuditLogs: run.moved.AuditLogs, Operations: 1, ImportRows: 2 });
  assert.ok(run.backup_ref, 'đã sao lưu trước');
  assert.equal(env.g.readState_().map.last_backup_status, 'VERIFIED');
  // Bảng chính
  assert.equal(env.rows('MeterReadings').length, 1, 'chỉ số không bị chuyển');
  assert.equal(env.rows('Documents').filter((d) => d.entity_type === 'METER_READING').length, 1, 'ảnh chỉ số không bị chuyển');
  assert.equal(env.rows('Operations').filter((o) => String(o.received_at) < '2027').length, 1, 'PREPARED giữ lại');
  assert.equal(env.rows('ImportRows').length, 1);
  assert.equal(env.rows('AuditLogs').filter((x) => String(x.occurred_at) < '2027').length, 0);
  // Tệp lưu trữ
  const book = env.g.SpreadsheetApp.openById(run.file_url.split('/d/')[1].split('/')[0]);
  const names = book.getSheets().map((s) => s.getName());
  for (const n of ['AuditLogs', 'Operations', 'ImportRows', 'Thông tin · 信息']) assert.ok(names.includes(n), n + ' trong ' + names.join(','));
  for (const n of ['Tổng kết · 总结', 'Cân bằng · 平衡', 'MeterReadings', 'Documents']) assert.ok(!names.includes(n), 'không còn ' + n);
  assert.equal(book.getSheetByName('ImportRows').getLastRow(), 3, 'tiêu đề + 2 dòng');
  const files = [...env.drive._files.values()].filter((f) => f.id === book.getId());
  const folder = env.drive._folders.get(files[0].parent);
  assert.equal(folder.name, 'LuuTru');
  const v = ok(c.call('archive.view', {})).data;
  assert.equal(v.years.length, 0);
  assert.equal(v.archives[0].year, 2026);
  assert.ok(v.archives[0].file_url.startsWith('https://docs.google.com/spreadsheets/d/'));
  const again = c.write('archive.start', { year: 2026 }, { reauth_token: c.reauth() });
  assert.equal(again.errors[0].code, 'ARCHIVE_DONE');
  assert.ok(env.rows('AuditLogs').some((x) => x.action === 'archive.done'));
});

test('lượt dở từ bản cũ (≤ d4.45) đang ở bước điện nước đã bỏ (READINGS): đi tiếp từ bước nhật ký và xong', () => {
  const { env, c } = setup();
  ok(c.write('archive.start', { year: 2026 }, { reauth_token: c.reauth() }));
  const g = env.g;
  g.dbReset_();
  // Lượt cũ đã sao lưu, đã có tệp lưu trữ, đang chuyển chỉ số
  const cur = JSON.parse(g.readState_().map.archive_run);
  assert.equal(cur.phase, 'BACKUP');
  Object.assign(cur, { phase: 'READINGS', file_id: g.SpreadsheetApp.create('ME_LuuTru_2026').getId(), backup_ref: 'x', moved: { MeterReadings: 0 } });
  g.withWriteLock_(() => g.stateWrite_(g.readState_(), { archive_run: ['STRING', JSON.stringify(cur)] }, cur.by));
  g.cache_().remove('sys:state');
  g.dbReset_();
  const run = runAll(c);
  assert.equal(run.phase, 'DONE', JSON.stringify(run));
  assert.equal(run.moved.ImportRows, 2);
  assert.equal(env.rows('MeterReadings').length, 1);
});
