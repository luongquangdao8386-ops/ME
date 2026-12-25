/* 20_users: quản trị người dùng — phụ lục 1.5 mục 3.6 (PIN tạm), 4.4.14 (user.*), 4.6.
 * Giới hạn (⁹): không thao tác lên chính mình; không thao tác lên owner trừ khi người làm là owner;
 * không hạ cấp/khóa cấp 4 cuối cùng còn active; mọi thay đổi tăng auth_version, trừ user.unlock.
 * PIN tạm chỉ trả một lần trong phản hồi: không ghi Operations.result_json/intent, AuditLogs, log.
 * d4.72: user.delete — xóa hẳn tài khoản đã khóa (xem userDelete_). */

var EMP_CODE_RE_ = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;
var EMAIL_RE_ = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/* ---------------- Tài khoản đã xóa (d4.72) ----------------
 * Phiếu, nhật ký, báo cáo cũ chỉ lưu user_id và tra tên ở Users, nên dòng Users được giữ lại làm "bia tên": mã đổi thành ~<mã>~<8 ký tự id>
 * (không ai đăng nhập được bằng mã này, mã cũ dùng lại được), PIN, email, vai trò bị xóa. Mọi danh sách người dùng bỏ qua dòng này. */
var EMP_DELETED_RE_ = /^~(.+)~[0-9a-f]{8}$/;
function userDeleted_(u) { return EMP_DELETED_RE_.test(String(u.employee_code || '')); }
/** Mã để hiện: tài khoản đã xóa hiện mã cũ */
function empCodeShow_(code) { return String(code === null || code === undefined ? '' : code).replace(EMP_DELETED_RE_, '$1'); }

/** Bản ghi người dùng gửi client: không bao giờ có pin_hash/salt; C3 không thấy email, lịch sử đăng nhập */
function projectUser_(ctx, u, scopesByUser, sessionsByUser) {
  var t = now_().getTime();
  var lu = parseTime_(u.locked_until);
  var o = {
    user_id: u.user_id, employee_code: u.employee_code, display_name: u.display_name, role_level: Number(u.role_level),
    subroles: (scopesByUser[u.user_id] || []).slice(), active: !!u.active, is_system_owner: !!u.is_system_owner,
    // d4.47: vai trò cấp 2 đã gỡ (Đọc điện nước) còn trên tài khoản — app báo để Quản trị chọn vai trò khác
    retired_subroles: Number(u.role_level) === 2 && scopesByUser.__retired ? (scopesByUser.__retired[u.user_id] || []).slice() : [],
    pin_locked: !!(lu && lu.getTime() > t), locked_until: lu && lu.getTime() > t ? u.locked_until : '',
    must_change_pin: !!u.must_change_pin, temp_pin_expires_at: u.must_change_pin ? u.temp_pin_expires_at : '',
    record_version: u.record_version || 1, created_at: u.created_at, updated_at: u.updated_at
  };
  if (Number(ctx.user.role_level) >= 4) {
    o.email = u.email || '';
    o.last_login_at = u.last_login_at || '';
    o.pin_changed_at = u.pin_changed_at || '';
    o.active_sessions = sessionsByUser ? (sessionsByUser[u.user_id] || 0) : undefined;
  }
  return o;
}

function activeSubroles_() {
  var m = {}, old = {};
  readRows_('UserScopes').forEach(function (s) {
    if (!s.active || s.location_id || s.module) return;
    var t = own_(SUBROLES, s.subrole) ? m : own_(RETIRED_SUBROLES_, s.subrole) ? old : null;
    if (!t) return;
    (t[s.user_id] = t[s.user_id] || []);
    if (t[s.user_id].indexOf(s.subrole) < 0) t[s.user_id].push(s.subrole);
  });
  // Không đếm là một người dùng (khóa bắt đầu bằng __)
  Object.defineProperty(m, '__retired', { value: old, enumerable: false });
  return m;
}

/** Mã nhân viên (đang hoạt động, cấp 2) còn vai trò đã gỡ — healthCheck (d4.47) */
function retiredSubroleUsers_() {
  var old = activeSubroles_().__retired || {};
  return readRows_('Users').filter(function (u) { return u.active && Number(u.role_level) === 2 && old[u.user_id]; })
    .map(function (u) { return u.employee_code; }).sort();
}

function userView_(ctx) {
  var scopes = activeSubroles_();
  var sess = null;
  if (Number(ctx.user.role_level) >= 4) {
    sess = {};
    var t = now_().getTime();
    readRows_('Sessions').forEach(function (s) {
      if (s.session_kind === 'FULL' && isSessionActive_(s, t)) sess[s.user_id] = (sess[s.user_id] || 0) + 1;
    });
  }
  var items = readRows_('Users').filter(function (u) { return !userDeleted_(u); }).map(function (u) { return projectUser_(ctx, u, scopes, sess); });
  items.sort(function (a, b) { return String(a.employee_code).localeCompare(String(b.employee_code)); });
  // can_delete: app hỏi thẳng máy chủ có nút Xóa chưa, không suy từ bảng quyền giữ trên máy (bài học d4.66)
  return { items: items, subroles: Object.keys(SUBROLES), me: ctx.user.user_id, can_delete: can_(ctx, 'user.delete', null) };
}

/** Kiểm cấp và subrole. Trả danh sách subrole đã chuẩn hóa */
function validateRole_(p, errs) {
  var lvl = Number(p.role_level);
  if (!(lvl >= 1 && lvl <= 4 && Math.floor(lvl) === lvl)) { errs.push(fieldError_('role_level', 'INVALID_VALUE')); return []; }
  var subs = Array.isArray(p.subroles) ? p.subroles.map(String) : [];
  var out = [];
  subs.forEach(function (s) {
    if (!own_(SUBROLES, s)) errs.push(fieldError_('subroles', 'INVALID_VALUE'));
    else if (out.indexOf(s) < 0) out.push(s);
  });
  if (lvl !== 2 && out.length) errs.push(fieldError_('subroles', 'INVALID_VALUE'));
  if (lvl === 2 && !out.length) errs.push(fieldError_('subroles', 'REQUIRED'));
  return out;
}

/** Người đích của thao tác quản trị: tồn tại, không phải mình, owner chỉ owner thao tác */
function adminTarget_(ctx, userId) {
  if (!isUuidV4_(userId)) throw validationError_([fieldError_('user_id', 'ID_INVALID')]);
  var u = findOne_('Users', 'user_id', userId);
  if (!u || userDeleted_(u)) throw apiError_('NOT_FOUND');
  if (u.user_id === ctx.user.user_id) throw validationError_([fieldError_('user_id', 'SELF_ACTION')]);
  if (u.is_system_owner && !ctx.user.is_system_owner) throw apiError_('FORBIDDEN');
  return u;
}

/** Còn cấp 4 active nào khác ngoài người này không */
function otherActiveAdmin_(userId) {
  return readRows_('Users').some(function (u) { return u.user_id !== userId && u.active && Number(u.role_level) === 4; });
}

/** So expected_version (không lộ dòng Users ra phản hồi lỗi) */
function assertUserVersion_(ctx, u) {
  var ev = ctx.req.expected_version;
  if (ev === undefined || ev === null || Number(ev) !== Number(u.record_version || 1)) {
    throw apiError_('VERSION_CONFLICT', { entity_type: 'USER', server: projectUser_(ctx, u, activeSubroles_(), null), server_version: u.record_version || 1 });
  }
}

/** Thu hồi mọi phiên còn hiệu lực (dưới khóa; ghi Sheet trước, cache sau) */
function revokeUserSessions_(userId, reason) {
  var t = now_().getTime();
  findAll_('Sessions', 'user_id', userId).forEach(function (s) {
    if (isSessionActive_(s, t)) revokeSessionRow_(s, reason || 'AUTH_VERSION');
  });
}

/** Sau khi ghi Users: làm mới cache phiên/người dùng */
function afterUserWrite_(userId, oldAv, newAv) {
  var c = cache_();
  if (newAv !== undefined && newAv !== oldAv) c.put('av:' + userId, String(newAv), 21600);
  c.remove('us:' + userId);
  c.remove('users:dir');
  if (oldAv !== undefined) { c.remove('scope:' + userId + ':' + oldAv); c.remove('scope:' + userId + ':' + newAv); }
  DB_.userDir = null;
}

/** Ghi UserScopes theo danh sách subrole mới: ngừng dòng thừa, thêm dòng thiếu */
function planScopes_(ctx, userId, subs, writes) {
  var nowIso = isoVN_(now_());
  var have = {};
  findAll_('UserScopes', 'user_id', userId).forEach(function (s) {
    if (s.location_id || s.module) return;
    if (s.active && subs.indexOf(s.subrole) < 0) {
      var r = clone_(s); delete r.__row;
      r.active = false; r.updated_at = nowIso; r.updated_by = ctx.user.user_id;
      writes.push({ sheet: 'UserScopes', mode: 'update', row: r });
    }
    if (s.active) have[s.subrole] = true;
  });
  subs.forEach(function (sub) {
    if (have[sub]) return;
    writes.push({ sheet: 'UserScopes', mode: 'insert', row: { scope_id: uuid_(), user_id: userId, location_id: '', module: '', subrole: sub, active: true, created_at: nowIso, created_by: ctx.user.user_id, updated_at: nowIso, updated_by: ctx.user.user_id } });
  });
}

/** Trả PIN tạm một lần, chỉ ở lần ghi đầu (gửi lại cùng operation_id không trả lại) */
function withTempPin_(res, box) {
  if (!res || res.code !== 'OK' || !box.pin) return res;
  var out = clone_(res);
  out.data = out.data || {};
  out.data.temp_pin = box.pin;
  return out;
}

/** user.create {user_id, employee_code, display_name, email?, role_level, subroles[]} — C4, PIN */
function userCreate_(ctx) {
  var p = ctx.req.payload || {};
  var errs = [];
  if (!isUuidV4_(p.user_id)) errs.push(fieldError_('user_id', 'ID_INVALID'));
  var code = normEmpCode_(p.employee_code);
  if (!code) errs.push(fieldError_('employee_code', 'REQUIRED'));
  else if (!EMP_CODE_RE_.test(code)) errs.push(fieldError_('employee_code', 'CODE_INVALID'));
  var name = trimStr_(p.display_name);
  if (!name) errs.push(fieldError_('display_name', 'REQUIRED'));
  if (name.length > 80) errs.push(fieldError_('display_name', 'INVALID_VALUE'));
  var email = trimStr_(p.email).toLowerCase();
  if (email && !EMAIL_RE_.test(email)) errs.push(fieldError_('email', 'INVALID_VALUE'));
  var subs = validateRole_(p, errs);
  if (Number(ctx.req.expected_version || 0) !== 0) errs.push(fieldError_('expected_version', 'INVALID_VALUE'));
  if (errs.length) throw validationError_(errs);
  var box = {};
  var res = executeWrite_(ctx, {
    entity_type: 'USER', entity_id: p.user_id,
    build: function () {
      if (findRowNums_('Users', 'user_id', p.user_id).length) throw validationError_([fieldError_('user_id', 'ID_EXISTS')]);
      if (findRowNums_('Users', 'employee_code', code).length) throw validationError_([fieldError_('employee_code', 'CODE_DUPLICATE')]);
      var pin = randomPin_(code);
      var rec = newPinRecord_(pin);
      var nowIso = isoVN_(now_());
      var exp = isoVN_(new Date(now_().getTime() + setting_('temp_pin_hours') * 3600000));
      var row = {
        user_id: p.user_id, employee_code: code, display_name: name, email: email, role_level: Number(p.role_level), active: true,
        pin_hash: rec.pin_hash, salt: rec.salt, pin_hash_version: rec.pin_hash_version, failed_attempts: 0, locked_until: '',
        created_at: nowIso, updated_at: nowIso, auth_version: 1, is_system_owner: false, must_change_pin: true,
        temp_pin_expires_at: exp, pin_changed_at: '', failed_window_started_at: '', last_login_at: '', record_version: 1,
        created_by: ctx.user.user_id, updated_by: ctx.user.user_id
      };
      var writes = [{ sheet: 'Users', mode: 'insert', row: row }];
      planScopes_(ctx, p.user_id, subs, writes);
      box.pin = pin;
      return {
        writes: writes, noReplay: true,
        result: { entity_type: 'USER', entity_id: p.user_id, employee_code: code, temp_pin_expires_at: exp, record_version: 1 },
        record_version: 1,
        audit: { entity_type: 'USER', entity_id: p.user_id, before_json: null, after_json: { employee_code: code, display_name: name, role_level: row.role_level, subroles: subs, temp_pin_issued: true } }
      };
    }
  });
  afterUserWrite_(p.user_id);
  return withTempPin_(res, box);
}

/** user.setRole {user_id, role_level, subroles[], display_name?, email?} — đổi cấp/subrole (tăng auth_version) */
function userSetRole_(ctx) {
  var p = ctx.req.payload || {};
  var errs = [];
  var subs = validateRole_(p, errs);
  var name = p.display_name !== undefined ? trimStr_(p.display_name) : null;
  if (name !== null && (!name || name.length > 80)) errs.push(fieldError_('display_name', name ? 'INVALID_VALUE' : 'REQUIRED'));
  var email = p.email !== undefined ? trimStr_(p.email).toLowerCase() : null;
  if (email && !EMAIL_RE_.test(email)) errs.push(fieldError_('email', 'INVALID_VALUE'));
  if (errs.length) throw validationError_(errs);
  var av = {};
  var res = executeWrite_(ctx, {
    entity_type: 'USER', entity_id: p.user_id,
    build: function () {
      var u = adminTarget_(ctx, p.user_id);
      assertUserVersion_(ctx, u);
      var lvl = Number(p.role_level);
      if (Number(u.role_level) === 4 && lvl !== 4 && u.active && !otherActiveAdmin_(u.user_id)) throw validationError_([fieldError_('role_level', 'LAST_ADMIN')]);
      var before = { role_level: Number(u.role_level), subroles: (activeSubroles_()[u.user_id] || []), display_name: u.display_name, email: u.email ? 'set' : '' };
      var row = clone_(u); delete row.__row;
      row.role_level = lvl;
      if (name !== null) row.display_name = name;
      if (email !== null) row.email = email;
      av.old = u.auth_version || 0;
      row.auth_version = av.old + 1;
      av.new = row.auth_version;
      row.record_version = (u.record_version || 1) + 1;
      row.updated_at = isoVN_(now_()); row.updated_by = ctx.user.user_id;
      var writes = [{ sheet: 'Users', mode: 'update', row: row }];
      planScopes_(ctx, u.user_id, subs, writes);
      revokeUserSessions_(u.user_id, 'AUTH_VERSION');
      return {
        writes: writes, noReplay: true,
        result: { entity_type: 'USER', entity_id: u.user_id, record_version: row.record_version },
        record_version: row.record_version,
        audit: { entity_type: 'USER', entity_id: u.user_id, before_json: before, after_json: { role_level: lvl, subroles: subs, display_name: row.display_name, email: row.email ? 'set' : '' } }
      };
    }
  });
  afterUserWrite_(p.user_id, av.old, av.new);
  return res;
}

/** Khung chung cho lock/unlock/resetPin/revokeSessions */
function userAdminOp_(ctx, kind) {
  var p = ctx.req.payload || {};
  var reason = trimStr_(p.reason);
  if (kind === 'LOCK' && !reason) throw validationError_([fieldError_('reason', 'REQUIRED')]);
  var av = {}, box = {};
  var res = executeWrite_(ctx, {
    entity_type: 'USER', entity_id: p.user_id,
    build: function () {
      var u = adminTarget_(ctx, p.user_id);
      assertUserVersion_(ctx, u);
      var row = clone_(u); delete row.__row;
      var nowIso = isoVN_(now_());
      var before, after;
      av.old = u.auth_version || 0;
      if (kind === 'LOCK') {
        if (Number(u.role_level) === 4 && u.active && !otherActiveAdmin_(u.user_id)) throw validationError_([fieldError_('user_id', 'LAST_ADMIN')]);
        row.active = false;
        before = { active: !!u.active }; after = { active: false };
      } else if (kind === 'UNLOCK') {
        // Mở khóa: bật lại tài khoản và xóa khóa do nhập sai PIN; không tăng auth_version
        row.active = true; row.failed_attempts = 0; row.failed_window_started_at = ''; row.locked_until = '';
        before = { active: !!u.active, pin_locked: !!u.locked_until }; after = { active: true, pin_locked: false };
      } else if (kind === 'RESET_PIN') {
        var pin = randomPin_(u.employee_code);
        var rec = newPinRecord_(pin);
        row.pin_hash = rec.pin_hash; row.salt = rec.salt; row.pin_hash_version = rec.pin_hash_version;
        row.must_change_pin = true;
        row.temp_pin_expires_at = isoVN_(new Date(now_().getTime() + setting_('temp_pin_hours') * 3600000));
        row.failed_attempts = 0; row.failed_window_started_at = ''; row.locked_until = '';
        box.pin = pin;
        before = { must_change_pin: !!u.must_change_pin }; after = { must_change_pin: true, temp_pin_issued: true };
      } else {
        before = { auth_version: av.old }; after = { sessions_revoked: true };
      }
      if (kind !== 'UNLOCK') row.auth_version = av.old + 1;
      av.new = row.auth_version || 0;
      row.record_version = (u.record_version || 1) + 1;
      row.updated_at = nowIso; row.updated_by = ctx.user.user_id;
      if (kind !== 'UNLOCK') revokeUserSessions_(u.user_id, 'AUTH_VERSION');
      var result = { entity_type: 'USER', entity_id: u.user_id, record_version: row.record_version };
      if (kind === 'RESET_PIN') result.temp_pin_expires_at = row.temp_pin_expires_at;
      return {
        writes: [{ sheet: 'Users', mode: 'update', row: row }], noReplay: true,
        result: result, record_version: row.record_version,
        audit: { entity_type: 'USER', entity_id: u.user_id, before_json: before, after_json: after, reason: reason }
      };
    }
  });
  afterUserWrite_(p.user_id, av.old, av.new);
  return withTempPin_(res, box);
}

function userLock_(ctx) { return userAdminOp_(ctx, 'LOCK'); }
function userUnlock_(ctx) { return userAdminOp_(ctx, 'UNLOCK'); }
function userResetPin_(ctx) { return userAdminOp_(ctx, 'RESET_PIN'); }
function userRevokeSessions_(ctx) { return userAdminOp_(ctx, 'REVOKE'); }

/**
 * user.delete {user_ids: [≤ 100]} — C4, PIN. Chỉ xóa tài khoản đã khóa (hai bước: Khóa rồi mới Xóa), không xóa chủ hệ thống, không xóa mình.
 * Lỗi một tài khoản → không xóa tài khoản nào. Id đã xóa từ trước thì bỏ qua (gửi lại sau khi mất phản hồi vẫn báo xong).
 */
var USER_DELETE_MAX_ = 100;
function userDelete_(ctx) {
  var p = ctx.req.payload || {};
  var ids = [], seen = {}, errs = [];
  (Array.isArray(p.user_ids) ? p.user_ids : []).forEach(function (id, i) {
    if (!isUuidV4_(id)) { errs.push(fieldError_('user_ids', 'ID_INVALID', i)); return; }
    if (!seen[id]) { seen[id] = true; ids.push(id); }
  });
  if (!errs.length && !ids.length) errs.push(fieldError_('user_ids', 'REQUIRED'));
  if (ids.length > USER_DELETE_MAX_) errs.push(fieldError_('user_ids', 'INVALID_VALUE'));
  if (errs.length) throw validationError_(errs);
  var done = [];
  var res = executeWrite_(ctx, {
    entity_type: 'USER', entity_id: ids[0],
    build: function () {
      var byId = {}, e2 = [], list = [];
      readRows_('Users').forEach(function (u) { byId[u.user_id] = u; });
      ids.forEach(function (id, i) {
        var u = byId[id];
        if (!u) { e2.push(fieldError_('user_ids', 'NOT_FOUND', i)); return; }
        if (userDeleted_(u)) return;
        if (id === ctx.user.user_id) { e2.push(fieldError_('user_ids', 'SELF_ACTION', i)); return; }
        if (u.is_system_owner) throw apiError_('FORBIDDEN');
        if (u.active) { e2.push(fieldError_('user_ids', 'USER_NOT_LOCKED', i)); return; }
        list.push(u);
      });
      if (e2.length) throw validationError_(e2);
      var nowIso = isoVN_(now_()), writes = [], gone = {};
      list.forEach(function (u) {
        var row = clone_(u); delete row.__row;
        gone[u.user_id] = true;
        row.employee_code = '~' + u.employee_code + '~' + u.user_id.slice(0, 8);
        row.active = false; row.email = ''; row.pin_hash = ''; row.salt = ''; row.must_change_pin = false; row.temp_pin_expires_at = '';
        row.failed_attempts = 0; row.failed_window_started_at = ''; row.locked_until = '';
        row.auth_version = (u.auth_version || 0) + 1;
        row.record_version = (u.record_version || 1) + 1;
        row.updated_at = nowIso; row.updated_by = ctx.user.user_id;
        writes.push({ sheet: 'Users', mode: 'update', row: row });
        done.push([u.user_id, u.auth_version || 0, row.auth_version]);
      });
      if (list.length) {
        readRows_('UserScopes').forEach(function (s) {
          if (!s.active || !gone[s.user_id]) return;
          var r = clone_(s); delete r.__row;
          r.active = false; r.updated_at = nowIso; r.updated_by = ctx.user.user_id;
          writes.push({ sheet: 'UserScopes', mode: 'update', row: r });
        });
      }
      return {
        writes: writes, noReplay: true,
        result: { entity_type: 'USER', entity_id: ids[0], deleted: list.length },
        audit: { entity_type: 'USER', entity_id: ids[0],
          before_json: { users: list.map(function (u) { return { user_id: u.user_id, employee_code: u.employee_code, display_name: u.display_name, role_level: Number(u.role_level) }; }) },
          after_json: { deleted: list.length } }
      };
    }
  });
  done.forEach(function (d) { afterUserWrite_(d[0], d[1], d[2]); });
  return res;
}
