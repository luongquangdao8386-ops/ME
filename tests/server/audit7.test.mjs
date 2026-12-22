// Rà soát phiên 7 (d4.62): sao lưu, khôi phục từ bản sao lưu, xóa sạch, lưu trữ theo năm, phiên bản app tối thiểu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, makeClient, userClient, uuid, fakeJpegB64, OWNER_CODE, OWNER_PIN } from '../helpers.mjs';
import { world } from '../world.mjs';

const MIN = 60000;
const reauth = (c) => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
const json = (x) => JSON.stringify(x).slice(0, 400);

/** Khôi phục thủ công theo Phần E từ bản sao lưu `ref` (tên thư mục) */
function restore(env, ref) {
  const b = env.g.listBackups_().find((x) => x.name === ref);
  assert.ok(b && b.manifest.status === 'VERIFIED', 'có bản ' + ref);
  const copy = env.g.DriveApp.getFileById(b.manifest.files.business).makeCopy('ME_NghiepVu_khoiphuc', null);
  env.g.adminMaintenanceOn();
  env.props.setProperty('RESTORE_SOURCE_ID', copy.getId());
  env.g.adminFinalizeManualRestore();
  return copy.getId();
}

/** Owner xóa sạch tới khi xong; trả đợt */
function wipe(env, c, mode = 'KEEP') {
  const pv = c.call('system.reset.preview').data;
  const r = c.write('system.reset.request', { reset_run_id: pv.reset_run_id, nonce: pv.nonce, plan_hash: pv.plan_hash, pin: OWNER_PIN, confirm_text: 'XÓA TOÀN BỘ', file_mode: mode });
  assert.equal(r.ok, true, json(r));
  const rec = makeClient(env); rec.token = r.data.recovery.token;
  let run;
  for (let i = 0; i < 80; i++) { run = rec.call('system.reset.status', { reset_run_id: pv.reset_run_id }).data.run; if (['COMPLETED', 'FAILED_NEEDS_RECOVERY'].includes(run.status)) break; }
  assert.equal(run.status, 'COMPLETED', json(run));
  return run;
}

test('R1 khôi phục từ bản sao lưu tự làm trước Xóa sạch: đợt xóa cũ trong bản đó không chạy lại, dữ liệu còn nguyên', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const ids = [uuid(), uuid()];
  ids.forEach((id, i) => assert.equal(c.write('equipment.create', { equipment_id: id, name_vi: 'Máy ' + i }).ok, true));
  const run = wipe(env, c);
  assert.equal(env.rows('Equipment').length, 0);
  env.clock.advance(5 * MIN);
  restore(env, run.backup_ref);
  assert.equal(env.rows('Equipment').length, 2);
  // Owner mở app đúng lúc còn bảo trì, rồi sau khi tắt bảo trì: mọi đường đều hỏi tiến độ đợt xóa
  const o = makeClient(env);
  const lg = o.login(OWNER_CODE, OWNER_PIN);
  assert.equal(lg.ok, true, json(lg));
  assert.equal(lg.data.reset_run_id || '', '', 'không đưa owner vào trang tiến độ của đợt xóa cũ');
  o.call('system.reset.status', { reset_run_id: run.reset_run_id });
  o.call('system.reset.status', {});
  env.g.resetContinue();
  assert.equal(env.rows('Equipment').length, 2, 'dữ liệu vừa khôi phục không bị xóa lần nữa');
  env.g.adminMaintenanceOff();
  const o2 = makeClient(env);
  assert.equal(o2.login(OWNER_CODE, OWNER_PIN).ok, true);
  for (let i = 0; i < 30; i++) { o2.call('system.reset.status', { reset_run_id: run.reset_run_id }); env.clock.advance(5000); }
  assert.equal(env.rows('Equipment').length, 2);
  assert.equal(env.g.healthRows_().find((x) => x.key === 'reset_run').status, 'OK');
  assert.ok(o2.call('system.reset.preview').data.nonce, 'xem trước đợt mới được, không bị báo còn đợt dở');
});

test('R2 khôi phục từ bản tự làm trước Xóa sạch: ảnh xem được lại (đã về riêng tư / vào thùng rác)', () => {
  for (const mode of ['KEEP', 'TRASH']) {
    const env = freshServer();
    const c = ownerClient(env);
    const eq = uuid();
    c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy có ảnh' });
    const up = c.write('doc.upload', { document_id: uuid(), entity_type: 'EQUIPMENT', entity_id: eq, kind: 'PHOTO_EQUIPMENT', mime_type: 'image/jpeg', content_b64: fakeJpegB64(), thumb_b64: fakeJpegB64(500), title_vi: 'Ảnh' });
    assert.equal(up.ok, true, json(up));
    const d0 = env.rows('Documents')[0];
    assert.equal(d0.drive_sharing_state, 'LINK_SHARED');
    const run = wipe(env, c, mode);
    const files = [d0.drive_file_id, d0.thumb_drive_file_id].map((id) => env.drive._files.get(id));
    assert.ok(files.every((f) => f.access === 'PRIVATE' && !!f.trashed === (mode === 'TRASH')), mode + ' sau khi xóa');
    env.clock.advance(5 * MIN);
    restore(env, run.backup_ref);
    assert.equal(env.rows('Documents').length, 1);
    assert.ok(files.every((f) => !f.trashed), mode + ': tệp ra khỏi thùng rác');
    assert.ok(files.every((f) => f.access === 'ANYONE_WITH_LINK' && f.permission === 'VIEW'), mode + ': ảnh xem bằng link lại được');
  }
});

test('R3 hai bản sao lưu cùng số dòng: khôi phục bản cũ thì ghi đúng tên bản cũ', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const id = uuid();
  c.write('equipment.create', { equipment_id: id, name_vi: 'Tên cũ' });
  const b1 = env.g.backupData();
  env.clock.advance(5 * MIN);
  const v = env.rows('Equipment')[0].record_version;
  assert.equal(c.write('equipment.edit', { equipment_id: id, name_vi: 'Tên mới' }, { expected_version: v }).ok, true);
  const b2 = env.g.backupData();
  assert.equal(b2.status, 'VERIFIED');
  env.clock.advance(5 * MIN);
  restore(env, b1.folder);
  assert.equal(env.rows('Equipment')[0].name_vi, 'Tên cũ');
  assert.equal(env.rows('SystemState').find((x) => x.state_key === 'restored_from_ref').value, b1.folder);
});

test('R4 khôi phục khi bản sao có lô nhập dở, thao tác dở, lượt lưu trữ năm dở: chạy hết các bước, không lỗi giữa chừng', () => {
  const env = freshServer();
  const c = ownerClient(env);
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy A' });
  env.g.dbReset_();
  env.g.withWriteLock_(() => {
    env.g.insertRows_('ImportBatches', [{ import_batch_id: uuid(), module: 'equipment', imported_by: 'x', imported_at: env.g.isoVN_(env.g.now_()), status: 'VALIDATED', record_version: 1 }]);
    env.g.stateWrite_(env.g.readState_(), { archive_run: ['STRING', JSON.stringify({ run_id: uuid(), year: 2025, cutoff: '2026-01-01', phase: 'BACKUP', moved: {}, file_id: '' })] }, 'x');
  });
  const b = env.g.backupData();
  assert.equal(b.status, 'VERIFIED');
  env.clock.advance(5 * MIN);
  restore(env, b.folder);
  env.g.adminMaintenanceOff();
  assert.equal(env.rows('ImportBatches')[0].status, 'FAILED');
  const o = makeClient(env); o.login(OWNER_CODE, OWNER_PIN);
  const v = o.call('archive.view');
  assert.equal(v.ok, true, json(v));
  assert.equal(v.data.run, null, 'không còn lượt lưu trữ dở của bản cũ');
});

test('R5 Sao lưu ngay không kẹt "đang chờ": đổi giờ gửi mail/lịch sao lưu lúc đang chờ thì vẫn chạy; trigger bị xóa tay thì bấm lại được', () => {
  const env = freshServer();
  const c = ownerClient(env);
  env.g.installTriggers();
  const run = () => c.call('backup.run', {}, { operation_id: uuid(), reauth_token: reauth(c) });
  const one = () => env.g.ScriptApp.getProjectTriggers().filter((t) => t.spec.fn === 'backupData' && t.spec.after);
  assert.equal(run().data.already, false);
  assert.equal(one().length, 1);
  const s = c.call('settings.edit', { changes: { email_hour: 9 }, reason: 'đổi giờ' }, { operation_id: uuid(), reauth_token: reauth(c) });
  assert.equal(s.ok, true, json(s));
  assert.equal(one().length, 1, 'lượt sao lưu đang chờ còn nguyên');
  assert.equal(env.g.ScriptApp.getProjectTriggers().filter((t) => t.spec.fn === 'backupData').length, 2);
  // Xóa tay trigger trong trình soạn
  one().forEach((t) => env.g.ScriptApp.deleteTrigger(t));
  assert.equal(c.call('backup.view').data.queued, false);
  assert.equal(run().data.already, false);
  assert.equal(one().length, 1);
  env.g.backupData();
  assert.equal(one().length, 0);
  assert.equal(c.call('backup.view').data.queued, false);
});

test('R6 dọn bản sao lưu cũ không đụng tệp đang dùng làm dữ liệu (khôi phục mà quên chuyển tệp ra ngoài thư mục sao lưu)', () => {
  const env = freshServer();
  const c = ownerClient(env);
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy A' });
  const b1 = env.g.backupData();
  env.clock.advance(5 * MIN);
  env.g.adminMaintenanceOn();
  env.props.setProperty('RESTORE_SOURCE_ID', b1.files.business); // dùng thẳng tệp trong thư mục sao lưu
  env.g.adminFinalizeManualRestore();
  env.g.adminMaintenanceOff();
  for (let i = 0; i < 10; i++) { env.clock.advance(5 * MIN); env.g.dbReset_(); env.g.backupData(); }
  assert.equal(!!env.drive._files.get(b1.files.business).trashed, false, 'tệp dữ liệu đang chạy không vào thùng rác');
  const prev = env.props.getProperty('PREVIOUS_BUSINESS_SPREADSHEET_ID');
  assert.equal(!!env.drive._files.get(prev).trashed, false);
});

test('R7 phiên bản app tối thiểu: so cả phần -dX.Y; không nhận bản cao hơn máy chủ (tự khóa mọi máy)', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const set = (v) => c.call('settings.edit', { changes: { min_client_version: v }, reason: 'x' }, { operation_id: uuid(), reauth_token: reauth(c) });
  for (const bad of ['9.9.9', '1.0.1', '1.0.0-d99.1', 'abc', '1.0', '1.0.0-d4', '']) assert.equal(set(bad).code, 'VALIDATION_ERROR', bad);
  assert.equal(set('1.0.0-d4.60').ok, true);
  const call = (ver) => c.call('sync.changes', { cursor: 0, limit: 1 }, { app_version: ver });
  assert.equal(call('1.0.0-d4.59').code, 'CLIENT_UPDATE_REQUIRED');
  assert.equal(call('1.0.0-d4.9').code, 'CLIENT_UPDATE_REQUIRED');
  assert.equal(call('1.0.0-d4.60').ok, true);
  assert.equal(call('1.0.0-d10.1').ok, true);
  assert.equal(set('1.0.0').ok, true);
  assert.equal(call('1.0.0-d4.10').ok, true);
});

test('R8 sao lưu hỏng ở bước dọn bản cũ hay ghi manifest: vẫn ghi kết quả, không mất lượt chạy lại', () => {
  const env = freshServer();
  const c = ownerClient(env);
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy A' });
  const orig = env.g.pruneBackups_;
  env.g.pruneBackups_ = () => { throw new Error('Drive bận'); };
  let m;
  try { m = env.g.backupData(); } finally { env.g.pruneBackups_ = orig; }
  assert.equal(m.status, 'VERIFIED', 'bản sao đã xong thì dọn lỗi không làm hỏng');
  assert.equal(c.call('backup.view').data.last_backup_status, 'VERIFIED');
});

/** Bảng kín đúng tới dòng cuối của lưới (không còn dòng trống) */
const fill = (env, name) => { const s = env.g.sh_(name); s._maxRows = s.getLastRow(); return s; };

test('R9 bảng nhật ký Gmail kín đúng dòng cuối: khôi phục vẫn chạy hết (Sheets cấm xóa hết mọi dòng)', () => {
  const env = freshServer();
  const c = ownerClient(env);
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy A' });
  env.g.dbReset_();
  env.g.withWriteLock_(() => env.g.insertRows_('NotificationLogs', [1, 2].map((i) => ({ notification_id: uuid(), dedupe_key: 'k' + i, run_date: '2026-10-08', status: 'QUEUED' }))));
  fill(env, 'NotificationLogs');
  const b = env.g.backupData();
  env.clock.advance(5 * MIN);
  restore(env, b.folder);
  assert.deepEqual(env.rows('NotificationLogs').map((x) => x.status), ['SKIPPED', 'SKIPPED']);
  assert.equal(env.props.getProperty('RESTORE_SOURCE_ID'), null, 'chạy tới bước cuối');
});

test('R10 dọn nhật ký đăng nhập lỗi hay kín dòng cuối: email nhắc hạn hằng ngày vẫn chạy', () => {
  const env = freshServer();
  const c = ownerClient(env);
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy A' });
  env.clock.advance(200 * 86400000);
  fill(env, 'AuthAttempts'); fill(env, 'Sessions');
  assert.ok(env.rows('AuthAttempts').length > 0 && env.rows('Sessions').length > 0);
  env.g.sendExpiryDigest();
  assert.equal(env.rows('AuthAttempts').length, 0);
  assert.equal(env.rows('Sessions').length, 0);
  let mailed = 0;
  const h = env.g.housekeeping_, q = env.g.processMailQueue_;
  env.g.housekeeping_ = () => { throw new Error('Sheets bận'); };
  env.g.processMailQueue_ = () => { mailed++; return q(); };
  env.g.withWriteLock_(() => env.g.writeSetting_('gmail_enabled', true, 'x')); env.cache.remove('cfg:settings');
  try { env.g.sendExpiryDigest(); } finally { env.g.housekeeping_ = h; env.g.processMailQueue_ = q; }
  assert.equal(mailed, 1);
});

/** Lưu trữ năm 2026 vào 05/02/2027 với một dòng nhật ký 2026 */
function archiveSetup(extra = {}) {
  const env = freshServer({ now: '2027-02-05T22:00:00+07:00' });
  const c = ownerClient(env);
  env.g.dbReset_();
  env.g.withWriteLock_(() => env.g.insertRows_('AuditLogs', [{ audit_id: uuid(), occurred_at: '2026-06-01T09:00:00+07:00', user_id: 'x', action: 'equipment.edit', ...extra }]));
  const r = c.write('archive.start', { year: 2026 }, { reauth_token: reauth(c) });
  assert.equal(r.ok, true, json(r));
  return { env, c };
}

test('R11 lưu trữ theo năm: lý do bắt đầu bằng "=", mã có số 0 ở đầu vào tệp lưu trữ đúng nguyên chữ, không thành công thức / số', () => {
  const { env, c } = archiveSetup({ reason: '=1+1 sửa theo phiếu', entity_id: '00123' });
  let run;
  for (let i = 0; i < 20; i++) { run = c.call('archive.step').data.run; if (['DONE', 'FAILED'].includes(run.phase)) break; }
  assert.equal(run.phase, 'DONE', run.error);
  const ss = env.g.SpreadsheetApp.openById(/\/d\/([^/]+)/.exec(run.file_url)[1]);
  const vals = ss.getSheetByName('AuditLogs').getDataRange().getValues();
  const row = vals.find((r) => r.includes('equipment.edit') && r[vals[0].indexOf('user_id')] === 'x');
  assert.equal(row[vals[0].indexOf('reason')], '=1+1 sửa theo phiếu');
  assert.equal(row[vals[0].indexOf('entity_id')], '00123');
  assert.equal(row[vals[0].indexOf('occurred_at')], '2026-06-01T09:00:00+07:00');
});

test('R12 lưu trữ theo năm: hai lượt gọi gần như cùng lúc thì chỉ một lượt chạy (không tạo hai tệp, không sao lưu hai lần)', () => {
  const { env } = archiveSetup();
  // Lượt B đọc thuộc tính lúc bắt đầu request, ngay sau đó lượt A giữ chỗ
  env.g.propsReset_(true);
  env.g.prop_('BUSINESS_SPREADSHEET_ID');
  const t = env.g.now_().getTime(); // giờ máy chủ giả lập
  env.props.setProperty('ARCHIVE_LEASE', String(t + 5 * MIN));
  const n = env.g.listBackups_().length;
  let run;
  try { run = env.g.arcAdvance_(20000); } finally { env.g.propsReset_(false); }
  assert.equal(run.phase, 'BACKUP');
  assert.equal(env.g.listBackups_().length, n);
  assert.equal(Number(env.props.getProperty('ARCHIVE_LEASE')), t + 5 * MIN, 'không gỡ chỗ của lượt A');
});

/* ---------------- Tốc độ khi dữ liệu nhiều ---------------- */

/** Số lượt gọi Google Sheets (đọc, ghi, tìm) trong fn — trên Google thật mỗi lượt khoảng 0,05–0,2 giây */
function sheetCalls(env, fn) {
  const sheet = env.ssApp.openById(env.props.getProperty('BUSINESS_SPREADSHEET_ID')).getSheets()[0];
  const protos = [Object.getPrototypeOf(sheet), Object.getPrototypeOf(sheet.getRange(1, 1))];
  const names = ['getLastRow', 'getValues', 'getValue', 'setValues', 'setValue', 'createTextFinder'];
  let n = 0, inner = 0;
  const saved = [];
  protos.forEach((P) => names.filter((m) => typeof P[m] === 'function').forEach((m) => {
    const f = P[m]; saved.push([P, m, f]);
    P[m] = function (...a) { if (!inner) n++; inner++; try { return f.apply(this, a); } finally { inner--; } };
  }));
  try { fn(); } finally { saved.forEach(([P, m, f]) => { P[m] = f; }); }
  return n;
}
/** Chép dòng đầu của bảng thành n dòng mới (ghi thẳng, như dữ liệu đã có từ trước) */
function clone(env, name, key, n, over) {
  const base = env.rows(name)[0];
  const rows = Array.from({ length: n }, (_, i) => { const r = { ...base, [key]: uuid(), ...over(i) }; delete r.__row; return r; });
  env.g.dbReset_();
  env.g.withWriteLock_(() => env.g.insertRows_(name, rows));
  env.g.dbReset_();
  return rows;
}
/** n kế hoạch, mỗi máy một kế hoạch, hạn `due` */
function plansWorld(n, due) {
  const w = world({ approval: false });
  const { env } = w;
  const eqs = clone(env, 'Equipment', 'equipment_id', n, (i) => ({ equipment_code: 'TB-' + (2000 + i) }));
  const plans = clone(env, 'MaintenancePlans', 'plan_id', n, (i) => ({ plan_code: 'KH-' + (2000 + i), equipment_id: eqs[i].equipment_id, active: true, archived_at: '', next_due_date: due }));
  return { ...w, eqs, plans };
}

test('R13 việc nền sinh phiếu bảo trì: số lượt gọi Sheets không tăng theo số kế hoạch và số phiếu cũ (giữ khóa ghi suốt lúc đó)', () => {
  const { env, plans } = plansWorld(80, '2027-06-01');
  // Hai năm phiếu đã đóng, xen kẽ giữa các kế hoạch
  clone(env, 'WorkOrders', 'work_order_id', 80 * 8, (i) => ({ work_order_code: 'BT-OLD-' + i, plan_id: plans[i % 80].plan_id, status: 'COMPLETED', archived_at: '' }));
  clone(env, 'WorkOrders', 'work_order_id', 40, (i) => ({ work_order_code: 'BT-MO-' + i, plan_id: plans[i].plan_id, status: 'ASSIGNED', archived_at: '' }));
  env.g.dbReset_();
  assert.equal(env.g.generateDueWorkOrders_(), 0);
  env.g.dbReset_();
  const n = sheetCalls(env, () => env.g.generateDueWorkOrders_());
  assert.ok(n <= 40, n + ' lượt gọi Sheets cho 80 kế hoạch chưa có gì để sinh');
});

test('R14 nhiều kế hoạch tới hạn cùng ngày: sinh theo mẻ, nhả khóa ghi giữa các mẻ; Google ngắt giữa chừng thì các mẻ trước vẫn còn, lượt sau làm nốt', () => {
  const { env, plans } = plansWorld(90, '2026-12-14');
  const mine = () => env.rows('WorkOrders').filter((x) => plans.some((p) => p.plan_id === x.plan_id));
  const before = env.rows('WorkOrders').length;
  const real = env.g.newWorkOrder_;
  let made = 0;
  env.g.newWorkOrder_ = (...a) => { if (++made > 60) throw new Error('Exceeded maximum execution time'); return real(...a); };
  try { env.g.generateDueWorkOrders_(); } catch (e) { /* lượt trigger bị Google ngắt */ }
  env.g.newWorkOrder_ = real;
  const first = mine().length;
  assert.ok(first >= 20 && first < 90, 'mẻ đầu đã ghi: ' + first);
  env.g.dbReset_();
  const n = sheetCalls(env, () => env.g.generateDueWorkOrders_());
  const rows = mine();
  assert.equal(rows.length, 90);
  assert.equal(new Set(rows.map((x) => x.plan_id)).size, 90, 'mỗi kế hoạch đúng một phiếu');
  assert.equal(new Set(env.rows('WorkOrders').map((x) => x.work_order_code)).size, env.rows('WorkOrders').length, 'mã phiếu không trùng');
  assert.ok(env.rows('WorkOrders').length >= before + 90);
  const ids = new Set(rows.map((x) => x.work_order_id));
  assert.equal(env.rows('AuditLogs').filter((a) => a.action === 'maintenance.wo.create' && ids.has(a.entity_id)).length, 90, 'nhật ký đủ từng phiếu');
  assert.ok(rows.every((x) => x.sync_revision > 0));
  assert.equal(env.g.generateDueWorkOrders_(), 0);
  assert.ok(n <= (90 - first) * 5 + 80, n + ' lượt gọi Sheets cho ' + (90 - first) + ' phiếu');
});

test('R15 đọc các dòng của một hồ sơ (kết quả từng bước, dòng Excel, nhật ký…): đọc theo khối, kết quả giống hệt đọc từng dòng', () => {
  const { env } = world({ approval: false });
  const { g } = env;
  const b = uuid(), other = uuid();
  const mk = (id, i) => ({ import_row_id: uuid(), import_batch_id: id, row_number: i, validation_status: 'PENDING', normalized_payload_json: JSON.stringify({ s: 'x', raw: { a: 'ô ' + i } }) });
  g.withWriteLock_(() => g.insertRows_('ImportRows', [
    ...Array.from({ length: 150 }, (_, i) => mk(b, i + 1)), ...Array.from({ length: 70 }, (_, i) => mk(other, i + 1)),
    ...Array.from({ length: 30 }, (_, i) => mk(i % 3 ? other : b, 200 + i))]));
  g.dbReset_();
  const one = g.findRowNums_('ImportRows', 'import_batch_id', b).map((r) => g.readRowAt_('ImportRows', r));
  g.dbReset_();
  let all;
  const n = sheetCalls(env, () => { all = g.findAll_('ImportRows', 'import_batch_id', b); });
  assert.equal(all.length, 160);
  assert.equal(JSON.stringify(all), JSON.stringify(one));
  assert.ok(n <= 8, n + ' lượt gọi Sheets để đọc 160 dòng');
  assert.equal(g.findAll_('ImportRows', 'import_batch_id', uuid()).length, 0);
});

test('R16 sửa lịch cả nhóm 60 máy: không hỏi Sheets cho từng máy (trước: 100 máy quá giờ chờ của app, khóa ghi hơn một phút); kết quả từng máy vẫn đúng', () => {
  const { env, o, x, plans } = plansWorld(60, '2027-03-05');
  const gid = uuid();
  const plansOf = () => env.rows('MaintenancePlans').filter((p) => p.plan_group_id === gid);
  const items = plans.map((p, i) => ({ plan_id: uuid(), equipment_id: p.equipment_id, anchor_date: i < 3 ? '2026-12-12' : '2027-03-01' }));
  const cr = o.write('maintenance.plan.group', { plan_group_id: gid, title_vi: 'Bảo dưỡng nhóm', interval_type: 'MONTH', interval_value: 1, plans: items }, x);
  assert.equal(cr.ok, true, json(cr));
  assert.equal(cr.data.generated_work_orders.length, 3, '3 máy tới hạn có phiếu ngay');
  // Phiếu cũ đã đóng của các máy trong nhóm
  clone(env, 'WorkOrders', 'work_order_id', 300, (i) => ({ work_order_code: 'BT-G-' + i, plan_id: items[i % 60].plan_id, status: 'COMPLETED', archived_at: '' }));
  const before = plansOf();
  let r;
  const n = sheetCalls(env, () => {
    r = o.write('maintenance.plan.group_edit', { plan_group_id: gid, plan_ids: before.map((p) => p.plan_id), versions: Object.fromEntries(before.map((p) => [p.plan_id, p.record_version])),
      changes: { interval_value: 2, title_vi: 'Bảo dưỡng nhóm 2 tháng' }, reason: 'đổi chu kỳ' }, x);
  });
  assert.equal(r.ok, true, json(r));
  const after = plansOf();
  assert.equal(after.length, 60);
  after.forEach((p) => {
    const b = before.find((q) => q.plan_id === p.plan_id);
    assert.equal(p.interval_value, 2);
    assert.equal(p.title_vi, 'Bảo dưỡng nhóm 2 tháng');
    assert.equal(p.record_version, b.record_version + 1);
    assert.equal(p.equipment_id, b.equipment_id);
    assert.equal(p.next_due_date, b.anchor_date === '2026-12-12' ? '2026-12-12' : '2027-03-01', 'hạn theo phiếu đang mở / ngày mốc');
    assert.equal(env.rows('QrRegistry').find((q) => q.entity_id === p.plan_id).label_vi, 'Bảo dưỡng nhóm 2 tháng');
    assert.equal(p.sync_revision, after[0].sync_revision);
  });
  assert.ok(n <= 120, n + ' lượt gọi Sheets để sửa 60 máy');
});

test('R17 owner quên PIN: nhật ký trình soạn ghi đúng số giờ hạn PIN tạm theo Cấu hình', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const r = c.write('settings.edit', { changes: { temp_pin_hours: 24 }, reason: 'x' }, { reauth_token: reauth(c) });
  assert.equal(r.ok, true, json(r));
  env.props.setProperty('OWNER_RESET_TEMP_PIN', '739152');
  env.g.adminResetOwnerPin();
  const u = env.rows('Users').find((x) => x.employee_code === OWNER_CODE);
  assert.equal(Math.round((Date.parse(u.temp_pin_expires_at) - env.g.now_().getTime()) / 3600000), 24);
  assert.match(env.logs.join('\n'), /hạn 24 giờ/);
});
