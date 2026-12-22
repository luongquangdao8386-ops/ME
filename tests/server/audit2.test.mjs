// d4.57 (M&E – Rà soát phiên 2): thiết bị, khu vực, cửa đọc cho Checksheet/ISO — mỗi lỗi một nhóm test tái hiện.
// F1 ghép phiếu với ngày kế hoạch (feed.maintenance, Kế hoạch năm, lịch tháng in) · E1 mã để trống khi sửa · E2 thiết bị đã lưu trữ / Ngừng sử dụng
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { freshServer, ownerClient, uuid, OWNER_PIN } from '../helpers.mjs';
import { yearModel, compareBaseline } from '../../js/mtyear-model.js';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600)); return r; };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const T = (s) => s + ':00+07:00';

function setup(opts = {}) {
  const env = freshServer({ approval: false, ...opts });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01', name_zh: '空压机01' }));
  return { env, c, eq };
}
const eqRow = (env, id) => env.rows('Equipment').find((e) => e.equipment_id === id);
const row = (sheet, n, values) => ({ sheet, row_number: n, values });
function preview(c, key, rows) {
  const batch = uuid();
  const r = c.write('import.preview', { import_batch_id: batch, template_key: key, chunk_index: 0, chunk_count: 1, total_rows: rows.length, source_sha256: sha(JSON.stringify(rows) + Math.random()), rows });
  r.batch = batch;
  return r;
}
const commit = (c, r) => c.call('import.commit', { import_batch_id: r.batch }, { operation_id: uuid(), reauth_token: c.reauth() });

/* ---------------- F1: ghép phiếu với ngày kế hoạch ---------------- */

/** Hai ngày kế hoạch trong tháng 3/2027 (05 và 19); chỉ ngày 19 có phiếu, đã làm xong đúng hạn */
function twoDates() {
  const ctx = setup({ now: T('2027-04-10T10:00') });
  const { env, eq } = ctx;
  env.g.adminCreateFeedKey();
  const base = { dataset_epoch: env.props.getProperty('DATASET_EPOCH'), record_version: 1, created_at: T('2026-12-20T09:00'), updated_at: T('2026-12-20T09:00') };
  const plan = uuid(), w1 = uuid();
  env.g.withWriteLock_(() => {
    env.g.insertRows_('MaintenancePlans', [{ ...base, plan_id: plan, plan_code: 'KH-0001', equipment_id: eq, title_vi: 'BD máy nén', interval_type: 'DATES', interval_value: '', anchor_date: '2027-03-05', plan_dates: '2027-03-05,2027-03-19', active: true }]);
    env.g.insertRows_('WorkOrders', [{ ...base, work_order_id: w1, work_order_code: 'BT-2703-001', plan_id: plan, equipment_id: eq, due_date: '2027-03-19', status: 'COMPLETED', end_at: T('2027-03-19T15:00') }]);
  });
  env.g.dbReset_();
  return { ...ctx, base, plan, w1 };
}
const feed = (env, extra) => env.post({ api_contract_version: '1.0', action: 'feed.maintenance', payload: { key: env.props.getProperty('FEED_KEY_CS'), ...extra }, device_id: uuid(), app_version: '1.0.0-d1.1' });

test('F1a feed.maintenance: ngày không có phiếu không lấy mất phiếu đúng ngày của lần sau trong cùng tháng', () => {
  const { env, plan } = twoDates();
  const p = ok(feed(env, { year: 2027 })).data.plans.find((x) => x.plan_id === plan);
  assert.deepEqual(Array.from(p.occurrences, (o) => `${o.date}:${o.status}`), ['2027-03-05:MISSED', '2027-03-19:DONE']);
});

test('F1b feed.maintenance: cùng một ngày có phiếu đã hủy và phiếu làm lại → tính phiếu làm lại', () => {
  const { env, plan, base, eq } = twoDates();
  env.g.withWriteLock_(() => {
    env.g.insertRows_('WorkOrders', [
      { ...base, work_order_id: uuid(), work_order_code: 'BT-2703-002', plan_id: plan, equipment_id: eq, due_date: '2027-03-05', status: 'CANCELLED' },
      { ...base, work_order_id: uuid(), work_order_code: 'BT-2703-003', plan_id: plan, equipment_id: eq, due_date: '2027-03-05', status: 'COMPLETED', end_at: T('2027-03-05T10:00') }]);
  });
  env.g.dbReset_();
  const p = ok(feed(env, { year: 2027 })).data.plans.find((x) => x.plan_id === plan);
  assert.equal(p.occurrences.find((o) => o.date === '2027-03-05' && !o.extra).status, 'DONE');
});

const E1 = [{ equipment_id: 'E1', equipment_code: 'TB-0001' }];
const P1 = { plan_id: 'P1', plan_code: 'KH-0001', equipment_id: 'E1', interval_type: 'DATES', plan_dates: '2027-03-05,2027-03-19', active: true, created_at: '2026-12-01T00:00:00+07:00' };
const W = (id, due, status, end) => ({ work_order_id: id, plan_id: 'P1', due_date: due, status, end_at: end });

test('F1c Kế hoạch năm (app): cùng quy tắc với cửa đọc — đúng ngày trước, cùng tháng sau; phiếu hủy không che phiếu làm lại', () => {
  const m = (workOrders) => yearModel({ year: 2027, today: '2027-04-10', equipment: E1, lookups: [], plans: [P1], workOrders }).groups[0].rows[0].months[2];
  assert.deepEqual(m([W('W1', '2027-03-19', 'COMPLETED', '2027-03-19T15:00:00+07:00')]).map((e) => `${e.date}:${e.st}`), ['2027-03-05:missed', '2027-03-19:done']);
  const r = m([W('W2', '2027-03-05', 'CANCELLED'), W('W3', '2027-03-05', 'COMPLETED', '2027-03-05T09:00:00+07:00'), W('W1', '2027-03-19', 'COMPLETED', '2027-03-19T15:00:00+07:00')]);
  assert.equal(r.find((e) => e.date === '2027-03-05' && !e.extra).st, 'done');
});

test('F1d Đối chiếu bản đã duyệt: ngày bỏ sót không lấy phiếu của lần sau trong tháng', () => {
  const now = yearModel({ year: 2027, today: '2027-04-10', equipment: E1, lookups: [], plans: [{ ...P1, plan_dates: '2027-03-19' }], workOrders: [W('W1', '2027-03-19', 'COMPLETED', '2027-03-19T15:00:00+07:00')] });
  const snap = { groups: [{ rows: [{ kind: 'PLAN', ref_id: 'P1', dates: ['2027-03-05', '2027-03-19'] }] }] };
  const cmp = compareBaseline(snap, now, '2027-04-10');
  assert.deepEqual(cmp.entries.map((e) => `${e.base}:${e.st}`), ['2027-03-05:missed', '2027-03-19:done']);
  assert.equal(cmp.extra, 0);
});

test('F1e Lịch bảo trì tháng (in): số phiếu nằm đúng dòng ngày của nó', () => {
  const { env, c, eq, plan } = twoDates();
  const id = uuid();
  ok(c.write('annual_plan.save', { annual_plan_id: id, year: 2027, snapshot: { year: 2027, groups: [{ key: 'x', name_vi: 'Máy nén khí', rows: [
    { kind: 'PLAN', ref_id: plan, equipment_id: eq, equipment_code: 'TB-0001', equipment_vi: 'Máy nén khí 01', title_vi: 'BD máy nén', code: 'KH-0001', cycle: '', dates: ['2027-03-05', '2027-03-19'], est: [] }] }] } }));
  ok(c.call('annual_plan.pdf', { annual_plan_id: id, part: 'MONTH', month: 3 }));
  const d = [...env.drive._docs.values()].pop();
  const t = d.body.children.filter((x) => x.kind === 'table').find((x) => x.rows[0].cells[0].getText().startsWith('Ngày'));
  const cells = (i) => Array.from(t.rows[i].cells, (x) => x.getText());
  assert.equal(cells(1)[8], '☐', 'ngày 05/03 chưa có phiếu');
  assert.equal(cells(1)[10], '', 'không ghi "dời sang 19/03"');
  assert.equal(cells(2)[8], 'BT-2703-001\n✓ 19/03');
});

/* ---------------- E1: mã để trống khi sửa ---------------- */

test('E1a sửa hồ sơ với ô mã để trống: giữ mã đang dán tem, không lặng lẽ cấp mã mới (thiết bị, vật tư, tủ, lộ, khu vực, nhà cung cấp)', () => {
  const { env, c, eq } = setup();
  const before = eqRow(env, eq).equipment_code;
  ok(c.write('equipment.edit', { equipment_id: eq, equipment_code: '', model: 'GA-37' }, { expected_version: 1 }));
  assert.equal(eqRow(env, eq).equipment_code, before);
  assert.equal(eqRow(env, eq).model, 'GA-37');
  assert.equal(env.rows('QrRegistry').find((q) => q.entity_id === eq).code, before);
  const m = uuid();
  ok(c.write('material.create', { material_id: m, name_vi: 'Vòng bi', base_unit: 'cái' }));
  ok(c.write('material.edit', { material_id: m, material_code: '  ', model: '6205' }, { expected_version: 1 }));
  assert.equal(env.rows('Materials')[0].material_code, 'VT-0001');
  const pn = uuid(), ci = uuid();
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ tổng', panel_type: 'DISTRIBUTION_BOARD' }));
  ok(c.write('circuit.edit', { entity: 'CIRCUIT', circuit_id: ci, name_vi: 'Lộ 1', panel_id: pn }));
  const pc = env.rows('Panels')[0].panel_code, cc = env.rows('Circuits')[0].circuit_code;
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, panel_code: '', rated_current: 100 }, { expected_version: 1 }));
  ok(c.write('circuit.edit', { entity: 'CIRCUIT', circuit_id: ci, circuit_code: '', voltage: 380 }, { expected_version: 1 }));
  assert.equal(env.rows('Panels')[0].panel_code, pc);
  assert.equal(env.rows('Circuits')[0].circuit_code, cc);
  const lo = uuid(), ve = uuid();
  ok(c.write('location.edit', { location_id: lo, name_vi: 'Khu A' }));
  ok(c.write('location.edit', { location_id: lo, location_code: '', name_vi: 'Khu A1' }, { expected_version: 1 }));
  ok(c.write('vendor.edit', { vendor_id: ve, name: 'NCC' }));
  ok(c.write('vendor.edit', { vendor_id: ve, vendor_code: '', phone: '1' }, { expected_version: 1 }));
  assert.equal(env.rows('Locations').find((l) => l.location_id === lo).name_vi, 'Khu A1');
});

test('E1b nhập Excel sửa thiết bị, cột mã để trống: giữ mã cũ', () => {
  const { env, c, eq } = setup();
  const code = eqRow(env, eq).equipment_code;
  const r = ok(preview(c, 'equipment', [row('equipment', 3, { equipment_id: eq, equipment_code: '', name_vi: 'Máy nén khí 01', model: 'GA-55', record_version: 1 })]));
  assert.equal(r.data.status, 'READY', JSON.stringify(r.data.errors));
  assert.equal(commit(c, r).data.status, 'COMMITTED');
  assert.equal(eqRow(env, eq).model, 'GA-55');
  assert.equal(eqRow(env, eq).equipment_code, code);
});

/* ---------------- E2: thiết bị đã lưu trữ / trạng thái Ngừng sử dụng ---------------- */

test('E2a thiết bị đã lưu trữ không sửa được (phải Dùng lại trước), không thành "Đang chạy" mà vẫn lưu trữ', () => {
  const { env, c, eq } = setup();
  ok(c.write('equipment.archive', { equipment_id: eq, reason: 'Thanh lý' }, { expected_version: 1 }));
  const r = c.write('equipment.edit', { equipment_id: eq, status: 'RUNNING' }, { expected_version: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'VALIDATION_ERROR');
  assert.equal(eqRow(env, eq).status, 'RETIRED');
  ok(c.write('equipment.unarchive', { equipment_id: eq, status: 'RUNNING', reason: 'Dùng lại' }, { expected_version: 2 }));
  ok(c.write('equipment.edit', { equipment_id: eq, model: 'X' }, { expected_version: 3 }));
});

test('E2b "Ngừng sử dụng" chỉ đặt bằng Lưu trữ (có lý do): sửa/thêm/nhập Excel không đặt được, tránh máy ngừng mà vẫn sinh phiếu', () => {
  const { env, c, eq } = setup();
  let r = c.write('equipment.edit', { equipment_id: eq, status: 'RETIRED' }, { expected_version: 1 });
  assert.deepEqual(r.errors && r.errors.map((e) => `${e.field}:${e.code}`), ['status:INVALID_VALUE']);
  r = c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy cũ', status: 'RETIRED' });
  assert.deepEqual(r.errors && r.errors.map((e) => `${e.field}:${e.code}`), ['status:INVALID_VALUE']);
  const p = ok(preview(c, 'equipment', [row('equipment', 3, { name_vi: 'Máy cũ 2', status: 'RETIRED' }), row('equipment', 4, { equipment_id: eq, name_vi: 'Máy nén khí 01', status: '', record_version: 1 })]));
  assert.deepEqual(p.data.errors.map((e) => `${e.row}:${e.field}:${e.code}`).sort(), ['3:status:INVALID_VALUE', '4:status:REQUIRED'], 'báo ngay lúc xem trước');
  // Dữ liệu cũ đã lỡ đặt RETIRED (không lưu trữ): vẫn sửa được phần khác, đổi lại trạng thái được
  env.g.withWriteLock_(() => { const cur = env.g.findOne_('Equipment', 'equipment_id', eq); env.g.writeCells_('Equipment', cur.__row, { status: 'RETIRED' }); });
  env.g.dbReset_();
  ok(c.write('equipment.edit', { equipment_id: eq, model: 'GA', status: 'RETIRED' }, { expected_version: 1 }));
  ok(c.write('equipment.edit', { equipment_id: eq, status: 'STOPPED' }, { expected_version: 2 }));
});

/* ---------------- E3: sửa hồ sơ đang trỏ tới mục đã ngừng dùng / đã lưu trữ ---------------- */

const ver = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id).record_version;

test('E3a thiết bị đã lưu trữ: vẫn ngừng được yêu cầu kiểm định và kế hoạch bảo trì của nó (không thì nhắc hạn mãi); không bật lại được', () => {
  const { env, c, eq } = setup();
  const ty = uuid(), rq = uuid(), plan = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: ty, code: 'KD1', name_vi: 'Kiểm định' }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, equipment_id: eq, inspection_type_id: ty }));
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD', interval_type: 'MONTH', interval_value: 1, anchor_date: env.g.addDaysIso_(env.g.todayVN_(), 60) }));
  ok(c.call('equipment.archive', { equipment_id: eq, reason: 'hỏng' }, { operation_id: uuid(), expected_version: ver(env, 'Equipment', 'equipment_id', eq), reauth_token: c.reauth() }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, active: false, reason: 'máy đã bỏ' }, { expected_version: 1 }));
  assert.equal(env.rows('InspectionRequirements')[0].active, false);
  ok(c.write('maintenance.plan.edit', { plan_id: plan, active: false, reason: 'máy đã bỏ' }, { expected_version: ver(env, 'MaintenancePlans', 'plan_id', plan) }));
  assert.equal(env.rows('MaintenancePlans')[0].active, false);
  assert.equal(c.write('inspection.requirement.edit', { requirement_id: rq, active: true }, { expected_version: 2 }).errors[0].field, 'equipment_id');
  assert.equal(c.write('maintenance.plan.edit', { plan_id: plan, active: true }, { expected_version: ver(env, 'MaintenancePlans', 'plan_id', plan) }).errors[0].field, 'equipment_id');
  assert.equal(c.write('inspection.requirement.edit', { requirement_id: uuid(), equipment_id: eq, inspection_type_id: ty }).ok, false, 'không lập mới cho máy đã lưu trữ');
});

test('E3b loại kiểm định đã ngừng dùng: yêu cầu đang có vẫn sửa được; không chọn mới được', () => {
  const { env, c, eq } = setup();
  const ty = uuid(), rq = uuid(), lo = uuid();
  ok(c.write('location.edit', { location_id: lo, name_vi: 'Khu A' }));
  ok(c.write('inspection.type.edit', { inspection_type_id: ty, code: 'KD1', name_vi: 'Kiểm định' }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, equipment_id: eq, inspection_type_id: ty }));
  ok(c.write('inspection.type.edit', { inspection_type_id: ty, active: false }, { expected_version: 1 }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, inspection_type_id: ty, obligation_status: 'VOLUNTARY' }, { expected_version: 1 }));
  assert.equal(env.rows('InspectionRequirements')[0].obligation_status, 'VOLUNTARY');
  assert.equal(c.write('inspection.requirement.edit', { requirement_id: uuid(), location_id: lo, inspection_type_id: ty }).ok, false);
});

test('E3c tủ điện, phụ tải nối thiết bị đã lưu trữ: sửa phần khác vẫn lưu được, mối nối giữ nguyên', () => {
  const { env, c, eq } = setup();
  const eq2 = uuid(), pn = uuid(), ci = uuid(), ld = uuid(), pn2 = uuid();
  ok(c.write('equipment.create', { equipment_id: eq2, name_vi: 'Bơm' }));
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ 1', panel_type: 'DISTRIBUTION_BOARD', equipment_id: eq }));
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn2, name_vi: 'Tủ 2', panel_type: 'DISTRIBUTION_BOARD' }));
  ok(c.write('circuit.edit', { entity: 'CIRCUIT', circuit_id: ci, name_vi: 'Lộ 1', panel_id: pn }));
  ok(c.write('circuit.edit', { entity: 'LOAD', load_link_id: ld, circuit_id: ci, equipment_id: eq2, supply_role: 'PRIMARY', rated_load_kw: 5 }));
  for (const e of [eq, eq2]) ok(c.call('equipment.archive', { equipment_id: e, reason: 'hỏng' }, { operation_id: uuid(), expected_version: ver(env, 'Equipment', 'equipment_id', e), reauth_token: c.reauth() }));
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, equipment_id: eq, rated_current: 100 }, { expected_version: ver(env, 'Panels', 'panel_id', pn) }));
  assert.deepEqual([env.rows('Panels')[0].rated_current, env.rows('Panels')[0].equipment_id], [100, eq]);
  ok(c.write('circuit.edit', { entity: 'LOAD', load_link_id: ld, circuit_id: ci, equipment_id: eq2, downstream_panel_id: '', supply_role: 'PRIMARY', rated_load_kw: 7.5 }, { expected_version: 1 }));
  assert.equal(env.rows('CircuitLoads')[0].rated_load_kw, 7.5);
  assert.equal(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn2, equipment_id: eq2 }, { expected_version: 1 }).ok, false, 'không nối mới');
});

test('E3d thông số dùng khóa / đơn vị đã ngừng: sửa giá trị vẫn lưu được, giữ nhãn, đơn vị và thứ tự; người làm đã khóa không chặn sửa kế hoạch', () => {
  const { env, c, eq } = setup();
  const k = uuid(), u = uuid(), sp = uuid();
  ok(c.write('lookup.edit', { value_id: k, group_key: 'SPEC_KEY', code: 'loai_dau', name_vi: 'Loại dầu', name_zh: '油品' }));
  ok(c.write('lookup.edit', { value_id: u, group_key: 'UNIT', code: 'mbar', name_vi: 'mbar' }));
  ok(c.write('equipment.spec.edit', { spec_id: sp, equipment_id: eq, spec_key: 'loai_dau', value_num: 5, unit: 'mbar', sort_order: 37 }));
  ok(c.write('lookup.edit', { value_id: k, active: false }, { expected_version: 1 }));
  ok(c.write('lookup.edit', { value_id: u, active: false }, { expected_version: 1 }));
  ok(c.write('equipment.spec.edit', { spec_id: sp, spec_key: 'loai_dau', value_num: 6, unit: 'mbar' }, { expected_version: 1 }));
  const s = env.rows('EquipmentSpecs')[0];
  assert.deepEqual([s.value_num, s.unit, s.label_vi, s.label_zh, s.sort_order], [6, 'mbar', 'Loại dầu', '油品', 37]);
  assert.equal(c.write('equipment.spec.edit', { spec_id: uuid(), equipment_id: eq, spec_key: 'loai_dau', value_num: 1, unit: '' }).ok, false);
  assert.equal(c.write('equipment.spec.edit', { spec_id: sp, spec_key: 'weight', value_num: 6, unit: 'mbar' }, { expected_version: 2 }).ok, false);
  // Người làm mặc định bị khóa tài khoản
  const nv = uuid(), plan = uuid();
  ok(c.call('user.create', { user_id: nv, employee_code: 'KT-9', display_name: 'KT 9', role_level: 2, subroles: ['KY_THUAT'] }, { operation_id: uuid(), expected_version: 0, reauth_token: c.reauth() }));
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD', interval_type: 'MONTH', interval_value: 1, anchor_date: env.g.addDaysIso_(env.g.todayVN_(), 60), assignee_user_id: nv }));
  env.g.withWriteLock_(() => { const x = env.g.findOne_('Users', 'user_id', nv); env.g.writeCells_('Users', x.__row, { active: false }); });
  env.g.cache_().remove('users:dir'); env.g.dbReset_();
  ok(c.write('maintenance.plan.edit', { plan_id: plan, title_vi: 'BD tháng', assignee_user_id: nv }, { expected_version: 1 }));
  assert.equal(c.write('maintenance.plan.edit', { plan_id: uuid(), equipment_id: eq, title_vi: 'BD 2', interval_type: 'MONTH', interval_value: 1, anchor_date: env.g.addDaysIso_(env.g.todayVN_(), 60), assignee_user_id: nv }).ok, false);
});
