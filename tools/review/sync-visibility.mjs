// Rà soát lượt 6: thao tác làm đổi quyền xem của người khác (không sửa chính bản ghi họ đang giữ) → máy của họ có hiện/ẩn đúng không.
// Mỗi phiên là một "máy giả" (tests/review-hooks.mjs ME_SYNC_PARITY): tải đầu + áp sync.changes như app, so với một lần tải mới sau mỗi lần ghi.
// Kịch bản: mẫu báo cáo đổi cấp được xem / ngừng / dùng lại (báo cáo đã lưu theo mẫu), bản vẽ chờ duyệt → duyệt, tài liệu gỡ, bảng quyền đổi,
// đổi cấp người dùng, hợp đồng đổi trạng thái, cảnh báo hết. Cách chạy: node tools/review/sync-visibility.mjs  →  "lệch 0" là đạt.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mevis-')), 'par.jsonl');
process.env.ME_SYNC_PARITY = OUT;
const { freshServer, ownerClient, userClient, uuid, fakePdfB64, fakeJpegB64, OWNER_PIN } = await import('../../tests/helpers.mjs');

const env = freshServer();
const c = ownerClient(env);
c.reauthTok = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
const c3 = userClient(env, 'U-C3', 3, '694127');
c3.reauthTok = () => c3.call('auth.reauth', { pin: '694127' }).data.reauth_token;
const kt = userClient(env, 'U-KT', 2, '583017', 'KY_THUAT');
const kt2 = userClient(env, 'U-KT2', 2, '583018', 'KY_THUAT');
const c1 = userClient(env, 'U-C1', 1, '583019');
const steps = [];
const ok = (label, r) => { steps.push(label + ' ' + (r.ok ? 'OK' : r.code + ' ' + JSON.stringify(r.errors || r.data || '').slice(0, 160))); return r; };
const row = (sheet, k, id) => env.rows(sheet).find((x) => x[k] === id);
// mọi máy làm một request để được theo dõi (máy giả tạo ở request đầu có token)
for (const cl of [c, c3, kt, kt2, c1]) cl.call('sync.changes', { cursor: 0, limit: 1 });

const eq = uuid();
ok('thiết bị', c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
ok('sự cố', kt.write('repair.report', { repair_id: uuid(), equipment_id: eq, symptom_vi: 'Kêu to', severity: 'MEDIUM' }));
const run = uuid();
ok('lưu báo cáo', c3.write('report.save', { report_run_id: run, code: 'RPT_EQUIPMENT', filters: {} }));
const def = env.rows('ReportDefinitions').find((d) => d.code === 'RPT_EQUIPMENT');
const defEdit = (label, p) => { const d = row('ReportDefinitions', 'report_definition_id', def.report_definition_id); return ok(label, c.write('report.definition.edit', { report_definition_id: d.report_definition_id, ...p }, { expected_version: d.record_version })); };
defEdit('mẫu chỉ cấp 3–4', { allowed_roles: '3,4' });
defEdit('mẫu lại cấp 1–4', { allowed_roles: '1,2,3,4' });
defEdit('ngừng mẫu', { active: false });
defEdit('dùng lại mẫu', { active: true });

// Bản vẽ chờ duyệt: người tải + người duyệt thấy; KT khác chỉ thấy khi đã duyệt
const pn = uuid();
ok('tủ', c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ PP1', panel_type: 'DISTRIBUTION_BOARD' }));
const dw = uuid();
ok('tải bản vẽ', kt.write('circuit.drawing.upload', { document_id: dw, entity_type: 'PANEL', entity_id: pn, mime_type: 'application/pdf', content_b64: fakePdfB64(), title_vi: 'Sơ đồ' }));
ok('duyệt bản vẽ', c3.write('circuit.drawing.approve', { document_id: dw, decision: 'APPROVE' }, { expected_version: row('Documents', 'document_id', dw).record_version, reauth_token: c3.reauthTok() }));

// Ảnh thiết bị rồi gỡ
const ph = uuid();
ok('ảnh', kt.write('doc.upload', { document_id: ph, entity_type: 'EQUIPMENT', entity_id: eq, kind: 'PHOTO_EQUIPMENT', mime_type: 'image/jpeg', content_b64: fakeJpegB64(), title_vi: 'Ảnh' }));
ok('gỡ ảnh', kt.write('doc.archive', { document_id: ph }, { expected_version: row('Documents', 'document_id', ph).record_version }));

// Bảng quyền: cấp 1 bỏ xem Thiết bị rồi cho lại
ok('bỏ quyền xem TB cấp 1', c.write('permission.edit', { changes: [{ role_level: 1, module: 'equipment', flags: '' }], reason: 'thử' }, { reauth_token: c.reauthTok() }));
ok('cho lại quyền', c.write('permission.edit', { changes: [{ role_level: 1, module: 'equipment', flags: 'V' }], reason: 'thử' }, { reauth_token: c.reauthTok() }));

// Hợp đồng có chi phí: cấp 1 không xem giá
const ct = uuid();
ok('hợp đồng', c.write('contract.create', { contract_id: ct, title_vi: 'Bảo trì thang máy', start_date: '2026-01-01', end_date: '2027-12-31', renewal_notice_date: '2027-11-30', value: 1000000, equipment: [{ contract_equipment_id: uuid(), equipment_id: eq, service_vi: 'Bảo dưỡng', interval_type: 'MONTH', interval_value: 3, next_service_date: '2027-01-15' }] }));

// Đổi cấp KT2 → cấp 1 (phiên bị thu hồi, đăng nhập lại = tải mới)
const u2 = env.rows('Users').find((u) => u.employee_code === 'U-KT2');
ok('đổi cấp KT2', c.write('user.setRole', { user_id: u2.user_id, role_level: 1, subroles: [] }, { expected_version: u2.record_version || 1, reauth_token: c.reauthTok() }));
ok('KT2 đăng nhập lại', kt2.login('U-KT2', '583018'));
kt2.call('sync.changes', { cursor: 0, limit: 1 });
ok('sửa TB sau đổi cấp', c.write('equipment.edit', { equipment_id: eq, name_vi: 'Máy nén khí 01A' }, { expected_version: row('Equipment', 'equipment_id', eq).record_version }));

console.log(steps.join('\n'));
const lines = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
const n = fs.existsSync(OUT + '.n') ? fs.readFileSync(OUT + '.n', 'utf8').length : 0;
for (const l of lines) console.log('LỆCH', l.where, l.user, JSON.stringify(l.sample));
console.log(`so ${n} lần, lệch ${lines.filter((l) => l.real).length}`);
