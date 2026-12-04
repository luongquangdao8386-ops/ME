// Tách điện nước – Phiên 4 (d4.48, schema 1.5.8): migrateSchema xóa hẳn dữ liệu điện nước thử còn lại trên máy chủ đã chạy Đợt 3
// (5 sheet, ảnh đồng hồ trên Drive, báo cáo Điện nước đã lưu, mẫu RPT_UTILITIES, tem QR đồng hồ, lô Excel đồng hồ/đơn giá,
// khóa Settings, phân quyền module utilities, vai trò Đọc điện nước, khóa SystemState). Điện nước nay ở app Checksheet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid } from '../helpers.mjs';

const UT_SHEETS = ['Meters', 'MeterSegments', 'MeterReadings', 'MeterEvents', 'UtilityTariffs'];

/** Máy chủ "cũ" (schema 1.5.7) còn đủ dữ liệu điện nước thử, cạnh dữ liệu phải giữ */
function oldServer() {
  const env = freshServer();
  const c = ownerClient(env);
  const dn = userClient(env, 'U-DN', 2, '581294', 'DOC_DIEN_NUOC');
  userClient(env, 'U-KT', 2, '692051', 'KY_THUAT');
  const g = env.g;
  g.dbReset_();
  const biz = env.ssApp.openById(env.props.getProperty('BUSINESS_SPREADSHEET_ID'));
  // 5 sheet điện nước (cột như bản cũ, mỗi sheet một dòng)
  for (const n of UT_SHEETS) {
    const s = biz.insertSheet(n);
    s.getRange(1, 1, 1, 3).setValues([['id', 'code', 'note']]);
    s.getRange(2, 1, 1, 3).setValues([[uuid(), 'DH-0001', 'thử']]);
  }
  const reg = (id) => { env.drive._registerExternal(id, id + '.jpg', 'image/jpeg'); return id; };
  const ids = {
    reading: uuid(), defUt: uuid(), runUt: uuid(), runEq: uuid(), batchUt: uuid(), batchEq: uuid(), userKT: g.findOne_('Users', 'employee_code', 'U-KT').user_id,
    userDN: g.findOne_('Users', 'employee_code', 'U-DN').user_id, docSnap: uuid(), docRunFile: uuid(), docBatch: uuid(), docPhoto: uuid(), docLink: uuid(),
    docEq: uuid(), docRunEq: uuid(), docBatchEq: uuid()
  };
  const eqDef = env.rows('ReportDefinitions').find((d) => d.code === 'RPT_EQUIPMENT');
  const doc = (document_id, entity_type, entity_id, kind, file, owned = true, thumb = '') => ({
    document_id, entity_type, entity_id, kind, drive_file_id: file ? reg(file) : '', thumb_drive_file_id: thumb ? reg(thumb) : '',
    external_url: file ? '' : 'https://example.com/x', title_vi: kind, active: true, owned_by_app: owned, record_version: 1
  });
  g.withWriteLock_(() => {
    g.insertRows_('Documents', [
      doc(ids.docPhoto, 'METER_READING', ids.reading, 'PHOTO_METER', 'f_photo', true, 'f_photo_t'),
      doc(ids.docLink, 'METER', uuid(), 'OTHER', '', false),
      doc(ids.docSnap, 'REPORT_RUN', ids.runUt, 'REPORT_SNAPSHOT', 'f_snap'),
      doc(ids.docRunFile, 'REPORT_RUN', ids.runUt, 'REPORT_FILE', 'f_runfile'),
      doc(ids.docBatch, 'IMPORT_BATCH', ids.batchUt, 'IMPORT_FILE', 'f_batch'),
      doc(ids.docEq, 'EQUIPMENT', uuid(), 'PHOTO_EQUIPMENT', 'f_eq'),
      doc(ids.docRunEq, 'REPORT_RUN', ids.runEq, 'REPORT_FILE', 'f_runeq'),
      doc(ids.docBatchEq, 'IMPORT_BATCH', ids.batchEq, 'IMPORT_FILE', 'f_batcheq')
    ]);
    g.insertRows_('ReportDefinitions', [{ report_definition_id: ids.defUt, code: 'RPT_UTILITIES', title_vi: 'Điện nước', dataset: 'UTILITIES', active: true, builtin: true, record_version: 1 }]);
    g.insertRows_('ReportRuns', [
      { report_run_id: ids.runUt, report_definition_id: ids.defUt, dataset: 'UTILITIES', status: 'DONE', file_document_id: ids.docRunFile, record_version: 1 },
      { report_run_id: ids.runEq, report_definition_id: eqDef.report_definition_id, dataset: 'EQUIPMENT', status: 'DONE', file_document_id: ids.docRunEq, record_version: 1 }
    ]);
    g.insertRows_('QrRegistry', [
      { qr_key: 'QRMETER1', entity_type: 'METER', entity_id: uuid(), code: 'DH-0001', active: true },
      { qr_key: 'QREQ0001', entity_type: 'EQUIPMENT', entity_id: uuid(), code: 'TB-0001', active: true }
    ]);
    g.insertRows_('ImportBatches', [
      { import_batch_id: ids.batchUt, module: 'meters', status: 'COMMITTED', file_document_id: ids.docBatch, record_version: 1 },
      { import_batch_id: ids.batchEq, module: 'equipment', status: 'COMMITTED', file_document_id: ids.docBatchEq, record_version: 1 }
    ]);
    g.insertRows_('ImportRows', [
      { import_row_id: uuid(), import_batch_id: ids.batchEq, row_number: 2 },
      { import_row_id: uuid(), import_batch_id: ids.batchUt, row_number: 2 },
      { import_row_id: uuid(), import_batch_id: ids.batchUt, row_number: 3 }
    ]);
    g.insertRows_('Settings', ['meter_boundary_window_hours', 'reading_self_edit_hours', 'meter_loss_tolerance'].map((k) => (
      { setting_key: k, value: '24', value_type: 'INT', description_vi: k, description_zh: k })));
    g.writeSetting_('iso_form_map', { 'BM-01': 'METER_READING', 'BM-02': 'WORK_ORDER:PM' }, 'TEST');
    g.writeSetting_('pdf_form_codes', { RPT_UTILITIES: 'BM-DN', RPT_EQUIPMENT: 'BM-TB' }, 'TEST');
    g.insertRows_('RolePermissions', [1, 2, 3, 4].map((lv) => ({ permission_id: uuid(), role_level: lv, module: 'utilities', can_view: true })));
    // Tài khoản Kỹ thuật kiêm Đọc điện nước: giữ cấp 2
    g.insertRows_('UserScopes', [{ scope_id: uuid(), user_id: ids.userKT, location_id: '', module: '', subrole: 'DOC_DIEN_NUOC', active: true }]);
    const st = g.readState_();
    g.stateWrite_(st, { 'code_seq.METER': ['INT', 3], 'table_rev.Meters': ['INT', 5], 'table_rev.MeterReadings': ['INT', 9], schema_version: ['STRING', '1.5.7'] }, 'TEST');
  });
  g.cache_().removeAll(['sys:state', 'cfg:settings', 'users:dir']);
  g.clearSysCaches_();
  g.dbReset_();
  return { env, g, c, dn, biz, ids };
}

const trashed = (env, id) => !!env.drive._files.get(id).trashed;
const healthRow = (g) => g.healthRows_().find((x) => x.key === 'retired_utilities');

test('mã mới trên schema 1.5.7 (chưa migrateSchema) vẫn chạy Đợt 7; Trạng thái hệ thống báo dữ liệu điện nước cũ còn lại', () => {
  const { g } = oldServer();
  assert.equal(g.SCHEMA_VERSION, '1.5.8');
  assert.equal(g.releasedDot_(), 7, 'SCHEMA_DOTS_ 1.5.7 → 7: dán Code.gs trước, migrateSchema sau không làm app tụt đợt');
  const h = healthRow(g);
  assert.equal(h.status, 'WARN');
  assert.ok(h.value > 0);
  assert.match(h.note, /sheets 5/);
  assert.match(h.note, /migrateSchema/);
});

test('migrateSchema 1.5.8: xóa sạch dữ liệu điện nước, giữ dữ liệu khác; tài khoản chỉ có Đọc điện nước thành Tra cứu, phiên cũ hết hiệu lực', () => {
  const { env, g, dn, biz, ids } = oldServer();
  const perm0 = g.readState_().map.perm_version;
  assert.equal(dn.call('sync.changes', { cursor: 0 }).ok, true);
  g.migrateSchema();
  g.dbReset_();
  // Sheet
  for (const n of UT_SHEETS) assert.equal(biz.getSheetByName(n), null, n);
  // Tài liệu + tệp Drive
  const docIds = env.rows('Documents').map((d) => d.document_id);
  for (const k of ['docPhoto', 'docLink', 'docSnap', 'docRunFile', 'docBatch']) assert.ok(!docIds.includes(ids[k]), k + ' đã xóa');
  for (const k of ['docEq', 'docRunEq', 'docBatchEq']) assert.ok(docIds.includes(ids[k]), k + ' giữ');
  for (const f of ['f_photo', 'f_photo_t', 'f_snap', 'f_runfile', 'f_batch']) assert.ok(trashed(env, f), f + ' vào thùng rác');
  for (const f of ['f_eq', 'f_runeq', 'f_batcheq']) assert.ok(!trashed(env, f), f + ' không đụng');
  // Báo cáo, QR, lô Excel
  assert.ok(!env.rows('ReportDefinitions').some((d) => d.code === 'RPT_UTILITIES'));
  assert.equal(env.rows('ReportDefinitions').length, 8);
  assert.deepEqual(env.rows('ReportRuns').map((r) => r.report_run_id), [ids.runEq]);
  assert.deepEqual(env.rows('QrRegistry').map((q) => q.qr_key), ['QREQ0001']);
  assert.deepEqual(env.rows('ImportBatches').map((b) => b.import_batch_id), [ids.batchEq]);
  assert.deepEqual(env.rows('ImportRows').map((r) => r.import_batch_id), [ids.batchEq]);
  // Cấu hình
  const keys = env.rows('Settings').map((s) => s.setting_key);
  for (const k of ['meter_boundary_window_hours', 'reading_self_edit_hours', 'meter_loss_tolerance']) assert.ok(!keys.includes(k), k);
  assert.deepEqual(g.setting_('iso_form_map'), { 'BM-02': 'WORK_ORDER:PM' });
  assert.deepEqual(g.setting_('pdf_form_codes'), { RPT_EQUIPMENT: 'BM-TB' });
  assert.ok(!env.rows('RolePermissions').some((r) => r.module === 'utilities'));
  assert.equal(env.rows('RolePermissions').length, 56);
  // SystemState
  const st = g.readState_().map;
  for (const k of ['code_seq.METER', 'table_rev.Meters', 'table_rev.MeterReadings']) assert.equal(st[k], undefined, k);
  assert.equal(st.schema_version, '1.5.8');
  assert.equal(st.perm_version, perm0 + 1, 'app tải lại quyền và dữ liệu');
  assert.equal(g.releasedDot_(), 7);
  // Người dùng
  const users = env.rows('Users');
  assert.equal(users.find((u) => u.employee_code === 'U-DN').role_level, 1);
  assert.equal(users.find((u) => u.employee_code === 'U-KT').role_level, 2);
  const scopes = env.rows('UserScopes');
  assert.ok(!scopes.some((s) => s.active && s.subrole === 'DOC_DIEN_NUOC'));
  assert.ok(scopes.some((s) => s.active && s.user_id === ids.userKT && s.subrole === 'KY_THUAT'));
  assert.notEqual(dn.call('sync.changes', { cursor: 0 }).ok, true, 'phiên của tài khoản đổi vai trò hết hiệu lực');
  const login = dn.login('U-DN', '581294');
  assert.equal(login.ok, true, JSON.stringify(login));
  const audit = env.rows('AuditLogs');
  assert.ok(audit.some((a) => a.action === 'system.utilities_retired'));
  assert.ok(audit.some((a) => a.action === 'user.setRole' && a.entity_id === ids.userDN && a.auth_basis === 'MIGRATION'));
  assert.ok(env.logs.join('\n').includes('Đã xóa dữ liệu điện nước cũ'));
  // Trạng thái hệ thống
  const h = healthRow(g);
  assert.equal(h.status, 'OK');
  assert.equal(h.value, 0);
  // Chạy lại: không còn gì để xóa
  const nLogs = env.logs.length;
  g.migrateSchema();
  const last = env.logs.slice(nLogs).join('\n');
  assert.match(last, /migrateSchema xong/);
  assert.ok(!last.includes('Đã xóa dữ liệu điện nước cũ'));
  assert.equal(g.readState_().map.perm_version, perm0 + 1);
});

test('hết giờ lúc đưa ảnh vào thùng rác: migrateSchema dừng, chưa đổi schema_version; chạy lại thì xong', () => {
  const { env, g, biz, ids } = oldServer();
  const orig = env.drive.getFileById;
  env.drive.getFileById = (id) => { env.clock.advance(130000); return orig(id); };
  g.migrateSchema();
  env.drive.getFileById = orig;
  g.dbReset_();
  assert.match(env.logs.join('\n'), /CHƯA XONG/);
  assert.equal(g.readState_().map.schema_version, '1.5.7', 'chưa xong thì giữ schema cũ');
  assert.equal(g.releasedDot_(), 7);
  const docIds = env.rows('Documents').map((d) => d.document_id);
  assert.ok(!docIds.includes(ids.docPhoto), 'tài liệu đã xử lý tệp thì xóa dòng');
  assert.ok(docIds.includes(ids.docSnap), 'còn lại chờ lần sau');
  assert.ok(biz.getSheetByName('Meters'), 'sheet còn tới khi xử lý xong tệp');
  assert.equal(healthRow(g).status, 'WARN');
  g.migrateSchema();
  g.dbReset_();
  assert.equal(g.readState_().map.schema_version, '1.5.8');
  for (const n of UT_SHEETS) assert.equal(biz.getSheetByName(n), null, n);
  for (const f of ['f_photo', 'f_snap', 'f_runfile', 'f_batch']) assert.ok(trashed(env, f), f);
  assert.equal(healthRow(g).status, 'OK');
});

test('đang có đợt Xóa sạch chưa xong: migrateSchema báo lỗi, không xóa gì', () => {
  const { g, biz } = oldServer();
  g.resetOpenRun_ = () => ({ run_id: 'x' });
  assert.throws(() => g.migrateSchema(), /Xóa sạch chưa xong/);
  assert.ok(biz.getSheetByName('Meters'));
});

test('máy chủ mới (setup 1.5.8) không có gì để xóa; nhóm Xóa sạch "Lộ điện" thay nhóm điện nước', () => {
  const env = freshServer();
  const g = env.g;
  assert.equal(healthRow(g).status, 'OK');
  const r = g.utRetire_();
  assert.deepEqual([r.done, r.summary.length, r.left], [true, 0, 0]);
  const groups = g.RESET_GROUPS_.map((x) => x.key);
  assert.ok(groups.includes('circuits') && !groups.includes('utilities'));
  assert.equal(g.RESET_GROUPS_.find((x) => x.key === 'circuits').tables.join(','), 'CircuitLoads,Circuits,Panels');
});
