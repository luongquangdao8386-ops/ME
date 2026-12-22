// d4.56 (M&E – Rà soát phiên 1): lưu và đồng bộ — mỗi lỗi một nhóm test tái hiện.
// S1 thao tác đứt giữa chừng · S2 ảnh mất tệp khi gửi lại · S3 tải ban đầu / lấy thay đổi sót bản ghi · S4 ghi của hệ thống đứt giữa chừng
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, fakeJpegB64, OWNER_PIN } from '../helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600)); return r; };
const op = (action, payload, extra = {}) => ({ action, operation_id: uuid(), expected_version: 0, payload, ...extra });
const push = (c, o) => c.call('sync.push', { op: o });
const cursorOf = (c) => {
  let cur = 0;
  for (;;) { const d = ok(c.call('sync.changes', { cursor: cur })).data; cur = Number(d.next_cursor); if (!d.has_more) return cur; }
};
const got = (c, cursor, type, id) => ok(c.call('sync.changes', { cursor })).data.changes.find((x) => x.entity_type === type && x.entity_id === id);

/** Hàm toàn cục fn ném lỗi đúng một lần (máy chủ Google đứt giữa lượt ghi) */
function breakOnce(env, fn, when = () => true) {
  const real = env.g[fn];
  let done = false;
  env.g[fn] = (...a) => { if (!done && when(...a)) { done = true; env.g[fn] = real; throw new Error('Service Spreadsheets failed'); } return real(...a); };
}
const touches = (sheet) => (st, su) => !!su['table_rev.' + sheet];

function setup({ items = 3 } = {}) {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid(), eq2 = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
  ok(c.write('equipment.create', { equipment_id: eq2, name_vi: 'Bơm 02' }));
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const kt2 = userClient(env, 'U-KT2', 2, '583017', 'KY_THUAT');
  const tpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Bảo dưỡng', items: Array.from({ length: items }, (_, i) => ({ label_vi: 'Mục ' + i, result_type: 'PASS_FAIL', required: true })) }));
  const wo = () => {
    const id = uuid();
    ok(c.write('maintenance.wo.create', { work_order_id: id, equipment_id: eq, title_vi: 'Phiếu thử', checklist_template_id: tpl, due_date: env.g.todayVN_() }));
    return id;
  };
  const steps = (id) => env.rows('WorkOrderResults').filter((r) => r.work_order_id === id).sort((a, b) => a.step_no - b.step_no);
  const ver = (id) => env.rows('WorkOrders').find((w) => w.work_order_id === id).record_version;
  return { env, c, kt, kt2, eq, eq2, tpl, wo, steps, ver };
}
const long = 'Ghi chú kiểm tra dài '.repeat(30);

/* ---------------- S1: thao tác đứt giữa chừng ---------------- */

test('S1a phiếu dài đứt trước khi ghi dòng: gửi lại cùng mã thao tác thì lưu được (không kẹt mãi)', () => {
  const { env, kt, wo, steps } = setup({ items: 60 });
  const id = wo();
  const o = op('maintenance.execute', { work_order_id: id, results: steps(id).map((s) => ({ result_id: s.result_id, result_status: 'PASS', note_vi: long, note_zh: long })) }, { expected_version: 1 });
  breakOnce(env, 'applyWrites_');
  assert.equal(push(kt, o).code, 'INTERNAL_ERROR');
  const r = ok(push(kt, o));
  assert.equal(r.state, 'COMMITTED');
  assert.ok(steps(id).every((s) => s.result_status === 'PASS'));
  assert.equal(env.rows('Operations').filter((x) => x.operation_id === o.operation_id).length, 1);
});

test('S1b phiếu dài đứt sau khi đã ghi dòng: gửi lại ghi nốt, không ghi trùng, phiên bản chỉ tăng một', () => {
  for (const where of ['stateWrite_', 'writeAudit_']) {
    const { env, kt, wo, steps, ver } = setup({ items: 60 });
    const id = wo();
    const o = op('maintenance.execute', { work_order_id: id, results: steps(id).map((s) => ({ result_id: s.result_id, result_status: 'PASS', note_vi: long, note_zh: long })) }, { expected_version: 1 });
    breakOnce(env, where, where === 'stateWrite_' ? touches('WorkOrders') : undefined);
    assert.equal(push(kt, o).code, 'INTERNAL_ERROR', where);
    const r = ok(push(kt, o));
    assert.equal(r.state, 'COMMITTED');
    assert.equal(ver(id), 2);
    assert.equal(r.record_version, 2, where + ': app cần số phiên bản để ghi tiếp');
  }
});

test('S1c đứt sau khi ghi dòng, máy khác đã đồng bộ qua mốc: gửi lại xong máy khác vẫn nhận được phiếu', () => {
  const { env, c, kt, kt2, eq, eq2 } = setup();
  const rid = uuid();
  const o = op('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM' });
  breakOnce(env, 'stateWrite_', touches('Repairs'));
  assert.equal(push(kt, o).code, 'INTERNAL_ERROR');
  ok(c.write('equipment.edit', { equipment_id: eq2, model: 'B2' }, { expected_version: 1 }));
  const cur = cursorOf(kt2);
  ok(push(kt, o));
  const ch = got(kt2, cur, 'REPAIR', rid);
  assert.ok(ch && ch.op === 'UPSERT', 'máy khác không nhận được phiếu');
  assert.equal(env.rows('Repairs').length, 1);
});

test('S1d sửa phiếu đứt trước khi ghi, người khác đã sửa: gửi lại báo xung đột, không báo "đã lưu" mà mất bản sửa', () => {
  const { env, c, kt, wo, steps } = setup();
  const id = wo(), [s1] = steps(id);
  const o = op('maintenance.execute', { work_order_id: id, results: [{ result_id: s1.result_id, result_status: 'PASS' }] }, { expected_version: 1 });
  breakOnce(env, 'applyWrites_');
  assert.equal(push(kt, o).code, 'INTERNAL_ERROR');
  ok(push(c, op('maintenance.execute', { work_order_id: id, results: [{ result_id: s1.result_id, result_status: 'FAIL', note_vi: 'hỏng' }] }, { expected_version: 1 })));
  const r = push(kt, o);
  assert.equal(r.code, 'VERSION_CONFLICT', JSON.stringify(r).slice(0, 300));
  assert.equal(steps(id)[0].result_status, 'FAIL');
});

test('S1e mẫu checklist rất dài đứt ở từng bước: gửi lại luôn xong, không trùng, máy khác nhận được', () => {
  for (const where of ['applyWrites_', 'stateWrite_', 'writeAudit_']) {
    const { env, c, kt2 } = setup();
    const tid = uuid(), id = uuid();
    const payload = { template_id: tid, template_name_vi: 'Mẫu dài', items: Array.from({ length: 80 }, (_, i) => ({ label_vi: 'Mục ' + i, result_type: 'PASS_FAIL', safety_note_vi: 'Nhìn kỹ '.repeat(40) })) };
    breakOnce(env, where, where === 'stateWrite_' ? touches('ChecklistTemplates') : undefined);
    assert.equal(c.write('maintenance.checklist.edit', payload, { operation_id: id }).code, 'INTERNAL_ERROR', where);
    const cur = cursorOf(kt2);
    ok(c.write('maintenance.checklist.edit', payload, { operation_id: id }));
    const rows = env.rows('ChecklistTemplates').filter((x) => x.template_id === tid);
    assert.equal(rows.length, 80, where);
    const o = env.rows('Operations').filter((x) => x.operation_id === id);
    assert.equal(o.length, 1); assert.equal(o[0].state, 'COMMITTED');
    assert.ok(got(kt2, cur, 'CHECKLIST_ITEM', rows[0].checklist_item_id || rows[0][env.g.sheetSchema_('ChecklistTemplates').key]), where + ': lấy thay đổi không thấy mẫu');
    assert.equal(ok(c.write('maintenance.checklist.edit', payload, { operation_id: id })).code, 'DUPLICATE_OPERATION');
  }
});

test('S1f lần trước ghi được một nửa (phiếu rồi, mã QR chưa): gửi lại ghi nốt', () => {
  const { env, kt, eq } = setup();
  const rid = uuid();
  const o = op('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM' });
  const real = env.g.insertRows_;
  env.g.insertRows_ = (name, rows) => { if (name === 'QrRegistry') { env.g.insertRows_ = real; throw new Error('Service Spreadsheets failed'); } return real(name, rows); };
  assert.equal(push(kt, o).code, 'INTERNAL_ERROR');
  assert.equal(env.rows('Repairs').length, 1);
  ok(push(kt, o));
  assert.equal(env.rows('Repairs').length, 1);
  assert.equal(env.rows('QrRegistry').filter((q) => q.entity_id === rid).length, 1);
});

test('S1g hỏi trạng thái thao tác đang dở: không trả ruột ý định đã lưu', () => {
  const { env, kt, eq } = setup();
  const o = op('repair.report', { repair_id: uuid(), equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM' });
  breakOnce(env, 'stateWrite_', touches('Repairs'));
  assert.equal(push(kt, o).code, 'INTERNAL_ERROR');
  const r = ok(kt.call('sync.getOperationStatus', { operation_id: o.operation_id })).data;
  assert.equal(r.state, 'PREPARED');
  assert.equal(r.result, null);
  assert.equal(r.record_version, null);
});

test('S1h điện thoại không gửi lại: trigger ghi nốt thao tác dở quá 1 giờ, máy khác nhận được; thao tác chưa ghi gì thì bỏ', () => {
  const { env, kt, kt2, eq } = setup();
  const rid = uuid(), rid2 = uuid();
  const rep = (id) => op('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM' });
  breakOnce(env, 'stateWrite_', touches('Repairs'));
  assert.equal(push(kt, rep(rid)).code, 'INTERNAL_ERROR');
  breakOnce(env, 'applyWrites_');
  assert.equal(push(kt, rep(rid2)).code, 'INTERNAL_ERROR');
  const cur = cursorOf(kt2);
  env.g.runBackgroundJobs();
  assert.equal(env.rows('Operations').filter((o) => o.state === 'PREPARED').length, 2, 'chưa quá 1 giờ: để điện thoại tự gửi lại');
  env.clock.advance(2 * 3600000);
  env.g.cache_()._map.clear();
  env.g.runBackgroundJobs();
  assert.equal(env.rows('Operations').filter((o) => o.state === 'PREPARED').length, 0);
  assert.ok(got(kt2, cur, 'REPAIR', rid), 'máy khác không nhận được phiếu');
  assert.equal(env.rows('Repairs').length, 1);
});

test('S1i thao tác rất dài (không lưu được nội dung) đứt giữa chừng: gửi lại báo xung đột để sửa tiếp, máy khác thấy phần đã ghi — không kẹt mãi', () => {
  const { env, c, kt2, wo, steps } = setup({ items: 100 });
  const id = wo();
  const o = op('maintenance.execute', { work_order_id: id, results: steps(id).map((s) => ({ result_id: s.result_id, result_status: 'PASS', note_vi: 'ghi chú dài '.repeat(150), note_zh: '备注'.repeat(300) })) }, { expected_version: 1 });
  // Đứt sau khi ghi dòng phiếu, trước khi ghi khối kết quả từng bước (d4.62: các dòng liền nhau ghi một lượt)
  const real = env.g.writeRowBlock_; let n = 0;
  env.g.writeRowBlock_ = (...a) => { if (++n === 2) { env.g.writeRowBlock_ = real; throw new Error('Service Spreadsheets failed'); } return real(...a); };
  assert.equal(push(c, o).code, 'INTERNAL_ERROR');
  const cur = cursorOf(kt2);
  const r = push(c, o);
  assert.equal(r.code, 'VERSION_CONFLICT', JSON.stringify(r).slice(0, 200));
  assert.ok(got(kt2, cur, 'WORK_ORDER', id), 'máy khác không thấy phần đã ghi');
  assert.equal(env.rows('Operations').filter((x) => x.state === 'PREPARED').length, 0);
});

test('S1j đã lưu nhưng mất phản hồi: gửi lại báo đã lưu, không báo xung đột / hết quyền do chính lần ghi đó', () => {
  const { env, c, kt, wo } = setup();
  const tid = uuid(), id = uuid();
  const payload = { template_id: tid, template_name_vi: 'Mẫu A', items: [{ label_vi: 'Bước 1', result_type: 'PASS_FAIL' }] };
  ok(c.write('maintenance.checklist.edit', payload, { operation_id: id }));
  assert.equal(c.write('maintenance.checklist.edit', payload, { operation_id: id }).code, 'DUPLICATE_OPERATION');
  assert.equal(env.rows('ChecklistTemplates').filter((x) => x.template_id === tid).length, 1);
  // Ảnh đã lưu, phản hồi mất; phiếu bị hủy trước khi điện thoại gửi lại → ảnh không được báo "bị từ chối"
  const w = wo();
  const o = op('doc.upload', { document_id: uuid(), entity_type: 'WORK_ORDER', entity_id: w, kind: 'PHOTO_SITE', mime_type: 'image/jpeg', content_b64: fakeJpegB64() });
  ok(push(kt, o));
  ok(c.write('maintenance.cancel', { work_order_id: w, reason: 'thử' }, { expected_version: env.rows('WorkOrders').find((x) => x.work_order_id === w).record_version, reauth_token: c.reauth() }));
  assert.equal(push(kt, o).code, 'DUPLICATE_OPERATION');
  assert.equal(env.rows('Documents').length, 1);
  // Thao tác khác hẳn vẫn bị chặn như cũ
  assert.equal(push(kt, op('doc.upload', { ...o.payload, document_id: uuid() })).code, 'FORBIDDEN');
});

/* ---------------- S2: ảnh ---------------- */

test('S2 ảnh: đứt giữa lúc lưu rồi gửi lại — ảnh còn nguyên trên Drive, đúng một ảnh', () => {
  for (const where of ['applyWrites_', 'stateWrite_', 'writeAudit_']) {
    const { env, kt, eq } = setup();
    const rid = uuid(), did = uuid();
    ok(push(kt, op('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM' })));
    const o = op('doc.upload', { document_id: did, entity_type: 'REPAIR', entity_id: rid, kind: 'PHOTO_SITE', mime_type: 'image/jpeg', content_b64: fakeJpegB64(), thumb_b64: fakeJpegB64(500) });
    breakOnce(env, where, where === 'stateWrite_' ? touches('Documents') : undefined);
    assert.equal(push(kt, o).code, 'INTERNAL_ERROR');
    ok(push(kt, o));
    const docs = env.rows('Documents');
    assert.equal(docs.length, 1);
    const f = env.drive._files.get(docs[0].drive_file_id), th = env.drive._files.get(docs[0].thumb_drive_file_id);
    assert.equal(f.trashed, false, where + ': ảnh nằm trong thùng rác');
    assert.equal(th.trashed, false, where + ': ảnh nhỏ nằm trong thùng rác');
    assert.equal([...env.drive._files.values()].filter((x) => x.name.startsWith(did) && !x.trashed).length, 2, where + ': còn tệp thừa');
  }
});

test('S2b lưu báo cáo / bản chụp kế hoạch năm đứt sau khi ghi dòng: tệp còn nguyên, gửi lại xong mở được', () => {
  const { env, c } = setup();
  const rid = uuid(), id = uuid();
  const p = { report_run_id: rid, code: 'RPT_EQUIPMENT', filters: {} };
  breakOnce(env, 'stateWrite_', touches('ReportRuns'));
  assert.equal(c.write('report.save', p, { operation_id: id }).code, 'INTERNAL_ERROR');
  ok(c.write('report.save', p, { operation_id: id }));
  const d = env.rows('Documents')[0];
  assert.equal(env.drive._files.get(d.drive_file_id).trashed, false, 'tệp báo cáo nằm trong thùng rác');
  assert.equal(ok(c.call('report.view', { report_run_id: rid })).data.snapshot.total_rows, 2);
});

test('S2c lưu trữ thiết bị đứt giữa chừng rồi gửi lại: ảnh vẫn được đưa về riêng tư', () => {
  const { env, c, eq2 } = setup();
  ok(c.write('doc.upload', { document_id: uuid(), entity_type: 'EQUIPMENT', entity_id: eq2, kind: 'PHOTO_EQUIPMENT', mime_type: 'image/jpeg', content_b64: fakeJpegB64() }));
  const v = env.rows('Equipment').find((e) => e.equipment_id === eq2).record_version, id = uuid();
  const go = () => c.write('equipment.archive', { equipment_id: eq2, reason: 'thanh lý' }, { operation_id: id, expected_version: v, reauth_token: c.reauth() });
  breakOnce(env, 'stateWrite_', touches('Equipment'));
  assert.equal(go().code, 'INTERNAL_ERROR');
  ok(go());
  assert.equal(env.rows('Documents')[0].drive_sharing_state, 'REVOKED');
});

/* ---------------- S3: đồng bộ ---------------- */

test('S3a máy chủ đọc bảng lâu hơn hạn mỗi trang: tải ban đầu vẫn tiến, không trả mãi trang rỗng', () => {
  const { env, c, eq } = setup();
  for (let i = 0; i < 6; i++) ok(c.write('repair.report', { repair_id: uuid(), equipment_id: eq, symptom_vi: 'Lỗi ' + i, severity: 'LOW' }));
  const real = env.g.tableCache_;
  env.g.tableCache_ = (...a) => { const t = real(...a), rows = t.rows; return { ...t, big: t.big, rows: (n) => { const x = rows(n); if (n === 'Repairs') env.clock.advance(20000); return x; } }; };
  let tok = null, cur = null, n = 0;
  for (let i = 0; i < 30; i++) {
    const d = ok(c.call('sync.bootstrap', tok ? { page_token: tok, sync_cursor: cur } : {})).data;
    cur = d.sync_cursor; n += (d.records.REPAIR || []).length; tok = d.next_page_token;
    if (!tok) break;
  }
  assert.equal(tok, null, 'trang rỗng lặp mãi');
  assert.equal(n, 6);
});

test('S3b lấy thay đổi đúng lúc thao tác khác đang ghi dở: lần sau vẫn nhận đủ', () => {
  const { env, c, kt2, eq } = setup();
  const cur = cursorOf(kt2);
  const rid = uuid();
  // Xem ở mọi thời điểm giữa lượt ghi mốc: một máy khác hỏi thay đổi, giữ con trỏ nhận được
  const g = env.g, seen = [];
  const headOf = () => { const st = g.readState_(); return { head: Number(st.map.sync_revision || 0), rep: Number(st.map['table_rev.Repairs'] || 0), qr: Number(st.map['table_rev.QrRegistry'] || 0) }; };
  const realC = g.writeCells_, realI = g.insertRows_;
  g.writeCells_ = (name, ...a) => { const x = realC(name, ...a); if (name === 'SystemState') seen.push(headOf()); return x; };
  g.insertRows_ = (name, ...a) => { const x = realI(name, ...a); if (name === 'SystemState') seen.push(headOf()); return x; };
  ok(c.write('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM' }));
  g.writeCells_ = realC; g.insertRows_ = realI;
  const end = seen[seen.length - 1].head;
  assert.ok(end > cur);
  assert.deepEqual(seen.filter((x) => x.head === end && x.rep !== end), [], 'mốc chung đã nâng mà mốc bảng Sửa chữa chưa: máy hỏi đúng lúc này bỏ sót phiếu');
});

test('S3c dòng mang mốc lớn hơn mốc chung (đang ghi dở): chưa gửi, không để con trỏ lùi', () => {
  const { env, c, kt2, eq } = setup();
  const rid = uuid(), rid2 = uuid();
  ok(c.write('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'A', severity: 'LOW' }));
  const cur = cursorOf(kt2);
  breakOnce(env, 'stateWrite_', touches('Repairs'));
  assert.equal(c.write('repair.report', { repair_id: rid2, equipment_id: eq, symptom_vi: 'B', severity: 'LOW' }).code, 'INTERNAL_ERROR');
  // Bảng có thay đổi khác cùng lúc (mốc bảng cao hơn con trỏ của máy cũ)
  const d = ok(kt2.call('sync.changes', { cursor: cur - 1 })).data;
  assert.ok(d.changes.every((x) => Number(x.sync_revision) <= Number(d.next_cursor)), 'gửi dòng của lượt ghi chưa xong');
});

/* ---------------- S4: ghi của hệ thống ---------------- */

test('S4 trigger sinh phiếu bảo trì đứt sau khi ghi dòng: phiếu vẫn tới máy khác', () => {
  const { env, c, kt, eq, tpl, eq2 } = setup();
  const plan = uuid(), today = env.g.todayVN_();
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD', interval_type: 'DAY', interval_value: 30, anchor_date: env.g.addDaysIso_ ? env.g.addDaysIso_(today, 20) : today, checklist_template_id: tpl }));
  assert.equal(env.rows('WorkOrders').length, 0);
  env.clock.advance(15 * 86400000);
  env.g.cache_()._map.clear(); env.g.dbReset_();
  const own = ownerAgain(env), k2 = own;
  const cur = cursorOf(k2);
  breakOnce(env, 'stateWrite_', touches('WorkOrders'));
  try { env.g.generateDueWorkOrders_(); } catch (e) { /* lượt trigger lỗi */ }
  env.g.dbReset_();
  assert.equal(env.rows('WorkOrders').length, 1);
  // Lượt sau của trigger và một thao tác khác
  try { env.g.generateDueWorkOrders_(); } catch (e) { /* */ }
  ok(k2.write('equipment.edit', { equipment_id: eq2, model: 'B2' }, { expected_version: 1 }));
  assert.equal(env.rows('WorkOrders').length, 1);
  assert.ok(got(k2, cur, 'WORK_ORDER', env.rows('WorkOrders')[0].work_order_id), 'phiếu nằm trong bảng mà không máy nào nhận');
  void kt;
});
function ownerAgain(env) {
  const c = userClient(env, 'U-Q', 4, '729164');
  return c;
}
