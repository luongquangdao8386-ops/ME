/* 09_api: doPost, doGet, điều phối action (phụ lục 1.5 mục 3.15, 4.2) */

/** Bảng thao tác đã có mã. Action có trong registry mà chưa có ở đây → FEATURE_NOT_ENABLED. */
var HANDLERS_ = {
  'auth.login': function (req) { return authLogin_(req); },
  'auth.reauth': function (ctx) { return authReauth_(ctx); },
  'auth.logout': function (ctx) { return authLogout_(ctx); },
  'auth.logoutAll': function (ctx) { return authLogoutAll_(ctx); },
  'pin.change': function (ctx) { return pinChange_(ctx); },
  'account.view': function (ctx) { return accountView_(ctx); },
  'session.listOwn': function (ctx) { return sessionListOwn_(ctx); },
  'session.revokeOwn': function (ctx) { return sessionRevokeOwn_(ctx); },
  'user.pickList': function (ctx) { return userPickList_(ctx); },
  'user.view': function (ctx) { return userView_(ctx); },
  'user.create': function (ctx) { return userCreate_(ctx); },
  'user.setRole': function (ctx) { return userSetRole_(ctx); },
  'user.lock': function (ctx) { return userLock_(ctx); },
  'user.unlock': function (ctx) { return userUnlock_(ctx); },
  'user.resetPin': function (ctx) { return userResetPin_(ctx); },
  'user.revokeSessions': function (ctx) { return userRevokeSessions_(ctx); },
  'user.delete': function (ctx) { return userDelete_(ctx); },
  'system.getPublicState': function (req) { return publicState_(req); },
  'system.health': function () { return { app_id: APP_ID }; },
  'feed.equipment': function (req) { return feedEquipment_(req); },
  'feed.maintenance': function (req) { return feedMaintenance_(req); },
  'feed.isoEvidence': function (req) { return feedIsoEvidence_(req); },
  'iso.feed.preview': function (ctx) { return isoFeedPreview_(ctx); },
  'bg.get': function (ctx) { return bgGet_(ctx); },
  'bg.set': function (ctx) { return bgSet_(ctx); },
  'sync.bootstrap': function (ctx) { return syncBootstrap_(ctx); },
  'sync.changes': function (ctx) { return syncChanges_(ctx); },
  'sync.push': function (ctx) { return syncPush_(ctx); },
  'sync.getOperationStatus': function (ctx) { return syncOpStatus_(ctx); },
  'equipment.view': function (ctx) { return equipmentView_(ctx); },
  'equipment.create': function (ctx) { return equipmentCreate_(ctx); },
  'equipment.createMany': function (ctx) { return equipmentCreateMany_(ctx); },
  'equipment.edit': function (ctx) { return equipmentEdit_(ctx); },
  'equipment.archive': function (ctx) { return equipmentArchive_(ctx); },
  'equipment.unarchive': function (ctx) { return equipmentUnarchive_(ctx); },
  'equipment.spec.edit': function (ctx) { return equipmentSpecEdit_(ctx); },
  'material.view': function (ctx) { return materialView_(ctx); },
  'material.create': function (ctx) { return materialCreate_(ctx); },
  'material.edit': function (ctx) { return materialEdit_(ctx); },
  'material.archive': function (ctx) { return materialArchive_(ctx); },
  'part.link': function (ctx) { return partLink_(ctx); },
  'part.unlink': function (ctx) { return partUnlink_(ctx); },
  'part.approve': function (ctx) { return partApprove_(ctx); },
  'contract.view': function (ctx) { return contractView_(ctx); },
  'contract.create': function (ctx) { return contractCreate_(ctx); },
  'contract.edit': function (ctx) { return contractEdit_(ctx); },
  'contract.editTerms': function (ctx) { return contractEditTerms_(ctx); },
  'contract.archive': function (ctx) { return contractArchive_(ctx); },
  'contract.close': function (ctx) { return contractClose_(ctx); },
  'contract.renewal.create': function (ctx) { return contractRenewalCreate_(ctx); },
  'contract.renewal.submit': function (ctx) { return contractRenewalSubmit_(ctx); },
  'contract.renewal.approve': function (ctx) { return contractRenewalApprove_(ctx); },
  'contract.service.record': function (ctx) { return contractServiceRecord_(ctx); },
  'contract.service.accept': function (ctx) { return contractServiceAccept_(ctx); },
  'inspection.view': function (ctx) { return inspectionView_(ctx); },
  'inspection.submit': function (ctx) { return inspectionSubmit_(ctx); },
  'inspection.type.edit': function (ctx) { return inspectionTypeEdit_(ctx); },
  'inspection.requirement.edit': function (ctx) { return inspectionRequirementEdit_(ctx); },
  'inspection.approve': function (ctx) { return inspectionApprove_(ctx); },
  'inspection.revoke': function (ctx) { return inspectionRevoke_(ctx); },
  'alert.view': function (ctx) { return alertView_(ctx); },
  'alert.acknowledge': function (ctx) { return alertAcknowledge_(ctx); },
  'notify.log.view': function (ctx) { return notifyLogView_(ctx); },
  'notify.recipient.edit': function (ctx) { return notifyRecipientEdit_(ctx); },
  'notify.settings.edit': function (ctx) { return notifySettingsEdit_(ctx); },
  'notify.resend': function (ctx) { return notifyResend_(ctx); },
  'audit.own': function (ctx) { return auditOwn_(ctx); },
  'audit.view': function (ctx) { return auditView_(ctx); },
  'audit.auth': function (ctx) { return auditAuth_(ctx); },
  'backup.view': function (ctx) { return backupView_(ctx); },
  'backup.run': function (ctx) { return backupRun_(ctx); },
  'settings.edit': function (ctx) { return settingsEdit_(ctx); },
  'permission.view': function (ctx) { return permissionView_(ctx); },
  'permission.edit': function (ctx) { return permissionEdit_(ctx); },
  'system.status': function (ctx) { return systemStatus_(ctx); },
  'import.template': function (ctx) { return importTemplateAction_(ctx); },
  'import.preview': function (ctx) { return importPreview_(ctx); },
  'import.errors': function (ctx) { return importErrors_(ctx); },
  'import.submit': function (ctx) { return importSubmit_(ctx); },
  'import.commit': function (ctx) { return importCommit_(ctx); },
  'import.cancel': function (ctx) { return importCancel_(ctx); },
  'export.xlsx': function (ctx) { return exportXlsx_(ctx); },
  'catalog.view': function (ctx) { return catalogView_(ctx); },
  'location.edit': function (ctx) { return locationEdit_(ctx); },
  'vendor.edit': function (ctx) { return vendorEdit_(ctx); },
  'lookup.edit': function (ctx) { return lookupEdit_(ctx); },
  'glossary.edit': function (ctx) { return glossaryEdit_(ctx); },
  'i18n.suggest': function (ctx) { return i18nSuggest_(ctx); },
  'i18n.retranslate': function (ctx) { return i18nRetranslate_(ctx); },
  'doc.view': function (ctx) { return docView_(ctx); },
  'doc.upload': function (ctx) { return docUpload_(ctx); },
  'doc.download': function (ctx) { return docDownload_(ctx); },
  'doc.thumbs': function (ctx) { return docThumbs_(ctx); },
  'doc.setPrivate': function (ctx) { return docSetPrivate_(ctx); },
  'doc.archive': function (ctx) { return docArchive_(ctx); },
  'maintenance.view': function (ctx) { return maintenanceView_(ctx); },
  'maintenance.plan.edit': function (ctx) { return maintenancePlanEdit_(ctx); },
  'maintenance.checklist.edit': function (ctx) { return maintenanceChecklistEdit_(ctx); },
  'maintenance.wo.create': function (ctx) { return maintenanceWoCreate_(ctx); },
  'maintenance.record': function (ctx) { return maintenanceRecord_(ctx); },
  'maintenance.assign': function (ctx) { return maintenanceAssign_(ctx); },
  'maintenance.execute': function (ctx) { return maintenanceExecute_(ctx); },
  'maintenance.submit': function (ctx) { return maintenanceSubmit_(ctx); },
  'maintenance.accept': function (ctx) { return maintenanceAccept_(ctx); },
  'maintenance.cancel': function (ctx) { return maintenanceCancel_(ctx); },
  'maintenance.hours.record': function (ctx) { return maintenanceHoursRecord_(ctx); },
  // d4.18: kế hoạch theo nhóm, kế hoạch năm
  'maintenance.plan.group': function (ctx) { return maintenancePlanGroup_(ctx); },
  'maintenance.plan.group_edit': function (ctx) { return maintenancePlanGroupEdit_(ctx); },
  'annual_plan.save': function (ctx) { return annualPlanSave_(ctx); },
  'annual_plan.submit': function (ctx) { return annualPlanSubmit_(ctx); },
  'annual_plan.approve': function (ctx) { return annualPlanApprove_(ctx); },
  'annual_plan.cancel': function (ctx) { return annualPlanCancel_(ctx); },
  'annual_plan.view': function (ctx) { return annualPlanView_(ctx); },
  'annual_plan.pdf': function (ctx) { return annualPlanPdf_(ctx); },
  'repair.view': function (ctx) { return repairView_(ctx); },
  'repair.report': function (ctx) { return repairReport_(ctx); },
  'repair.record': function (ctx) { return repairRecord_(ctx); },
  'repair.editReport': function (ctx) { return repairEditReport_(ctx); },
  'repair.assign': function (ctx) { return repairAssign_(ctx); },
  'repair.process': function (ctx) { return repairProcess_(ctx); },
  'repair.submit': function (ctx) { return repairSubmit_(ctx); },
  'repair.accept': function (ctx) { return repairAccept_(ctx); },
  'repair.cancel': function (ctx) { return repairCancel_(ctx); },
  'repair.reopen': function (ctx) { return repairReopen_(ctx); },
  'repair.history.import': function (ctx) { return repairHistoryImport_(ctx); },
  'matreq.create': function (ctx) { return matreqCreate_(ctx); },
  'matreq.submit': function (ctx) { return matreqSubmit_(ctx); },
  'matreq.approve': function (ctx) { return matreqApprove_(ctx); },
  'matreq.cancel': function (ctx) { return matreqCancel_(ctx); },
  'usage.record': function (ctx) { return usageRecord_(ctx); },
  'usage.confirm': function (ctx) { return usageConfirm_(ctx); },
  'work.cost.edit': function (ctx) { return workCostEdit_(ctx); },
  'part.replace': function (ctx) { return partReplace_(ctx); },
  // Đợt 3: Lộ điện, Báo cáo (Điện nước gỡ ở d4.47 — Tách điện nước – Phiên 3); Lưu trữ theo năm (d4.27)
  'archive.view': function (ctx) { return archiveView_(ctx); },
  'archive.start': function (ctx) { return archiveStart_(ctx); },
  'archive.step': function (ctx) { return archiveStep_(ctx); },
  'circuit.view': function (ctx) { return circuitView_(ctx); },
  'circuit.edit': function (ctx) { return circuitEdit_(ctx); },
  'circuit.verify': function (ctx) { return circuitVerify_(ctx); },
  'circuit.drawing.upload': function (ctx) { return circuitDrawingUpload_(ctx); },
  'circuit.drawing.approve': function (ctx) { return circuitDrawingApprove_(ctx); },
  'report.run': function (ctx) { return reportRun_(ctx); },
  'report.view': function (ctx) { return (ctx.req.payload || {}).datasets ? { datasets: reportDatasetsInfo_(ctx) } : reportView_(ctx); },
  'report.save': function (ctx) { return reportSave_(ctx); },
  'report.export': function (ctx) { return reportExport_(ctx); },
  'report.logo.set': function (ctx) { return reportLogoSet_(ctx); },
  'report.logo.get': function (ctx) { return reportLogoGet_(ctx); },
  'report.definition.edit': function (ctx) { return reportDefinitionEdit_(ctx); },
  'export.pdf': function (ctx) { return exportPdf_(ctx); },
  'dossier.start': function (ctx) { return dossierStart_(ctx); },
  'dossier.step': function (ctx) { return dossierStep_(ctx); },
  'dossier.finish': function (ctx) { return dossierFinish_(ctx); },
  'dossier.cancel': function (ctx) { return dossierCancel_(ctx); },
  'dossier.list': function (ctx) { return dossierList_(ctx); },
  'dossier.get': function (ctx) { return dossierGet_(ctx); },
  // Đợt 4: Xóa sạch dữ liệu vận hành (chỉ owner; PIN nhập ngay trong request/resume)
  'system.reset.preview': function (ctx) { return systemResetPreview_(ctx); },
  'system.reset.request': function (ctx) { return systemResetRequest_(ctx); },
  'system.reset.status': function (ctx) { return systemResetStatus_(ctx); },
  'system.reset.resume': function (ctx) { return systemResetResume_(ctx); },
  'qr.resolve': function (ctx) { return qrResolve_(ctx); },
  'qr.print': function (ctx) { return qrPrint_(ctx); },
  'poc.vectors': function (ctx) { return pocVectors_(ctx); },
  'poc.echo': function (ctx) { return pocEcho_(ctx); },
  'poc.sleep': function (ctx) { return pocSleep_(ctx); },
  'poc.stats': function (ctx) { return pocStats_(ctx); },
  'poc.mail': function (ctx) { return pocMail_(ctx); },
  'poc.translate': function (ctx) { return pocTranslate_(ctx); },
  'poc.makeTestFiles': function (ctx) { return pocMakeTestFiles_(ctx); },
  'poc.driveChecks': function (ctx) { return pocDriveChecks_(ctx); },
  'poc.triggers': function (ctx) { return pocTriggers_(ctx); }
};

/** Khúc commit Excel tiếp theo không hỏi lại PIN (3.8) */
var PIN_WAIVERS_ = {
  'import.commit': function (ctx) { return importCommitPinWaived_(ctx); },
  // Xóa sạch không dùng reauth_token (3.8): request/resume kiểm PIN gửi kèm; xem trước/tiến độ chỉ cần owner
  'system.reset.preview': function () { return true; },
  'system.reset.request': function () { return true; },
  'system.reset.status': function () { return true; },
  'system.reset.resume': function () { return true; }
};

/**
 * d4.63: không bắt duyệt → thao tác duyệt/mở lại/sửa điều khoản trên hồ sơ không hỏi lại PIN (đã đăng nhập, có quyền và có nhật ký).
 * VẪN hỏi PIN: thu hồi kiểm định, đóng hợp đồng, ghi lô Excel, và mọi việc quản trị (tài khoản, quyền, thiết lập, sao lưu, xóa sạch).
 */
['repair.accept', 'repair.reopen', 'maintenance.accept', 'matreq.approve', 'usage.confirm', 'part.approve', 'circuit.verify', 'circuit.drawing.approve',
  'contract.editTerms', 'contract.renewal.approve', 'contract.service.accept', 'inspection.approve', 'annual_plan.approve'
].forEach(function (a) { PIN_WAIVERS_[a] = function () { return approvalOff_(); }; });

/** Thao tác làm đổi hạn: ghi xong thì tính lại Alerts ngay (không đợi trigger hằng ngày) */
var DUE_ACTIONS_ = {
  'inspection.approve': 1, 'inspection.revoke': 1, 'inspection.requirement.edit': 1,
  'contract.create': 1, 'contract.edit': 1, 'contract.editTerms': 1, 'contract.archive': 1, 'contract.close': 1, 'contract.renewal.approve': 1,
  // d4.51: không bắt duyệt → nộp/gửi là có hiệu lực, hạn đổi ngay
  'inspection.submit': 'OFF', 'contract.renewal.submit': 'OFF'
};

/** Action không cần phiên (chỉ qua bước 1 và 3 của 4.2) */
var PUBLIC_ACTIONS_ = { 'auth.login': 1, 'system.getPublicState': 1, 'system.health': 1, 'feed.equipment': 1, 'feed.maintenance': 1, 'feed.isoEvidence': 1 };

/** Cửa đọc do máy chủ app khác gọi (Checksheet, ISO): app_version là phiên bản máy chủ bên kia, không theo phiên bản app M&E tối thiểu */
var FEED_ACTIONS_ = { 'feed.equipment': 1, 'feed.maintenance': 1, 'feed.isoEvidence': 1 };

/**
 * Action được chạy khi bảo trì. Đợt 4 (1.4 §21.5.1): đăng nhập (chỉ owner, nhận phiên phục hồi), tiến độ và tiếp tục đợt Xóa sạch.
 */
var MAINTENANCE_ALLOW_ = { 'system.health': 1, 'system.getPublicState': 1, 'auth.logout': 1, 'auth.login': 1, 'system.reset.status': 1, 'system.reset.resume': 1 };

/**
 * Rà soát d4.41: chữ tiếng Việt có hai dạng mã nhìn giống hệt — dựng sẵn (NFC, iPhone/bàn phím thường) và dấu tách rời (NFD, vd Unikey
 * "Unicode tổ hợp"). Lưu lẫn hai dạng thì ô tìm kiếm không thấy, xuất Excel rồi nhập lại báo "Cập nhật" giả. Mọi chuỗi trong payload đưa về
 * NFC trước khi xử lý (bỏ qua nội dung tệp base64 *_b64 và chuỗi rất dài).
 */
function nfcDeep_(v, depth) {
  if (depth > 6 || v === null || v === undefined) return v;
  if (typeof v === 'string') return v.length > 20000 || /^[\x00-\x7F]*$/.test(v) ? v : v.normalize('NFC');
  if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) v[i] = nfcDeep_(v[i], depth + 1); return v; }
  if (typeof v === 'object') {
    Object.keys(v).forEach(function (k) { if (!/_b64$/.test(k)) v[k] = nfcDeep_(v[k], depth + 1); });
    return v;
  }
  return v;
}

/**
 * Rà soát d4.42: một ô Google Sheets chứa tối đa 50 000 ký tự — dán chữ dài hơn vào ô ghi chú làm lỗi máy chủ (có khi đã ghi dở).
 * Chặn chung mọi chuỗi > TEXT_MAX_ ký tự trong payload (trừ nội dung tệp: khóa *_b64, ảnh biểu đồ charts, chuỗi chỉ gồm ký tự base64).
 * Trả danh sách trường (vd note_vi, items[3].label_vi, op.payload.symptom_vi).
 */
var TEXT_MAX_ = 20000;
function longTextFields_(v, path, depth, out) {
  if (out.length >= 10 || depth > 6 || v === null || v === undefined) return out;
  if (typeof v === 'string') {
    if (v.length > TEXT_MAX_ && !/^[A-Za-z0-9+\/=_-]+$/.test(v)) out.push(path || 'payload');
  } else if (Array.isArray(v)) {
    for (var i = 0; i < v.length; i++) longTextFields_(v[i], path + '[' + i + ']', depth + 1, out);
  } else if (typeof v === 'object') {
    Object.keys(v).forEach(function (k) { if (!/_b64$/.test(k) && k !== 'charts') longTextFields_(v[k], path ? path + '.' + k : k, depth + 1, out); });
  }
  return out;
}

function doPost(e) {
  var t0 = Date.now();
  var res;
  propsReset_(true);
  try {
    var body = e && e.postData ? e.postData.contents : '';
    var req;
    try { req = JSON.parse(body); } catch (err) { req = null; }
    if (!req || typeof req !== 'object' || Array.isArray(req)) {
      res = envelope_({}, { ok: false, code: 'VALIDATION_ERROR', errors: [fieldError_('body', 'INVALID_VALUE')] });
    } else {
      if (req.payload && typeof req.payload === 'object') req.payload = nfcDeep_(req.payload, 0);
      var tooLong = req.payload && typeof req.payload === 'object' ? longTextFields_(req.payload, '', 0, []) : [];
      if (tooLong.length) res = envelope_(req, { ok: false, code: 'VALIDATION_ERROR', errors: tooLong.map(function (f) { return fieldError_(f.replace(/^op\.payload\./, ''), 'TEXT_TOO_LONG'); }) });
      else res = apiDispatch_(req);
    }
  } catch (err2) {
    res = internalError_({}, err2);
  } finally {
    propsReset_(false);
  }
  res.server_ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  if (p.action === 'system.health') {
    out = { ok: true, code: 'OK', api_contract_version: API_CONTRACT_VERSION, app_id: APP_ID, server_time: isoVN_(now_()) };
  } else {
    // via:'GET' giúp app nhận ra một POST đã bị chuyển thành GET trên đường đi (P-01)
    if (!p.action) pocNoteGet_();
    out = { ok: false, code: 'NOT_FOUND', via: 'GET', api_contract_version: API_CONTRACT_VERSION, app_id: APP_ID, server_time: isoVN_(now_()) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function publicState_(req) {
  var props = sysProps_();
  var out = {
    app_id: APP_ID, api_contract_version: API_CONTRACT_VERSION, server_version: SERVER_VERSION,
    maintenance_mode: props.maintenance_mode, env: props.env, min_client_version: setting_('min_client_version'),
    ready: !!prop_('BUSINESS_SPREADSHEET_ID')
  };
  var p = (req && req.payload) || {};
  if (p.probe_run && isTestEnv_()) {
    var d = pocProbe_(p);
    if (d) out.probe = d;
  }
  return out;
}

/** Phong bì phản hồi chuẩn (3.15) */
function envelope_(req, r) {
  var props;
  try { props = sysProps_(); } catch (e) { props = { dataset_epoch: '', maintenance_mode: false }; }
  var pair = MSG[r.code] || MSG.INTERNAL_ERROR;
  if (r.code === 'AUTH_REQUIRED' && r.data && (r.data.reason === 'REVOKED' || r.data.reason === 'AUTH_VERSION')) pair = MSG.AUTH_REQUIRED_REVOKED;
  pair = fmtMsg_(pair, r.msgVars);
  return {
    ok: !!r.ok, code: r.code, message_vi: pair[0], message_zh: pair[1],
    data: r.data === undefined ? null : r.data,
    api_contract_version: API_CONTRACT_VERSION, dataset_epoch: props.dataset_epoch || '',
    maintenance_mode: !!props.maintenance_mode,
    operation_id: req && req.operation_id ? String(req.operation_id) : null,
    state: r.state || null, record_version: r.record_version === undefined ? null : r.record_version,
    sync_cursor: r.sync_cursor || null, server_time: isoVN_(now_()), errors: r.errors || []
  };
}

function internalError_(req, err) {
  var id = uuid_();
  console.error('INTERNAL_ERROR ' + id + ' ' + (req && req.action) + ' ' + (err && err.stack ? err.stack : err));
  return envelope_(req, { ok: false, code: 'INTERNAL_ERROR', data: { error_id: id } });
}

function errorToResponse_(req, e) {
  if (e && e.apiCode) {
    return envelope_(req, { ok: false, code: e.apiCode, data: e.apiData, errors: e.apiErrors, msgVars: e.msgVars });
  }
  return internalError_(req, e);
}

/** Điều phối một request (đã parse JSON). Luôn trả object phản hồi. */
function apiDispatch_(req) {
  DB_.rolePerms = null;
  try {
    return dispatchInner_(req, false);
  } catch (e) {
    return errorToResponse_(req, e);
  }
}

/**
 * auth.login {with_bootstrap: true}: kèm trang đầu của sync.bootstrap (cùng quy trình phiên/quyền như request riêng) để app
 * vào được sau một lượt gọi thay vì hai; giới hạn 6 giây cho phần dữ liệu (còn thì app tải tiếp bằng page_token).
 * Lỗi phần dữ liệu không làm hỏng đăng nhập (app tự gọi sync.bootstrap như cũ).
 */
function loginWithBootstrap_(req, data) {
  var out = JSON.parse(JSON.stringify(data));
  try {
    var inner = {
      api_contract_version: req.api_contract_version, action: 'sync.bootstrap', payload: { budget_ms: 6000 }, token: data.token,
      dataset_epoch: sysProps_().dataset_epoch, device_id: req.device_id, app_version: req.app_version
    };
    var env = dispatchInner_(inner, false);
    if (env && env.ok && env.data) out.bootstrap = env.data;
  } catch (e) { /* app tự gọi sync.bootstrap */ }
  return out;
}

/** Lỗi không liên quan tới việc thao tác đã ghi hay chưa: trả luôn */
var NO_REPLAY_CODES_ = { SERVER_BUSY: 1, SYSTEM_MAINTENANCE: 1, SYSTEM_NOT_READY: 1, OPERATION_ID_REUSED: 1, RECOVERY_REQUIRED: 1, REAUTH_REQUIRED: 1, AUTH_REQUIRED: 1 };

function replayAfterError_(ctx) {
  try { return opPrev_(ctx); } catch (e) { return null; }
}

function dispatchInner_(req, viaPush) {
  if (typeof req.action !== 'string' || typeof req.payload !== 'object' || req.payload === null || Array.isArray(req.payload)) {
    throw validationError_([fieldError_('action', 'REQUIRED')]);
  }
  if (req.api_contract_version !== API_CONTRACT_VERSION) throw apiError_('CLIENT_UPDATE_REQUIRED');
  // 1. Registry
  var def = own_(ACTION_REGISTRY, req.action);
  if (!def || def.net === 'internal') throw apiError_('FORBIDDEN');
  if (!dotReleased_(def.dot) || !HANDLERS_[req.action]) throw apiError_('FEATURE_NOT_ENABLED');
  if (req.action !== 'system.health' && req.action !== 'system.getPublicState') {
    // feed.equipment, feed.maintenance (Checksheet), feed.isoEvidence (ISO) do máy chủ app khác gọi: không theo phiên bản app M&E tối thiểu
    if (!FEED_ACTIONS_[req.action] && cmpAppVersion_(req.app_version, setting_('min_client_version')) < 0) throw apiError_('CLIENT_UPDATE_REQUIRED');
    if (!isUuidV4_(req.device_id)) throw validationError_([fieldError_('device_id', 'ID_INVALID')]);
  }
  // 3. Bảo trì
  if (sysProps_().maintenance_mode && !MAINTENANCE_ALLOW_[req.action]) throw apiError_('SYSTEM_MAINTENANCE');
  if (PUBLIC_ACTIONS_[req.action]) {
    if (!prop_('BUSINESS_SPREADSHEET_ID') && req.action !== 'system.health' && req.action !== 'system.getPublicState') throw apiError_('SYSTEM_NOT_READY');
    var pub = HANDLERS_[req.action](req);
    if (req.action === 'auth.login' && req.payload.with_bootstrap && pub && pub.session_kind === 'FULL') pub = loginWithBootstrap_(req, pub);
    return envelope_(req, { ok: true, code: 'OK', data: pub });
  }
  // 2. Phiên
  var ctx = requireSession_(req, req.action);
  if (def.write && !isUuidV4_(req.operation_id)) throw validationError_([fieldError_('operation_id', 'ID_INVALID')]);
  // Bước 4–5: module cố định thì kiểm ngay; module theo hồ sơ ('*', '*work', 'contracts|inspections')
  // thì thao tác gọi authorize_ với hồ sơ đích. Action '-' chỉ xét ô theo cấp/subrole.
  var dynamic = def.module === '*' || def.module === '*work' || def.module === 'contracts|inspections';
  if (def.module === '-') {
    if (!evalCells_(ctx, def, null).allowed) throw apiError_('FORBIDDEN');
  } else if (!dynamic) {
    ctx.auth = authorize_(ctx, req.action, null);
  }
  // Module theo hồ sơ: ô theo cấp/subrole không cho thì từ chối trước khi hỏi PIN
  if (dynamic && def.net === 'pin' && !evalCells_(ctx, def, null).allowed) throw apiError_('FORBIDDEN');
  // 8. Hỏi lại PIN — sau khi đã biết người dùng có quyền (không hỏi PIN người không có quyền)
  if (def.net === 'pin' && !verifyReauth_(ctx, req.reauth_token) && !(PIN_WAIVERS_[req.action] && PIN_WAIVERS_[req.action](ctx))) throw apiError_('REAUTH_REQUIRED');
  ctx.viaPush = !!viaPush;
  var out;
  try {
    out = HANDLERS_[req.action](ctx);
  } catch (e) {
    // Gửi lại một thao tác đã lưu (điện thoại không nhận được phản hồi lần trước): bước kiểm trước khi ghi thấy dữ liệu đã đổi bởi chính nó
    // nên báo xung đột / hết quyền — trả kết quả đã lưu thay vì báo lỗi (d4.56)
    out = def.write && e && e.apiCode && !NO_REPLAY_CODES_[e.apiCode] ? replayAfterError_(ctx) : null;
    if (!out) throw e;
  }
  if (DUE_ACTIONS_[req.action] && (DUE_ACTIONS_[req.action] !== 'OFF' || approvalOff_()) && out && out.ok) afterDueChange_();
  if (out && out.__envelope) return out.__envelope; // sync.push: phản hồi giống action gốc
  var env = out && out.state === 'COMMITTED' && out.ok ? envelope_(req, out)
    : envelope_(req, { ok: true, code: 'OK', data: out, sync_cursor: out && out.sync_cursor ? String(out.sync_cursor) : null });
  if (def.write && !viaPush && env.ok && req.changes_since !== undefined && req.changes_since !== null) attachChanges_(ctx, req, env);
  return env;
}

/**
 * Ghi xong (COMMITTED): kèm luôn thay đổi từ cursor của app (như sync.changes) → app không phải gọi thêm một lượt sau mỗi lần lưu.
 * Lỗi phần này không ảnh hưởng kết quả ghi (app tự gọi sync.changes).
 */
function attachChanges_(ctx, req, env) {
  var since = Number(req.changes_since);
  if (!(since >= 0)) return;
  try {
    var c2 = Object.create(ctx);
    c2.req = { action: 'sync.changes', payload: { cursor: since, limit: 500 }, device_id: req.device_id };
    env.changes = syncChanges_(c2);
  } catch (e) { /* app tự gọi sync.changes */ }
}
