/* 13_sync: sync.bootstrap, sync.changes, sync.push, sync.getOperationStatus (phụ lục 1.5 mục 3.15) */

/** Đọc bảng lâu hơn hạn của trang thì vẫn gửi bản ghi thêm từng này nữa rồi mới ngắt (không thì trang rỗng lặp mãi, d4.56) */
var SYNC_PAGE_MIN_MS_ = 4000;

var SYNC_ENTITIES_ = [
  { type: 'LOCATION', sheet: 'Locations', action: 'catalog.view', module: 'catalog' },
  { type: 'VENDOR', sheet: 'Vendors', action: 'catalog.view', module: 'catalog' },
  { type: 'LOOKUP', sheet: 'LookupValues', action: 'catalog.view', module: 'catalog' },
  { type: 'EQUIPMENT', sheet: 'Equipment', action: 'equipment.view', module: 'equipment', qr: true },
  { type: 'EQUIPMENT_SPEC', sheet: 'EquipmentSpecs', action: 'equipment.view', module: 'equipment' },
  { type: 'MATERIAL', sheet: 'Materials', action: 'material.view', module: 'warehouse', qr: true },
  { type: 'EQUIPMENT_PART', sheet: 'EquipmentParts', action: 'equipment.view', module: 'equipment' },
  { type: 'EQUIPMENT_PART_EVENT', sheet: 'EquipmentPartEvents', action: 'equipment.view', module: 'equipment' },
  { type: 'CONTRACT', sheet: 'Contracts', action: 'contract.view', module: 'contracts', qr: true },
  { type: 'CONTRACT_EQUIPMENT', sheet: 'ContractEquipment', action: 'contract.view', module: 'contracts' },
  { type: 'CONTRACT_SERVICE', sheet: 'ContractServices', action: 'contract.view', module: 'contracts' },
  { type: 'INSPECTION_TYPE', sheet: 'InspectionTypes', action: 'inspection.view', module: 'inspections' },
  { type: 'INSPECTION_REQUIREMENT', sheet: 'InspectionRequirements', action: 'inspection.view', module: 'inspections', qr: true },
  { type: 'INSPECTION', sheet: 'Inspections', action: 'inspection.view', module: 'inspections', qr: true },
  { type: 'ALERT', sheet: 'Alerts', action: 'alert.view', module: '*alert' },
  { type: 'DOCUMENT', sheet: 'Documents', action: 'doc.view', module: null },
  // Đợt 2
  { type: 'MAINTENANCE_PLAN', sheet: 'MaintenancePlans', action: 'maintenance.view', module: 'maintenance', qr: true, dot: 2 },
  { type: 'CHECKLIST_ITEM', sheet: 'ChecklistTemplates', action: 'maintenance.view', module: 'maintenance', dot: 2 },
  { type: 'WORK_ORDER', sheet: 'WorkOrders', action: 'maintenance.view', module: 'maintenance', qr: true, dot: 2 },
  { type: 'WO_RESULT', sheet: 'WorkOrderResults', action: 'maintenance.view', module: 'maintenance', dot: 2 },
  { type: 'OPERATING_READING', sheet: 'OperatingReadings', action: 'maintenance.view', module: 'maintenance', dot: 2 },
  { type: 'REPAIR', sheet: 'Repairs', action: 'repair.view', module: 'repairs', qr: true, dot: 2 },
  { type: 'REPAIR_TASK', sheet: 'RepairTasks', action: 'repair.view', module: 'repairs', dot: 2 },
  // Đề nghị, lượng dùng: module theo work_type của dòng (4.4.5)
  { type: 'MATERIAL_REQUEST', sheet: 'MaterialRequests', action: null, module: '*work', dot: 2 },
  { type: 'MATERIAL_REQUEST_LINE', sheet: 'MaterialRequestLines', action: null, module: '*work', dot: 2 },
  { type: 'MATERIAL_USAGE', sheet: 'MaterialUsageLines', action: null, module: '*work', dot: 2 },
  // Đợt 3: Lộ điện, Báo cáo. Đồng hồ, giai đoạn, chỉ số, sự kiện, biểu giá đã gỡ ở d4.47 (Tách điện nước – Phiên 3): máy chủ không gửi
  // nữa, app tự xóa bản ghi cũ trên máy (js/sync.js RETIRED_TYPES)
  { type: 'PANEL', sheet: 'Panels', action: 'circuit.view', module: 'circuits', qr: true, dot: 3 },
  { type: 'CIRCUIT', sheet: 'Circuits', action: 'circuit.view', module: 'circuits', qr: true, dot: 3 },
  { type: 'CIRCUIT_LOAD', sheet: 'CircuitLoads', action: 'circuit.view', module: 'circuits', dot: 3 },
  { type: 'REPORT_DEFINITION', sheet: 'ReportDefinitions', action: 'report.view', module: 'reports', dot: 3 },
  { type: 'REPORT_RUN', sheet: 'ReportRuns', action: 'report.view', module: 'reports', qr: true, dot: 3 },
  // d4.18: kế hoạch năm (trạng thái, người lập/duyệt); bản chụp lịch tải riêng bằng annual_plan.view
  { type: 'ANNUAL_PLAN', sheet: 'AnnualPlans', action: 'maintenance.view', module: 'maintenance', dot: 5 }
];

/** Action xem theo module của phiếu (WORK_ORDER → maintenance.view, REPAIR → repair.view) */
var WORK_VIEW_ACTION_ = { maintenance: 'maintenance.view', repairs: 'repair.view' };

/** Dòng → bản ghi gửi client; null nếu không được xem */
function syncProject_(ctx, ent, row, qm, costCache) {
  if (ent.type === 'DOCUMENT') {
    var mod = docModule_(row.entity_type);
    if (!mod || !row.active) return null;
    if (!drawingVisible_(ctx, row) || row.kind === 'REPORT_FILE') return null;
    if (!(mod in costCache)) {
      costCache[mod] = { view: can_(ctx, 'doc.view', { module: mod }), cost: canViewCost_(ctx, mod) };
    }
    if (!costCache[mod].view) return null;
    if (row.access_scope === 'COST_VIEW' && !costCache[mod].cost) return null;
    return projectDoc_(ctx, row);
  }
  if (ent.module === '*work') {
    var wt = WORK_TYPES[row.work_type];
    if (!wt) return null;
    var ck = 'work:' + wt.module;
    if (!(ck in costCache)) costCache[ck] = can_(ctx, WORK_VIEW_ACTION_[wt.module], { module: wt.module });
    if (!costCache[ck]) return null;
    return projectRow_(ctx, row, ent.sheet);
  }
  if (ent.type === 'ALERT') {
    // Cảnh báo đã đóng → xóa ở máy; module theo loại hồ sơ
    if (row.alert_state === 'RESOLVED') return null;
    var am = alertModule_(row.entity_type);
    if (!(('alert:' + am) in costCache)) costCache['alert:' + am] = can_(ctx, 'alert.view', { module: am });
    if (!costCache['alert:' + am]) return null;
    return projectRow_(ctx, row, ent.sheet);
  }
  if (ent.type === 'REPORT_RUN' && !reportRunVisible_(ctx, row, costCache)) return null;
  if (ent.type === 'REPORT_DEFINITION' && !reportDefVisible_(ctx, row)) return null;
  var o = projectRow_(ctx, row, ent.sheet);
  if (ent.qr) o.qr_key = qm[o[sheetSchema_(ent.sheet).key]] || null;
  return o;
}

function visibleEntities_(ctx) {
  return SYNC_ENTITIES_.filter(function (ent) {
    if (ent.dot && ent.dot > releasedDot_()) return false;
    if (!ent.module) return true;
    if (ent.module === '*work') return can_(ctx, 'maintenance.view', { module: 'maintenance' }) || can_(ctx, 'repair.view', { module: 'repairs' });
    if (ent.module === '*alert') return can_(ctx, ent.action, { module: 'inspections' }) || can_(ctx, ent.action, { module: 'contracts' });
    return can_(ctx, ent.action, { module: ent.module });
  });
}

function syncBootstrap_(ctx) {
  var p = ctx.req.payload || {};
  var pageSize = Math.min(2000, setting_('sync_page_size') || 500);
  // Mã trang "bảng:vị trí:khóa dòng kế tiếp" (d4.42 thêm khóa): Lưu trữ theo năm xóa dòng cũ giữa hai trang làm lệch vị trí → tìm lại dòng
  // theo khóa; dòng đó đã bị chuyển đi thì đọc lại bảng từ đầu (app bỏ bản ghi trùng)
  var tok = String(p.page_token || '0:0').split(':');
  var ei = Number(tok[0]) || 0, off = Number(tok[1]) || 0, anchor = tok.slice(2).join(':');
  var st = readState_();
  var cursor = p.page_token && p.sync_cursor ? Number(p.sync_cursor) : Number(stateGet_(st, 'sync_revision', 0));
  var ents = visibleEntities_(ctx);
  // Bảng không đổi từ lần đọc trước (cùng table_rev) lấy từ đệm, không gọi Sheets
  var tc = tableCache_(ents.slice(ei).map(function (e) { return e.sheet; }).concat(['QrRegistry']), st);
  var qm = {};
  tc.rows('QrRegistry').forEach(function (q) { qm[q.entity_id] = q.qr_key; });
  var costCache = {};
  var records = {};
  var count = 0;
  var next = null;
  var t0 = Date.now();
  var budget = Math.max(2000, Math.min(15000, Number(p.budget_ms) || 15000));
  for (; ei < ents.length; ei++) {
    var ent = ents[ei];
    // Hết giờ trước khi đọc bảng kế tiếp: trang sau đọc tiếp từ bảng này
    if (count && Date.now() - t0 > budget) { next = ei + ':0'; break; }
    var rows = tc.rows(ent.sheet);
    var key = sheetSchema_(ent.sheet).key;
    if (off && anchor && !(rows[off] && rows[off][key] === anchor)) {
      off = 0;
      for (var a = 0; a < rows.length; a++) if (rows[a][key] === anchor) { off = a; break; }
    }
    anchor = '';
    var list = records[ent.type] = records[ent.type] || [];
    // Rà soát d4.42: bảng quá lớn để đệm (vd 50 000 kết quả checklist) bị đọc lại cả bảng mỗi trang → trang cho bảng đó tới 2 000 dòng
    var lim = tc.big(ent.sheet) ? Math.max(pageSize, 2000) : pageSize;
    var n0 = count, t1 = Date.now();
    for (var i = off; i < rows.length; i++) {
      if (count >= lim || (count > n0 && Date.now() - t0 > budget && Date.now() - t1 > SYNC_PAGE_MIN_MS_)) { next = ei + ':' + i + ':' + rows[i][key]; break; }
      if (rows[i].archived_at) continue;
      var o = syncProject_(ctx, ent, rows[i], qm, costCache);
      if (o) { list.push(o); count++; }
    }
    off = 0;
    if (next) break;
  }
  var out = { records: records, next_page_token: next, sync_cursor: String(cursor) };
  if (!p.page_token) {
    out.user = publicUser_(ctx.user);
    out.subroles = ctxSubroles_(ctx);
    out.settings = clientSettings_();
    out.settings_hash = settingsHash_(out.settings);
    out.permissions = permissionSummary_(ctx);
    out.server_version = SERVER_VERSION;
    out.released_dot = releasedDot_();
    out.env = envName_();
    out.server_today = todayVN_();
  }
  return out;
}

function clientSettings_() {
  var s = settings_();
  var out = {};
  SETTINGS_DEFAULTS.forEach(function (d) { if (d[3]) out[d[0]] = s[d[0]]; });
  return out;
}

/** Mã băm cấu hình gửi app (rà soát lượt 6, d4.44) */
function settingsHash_(cs) {
  return b64url_(sha256_(JSON.stringify(cs))).slice(0, 16);
}

function syncChanges_(ctx) {
  var p = ctx.req.payload || {};
  var cursor = Number(p.cursor);
  if (!(cursor >= 0)) throw validationError_([fieldError_('cursor', 'INVALID_VALUE')]);
  var limit = Math.min(500, Number(p.limit) || 500);
  var st = readState_();
  var head = Number(stateGet_(st, 'sync_revision', 0));
  var qm = null, costCache = {};
  var changes = [];
  var ents = visibleEntities_(ctx).filter(function (ent) { return Number(stateGet_(st, 'table_rev.' + ent.sheet, 0)) > cursor; });
  var tc = ents.length ? tableCache_(ents.map(function (e) { return e.sheet; }).concat(['QrRegistry']), st) : null;
  ents.forEach(function (ent) {
    if (ent.qr && !qm) { qm = {}; tc.rows('QrRegistry').forEach(function (q) { qm[q.entity_id] = q.qr_key; }); }
    var key = sheetSchema_(ent.sheet).key;
    var rows = tc.rows(ent.sheet);
    rows.forEach(function (r) {
      // Mốc dòng lớn hơn mốc chung: thao tác khác đang ghi dở (ghi dòng trước, nâng mốc sau) → lần sau lấy trọn
      var rr = Number(r.sync_revision || 0);
      if (!(rr > cursor) || rr > head) return;
      var o = r.archived_at ? null : syncProject_(ctx, ent, r, qm || {}, costCache);
      changes.push({
        entity_type: ent.type, entity_id: r[key], op: o ? 'UPSERT' : 'TOMBSTONE',
        record_version: r.record_version, sync_revision: r.sync_revision, data: o
      });
    });
  });
  changes.sort(function (a, b) { return a.sync_revision - b.sync_revision; });
  var hasMore = false;
  if (changes.length > limit) {
    var cut = changes[limit - 1].sync_revision;
    var k = limit;
    while (k < changes.length && changes[k].sync_revision === cut) k++;
    hasMore = k < changes.length;
    changes = changes.slice(0, k);
  }
  var nextCursor = hasMore ? changes[changes.length - 1].sync_revision : head;
  // Rà soát lượt 6 (d4.44): cấu hình (Trạng thái hệ thống → Cấu hình) trước chỉ xuống máy khi tải lại toàn bộ (đăng nhập lại, máy chủ lên bản mới)
  // → máy đang mở dùng giá trị cũ tới 30 ngày. App gửi mã băm cấu hình đang giữ; khác thì trả kèm cấu hình mới (app cũ không gửi → không trả).
  var cs = clientSettings_(), sh = settingsHash_(cs);
  var setOut = typeof p.settings_hash === 'string' && p.settings_hash !== sh ? cs : undefined;
  return {
    settings_hash: sh, settings: setOut,
    changes: changes, next_cursor: String(nextCursor), has_more: hasMore,
    perm_version: sysStateCached_().perm_version || 1, sync_cursor: String(nextCursor), server_today: todayVN_(), server_version: SERVER_VERSION,
    released_dot: releasedDot_(),
    // d4.36: ảnh nền đăng nhập / trang chủ đổi → app tải ảnh mới (không phải tải lại toàn bộ dữ liệu)
    bg_revs: bgRevs_()
  };
}

/** Một thao tác của hàng chờ offline (3.15) */
function syncPush_(ctx) {
  var op = (ctx.req.payload || {}).op;
  if (!op || typeof op !== 'object' || typeof op.action !== 'string') throw validationError_([fieldError_('op', 'REQUIRED')]);
  var def = own_(ACTION_REGISTRY, op.action);
  if (!def || def.net === 'internal') throw apiError_('FORBIDDEN');
  if (def.net === 'pin') throw apiError_('REAUTH_REQUIRED');
  if (def.net !== 'offline') throw validationError_([fieldError_('op.action', 'NEEDS_NETWORK')]);
  var inner = {
    api_contract_version: ctx.req.api_contract_version, action: op.action, payload: op.payload || {},
    token: ctx.req.token, operation_id: op.operation_id, dataset_epoch: ctx.req.dataset_epoch,
    device_id: ctx.req.device_id, expected_version: op.expected_version, app_version: ctx.req.app_version,
    client_time: op.local_created_at
  };
  var env;
  try {
    env = dispatchInner_(inner, true);
  } catch (e) {
    env = errorToResponse_(inner, e);
  }
  return { __envelope: env };
}

function syncOpStatus_(ctx) {
  var id = (ctx.req.payload || {}).operation_id;
  if (!isUuidV4_(id)) throw validationError_([fieldError_('operation_id', 'ID_INVALID')]);
  var ex = findOne_('Operations', 'operation_id', id);
  if (!ex || ex.user_id !== ctx.user.user_id) return { operation_id: id, state: 'NOT_FOUND' };
  // Còn PREPARED: result_json có thể đang giữ một khúc của ý định (08_ops), chưa phải kết quả
  var res = ex.state === 'COMMITTED' ? ex.result_json || null : null;
  return {
    operation_id: id, state: ex.state, result_code: ex.result_code, action: ex.action,
    committed_at: ex.committed_at, result: res, record_version: res ? res.record_version : null
  };
}
