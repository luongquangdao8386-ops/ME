// d4.58 (M&E – Rà soát phiên 3): bảo trì, lịch theo năm, sửa chữa — mỗi lỗi một nhóm test tái hiện.
// B1 dời hạn phiếu sớm hơn · B2 ngừng/chạy lại, đổi chu kỳ sau khi làm sớm · B3 máy đã lưu trữ · B4 đồng hồ giờ thay mới · B5 xóa số giờ nhập sai · B6 phiếu sửa giữ người/mã đã ngừng
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, addUser, uuid, OWNER_PIN } from '../helpers.mjs';
import { yearModel } from '../../js/mtyear-model.js';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600)); return r; };
const T = (s) => s + ':00+07:00';

function setup(now = T('2026-12-08T09:00')) {
  const env = freshServer({ approval: false, now });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01', name_zh: '空压机01' }));
  env.setNow = (at) => { env.clock.offset = Date.parse(at) - Date.now(); };
  const kt = addUser(env, 'KT1', 2, '135790', 'KY_THUAT');
  return { env, c, eq, kt };
}
const rec = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
const wosOf = (env, plan) => env.rows('WorkOrders').filter((w) => w.plan_id === plan);
const openOf = (env, plan) => wosOf(env, plan).filter((w) => !['COMPLETED', 'CANCELLED'].includes(w.status));
const planOf = (env, plan) => rec(env, 'MaintenancePlans', 'plan_id', plan);

function newPlan({ c, eq }, extra) {
  const plan_id = uuid();
  ok(c.write('maintenance.plan.edit', { plan_id, equipment_id: eq, title_vi: 'Bảo dưỡng tháng', interval_type: 'MONTH', interval_value: 1, anchor_date: '2026-12-15', ...extra }));
  return plan_id;
}
const editPlan = ({ env, c }, plan_id, p) => ok(c.write('maintenance.plan.edit', { plan_id, ...p }, { expected_version: planOf(env, plan_id).record_version }));
/** Dời hạn phiếu đang mở (giao việc) */
function move({ env, c, kt }, plan, due) {
  const w = openOf(env, plan)[0];
  ok(c.write('maintenance.assign', { work_order_id: w.work_order_id, assignee_user_id: kt, due_date: due }, { expected_version: w.record_version }));
  return w.work_order_id;
}
/** Làm xong phiếu lúc at */
function finish({ env, c }, id, at, extra = {}) {
  env.setNow(at);
  const w = rec(env, 'WorkOrders', 'work_order_id', id);
  const r = ok(c.write('maintenance.execute', { work_order_id: id, start_at: at, end_at: at, overall_result: 'PASS', ...extra }, { expected_version: w.record_version }));
  return ok(c.write('maintenance.submit', { work_order_id: id }, { expected_version: r.record_version }));
}

/* ---------------- B1: dời hạn phiếu sớm hơn ---------------- */

test('B1a dời hạn phiếu sớm hơn lịch (15/12 → 10/12) rồi làm xong: không sinh lại phiếu 15/12, kỳ sau là 15/01', () => {
  const s = setup();
  const plan = newPlan(s);
  const id = move(s, plan, '2026-12-10');
  assert.equal(planOf(s.env, plan).next_due_date, '2026-12-10');
  finish(s, id, T('2026-12-10T10:00'));
  assert.deepEqual(openOf(s.env, plan).map((w) => w.due_date), []);
  assert.equal(planOf(s.env, plan).next_due_date, '2027-01-15');
  assert.equal(rec(s.env, 'WorkOrders', 'work_order_id', id).next_due_date, '2027-01-15');
});

test('B1b như trên nhưng hủy phiếu: bỏ qua đúng kỳ đó, không sinh lại', () => {
  const s = setup();
  const plan = newPlan(s);
  const id = move(s, plan, '2026-12-10');
  ok(s.c.write('maintenance.cancel', { work_order_id: id, reason: 'máy nghỉ' }, { expected_version: rec(s.env, 'WorkOrders', 'work_order_id', id).record_version }));
  assert.equal(planOf(s.env, plan).next_due_date, '2027-01-15');
});

test('B1c kế hoạch theo ngày KH năm: ngày cuối danh sách dời sớm hơn → xong là hết lịch; thêm ngày năm sau không đưa lại ngày đã làm', () => {
  const s = setup();
  const plan = newPlan(s, { interval_type: 'DATES', interval_value: '', anchor_date: undefined, plan_dates: '2026-12-15' });
  const id = move(s, plan, '2026-12-10');
  finish(s, id, T('2026-12-10T10:00'));
  assert.deepEqual(openOf(s.env, plan).map((w) => w.due_date), []);
  assert.ok(!planOf(s.env, plan).next_due_date, 'hết lịch');
  editPlan(s, plan, { plan_dates: '2026-12-15,2027-03-10' });
  assert.deepEqual(openOf(s.env, plan).map((w) => w.due_date), []);
  assert.equal(planOf(s.env, plan).next_due_date, '2027-03-10');
});

test('B1d dời hai lần (15/12 → 10/12 → 12/12) vẫn nhớ kỳ gốc; dời muộn hơn (20/12) thì kỳ sau vẫn 15/01', () => {
  const s = setup();
  const plan = newPlan(s);
  move(s, plan, '2026-12-10');
  const id = move(s, plan, '2026-12-12');
  finish(s, id, T('2026-12-12T10:00'));
  assert.equal(planOf(s.env, plan).next_due_date, '2027-01-15');
  const s2 = setup();
  const p2 = newPlan(s2);
  finish(s2, move(s2, p2, '2026-12-20'), T('2026-12-20T10:00'));
  assert.equal(planOf(s2.env, p2).next_due_date, '2027-01-15');
});

/* ---------------- B2: ngừng rồi chạy lại, đổi chu kỳ ---------------- */

test('B2a làm sớm phiếu 15/12 (xong 09/12), ngừng rồi chạy lại kế hoạch: không đưa lại ngày 15/12', () => {
  const s = setup();
  const plan = newPlan(s);
  finish(s, openOf(s.env, plan)[0].work_order_id, T('2026-12-09T10:00'));
  assert.equal(planOf(s.env, plan).next_due_date, '2027-01-15');
  editPlan(s, plan, { active: false, reason: 'tạm dừng' });
  const r = editPlan(s, plan, { active: true });
  assert.equal(r.data.generated_work_order, null);
  assert.equal(planOf(s.env, plan).next_due_date, '2027-01-15');
  assert.deepEqual(openOf(s.env, plan), []);
});

test('B2b đổi chu kỳ 1 → 2 tháng sau khi làm sớm: ngày kế là 15/02, không sinh lại 15/12', () => {
  const s = setup();
  const plan = newPlan(s);
  finish(s, openOf(s.env, plan)[0].work_order_id, T('2026-12-09T10:00'));
  editPlan(s, plan, { interval_value: 2 });
  assert.equal(planOf(s.env, plan).next_due_date, '2027-02-15');
  assert.deepEqual(openOf(s.env, plan), []);
  // Đặt lại ngày mốc mới từ hôm nay trở đi: theo đúng ngày mốc người dùng vừa chọn
  editPlan(s, plan, { anchor_date: '2026-12-30' });
  assert.equal(planOf(s.env, plan).next_due_date, '2026-12-30');
});

test('B2c sửa cả nhóm: ngừng rồi chạy lại không sinh lại kỳ đã làm', () => {
  const s = setup();
  const { env, c, eq } = s;
  const eq2 = uuid();
  ok(c.write('equipment.create', { equipment_id: eq2, name_vi: 'Máy nén khí 02' }));
  const gid = uuid();
  ok(c.write('maintenance.plan.group', { plan_group_id: gid, title_vi: 'BD nhóm', interval_type: 'MONTH', interval_value: 1, plans: [eq, eq2].map((e) => ({ plan_id: uuid(), equipment_id: e, anchor_date: '2026-12-15' })) }));
  const mine = () => env.rows('MaintenancePlans').filter((p) => p.plan_group_id === gid);
  const p1 = mine().find((p) => p.equipment_id === eq).plan_id;
  finish(s, openOf(env, p1)[0].work_order_id, T('2026-12-09T10:00'));
  const ge = (changes, reason) => ok(c.write('maintenance.plan.group_edit', { plan_group_id: gid, plan_ids: mine().map((p) => p.plan_id), versions: Object.fromEntries(mine().map((p) => [p.plan_id, p.record_version])), changes, reason }));
  ge({ active: false }, 'tạm dừng');
  const r = ge({ active: true });
  assert.deepEqual(Array.from(r.data.generated_work_orders), []);
  assert.equal(planOf(env, p1).next_due_date, '2027-01-15');
  assert.deepEqual(openOf(env, p1), []);
});

/* ---------------- B3: máy đã lưu trữ ---------------- */

test('B3 làm nốt phiếu của máy đã lưu trữ: không sinh phiếu kế tiếp cho máy đó', () => {
  const s = setup(T('2026-12-15T08:00'));
  const { env, c, eq } = s;
  const plan = newPlan(s, { interval_type: 'DAY', interval_value: 7 });
  const id = openOf(env, plan)[0].work_order_id;
  env.g.withWriteLock_(() => { env.g.writeCells_('Equipment', rec(env, 'Equipment', 'equipment_id', eq).__row || env.g.findRowNums_('Equipment', 'equipment_id', eq)[0], { archived_at: T('2026-12-15T08:30') }); });
  env.g.dbReset_();
  const r = finish(s, id, T('2026-12-15T10:00'));
  assert.equal(r.data.generated_work_order, null);
  assert.deepEqual(openOf(env, plan), []);
});

/* ---------------- B4: đồng hồ giờ thay mới ---------------- */

test('B4 thay đồng hồ giờ chạy: mốc bảo dưỡng tính tiếp theo đồng hồ mới, tới giờ vẫn sinh phiếu', () => {
  const s = setup();
  const { env, c, eq } = s;
  const hrs = (h, extra = {}) => ok(c.write('maintenance.hours.record', { operating_reading_id: uuid(), equipment_id: eq, cumulative_hours: h, ...extra }));
  hrs(5000);
  const plan = newPlan(s, { title_vi: 'Thay dầu 500 giờ', interval_type: 'OPERATING_HOURS', interval_value: 500, anchor_date: undefined });
  assert.equal(Number(planOf(env, plan).operating_hours_target), 5500);
  env.setNow(T('2026-12-10T09:00')); hrs(5200);
  // Còn 300 giờ; thay đồng hồ, số mới bắt đầu từ 10
  env.setNow(T('2026-12-11T09:00')); hrs(10, { is_reset: true, note: 'thay đồng hồ giờ' });
  assert.equal(Number(planOf(env, plan).operating_hours_target), 310);
  assert.deepEqual(openOf(env, plan), []);
  env.setNow(T('2026-12-20T09:00'));
  const r = hrs(311);
  assert.equal(r.data.generated_work_orders.length, 1);
  assert.equal(openOf(env, plan).length, 1);
});

test('B4b số đặt lại ghi bù cho ngày đã qua, sau đó đã có lần thay khác: không dời mốc thêm lần nữa', () => {
  const s = setup();
  const { env, c, eq } = s;
  const hrs = (h, extra = {}) => ok(c.write('maintenance.hours.record', { operating_reading_id: uuid(), equipment_id: eq, cumulative_hours: h, ...extra }));
  hrs(1000, { measured_at: T('2026-12-01T08:00') });
  const plan = newPlan(s, { interval_type: 'OPERATING_HOURS', interval_value: 500, anchor_date: undefined });
  hrs(0, { is_reset: true, note: 'thay lần 2', measured_at: T('2026-12-07T08:00') });
  assert.equal(Number(planOf(env, plan).operating_hours_target), 500);
  hrs(5, { is_reset: true, note: 'thay lần 1 (ghi bù)', measured_at: T('2026-12-05T08:00') });
  assert.equal(Number(planOf(env, plan).operating_hours_target), 500);
});

/* ---------------- B5: xóa số giờ nhập sai ---------------- */

test('B5 xóa ô Giờ chạy đã lưu nhầm trên phiếu: số cũ mất khỏi phiếu và khỏi sổ giờ chạy', () => {
  const s = setup();
  const { env, c, eq } = s;
  ok(c.write('maintenance.hours.record', { operating_reading_id: uuid(), equipment_id: eq, cumulative_hours: 1000 }));
  const plan = newPlan(s, { interval_type: 'OPERATING_HOURS', interval_value: 500, operating_hours_target: 1000, anchor_date: undefined });
  const id = openOf(env, plan)[0].work_order_id;
  env.setNow(T('2026-12-08T10:00'));
  let r = ok(c.write('maintenance.execute', { work_order_id: id, operating_hours: 99999 }, { expected_version: 1 }));
  r = ok(c.write('maintenance.execute', { work_order_id: id, operating_hours: '' }, { expected_version: r.record_version }));
  assert.ok(!rec(env, 'WorkOrders', 'work_order_id', id).operating_hours, 'phiếu không còn số cũ');
  assert.deepEqual(env.rows('OperatingReadings').filter((x) => !x.archived_at).map((x) => Number(x.cumulative_hours)), [1000]);
  // Ghi lại số đúng sau khi xóa
  r = ok(c.write('maintenance.execute', { work_order_id: id, operating_hours: 1010 }, { expected_version: r.record_version }));
  assert.equal(Number(rec(env, 'WorkOrders', 'work_order_id', id).operating_hours), 1010);
});

/* ---------------- B6: phiếu sửa ---------------- */

test('B6 phiếu sửa: việc con của người đã ngừng làm vẫn sửa được kết quả; mã nguyên nhân đang dùng đã ngừng vẫn lưu lại được', () => {
  const s = setup();
  const { env, c, eq, kt } = s;
  const cause = uuid();
  ok(c.write('lookup.edit', { value_id: cause, group_key: 'CAUSE', code: 'BAC_DAN', name_vi: 'Hỏng bạc đạn' }));
  const rp = uuid(), t1 = uuid();
  ok(c.write('repair.report', { repair_id: rp, equipment_id: eq, symptom_vi: 'Kêu to', severity: 'HIGH' }));
  let r = ok(c.write('repair.process', { repair_id: rp, root_cause_code: 'BAC_DAN', tasks: [{ repair_task_id: t1, task_vi: 'Thay bạc đạn', assignee_user_id: kt }] }, { expected_version: 1 }));
  env.g.withWriteLock_(() => {
    env.g.writeCells_('Users', env.g.findRowNums_('Users', 'user_id', kt)[0], { active: false });
    env.g.writeCells_('LookupValues', env.g.findRowNums_('LookupValues', 'value_id', cause)[0], { active: false });
  });
  env.g.cache_().remove('users:dir'); env.g.dbReset_();
  r = ok(c.write('repair.process', { repair_id: rp, root_cause_code: 'BAC_DAN', tasks: [{ repair_task_id: t1, assignee_user_id: kt, status: 'DONE', result_vi: 'Đã thay' }] }, { expected_version: r.record_version }));
  assert.equal(rec(env, 'RepairTasks', 'repair_task_id', t1).status, 'DONE');
  // Người/mã đã ngừng không chọn mới được
  assert.equal(c.write('repair.process', { repair_id: rp, tasks: [{ repair_task_id: uuid(), task_vi: 'Việc khác', assignee_user_id: kt }] }, { expected_version: r.record_version }).ok, false);
});

/* ---------------- B7: Kế hoạch năm, việc theo giờ chạy ---------------- */

test('B7 phiếu theo giờ chạy mở từ cuối năm trước chưa làm: ước tính đầu năm nay không thêm một lần nữa cho đúng kỳ đó', () => {
  const at = (d, h, x = {}) => ({ equipment_id: 'E1', measured_at: d + 'T08:00:00+07:00', cumulative_hours: h, ...x });
  const inp = {
    year: 2027, today: '2027-01-05', equipment: [{ equipment_id: 'E1', equipment_code: 'TB-1' }],
    plans: [{ plan_id: 'P1', equipment_id: 'E1', interval_type: 'OPERATING_HOURS', interval_value: 720, operating_hours_target: 5000, active: true }],
    readings: [at('2026-11-20', 4300), at('2026-12-20', 5020)], workOrders: []
  };
  const est = (m) => m.groups[0].rows[0].months.flat().map((x) => x.date);
  const none = est(yearModel(inp));
  const withOpen = est(yearModel({ ...inp, workOrders: [{ work_order_id: 'W1', plan_id: 'P1', equipment_id: 'E1', due_date: '2026-12-20', status: 'ASSIGNED' }] }));
  assert.equal(none[0], '2027-01-05', 'chưa có phiếu: tới hạn ngay');
  assert.equal(withOpen[0], '2027-02-04', 'đã có phiếu đang mở: lần kế sau một chu kỳ');
});
