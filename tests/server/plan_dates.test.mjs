// d4.54 ("đợt" 8): kế hoạch bảo trì theo ngày KH năm (interval_type DATES, plan_dates) — sửa tay, nhóm, Excel; cửa đọc
// feed.maintenance cho app Checksheet (lịch + kết quả cả năm, khóa bằng FEED_KEY_CS)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dmy = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid(), eq2 = uuid();
  const e = ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
  ok(c.write('equipment.create', { equipment_id: eq2, name_vi: 'Máy nén khí 02' }));
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const ktId = env.rows('Users').find((u) => u.employee_code === 'U-KT').user_id;
  const tpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Bảo dưỡng máy nén', items: [{ label_vi: 'Kiểm tra dầu', result_type: 'PASS_FAIL', required: true }] }));
  return { env, c, kt, ktId, eq, eq2, eqCode: e.data.display_code, tpl, today: env.g.todayVN_() };
}

const woOf = (env, planId) => env.rows('WorkOrders').filter((w) => w.plan_id === planId);
const planOf = (env, planId) => env.rows('MaintenancePlans').find((p) => p.plan_id === planId);
const setToday = (env, iso) => { env.props.setProperty('TEST_TODAY', iso); env.g.dbReset_(); };

test('kế hoạch theo ngày KH năm: nhập dd/mm/yyyy hoặc ISO, sắp xếp + bỏ trùng; ngày sai/trống/quá nhiều bị chặn; không cần chu kỳ, mốc = ngày đầu', () => {
  const { env, c, eq, tpl, ktId, today } = setup();
  const base = { equipment_id: eq, title_vi: 'Bảo dưỡng theo KH năm', interval_type: 'DATES', checklist_template_id: tpl, assignee_user_id: ktId };
  let r = c.write('maintenance.plan.edit', { plan_id: uuid(), ...base, plan_dates: '' });
  assert.deepEqual(r.errors.map((e) => `${e.field}:${e.code}`), ['plan_dates:REQUIRED']);
  r = c.write('maintenance.plan.edit', { plan_id: uuid(), ...base, plan_dates: '15/01/2027, 31/02/2027; abc' });
  assert.equal(r.errors[0].field, 'plan_dates');
  assert.equal(r.errors[0].code, 'INVALID_DATE');
  assert.match(r.errors[0].message_vi, /31\/02\/2027/, 'ghi rõ ngày sai');
  r = c.write('maintenance.plan.edit', { plan_id: uuid(), ...base, plan_dates: Array.from({ length: 401 }, (_, i) => addDays('2027-01-01', i)) });
  assert.equal(r.errors[0].code, 'INVALID_VALUE');
  const d1 = addDays(today, 20), d2 = addDays(today, 50), d3 = addDays(today, 120);
  const plan = uuid();
  r = ok(c.write('maintenance.plan.edit', { plan_id: plan, ...base, plan_dates: `${dmy(d3)}\n${d1}; ${dmy(d2)}, ${dmy(d1)}` }));
  const pl = planOf(env, plan);
  assert.equal(pl.interval_type, 'DATES');
  assert.equal(pl.plan_dates, [d1, d2, d3].join(','));
  assert.ok(pl.interval_value === '' || pl.interval_value === null, 'không có chu kỳ');
  assert.equal(pl.anchor_date, d1);
  assert.equal(pl.next_due_date, d1);
  assert.equal(woOf(env, plan).length, 0, 'ngày đầu còn 20 ngày → chưa sinh phiếu');
  // Kiểu cũ vẫn bắt chu kỳ
  assert.equal(c.write('maintenance.plan.edit', { plan_id: uuid(), ...base, interval_type: 'MONTH', anchor_date: today }).errors[0].field, 'interval_value');
});

test('theo ngày KH năm: tới hạn mới sinh phiếu; hủy/xong phiếu → sang ngày kế tiếp trong danh sách; hết ngày → không còn hạn; thêm ngày năm sau thì chạy tiếp', () => {
  const { env, c, eq, tpl, ktId, today } = setup();
  const d1 = addDays(today, 3), d2 = addDays(today, 40), d3 = addDays(today, 41);
  const plan = uuid();
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD', interval_type: 'DATES', plan_dates: [d2, d1, d3].join(','), checklist_template_id: tpl, assignee_user_id: ktId }));
  let wos = woOf(env, plan);
  assert.equal(wos.length, 1);
  assert.equal(wos[0].due_date, d1);
  ok(c.write('maintenance.cancel', { work_order_id: wos[0].work_order_id, reason: 'Máy dừng' }, { expected_version: 1 }));
  assert.equal(planOf(env, plan).next_due_date, d2);
  setToday(env, addDays(d2, -5));
  assert.equal(env.g.generateDueWorkOrders_(), 1);
  env.g.dbReset_();
  wos = woOf(env, plan).filter((w) => w.status !== 'CANCELLED');
  assert.equal(wos[0].due_date, d2);
  ok(c.write('maintenance.cancel', { work_order_id: wos[0].work_order_id, reason: 'Máy dừng' }, { expected_version: 1 }));
  env.g.dbReset_();
  assert.equal(planOf(env, plan).next_due_date, d3, 'ngày sát nhau vẫn theo đúng danh sách');
  env.g.dbReset_();
  env.g.generateDueWorkOrders_();
  env.g.dbReset_();
  wos = woOf(env, plan).filter((w) => w.status !== 'CANCELLED');
  ok(c.write('maintenance.cancel', { work_order_id: wos[0].work_order_id, reason: 'x' }, { expected_version: 1 }));
  env.g.dbReset_();
  assert.equal(planOf(env, plan).next_due_date, '', 'hết ngày trong danh sách');
  env.g.dbReset_();
  assert.equal(env.g.generateDueWorkOrders_(), 0);
  // Thêm ngày năm sau → có hạn mới
  const d4 = addDays(today, 400);
  const pl = planOf(env, plan);
  ok(c.write('maintenance.plan.edit', { plan_id: plan, plan_dates: [d1, d2, d3, d4].join(',') }, { expected_version: pl.record_version }));
  env.g.dbReset_();
  assert.equal(planOf(env, plan).next_due_date, d4);
  // Đổi sang kiểu tháng
  const pl2 = planOf(env, plan);
  const t2 = env.g.todayVN_();
  ok(c.write('maintenance.plan.edit', { plan_id: plan, interval_type: 'MONTH', interval_value: 1, anchor_date: addDays(t2, 30) }, { expected_version: pl2.record_version }));
  env.g.dbReset_();
  assert.equal(planOf(env, plan).next_due_date, addDays(t2, 30));
});

test('kế hoạch nhóm theo ngày KH năm: cùng danh sách ngày cho mọi máy; sửa cả nhóm đổi ngày; nhóm kiểu tháng không nhận plan_dates', () => {
  const { env, c, eq, eq2, tpl, today } = setup();
  const gid = uuid();
  const dates = [addDays(today, 30), addDays(today, 90)];
  const ids = [uuid(), uuid()];
  ok(c.write('maintenance.plan.group', { plan_group_id: gid, plans: [{ plan_id: ids[0], equipment_id: eq }, { plan_id: ids[1], equipment_id: eq2 }],
    title_vi: 'BD quý', interval_type: 'DATES', plan_dates: dates.map(dmy).join(', '), checklist_template_id: tpl }));
  let rows = env.rows('MaintenancePlans');
  assert.ok(rows.every((p) => p.plan_dates === dates.join(',') && p.next_due_date === dates[0] && p.anchor_date === dates[0] && (p.interval_value === '' || p.interval_value === null)));
  const ver = () => Object.fromEntries(env.rows('MaintenancePlans').map((p) => [p.plan_id, p.record_version]));
  const nd = [addDays(today, 10), addDays(today, 100)];
  ok(c.write('maintenance.plan.group_edit', { plan_group_id: gid, plan_ids: ids, versions: ver(), changes: { plan_dates: nd.join(',') } }));
  env.g.dbReset_();
  rows = env.rows('MaintenancePlans');
  assert.ok(rows.every((p) => p.plan_dates === nd.join(',') && p.next_due_date === nd[0]));
  assert.equal(c.write('maintenance.plan.group_edit', { plan_group_id: gid, plan_ids: ids, versions: ver(), changes: { interval_value: 3 } }).errors[0].field, 'interval_value');
  // Nhóm kiểu tháng
  const g2 = uuid(), p3 = uuid();
  const eq3 = uuid();
  ok(c.write('equipment.create', { equipment_id: eq3, name_vi: 'Máy nén khí 03' }));
  ok(c.write('maintenance.plan.group', { plan_group_id: g2, plans: [{ plan_id: p3, equipment_id: eq3, anchor_date: addDays(today, 30) }], title_vi: 'BD tháng', interval_type: 'MONTH', interval_value: 1 }));
  assert.equal(c.write('maintenance.plan.group_edit', { plan_group_id: g2, plan_ids: [p3], versions: ver(), changes: { plan_dates: nd.join(',') } }).errors[0].field, 'plan_dates');
});

test('Excel kế hoạch: cột "Ngày theo KH năm" (dd/mm/yyyy, cách dấu phẩy) → kế hoạch DATES; thiếu ngày / có chu kỳ → lỗi dòng; xuất rồi nhập lại không đổi', () => {
  const { env, c, eqCode, today } = setup();
  const prev = (rows) => {
    const batch = uuid();
    const r = c.write('import.preview', { import_batch_id: batch, template_key: 'maintenance_plans', chunk_index: 0, chunk_count: 1, total_rows: rows.length, source_sha256: sha(JSON.stringify(rows) + Math.random()), rows });
    r.batch = batch;
    return r;
  };
  const row = (sheet, n, values) => ({ sheet, row_number: n, values });
  const errsAt = (r, n) => r.data.errors.filter((e) => e.row === n).map((e) => `${e.field}:${e.code}`);
  const d1 = addDays(today, 30), d2 = addDays(today, 60);
  const bad = prev([
    row('maintenance_plans', 3, { equipment_code: eqCode, title_vi: 'A', interval_type: 'DATES' }),
    row('maintenance_plans', 4, { equipment_code: eqCode, title_vi: 'B', interval_type: 'DATES', interval_value: 3, plan_dates: dmy(d1) }),
    row('maintenance_plans', 5, { equipment_code: eqCode, title_vi: 'C', interval_type: 'DATES', plan_dates: '32/01/2027' }),
    row('maintenance_plans', 6, { equipment_code: eqCode, title_vi: 'D', interval_type: 'MONTH', anchor_date: dmy(d1) })
  ]);
  assert.equal(bad.data.status, 'NEEDS_FIX');
  assert.deepEqual(errsAt(bad, 3), ['plan_dates:REQUIRED']);
  assert.deepEqual(errsAt(bad, 4), ['interval_value:INVALID_VALUE']);
  assert.deepEqual(errsAt(bad, 5), ['plan_dates:INVALID_DATE']);
  assert.deepEqual(errsAt(bad, 6), ['interval_value:REQUIRED']);
  const r = prev([row('maintenance_plans', 3, { equipment_code: eqCode, title_vi: 'BD theo KH năm', interval_type: 'DATES', plan_dates: `${dmy(d2)}, ${dmy(d1)}` })]);
  assert.equal(r.data.status, 'READY', JSON.stringify(r.data.errors));
  const cm = c.call('import.commit', { import_batch_id: r.batch }, { operation_id: uuid(), reauth_token: c.reauth() });
  assert.equal(cm.data.status, 'COMMITTED', JSON.stringify(cm.data.errors));
  const pl = env.rows('MaintenancePlans')[0];
  assert.equal(pl.plan_dates, `${d1},${d2}`);
  assert.equal(pl.next_due_date, d1);
  const ex = ok(c.call('export.xlsx', { template_key: 'maintenance_plans' }));
  const sh = ex.data.sheets.find((s) => s.name === 'maintenance_plans');
  const k = sh.keys.indexOf('plan_dates');
  assert.ok(k >= 0);
  assert.equal(sh.rows[0][k], `${dmy(d1)}, ${dmy(d2)}`);
  const rows = ex.data.sheets.flatMap((s) => s.rows.map((x, i) => row(s.name, i + 3, Object.fromEntries(s.keys.map((kk, j) => [kk, x[j]]).filter(([kk]) => kk !== 'i18n_machine_fields')))));
  const same = prev(rows);
  assert.equal(same.data.status, 'READY', JSON.stringify(same.data.errors));
  assert.equal(same.data.add_count + same.data.update_count, 0, 'không đổi → bỏ qua');
});

test('schema cũ (1.5.8, chưa migrateSchema): kiểu DATES bị từ chối, cột Ngày theo KH năm không có trong mẫu Excel', () => {
  const { env, c, eq } = setup();
  env.g.withWriteLock_(() => env.g.stateWrite_(env.g.readState_(), { schema_version: ['STRING', '1.5.8'] }, 'TEST'));
  env.g.cache_().remove('sys:state');
  env.g.dbReset_();
  assert.equal(env.g.releasedDot_(), 7);
  const r = c.write('maintenance.plan.edit', { plan_id: uuid(), equipment_id: eq, title_vi: 'X', interval_type: 'DATES', plan_dates: '01/01/2027' });
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, 'interval_type');
  const t = ok(c.call('import.template', { template_key: 'maintenance_plans' }));
  const cols = t.data.sheets.find((s) => s.name === 'maintenance_plans').cols.map((x) => x.key);
  assert.ok(!cols.includes('plan_dates'));
});

function feed(env, key, extra = {}) {
  env.g.dbReset_();
  return env.post({ api_contract_version: '1.0', action: 'feed.maintenance', payload: { key, ...extra }, device_id: uuid(), app_version: '1.0.0-d1.1' });
}

test('feed.maintenance: sai mã → FORBIDDEN; lịch cả năm từng kế hoạch với trạng thái từng ngày (Trễ, Quá hạn, Bỏ lỡ, Hủy, ngoài lịch, Kế hoạch), người làm, checklist; since_rev; năm', () => {
  const { env, c, ktId, eq, eq2, tpl } = setup();
  assert.equal(feed(env, 'x'.repeat(30)).code, 'FORBIDDEN');
  env.g.adminCreateFeedKey();
  const key = env.props.getProperty('FEED_KEY_CS');
  const g = env.g;
  g.dbReset_();
  const T = (s) => s + ':00+07:00';
  const base = { dataset_epoch: env.props.getProperty('DATASET_EPOCH'), record_version: 1, created_at: T('2026-12-20T09:00'), updated_at: T('2026-12-20T09:00') };
  const P1 = uuid(), P2 = uuid(), P3 = uuid();
  const wo = (id, plan, due, status, extra = {}) => ({ ...base, work_order_id: id, work_order_code: 'BT-2701-' + id.slice(0, 3), plan_id: plan, equipment_id: eq, due_date: due, status, ...extra });
  g.withWriteLock_(() => {
    g.insertRows_('MaintenancePlans', [
      { ...base, plan_id: P1, plan_code: 'KH-0001', equipment_id: eq, title_vi: 'BD máy nén', interval_type: 'DATES', interval_value: '', anchor_date: '2027-01-05',
        plan_dates: '2027-01-05,2027-02-15,2027-03-15,2027-06-18,2027-12-17', checklist_template_id: tpl, active: true },
      { ...base, plan_id: P2, plan_code: 'KH-0002', equipment_id: eq2, title_vi: 'BD 6 tháng', interval_type: 'MONTH', interval_value: 6, anchor_date: '2027-03-10', active: true },
      // Lập 01/05/2027: ngày trước đó không tính; ngừng 01/07 → không dự kiến sau ngày ngừng
      { ...base, plan_id: P3, plan_code: 'KH-0003', equipment_id: eq2, title_vi: 'BD tháng', interval_type: 'MONTH', interval_value: 1, anchor_date: '2027-01-20', active: false,
        created_at: T('2027-05-01T09:00'), updated_at: T('2027-07-01T09:00') }]);
    g.insertRows_('WorkOrders', [
      wo('a01' + uuid().slice(3), P1, '2027-01-05', 'COMPLETED', { assignee_user_id: ktId, end_at: T('2027-01-07T09:00') }),
      wo('b02' + uuid().slice(3), P1, '2027-02-15', 'IN_PROGRESS'),
      wo('c03' + uuid().slice(3), P1, '2027-06-02', 'CANCELLED'),
      wo('d04' + uuid().slice(3), P1, '2027-08-08', 'COMPLETED', { end_at: T('2027-08-08T10:00'), approved_by: ktId })]);
    const st = g.readState_();
    g.stateWrite_(st, { 'table_rev.WorkOrders': ['INT', 99], 'table_rev.MaintenancePlans': ['INT', 99] }, 'TEST');
  });
  setToday(env, '2027-09-20');
  let r = ok(feed(env, key, { year: 2027 }));
  assert.equal(r.data.year, 2027);
  assert.equal(r.data.today, '2027-09-20');
  const p = r.data.plans.find((x) => x.plan_id === P1);
  assert.equal(p.equipment_code, 'TB-0001');
  assert.equal(p.interval_type, 'DATES');
  assert.equal(p.interval_value, '');
  assert.equal(p.checklist.name_vi, 'Bảo dưỡng máy nén');
  assert.deepEqual(Array.from(p.checklist.steps, (x) => x.label_vi), ['Kiểm tra dầu']);
  assert.deepEqual(Array.from(p.occurrences, (o) => `${o.date}:${o.status}${o.extra ? '+' : ''}`),
    ['2027-01-05:LATE', '2027-02-15:OVERDUE', '2027-03-15:MISSED', '2027-06-18:CANCELLED', '2027-08-08:DONE+', '2027-12-17:PLANNED'],
    'hủy 02/06 ghép ngày 18/06 cùng tháng; phiếu 08/08 ngoài lịch');
  assert.equal(p.occurrences[0].done_date, '2027-01-07');
  assert.equal(p.occurrences[0].done_by_name, env.rows('Users').find((u) => u.user_id === ktId).display_name);
  assert.match(p.occurrences[0].work_order_code, /^BT-/);
  assert.equal(p.occurrences[4].done_by_name, p.occurrences[0].done_by_name, 'không có người làm → người nghiệm thu');
  assert.ok(!('labor_cost' in p.occurrences[0]) && !('other_cost' in p));
  const q = r.data.plans.find((x) => x.plan_id === P2);
  assert.deepEqual(Array.from(q.occurrences, (o) => `${o.date}:${o.status}`), ['2027-03-10:MISSED', '2027-09-10:MISSED']);
  const q3 = r.data.plans.find((x) => x.plan_id === P3);
  assert.equal(q3.active, false);
  assert.deepEqual(Array.from(q3.occurrences, (o) => o.date), ['2027-05-20', '2027-06-20'], 'từ ngày lập tới ngày ngừng');
  // since_rev; sang ngày khác → rev đổi; năm khác; năm sai
  const rev = r.data.rev;
  assert.deepEqual(feed(env, key, { year: 2027, since_rev: rev }).data, { unchanged: true, rev });
  setToday(env, '2027-09-21');
  assert.notEqual(feed(env, key, { year: 2027, since_rev: rev }).data.rev, rev);
  r = ok(feed(env, key));
  assert.equal(r.data.year, 2027, 'mặc định năm của hôm nay');
  r = ok(feed(env, key, { year: 2028 }));
  assert.deepEqual(Array.from(r.data.plans, (x) => x.plan_id).sort(), [P2].sort(), 'năm 2028: DATES hết ngày, kế hoạch ngừng không còn');
  assert.equal(feed(env, key, { year: 'abc' }).errors[0].field, 'year');
  void c;
});
