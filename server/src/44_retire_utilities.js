/* 44_retire_utilities: Tách điện nước – Phiên 4 (d4.48, schema 1.5.8) — xóa dữ liệu điện nước còn lại trong M&E.
 *
 * Điện nước chuyển hẳn sang app Checksheet (người dùng chốt 03/12/2026); dữ liệu điện nước trong M&E là dữ liệu thử → xóa, không chuyển.
 * migrateSchema gọi utRetire_() sau khi kiểm sheet/cột, trước khi ghi schema mới. Chạy lại nhiều lần cùng kết quả (không còn gì thì không làm gì); nhiều ảnh
 * quá thời gian một lần chạy thì dừng giữa chừng, CHƯA ghi schema mới, nhật ký ghi "chạy lại migrateSchema". Xóa:
 *  - 5 sheet Meters, MeterSegments, MeterReadings, MeterEvents, UtilityTariffs (file Nghiệp vụ);
 *  - Documents của đồng hồ / chỉ số / sự kiện / biểu giá (ảnh chỉ số PHOTO_METER…): tệp Drive (cả ảnh nhỏ) vào thùng rác rồi xóa dòng;
 *  - mẫu báo cáo nguồn Điện nước (RPT_UTILITIES và mẫu tự lập cùng nguồn), báo cáo đã lưu của chúng (bản chụp, PDF trên Drive, tem QR);
 *  - lô Excel mẫu meters / utility_tariffs (ImportBatches, ImportRows, tệp Excel đã tải lên);
 *  - tem QR đồng hồ (QrRegistry METER…);
 *  - Settings 3 khóa đã bỏ ở d4.47; dòng nguồn chỉ số điện nước trong iso_form_map; mã biểu mẫu PDF của RPT_UTILITIES;
 *    SystemState code_seq.METER, table_rev.<5 sheet>;
 *  - RolePermissions module utilities (tăng perm_version → app tự tải lại toàn bộ dữ liệu ở lần đồng bộ sau, bản ghi cũ trên máy mất);
 *  - UserScopes vai trò Đọc điện nước / phạm vi module utilities: ngừng dòng; tài khoản cấp 2 không còn vai trò nào → cấp 1 Tra cứu
 *    (đúng quyền đang có từ d4.47), tăng auth_version (đăng nhập lại), nhật ký user.setRole.
 * Không đụng: Lộ điện (tủ, lộ, phụ tải, bản vẽ), nhật ký cũ (AuditLogs, Operations), bản sao lưu cũ. */

var UT_SHEETS_ = ['MeterReadings', 'MeterEvents', 'MeterSegments', 'Meters', 'UtilityTariffs'];
var UT_ENTITY_TYPES_ = ['METER', 'METER_SEGMENT', 'METER_READING', 'METER_EVENT', 'TARIFF'];
var UT_SETTINGS_ = ['meter_boundary_window_hours', 'reading_self_edit_hours', 'meter_loss_tolerance'];
var UT_IMPORT_TEMPLATES_ = ['meters', 'utility_tariffs'];
var UT_MODULE_ = 'utilities';
var UT_DATASET_ = 'UTILITIES';
var UT_REPORT_CODE_ = 'RPT_UTILITIES';
/** Thời gian tối đa cho việc đưa tệp Drive vào thùng rác trong một lần chạy migrateSchema (trình soạn cho chạy tối đa 6 phút) */
var UT_FILES_BUDGET_MS_ = 240000;

function utHas_(list, v) { return list.indexOf(String(v === null || v === undefined ? '' : v)) >= 0; }

function utStateKey_(k) {
  if (k === 'code_seq.METER') return true;
  return k.indexOf('table_rev.') === 0 && utHas_(UT_SHEETS_, k.slice('table_rev.'.length));
}

/** Bảng đã có trong file (THẬT nâng từ Đợt 1–2 chưa có bảng báo cáo) */
function utTableExists_(name) {
  return !!book_(sheetSchema_(name).book).getSheetByName(name);
}

/** Đọc bảng; bảng chưa có → [] */
function utRows_(name) {
  return utTableExists_(name) ? readRows_(name) : [];
}

/** Sheet điện nước còn trong file Nghiệp vụ */
function utSheetsLeft_() {
  var b = book_('B');
  return UT_SHEETS_.filter(function (n) { return !!b.getSheetByName(n); });
}

/** iso_form_map đang lưu (đối tượng) có dòng nguồn đã bỏ; pdf_form_codes có mã của RPT_UTILITIES */
function utSettingFixes_() {
  var out = {};
  var iso = setting_('iso_form_map');
  if (iso && typeof iso === 'object' && !Array.isArray(iso) && Object.keys(iso).some(function (k) { return isoRetiredSrc_(iso[k]); })) {
    var m = {};
    Object.keys(iso).forEach(function (k) { if (!isoRetiredSrc_(iso[k])) m[k] = iso[k]; });
    out.iso_form_map = m;
  }
  var fc = setting_('pdf_form_codes');
  if (fc && typeof fc === 'object' && !Array.isArray(fc) && Object.prototype.hasOwnProperty.call(fc, UT_REPORT_CODE_)) {
    var f = {};
    Object.keys(fc).forEach(function (k) { if (k !== UT_REPORT_CODE_) f[k] = fc[k]; });
    out.pdf_form_codes = f;
  }
  return out;
}

/**
 * Những gì còn phải xóa (chỉ đọc). docs: Documents cần xóa (tệp + dòng); runs/defs/batches: dòng; importRows: số hàng ImportRows;
 * qr, perms, settings, state, scopes: dòng/khóa; users: tài khoản cấp 2 sẽ thành cấp 1 (không còn vai trò nào).
 */
function utPlan_() {
  var defs = utRows_('ReportDefinitions').filter(function (d) { return d.dataset === UT_DATASET_ || d.code === UT_REPORT_CODE_; });
  var defIds = {};
  defs.forEach(function (d) { defIds[d.report_definition_id] = true; });
  var runs = utRows_('ReportRuns').filter(function (r) { return r.dataset === UT_DATASET_ || defIds[r.report_definition_id]; });
  var runIds = {}, docIds = {};
  runs.forEach(function (r) {
    runIds[r.report_run_id] = true;
    if (r.file_document_id) docIds[r.file_document_id] = true;
    if (r.pdf_document_id) docIds[r.pdf_document_id] = true;
  });
  var batches = utRows_('ImportBatches').filter(function (b) { return utHas_(UT_IMPORT_TEMPLATES_, b.module); });
  var batchIds = {};
  batches.forEach(function (b) {
    batchIds[b.import_batch_id] = true;
    if (b.file_document_id) docIds[b.file_document_id] = true;
  });
  var docs = utRows_('Documents').filter(function (d) {
    return utHas_(UT_ENTITY_TYPES_, d.entity_type) || d.kind === 'PHOTO_METER' || docIds[d.document_id] ||
      (d.entity_type === 'REPORT_RUN' && runIds[d.entity_id]) || (d.entity_type === 'IMPORT_BATCH' && batchIds[d.entity_id]);
  });
  var qr = utRows_('QrRegistry').filter(function (q) { return utHas_(UT_ENTITY_TYPES_, q.entity_type) || (q.entity_type === 'REPORT_RUN' && runIds[q.entity_id]); });
  var perms = utRows_('RolePermissions').filter(function (r) { return r.module === UT_MODULE_; });
  var settings = utRows_('Settings').filter(function (s) { return utHas_(UT_SETTINGS_, s.setting_key); });
  var st = readState_();
  var state = Object.keys(st.map).filter(utStateKey_);
  var allScopes = utRows_('UserScopes');
  var scopes = allScopes.filter(function (s) { return s.active && (RETIRED_SUBROLES_[s.subrole] || s.module === UT_MODULE_); });
  var gone = {};
  scopes.forEach(function (s) { gone[s.scope_id] = true; });
  var keepSub = {};
  allScopes.forEach(function (s) {
    if (s.active && !gone[s.scope_id] && SUBROLES[s.subrole] && !s.location_id && !s.module) keepSub[s.user_id] = true;
  });
  var touched = {};
  scopes.forEach(function (s) { if (RETIRED_SUBROLES_[s.subrole]) touched[s.user_id] = true; });
  var users = utRows_('Users').filter(function (u) { return touched[u.user_id] && Number(u.role_level) === 2 && !keepSub[u.user_id]; });
  return {
    sheets: utSheetsLeft_(), docs: docs, defs: defs, runs: runs, batches: batches, batchIds: batchIds, importRows: utImportRowNums_(batchIds).length,
    qr: qr, perms: perms, settings: settings, settingFixes: utSettingFixes_(), state: state, scopes: scopes, users: users
  };
}

/** Số hàng ImportRows thuộc các lô (đọc riêng cột import_batch_id — bảng này có thể rất lớn) */
function utImportRowNums_(batchIds) {
  if (!Object.keys(batchIds).length || !utTableExists_('ImportRows')) return [];
  var sheet = sh_('ImportRows');
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var col = hdr_('ImportRows').idx.import_batch_id;
  if (col === undefined) return [];
  var vals = sheet.getRange(2, col + 1, last - 1, 1).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) if (batchIds[String(vals[i][0])]) out.push(i + 2);
  return out;
}

/** Tóm tắt kế hoạch xóa: [{k, n}] chỉ những mục còn; tổng ở .total */
function utSummary_(plan) {
  var items = [
    ['sheets', plan.sheets.length], ['documents', plan.docs.length], ['report_definitions', plan.defs.length], ['report_runs', plan.runs.length],
    ['import_batches', plan.batches.length], ['import_rows', plan.importRows], ['qr', plan.qr.length], ['role_permissions', plan.perms.length],
    ['settings', plan.settings.length + Object.keys(plan.settingFixes).length], ['system_state', plan.state.length],
    ['user_scopes', plan.scopes.length], ['users_to_lookup', plan.users.length]
  ].filter(function (x) { return x[1] > 0; }).map(function (x) { return { k: x[0], n: x[1] }; });
  items.total = items.reduce(function (s, x) { return s + x.n; }, 0);
  return items;
}

function utSummaryText_(items) {
  return items.map(function (x) { return x.k + ' ' + x.n; }).join(', ');
}

/** Dữ liệu điện nước còn sót (Trạng thái hệ thống): {total, text} */
function utLeftovers_() {
  // Đã lên schema 1.5.8 thì migrateSchema đã xóa hết một lượt (chưa xong thì schema chưa đổi): không đọc lại các bảng lớn
  var sv = String(stateGet_(readState_(), 'schema_version', ''));
  if (sv && cmpVersion_(sv, '1.5.8') >= 0 && !utSheetsLeft_().length) return { total: 0, text: '' };
  var s = utSummary_(utPlan_());
  return { total: s.total, text: utSummaryText_(s) };
}

/** Xóa các hàng (số hàng sheet) theo khối liền nhau từ dưới lên; xóa hết dòng dữ liệu thì chỉ xóa nội dung (Sheets không cho xóa mọi hàng) */
function utDeleteRowNums_(name, rowNums, dataCount) {
  if (!rowNums.length) return 0;
  var sheet = sh_(name);
  if (rowNums.length >= dataCount) {
    var last = sheet.getLastRow();
    if (last >= 2) sheet.getRange(2, 1, last - 1, Math.max(sheet.getLastColumn(), 1)).clearContent();
    return rowNums.length;
  }
  var nums = rowNums.slice().sort(function (a, b) { return b - a; });
  var k = 0;
  while (k < nums.length) {
    var end = nums[k], start = end;
    while (k + 1 < nums.length && nums[k + 1] === start - 1) { k++; start--; }
    sheet.deleteRows(start, end - start + 1);
    k++;
  }
  return rowNums.length;
}

/** Xóa các dòng thỏa pred của một bảng (đọc lại dưới khóa); trả số dòng đã xóa */
function utDeleteWhere_(name, pred) {
  DB_.sheets[name] = null; DB_.headers[name] = null;
  if (!utTableExists_(name)) return 0;
  var rows = readRows_(name);
  var hit = rows.filter(pred).map(function (r) { return r.__row; });
  utDeleteRowNums_(name, hit, rows.length);
  DB_.sheets[name] = null; DB_.headers[name] = null;
  return hit.length;
}

/** Đưa tệp Drive của các Documents vào thùng rác (tệp đã mất thì bỏ qua). Trả document_id đã xử lý (dừng khi hết giờ). */
function utTrashDocFiles_(docs, deadline) {
  var done = [];
  for (var i = 0; i < docs.length; i++) {
    if (Date.now() > deadline) break;
    var d = docs[i];
    if (d.owned_by_app) {
      [d.drive_file_id, d.thumb_drive_file_id].forEach(function (id) {
        if (!id) return;
        var f = null;
        try { f = DriveApp.getFileById(String(id)); } catch (e) { f = null; }
        trashQuietly_(f);
      });
    }
    done.push(d.document_id);
  }
  return done;
}

/**
 * Xóa dữ liệu điện nước còn lại (gọi trong migrateSchema). Trả {done, summary: [{k, n}], left}; done = false khi hết giờ lúc đưa tệp
 * vào thùng rác (dòng Documents của tệp đã xử lý đã xóa; chạy lại tiếp phần còn lại).
 */
function utRetire_(budgetMs) {
  if (!prop_('BUSINESS_SPREADSHEET_ID')) return { done: true, summary: [], left: 0 };
  if (releasedDot_() >= 4 && resetOpenRun_()) throw new Error('Đang có đợt Xóa sạch chưa xong — owner hoàn tất trong app (Tài khoản → Quản trị → Dữ liệu hệ thống) rồi chạy lại migrateSchema.');
  dbReset_();
  var plan = utPlan_();
  var summary = utSummary_(plan);
  if (!summary.total) return { done: true, summary: summary, left: 0 };
  var deadline = Date.now() + (budgetMs || UT_FILES_BUDGET_MS_);
  // 1. Tệp Drive của tài liệu (ngoài khóa ghi: mỗi tệp một lần gọi Drive)
  var handled = utTrashDocFiles_(plan.docs, deadline);
  var handledSet = {};
  handled.forEach(function (id) { handledSet[id] = true; });
  var allFiles = handled.length === plan.docs.length;
  withWriteLock_(function () {
    dbReset_();
    var bump = {};
    if (handled.length && utDeleteWhere_('Documents', function (d) { return handledSet[d.document_id]; })) bump.Documents = true;
    if (!allFiles) {
      Object.keys(bump).forEach(resetBumpTable_);
      return;
    }
    var runIds = {}, defIds = {}, scopeIds = {}, userIds = {};
    plan.runs.forEach(function (r) { runIds[r.report_run_id] = true; });
    plan.defs.forEach(function (d) { defIds[d.report_definition_id] = true; });
    plan.scopes.forEach(function (s) { scopeIds[s.scope_id] = true; });
    plan.users.forEach(function (u) { userIds[u.user_id] = true; });
    // 2. Báo cáo đã lưu, mẫu báo cáo, tem QR
    if (utDeleteWhere_('ReportRuns', function (r) { return runIds[r.report_run_id]; })) bump.ReportRuns = true;
    if (utDeleteWhere_('ReportDefinitions', function (d) { return defIds[d.report_definition_id]; })) bump.ReportDefinitions = true;
    if (utDeleteWhere_('QrRegistry', function (q) { return utHas_(UT_ENTITY_TYPES_, q.entity_type) || (q.entity_type === 'REPORT_RUN' && runIds[q.entity_id]); })) bump.QrRegistry = true;
    // 3. Lô Excel điện nước
    var irs = utImportRowNums_(plan.batchIds);
    if (irs.length) {
      utDeleteRowNums_('ImportRows', irs, sh_('ImportRows').getLastRow() - 1);
      DB_.sheets.ImportRows = null; DB_.headers.ImportRows = null;
    }
    utDeleteWhere_('ImportBatches', function (b) { return !!plan.batchIds[b.import_batch_id]; });
    // 4. Cấu hình
    var setDel = utDeleteWhere_('Settings', function (s) { return utHas_(UT_SETTINGS_, s.setting_key); });
    Object.keys(plan.settingFixes).forEach(function (k) { writeSetting_(k, plan.settingFixes[k], SYSTEM_USER); });
    if (setDel) { cache_().remove('cfg:settings'); DB_.settings = null; }
    // 5. Phân quyền module điện nước → perm_version mới (app tải lại toàn bộ dữ liệu)
    var permDel = utDeleteWhere_('RolePermissions', function (r) { return r.module === UT_MODULE_; });
    // 6. Vai trò Đọc điện nước / phạm vi module điện nước
    var nowIso = isoVN_(now_());
    DB_.sheets.UserScopes = null; DB_.headers.UserScopes = null;
    readRows_('UserScopes').forEach(function (s) {
      if (scopeIds[s.scope_id]) writeCells_('UserScopes', s.__row, { active: false, updated_at: nowIso, updated_by: SYSTEM_USER });
    });
    readRows_('Users').forEach(function (u) {
      if (!userIds[u.user_id] || Number(u.role_level) !== 2) return;
      var oldAv = u.auth_version || 0;
      bumpAuthVersion_(u, { role_level: 1, record_version: (u.record_version || 1) + 1, updated_by: SYSTEM_USER });
      afterUserWrite_(u.user_id, oldAv, u.auth_version);
      writeAudit_({ user_id: SYSTEM_USER, action: 'user.setRole', entity_type: 'USER', entity_id: u.user_id,
        before_json: { role_level: 2, subroles: ['DOC_DIEN_NUOC'] }, after_json: { role_level: 1, subroles: [] },
        reason: 'Tách điện nước: vai trò Đọc điện nước đã gỡ', auth_basis: 'MIGRATION' });
    });
    if (plan.scopes.length) cache_().remove('users:dir');
    // 7. SystemState: bộ đếm mã đồng hồ, phiên bản bảng đã bỏ
    var st = readState_();
    var stRows = plan.state.map(function (k) { return st.rows[k] && st.rows[k].row; }).filter(Boolean);
    if (stRows.length) utDeleteRowNums_('SystemState', stRows, Object.keys(st.rows).length);
    st = readState_();
    var su = {};
    if (permDel) su.perm_version = ['INT', Number(stateGet_(st, 'perm_version', 1)) + 1];
    if (Object.keys(su).length) stateWrite_(st, su, SYSTEM_USER);
    // 8. 5 sheet điện nước
    var b = book_('B');
    plan.sheets.forEach(function (n) { var s = b.getSheetByName(n); if (s) b.deleteSheet(s); });
    Object.keys(bump).forEach(resetBumpTable_);
    writeAudit_({ user_id: SYSTEM_USER, action: 'system.utilities_retired', entity_type: 'SYSTEM', entity_id: 'utilities',
      before_json: null, after_json: summary.reduce(function (o, x) { o[x.k] = x.n; return o; }, {}),
      reason: 'Tách điện nước – Phiên 4: điện nước chuyển sang app Checksheet', auth_basis: 'MIGRATION' });
  });
  dbReset_();
  cache_().removeAll(['sys:state', 'cfg:settings', 'users:dir']);
  DB_.rolePerms = null;
  return { done: allFiles, summary: summary, left: plan.docs.length - handled.length };
}
