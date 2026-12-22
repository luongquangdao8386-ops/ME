// d4.52 M&E – In hồ sơ tháng: một PDF cả tập (trang đầu mục lục + việc chưa xong + ô ký cả tập; mỗi phiếu BT/SC một trang theo mẫu phiếu;
// bảng kiểm định, bảng dịch vụ nhà thầu), dựng nhiều lượt, lưu Drive HoSo/YYYY/MM, danh sách đã lưu, tải lại.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN, pdfHeadOf } from '../helpers.mjs';

const T = (s) => s + ':00+07:00';
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const nowIso = (env, minutes = 0) => env.g.isoVN_(new env.clock.Date(env.clock.Date.now() + minutes * 60000));
const uidOf = (env, code) => env.rows('Users').find((u) => u.employee_code === code).user_id;
const vi = (s) => String(s).split(' · ')[0];
const sub = (r) => (r.errors && r.errors[0] ? r.errors[0].code : r.code);

function setup() {
  const env = freshServer({ now: T('2026-10-20T10:00') });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const c3 = userClient(env, 'U-C3', 3, '694127');
  c3.reauth = () => c3.call('auth.reauth', { pin: '694127' }).data.reauth_token;
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const hd = userClient(env, 'U-HD', 2, '583019', 'HD_KD');
  const cat = uuid(), cat2 = uuid(), locA = uuid(), locA1 = uuid(), locB = uuid();
  ok(c.write('lookup.edit', { value_id: cat, group_key: 'EQUIPMENT_CATEGORY', code: 'AIR_COMP', name_vi: 'Máy nén khí' }));
  ok(c.write('lookup.edit', { value_id: cat2, group_key: 'EQUIPMENT_CATEGORY', code: 'PUMP', name_vi: 'Bơm' }));
  ok(c.write('location.edit', { location_id: locA, location_code: 'XA', name_vi: 'Xưởng A', type: 'WORKSHOP' }));
  ok(c.write('location.edit', { location_id: locA1, location_code: 'XA1', name_vi: 'Xưởng A – line 1', parent_location_id: locA }));
  ok(c.write('location.edit', { location_id: locB, location_code: 'XB', name_vi: 'Xưởng B', type: 'WORKSHOP' }));
  const eq = uuid(), eq2 = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01', category_id: cat, location_id: locA1 }));
  ok(c.write('equipment.create', { equipment_id: eq2, name_vi: 'Bơm nước 01', category_id: cat2, location_id: locB }));
  const tpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Bảo dưỡng máy nén', items: [
    { label_vi: 'Kiểm tra dầu', result_type: 'PASS_FAIL', required: true }] }));
  return { env, c, c3, kt, hd, eq, eq2, cat, cat2, locA, locB, tpl, ktId: uidOf(env, 'U-KT') };
}

/** Phiếu BT xong hôm nay (kế hoạch mốc hôm nay) */
function doneWo(ctx, eq, title) {
  const { env, c, c3, kt, tpl, ktId } = ctx;
  const plan = uuid();
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: title, interval_type: 'MONTH', interval_value: 1,
    anchor_date: env.g.todayVN_(), checklist_template_id: tpl, assignee_user_id: ktId }));
  const w = env.rows('WorkOrders').find((x) => x.plan_id === plan);
  const r1 = env.rows('WorkOrderResults').find((r) => r.work_order_id === w.work_order_id);
  const cur = () => env.rows('WorkOrders').find((x) => x.work_order_id === w.work_order_id).record_version;
  ok(kt.write('maintenance.execute', { work_order_id: w.work_order_id, start_at: nowIso(env, -60) }, { expected_version: cur() }));
  ok(kt.write('maintenance.execute', { work_order_id: w.work_order_id, end_at: nowIso(env, -5), overall_result: 'PASS',
    results: [{ result_id: r1.result_id, result_status: 'PASS' }] }, { expected_version: cur() }));
  ok(kt.write('maintenance.submit', { work_order_id: w.work_order_id }, { expected_version: cur() }));
  ok(c3.write('maintenance.accept', { work_order_id: w.work_order_id, decision: 'ACCEPT' }, { expected_version: cur(), reauth_token: c3.reauth() }));
  return env.rows('WorkOrders').find((x) => x.work_order_id === w.work_order_id);
}

function doneRepair(ctx, eq) {
  const { env, c, c3, kt, ktId } = ctx;
  const id = uuid();
  ok(kt.write('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Máy nóng, báo lỗi nhiệt', severity: 'HIGH', machine_stopped: true }));
  ok(c3.write('repair.assign', { repair_id: id, assignee_user_id: ktId }, { expected_version: 1 }));
  env.clock.advance(60 * 60000);
  const ver = () => env.rows('Repairs').find((x) => x.repair_id === id).record_version;
  ok(kt.write('repair.process', { repair_id: id, repair_start_at: nowIso(env, -50), diagnosis_vi: 'Quạt kẹt', action_vi: 'Vệ sinh quạt',
    repair_end_at: nowIso(env, -10), restored_at: nowIso(env, -5), test_run_result: 'PASS' }, { expected_version: ver() }));
  ok(kt.write('repair.submit', { repair_id: id }, { expected_version: ver() }));
  ok(c.write('repair.accept', { repair_id: id, decision: 'PASS' }, { expected_version: ver(), reauth_token: c.reauth() }));
  return env.rows('Repairs').find((x) => x.repair_id === id);
}

function inspAndService(ctx) {
  const { c, c3, hd, eq } = ctx;
  const type = uuid(), req = uuid(), insp = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: type, code: 'AP_LUC', name_vi: 'Kiểm định bình chịu áp lực', default_interval_months: 12 }));
  ok(c.write('inspection.requirement.edit', { requirement_id: req, equipment_id: eq, inspection_type_id: type }));
  ok(hd.write('inspection.submit', { inspection_id: insp, requirement_id: req, inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30', result: 'PASS', certificate_number: 'CN-1' }));
  ok(c3.write('inspection.approve', { inspection_id: insp, decision: 'APPROVE' }, { expected_version: 1, reauth_token: c3.reauth() }));
  const con = uuid(), ce = uuid(), sv = uuid();
  ok(hd.write('contract.create', { contract_id: con, title_vi: 'Bảo trì máy nén', start_date: '2026-01-01', end_date: '2026-12-31',
    equipment: [{ contract_equipment_id: ce, equipment_id: eq, service_vi: 'Thay lọc, dầu', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-12-15' }],
    services: [{ service_id: sv, contract_equipment_id: ce, due_date: '2026-10-15' }] }));
  ok(hd.write('contract.service.record', { service_id: sv, performed_at: '2026-10-16', result_vi: 'Đã thay lọc gió' }, { expected_version: 1 }));
}

/** Chạy trọn: start → step tới hết → finish */
function printAll(cl, payload) {
  const s = ok(cl.call('dossier.start', payload)).data;
  let next = 0, steps = 0;
  while (next < s.total) { const r = ok(cl.call('dossier.step', { job_id: s.job_id, next })).data; next = r.next; steps++; assert.ok(steps < 50); }
  const f = ok(cl.call('dossier.finish', { job_id: s.job_id })).data;
  return { s, f, steps };
}

const docOf = (env, f) => [...env.drive._docs.values()].find((d) => f.file_name.startsWith('HoSo_ME_') && d.saved && d.body.children.some((x) => x.kind === 'pagebreak')) || [...env.drive._docs.values()].pop();
const lastDoc = (env) => [...env.drive._docs.values()].pop();
const tableAfter = (d, heading) => {
  const ch = d.body.children;
  const i = ch.findIndex((x) => x.kind === 'p' && String(x.text).startsWith(heading));
  assert.ok(i >= 0, 'có mục ' + heading);
  return ch.slice(i + 1).find((x) => x.kind === 'table');
};
const rowsOf = (t) => Array.from(t.rows).slice(1).map((r) => Array.from(r.cells, (c) => c.getText()));
/** Các phần sau mỗi ngắt trang: dải đầu (bảng đầu tiên sau ngắt) */
const partsOf = (d) => {
  const ch = d.body.children, out = [];
  ch.forEach((x, i) => { if (x.kind === 'pagebreak') out.push(pdfHeadOf({ body: { children: ch.slice(i + 1) } })); });
  return out;
};

test('hồ sơ tháng: trang đầu (mục lục, việc chưa xong, ô ký), mỗi phiếu một trang có "Phần N/T", bảng kiểm định + dịch vụ; lưu Drive HoSo/YYYY/MM; danh sách + tải lại', () => {
  const ctx = setup();
  const { env, c, c3, kt, eq, eq2 } = ctx;
  ok(c.write('settings.edit', { changes: { pdf_form_codes: { DOSSIER: 'BM-HS-01', WORK_ORDER: 'BM-CĐ-03-03' } } }, { reauth_token: c.reauth() }));
  inspAndService(ctx);
  const wo = doneWo(ctx, eq, 'Bảo dưỡng tháng');
  const rp = doneRepair(ctx, eq2);
  // Việc chưa xong: phiếu BT hạn hôm nay chưa làm + sự cố mới báo
  ok(c3.write('maintenance.wo.create', { work_order_id: uuid(), equipment_id: eq2, title_vi: 'Siết bu lông', due_date: '2026-10-05' }));
  ok(c3.write('maintenance.wo.create', { work_order_id: uuid(), equipment_id: eq2, title_vi: 'Chưa tới hạn', due_date: '2026-10-28' }));
  ok(kt.write('repair.report', { repair_id: uuid(), equipment_id: eq, symptom_vi: 'Rò khí', severity: 'LOW' }));

  const { s, f, steps } = printAll(c3, { ym: '2026-10' });
  assert.deepEqual(s.counts, { W: 1, R: 1, I: 1, S: 1, open_wo: 1, open_rp: 1 });
  assert.equal(s.total, 4);
  assert.deepEqual(s.sections.map((x) => x.k), ['W', 'R', 'I', 'S']);
  assert.match(s.code, /^BC-2610-\d{3}$/);
  assert.ok(steps >= 1);
  assert.equal(f.file_name, 'HoSo_ME_2026-10.pdf');
  assert.ok(f.file_id, 'mặc định lưu Drive');
  assert.ok(Buffer.from(f.content_b64, 'base64').toString('utf8').startsWith('%PDF'));

  const d = lastDoc(env);
  assert.equal(d.page.w, 595, 'A4 đứng');
  const h = pdfHeadOf(d);
  assert.equal(h.title[0], 'Hồ sơ cơ điện tháng 10/2026');
  assert.equal(h.title[1], '2026年10月机电档案');
  assert.ok(h.codes.includes('BM-HS-01'), 'mã biểu mẫu của tập');
  assert.ok(h.codes.includes(s.code));
  const toc = rowsOf(tableAfter(d, 'Mục lục'));
  assert.equal(toc.length, 4);
  assert.equal(toc[0][2], wo.work_order_code);
  assert.equal(toc[1][2], rp.repair_code);
  assert.ok(toc[0][3].includes('Máy nén khí 01'));
  const open = rowsOf(tableAfter(d, 'Việc chưa xong'));
  assert.equal(open.length, 2, 'phiếu chưa tới hạn không tính');
  assert.ok(open.some((r) => r.join('|').includes('Siết bu lông')));
  assert.ok(open.some((r) => r.join('|').includes('Rò khí')));
  assert.ok(d.body.children.some((x) => x.kind === 'p' && String(x.text).startsWith('Xác nhận cả tập')), 'ô ký cả tập');
  // 4 phần, mỗi phần sau một ngắt trang, có "Phần N/4"
  const parts = partsOf(d);
  assert.equal(parts.length, 4);
  parts.forEach((p, i) => assert.ok(p.codes.includes('Phần · 部分: ' + (i + 1) + '/4'), p.codes));
  assert.ok(parts[0].codes.includes('BM-CĐ-03-03'), 'phiếu BT in đúng mẫu phiếu');
  assert.ok(parts[0].codes.includes(wo.work_order_code));
  assert.ok(parts[1].codes.includes(rp.repair_code));
  assert.equal(parts[2].title[0], 'Kiểm định – hiệu chuẩn trong tháng');
  assert.equal(parts[3].title[0], 'Dịch vụ nhà thầu trong tháng');
  assert.ok(d.text().includes('CN-1') && d.text().includes('Đã thay lọc gió'));
  assert.ok(d.footer.children[0].text.includes(s.code));
  // app nhận tệp rồi báo dọn: tài liệu tạm vào thùng rác; trạng thái việc đã xóa
  ok(c3.call('dossier.cancel', { job_id: s.job_id }));
  assert.ok(env.drive._files.get(d.id).trashed);
  assert.ok(!Object.keys(env.props.getProperties()).some((k) => k.startsWith('MEDS_')), 'không sót trạng thái');

  // Drive HoSo/2026/10, riêng tư, có mô tả
  const file = env.drive._files.get(f.file_id);
  const path = []; let p = file.parent;
  while (p) { const fo = env.drive._folders.get(p); if (!fo) break; path.unshift(fo.name); p = fo.parent; }
  assert.deepEqual(path.slice(-3), ['HoSo', '2026', '10']);
  assert.notEqual(file.access, 'ANYONE_WITH_LINK');
  assert.equal(JSON.parse(file.description).code, s.code);
  assert.ok(env.rows('AuditLogs').some((a) => a.action === 'dossier.print' && a.entity_id === '2026-10'));

  // Danh sách + tải lại
  const l = ok(c3.call('dossier.list', {})).data;
  assert.equal(l.year, '2026');
  assert.deepEqual(l.years, ['2026']);
  assert.equal(l.items.length, 1);
  assert.equal(l.items[0].file_id, f.file_id);
  assert.equal(l.items[0].ym, '2026-10');
  assert.equal(l.items[0].sections, 4);
  assert.deepEqual(ok(c3.call('dossier.list', { year: '2025' })).data.items, []);
  const g = ok(c.call('dossier.get', { file_id: f.file_id })).data;
  assert.equal(g.file_name, 'HoSo_ME_2026-10.pdf');
  assert.equal(g.content_b64, f.content_b64);
  assert.equal(c3.call('dossier.get', { file_id: 'nope' }).code, 'NOT_FOUND');
  // Tệp Drive khác của app (không phải hồ sơ) không tải được qua đây
  const other = [...env.drive._files.values()].find((x) => !x.description && !x.trashed);
  if (other) assert.equal(c3.call('dossier.get', { file_id: other.id }).code, 'NOT_FOUND');
});

test('hồ sơ tháng: lọc khu vực (gồm khu vực con) + loại thiết bị; không lưu Drive; tên tệp có mã lọc', () => {
  const ctx = setup();
  const { c3, eq, eq2, cat, locA, locB } = ctx;
  doneWo(ctx, eq, 'BT máy nén');
  doneWo(ctx, eq2, 'BT bơm');
  const a = printAll(c3, { ym: '2026-10', location_id: locA, drive: false });
  assert.equal(a.s.counts.W, 1);
  assert.equal(a.f.file_id, '', 'không lưu Drive');
  assert.equal(a.f.file_name, 'HoSo_ME_2026-10_XA.pdf');
  const b = printAll(c3, { ym: '2026-10', category_id: cat, drive: false });
  assert.equal(b.s.counts.W, 1);
  assert.equal(b.f.file_name, 'HoSo_ME_2026-10_AIR_COMP.pdf');
  assert.equal(sub(c3.call('dossier.start', { ym: '2026-10', location_id: locB, category_id: cat })), 'DOSSIER_EMPTY');
  assert.equal(sub(c3.call('dossier.start', { ym: '2026-10', location_id: uuid() })), 'NOT_FOUND');
  assert.deepEqual(ok(c3.call('dossier.list', {})).data.items, [], 'không lưu Drive thì không vào danh sách');
});

test('hồ sơ tháng: quyền, tháng sai/tương lai, tháng trống; việc của người khác; bước lặp; lượt đang chạy; việc đã xong; hủy', () => {
  const ctx = setup();
  const { env, c, c3, kt, eq } = ctx;
  assert.equal(kt.call('dossier.start', { ym: '2026-10' }).code, 'FORBIDDEN');
  assert.equal(kt.call('dossier.list', {}).code, 'FORBIDDEN');
  assert.equal(sub(c3.call('dossier.start', { ym: '2026-11' })), 'DS_FUTURE_MONTH');
  assert.equal(sub(c3.call('dossier.start', { ym: '2026-13' })), 'INVALID_VALUE');
  assert.equal(sub(c3.call('dossier.start', { ym: '2026-10' })), 'DOSSIER_EMPTY');
  doneWo(ctx, eq, 'BT');
  doneWo(ctx, ctx.eq2, 'BT 2');
  const s = ok(c3.call('dossier.start', { ym: '2026-10' })).data;
  assert.equal(s.total, 2);
  // Người khác không bước/hủy được
  assert.equal(c.call('dossier.step', { job_id: s.job_id, next: 0 }).code, 'FORBIDDEN');
  assert.equal(c.call('dossier.cancel', { job_id: s.job_id }).code, 'FORBIDDEN');
  // Chưa xong thì chưa kết thúc
  assert.equal(sub(c3.call('dossier.finish', { job_id: s.job_id })), 'JOB_NOT_DONE');
  // Lượt đang giữ → JOB_BUSY
  const key = 'MEDS_' + s.job_id;
  const job = env.g.dsJobGet_(s.job_id);
  job.lease = env.clock.Date.now() + 60000;
  env.g.dsJobPut_(job);
  assert.equal(sub(c3.call('dossier.step', { job_id: s.job_id, next: 0 })), 'JOB_BUSY');
  job.lease = 0; env.g.dsJobPut_(job);
  const r1 = ok(c3.call('dossier.step', { job_id: s.job_id, next: 0 })).data;
  assert.equal(r1.done, true);
  // Gửi lại "next" cũ (app mất trả lời): trả trạng thái máy chủ, không dựng lại
  const n0 = lastDoc(env).body.children.length;
  const r2 = ok(c3.call('dossier.step', { job_id: s.job_id, next: 0 })).data;
  assert.equal(r2.next, 2);
  assert.equal(lastDoc(env).body.children.length, n0, 'không in trùng');
  const f1 = ok(c3.call('dossier.finish', { job_id: s.job_id })).data;
  // Gọi lại sau khi xong (app mất phản hồi): đúng tệp đó, không thêm tệp (d4.60); app nhận xong thì dọn
  assert.equal(ok(c3.call('dossier.finish', { job_id: s.job_id })).data.file_id, f1.file_id);
  assert.equal(ok(c3.call('dossier.list', { year: '2026' })).data.items.length, 1);
  assert.equal(ok(c3.call('dossier.cancel', { job_id: s.job_id })).data.cancelled, true);
  assert.equal(sub(c3.call('dossier.finish', { job_id: s.job_id })), 'JOB_GONE');
  assert.equal(sub(c3.call('dossier.step', { job_id: s.job_id, next: 2 })), 'JOB_GONE');
  assert.ok(!env.props.getProperty(key));
  // Hủy: tài liệu tạm vào thùng rác
  const s2 = ok(c3.call('dossier.start', { ym: '2026-10', drive: false })).data;
  const docId = env.g.dsJobGet_(s2.job_id).doc_id;
  assert.equal(ok(c3.call('dossier.cancel', { job_id: s2.job_id })).data.cancelled, true);
  assert.ok(env.drive._files.get(docId).trashed);
  assert.equal(ok(c3.call('dossier.cancel', { job_id: s2.job_id })).data.cancelled, false);
});

test('hồ sơ tháng: lượt hỏng giữa chừng bỏ phần dở, bước lại không in trùng; việc bỏ dở quá 6 giờ được dọn', () => {
  const ctx = setup();
  const { env, c3, eq, eq2 } = ctx;
  doneWo(ctx, eq, 'BT 1');
  doneWo(ctx, eq2, 'BT 2');
  const s = ok(c3.call('dossier.start', { ym: '2026-10', drive: false })).data;
  const docId = env.g.dsJobGet_(s.job_id).doc_id;
  const n0 = env.drive._docs.get(docId).body.children.length;
  // Hỏng sau khi đã thêm ngắt trang + một phần phiếu
  const orig = env.g.entityBody_;
  env.g.entityBody_ = (pd) => { pd.body.appendParagraph('dở dang'); throw new Error('boom'); };
  const bad = c3.call('dossier.step', { job_id: s.job_id, next: 0 });
  assert.equal(bad.ok, false);
  env.g.entityBody_ = orig;
  assert.equal(env.g.dsJobGet_(s.job_id).lease, 0, 'nhả việc sau lỗi');
  assert.equal(env.g.dsJobGet_(s.job_id).next, 0);
  let next = 0;
  while (next < s.total) next = ok(c3.call('dossier.step', { job_id: s.job_id, next })).data.next;
  const d = env.drive._docs.get(docId);
  assert.ok(!d.text().includes('dở dang'), 'phần dở đã bỏ');
  assert.equal(d.body.children.filter((x) => x.kind === 'pagebreak').length, 2);
  assert.ok(d.body.children.length > n0);
  ok(c3.call('dossier.finish', { job_id: s.job_id }));
  // Việc bỏ dở > 6 giờ: lần start sau dọn
  const s2 = ok(c3.call('dossier.start', { ym: '2026-10', drive: false })).data;
  const doc2 = env.g.dsJobGet_(s2.job_id).doc_id;
  env.clock.advance(7 * 3600000);
  ok(c3.call('dossier.start', { ym: '2026-10', drive: false }));
  assert.equal(env.g.dsJobGet_(s2.job_id), null);
  assert.ok(env.drive._files.get(doc2).trashed);
});
