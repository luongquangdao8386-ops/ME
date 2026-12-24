// d4.70: Kế hoạch bảo trì năm của RIÊNG một thiết bị — export.pdf {part: 'YEAR', year}: máy chủ tính trùng tab Kế hoạch năm của app
// (js/mtyear-model.js) với cùng dữ liệu; PDF A4 ngang có mã biểu mẫu, 12 tháng, từng lần kế hoạch – thực hiện, chỗ ký; không lẫn máy khác.
// d4.71: PDF có nội dung từng kế hoạch theo checklist đang dùng (hạng mục – tiêu chuẩn, giới hạn, cách làm, lưu ý an toàn)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN, pdfHeadOf } from '../helpers.mjs';
import { yearModel, tally } from '../../js/mtyear-model.js';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const plain = (x) => JSON.parse(JSON.stringify(x));
const at = (d, h = '09:00') => `${d}T${h}:00+07:00`;
const lastDoc = (env) => [...env.drive._docs.values()].pop();
const tablesOf = (d) => d.body.children.filter((x) => x.kind === 'table');
const vi = (s) => String(s).split(' · ')[0];
const grid = (t) => Array.from(t.rows, (r) => Array.from(r.cells, (c) => c.getText()));
const tableAfter = (d, heading) => {
  const ch = d.body.children, i = ch.findIndex((x) => x.kind === 'p' && String(x.text).startsWith(heading));
  assert.ok(i >= 0, 'có mục ' + heading);
  return ch.slice(i + 1).find((x) => x.kind === 'table');
};

/** Hôm nay 20/10/2026. Máy A: kế hoạch tháng (đủ mọi tình trạng), kế hoạch theo ngày KH năm, kế hoạch đã ngừng, kế hoạch theo giờ chạy,
 *  kiểm định, dịch vụ nhà thầu. Máy B có kế hoạch riêng (không được lẫn). Máy C không có gì. */
function setup() {
  const env = freshServer({ now: at('2026-10-20', '10:00') });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const c3 = userClient(env, 'U-C3', 3, '694127');
  c3.reauth = () => c3.call('auth.reauth', { pin: '694127' }).data.reauth_token;
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const hd = userClient(env, 'U-HD', 2, '583019', 'HD_KD');
  const [a, b, none] = [uuid(), uuid(), uuid()];
  ok(c.write('equipment.create', { equipment_id: a, name_vi: 'Máy nén khí 01', name_zh: '空压机01', model: 'GA-37', serial: 'AII-123' }));
  ok(c.write('equipment.create', { equipment_id: b, name_vi: 'Máy nén khí 02' }));
  ok(c.write('equipment.create', { equipment_id: none, name_vi: 'Bơm dự phòng' }));
  const plan = (eq, title, extra) => { const id = uuid(); ok(c.write('maintenance.plan.edit', { plan_id: id, equipment_id: eq, title_vi: title, ...extra })); return id; };
  const month = plan(a, 'Bảo dưỡng tháng', { title_zh: '月度保养', interval_type: 'MONTH', interval_value: 1, anchor_date: '2026-01-15' });
  const dates = plan(a, 'Bảo dưỡng năm', { interval_type: 'DATES', plan_dates: '2026-03-05,2026-11-20,2026-12-28' });
  const stopped = plan(a, 'Kế hoạch cũ', { interval_type: 'DAY', interval_value: 30, anchor_date: '2026-02-01' });
  const hours = plan(a, 'Thay dầu', { interval_type: 'OPERATING_HOURS', interval_value: 200, operating_hours_target: 400 });
  const other = plan(b, 'Việc của máy 02', { interval_type: 'MONTH', interval_value: 1, anchor_date: '2026-01-10' });
  const kid = env.rows('Users').find((u) => u.employee_code === 'U-KT').user_id;
  const wo = (eq, planId, due, cells) => {
    const id = uuid();
    ok(c.write('maintenance.wo.create', { work_order_id: id, equipment_id: eq, title_vi: 'Phiếu ' + due, due_date: due }));
    env.g.dbReset_();
    const w = env.rows('WorkOrders').find((r) => r.work_order_id === id);
    env.g.writeCells_('WorkOrders', w.__row, { plan_id: planId, assignee_user_id: kid, sync_revision: 99, ...cells });
    return id;
  };
  const done = (end, extra = {}) => ({ status: 'COMPLETED', end_at: at(end), overall_result: 'PASS', ...extra });
  wo(a, month, '2026-01-15', done('2026-01-15', { result_vi: 'Máy chạy êm' }));
  wo(a, month, '2026-02-15', done('2026-02-20'));                                    // xong trễ
  wo(a, month, '2026-03-18', done('2026-03-18'));                                    // dời hạn trong tháng (xong sau ngày kế hoạch = trễ)
  wo(a, month, '2026-04-15', { status: 'CANCELLED', cancel_reason: 'Máy dừng dài ngày' });
  wo(a, month, '2026-05-15', { status: 'IN_PROGRESS' });                             // quá hạn chưa xong
  wo(a, month, '2026-06-15', done('2026-06-14'));
  wo(a, month, '2026-06-28', done('2026-06-28'));                                    // ngoài lịch
  wo(a, dates, '2026-03-05', done('2026-03-05'));
  wo(a, dates, '2026-11-20', { status: 'ASSIGNED' });                                // phiếu đang mở, chưa tới hạn
  wo(a, hours, '2026-08-01', done('2026-08-01'));
  wo(b, other, '2026-01-10', done('2026-01-10'));
  env.g.dbReset_();
  const setPlan = (id, cells) => { const p = env.rows('MaintenancePlans').find((r) => r.plan_id === id); env.g.writeCells_('MaintenancePlans', p.__row, { sync_revision: 99, ...cells }); env.g.dbReset_(); };
  for (const id of [month, dates, hours, other]) setPlan(id, { created_at: at('2026-01-01') });
  setPlan(stopped, { created_at: at('2026-01-01'), active: false, updated_at: at('2026-04-10') });
  for (const [d, h] of [['2026-10-01', 300], ['2026-10-11', 340]]) ok(c.write('maintenance.hours.record', { operating_reading_id: uuid(), equipment_id: a, measured_at: at(d), cumulative_hours: h }));
  // Kiểm định đã duyệt trong năm + hạn kế tiếp; dịch vụ: một lần xong trễ, một lần sắp tới
  const type = uuid(), req = uuid(), insp = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: type, code: 'AP_LUC', name_vi: 'Kiểm định bình chịu áp lực', default_interval_months: 12 }));
  ok(c.write('inspection.requirement.edit', { requirement_id: req, equipment_id: a, inspection_type_id: type }));
  ok(hd.write('inspection.submit', { inspection_id: insp, requirement_id: req, inspection_date: '2026-01-05', valid_from: '2026-01-05', valid_to: '2026-12-30', result: 'PASS', certificate_number: 'CN-1' }));
  ok(c3.write('inspection.approve', { inspection_id: insp, decision: 'APPROVE' }, { expected_version: 1, reauth_token: c3.reauth() }));
  const con = uuid(), ce = uuid(), sv = uuid();
  ok(hd.write('contract.create', { contract_id: con, title_vi: 'Bảo trì máy nén', start_date: '2026-01-01', end_date: '2026-12-31',
    equipment: [{ contract_equipment_id: ce, equipment_id: a, service_vi: 'Thay lọc, dầu', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-12-15' }],
    services: [{ service_id: sv, contract_equipment_id: ce, due_date: '2026-09-15' }] }));
  ok(hd.write('contract.service.record', { service_id: sv, performed_at: '2026-09-16', result_vi: 'Đã thay lọc gió' }, { expected_version: 1 }));
  env.g.dbReset_();
  return { env, c, c3, kt, a, b, none };
}

const KIND = (r) => (r.kind === 'PLAN' || r.kind === 'HOURS' ? r.plan.plan_code : (r.kind === 'INSPECTION' ? r.requirement.requirement_code : r.contract.contract_code));
/** Mô hình của app với đúng bảng dữ liệu máy chủ đang có */
function appRows(env, eqId, year, today) {
  const T = (n) => plain(env.rows(n));
  const m = yearModel({ year, today, equipment: T('Equipment').filter((e) => e.equipment_id === eqId), lookups: T('LookupValues'), plans: T('MaintenancePlans'), workOrders: T('WorkOrders'),
    readings: T('OperatingReadings'), requirements: T('InspectionRequirements'), inspections: T('Inspections'), inspectionTypes: T('InspectionTypes'), services: T('ContractServices'),
    contractEquipment: T('ContractEquipment'), contracts: T('Contracts') });
  return { m, rows: m.groups.flatMap((g) => g.rows).map((r) => ({ kind: r.kind, code: KIND(r), e: r.months.flat().map((x) => [x.date, x.st, !!x.est, !!x.extra]) })) };
}

test('Máy chủ tính trùng app: mọi loại việc, năm trước/này/sau, cả khi đổi ngày hôm nay', () => {
  const { env, a, b, none } = setup();
  const eq = (id) => env.rows('Equipment').find((e) => e.equipment_id === id);
  let seen = new Set();
  for (const id of [a, b, none]) for (const year of [2025, 2026, 2027]) for (const today of ['2026-10-20', '2026-06-20', '2027-02-03']) {
    const app = appRows(env, id, year, today);
    const srv = plain(env.g.eqYearRows_(eq(id), year, today, { insp: true, svc: true }));
    const key = (x) => x.kind + x.code;
    assert.deepEqual(srv.map((r) => ({ kind: r.kind, code: r.code, e: r.entries.map((x) => [x.date, x.st, !!x.est, !!x.extra]) })).sort((x, y) => key(x).localeCompare(key(y))),
      app.rows.sort((x, y) => key(x).localeCompare(key(y))), `${year} · hôm nay ${today}`);
    const entries = srv.flatMap((r) => r.entries);
    assert.deepEqual(plain(env.g.eqYearTally_(entries, today)), tally(entries, today));
    entries.forEach((x) => seen.add(x.est ? 'est' : x.st));
  }
  assert.deepEqual([...seen].sort(), ['cancelled', 'done', 'est', 'late', 'missed', 'open', 'overdue', 'planned'], 'dữ liệu mẫu phủ đủ các tình trạng');
});

test('PDF kế hoạch năm của một máy: đầu trang, 12 tháng, từng lần có ngày làm/số phiếu/người làm/kết quả, chỗ ký; không lẫn máy khác', () => {
  const { env, c, c3, a } = setup();
  ok(c.write('settings.edit', { changes: { pdf_form_codes: { EQUIPMENT_YEAR: 'BM-CĐ-03-01A' } } }, { reauth_token: c.reauth() }));
  const r = ok(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: a, part: 'YEAR', year: 2026 })).data;
  const code = env.rows('Equipment').find((e) => e.equipment_id === a).equipment_code;
  assert.equal(r.file_name, `KeHoachBaoTri_${code}_2026.pdf`);
  assert.deepEqual([r.part, r.year, r.work, r.mime_type], ['YEAR', 2026, true, 'application/pdf']);
  const d = lastDoc(env);
  assert.equal(d.page.w, 842, 'A4 ngang');
  const h = pdfHeadOf(d);
  assert.deepEqual(Array.from(h.title).slice(0, 2), ['Kế hoạch bảo trì năm 2026 của thiết bị', '2026年设备维护计划']);
  assert.ok(JSON.stringify(plain(h)).includes('BM-CĐ-03-01A') && JSON.stringify(plain(h)).includes(`${code} · Máy nén khí 01 / 空压机01`), JSON.stringify(plain(h)));
  const text = tablesOf(d).map((t) => grid(t).flat().join('\n')).join('\n');
  assert.ok(/GA-37 \/ AII-123/.test(text), 'model / serial');
  assert.ok(!text.includes('Việc của máy 02'), 'không lẫn việc của máy khác');

  const months = grid(tableAfter(d, 'Kế hoạch 12 tháng'));
  assert.equal(months[0].length, 14);
  const row = months.find((x) => x[0].startsWith('Bảo dưỡng tháng'));
  assert.ok(/Mỗi 1 tháng/.test(row[0]), row[0]);
  assert.deepEqual(row.slice(1, 13), ['●15', '●15*', '●15*', '⊘15', '✕15', '●15 ●28+', '✕15', '✕15', '✕15', '✕15', '○15', '○15']);
  assert.equal(row[13], '12');
  assert.ok(months.some((x) => x[0].startsWith('Kiểm định')) && months.some((x) => x[0].startsWith('Dịch vụ')), 'có kiểm định và dịch vụ của máy');
  assert.ok(months.find((x) => x[0].startsWith('Thay dầu')).slice(1, 13).join(' ').includes('≈'), 'kế hoạch theo giờ chạy: ước tính');

  const list = grid(tableAfter(d, 'Kế hoạch và thực hiện từng lần'));
  assert.deepEqual(list[0].map(vi), ['#', 'Ngày kế hoạch', 'Nội dung công việc', 'Mã', vi(list[0][4]), 'Ngày làm', 'Số phiếu', 'Người thực hiện', 'Kết quả', 'Ghi chú']);
  const dated = list.slice(1).map((x) => x[1].replace('≈ ', '').split('/').reverse().join('-'));
  assert.deepEqual(dated, [...dated].sort(), 'xếp theo ngày');
  const find = (date, title) => list.find((x) => x[1] === date && x[2].startsWith(title));
  const jan = find('15/01/2026', 'Bảo dưỡng tháng');
  assert.deepEqual([/^KH-\d+$/.test(jan[3]), vi(jan[4]), jan[5], /^PBT|^WO|\d/.test(jan[6]), jan[7], vi(jan[8]), jan[9]], [true, 'Xong đúng hạn', '15/01/2026', true, 'U-KT', 'Đạt', 'Máy chạy êm']);
  assert.ok(list.slice(1).every((x) => !x[2].includes('\n')), 'tên việc một dòng: bảng không bị cắt đôi dòng ở cuối trang');
  assert.deepEqual([vi(find('15/02/2026', 'Bảo dưỡng tháng')[4]), find('15/02/2026', 'Bảo dưỡng tháng')[5]], ['Xong trễ hạn', '20/02/2026']);
  assert.ok(find('15/03/2026', 'Bảo dưỡng tháng')[9].includes('18/03/2026'), 'ghi hạn đã dời');
  assert.equal(find('15/04/2026', 'Bảo dưỡng tháng')[9], 'Máy dừng dài ngày');
  const insp = find('05/01/2026', 'Kiểm định');
  assert.deepEqual([insp[5], insp[6]], ['05/01/2026', 'CN-1']);
  assert.ok(find('16/09/2026', 'Dịch vụ')[9].includes('Đã thay lọc gió'));
  assert.equal(find('15/12/2026', 'Bảo dưỡng tháng').slice(5, 10).join(''), '', 'lần chưa tới: ô thực hiện để trống');
  assert.deepEqual(grid(tablesOf(d).pop())[0].map(vi), ['Người lập', 'Người duyệt']);
  const log = env.rows('AuditLogs').filter((x) => x.action === 'export.pdf').pop();
  assert.ok(JSON.stringify(log).includes('YEAR'), 'nhật ký ghi rõ phần kế hoạch năm');
  assert.equal([...env.drive._files.values()].filter((f) => /^ME_TMP_/.test(f.name) && !f.trashed).length, 0, 'không để lại tệp tạm');
});

test('PDF kế hoạch năm: máy chưa có kế hoạch vẫn ra tệp ghi rõ; năm/phần sai, thiếu quyền, máy lưu trữ bị từ chối; không kèm part vẫn là lý lịch', () => {
  const { env, c, c3, kt, a, none } = setup();
  ok(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: none, part: 'YEAR', year: 2026 }));
  assert.ok(grid(tableAfter(lastDoc(env), 'Kế hoạch 12 tháng'))[1][0].startsWith('Máy này chưa có kế hoạch bảo trì'));
  for (const year of [undefined, 'x', 2019, 2026.5]) assert.equal(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: a, part: 'YEAR', year }).errors[0].field, 'year');
  assert.equal(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: a, part: 'X', year: 2026 }).errors[0].field, 'part');
  assert.equal(c3.call('export.pdf', { entity_type: 'REPAIR', entity_id: a, part: 'YEAR', year: 2026 }).errors[0].field, 'part');
  assert.equal(kt.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: a, part: 'YEAR', year: 2026 }).code, 'FORBIDDEN');
  const plainPdf = ok(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: a })).data;
  assert.equal(plainPdf.part, undefined);
  assert.equal(pdfHeadOf(lastDoc(env)).title[0], 'Lý lịch thiết bị');
  ok(c.write('equipment.archive', { equipment_id: none, reason: 'Thanh lý' }, { expected_version: 1 }));
  assert.equal(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: none, part: 'YEAR', year: 2026 }).code, 'NOT_FOUND');
});

test('PDF ghi bản kế hoạch năm đã duyệt chỉ khi bản đó có máy này', () => {
  const { env, a, none } = setup();
  const eq = (id) => env.rows('Equipment').find((e) => e.equipment_id === id);
  const real = env.g.annualSnapshot_, rows = env.g.readRows_;
  env.g.readRows_ = (n) => (n === 'AnnualPlans' ? [{ annual_plan_id: 'x', year: 2026, status: 'APPROVED', annual_plan_code: 'KHN-2026-02', archived_at: '' }] : rows(n));
  env.g.annualSnapshot_ = () => ({ groups: [{ rows: [{ equipment_id: a }] }] });
  try {
    assert.equal(env.g.eqYearApproved_(eq(a), 2026).annual_plan_code, 'KHN-2026-02');
    assert.equal(env.g.eqYearApproved_(eq(none), 2026), null);
    assert.equal(env.g.eqYearApproved_(eq(a), 2027), null);
  } finally { env.g.annualSnapshot_ = real; env.g.readRows_ = rows; }
});

test('PDF có nội dung từng kế hoạch theo checklist đang dùng: hạng mục, giới hạn, cách làm, các ngày trong năm; chưa gắn checklist thì ghi rõ', () => {
  const { env, c, c3, b } = setup();
  const tpl = uuid(), items = [
    { label_vi: 'Thay lọc khí (mỗi 1000 h)', label_zh: '更换空滤芯（每1000 h）', result_type: 'PASS_FAIL', required: true, safety_note_vi: 'Cách làm: Dừng máy, xả áp về 0. Không đạt: Báo tổ trưởng.', safety_note_zh: '做法：停机泄压至0。' },
    { label_vi: 'Ghi số đo: Điện trở cách điện', label_zh: '记录测量值：绝缘电阻', result_type: 'NUMBER', unit: 'MΩ', min_value: 1, required: true }];
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'KB-01 · Bảo dưỡng quý', form_code: 'BM-CĐ-03-03a', items }));
  const q = uuid(), simple = uuid(), simpleTpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: simpleTpl, template_name_vi: 'Vệ sinh', items: [{ label_vi: 'Lau máy', result_type: 'PASS_FAIL', required: true }] }));
  ok(c.write('maintenance.plan.edit', { plan_id: q, equipment_id: b, title_vi: 'Bảo dưỡng quý', title_zh: '季度保养', interval_type: 'DATES', plan_dates: '2027-03-19,2027-06-18', checklist_template_id: tpl, safety_note_vi: 'Khóa và treo biển' }));
  ok(c.write('maintenance.plan.edit', { plan_id: simple, equipment_id: b, title_vi: 'Vệ sinh', interval_type: 'DAY', interval_value: 7, anchor_date: '2027-01-04', checklist_template_id: simpleTpl }));
  const make = () => { ok(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: b, part: 'YEAR', year: 2027 })); return lastDoc(env); };
  let d = make();
  const ch = d.body.children, at0 = ch.findIndex((x) => x.kind === 'p' && String(x.text).startsWith('Nội dung bảo trì từng việc'));
  const end = ch.findIndex((x) => x.kind === 'p' && String(x.text).startsWith('Kế hoạch và thực hiện từng lần'));
  assert.ok(at0 > ch.findIndex((x) => x.kind === 'p' && String(x.text).startsWith('Kế hoạch 12 tháng')) && end > at0, 'đứng giữa bảng 12 tháng và bảng từng lần');
  const part = ch.slice(at0, end), texts = part.filter((x) => x.kind === 'p').map((x) => String(x.text));
  const after = (title) => { const i = part.findIndex((x) => x.kind === 'p' && String(x.text).startsWith(title)); return { info: String(part[i + 1].text), next: part[i + 2] }; };
  const quarter = after('Bảo dưỡng quý');
  assert.ok(quarter.info.includes('19/03, 18/06') && quarter.info.includes('BM-CĐ-03-03a') && /KH-\d+/.test(quarter.info), quarter.info);
  const g = grid(quarter.next);
  assert.deepEqual(g[0].map(vi), ['#', 'Hạng mục – tiêu chuẩn', 'Giới hạn', 'Cách làm, lưu ý']);
  assert.deepEqual(g.slice(1), [
    ['1', 'Thay lọc khí (mỗi 1000 h)\n更换空滤芯（每1000 h）', '', 'Cách làm: Dừng máy, xả áp về 0. Không đạt: Báo tổ trưởng.\n做法：停机泄压至0。'],
    ['2', 'Ghi số đo: Điện trở cách điện\n记录测量值：绝缘电阻', '≥ 1 MΩ', '']]);
  assert.ok(texts.some((t) => t.startsWith('⚠') && t.includes('Khóa và treo biển')), 'lưu ý an toàn của kế hoạch');
  const weekly = after('Vệ sinh');
  assert.ok(weekly.info.includes('Mỗi 7 ngày'), 'nhiều lần: ghi chu kỳ thay cho danh sách ngày: ' + weekly.info);
  assert.deepEqual(grid(weekly.next).map((x) => x.map((t) => vi(t).split('\n')[0])), [['#', 'Hạng mục – tiêu chuẩn'], ['1', 'Lau máy']], 'không có giới hạn, cách làm thì bỏ hai cột');
  assert.ok(String(after('Việc của máy 02').next.text).startsWith('Kế hoạch này chưa gắn checklist'));
  // Sửa checklist → tệp lấy phiên bản mới nhất
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'KB-01 · Bảo dưỡng quý', items: [items[0], { ...items[1], max_value: 500 }, { label_vi: 'Vệ sinh két gió', result_type: 'PASS_FAIL', required: true }] }, { expected_version: 1 }));
  d = make();
  const all = d.body.children.filter((x) => x.kind === 'table').map((t) => grid(t)).find((t) => vi(t[0][1]) === 'Hạng mục – tiêu chuẩn' && t.length > 2);
  assert.equal(all.length, 4);
  assert.deepEqual([all[2][2], all[3][1].split('\n')[0]], ['1–500 MΩ', 'Vệ sinh két gió']);
});
