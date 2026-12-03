// Báo cáo Đợt 3: mẫu tích hợp (8 mẫu từ d4.46 — Tách điện nước Phiên 2 bỏ mẫu Điện nước), đúng số liệu nguồn, theo quyền xem và quyền giá, lưu bản chụp (BC-yymm-001, QR),
// xuất Excel/PDF không logo, mẫu do quản trị lập, In/xuất PDF hồ sơ (4.4.10, 4.4.11, 4.5, 5.3.9, 6.9.2)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

const T = (s) => s + ':00+07:00';
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };

function setup(now = '2026-10-20T10:00') {
  const env = freshServer({ now: T(now) });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const c3 = userClient(env, 'U-C3', 3, '694127');
  c3.reauth = () => c3.call('auth.reauth', { pin: '694127' }).data.reauth_token;
  const kt = userClient(env, 'U-KT', 2, '583017', 'KY_THUAT');
  const hd = userClient(env, 'U-HD', 2, '583018', 'HD_KD');
  return { env, c, c3, kt, hd };
}

/** Hợp đồng còn hiệu lực có giá trị 120 000 000 đ (HĐ lập) — tập dữ liệu có cột giá */
function contractData(hd, extra = {}) {
  const id = uuid();
  ok(hd.write('contract.create', {
    contract_id: id, title_vi: 'Bảo trì điều hòa', contract_number: 'HĐ-2026/01', start_date: '2026-01-01', end_date: '2026-12-31',
    renewal_notice_date: '2026-11-30', value: 120000000, ...extra
  }));
  return id;
}

test('8 mẫu tích hợp đồng bộ xuống app theo quyền xem (không còn mẫu Điện nước); tập dữ liệu không lộ cột giá cho người không có quyền giá', () => {
  const { env, c, kt, hd } = setup();
  const defs = (cl) => (cl.call('sync.bootstrap', {}).data.records.REPORT_DEFINITION || []).map((d) => d.code).sort();
  assert.equal(defs(c).length, 8, '7 mẫu + nhật ký dịch vụ nhà thầu (d4.21); bỏ RPT_UTILITIES (d4.46)');
  assert.ok(!defs(c).includes('RPT_UTILITIES'));
  assert.ok(defs(kt).includes('RPT_CONTRACTS'));
  const info = ok(kt.call('report.view', { datasets: true })).data.datasets;
  assert.ok(!('UTILITIES' in info), 'không còn tập dữ liệu Điện nước');
  assert.ok(info.CONTRACTS.columns.some((x) => x.key === 'contract_code'));
  assert.ok(!info.CONTRACTS.columns.some((x) => x.key === 'value'), 'KT không có quyền giá hợp đồng');
  assert.ok(ok(hd.call('report.view', { datasets: true })).data.datasets.CONTRACTS.columns.some((x) => x.key === 'value'));
  assert.equal(c.call('report.run', { code: 'RPT_UTILITIES', filters: {} }).ok, false, 'mẫu Điện nước không chạy được');
  // Máy chủ cũ còn dòng RPT_UTILITIES trong sheet: tự ẩn (không còn tập dữ liệu), không ai chạy được
  const g = env.g;
  g.dbReset_();
  g.withWriteLock_(() => g.insertRows_('ReportDefinitions', [Object.assign({}, env.rows('ReportDefinitions')[0], {
    report_definition_id: uuid(), code: 'RPT_UTILITIES', dataset: 'UTILITIES', title_vi: 'Điện nước', title_zh: '水电', group_key: 'utilities'
  })]));
  g.dbReset_();
  assert.ok(env.rows('ReportDefinitions').some((x) => x.code === 'RPT_UTILITIES'));
  assert.ok(!defs(c).includes('RPT_UTILITIES'), 'dòng cũ không xuống app');
  assert.equal(c.call('report.run', { code: 'RPT_UTILITIES', filters: {} }).ok, false);
});

test('báo cáo Hợp đồng khớp nguồn; C3 có cột/giá trị, KT cùng số dòng nhưng không có cột giá', () => {
  const { c3, kt, hd } = setup();
  contractData(hd);
  const r = ok(c3.call('report.run', { code: 'RPT_CONTRACTS', filters: {} })).data;
  assert.equal(r.title_vi, 'Hợp đồng thuê ngoài');
  const row = r.rows.find((x) => x.contract_code === 'HD-0001');
  assert.equal(row.value, 120000000);
  assert.equal(row.currency, 'VND');
  assert.equal(r.has_cost, true);
  const d = ok(kt.call('report.run', { code: 'RPT_CONTRACTS', filters: {} })).data;
  assert.equal(d.rows.length, 1);
  assert.ok(!('value' in d.rows[0]) && !d.columns.some((x) => x.key === 'value'));
  assert.equal(d.cost_hidden, true);
});

test('báo cáo Thiết bị và Sự cố khớp nguồn: số thiết bị, sự cố đang mở theo máy, thời gian dừng máy; lọc khu vực gồm khu vực con', () => {
  const { c, kt } = setup();
  const a = uuid(), a1 = uuid();
  ok(c.write('location.edit', { location_id: a, name_vi: 'Xưởng A', type: 'WORKSHOP' }));
  ok(c.write('location.edit', { location_id: a1, name_vi: 'Khu A1', parent_location_id: a }));
  const e1 = uuid(), e2 = uuid(), e3 = uuid();
  ok(c.write('equipment.create', { equipment_id: e1, name_vi: 'Máy nén khí', location_id: a }));
  ok(c.write('equipment.create', { equipment_id: e2, name_vi: 'Bơm nước', location_id: a1 }));
  ok(c.write('equipment.create', { equipment_id: e3, name_vi: 'Quạt', }));
  ok(kt.write('repair.report', { repair_id: uuid(), equipment_id: e2, symptom_vi: 'Rò nước', severity: 'HIGH' }));
  const all = ok(c.call('report.run', { code: 'RPT_EQUIPMENT', filters: {} })).data;
  assert.equal(all.total_rows, 3);
  assert.equal(all.summary[0].value, 3);
  const inA = ok(c.call('report.run', { code: 'RPT_EQUIPMENT', filters: { location_id: a } })).data;
  assert.deepEqual(inA.rows.map((x) => x.name_vi).sort(), ['Bơm nước', 'Máy nén khí']);
  assert.equal(inA.rows.find((x) => x.name_vi === 'Bơm nước').open_repairs, 1);
  const rp = ok(c.call('report.run', { code: 'RPT_REPAIRS', filters: { from: '2026-10-01', to: '2026-10-31' } })).data;
  assert.equal(rp.total_rows, 1);
  assert.equal(rp.rows[0].status, 'REPORTED');
});

test('lưu báo cáo: mã BC-2610-001, QR, bản chụp không đổi khi nguồn đổi; có chi phí → COST_VIEW: KT không thấy, không mở QR; không chi phí → KT thấy', () => {
  const { env, c3, kt, hd } = setup();
  contractData(hd);
  assert.equal(kt.write('report.save', { report_run_id: uuid(), code: 'RPT_CONTRACTS', filters: {} }).code, 'FORBIDDEN', 'cấp 2 không có cờ xuất ở Báo cáo');
  const id = uuid();
  const s = ok(c3.write('report.save', { report_run_id: id, code: 'RPT_CONTRACTS', filters: {} }));
  assert.equal(s.data.display_code, 'BC-2610-001');
  assert.ok(s.data.qr_key);
  const run = env.rows('ReportRuns').find((x) => x.report_run_id === id);
  assert.equal(run.access_scope, 'COST_VIEW');
  assert.equal(run.row_count, 1);
  const doc = env.rows('Documents').find((x) => x.document_id === run.file_document_id);
  assert.equal(doc.kind, 'REPORT_FILE');
  assert.equal(doc.access_scope, 'COST_VIEW');
  // Nguồn đổi: thêm hợp đồng thứ hai — bản chụp giữ 1 dòng
  contractData(hd, { title_vi: 'Bảo trì thang máy', contract_number: 'HĐ-2026/02', value: 50000000 });
  assert.equal(ok(c3.call('report.run', { code: 'RPT_CONTRACTS', filters: {} })).data.rows.length, 2);
  const v = ok(c3.call('report.view', { report_run_id: id })).data;
  assert.equal(v.snapshot.rows.length, 1);
  assert.equal(v.snapshot.rows[0].value, 120000000);
  assert.equal(v.run.report_run_code, 'BC-2610-001');
  // KT: không thấy bản có chi phí (danh sách, mở trực tiếp, QR, đồng bộ)
  assert.equal(kt.call('report.view', { report_run_id: id }).code, 'FORBIDDEN');
  assert.ok(!ok(kt.call('report.view', {})).data.items.some((x) => x.report_run_id === id));
  assert.equal(ok(kt.call('qr.resolve', { qr_key: s.data.qr_key })).data.qr_state, 'UNAVAILABLE');
  assert.equal(ok(c3.call('qr.resolve', { qr_key: s.data.qr_key })).data.entity_type, 'REPORT_RUN');
  assert.ok(!(kt.call('sync.bootstrap', {}).data.records.REPORT_RUN || []).some((x) => x.report_run_id === id));
  // Bản không có chi phí (Lộ điện) → KT thấy
  const id2 = uuid();
  const s2 = ok(c3.write('report.save', { report_run_id: id2, code: 'RPT_CIRCUITS', filters: {} }));
  assert.equal(s2.data.display_code, 'BC-2610-002');
  assert.equal(env.rows('ReportRuns').find((x) => x.report_run_id === id2).access_scope, 'MODULE_VIEW');
  assert.ok(ok(kt.call('report.view', {})).data.items.some((x) => x.report_run_id === id2));
  // Gửi lại cùng operation_id: không tạo bản thứ hai
  const op = uuid();
  const id3 = uuid();
  ok(c3.write('report.save', { report_run_id: id3, code: 'RPT_CIRCUITS', filters: {} }, { operation_id: op }));
  const again = c3.write('report.save', { report_run_id: id3, code: 'RPT_CIRCUITS', filters: {} }, { operation_id: op });
  assert.equal(again.ok, true);
  assert.equal(env.rows('ReportRuns').filter((x) => x.report_run_id === id3).length, 1);
});

test('xuất: Excel trả dữ liệu để dựng tệp; PDF dựng ở máy chủ, có số báo cáo, Người lập/Người duyệt; chưa tải logo công ty → không ảnh; không cụm M&E; ghi nhật ký; KT không xuất', () => {
  const { env, c3, kt, hd } = setup();
  contractData(hd);
  const id = uuid();
  ok(c3.write('report.save', { report_run_id: id, code: 'RPT_CONTRACTS', filters: {} }));
  const x = ok(c3.call('report.export', { format: 'XLSX', report_run_id: id })).data;
  assert.equal(x.report.rows[0].value, 120000000);
  assert.equal(x.report.report_run_code, 'BC-2610-001');
  const p = ok(c3.call('report.export', { format: 'PDF', report_run_id: id })).data;
  assert.equal(p.mime_type, 'application/pdf');
  assert.equal(p.file_name, 'BC-2610-001_2026-10-20.pdf');
  const text = Buffer.from(p.content_b64, 'base64').toString('utf8');
  assert.ok(text.startsWith('%PDF'));
  for (const s of ['Hợp đồng thuê ngoài', '外包合同', 'BC-2610-001', 'Người lập', 'Người duyệt', 'HD-0001', '120 000 000 VND', '31/12/2026']) assert.ok(text.includes(s), s);
  assert.ok(!text.includes('[IMAGE]') && !text.includes('M&E') && !/logo/i.test(text), 'chưa có logo công ty → không ảnh; không cụm nhận diện app');
  // Tệp Docs tạm đã bỏ vào thùng rác
  assert.ok([...env.drive._docs.keys()].every((k) => env.drive._files.get(k)?.trashed !== false));
  assert.equal(kt.call('report.export', { format: 'XLSX', code: 'RPT_CONTRACTS', filters: {} }).code, 'FORBIDDEN');
  assert.ok(env.rows('AuditLogs').filter((a) => a.action === 'report.export').length >= 2);
  assert.equal(c3.call('report.export', { format: 'DOCX', report_run_id: id }).errors[0].field, 'format');
});

test('mẫu do quản trị lập (C4): chọn tập dữ liệu, cột, cấp xem; C3 không sửa mẫu; mẫu tích hợp không đổi tên/tập dữ liệu; mẫu ngừng thì không chạy', () => {
  const { env, c, c3, kt, hd } = setup();
  contractData(hd);
  const id = uuid();
  assert.equal(c3.write('report.definition.edit', { report_definition_id: id, code: 'RPT_HD', title_vi: 'Giá trị hợp đồng', dataset: 'CONTRACTS' }).code, 'FORBIDDEN');
  assert.equal(c.write('report.definition.edit', { report_definition_id: uuid(), code: 'x', title_vi: 'Sai', dataset: 'CONTRACTS' }).errors[0].field, 'code');
  assert.equal(c.write('report.definition.edit', { report_definition_id: uuid(), code: 'RPT_X', title_vi: 'Sai', dataset: 'NOPE' }).errors[0].field, 'dataset');
  assert.equal(c.write('report.definition.edit', { report_definition_id: uuid(), code: 'RPT_Y', title_vi: 'Sai', dataset: 'UTILITIES' }).errors[0].field, 'dataset', 'tập dữ liệu Điện nước đã bỏ');
  ok(c.write('report.definition.edit', { report_definition_id: id, code: 'rpt_hd', title_vi: 'Giá trị hợp đồng', dataset: 'CONTRACTS' }));
  const ver = () => env.rows('ReportDefinitions').find((x) => x.report_definition_id === id).record_version;
  assert.equal(c.write('report.definition.edit', { report_definition_id: id, visible_columns: ['contract_code', 'nope'] }, { expected_version: ver() }).errors[0].field, 'visible_columns');
  ok(c.write('report.definition.edit', { report_definition_id: id, visible_columns: ['contract_code', 'end_date', 'value'], allowed_roles: '3,4', chart_type: 'BAR' }, { expected_version: ver() }));
  const r = ok(c3.call('report.run', { report_definition_id: id, filters: {} })).data;
  assert.deepEqual(r.columns.map((x) => x.key), ['contract_code', 'end_date', 'value']);
  assert.equal(r.definition.code, 'RPT_HD');
  assert.equal(r.definition.chart_type, 'BAR');
  assert.equal(kt.call('report.run', { report_definition_id: id, filters: {} }).code, 'FORBIDDEN', 'cấp 2 ngoài cấp xem của mẫu');
  // Mẫu tích hợp
  const b = env.rows('ReportDefinitions').find((x) => x.code === 'RPT_CONTRACTS');
  assert.equal(c.write('report.definition.edit', { report_definition_id: b.report_definition_id, title_vi: 'Đổi tên' }, { expected_version: b.record_version }).errors[0].code, 'BUILTIN_FIXED');
  ok(c.write('report.definition.edit', { report_definition_id: b.report_definition_id, active: false }, { expected_version: b.record_version }));
  assert.equal(c3.call('report.run', { code: 'RPT_CONTRACTS', filters: {} }).code, 'FORBIDDEN');
  assert.ok(!(c3.call('sync.bootstrap', {}).data.records.REPORT_DEFINITION || []).some((x) => x.code === 'RPT_CONTRACTS'));
});

test('In/xuất PDF hồ sơ (export.pdf): thiết bị, phiếu sửa; không logo; chi phí theo quyền giá; cấp 2 không có cờ xuất → FORBIDDEN', () => {
  const { env, c, c3, kt } = setup();
  const e = uuid();
  ok(c.write('equipment.create', { equipment_id: e, name_vi: 'Máy nén khí', model: 'GA-37' }));
  const p = ok(c3.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: e })).data;
  const text = Buffer.from(p.content_b64, 'base64').toString('utf8');
  assert.ok(text.startsWith('%PDF') && text.includes('Lý lịch thiết bị') && text.includes('设备履历') && text.includes('GA-37'));
  assert.ok(!text.includes('[IMAGE]') && !text.includes('M&E'));
  assert.equal(p.file_name, 'TB-0001.pdf');
  const rid = uuid();
  ok(kt.write('repair.report', { repair_id: rid, equipment_id: e, symptom_vi: 'Nóng máy', severity: 'MEDIUM' }));
  const rp = ok(c3.call('export.pdf', { entity_type: 'REPAIR', entity_id: rid })).data;
  assert.ok(Buffer.from(rp.content_b64, 'base64').toString('utf8').includes('Nóng máy'));
  assert.equal(kt.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: e }).code, 'FORBIDDEN');
  assert.equal(c3.call('export.pdf', { entity_type: 'METER', entity_id: e }).errors[0].field, 'entity_type');
  assert.ok(env.rows('AuditLogs').some((a) => a.action === 'export.pdf'));
});
