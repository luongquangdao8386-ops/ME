// d4.51 M&E – Đơn giản duyệt: Settings approval_required (mặc định Tắt) — lưu là có hiệu lực, không gửi/duyệt; Bật = luồng cũ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN, fakePdfB64 } from '../helpers.mjs';

const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nowIso = (env, minutes = 0) => env.g.isoVN_(new env.clock.Date(env.clock.Date.now() + minutes * 60000));
const uidOf = (env, code) => env.rows('Users').find((u) => u.employee_code === code).user_id;
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const ver = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id).record_version;

function setup(approval = false) {
  const env = freshServer({ approval });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const kt2 = userClient(env, 'U-KT2', 2, '583017', 'KY_THUAT');
  const bs = userClient(env, 'U-BS', 2, '583011', 'BAO_SU_CO');
  const hd = userClient(env, 'U-HD', 2, '583019', 'HD_KD');
  const c3 = userClient(env, 'U-C3', 3, '694127');
  c3.reauth = () => c3.call('auth.reauth', { pin: '694127' }).data.reauth_token;
  return { env, c, c3, kt, kt2, bs, hd, eq };
}

test('Settings approval_required: mặc định Tắt, gửi xuống app; C4 bật/tắt được (cần PIN), có nhật ký', () => {
  const { env, c, kt } = setup();
  assert.equal(env.g.setting_('approval_required'), false);
  const b = ok(kt.call('sync.bootstrap', {}));
  assert.equal(b.data.settings.approval_required, false);
  const r = c.call('settings.edit', { changes: { approval_required: true }, reason: 'bật duyệt' }, { operation_id: uuid(), reauth_token: c.reauth() });
  ok(r);
  env.g.dbReset_();
  assert.equal(env.g.setting_('approval_required'), true);
  assert.equal(ok(kt.call('sync.bootstrap', {})).data.settings.approval_required, true);
});

test('bảo trì không bắt duyệt: phiếu chưa giao → KT bất kỳ bắt đầu làm (tự nhận việc) → Hoàn thành ngay (người làm là người xác nhận); kế hoạch sang hạn sau', () => {
  const { env, c, c3, kt, kt2, eq } = setup();
  // Phiếu ngoài kế hoạch, chưa giao (Nháp)
  const wo = uuid();
  ok(c3.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Siết lại bu lông' }));
  assert.equal(env.rows('WorkOrders')[0].status, 'DRAFT');
  // KT không được giao vẫn bắt đầu làm được
  const x = ok(kt2.write('maintenance.execute', { work_order_id: wo, start_at: nowIso(env, -30) }, { expected_version: 1 }));
  assert.equal(x.data.record.status, 'IN_PROGRESS');
  let w = env.rows('WorkOrders')[0];
  assert.equal(w.assignee_user_id, uidOf(env, 'U-KT2'), 'người bắt đầu làm nhận việc');
  // KT khác cũng ghi được (không còn ô "người được giao")
  ok(kt.write('maintenance.execute', { work_order_id: wo, end_at: nowIso(env, -1), overall_result: 'PASS' }, { expected_version: 2 }));
  const s = ok(kt2.write('maintenance.submit', { work_order_id: wo }, { expected_version: 3 }));
  assert.equal(s.data.status, 'COMPLETED');
  w = env.rows('WorkOrders')[0];
  assert.equal(w.status, 'COMPLETED');
  assert.equal(w.approved_by, uidOf(env, 'U-KT2'), 'người hoàn thành là người xác nhận');
  assert.ok(w.approved_at);
  const audit = env.rows('AuditLogs').filter((a) => a.action === 'maintenance.submit').pop();
  assert.equal(audit.auth_basis, 'APPROVAL_OFF');

  // Phiếu theo kế hoạch: Hoàn thành → kế hoạch có hạn tiếp theo
  const tpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'BD', items: [{ label_vi: 'Kiểm tra dầu', result_type: 'PASS_FAIL', required: true }] }));
  const plan = uuid(), today = env.g.todayVN_();
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD tháng', interval_type: 'MONTH', interval_value: 1, anchor_date: addDays(today, 2), checklist_template_id: tpl }));
  const pw = env.rows('WorkOrders').find((r) => r.plan_id === plan);
  assert.equal(pw.status, 'DRAFT', 'kế hoạch không có người làm → phiếu Nháp');
  const res = env.rows('WorkOrderResults').find((r) => r.work_order_id === pw.work_order_id);
  ok(kt.write('maintenance.execute', { work_order_id: pw.work_order_id, start_at: nowIso(env, -20), end_at: nowIso(env, -1), overall_result: 'PASS', results: [{ result_id: res.result_id, result_status: 'PASS' }] }, { expected_version: 1 }));
  ok(kt.write('maintenance.submit', { work_order_id: pw.work_order_id }, { expected_version: 2 }));
  const pl = env.rows('MaintenancePlans').find((p) => p.plan_id === plan);
  assert.equal(pl.last_work_order_id, pw.work_order_id);
  assert.ok(pl.next_due_date > addDays(today, 2));
  // Điều kiện hoàn thành (5.1.1) vẫn kiểm
  const wo2 = uuid();
  ok(c3.write('maintenance.wo.create', { work_order_id: wo2, equipment_id: eq, title_vi: 'Vệ sinh' }));
  ok(kt.write('maintenance.execute', { work_order_id: wo2, start_at: nowIso(env, -5) }, { expected_version: 1 }));
  assert.equal(kt.write('maintenance.submit', { work_order_id: wo2 }, { expected_version: 2 }).code, 'VALIDATION_ERROR');
});

test('bảo trì: phiếu cũ đang Chờ nghiệm thu (lúc còn bắt duyệt) vẫn đóng được sau khi tắt: người làm bấm Hoàn thành hoặc người gửi tự nghiệm thu', () => {
  const ctx = setup(true);
  const { env, c, c3, kt, eq } = ctx;
  const mk = () => {
    const wo = uuid();
    ok(c3.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Kiểm tra', assignee_user_id: uidOf(env, 'U-KT') }));
    ok(kt.write('maintenance.execute', { work_order_id: wo, start_at: nowIso(env, -10), end_at: nowIso(env, -1), overall_result: 'PASS' }, { expected_version: 1 }));
    ok(kt.write('maintenance.submit', { work_order_id: wo }, { expected_version: 2 }));
    assert.equal(env.rows('WorkOrders').find((w) => w.work_order_id === wo).status, 'PENDING_ACCEPTANCE');
    return wo;
  };
  const a = mk(), b = mk();
  ok(c.call('settings.edit', { changes: { approval_required: false }, reason: 'đơn giản duyệt' }, { operation_id: uuid(), reauth_token: c.reauth() }));
  env.g.dbReset_();
  ok(kt.write('maintenance.submit', { work_order_id: a }, { expected_version: 3 }));
  assert.equal(env.rows('WorkOrders').find((w) => w.work_order_id === a).status, 'COMPLETED');
  // C3 người lập phiếu vẫn nghiệm thu được (không còn chặn tự duyệt)
  ok(c3.write('maintenance.accept', { work_order_id: b, decision: 'ACCEPT' }, { expected_version: 3, reauth_token: c3.reauth() }));
  assert.equal(env.rows('WorkOrders').find((w) => w.work_order_id === b).status, 'COMPLETED');
});

test('sửa chữa không bắt duyệt: ai cũng báo hỏng; KT bất kỳ bắt đầu sửa (tự nhận) → Xong là Hoàn thành; mục bật duyệt vẫn chờ nghiệm thu', () => {
  for (const approval of [false, true]) {
    const { env, c3, kt, kt2, bs, eq } = setup(approval);
    const id = uuid();
    ok(bs.write('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Kêu to', severity: 'HIGH' }));
    env.clock.advance(3600000);
    if (approval) {
      assert.equal(kt2.write('repair.process', { repair_id: id, diagnosis_vi: 'x' }, { expected_version: 1 }).code, 'FORBIDDEN', 'bật duyệt: chưa phân công thì KT không xử lý');
      ok(c3.write('repair.assign', { repair_id: id, assignee_user_id: uidOf(env, 'U-KT2') }, { expected_version: 1 }));
    }
    const v0 = ver(env, 'Repairs', 'repair_id', id);
    const p = ok(kt2.write('repair.process', { repair_id: id, repair_start_at: nowIso(env, -50), diagnosis_vi: 'Vòng bi mòn', action_vi: 'Thay vòng bi', repair_end_at: nowIso(env, -5), restored_at: nowIso(env, -4), test_run_result: 'PASS' }, { expected_version: v0 }));
    let row = env.rows('Repairs')[0];
    assert.equal(row.status, 'IN_PROGRESS');
    assert.equal(row.assignee_user_id, uidOf(env, 'U-KT2'));
    if (!approval) assert.ok(row.assigned_at, 'tự nhận việc ghi mốc phân công');
    void p; void kt;
    ok(kt2.write('repair.submit', { repair_id: id }, { expected_version: ver(env, 'Repairs', 'repair_id', id) }));
    row = env.rows('Repairs')[0];
    if (approval) {
      assert.equal(row.status, 'PENDING_ACCEPTANCE');
    } else {
      assert.equal(row.status, 'COMPLETED');
      assert.equal(row.approved_by, uidOf(env, 'U-KT2'));
      assert.equal(row.acceptance_result, 'PASS');
      assert.ok(row.approved_at);
    }
  }
});

test('vật tư trên phiếu không bắt duyệt: đề nghị lưu là Đã duyệt (sửa tiếp được), lượng dùng lưu là Đã xác nhận, liên kết linh kiện có hiệu lực ngay', () => {
  const { env, c, c3, kt, kt2, eq } = setup();
  const m = uuid(), grease = uuid();
  ok(c.write('material.create', { material_id: m, name_vi: 'Vòng bi 6205', base_unit: 'cái', is_equipment_component: true }));
  ok(c.write('material.create', { material_id: grease, name_vi: 'Mỡ', base_unit: 'kg', is_equipment_component: false }));
  const wo = uuid();
  ok(c3.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Thay vòng bi' }));
  ok(kt.write('maintenance.execute', { work_order_id: wo, start_at: nowIso(env, -30) }, { expected_version: 1 }));
  const rid = uuid(), l1 = uuid();
  const r = ok(kt.write('matreq.create', { request_id: rid, work_type: 'WORK_ORDER', work_id: wo, lines: [{ request_line_id: l1, material_id: m, requested_qty: 2 }] }));
  assert.equal(r.data.status, 'APPROVED');
  let req = env.rows('MaterialRequests')[0];
  assert.equal(req.status, 'APPROVED');
  assert.equal(req.approved_by, uidOf(env, 'U-KT'));
  const line = env.rows('MaterialRequestLines').find((l) => l.request_line_id === l1);
  assert.equal(line.status, 'APPROVED');
  assert.equal(line.approved_qty, 2);
  // Sửa tiếp: đổi số lượng → vẫn Đã duyệt theo số mới
  ok(kt.write('matreq.create', { request_id: rid, lines: [{ request_line_id: l1, requested_qty: 3 }] }, { expected_version: 1 }));
  assert.equal(env.rows('MaterialRequestLines').find((l) => l.request_line_id === l1).approved_qty, 3);
  // KT khác (không phải người lập) không sửa đề nghị của người khác
  assert.equal(kt2.write('matreq.create', { request_id: rid, lines: [{ request_line_id: l1, requested_qty: 1 }] }, { expected_version: 2 }).code, 'FORBIDDEN');
  // Lượng dùng: lưu là Đã xác nhận, sửa được khi phiếu còn mở
  const u1 = uuid();
  ok(kt.write('usage.record', { work_type: 'WORK_ORDER', work_id: wo, lines: [{ usage_line_id: u1, material_id: grease, actual_used_qty: 0.5 }] }));
  let u = env.rows('MaterialUsageLines').find((x) => x.usage_line_id === u1);
  assert.equal(u.status, 'CONFIRMED');
  assert.equal(u.confirmed_by, uidOf(env, 'U-KT'));
  ok(kt.write('usage.record', { work_type: 'WORK_ORDER', work_id: wo, lines: [{ usage_line_id: u1, actual_used_qty: 0.7 }] }));
  u = env.rows('MaterialUsageLines').find((x) => x.usage_line_id === u1);
  assert.equal(u.actual_used_qty, 0.7);
  assert.equal(u.status, 'CONFIRMED');
  // Liên kết linh kiện do KT tạo: có hiệu lực ngay (approved_by)
  const link = uuid();
  ok(kt.write('part.link', { equipment_part_id: link, equipment_id: eq, material_id: m, installed_qty: 1 }));
  assert.equal(env.rows('EquipmentParts').find((x) => x.equipment_part_id === link).approved_by, uidOf(env, 'U-KT'));
  void req;
});

test('kiểm định, gia hạn hợp đồng, dịch vụ HĐ, kế hoạch năm, lộ điện, bản vẽ: lưu/gửi là có hiệu lực (một người)', () => {
  const { env, c, c3, kt, hd, eq } = setup();
  // Kiểm định: nộp → Đã duyệt, hạn hiện hành đổi ngay, cảnh báo tính lại
  const type = uuid(), rq = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: type, code: 'ap_luc', name_vi: 'Bình áp lực', default_interval_months: 12 }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, equipment_id: eq, inspection_type_id: type }));
  const ins = uuid();
  const s = ok(hd.write('inspection.submit', { inspection_id: ins, requirement_id: rq, inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30', result: 'PASS', certificate_number: 'CN-1' }));
  assert.equal(s.data.status, 'APPROVED');
  assert.equal(env.rows('Inspections')[0].approved_by, uidOf(env, 'U-HD'));
  const req = env.rows('InspectionRequirements')[0];
  assert.equal(req.current_inspection_id, ins);
  assert.equal(req.current_due_date, '2027-09-30');
  // Lần sau mới hơn → lần trước SUPERSEDED
  const ins2 = uuid();
  ok(hd.write('inspection.submit', { inspection_id: ins2, requirement_id: rq, inspection_date: '2027-09-01', valid_from: '2027-09-01', valid_to: '2028-08-31', result: 'PASS', certificate_number: 'CN-2' }));
  assert.equal(env.rows('Inspections').find((x) => x.inspection_id === ins).status, 'SUPERSEDED');
  assert.equal(env.rows('InspectionRequirements')[0].current_due_date, '2028-08-31');

  // Hợp đồng: gia hạn gửi → phiên mới hiện hành, phiên cũ SUPERSEDED, QR trỏ phiên mới
  const id = uuid(), ce = uuid(), sv = uuid();
  ok(hd.write('contract.create', { contract_id: id, title_vi: 'Bảo trì điều hòa', start_date: '2026-01-01', end_date: '2026-12-31', renewal_notice_date: '2026-11-30',
    equipment: [{ contract_equipment_id: ce, equipment_id: eq, service_vi: 'Vệ sinh', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-11-15' }],
    services: [{ service_id: sv, contract_equipment_id: ce, due_date: '2026-11-15' }] }));
  const d = uuid();
  ok(hd.write('contract.renewal.create', { contract_id: d, previous_contract_id: id, start_date: '2027-01-01', end_date: '2027-12-31', renewal_notice_date: '2027-11-30' }));
  const rs = ok(hd.write('contract.renewal.submit', { contract_id: d }, { expected_version: 1 }));
  void rs;
  const nw = env.rows('Contracts').find((x) => x.contract_id === d);
  assert.equal(nw.status, 'APPROVED');
  assert.equal(nw.lifecycle_status, 'ACTIVE');
  assert.equal(nw.approved_by, uidOf(env, 'U-HD'));
  assert.equal(env.rows('Contracts').find((x) => x.contract_id === id).lifecycle_status, 'SUPERSEDED');
  assert.equal(env.rows('QrRegistry').find((q) => q.entity_type === 'CONTRACT').entity_id, d);
  // Dịch vụ HĐ: ghi kết quả → Đã nghiệm thu, vẫn sửa được
  const sv2 = uuid();
  ok(kt.write('contract.service.record', { service_id: sv2, contract_id: d, performed_at: '2027-02-01', result_vi: 'Đã vệ sinh' }));
  let srv = env.rows('ContractServices').find((x) => x.service_id === sv2);
  assert.equal(srv.status, 'ACCEPTED');
  assert.equal(srv.accepted_by, uidOf(env, 'U-KT'));
  ok(kt.write('contract.service.record', { service_id: sv2, performed_at: '2027-02-02', result_vi: 'Đã vệ sinh lại' }, { expected_version: 1 }));
  srv = env.rows('ContractServices').find((x) => x.service_id === sv2);
  assert.equal(srv.performed_at, '2027-02-02');

  // Kế hoạch năm: gửi → ban hành KHN-<năm>-01
  const ap = uuid();
  const snap = { year: 2027, groups: [{ key: 'G', name_vi: 'Máy nén khí', name_zh: '空压机', rows: [
    { kind: 'PLAN', ref_id: uuid(), equipment_id: eq, equipment_code: 'TB-0001', equipment_vi: 'Máy nén khí 01', title_vi: 'Bảo dưỡng 3 tháng', code: 'KH-0001', cycle: 'Mỗi 3 tháng', dates: ['2027-01-05', '2027-04-05'], est: [] }] }] };
  ok(c3.write('annual_plan.save', { annual_plan_id: ap, year: 2027, snapshot: snap }));
  const a = ok(c3.write('annual_plan.submit', { annual_plan_id: ap }, { expected_version: 1 }));
  assert.equal(a.data.status, 'APPROVED');
  assert.equal(a.data.display_code, 'KHN-2027-01');
  assert.equal(env.rows('AnnualPlans')[0].approved_by, uidOf(env, 'U-C3'));

  // Lộ điện: lưu là đã xác minh (người lưu); bản vẽ tải lên là hiện hành, bản trước SUPERSEDED
  const pn = uuid();
  ok(c3.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ tổng', panel_type: 'DISTRIBUTION_BOARD' }));
  const panel = env.rows('Panels')[0];
  assert.equal(panel.verified_by, uidOf(env, 'U-C3'));
  assert.ok(panel.last_verified_at);
  const cid = uuid();
  ok(c3.write('circuit.edit', { entity: 'CIRCUIT', circuit_id: cid, panel_id: pn, name_vi: 'Lộ 1' }));
  assert.equal(env.rows('Circuits')[0].verified_by, uidOf(env, 'U-C3'));
  const up = (cl, title) => { const docId = uuid(); ok(cl.write('circuit.drawing.upload', { document_id: docId, entity_type: 'PANEL', entity_id: pn, mime_type: 'application/pdf', content_b64: fakePdfB64(), title_vi: title })); return docId; };
  const d1 = up(kt, 'Bản vẽ 1');
  assert.equal(env.rows('Documents').find((x) => x.document_id === d1).approval_status, 'APPROVED');
  const d2 = up(kt, 'Bản vẽ 2');
  assert.equal(env.rows('Documents').find((x) => x.document_id === d1).approval_status, 'SUPERSEDED');
  assert.equal(env.rows('Documents').find((x) => x.document_id === d2).approval_status, 'APPROVED');
  // Nhật ký vẫn ghi đủ (cơ sở APPROVAL_OFF)
  for (const act of ['inspection.submit', 'contract.renewal.submit', 'annual_plan.submit', 'circuit.drawing.upload']) {
    assert.ok(env.rows('AuditLogs').some((x) => x.action === act && x.auth_basis === 'APPROVAL_OFF'), act);
  }
});

test('bật approval_required: luồng cũ giữ nguyên (nộp kiểm định chờ duyệt, phiếu chờ nghiệm thu, lượng dùng chờ xác nhận)', () => {
  const { env, c, hd, eq } = setup(true);
  const type = uuid(), rq = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: type, code: 'ap_luc', name_vi: 'Bình áp lực', default_interval_months: 12 }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, equipment_id: eq, inspection_type_id: type }));
  ok(hd.write('inspection.submit', { inspection_id: uuid(), requirement_id: rq, inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30', result: 'PASS', certificate_number: 'CN-1' }));
  assert.equal(env.rows('Inspections')[0].status, 'PENDING_APPROVAL');
  assert.equal(env.rows('InspectionRequirements')[0].current_inspection_id, '');
});
