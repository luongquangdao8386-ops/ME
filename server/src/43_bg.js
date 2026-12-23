/* 43_bg: Ảnh nền màn đăng nhập (cả màn chờ lúc mở app) và trang chủ — Quản trị thay trong app (người dùng yêu cầu 12/11/2026,
 * chép cách làm của app ISO bản 1.0.0-d3.3, server/src/33_bg.js). Cách làm như logo báo cáo (35_report_pdf.js): tệp riêng tư trong
 * thư mục dữ liệu app trên Drive của tài khoản máy chủ, không vào repo công khai.
 * Settings giữ ID tệp (không gửi xuống app) và mã phiên bản `bg_<ô>_rev` (gửi xuống app; sync.changes cũng trả `bg_revs` để máy đang mở
 * nhận ảnh mới mà không phải tải lại toàn bộ): rev đổi → app tải ảnh một lần rồi giữ trong Cache Storage của máy, nên màn đăng nhập dùng
 * được cả khi chưa đăng nhập (máy đã đăng nhập ít nhất một lần). rev '' = ảnh mặc định trong app (assets/bg/factory.jpg, home.jpg).
 * Không cần migrateSchema: writeSetting_ tự thêm dòng Settings còn thiếu.
 * d4.65 ô LOGIN_VIDEO: video nền màn đăng nhập (MP4) kèm ảnh tĩnh cảnh đầu (JPEG, app tự lấy từ video) — hiện khi video chưa chạy / máy không
 * tự phát, và ở màn chờ. Hai tệp cùng một mã phiên bản; không có video thì màn đăng nhập dùng ảnh của ô LOGIN như trước. */

var BG_SLOTS_ = { LOGIN: 'bg_login', HOME: 'bg_home', LOGIN_VIDEO: 'bg_login_video' };
var BG_MAX_BYTES_ = 2 * 1048576;
var BG_VIDEO_MAX_BYTES_ = 3 * 1048576;
var BG_POSTER_KEY_ = 'bg_login_video_poster_id';

function bgSlot_(p) {
  var s = String((p || {}).slot || '');
  if (!Object.prototype.hasOwnProperty.call(BG_SLOTS_, s)) throw validationError_([fieldError_('slot', s ? 'INVALID_VALUE' : 'REQUIRED')]);
  return s;
}

/** Tệp MP4: hộp 'ftyp' ở byte 4–7 */
function bgMp4Ok_(bytes) {
  return bytes.length > 12 && u8_(bytes[4]) === 0x66 && u8_(bytes[5]) === 0x74 && u8_(bytes[6]) === 0x79 && u8_(bytes[7]) === 0x70;
}

/** Ảnh / video đang dùng của một ô (Blob) hoặc null khi dùng ảnh mặc định / tệp đã mất */
function bgBlob_(slot) { return bgFileBlob_(setting_(BG_SLOTS_[slot] + '_file_id')); }
function bgFileBlob_(id) {
  if (!id) return null;
  try {
    var f = DriveApp.getFileById(String(id));
    if (f.isTrashed()) return null;
    return f.getBlob();
  } catch (e) { return null; }
}

function bgRev_(slot) { return String(setting_(BG_SLOTS_[slot] + '_rev') || ''); }

/** Dòng Trạng thái hệ thống của một ô: ảnh mặc định / ảnh riêng / ảnh riêng mà tệp trên Drive đã mất (không đọc nội dung tệp) */
function bgHealthText_(slot) {
  var video = slot === 'LOGIN_VIDEO';
  if (!bgRev_(slot)) return video ? 'không có' : 'ảnh mặc định';
  var id = setting_(BG_SLOTS_[slot] + '_file_id');
  var ok = false;
  try { ok = !!id && !DriveApp.getFileById(String(id)).isTrashed(); } catch (e) { ok = false; }
  return (video ? 'có' : 'ảnh riêng') + (ok ? '' : ' — tệp trên Drive đã mất');
}

/** Mã phiên bản của các ô (sync.changes gửi kèm; '' = ảnh mặc định) */
function bgRevs_() { return { LOGIN: bgRev_('LOGIN'), HOME: bgRev_('HOME'), LOGIN_VIDEO: bgRev_('LOGIN_VIDEO') }; }

/** bg.get {slot LOGIN | HOME | LOGIN_VIDEO}: ảnh / video riêng của ô ({slot, rev: ''} khi không có) — mọi người đã đăng nhập; video kèm poster_b64 */
function bgGet_(ctx) {
  var slot = bgSlot_(ctx.req.payload);
  var b = bgBlob_(slot);
  if (!b) return { slot: slot, rev: '' };
  var out = { slot: slot, rev: bgRev_(slot), mime_type: b.getContentType(), content_b64: b64_(b.getBytes()) };
  if (slot === 'LOGIN_VIDEO') {
    var po = bgFileBlob_(setting_(BG_POSTER_KEY_));
    out.mime_type = 'video/mp4';
    out.poster_b64 = po ? b64_(po.getBytes()) : '';
  }
  return out;
}

/** Giải base64 của một trường; ghi lỗi vào errs và trả null khi thiếu, hỏng, quá cỡ */
function bgBytes_(p, field, max, errs) {
  var raw = p[field];
  if (typeof raw !== 'string' || !raw) { errs.push(fieldError_(field, 'REQUIRED')); return null; }
  var bytes;
  try { bytes = b64d_(raw); } catch (e) { errs.push(fieldError_(field, 'INVALID_VALUE')); return null; }
  if (!bytes.length) { errs.push(fieldError_(field, 'REQUIRED')); return null; }
  if (bytes.length > max) { errs.push(fieldError_(field, 'FILE_TOO_LARGE')); return null; }
  return bytes;
}

/**
 * bg.set {slot, content_b64, mime_type: image/jpeg | image/png} hoặc {slot, remove: true} (dùng lại ảnh mặc định) — cấp 4, PIN.
 * Ảnh ≤ 2 MB (app thu nhỏ còn cạnh dài photo_max_edge_px trước khi gửi); cùng nội dung với ảnh đang dùng → trả luôn, không tạo tệp mới.
 * slot LOGIN_VIDEO: mime_type video/mp4 ≤ 3 MB, kèm poster_b64 (JPEG ≤ 2 MB, cảnh đầu của video).
 */
function bgSet_(ctx) {
  var p = ctx.req.payload || {};
  var slot = bgSlot_(p);
  var key = BG_SLOTS_[slot];
  var video = slot === 'LOGIN_VIDEO';
  var by = ctx.user.user_id;
  var oldIds = [String(setting_(key + '_file_id') || '')];
  if (video) oldIds.push(String(setting_(BG_POSTER_KEY_) || ''));
  oldIds = oldIds.filter(function (id) { return !!id; });
  var before = { rev: bgRev_(slot) };
  var audit = function (after) {
    writeAudit_({ user_id: by, device_id: ctx.req.device_id, action: 'bg.set', entity_type: 'SETTINGS', entity_id: key,
      before_json: before, after_json: after, operation_id: ctx.req.operation_id || '', auth_basis: authBasis_(ctx) });
  };
  var dropOld = function () {
    oldIds.forEach(function (id) { try { trashQuietly_(DriveApp.getFileById(id)); } catch (e) { /* bỏ qua */ } });
  };
  if (p.remove === true) {
    if (!before.rev && !oldIds.length) return { slot: slot, rev: '' };
    withWriteLock_(function () {
      writeSetting_(key + '_file_id', '', by);
      if (video) writeSetting_(BG_POSTER_KEY_, '', by);
      writeSetting_(key + '_rev', '', by);
      audit({ rev: '' });
    });
    dropOld();
    return { slot: slot, rev: '' };
  }
  var errs = [];
  if (video ? p.mime_type !== 'video/mp4' : (p.mime_type !== 'image/png' && p.mime_type !== 'image/jpeg')) errs.push(fieldError_('mime_type', 'FILE_TYPE'));
  var bytes = bgBytes_(p, 'content_b64', video ? BG_VIDEO_MAX_BYTES_ : BG_MAX_BYTES_, errs);
  var poster = video ? bgBytes_(p, 'poster_b64', BG_MAX_BYTES_, errs) : null;
  if (errs.length) throw validationError_(errs);
  if (!(video ? bgMp4Ok_(bytes) : magicOk_(bytes, p.mime_type))) errs.push(fieldError_('mime_type', 'FILE_TYPE'));
  if (video && !magicOk_(poster, 'image/jpeg')) errs.push(fieldError_('poster_b64', 'FILE_TYPE'));
  if (errs.length) throw validationError_(errs);
  var rev = b64url_(sha256_(bytes)).slice(0, 16);
  if (rev === before.rev && bgBlob_(slot) && (!video || bgFileBlob_(setting_(BG_POSTER_KEY_)))) return { slot: slot, rev: rev };
  var folder = appFolder_();
  var file = folder.createFile(Utilities.newBlob(bytes, p.mime_type, key + '.' + (video ? 'mp4' : DOC_MIME_[p.mime_type].ext)));
  var pFile = null;
  try {
    if (video) pFile = folder.createFile(Utilities.newBlob(poster, 'image/jpeg', key + '_poster.jpg'));
    withWriteLock_(function () {
      if (video) writeSetting_(BG_POSTER_KEY_, pFile.getId(), by);
      writeSetting_(key + '_file_id', file.getId(), by);
      writeSetting_(key + '_rev', rev, by);
      audit({ rev: rev, bytes: bytes.length, mime_type: p.mime_type });
    });
  } catch (e) {
    // Lỗi sau khi cấu hình đã trỏ sang tệp mới: giữ tệp, không thì ảnh đang dùng nằm trong thùng rác (d4.56)
    if (!settingIs_(key + '_file_id', file.getId())) trashQuietly_(file);
    if (pFile && !settingIs_(BG_POSTER_KEY_, pFile.getId())) trashQuietly_(pFile);
    throw e;
  }
  dropOld();
  return { slot: slot, rev: rev };
}
