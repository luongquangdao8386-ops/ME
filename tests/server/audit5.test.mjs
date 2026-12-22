// Rà soát lượt 2026-12, phiên 5: báo cáo, hồ sơ tháng, bản in (LO_TRINH_RA_SOAT.md) — mỗi test dựng lại một lỗi đã gặp
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, uuid, OWNER_PIN } from '../helpers.mjs';

function setup(opt = {}) {
  const env = freshServer({ approval: false, now: '2026-10-20T10:00:00+07:00', ...opt });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = (name, extra = {}) => { const id = uuid(); ok(c.write('equipment.create', { equipment_id: id, name_vi: name, ...extra })); return id; };
  return { env, c, eq };
}
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600)); return r; };
const row = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
const at = (env, minutes = 0) => env.g.isoVN_(new env.clock.Date(env.clock.Date.now() + minutes * 60000));
const lastDoc = (env) => [...env.drive._docs.values()].pop();
const lab = (env, k) => env.g.lab_(k);

/** Phiếu bảo trì xong hôm nay, checklist có một bước đo số */
function doneWo(x, eqId, { title = 'Bảo dưỡng tháng', measured = 7, min = 6, max = 8 } = {}) {
  const { env, c } = x;
  const tpl = uuid(), wo = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Đo ' + title, items: [
    { label_vi: 'Đo điện trở tiếp xúc', result_type: 'NUMBER', unit: 'Ω', min_value: min, max_value: max, required: true }] }));
  ok(c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eqId, title_vi: title, checklist_template_id: tpl }));
  const v = () => row(env, 'WorkOrders', 'work_order_id', wo).record_version;
  const r1 = env.rows('WorkOrderResults').find((r) => r.work_order_id === wo);
  ok(c.write('maintenance.execute', { work_order_id: wo, start_at: at(env, -60) }, { expected_version: v() }));
  ok(c.write('maintenance.execute', { work_order_id: wo, end_at: at(env, -5), overall_result: 'PASS', results: [{ result_id: r1.result_id, measured_value: measured, result_status: 'PASS' }] }, { expected_version: v() }));
  ok(c.write('maintenance.submit', { work_order_id: wo }, { expected_version: v() }));
  assert.equal(row(env, 'WorkOrders', 'work_order_id', wo).status, 'COMPLETED');
  return wo;
}

/** Sự cố dừng máy `min` phút, xử lý xong */
function doneRepair(x, eqId, min) {
  const { env, c } = x;
  const id = uuid();
  ok(c.write('repair.report', { repair_id: id, equipment_id: eqId, symptom_vi: 'Dừng ngắn', severity: 'LOW', machine_stopped: true, stopped_at: at(env) }));
  env.clock.advance(min * 60000);
  const v = () => row(env, 'Repairs', 'repair_id', id).record_version;
  const r = row(env, 'Repairs', 'repair_id', id);
  if (r.status === 'REPORTED') ok(c.write('repair.assign', { repair_id: id, assignee_user_id: r.reported_by }, { expected_version: v() }));
  ok(c.write('repair.process', { repair_id: id, repair_start_at: r.stopped_at, diagnosis_vi: 'Kẹt', action_vi: 'Gỡ kẹt', repair_end_at: at(env), restored_at: at(env), test_run_result: 'PASS' }, { expected_version: v() }));
  ok(c.write('repair.submit', { repair_id: id }, { expected_version: v() }));
  assert.equal(row(env, 'Repairs', 'repair_id', id).status, 'COMPLETED');
  return id;
}

const parasOf = (el) => (el.kind === 'p' ? [el] : el.kind === 'table' ? el.rows.flatMap((r) => Array.from(r.cells).flatMap(parasOf)) : Array.from(el.children || []).flatMap(parasOf));
/** Chữ in nghiêng của một tài liệu, bỏ các dòng vốn nghiêng: chú thích, dòng hướng dẫn ký, ô "không có" */
const italics = (d, allow) => parasOf(d.body).filter((p) => p.st.ITALIC === true && p.text.trim() && !allow.some((a) => p.text.includes(a))).map((p) => p.text);

/* ---------------- Bản in ---------------- */

test('F1: chữ nghiêng của dòng chú thích, chữ đậm của tiêu đề không lan sang bảng, ô tóm tắt, khối ký phía sau (báo cáo, phiếu, lý lịch, kế hoạch năm, hồ sơ tháng)', () => {
  const x = setup();
  const { env, c, eq } = x;
  const e1 = eq('Máy nén khí 01');
  const wo = doneWo(x, e1);
  const hint = lab(env, 'rpt.sign_hint');
  const bodyBold = (d) => Array.from(d.body.children).filter((t) => t.kind === 'table' && t.rows.length > 1 && t.rows[0].cells[0].children[0].text === '#')
    .flatMap((t) => Array.from(t.rows).slice(1).flatMap((r) => parasOf(r.cells[0]))).filter((p) => p.st.BOLD === true).map((p) => p.text);
  const check = (what, allow) => {
    const d = lastDoc(env);
    assert.deepEqual(Array.from(italics(d, [hint, ...allow])), [], what + ': chữ nghiêng lan');
    assert.deepEqual(Array.from(bodyBold(d)), [], what + ': cột # của bảng bị đậm theo tiêu đề');
  };
  ok(c.call('report.export', { format: 'PDF', code: 'RPT_MAINTENANCE', filters: { from: '2026-10-01', to: '2026-10-31' } }));
  check('báo cáo', [lab(env, 'rpt.note.manual_cost')]);
  ok(c.call('export.pdf', { entity_type: 'WORK_ORDER', entity_id: wo }));
  check('phiếu bảo trì', [lab(env, 'rec.no_materials')]);
  ok(c.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: e1 }));
  check('lý lịch thiết bị', [lab(env, 'rec.history_note')]);
  doneWo(x, eq('Máy nén khí 02'), { title: 'Bảo dưỡng 2' });
  const s = ok(c.call('dossier.start', { ym: '2026-10', drive: false })).data;
  let next = 0;
  while (next < s.total) next = ok(c.call('dossier.step', { job_id: s.job_id, next })).data.next;
  ok(c.call('dossier.finish', { job_id: s.job_id }));
  check('hồ sơ tháng', [lab(env, 'ds.toc_note'), lab(env, 'ds.open_none'), lab(env, 'rec.no_materials'), lab(env, 'ds.sign_on_cover')]);
});

test('F2: số đo, giới hạn nhỏ in đủ chữ số như đã gõ (0,00125 không thành 0,001); số tính ra vẫn gọn 3 số lẻ', () => {
  const x = setup();
  const { env, c, eq } = x;
  const wo = doneWo(x, eq('Tủ điện'), { measured: 0.00125, min: 0.0005, max: 0.0015 });
  ok(c.call('export.pdf', { entity_type: 'WORK_ORDER', entity_id: wo }));
  const txt = lastDoc(env).text();
  assert.ok(txt.includes('0.00125 Ω'), 'số đo');
  assert.ok(txt.includes('0.0005–0.0015 Ω'), 'giới hạn');
  const f = env.g.fmtNumSrv_;
  assert.equal(f(0.00125), '0.00125');
  assert.equal(f(10 / 3), '3.333');
  assert.equal(f(0.1 + 0.2), '0.3');
  assert.equal(f(12350.5), '12\u202F350.5');
  assert.equal(f(-0.0004), '-0.0004');
  assert.equal(f(1e-10), '0', 'nhỏ hơn 9 số lẻ');
  assert.equal(f(1234567), '1\u202F234\u202F567');
  assert.equal(f(1.23456, 2), '1.23');
});

test('F3: đầu PDF báo cáo ghi đủ bộ lọc đang áp, trạng thái bằng nhãn hai thứ tiếng (không in mã thô COMPLETED)', () => {
  const x = setup();
  const { env, c, eq } = x;
  eq('Máy 1');
  const head = () => lastDoc(env).text();
  ok(c.call('report.export', { format: 'PDF', code: 'RPT_REPAIRS', filters: { from: '2026-10-01', to: '2026-10-31', status: 'COMPLETED', severity: 'HIGH' } }));
  let t = head();
  assert.ok(t.includes(lab(env, 'repair_status.COMPLETED')) && !/\bCOMPLETED\b/.test(t), 'trạng thái');
  assert.ok(t.includes(lab(env, 'rp.severity') + ': ' + lab(env, 'severity.HIGH')), 'mức độ');
  ok(c.call('report.export', { format: 'PDF', code: 'RPT_CONTRACTS', filters: { due: 'OVERDUE' } }));
  assert.ok(head().includes(lab(env, 'excel.due.OVERDUE')), 'hạn');
  const pn = uuid();
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ tổng', panel_type: 'MAIN_SWITCHBOARD' }));
  ok(c.call('report.export', { format: 'PDF', code: 'RPT_CIRCUITS', filters: { panel_id: pn } }));
  assert.ok(head().includes(lab(env, 'ci.panel') + ': ' + row(env, 'Panels', 'panel_id', pn).panel_code), 'tủ');
});

test('F4: báo cáo Sửa chữa, lý lịch máy: tổng dừng máy cộng từ phút thật, không cộng số đã làm tròn (12 lần × 2 phút = 0,4 giờ, không phải 0)', () => {
  const x = setup({ now: '2026-10-20T08:00:00+07:00' });
  const { env, c, eq } = x;
  const e1 = eq('Máy đóng gói');
  for (let i = 0; i < 12; i++) doneRepair(x, e1, 2);
  const r = ok(c.call('report.run', { code: 'RPT_REPAIRS', filters: { from: '2026-10-01', to: '2026-10-31' } })).data;
  assert.equal(r.summary.find((s) => /Tổng dừng máy/.test(s.label_vi)).value, 0.4);
  ok(c.call('export.pdf', { entity_type: 'EQUIPMENT', entity_id: e1 }));
  assert.ok(lastDoc(env).text().includes('0.4 h'), 'ô tóm tắt lý lịch');
});

/* ---------------- Hồ sơ tháng ---------------- */

const startJob = (c, extra = {}) => { const s = ok(c.call('dossier.start', { ym: '2026-10', ...extra })).data; let next = 0; while (next < s.total) next = ok(c.call('dossier.step', { job_id: s.job_id, next })).data.next; return s; };

test('F5: bước cuối hồ sơ hỏng (Google không xuất được PDF, máy chủ bận lúc ghi nhật ký) → gọi lại là xong, không phải in lại từ đầu, Drive chỉ có một tệp', () => {
  const x = setup();
  const { env, c, eq } = x;
  doneWo(x, eq('Máy 1'));
  for (const what of ['pdf', 'audit']) {
    const s = startJob(c);
    const before = ok(c.call('dossier.list', { year: '2026' })).data.items.length;
    let hit = 0;
    const keep = {};
    if (what === 'audit') { keep.writeAudit_ = env.g.writeAudit_; env.g.writeAudit_ = (a) => { if (a.action === 'dossier.print') { hit++; throw env.g.apiError_('SERVER_BUSY'); } return keep.writeAudit_(a); }; }
    else { keep.blob = env.g.DriveApp.getFileById; env.g.DriveApp.getFileById = (id) => { const f = keep.blob(id); return new Proxy(f, { get: (o, k) => (k === 'getAs' ? () => { hit++; throw new Error('Service Drive failed'); } : o[k]) }); }; }
    const bad = c.call('dossier.finish', { job_id: s.job_id });
    assert.equal(bad.ok, false, what);
    assert.ok(hit > 0, what + ': lỗi đã xảy ra');
    if (keep.writeAudit_) env.g.writeAudit_ = keep.writeAudit_;
    if (keep.blob) env.g.DriveApp.getFileById = keep.blob;
    assert.equal(ok(c.call('dossier.list', { year: '2026' })).data.items.length, before, what + ': chưa xong thì chưa có hồ sơ trong danh sách');
    const f = ok(c.call('dossier.finish', { job_id: s.job_id })).data;
    assert.ok(f.content_b64.length > 0);
    assert.equal(ok(c.call('dossier.list', { year: '2026' })).data.items.length, before + 1, what + ': đúng một tệp');
    ok(c.call('dossier.cancel', { job_id: s.job_id }));
  }
  assert.equal([...env.drive._docs.keys()].filter((id) => !env.drive._files.get(id).trashed).length, 0, 'tài liệu tạm vào thùng rác');
});

test('F8: bước cuối đã xong mà app mất phản hồi (tệp lớn, mạng rớt lúc tải) → gọi lại nhận đúng tệp đó, kể cả khi không lưu Drive; không thêm tệp, không ghi nhật ký hai lần', () => {
  const x = setup();
  const { env, c, eq } = x;
  doneWo(x, eq('Máy 1'));
  for (const drive of [true, false]) {
    const s = startJob(c, { drive });
    const a = ok(c.call('dossier.finish', { job_id: s.job_id })).data;
    const b = ok(c.call('dossier.finish', { job_id: s.job_id })).data;
    assert.equal(b.file_name, a.file_name);
    assert.equal(b.file_id, a.file_id);
    assert.equal(b.report_code, s.code);
    assert.equal(b.content_b64, a.content_b64, 'cùng tệp');
    assert.equal(env.rows('AuditLogs').filter((l) => l.action === 'dossier.print' && JSON.stringify(l).includes(s.code)).length, 1);
    assert.equal(ok(c.call('dossier.list', { year: '2026' })).data.items.length, 1);
    assert.equal(ok(c.call('dossier.cancel', { job_id: s.job_id })).data.cancelled, true);
    assert.equal(c.call('dossier.finish', { job_id: s.job_id }).errors[0].code, 'JOB_GONE');
  }
  assert.equal(ok(c.call('dossier.list', { year: '2026' })).data.items.length, 1, 'dọn việc không động bản lưu Drive');
  assert.equal([...env.drive._docs.keys()].filter((id) => !env.drive._files.get(id).trashed).length, 0);
});

test('F6: tháng nhiều phiếu, tên máy tiếng Việt + Trung: trạng thái việc chia khúc không vượt 9 KB mỗi ô của Google', () => {
  const x = setup();
  const { env, c, eq } = x;
  const ids = [];
  for (let i = 0; i < 6; i++) ids.push(eq('Máy nén khí trục vít số ' + i + ' khu vực sản xuất giấy tráng phủ', { name_zh: '螺杆式空气压缩机（涂布纸生产区域）第' + i + '号' }));
  for (let k = 0; k < 8; k++) ids.forEach((id, i) => doneWo(x, id, { title: 'Bảo dưỡng định kỳ thay dầu, lọc gió, lọc tách dầu và kiểm tra dây đai lần ' + k + i }));
  const s = ok(c.call('dossier.start', { ym: '2026-10', drive: false })).data;
  assert.equal(s.total, 48);
  const props = env.g.PropertiesService.getScriptProperties().getProperties();
  const parts = Object.keys(props).filter((k) => k.startsWith('MEDS_' + s.job_id + '_'));
  assert.ok(parts.length > 1, 'chia nhiều khúc');
  parts.forEach((k) => assert.ok(Buffer.byteLength(props[k], 'utf8') <= 9 * 1024, k + ': ' + Buffer.byteLength(props[k], 'utf8') + ' byte'));
  assert.equal(env.g.dsJobGet_(s.job_id).sections.length, 48, 'đọc lại đủ');
  ok(c.call('dossier.cancel', { job_id: s.job_id }));
  assert.equal(Object.keys(env.g.PropertiesService.getScriptProperties().getProperties()).filter((k) => k.startsWith('MEDS_')).length, 0);
});

test('F7: sự cố nhập từ Excel lịch sử chỉ có mốc "Báo lúc" vẫn nằm trong hồ sơ tháng của tháng đó', () => {
  const x = setup();
  const { env, c, eq } = x;
  doneRepair(x, eq('Máy 1'), 5);
  const r = env.rows('Repairs')[0];
  // Như dòng Excel lịch sử để trống các mốc sau
  const sh = env.g.sh_('Repairs');
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  ['approved_at', 'repair_start_at', 'repair_end_at', 'restored_at', 'stopped_at'].forEach((k) => sh.getRange(2, head.indexOf(k) + 1).setValue(''));
  env.g.withWriteLock_(() => env.g.resetBumpTable_('Repairs'));
  env.g.dbReset_();
  assert.equal(row(env, 'Repairs', 'repair_id', r.repair_id).approved_at || '', '');
  const s = ok(c.call('dossier.start', { ym: '2026-10', drive: false })).data;
  assert.equal(s.counts.R, 1);
  assert.ok(Array.from(s.sections, (q) => q.code).includes(r.repair_code));
});

