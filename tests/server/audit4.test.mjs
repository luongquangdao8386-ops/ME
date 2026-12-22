// Rà soát lượt 2026-12, phiên 4: kiểm định, hợp đồng thuê ngoài, nhập/xuất Excel (LO_TRINH_RA_SOAT.md) — mỗi test dựng lại một lỗi đã gặp
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { freshServer, ownerClient, userClient, addUser, uuid, OWNER_PIN } from '../helpers.mjs';

function setup(opt = {}) {
  const env = freshServer({ approval: false, ...opt });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = (name, extra = {}) => { const id = uuid(); const r = c.write('equipment.create', { equipment_id: id, name_vi: name, ...extra }); assert.equal(r.ok, true, JSON.stringify(r)); return id; };
  return { env, c, eq };
}
const row = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };

/* ---------------- Kiểm định ---------------- */

function setupReq() {
  const x = setup();
  const eqId = x.eq('Bình khí nén'), type = uuid(), req = uuid();
  ok(x.c.write('inspection.type.edit', { inspection_type_id: type, code: 'AP_LUC', name_vi: 'Kiểm định bình chịu áp lực' }));
  ok(x.c.write('inspection.requirement.edit', { requirement_id: req, equipment_id: eqId, inspection_type_id: type }));
  const submit = (extra) => { const id = uuid(); ok(x.c.write('inspection.submit', { inspection_id: id, requirement_id: req, inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30', result: 'PASS', ...extra })); return id; };
  const status = () => x.c.call('inspection.view', { requirement_id: req }).data.requirements[0].record_status;
  return { ...x, eqId, type, req, submit, status };
}

test('D1: thu hồi chứng nhận nhập nhầm ngày kiểm định rồi nộp lại đúng ngày (sớm hơn) → bản đúng thành hiện hành, hết "Đã thu hồi"', () => {
  const { env, c, req, submit, status } = setupReq();
  submit({ inspection_date: '2027-10-01', valid_from: '2027-10-01', valid_to: '2028-09-30' }); // gõ nhầm năm
  const r0 = row(env, 'InspectionRequirements', 'requirement_id', req);
  ok(c.write('inspection.revoke', { requirement_id: req, op: 'REVOKE', reason: 'Nhập nhầm năm' }, { expected_version: r0.record_version, reauth_token: c.reauth() }));
  assert.equal(status(), 'REVOKED');
  const good = submit({ inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30' });
  const r = row(env, 'InspectionRequirements', 'requirement_id', req);
  assert.equal(r.current_inspection_id, good, 'chứng nhận đúng thành hiện hành');
  assert.equal(r.current_due_date, '2027-09-30');
  assert.equal(row(env, 'Inspections', 'inspection_id', good).status, 'APPROVED');
  assert.equal(status(), 'VALID');
});

test('D2: kiểm định không đạt, sửa rồi kiểm lại đạt cùng ngày → trạng thái theo lần kiểm sau cùng', () => {
  const { env, submit, status } = setupReq();
  submit({ result: 'FAIL', inspection_date: '2026-10-08', valid_from: '', valid_to: '' });
  assert.equal(status(), 'FAILED');
  env.clock.offset += 3600000;
  submit({ result: 'PASS', inspection_date: '2026-10-08', valid_from: '2026-10-08', valid_to: '2027-10-07' });
  assert.equal(status(), 'VALID');
});

/* ---------------- Hợp đồng ---------------- */

function setupCo() {
  const x = setup();
  const e1 = x.eq('Điều hòa trung tâm'), e2 = x.eq('Máy làm lạnh nước');
  const id = uuid(), ce1 = uuid(), ce2 = uuid(), s1 = uuid(), s2 = uuid();
  ok(x.c.write('contract.create', {
    contract_id: id, title_vi: 'Bảo trì điều hòa', start_date: '2026-01-01', end_date: '2026-12-31', renewal_notice_date: '2026-11-30', value: 1000,
    equipment: [{ contract_equipment_id: ce1, equipment_id: e1, service_vi: 'Vệ sinh', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-11-15' },
      { contract_equipment_id: ce2, equipment_id: e2, service_vi: 'Vệ sinh', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-12-15' }],
    services: [{ service_id: s1, contract_equipment_id: ce1, due_date: '2026-11-15' }, { service_id: s2, contract_equipment_id: ce2, due_date: '2026-12-15' }]
  }));
  const ver = (cid = id) => row(x.env, 'Contracts', 'contract_id', cid).record_version;
  const open = () => x.env.rows('ContractServices').filter((s) => !s.archived_at && !s.performed_at);
  return { ...x, e1, e2, id, ce1, ce2, s1, s2, ver, open };
}

test('D3: máy trong hợp đồng đã lưu trữ → vẫn sửa được dịch vụ, chu kỳ của dòng đó (không báo "không tìm thấy" cả hợp đồng)', () => {
  const { env, c, id, e1, ce1, ver } = setupCo();
  ok(c.write('equipment.archive', { equipment_id: e1, reason: 'Thanh lý' }, { expected_version: row(env, 'Equipment', 'equipment_id', e1).record_version, reauth_token: c.reauth() }));
  const r = c.write('contract.edit', { contract_id: id, equipment: [{ contract_equipment_id: ce1, service_vi: 'Vệ sinh lần cuối', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-11-15' }] }, { expected_version: ver() });
  ok(r);
  assert.equal(row(env, 'ContractEquipment', 'contract_equipment_id', ce1).service_vi, 'Vệ sinh lần cuối');
});

test('D4: bỏ thiết bị khỏi hợp đồng → dịch vụ dự kiến chưa làm của máy đó bỏ theo (không quá hạn mãi trên lịch); lần đã làm giữ lại', () => {
  const { env, c, id, ce1, s1, s2, ver, open } = setupCo();
  const done = uuid();
  ok(c.write('contract.service.record', { service_id: done, contract_id: id, contract_equipment_id: ce1, performed_at: '2026-08-15', result_vi: 'Đã vệ sinh' }));
  ok(c.write('contract.edit', { contract_id: id, equipment: [{ contract_equipment_id: ce1, remove: true }] }, { expected_version: ver() }));
  assert.deepEqual(Array.from(open(), (s) => s.service_id), [s2]);
  assert.ok(row(env, 'ContractServices', 'service_id', s1).archived_at);
  assert.equal(row(env, 'ContractServices', 'service_id', done).archived_at, '');
});

test('D5: đổi "Ngày dịch vụ tiếp theo" của máy trong hợp đồng → dòng dịch vụ dự kiến (lịch, trang chủ) đổi theo; làm xong rồi đặt ngày mới → có dòng dự kiến mới', () => {
  const { env, c, id, ce1, s1, ver, open } = setupCo();
  const edit = (next) => ok(c.write('contract.edit', { contract_id: id, equipment: [{ contract_equipment_id: ce1, service_vi: 'Vệ sinh', interval_type: 'MONTH', interval_value: 3, next_service_date: next }] }, { expected_version: ver() }));
  const dates = () => Array.from(open().filter((s) => s.contract_equipment_id === ce1), (s) => s.due_date);
  edit('2026-11-20');
  assert.deepEqual(dates(), ['2026-11-20'], 'dời ngày: không để lại dòng quá hạn ngày cũ');
  ok(c.write('contract.service.record', { service_id: s1, performed_at: '2026-11-20', result_vi: 'Xong' }, { expected_version: row(env, 'ContractServices', 'service_id', s1).record_version }));
  assert.deepEqual(dates(), []);
  edit('2027-02-20');
  assert.deepEqual(dates(), ['2027-02-20']);
  edit('2027-02-20');
  assert.deepEqual(dates(), ['2027-02-20'], 'lưu lại không thêm dòng trùng');
  edit('');
  assert.deepEqual(dates(), []);
});

test('D6: gia hạn trước hạn → dịch vụ dự kiến chưa làm chuyển sang phiên mới (phiên cũ hết hiệu lực không ghi được kết quả); lần đã làm giữ ở phiên cũ', () => {
  const { env, c, id, ce1, s1, s2, e2, ver } = setupCo();
  ok(c.write('contract.service.record', { service_id: s1, performed_at: '2026-10-05', result_vi: 'Xong' }, { expected_version: 1 }));
  const d = uuid();
  ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: id, start_date: '2027-01-01', end_date: '2027-12-31' }));
  ok(c.write('contract.renewal.submit', { contract_id: d }, { expected_version: ver(d) }));
  assert.equal(row(env, 'Contracts', 'contract_id', d).lifecycle_status, 'ACTIVE');
  const sv = row(env, 'ContractServices', 'service_id', s2);
  assert.equal(sv.contract_id, d);
  assert.equal(row(env, 'ContractEquipment', 'contract_equipment_id', sv.contract_equipment_id).contract_id, d);
  assert.equal(row(env, 'ContractEquipment', 'contract_equipment_id', sv.contract_equipment_id).equipment_id, e2);
  assert.equal(row(env, 'ContractServices', 'service_id', s1).contract_id, id);
  assert.equal(row(env, 'ContractServices', 'service_id', s1).contract_equipment_id, ce1);
  ok(c.write('contract.service.record', { service_id: s2, performed_at: '2026-12-15', result_vi: 'Xong' }, { expected_version: sv.record_version }));
});

test('D7: ghi dịch vụ lúc mất mạng, trong lúc đó hợp đồng đã gia hạn / dòng dự kiến đã bị bỏ → kết quả không mất, không nằm ở dòng ẩn', () => {
  const { env, c, id, ce1, s1, ver } = setupCo();
  // Dòng dự kiến bị bỏ trong lúc máy khác ghi ngoại tuyến; người dùng chọn "Sửa tiếp trên bản máy chủ"
  ok(c.write('contract.edit', { contract_id: id, services: [{ service_id: s1, remove: true }] }, { expected_version: ver() }));
  ok(c.write('contract.service.record', { service_id: s1, performed_at: '2026-11-15', result_vi: 'Đã làm' }, { expected_version: row(env, 'ContractServices', 'service_id', s1).record_version }));
  assert.equal(row(env, 'ContractServices', 'service_id', s1).archived_at, '', 'kết quả phải hiện lại');
  // Lần ghi mới gắn phiên cũ (đã thay bằng phiên gia hạn) → vào phiên hiện hành của cùng hợp đồng
  const d = uuid(), nw = uuid();
  ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: id, end_date: '2027-12-31' }));
  ok(c.write('contract.renewal.submit', { contract_id: d }, { expected_version: ver(d) }));
  ok(c.write('contract.service.record', { service_id: nw, contract_id: id, contract_equipment_id: ce1, performed_at: '2026-10-06', result_vi: 'Đã xử lý rò gas' }));
  const s = row(env, 'ContractServices', 'service_id', nw);
  assert.equal(s.contract_id, d);
  assert.equal(row(env, 'ContractEquipment', 'contract_equipment_id', s.contract_equipment_id).contract_id, d);
});

test('D7b: phiên cũ đã lưu trữ mà dự thảo gia hạn vẫn được duyệt → tem QR cũ mở được phiên mới', () => {
  const { env, c, id, ver } = setupCo();
  const key = env.rows('QrRegistry').find((q) => q.entity_id === id).qr_key;
  const d = uuid();
  ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: id, end_date: '2027-12-31' }));
  ok(c.write('contract.archive', { contract_id: id, reason: 'Hết hạn' }, { expected_version: ver(), reauth_token: c.reauth() }));
  ok(c.write('contract.renewal.submit', { contract_id: d }, { expected_version: ver(d) }));
  const r = ok(c.call('qr.resolve', { qr_key: key }));
  assert.equal(r.data.entity_id, d);
  assert.equal(r.data.qr_state, 'OK');
});

test('D7c: gia hạn khi lần dịch vụ của phiên cũ đã làm → phiên mới không nhắc lại đúng ngày đã làm; thêm máy mới bằng ngày riêng thì có dòng dự kiến', () => {
  const { env, c, id, e1, e2, s1, ver, open } = setupCo();
  ok(c.write('contract.service.record', { service_id: s1, performed_at: '2026-10-05', result_vi: 'Xong' }, { expected_version: 1 }));
  const d = uuid();
  ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: id, start_date: '2027-01-01', end_date: '2027-12-31' }));
  const ce = (e) => env.rows('ContractEquipment').find((x) => x.contract_id === d && x.equipment_id === e);
  // Dự thảo: dời lịch máy 2 sang ngày mới
  ok(c.write('contract.edit', { contract_id: d, equipment: [{ contract_equipment_id: ce(e2).contract_equipment_id, next_service_date: '2027-01-20' }] }, { expected_version: ver(d) }));
  assert.equal(open().length, 1, 'dự thảo chưa có hiệu lực: chưa thêm dòng nhắc');
  ok(c.write('contract.renewal.submit', { contract_id: d }, { expected_version: ver(d) }));
  assert.equal(ce(e1).next_service_date, '');
  assert.deepEqual(Array.from(open(), (s) => [s.contract_id, s.contract_equipment_id, s.due_date]), [[d, ce(e2).contract_equipment_id, '2027-01-20']]);
});

test('D7d: hợp đồng đã kết thúc: dịch vụ dự kiến còn sót không tính là quá hạn trong báo cáo dịch vụ', () => {
  const { env, c, id, ver } = setupCo();
  ok(c.write('contract.close', { contract_id: id, lifecycle_status: 'ENDED', closed_reason_vi: 'Đổi nhà thầu' }, { expected_version: ver(), reauth_token: c.reauth() }));
  env.clock.offset += 120 * 86400000;
  const s = userClient(env, 'U-C3', 3, '694127');
  const r = ok(s.call('report.run', { code: 'RPT_CONTRACT_SERVICES', filters: { from: '2026-10-01', to: '2027-03-31' } }));
  assert.equal(r.data.rows.filter((x) => x.status === 'PLANNED').length, 0, JSON.stringify(r.data.rows));
});

/* ---------------- Excel ---------------- */

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function preview(cl, template, rows) {
  const batch = uuid();
  const r = cl.write('import.preview', { import_batch_id: batch, template_key: template, chunk_index: 0, chunk_count: 1, total_rows: rows.length, source_sha256: sha(batch), rows });
  r.batch = batch;
  return r;
}
const xl = (sheet, n, values) => ({ sheet, row_number: n, values });
const errsAt = (r, n) => Array.from(r.data.errors.filter((e) => e.row === n), (e) => `${e.field}:${e.code}`);
const commit = (c, batch) => c.write('import.commit', { import_batch_id: batch }, { reauth_token: c.reauth() });
/** Xuất rồi dựng lại dòng nhập từ tệp xuất */
function exported(c, key) {
  const d = ok(c.call('export.xlsx', { template_key: key })).data;
  const rows = [];
  d.sheets.forEach((s) => s.rows.forEach((line, i) => { const v = {}; s.keys.forEach((k, j) => { if (k !== 'i18n_machine_fields') v[k] = line[j]; }); rows.push(xl(s.name, i + 3, v)); }));
  return rows;
}

test('D8: Excel sửa dòng đang có mà đổi cột không đổi được (vật tư của liên kết, máy của kế hoạch…) → báo lỗi dòng, không báo "đã nhập" rồi lặng lẽ bỏ qua', () => {
  const { env, c, eq } = setup();
  const e1 = eq('Bơm nước');
  const mat = (n) => { const id = uuid(); ok(c.write('material.create', { material_id: id, name_vi: n, base_unit: 'cái', is_equipment_component: true })); return row(env, 'Materials', 'material_id', id); };
  const m1 = mat('Vòng bi 6204'), m2 = mat('Vòng bi 6205');
  ok(c.write('part.link', { equipment_part_id: uuid(), equipment_id: e1, material_id: m1.material_id, installed_qty: 2 }));
  const rows = exported(c, 'equipment_parts');
  rows[0].values.material_code = m2.material_code;
  const r = preview(c, 'equipment_parts', rows);
  assert.deepEqual(errsAt(r, 3), ['material_code:INVALID_VALUE']);
  // Không đổi mã thì vẫn sửa được số lượng
  rows[0].values.material_code = m1.material_code; rows[0].values.installed_qty = 4;
  const r2 = preview(c, 'equipment_parts', rows);
  assert.equal(r2.data.status, 'READY', JSON.stringify(r2.data.errors));
});

test('D9: người phụ trách đã ngừng tài khoản: xuất rồi nhập lại nguyên tệp không báo lỗi; gán mới cho người đã ngừng thì vẫn báo', () => {
  const { env, c, eq } = setup();
  const u = addUser(env, 'NV-OLD', 2, '583016', 'KY_THUAT');
  const e1 = eq('Bơm nước', { owner_user_id: u });
  eq('Quạt hút');
  const rn = env.g.findRowNums_('Users', 'user_id', u)[0];
  env.g.withWriteLock_(() => env.g.writeCells_('Users', rn, { active: false }));
  env.g.dbReset_(); env.g.cache_().remove('users:dir');
  const rows = exported(c, 'equipment');
  const k = rows.findIndex((r) => r.values.equipment_id === e1);
  assert.equal(rows[k].values.owner_code, 'NV-OLD');
  rows[k].values.name_vi = 'Bơm nước tầng 1';
  const r = preview(c, 'equipment', rows);
  assert.deepEqual(errsAt(r, rows[k].row_number), []);
  ok(commit(c, r.batch));
  assert.equal(row(env, 'Equipment', 'equipment_id', e1).name_vi, 'Bơm nước tầng 1');
  assert.equal(row(env, 'Equipment', 'equipment_id', e1).owner_user_id, u);
  const again = exported(c, 'equipment');
  again.forEach((x) => { x.values.owner_code = 'NV-OLD'; });
  const r2 = preview(c, 'equipment', again);
  assert.equal(r2.data.errors.length, 1);
  assert.equal(r2.data.errors[0].field, 'owner_code');
});

test('D10: đang nhập Excel mà máy chủ bận một dòng → dòng đó chờ ghi tiếp, không thành "lỗi" mất dòng', () => {
  const { env, c } = setup();
  const rows = [1, 2, 3].map((i) => xl('vendors', i + 2, { name: 'Nhà cung cấp ' + i }));
  const r = preview(c, 'vendors', rows);
  assert.equal(r.data.status, 'READY');
  // Dòng thứ hai: người khác giữ khóa ghi quá 10 giây
  const H = env.g.HANDLERS_, orig = H['vendor.edit'];
  let n = 0;
  H['vendor.edit'] = (ctx) => { if (++n === 2) throw env.g.apiError_('SERVER_BUSY'); return orig(ctx); };
  const r1 = commit(c, r.batch);
  H['vendor.edit'] = orig;
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(r1.data.failed, 0, JSON.stringify(r1.data.errors));
  let last = r1;
  for (let i = 0; i < 5 && last.data.remaining > 0; i++) last = ok(commit(c, r.batch));
  assert.equal(last.data.status, 'COMMITTED');
  assert.equal(env.rows('Vendors').length, 3);
});

test('D11: lô nhập xong còn dòng lỗi (Google lỗi tạm thời) → bấm Nhập dữ liệu lần nữa thì ghi lại đúng các dòng lỗi, không ghi trùng dòng đã xong', () => {
  const { env, c } = setup();
  const r = preview(c, 'vendors', [1, 2, 3].map((i) => xl('vendors', i + 2, { name: 'Nhà cung cấp ' + i })));
  const H = env.g.HANDLERS_, orig = H['vendor.edit'];
  let n = 0;
  H['vendor.edit'] = (ctx) => { if (++n === 2) throw new Error('Service Spreadsheets failed'); return orig(ctx); };
  const r1 = ok(commit(c, r.batch));
  H['vendor.edit'] = orig;
  assert.equal(r1.data.failed, 1);
  const r2 = ok(commit(c, r.batch));
  assert.equal(r2.data.status, 'COMMITTED', JSON.stringify(r2.data));
  assert.equal(env.rows('Vendors').length, 3);
});

test('D12: hai khu vực mới trong tệp là cha của nhau → hai dòng báo lỗi, lô dừng (không ghi tiếp mãi)', () => {
  const { env, c } = setup();
  const r = preview(c, 'locations', [xl('locations', 3, { location_code: 'KV-A', name_vi: 'A', parent_location_code: 'KV-B' }), xl('locations', 4, { location_code: 'KV-B', name_vi: 'B', parent_location_code: 'KV-A' }), xl('locations', 5, { location_code: 'KV-C', name_vi: 'C' })]);
  if (r.data.status === 'READY') {
    const r1 = ok(commit(c, r.batch));
    assert.equal(r1.data.remaining, 0, 'không còn dòng treo');
    assert.equal(r1.data.failed, 2);
    assert.equal(env.rows('Locations').length, 1);
  } else assert.equal(r.data.errors.length, 2);
});

test('D13: Excel xóa trống ô bắt buộc của dòng đang có → báo ngay ở bước xem trước, không để tới lúc ghi mới hỏng', () => {
  const { env, c, eq } = setup();
  ok(c.write('material.create', { material_id: uuid(), name_vi: 'Vòng bi', base_unit: 'cái' }));
  const m = exported(c, 'materials');
  m[0].values.base_unit = '';
  assert.deepEqual(errsAt(preview(c, 'materials', m), 3), ['base_unit:REQUIRED']);
  ok(c.write('contract.create', { contract_id: uuid(), title_vi: 'HĐ', end_date: '2026-12-31' }));
  const co = exported(c, 'contracts');
  co[0].values.end_date = '';
  assert.deepEqual(errsAt(preview(c, 'contracts', co), 3), ['end_date:REQUIRED']);
  // Kế hoạch theo ngày trong danh sách đổi sang theo tháng mà chưa ghi số tháng
  ok(c.write('maintenance.plan.edit', { plan_id: uuid(), equipment_id: eq('Bơm'), title_vi: 'Bảo dưỡng', interval_type: 'DATES', plan_dates: '2027-01-15,2027-07-15' }));
  const pl = exported(c, 'maintenance_plans').filter((x) => x.sheet === 'maintenance_plans');
  pl[0].values.interval_type = 'MONTH'; pl[0].values.plan_dates = '';
  assert.deepEqual(errsAt(preview(c, 'maintenance_plans', pl), 3), ['interval_value:REQUIRED']);
  pl[0].values.interval_type = '';
  assert.ok(errsAt(preview(c, 'maintenance_plans', pl), 3).includes('interval_type:REQUIRED'));
});

test('D13b: người phụ trách của kế hoạch, mẫu checklist đã ngừng dùng: xuất rồi nhập lại không báo lỗi', () => {
  const { env, c, eq } = setup();
  const u = addUser(env, 'NV-OLD', 2, '583016', 'KY_THUAT'), tpl = uuid(), plan = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Kiểm tra bơm', items: [{ label_vi: 'Xem rò rỉ' }] }));
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq('Bơm'), title_vi: 'Bảo dưỡng', interval_type: 'MONTH', interval_value: 3, anchor_date: '2027-01-15', checklist_template_id: tpl, assignee_user_id: u }));
  const rn = env.g.findRowNums_('Users', 'user_id', u)[0];
  const tn = env.g.findRowNums_('ChecklistTemplates', 'template_id', tpl);
  env.g.withWriteLock_(() => { env.g.writeCells_('Users', rn, { active: false }); tn.forEach((n) => env.g.writeCells_('ChecklistTemplates', n, { active: false })); });
  env.g.dbReset_(); env.g.cache_().remove('users:dir');
  const pl = exported(c, 'maintenance_plans').filter((x) => x.sheet === 'maintenance_plans');
  pl[0].values.title_vi = 'Bảo dưỡng quý';
  const r = preview(c, 'maintenance_plans', pl);
  assert.deepEqual(errsAt(r, 3), []);
  ok(commit(c, r.batch));
  const p = row(env, 'MaintenancePlans', 'plan_id', plan);
  assert.equal(p.title_vi, 'Bảo dưỡng quý');
  assert.equal(p.assignee_user_id, u);
  assert.equal(p.checklist_template_id, tpl);
});

test('D14: hợp đồng chưa nhập giá trị/hạn báo gia hạn: sửa tên bằng Excel không bị coi là đổi hạn, giá trị', () => {
  const { env, c } = setup({ approval: true });
  const hd = userClient(env, 'U-HD', 2, '583019', 'HD_KD');
  const id = uuid();
  ok(c.write('contract.create', { contract_id: id, title_vi: 'HĐ bảo trì', end_date: '2026-12-31' }));
  const rows = exported(c, 'contracts');
  rows[0].values.title_vi = 'HĐ bảo trì thang máy';
  const r = preview(hd, 'contracts', rows);
  assert.equal(r.data.status, 'READY', JSON.stringify(r.data.errors));
  assert.equal(r.data.sensitive, false);
});

test('D15: hợp đồng đang có dự thảo gia hạn: dòng thiết bị trong Excel ghi vào phiên đang hiệu lực, không vào dự thảo; xuất rồi nhập lại không lỗi', () => {
  const { env, c, id, eq } = setupCo();
  const d = uuid();
  ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: id, end_date: '2027-12-31' }));
  const rows = exported(c, 'contracts');
  rows[1].values.service_vi = 'Vệ sinh dàn nóng';
  const e3 = eq('Tháp giải nhiệt');
  rows.push(xl('contract_equipment', 9, { contract_key: 'HD-0001', equipment_code: row(env, 'Equipment', 'equipment_id', e3).equipment_code, service_vi: 'Vệ sinh tháp', next_service_date: '20/01/2027' }));
  const only = rows.filter((x) => x.sheet === 'contract_equipment');
  const r = preview(c, 'contracts', only);
  assert.equal(r.data.status, 'READY', JSON.stringify(r.data.errors));
  assert.equal(ok(commit(c, r.batch)).data.failed, 0);
  const ce = env.rows('ContractEquipment');
  assert.equal(ce.find((x) => x.equipment_id === e3).contract_id, id);
  assert.equal(row(env, 'ContractEquipment', 'contract_equipment_id', only[0].values.contract_equipment_id).service_vi, 'Vệ sinh dàn nóng');
  assert.equal(ce.filter((x) => x.contract_id === d).length, 2);
  // Máy nhập bằng Excel cũng có dòng nhắc dịch vụ như máy thêm trong app
  assert.equal(env.rows('ContractServices').filter((s) => s.due_date === '2027-01-20').length, 1);
});

test('D16: ghi xong dòng Excel mà chưa kịp đánh dấu (khóa ghi bận) → lượt sau nhận ra đã ghi, không báo lỗi, không ghi trùng', () => {
  const { env, c, id, eq } = setupCo();
  const e3 = eq('Tháp giải nhiệt');
  const r = preview(c, 'contracts', [xl('contract_equipment', 3, { contract_key: 'HD-0001', equipment_code: row(env, 'Equipment', 'equipment_id', e3).equipment_code, service_vi: 'Vệ sinh tháp' })]);
  const orig = env.g.withWriteLock_, H = env.g.HANDLERS_, edit = H['contract.edit'];
  let written = false;
  H['contract.edit'] = (ctx) => { const x = edit(ctx); written = true; return x; };
  env.g.withWriteLock_ = (fn) => { if (written) throw env.g.apiError_('SERVER_BUSY'); return orig(fn); };
  const r1 = commit(c, r.batch);
  env.g.withWriteLock_ = orig; H['contract.edit'] = edit;
  assert.equal(r1.ok, false);
  assert.equal(env.rows('ContractEquipment').filter((x) => x.equipment_id === e3).length, 1);
  const r2 = ok(commit(c, r.batch));
  assert.equal(r2.data.status, 'COMMITTED', JSON.stringify(r2.data.errors));
  assert.equal(env.rows('ContractEquipment').filter((x) => x.contract_id === id && x.equipment_id === e3).length, 1);
});

test('D17: lịch năm: dịch vụ dự kiến còn sót của hợp đồng đã kết thúc không hiện "chưa làm"; lần đã làm vẫn hiện', async () => {
  const { yearModel } = await import('../../js/mtyear-model.js');
  const run = (life) => yearModel({
    year: 2026, today: '2026-12-01', equipment: [{ equipment_id: 'E1', equipment_code: 'TB-0001', name_vi: 'Điều hòa' }], lookups: [], plans: [], workOrders: [], readings: [], requirements: [], inspections: [], inspectionTypes: [],
    contracts: [{ contract_id: 'C1', lifecycle_status: life }], contractEquipment: [{ contract_equipment_id: 'CE1', contract_id: 'C1', equipment_id: 'E1' }],
    services: [{ service_id: 'S1', contract_id: 'C1', contract_equipment_id: 'CE1', due_date: '2026-03-10', performed_at: '2026-03-10' }, { service_id: 'S2', contract_id: 'C1', contract_equipment_id: 'CE1', due_date: '2026-09-10' }]
  }).groups[0].rows[0].months.map((m) => m.map((e) => e.st)).flat();
  assert.deepEqual(run('ACTIVE'), ['done', 'missed']);
  assert.deepEqual(run('ENDED'), ['done']);
});

test('D18: báo cáo hợp đồng: "Hạn dịch vụ kế tiếp" không lấy ngày đã làm xong', () => {
  const { c, s1 } = setupCo();
  ok(c.write('contract.service.record', { service_id: s1, performed_at: '2026-10-05', result_vi: 'Xong' }, { expected_version: 1 }));
  const r = ok(c.call('report.run', { code: 'RPT_CONTRACTS', filters: {} }));
  assert.equal(r.data.rows[0].next_service_date, '2026-12-15');
});
