// Máy chủ giả có đủ mọi loại hồ sơ + yêu cầu hợp lệ của mọi thao tác cần phiên (dùng chung cho test quyền và test giao diện, phiên 6 rà soát)
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { freshServer, ownerClient, addUser, uuid, OWNER_PIN, fakeJpegB64, fakePdfB64 } from './helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 700)); return r; };
const NOW = '2026-12-10T08:00:00+07:00';
/** Giá đánh dấu: lọt ra phản hồi của người không có quyền giá là thấy ngay */
export const COST = { contract: 98765401, equipment: 98765402, service: 98765403, inspection: 98765404, labor: 98765405, other: 98765406, unit: 98765407, outside: 98765408 };

/** Đủ mọi loại hồ sơ, do Quản trị (owner) lập; approval: luồng duyệt bật/tắt */
export function world({ approval = true } = {}) {
  const env = freshServer({ now: NOW, approval });
  const o = ownerClient(env);
  const x = { reauth_token: o.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token };
  const w = { env, o, x };
  const ver = (sheet, key, id) => env.rows(sheet).find((r) => r[key] === id).record_version;
  w.ver = ver;
  const W = (a, p, ev = 0) => ok(o.write(a, p, { ...x, expected_version: ev })).data;
  w.loc = uuid(); W('location.edit', { location_id: w.loc, location_code: 'KV-A', name_vi: 'Xưởng A' });
  w.vendor = uuid(); W('vendor.edit', { vendor_id: w.vendor, name: 'Công ty ABC', services_vi: 'Bảo trì' });
  w.lookup = uuid(); W('lookup.edit', { value_id: w.lookup, group_key: 'CAUSE', code: 'MON', name_vi: 'Mòn' });
  w.term = uuid(); W('glossary.edit', { glossary_id: w.term, term_vi: 'máy nén', term_zh: '空压机' });
  w.eq = uuid(); W('equipment.create', { equipment_id: w.eq, name_vi: 'Máy nén khí', category: 'Máy nén', location_id: w.loc });
  w.eq2 = uuid(); W('equipment.create', { equipment_id: w.eq2, name_vi: 'Quạt hút', category: 'Quạt', location_id: w.loc });
  w.eqOld = uuid(); W('equipment.create', { equipment_id: w.eqOld, name_vi: 'Máy cũ', category: 'Khác', location_id: w.loc });
  W('equipment.archive', { equipment_id: w.eqOld, reason: 'hỏng' }, 1);
  w.spec = uuid(); W('equipment.spec.edit', { spec_id: w.spec, equipment_id: w.eq, spec_key: 'dimensions', value_text: '1200', unit: 'mm' });
  const mat = (n) => { const id = uuid(); W('material.create', { material_id: id, name_vi: n, base_unit: 'cái', is_equipment_component: true }); return id; };
  w.mat = mat('Vòng bi'); w.mat2 = mat('Lọc gió');
  w.part = uuid(); W('part.link', { equipment_part_id: w.part, equipment_id: w.eq, material_id: w.mat, position_vi: 'Đầu trục', installed_qty: 1 });
  w.tpl = uuid(); W('maintenance.checklist.edit', { template_id: w.tpl, template_name_vi: 'Bảo dưỡng', items: [{ item_id: uuid(), label_vi: 'Vệ sinh', input_type: 'PASS_FAIL', required: true }] });
  w.plan = uuid(); W('maintenance.plan.edit', { plan_id: w.plan, equipment_id: w.eq, title_vi: 'Bảo dưỡng 3 tháng', interval_type: 'MONTH', interval_value: 3, anchor_date: '2027-03-05', checklist_template_id: w.tpl });
  w.grp = uuid(); w.grpPlan = uuid();
  W('maintenance.plan.group', { plan_group_id: w.grp, plans: [{ plan_id: w.grpPlan, equipment_id: w.eq, anchor_date: '2027-04-05' }, { plan_id: uuid(), equipment_id: w.eq2, anchor_date: '2027-04-06' }], title_vi: 'Thay dầu', interval_type: 'MONTH', interval_value: 6 });
  const wo = () => { const id = uuid(); W('maintenance.wo.create', { work_order_id: id, equipment_id: w.eq, title_vi: 'Phiếu thử', checklist_template_id: w.tpl, due_date: '2026-12-15' }); return id; };
  w.worker = addUser(env, 'KT-LAM', 2, '583902', 'KY_THUAT');
  w.wo = wo(); w.wo2 = wo();
  W('maintenance.assign', { work_order_id: w.wo, assignee_user_id: w.worker, due_date: '2026-12-15' }, ver('WorkOrders', 'work_order_id', w.wo));
  w.rp = uuid(); W('repair.report', { repair_id: w.rp, equipment_id: w.eq, symptom_vi: 'Máy nóng', severity: 'HIGH' });
  w.rpDone = uuid(); W('repair.report', { repair_id: w.rpDone, equipment_id: w.eq2, symptom_vi: 'Rung', severity: 'LOW' });
  W('repair.cancel', { repair_id: w.rpDone, reason: 'nhầm' }, 1);
  w.usage = uuid(); W('usage.record', { work_type: 'WORK_ORDER', work_id: w.wo, lines: [{ usage_line_id: w.usage, material_id: w.mat, actual_used_qty: 2 }] });
  w.mr = uuid(); w.mrLine = uuid();
  W('matreq.create', { request_id: w.mr, work_type: 'WORK_ORDER', work_id: w.wo, lines: [{ request_line_id: w.mrLine, material_id: w.mat, requested_qty: 1 }] });
  W('work.cost.edit', { work_type: 'WORK_ORDER', work_id: w.wo, labor_cost: COST.labor, other_cost: COST.other, usage_costs: [{ usage_line_id: w.usage, manual_unit_cost: COST.unit }] }, ver('WorkOrders', 'work_order_id', w.wo));
  W('work.cost.edit', { work_type: 'REPAIR', work_id: w.rp, labor_cost: COST.labor, outside_cost: COST.outside }, ver('Repairs', 'repair_id', w.rp));
  w.con = uuid(); w.ce = uuid();
  W('contract.create', { contract_id: w.con, title_vi: 'Bảo trì máy nén', contract_number: 'HD-1', vendor_id: w.vendor, start_date: '2026-01-01', end_date: '2026-12-31', value: COST.contract, currency: 'VND',
    equipment: [{ contract_equipment_id: w.ce, equipment_id: w.eq, service_vi: 'Vệ sinh', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-12-15', price: COST.equipment, currency: 'VND' }] });
  w.sv = uuid(); W('contract.service.record', { service_id: w.sv, contract_id: w.con, contract_equipment_id: w.ce, performed_at: '2026-12-01', result_vi: 'Đã vệ sinh', cost: COST.service, currency: 'VND' });
  w.ren = uuid(); W('contract.renewal.create', { contract_id: w.ren, previous_contract_id: w.con, start_date: '2027-01-01', end_date: '2027-12-31', value: COST.contract });
  w.type = uuid(); W('inspection.type.edit', { inspection_type_id: w.type, code: 'AP_LUC', name_vi: 'Bình áp lực', default_interval_months: 12 });
  w.req = uuid(); W('inspection.requirement.edit', { requirement_id: w.req, equipment_id: w.eq, inspection_type_id: w.type });
  w.ins = uuid(); W('inspection.submit', { inspection_id: w.ins, requirement_id: w.req, inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30', result: 'PASS', certificate_number: 'CN-1', cost: COST.inspection, currency: 'VND' });
  w.panel = uuid(); W('circuit.edit', { entity: 'PANEL', panel_id: w.panel, name_vi: 'Tủ tổng', panel_type: 'DISTRIBUTION_BOARD', location_id: w.loc });
  w.circuit = uuid(); W('circuit.edit', { entity: 'CIRCUIT', circuit_id: w.circuit, panel_id: w.panel, name_vi: 'Lộ 1' });
  w.drawing = uuid(); W('circuit.drawing.upload', { document_id: w.drawing, entity_type: 'PANEL', entity_id: w.panel, mime_type: 'application/pdf', content_b64: fakePdfB64(), title_vi: 'Bản vẽ' });
  const doc = (et, id, kind, title) => { const d = uuid(); W('doc.upload', { document_id: d, entity_type: et, entity_id: id, kind, mime_type: kind.startsWith('PHOTO') ? 'image/jpeg' : 'application/pdf',
    content_b64: kind.startsWith('PHOTO') ? fakeJpegB64() : fakePdfB64(), title_vi: title }); return d; };
  w.photo = doc('EQUIPMENT', w.eq, 'PHOTO_EQUIPMENT', 'Ảnh máy');
  w.photoWo = doc('WORK_ORDER', w.wo, 'PHOTO_SITE', 'Ảnh hiện trường');
  w.secret = doc('CONTRACT', w.con, 'CONTRACT', 'TEPGIA_HD');
  w.manual = doc('EQUIPMENT', w.eq, 'MANUAL', 'Hướng dẫn');
  w.annual = uuid();
  w.snapshot = { year: 2027, groups: [{ key: 'Máy nén', name_vi: 'Máy nén', rows: [{ kind: 'PLAN', ref_id: w.plan, equipment_id: w.eq, equipment_code: 'TB-0001', equipment_vi: 'Máy nén khí', title_vi: 'Bảo dưỡng', code: 'KH-0001', cycle: '3 tháng', dates: ['2027-03-05'], est: [] }] }] };
  W('annual_plan.save', { annual_plan_id: w.annual, year: 2027, snapshot: w.snapshot });
  w.run = uuid(); W('report.save', { report_run_id: w.run, code: 'RPT_CONTRACTS', filters: {} });
  w.def = env.rows('ReportDefinitions').find((d) => d.code === 'RPT_CONTRACTS').report_definition_id;
  const st = ok(o.call('dossier.start', { ym: '2026-12' })).data;
  w.job = st.job_id;
  w.target = addUser(env, 'NV-X', 1, '583901');
  w.batch = uuid();
  const rows = [{ sheet: 'materials', row_number: 3, values: { name_vi: 'Bu lông', base_unit: 'cái' } }];
  w.importPayload = (id) => ({ import_batch_id: id, template_key: 'materials', chunk_index: 0, chunk_count: 1, total_rows: 1, source_sha256: crypto.createHash('sha256').update(id).digest('hex'), rows });
  W('import.preview', w.importPayload(w.batch));
  W('notify.recipient.edit', { recipient_id: (w.recipient = uuid()), email: 'nhan@example.test' });
  env.g.dbReset_();
  env.g.generateNotifications_ && env.g.refreshAlerts_ && env.g.refreshAlerts_();
  env.g.dbReset_();
  w.alert = (env.rows('Alerts')[0] || {}).alert_id || uuid();
  return w;
}

/** Yêu cầu hợp lệ của mọi thao tác cần phiên: {action: [payload, extra?]} */
export function requests(w) {
  const v = (sheet, key, id) => ({ expected_version: w.ver(sheet, key, id) });
  const user = [{ user_id: w.target, role_level: 1, subroles: [], display_name: 'NV-X', reason: 'thử' }, v('Users', 'user_id', w.target)];
  const eqv = v('Equipment', 'equipment_id', w.eq), wov = v('WorkOrders', 'work_order_id', w.wo), wo2v = v('WorkOrders', 'work_order_id', w.wo2), rpv = v('Repairs', 'repair_id', w.rp);
  const conv = v('Contracts', 'contract_id', w.con), renv = v('Contracts', 'contract_id', w.ren), reqv = v('InspectionRequirements', 'requirement_id', w.req);
  const docv = (id) => v('Documents', 'document_id', id), partv = v('EquipmentParts', 'equipment_part_id', w.part), annv = v('AnnualPlans', 'annual_plan_id', w.annual);
  const newRepair = { repair_id: uuid(), equipment_id: w.eq, symptom_vi: 'Kêu to', severity: 'LOW' };
  return {
    'account.view': [{}], 'session.listOwn': [{}], 'session.revokeOwn': [{ session_id: uuid() }], 'auth.logoutAll': [{}], 'auth.reauth': [{ pin: '000000' }],
    'pin.change': [{ current_pin: '000000', new_pin: '837465' }], 'auth.logout': [{}],
    'sync.bootstrap': [{}], 'sync.changes': [{ cursor: 0 }], 'sync.getOperationStatus': [{ operation_id: uuid() }],
    'sync.push': [{ op: { action: 'repair.report', payload: newRepair, operation_id: uuid(), expected_version: 0 } }],
    'equipment.view': [{ equipment_id: w.eq }], 'equipment.create': [{ equipment_id: uuid(), name_vi: 'Máy mới', category: 'Khác', location_id: w.loc }],
    'equipment.createMany': [{ items: [{ equipment_id: uuid(), name_vi: 'Máy mới', category: 'Khác', location_id: w.loc }] }],
    'equipment.edit': [{ equipment_id: w.eq, name_vi: 'Tên khác' }, eqv], 'equipment.archive': [{ equipment_id: w.eq2, reason: 'hỏng' }, v('Equipment', 'equipment_id', w.eq2)],
    'equipment.unarchive': [{ equipment_id: w.eqOld, status: 'RUNNING', reason: 'Dùng lại' }, v('Equipment', 'equipment_id', w.eqOld)],
    'equipment.spec.edit': [{ spec_id: uuid(), equipment_id: w.eq, spec_key: 'weight', value_text: '5', unit: 'kg' }],
    'material.view': [{}], 'material.create': [{ material_id: uuid(), name_vi: 'Dây curoa', base_unit: 'cái' }], 'material.edit': [{ material_id: w.mat, model: '6205' }, v('Materials', 'material_id', w.mat)],
    'material.archive': [{ material_id: w.mat2, reason: 'x' }, v('Materials', 'material_id', w.mat2)],
    'part.view': [{ equipment_id: w.eq }], 'part.link': [{ equipment_part_id: uuid(), equipment_id: w.eq, material_id: w.mat2, position_vi: 'Cửa gió', installed_qty: 1 }],
    'part.unlink': [{ equipment_part_id: w.part, reason: 'nhầm' }, partv], 'part.approve': [{ equipment_part_id: w.part }, partv],
    'part.replace': [{ event_id: uuid(), work_type: 'WORK_ORDER', work_id: w.wo, quantity: 1, event_type: 'REPLACED', equipment_part_id: w.part }],
    'maintenance.view': [{}], 'maintenance.plan.edit': [{ plan_id: w.plan, title_vi: 'Đổi tên' }, v('MaintenancePlans', 'plan_id', w.plan)],
    'maintenance.checklist.edit': [{ template_id: uuid(), template_name_vi: 'Mẫu khác', items: [{ item_id: uuid(), label_vi: 'Lau', input_type: 'PASS_FAIL', required: true }] }],
    'maintenance.wo.create': [{ work_order_id: uuid(), equipment_id: w.eq, title_vi: 'Phiếu', checklist_template_id: w.tpl, due_date: '2026-12-20' }],
    'maintenance.record': [{ work_order_id: uuid(), equipment_id: w.eq, title_vi: 'Vệ sinh lọc gió', overall_result: 'PASS' }],
    'maintenance.assign': [{ work_order_id: w.wo2, assignee_user_id: w.worker, due_date: '2026-12-20' }, wo2v],
    'maintenance.execute': [{ work_order_id: w.wo, start_at: '2026-12-10T07:00:00+07:00', results: [] }, wov], 'maintenance.submit': [{ work_order_id: w.wo }, wov],
    'maintenance.accept': [{ work_order_id: w.wo, decision: 'PASS' }, wov], 'maintenance.cancel': [{ work_order_id: w.wo2, reason: 'x' }, wo2v],
    'maintenance.hours.record': [{ operating_reading_id: uuid(), equipment_id: w.eq, cumulative_hours: 100 }],
    'maintenance.plan.group': [{ plan_group_id: uuid(), plans: [{ plan_id: uuid(), equipment_id: w.eq, anchor_date: '2027-06-01' }], title_vi: 'Nhóm', interval_type: 'MONTH', interval_value: 3 }],
    'maintenance.plan.group_edit': [{ plan_group_id: w.grp, plan_ids: [w.grpPlan], versions: { [w.grpPlan]: w.ver('MaintenancePlans', 'plan_id', w.grpPlan) }, changes: { title_vi: 'Đổi' }, reason: 'x' }],
    'annual_plan.save': [{ annual_plan_id: w.annual, year: 2027, snapshot: w.snapshot }, annv], 'annual_plan.submit': [{ annual_plan_id: w.annual }, annv],
    'annual_plan.approve': [{ annual_plan_id: w.annual, decision: 'APPROVE' }, annv], 'annual_plan.cancel': [{ annual_plan_id: w.annual, reason: 'x' }, annv],
    'annual_plan.view': [{ annual_plan_id: w.annual }], 'annual_plan.pdf': [{ annual_plan_id: w.annual, part: 'MONTH', month: 3 }],
    'repair.view': [{ repair_id: w.rp }], 'repair.report': [newRepair], 'repair.editReport': [{ repair_id: w.rp, severity: 'LOW' }, rpv],
    'repair.record': [{ repair_id: uuid(), equipment_id: w.eq, symptom_vi: 'Rò dầu', severity: 'LOW', action_vi: 'Thay phớt', test_run_result: 'PASS' }],
    'repair.assign': [{ repair_id: w.rp, assignee_user_id: w.worker, priority: 'URGENT' }, rpv], 'repair.process': [{ repair_id: w.rp, cause_vi: 'mòn' }, rpv], 'repair.submit': [{ repair_id: w.rp }, rpv],
    'repair.accept': [{ repair_id: w.rp, decision: 'PASS' }, rpv], 'repair.cancel': [{ repair_id: w.rp, reason: 'x' }, rpv],
    'repair.reopen': [{ repair_id: w.rpDone, reason: 'x' }, v('Repairs', 'repair_id', w.rpDone)],
    'repair.history.import': [{ repair_id: uuid(), equipment_id: w.eq, symptom_vi: 'x', severity: 'LOW', reported_at: '2025-01-01T00:00:00+07:00' }],
    'matreq.create': [{ request_id: uuid(), work_type: 'WORK_ORDER', work_id: w.wo, lines: [{ request_line_id: uuid(), material_id: w.mat, requested_qty: 1 }] }],
    'matreq.submit': [{ request_id: w.mr }, v('MaterialRequests', 'request_id', w.mr)], 'matreq.cancel': [{ request_id: w.mr, reason: 'x' }, v('MaterialRequests', 'request_id', w.mr)],
    'matreq.approve': [{ request_id: w.mr, decision: 'APPROVE', lines: [{ request_line_id: w.mrLine, approved_qty: 1 }] }, v('MaterialRequests', 'request_id', w.mr)],
    'usage.record': [{ work_type: 'WORK_ORDER', work_id: w.wo, lines: [{ usage_line_id: uuid(), material_id: w.mat, actual_used_qty: 1 }] }],
    'usage.confirm': [{ work_type: 'WORK_ORDER', work_id: w.wo, usage_line_ids: [w.usage] }], 'work.cost.edit': [{ work_type: 'WORK_ORDER', work_id: w.wo, labor_cost: 5 }, wov],
    'circuit.view': [{}], 'circuit.edit': [{ entity: 'PANEL', panel_id: w.panel, name_vi: 'Đổi' }, v('Panels', 'panel_id', w.panel)],
    'circuit.verify': [{ entity: 'PANEL', id: w.panel }, v('Panels', 'panel_id', w.panel)],
    'circuit.drawing.upload': [{ document_id: uuid(), entity_type: 'PANEL', entity_id: w.panel, mime_type: 'application/pdf', content_b64: fakePdfB64(), title_vi: 'BV' }],
    'circuit.drawing.approve': [{ document_id: w.drawing, decision: 'APPROVE' }, docv(w.drawing)],
    'contract.view': [{ contract_id: w.con }], 'contract.create': [{ contract_id: uuid(), title_vi: 'HĐ mới', start_date: '2026-01-01', end_date: '2027-12-31' }], 'contract.edit': [{ contract_id: w.con, title_vi: 'Đổi' }, conv],
    'contract.editTerms': [{ contract_id: w.con, end_date: '2027-06-30', reason: 'x' }, conv], 'contract.archive': [{ contract_id: w.con, reason: 'x' }, conv],
    'contract.close': [{ contract_id: w.con, lifecycle_status: 'NOT_RENEWED', closed_reason_vi: 'x' }, conv],
    'contract.renewal.create': [{ contract_id: uuid(), previous_contract_id: w.con, start_date: '2027-01-01', end_date: '2027-12-31' }], 'contract.renewal.submit': [{ contract_id: w.ren }, renv],
    'contract.renewal.approve': [{ contract_id: w.ren, decision: 'APPROVE' }, renv],
    'contract.service.record': [{ service_id: uuid(), contract_id: w.con, contract_equipment_id: w.ce, performed_at: '2026-12-05', result_vi: 'x' }],
    'contract.service.accept': [{ service_id: w.sv }, v('ContractServices', 'service_id', w.sv)],
    'inspection.view': [{ requirement_id: w.req }], 'inspection.type.edit': [{ inspection_type_id: w.type, name_vi: 'Đổi' }, v('InspectionTypes', 'inspection_type_id', w.type)],
    'inspection.requirement.edit': [{ requirement_id: w.req, interval_months: 6 }, reqv],
    'inspection.submit': [{ inspection_id: uuid(), requirement_id: w.req, inspection_date: '2026-11-01', valid_from: '2026-11-01', valid_to: '2027-10-31', result: 'PASS', certificate_number: 'CN-9' }],
    'inspection.approve': [{ inspection_id: w.ins, decision: 'APPROVE' }, v('Inspections', 'inspection_id', w.ins)], 'inspection.revoke': [{ requirement_id: w.req, op: 'REVOKE', reason: 'x' }, reqv],
    'report.run': [{ code: 'RPT_CONTRACTS', filters: {} }], 'report.view': [{ report_run_id: w.run }], 'report.save': [{ report_run_id: uuid(), code: 'RPT_REPAIRS', filters: {} }],
    'report.export': [{ format: 'PDF', code: 'RPT_CONTRACTS', filters: {} }], 'report.definition.edit': [{ report_definition_id: w.def, title_vi: 'Đổi' }, v('ReportDefinitions', 'report_definition_id', w.def)],
    'report.logo.set': [{ remove: true }], 'report.logo.get': [{}], 'export.pdf': [{ entity_type: 'WORK_ORDER', entity_id: w.wo }], 'export.xlsx': [{ template_key: 'contracts' }],
    'dossier.start': [{ ym: '2026-11' }], 'dossier.step': [{ job_id: w.job, next: 0 }], 'dossier.finish': [{ job_id: w.job }], 'dossier.cancel': [{ job_id: w.job }], 'dossier.list': [{ year: '2026' }], 'dossier.get': [{ file_id: 'x' }],
    'import.template': [{ template_key: 'contracts' }], 'import.preview': [w.importPayload(uuid())], 'import.errors': [{ import_batch_id: w.batch }], 'import.submit': [{ import_batch_id: w.batch }],
    'import.commit': [{ import_batch_id: w.batch }], 'import.cancel': [{ import_batch_id: w.batch }],
    'qr.resolve': [{ code: 'TB-0001' }], 'qr.view': [{ entity_type: 'EQUIPMENT', ids: [w.eq] }], 'qr.print': [{ entity_type: 'EQUIPMENT', ids: [w.eq] }],
    'doc.view': [{ entity_type: 'CONTRACT', entity_id: w.con }], 'doc.thumbs': [{ document_ids: [w.photo, w.secret, w.manual] }], 'doc.download': [{ document_id: w.secret }],
    'doc.upload': [{ document_id: uuid(), entity_type: 'EQUIPMENT', entity_id: w.eq, kind: 'PHOTO_EQUIPMENT', mime_type: 'image/jpeg', content_b64: fakeJpegB64() }],
    'doc.setPrivate': [{ document_id: w.photo }, docv(w.photo)], 'doc.archive': [{ document_id: w.manual, reason: 'x' }, docv(w.manual)],
    'catalog.view': [{}], 'location.edit': [{ location_id: w.loc, name_vi: 'Đổi' }, v('Locations', 'location_id', w.loc)], 'vendor.edit': [{ vendor_id: w.vendor, name: 'Đổi' }, v('Vendors', 'vendor_id', w.vendor)],
    'lookup.edit': [{ value_id: uuid(), group_key: 'CAUSE', code: 'GI', name_vi: 'Gỉ' }], 'glossary.edit': [{ glossary_id: uuid(), term_vi: 'quạt', term_zh: '风机' }],
    'user.pickList': [{}], 'user.view': [{}], 'user.setRole': user, 'user.lock': user, 'user.unlock': user, 'user.resetPin': user, 'user.revokeSessions': user, 'user.delete': [{ user_ids: [w.target] }],
    'user.create': [{ user_id: uuid(), employee_code: 'NV-9', display_name: 'Mới', role_level: 1, subroles: [] }],
    'alert.view': [{}], 'alert.acknowledge': [{ alert_id: w.alert }], 'notify.log.view': [{}], 'notify.recipient.edit': [{ recipient_id: uuid(), email: 'moi@example.test' }],
    'notify.settings.edit': [{ gmail_enabled: false }], 'notify.resend': [{ notification_id: uuid() }],
    'audit.own': [{}], 'audit.view': [{ limit: 500 }], 'audit.auth': [{}], 'backup.view': [{}], 'backup.run': [{}], 'archive.view': [{}], 'archive.start': [{ year: 2025 }], 'archive.step': [{}],
    'settings.edit': [{ changes: { reading_x: 1 } }], 'permission.view': [{}], 'permission.edit': [{ changes: [{ role_level: 1, module: 'contracts', flags: 'V' }], reason: 'x' }], 'system.status': [{}],
    'system.reset.preview': [{}], 'system.reset.request': [{ reset_run_id: uuid(), nonce: 'x', plan_hash: 'x', pin: '000000', confirm_text: 'x', file_mode: 'KEEP' }], 'system.reset.status': [{}],
    'system.reset.resume': [{ reset_run_id: uuid(), mode: 'CANCEL', pin: '000000' }], 'iso.feed.preview': [{}], 'bg.get': [{ slot: 'LOGIN' }], 'bg.set': [{ slot: 'LOGIN', remove: true }],
    'i18n.suggest': [{ module: 'equipment', text: 'máy', from: 'vi' }], 'i18n.retranslate': [{ entity_type: 'EQUIPMENT', entity_id: w.eq }, eqv]
  };
}

export const PUBLIC = ['auth.login', 'system.health', 'system.getPublicState', 'feed.equipment', 'feed.maintenance', 'feed.isoEvidence'];
/** Thao tác cần phiên đang có hàm xử lý và đã phát hành */
export const actionsOf = (env) => Object.values(env.g.ACTION_REGISTRY).filter((d) => env.g.HANDLERS_[d.code] && typeof d.dot === 'number' && d.net !== 'internal' && !PUBLIC.includes(d.code));
const SKIP_SHEETS = ['Operations', 'AuditLogs', 'Sessions', 'AuthAttempts', 'SystemState', 'Users'];
export const snap = (env) => Object.keys(env.g.SHEETS).filter((n) => !SKIP_SHEETS.includes(n)).map((n) => [n, JSON.stringify(env.rows(n))]);
export const changedIn = (env, before) => before.filter(([n, j]) => JSON.stringify(env.rows(n)) !== j).map(([n]) => n);
export const ROLES = [['C1', 1, '583911'], ['KT', 2, '583912', 'KY_THUAT'], ['HD', 2, '583913', 'HD_KD'], ['TK', 2, '583914', 'THU_KHO'], ['BS', 2, '583915', 'BAO_SU_CO'], ['C3', 3, '583916'], ['C4', 4, '583917']];

