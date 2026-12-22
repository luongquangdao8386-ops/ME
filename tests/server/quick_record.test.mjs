// d4.63 "Lưu hồ sơ": việc đã làm xong ghi một lần là hồ sơ Hoàn thành (repair.record, maintenance.record); không bắt duyệt thì không hỏi lại PIN
// ở thao tác duyệt/mở lại; giờ bắt đầu không bắt buộc; hồ sơ Hoàn thành vẫn thêm được ảnh. Bật duyệt lại → như trước d4.63.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

const JPG = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xD9]).toString('base64');
const at = (env, minutes = 0) => env.g.isoVN_(new env.clock.Date(env.clock.Date.now() + minutes * 60000));
const uidOf = (env, code) => env.rows('Users').find((u) => u.employee_code === code).user_id;
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const fields = (r) => { assert.equal(r.code, 'VALIDATION_ERROR', JSON.stringify(r)); return Array.from(r.errors, (e) => e.field); };

function setup(approval = false) {
  const env = freshServer({ approval });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
  return {
    env, c, eq,
    kt: userClient(env, 'U-KT', 2, '583016', 'KY_THUAT'), kt2: userClient(env, 'U-KT2', 2, '583017', 'KY_THUAT'),
    bs: userClient(env, 'U-BS', 2, '583011', 'BAO_SU_CO'), c1: userClient(env, 'U-C1', 1, '583012'), c3: userClient(env, 'U-C3', 3, '694127')
  };
}
const rep = (eq, x = {}) => ({ repair_id: uuid(), equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'MEDIUM', action_vi: 'Thay phớt', test_run_result: 'PASS', ...x });
const wo = (eq, x = {}) => ({ work_order_id: uuid(), equipment_id: eq, title_vi: 'Vệ sinh lọc gió', overall_result: 'PASS', ...x });

test('repair.record: một lần ghi → Hoàn thành, có mã, QR, người làm; giờ bắt đầu bỏ trống thì để trống', () => {
  const { env, kt, eq } = setup();
  const p = rep(eq);
  const r = ok(kt.write('repair.record', p));
  assert.equal(r.data.status, 'COMPLETED');
  assert.match(r.data.display_code, /^SC-/);
  const row = env.rows('Repairs')[0], me = uidOf(env, 'U-KT');
  assert.equal(row.status, 'COMPLETED');
  for (const f of ['reported_by', 'assignee_user_id', 'submitted_by', 'approved_by']) assert.equal(row[f], me, f);
  assert.equal(row.repair_start_at, '', 'không tự điền giờ bắt đầu');
  assert.ok(row.repair_end_at);
  assert.ok(row.approved_at);
  assert.equal(row.action_vi, 'Thay phớt');
  assert.ok(row.action_zh, 'việc đã làm cũng được dịch');
  assert.equal(env.rows('QrRegistry').filter((q) => q.entity_id === p.repair_id).length, 1);
  const a = env.rows('AuditLogs').filter((x) => x.action === 'repair.record');
  assert.equal(a.length, 1);
  assert.equal(a[0].auth_basis, 'APPROVAL_OFF');
});

test('repair.record: nhập bù việc cũ → giờ báo không muộn hơn các mốc khác, mã theo tháng xảy ra; dừng máy phải có hoạt động lại hoặc ghi chú', () => {
  const { env, kt, eq } = setup();
  const day = 1440;
  ok(kt.write('repair.record', rep(eq, { stopped_at: at(env, -45 * day), repair_start_at: at(env, -45 * day + 30), repair_end_at: at(env, -45 * day + 90), restored_at: at(env, -45 * day + 95) })));
  const r = env.rows('Repairs')[0];
  assert.equal(r.reported_at, r.stopped_at);
  assert.equal(r.repair_code.slice(3, 7), r.stopped_at.slice(2, 4) + r.stopped_at.slice(5, 7));
  assert.deepEqual(fields(kt.write('repair.record', rep(eq, { stopped_at: at(env, -60) }))), ['downtime_note']);
  assert.deepEqual(fields(kt.write('repair.record', rep(eq, { repair_start_at: at(env, -10), repair_end_at: at(env, -20) }))), ['repair_end_at']);
  assert.deepEqual(fields(kt.write('repair.record', rep(eq, { repair_end_at: at(env, 60) }))), ['repair_end_at']);
  assert.deepEqual(fields(kt.write('repair.record', rep(eq, { action_vi: '', test_run_result: '', severity: '' }))).sort(), ['action', 'severity', 'test_run_result']);
  assert.equal(env.rows('Repairs').length, 1, 'lỗi thì không ghi gì');
});

test('maintenance.record: một lần ghi → Hoàn thành; hạn = ngày làm; không tạo kết quả checklist', () => {
  const { env, kt, eq } = setup();
  const p = wo(eq, { end_at: at(env, -2 * 1440), result_vi: 'Lọc còn tốt', labor_minutes: 30 });
  const r = ok(kt.write('maintenance.record', p));
  assert.equal(r.data.status, 'COMPLETED');
  const w = env.rows('WorkOrders')[0], me = uidOf(env, 'U-KT');
  assert.equal(w.status, 'COMPLETED');
  assert.equal(w.due_date, w.end_at.slice(0, 10));
  assert.equal(w.start_at, '');
  assert.equal(w.source, 'MANUAL');
  assert.equal(w.labor_minutes, 30);
  assert.equal(w.result_vi, 'Lọc còn tốt');
  assert.equal(w.assignee_user_id, me);
  assert.equal(w.approved_by, me);
  assert.equal(env.rows('WorkOrderResults').length, 0);
  assert.deepEqual(fields(kt.write('maintenance.record', wo(eq, { overall_result: '' }))), ['overall_result']);
  assert.deepEqual(fields(kt.write('maintenance.record', wo(eq, { start_at: at(env, -5), end_at: at(env, -9) }))), ['end_at']);
});

test('ghi một bước: đúng vai trò (KT, C3, C4), chỉ C3/C4 ghi tên người khác; bật duyệt thì không dùng được', () => {
  const { env, c, kt, bs, c1, c3, eq } = setup();
  for (const x of [bs, c1]) {
    assert.equal(x.write('repair.record', rep(eq)).code, 'FORBIDDEN');
    assert.equal(x.write('maintenance.record', wo(eq)).code, 'FORBIDDEN');
  }
  const other = uidOf(env, 'U-KT2');
  assert.deepEqual(fields(kt.write('repair.record', rep(eq, { assignee_user_id: other }))), ['assignee_user_id']);
  assert.deepEqual(fields(kt.write('maintenance.record', wo(eq, { assignee_user_id: other }))), ['assignee_user_id']);
  ok(c3.write('repair.record', rep(eq, { assignee_user_id: other })));
  ok(c.write('maintenance.record', wo(eq, { assignee_user_id: other })));
  assert.equal(env.rows('Repairs')[0].assignee_user_id, other);
  assert.equal(env.rows('Repairs')[0].approved_by, uidOf(env, 'U-C3'));
  assert.equal(env.rows('WorkOrders')[0].assignee_user_id, other);
  assert.deepEqual(fields(c3.write('repair.record', rep(eq, { assignee_user_id: uidOf(env, 'U-BS') }))), ['assignee_user_id'], 'phải là người làm được việc');
  const on = setup(true);
  for (const x of [on.kt, on.c3, on.c]) {
    assert.equal(x.write('repair.record', rep(on.eq)).code, 'FORBIDDEN');
    assert.equal(x.write('maintenance.record', wo(on.eq)).code, 'FORBIDDEN');
  }
  assert.equal(on.env.rows('Repairs').length, 0);
});

test('ghi một bước qua hàng chờ: gửi lại cùng mã thao tác không tạo hai phiếu', () => {
  const { env, kt, eq } = setup();
  for (const [action, payload, sheet] of [['repair.record', rep(eq), 'Repairs'], ['maintenance.record', wo(eq), 'WorkOrders']]) {
    const op = { action, payload, operation_id: uuid(), expected_version: 0 };
    ok(kt.call('sync.push', { op }));
    env.g.dbReset_();
    ok(kt.call('sync.push', { op }));
    assert.equal(env.rows(sheet).length, 1, action);
  }
});

test('không bắt duyệt: đi từng bước cũng không cần giờ bắt đầu; bật duyệt vẫn bắt buộc', () => {
  for (const approval of [false, true]) {
    const { env, c3, kt, eq } = setup(approval);
    const me = uidOf(env, 'U-KT');
    const rid = uuid(), wid = uuid();
    ok(kt.write('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Kêu', severity: 'LOW' }));
    ok(c3.write('repair.assign', { repair_id: rid, assignee_user_id: me }, { expected_version: 1 }));
    ok(c3.write('maintenance.wo.create', { work_order_id: wid, equipment_id: eq, title_vi: 'Siết ốc', assignee_user_id: me }));
    ok(kt.write('repair.process', { repair_id: rid, repair_start_at: '', repair_end_at: at(env), test_run_result: 'PASS' }, { expected_version: 2 }));
    ok(kt.write('maintenance.execute', { work_order_id: wid, start_at: '', end_at: at(env), overall_result: 'PASS' }, { expected_version: 1 }));
    const a = kt.write('repair.submit', { repair_id: rid }, { expected_version: 3 });
    const b = kt.write('maintenance.submit', { work_order_id: wid }, { expected_version: 2 });
    if (approval) { assert.deepEqual(fields(a), ['repair_start_at']); assert.deepEqual(fields(b), ['start_at']); }
    else { assert.equal(ok(a).data.status, 'COMPLETED'); assert.equal(ok(b).data.status, 'COMPLETED'); }
  }
});

test('PIN: không bắt duyệt → mở lại phiếu, sửa điều khoản… không hỏi PIN; việc quản trị và thu hồi/đóng/ghi lô vẫn hỏi; bật duyệt → hỏi như cũ', () => {
  const free = ['repair.accept', 'repair.reopen', 'maintenance.accept', 'usage.confirm', 'contract.editTerms', 'circuit.verify', 'inspection.approve', 'annual_plan.approve'];
  const keep = ['contract.close', 'inspection.revoke', 'import.commit', 'settings.edit', 'user.create', 'user.resetPin', 'role.edit', 'report.logo.set'];
  for (const approval of [false, true]) {
    const { env, c, kt, eq } = setup(approval);
    const has = (a) => Object.hasOwn(env.g.ACTION_REGISTRY, a) && env.g.ACTION_REGISTRY[a].net === 'pin';
    for (const a of free) {
      assert.ok(has(a), a);
      const code = c.call(a, {}, { operation_id: uuid() }).code;
      if (approval) assert.equal(code, 'REAUTH_REQUIRED', a); else assert.notEqual(code, 'REAUTH_REQUIRED', a);
    }
    let kept = 0;
    for (const a of keep) if (has(a)) { kept++; assert.equal(c.call(a, {}, { operation_id: uuid() }).code, 'REAUTH_REQUIRED', a); }
    assert.ok(kept >= 5, 'phép kiểm "vẫn hỏi PIN" phải có thật: ' + kept);
    // Không hỏi PIN không có nghĩa là ai cũng làm được
    if (!approval) {
      const p = rep(eq); ok(kt.write('repair.record', p));
      assert.equal(kt.write('repair.reopen', { repair_id: p.repair_id, reason: 'x' }, { expected_version: 1 }).code, 'FORBIDDEN');
      assert.equal(ok(c.write('repair.reopen', { repair_id: p.repair_id, reason: 'Ghi nhầm máy' }, { expected_version: 1 })).data.record.status, 'ASSIGNED');
    }
  }
});

test('hồ sơ Hoàn thành: KT thêm ảnh/biên bản được khi không bắt duyệt; người chỉ báo sự cố thì không; bật duyệt thì như cũ', () => {
  const { env, kt, kt2, bs, c3, eq } = setup();
  const p = rep(eq), w = wo(eq);
  ok(kt.write('repair.record', p)); ok(kt.write('maintenance.record', w));
  const doc = (entity_type, entity_id, x = {}) => ({ document_id: uuid(), entity_type, entity_id, kind: 'PHOTO_SITE', mime_type: 'image/jpeg', content_b64: JPG, title_vi: 'Ảnh', ...x });
  ok(kt.write('doc.upload', doc('REPAIR', p.repair_id)));
  ok(kt2.write('doc.upload', doc('WORK_ORDER', w.work_order_id)));
  assert.equal(kt.write('doc.upload', doc('REPAIR', p.repair_id, { kind: 'INVOICE' })).code, 'FORBIDDEN', 'loại tài liệu vẫn theo quy tắc cũ');
  const id = uuid();
  ok(bs.write('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Kêu', severity: 'LOW' }));
  ok(bs.write('doc.upload', doc('REPAIR', id)));
  ok(c3.write('repair.process', { repair_id: id, repair_end_at: at(env), repair_start_at: '', test_run_result: 'PASS' }, { expected_version: 1 }));
  ok(c3.write('repair.submit', { repair_id: id }, { expected_version: 2 }));
  assert.equal(bs.write('doc.upload', doc('REPAIR', id)).code, 'FORBIDDEN');
  ok(c3.write('repair.reopen', { repair_id: id, reason: 'x' }, { expected_version: 3 }));
  ok(c3.write('repair.cancel', { repair_id: id, reason: 'x' }, { expected_version: 4 }));
  assert.equal(kt.write('doc.upload', doc('REPAIR', id)).code, 'FORBIDDEN', 'phiếu đã hủy thì không');
  // Bật duyệt
  const on = setup(true);
  const me = uidOf(on.env, 'U-KT'), rid = uuid();
  ok(on.kt.write('repair.report', { repair_id: rid, equipment_id: on.eq, symptom_vi: 'Kêu', severity: 'LOW' }));
  ok(on.c3.write('repair.assign', { repair_id: rid, assignee_user_id: me }, { expected_version: 1 }));
  ok(on.kt.write('repair.process', { repair_id: rid, repair_start_at: at(on.env, -5), repair_end_at: at(on.env), test_run_result: 'PASS' }, { expected_version: 2 }));
  ok(on.kt.write('repair.submit', { repair_id: rid }, { expected_version: 3 }));
  ok(on.c.write('repair.accept', { repair_id: rid, decision: 'PASS' }, { expected_version: 4, reauth_token: on.c.reauth() }));
  assert.equal(on.kt.write('doc.upload', doc('REPAIR', rid)).code, 'FORBIDDEN');
});

test('Excel sự cố lịch sử: hồ sơ cũ không ghi giờ bắt đầu sửa vẫn nhập được khi không bắt duyệt; bật duyệt thì báo thiếu như trước', () => {
  for (const approval of [false, true]) {
    const { env, c } = setup(approval);
    const code = env.rows('Equipment')[0].equipment_code;
    const rows = [{ sheet: 'repairs_history', row_number: 3, values: { equipment_code: code, reported_at: '12/05/2025 08:30', symptom_vi: 'Rò dầu', severity: 'HIGH', repair_end_at: '12/05/2025 11:00', action_vi: 'Thay phớt', test_run_result: 'PASS' } }];
    const batch = uuid();
    const r = ok(c.write('import.preview', { import_batch_id: batch, template_key: 'repairs_history', chunk_index: 0, chunk_count: 1, total_rows: 1, source_sha256: 'a'.repeat(64), rows }));
    if (approval) { assert.deepEqual(Array.from(r.data.errors, (e) => `${e.field}:${e.code}`), ['repair_start_at:REQUIRED']); continue; }
    assert.equal(r.data.status, 'READY', JSON.stringify(r.data.errors));
    const cm = ok(c.call('import.commit', { import_batch_id: batch }, { operation_id: uuid(), reauth_token: c.reauth() }));
    assert.equal(cm.data.status, 'COMMITTED', JSON.stringify(cm.data));
    const row = env.rows('Repairs')[0];
    assert.equal(row.status, 'COMPLETED');
    assert.equal(row.repair_start_at, '');
    assert.equal(row.repair_end_at, '2025-05-12T11:00:00+07:00');
  }
});
