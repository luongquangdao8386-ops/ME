/* 08_ops: Operations (chống ghi trùng), mã hiển thị, qr_key, AuditLogs, dịch máy
 * (1.4 §10.3.1, §16.2; phụ lục 1.5 mục 2.3, 3.3, 3.4, 3.15) */

/** Băm payload chuẩn hóa: action, hồ sơ, expected_version, epoch, người dùng (1.4 §10.3.1) */
function payloadHash_(ctx) {
  var req = ctx.req;
  var norm = normalizeForHash_(req.payload || {});
  return b64url_(sha256_(stableStringify_({
    action: req.action, expected_version: req.expected_version === undefined ? null : req.expected_version,
    dataset_epoch: req.dataset_epoch, user_id: ctx.user.user_id, payload: norm
  })));
}

function normalizeForHash_(o) {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(normalizeForHash_);
  var out = {};
  Object.keys(o).forEach(function (k) {
    if (SECRET_KEYS_.indexOf(k) >= 0) return;
    if ((k === 'content_b64' || k === 'thumb_b64') && typeof o[k] === 'string') { out[k] = 'sha:' + b64url_(sha256_(o[k])); return; }
    out[k] = normalizeForHash_(o[k]);
  });
  return out;
}

function writeAudit_(a) { writeAudits_([a]); }

/** Nhiều dòng nhật ký một lượt ghi */
function writeAudits_(list) {
  if (!list.length) return;
  var lim = function (v) {
    if (v === null || v === undefined) return '';
    var s = JSON.stringify(redact_(v));
    return s.length > 4000 ? JSON.stringify({ truncated: true, size: s.length }) : s;
  };
  insertRows_('AuditLogs', list.map(function (a) { return {
    audit_id: uuid_(), occurred_at: isoVN_(now_()), user_id: a.user_id, device_id: isUuidV4_(a.device_id) ? a.device_id : '',
    action: a.action, entity_type: a.entity_type || '', entity_id: a.entity_id || '', before_json: lim(a.before_json),
    after_json: lim(a.after_json), operation_id: a.operation_id || '', import_batch_id: a.import_batch_id || '',
    dataset_epoch: sysProps_().dataset_epoch, reason: a.reason || '', auth_basis: a.auth_basis || ''
  }; }));
}

/**
 * Kết quả lưu vào Operations.result_json — một ô Sheets tối đa 50 000 ký tự. Rà soát d4.42: kết quả kèm danh sách dài (checklist 60+ bước,
 * lưu kết quả 60+ bước) vượt ô → lỗi máy chủ SAU KHI đã ghi dữ liệu. Kết quả lớn: chỉ giữ trường đơn (mã, phiên bản…), bỏ bản ghi/danh sách
 * (app lấy lại qua đồng bộ); phản hồi lần đầu vẫn đủ.
 */
var OP_RESULT_MAX_ = 45000;
function opResultStr_(result) {
  var s = JSON.stringify(result === undefined ? null : result);
  if (s.length <= OP_RESULT_MAX_) return s;
  var o = { too_large: true };
  Object.keys(result).forEach(function (k) { var v = result[k]; if (v === null || typeof v !== 'object') o[k] = v; });
  if (result.record && JSON.stringify(result.record).length < 30000) o.record = result.record;
  s = JSON.stringify(o);
  return s.length <= OP_RESULT_MAX_ ? s : JSON.stringify({ too_large: true });
}

/** Phản hồi khi operation_id đã có (3.15); null khi lần trước đứt mà chưa ghi dòng nào (đã bỏ dòng dở, chạy lại từ đầu) */
function existingOpResponse_(ctx, ex, hash) {
  if (ex.user_id !== ctx.user.user_id || ex.payload_hash !== hash || ex.action !== ctx.req.action) {
    throw apiError_('OPERATION_ID_REUSED');
  }
  if (ex.state === 'COMMITTED') {
    var data = ex.result_json || null;
    return { ok: true, code: 'DUPLICATE_OPERATION', state: 'COMMITTED', data: data, record_version: data ? data.record_version : null };
  }
  if (ex.state === 'PREPARED') return resumePrepared_(ctx, ex); // null: lần trước chưa ghi gì → người gọi chạy lại từ đầu
  throw apiError_('RECOVERY_REQUIRED', { operation_state: ex.state });
}

/**
 * Ghi các dòng của kế hoạch. Chế độ replay: bỏ qua dòng đã có/đã áp.
 * Nhiều dòng sửa cùng bảng (sửa cả nhóm máy, nghiệm thu nhiều kết quả): tìm số dòng một lượt, các dòng nằm liền nhau ghi một lượt — vẫn đúng
 * thứ tự trong writes (opMarks_ dựa vào thứ tự này để biết đã ghi tới đâu).
 */
var BULK_UPDATE_MIN_ = 6;
function applyWrites_(writes, replay) {
  var inserts = {}, nUp = {}, rowOf = {}, run = null;
  writes.forEach(function (w) { if (w.mode === 'update') nUp[w.sheet] = (nUp[w.sheet] || 0) + 1; });
  var rowNum = function (sheet, key, id) {
    if (nUp[sheet] < BULK_UPDATE_MIN_) return findRowNums_(sheet, key, id)[0];
    if (!rowOf[sheet]) {
      rowOf[sheet] = {};
      readCols_(sheet, [key]).forEach(function (r) { if (!rowOf[sheet][r[key]]) rowOf[sheet][r[key]] = r.__row; });
    }
    return rowOf[sheet][id];
  };
  var flush = function () {
    var r = run;
    run = null;
    if (r) writeRowBlock_(r.sheet, r.start, r.rows);
  };
  writes.forEach(function (w) {
    if (w.mode === 'insert') {
      if (replay) {
        var key = sheetSchema_(w.sheet).key;
        if (findRowNums_(w.sheet, key, w.row[key]).length) return;
      }
      (inserts[w.sheet] = inserts[w.sheet] || []).push(w.row);
    } else if (w.mode === 'update') {
      var keyU = sheetSchema_(w.sheet).key;
      var rn = rowNum(w.sheet, keyU, w.row[keyU]);
      if (!rn) { flush(); throw apiError_('RECOVERY_REQUIRED', { missing: w.sheet }); }
      if (replay && w.row.record_version !== undefined) {
        var cur = readRowAt_(w.sheet, rn);
        if ((cur.record_version || 0) >= w.row.record_version) return;
      }
      if (w.partial) { flush(); writeCells_(w.sheet, rn, w.row); return; }
      if (run && run.sheet === w.sheet && rn === run.start + run.rows.length) run.rows.push(w.row);
      else { flush(); run = { sheet: w.sheet, start: rn, rows: [w.row] }; }
    }
  });
  flush();
  Object.keys(inserts).forEach(function (s) { insertRows_(s, inserts[s]); });
}

/* ---------------- Thao tác đứt giữa chừng (d4.56) ----------------
 * Google lỗi giữa lượt ghi → Operations còn PREPARED. App gửi lại cùng mã thao tác, máy chủ xem lần trước đã ghi tới đâu:
 *  - chưa ghi dòng nào → bỏ dòng Operations dở, chạy lại từ đầu (kiểm lại phiên bản, mã trùng, trạng thái phiếu… theo dữ liệu bây giờ);
 *  - đã ghi một phần / hết → ghi nốt theo ý định đã lưu, cấp mốc đồng bộ mới cho mọi dòng của thao tác để máy khác nhận được.
 * Trước đó: luôn ghi theo ý định cũ (mất bản sửa mà báo đã lưu, máy khác không nhận được), phiếu dài thì kẹt RECOVERY_REQUIRED mãi.
 */
var OP_CELL_MAX_ = 48000; // một ô tối đa 50 000 ký tự
var OP_CELLS_ = ['intent_json', 'progress_json', 'result_json']; // ý định dài chia ra 3 ô (progress_json, result_json trống khi chưa xong)

/** Dấu gọn để biết đã ghi tới đâu khi không lưu đủ dòng: dòng sửa đầu + cuối, dòng thêm đầu tiên của mỗi bảng (mỗi bảng thêm bằng một lần ghi) */
function opMarks_(writes) {
  var mark = function (w) {
    var k = sheetSchema_(w.sheet).key, r = w.row, up = w.mode === 'update';
    return { s: w.sheet, k: r[k], v: up ? r.record_version : 0, t: (up ? r.updated_at : r.created_at) || '', b: (up ? r.updated_by : r.created_by) || '' };
  };
  var ups = writes.filter(function (w) { return w.mode === 'update' && w.row.record_version !== undefined; });
  var seen = {}, ins = [];
  writes.forEach(function (w) { if (w.mode === 'insert' && !seen[w.sheet]) { seen[w.sheet] = true; ins.push(mark(w)); } });
  return (ups.length ? [mark(ups[0])] : []).concat(ups.length > 1 ? [mark(ups[ups.length - 1])] : []).concat(ins);
}

/** Dòng của dấu đã được chính thao tác này ghi chưa (so người ghi + lúc ghi: người khác có thể đã ghi cùng số phiên bản) */
function opMarkDone_(m) {
  var cur = findOne_(m.s, sheetSchema_(m.s).key, m.k);
  if (!cur) return false;
  if (!m.v) return String(cur.created_at || '') === String(m.t) && String(cur.created_by || '') === String(m.b);
  return Number(cur.record_version || 0) === Number(m.v) && String(cur.updated_at || '') === String(m.t) && String(cur.updated_by || '') === String(m.b);
}

/** Ô ý định của dòng Operations mới: {intent_json, progress_json?, result_json?} */
function opIntentCells_(plan, su, audit) {
  var out = {};
  var pack = function (o) {
    var s = JSON.stringify(o);
    if (s.length <= OP_CELL_MAX_) { out.intent_json = s; return true; }
    var cells = [], i = 0;
    while (i < s.length && cells.length < OP_CELLS_.length) {
      // Bọc thành chuỗi JSON nên dấu " dài thêm: thu khúc cho vừa ô
      var n = Math.min(s.length - i, OP_CELL_MAX_), c;
      while (JSON.stringify(c = s.slice(i, i + n)).length + 20 > OP_CELL_MAX_) n = Math.floor(n * 0.9);
      cells.push(c); i += n;
    }
    if (i < s.length) return false;
    cells.forEach(function (c2, j) { out[OP_CELLS_[j]] = JSON.stringify(j ? c2 : { parts: cells.length, p: c2 }); });
    return true;
  };
  if (!plan.noReplay && pack({ writes: plan.writes, state: su, audit: audit, result: plan.result })) return out;
  var lite = { no_writes: true, marks: opMarks_(plan.writes), state: su, audit: audit ? { user_id: audit.user_id, device_id: audit.device_id, action: audit.action, entity_type: audit.entity_type,
    entity_id: audit.entity_id, operation_id: audit.operation_id, reason: audit.reason, auth_basis: audit.auth_basis } : null };
  if (pack(Object.assign({ result: JSON.parse(opResultStr_(plan.result)) }, lite))) return out;
  pack(lite);
  return out;
}

/** Ý định đã lưu của dòng Operations còn PREPARED (ghép các khúc) */
function opIntent_(ex) {
  var it = ex.intent_json;
  if (!it || !it.parts) return it || {};
  try { return JSON.parse([it.p, ex.progress_json, ex.result_json].slice(0, it.parts).join('')); } catch (e) { return {}; }
}

/** NONE: lần trước chưa ghi dòng nào · PART: đã ghi một phần (hoặc không rõ) · ALL: đã ghi hết */
function opProgress_(ex, it) {
  if (it.writes && it.writes.some(function (w) { return w.mode === 'delete'; })) return 'PART'; // xóa hẳn: chạy lại không hại
  var marks = it.writes ? opMarks_(it.writes) : it.marks;
  if (marks) {
    var done = marks.map(opMarkDone_);
    if (!done.some(Boolean)) return 'NONE';
    return done[done.length - 1] ? 'ALL' : 'PART';
  }
  // Thao tác dài kẹt từ trước d4.56 (không lưu ý định): xem hồ sơ chính của thao tác
  var et = ENTITY_TYPES[ex.entity_type];
  if (et && et.sheet && et.key && ex.entity_id) {
    var row = findOne_(et.sheet, et.key, ex.entity_id);
    if (!row || Number(row.record_version || 0) <= Number(ex.expected_version || 0)) return 'NONE';
  }
  return 'PART';
}

function resumePrepared_(ctx, ex) {
  var it = opIntent_(ex);
  var prog = opProgress_(ex, it);
  if (prog === 'NONE') { deleteWhere_('Operations', 'operation_id', [ex.operation_id]); return null; }
  var st = readState_();
  var oldRev = Number(ex.sync_revision || 0), rev = Number(stateGet_(st, 'sync_revision', 0)) + 1;
  // Ghi dở mà không lưu nội dung các dòng (tài khoản, thao tác quá dài): không ghi nốt được. Đưa phần đã ghi tới mọi máy rồi chạy lại từ đầu:
  // người dùng nhận xung đột / mã đã có và sửa tiếp được, không kẹt RECOVERY_REQUIRED mãi
  if (!it.writes && !(it.no_writes && prog === 'ALL')) {
    var part = {};
    Object.keys(it.state || {}).forEach(function (k) { var t = /^table_rev\.(.+)$/.exec(k); if (t) { bumpRowsRev_(t[1], oldRev, rev); part[k] = ['INT', rev]; } });
    if (Object.keys(part).length) { part.sync_revision = ['INT', rev]; stateWrite_(st, part, ctx.user.user_id); }
    if (it.audit) writeAudit_(it.audit);
    deleteWhere_('Operations', 'operation_id', [ex.operation_id]);
    return null;
  }
  if (it.writes) {
    it.writes.forEach(function (w) { if (w.row && w.row.sync_revision !== undefined) w.row.sync_revision = rev; });
    applyWrites_(it.writes, true);
  }
  var su = {};
  Object.keys(it.state || {}).forEach(function (k) {
    var v = it.state[k], tb = /^table_rev\.(.+)$/.exec(k);
    // Mốc đồng bộ mới: máy khác có thể đã qua mốc cũ (thao tác khác ghi trong lúc này) nên không bao giờ hỏi lại các dòng mốc cũ
    if (tb) { su[k] = ['INT', rev]; bumpRowsRev_(tb[1], oldRev, rev); return; }
    if (k === 'sync_revision' || k === 'settings_rev') { su[k] = ['INT', rev]; return; }
    if (k === 'data_rev') { su[k] = ['INT', Number(stateGet_(st, k, 0)) + 1]; return; }
    if (v[0] === 'INT' && Number(stateGet_(st, k, 0)) >= Number(v[1])) return;
    su[k] = v;
  });
  if (Object.keys(su).length) stateWrite_(st, su, ctx.user.user_id);
  if (it.audit) writeAudit_(it.audit);
  var res = it.result || null;
  writeCells_('Operations', ex.__row, {
    state: 'COMMITTED', result_code: 'OK', committed_at: isoVN_(now_()), sync_revision: rev, progress_json: '', result_json: opResultStr_(res)
  });
  return { ok: true, code: 'DUPLICATE_OPERATION', state: 'COMMITTED', data: res, record_version: res ? res.record_version : null };
}

/**
 * Cùng operation_id đã có dòng Operations → phản hồi cũ (hoặc ghi nốt); null khi chưa có, hoặc lần trước đứt mà chưa ghi gì.
 * Dùng cho action phải làm việc trên Drive trước khi vào executeWrite_ (tải ảnh, lưu báo cáo, chốt kế hoạch năm). Đọc lại dòng dưới khóa:
 * lượt trước có thể vừa ghi xong trong lúc chờ khóa.
 */
function opPrev_(ctx) {
  var id = ctx.req.operation_id;
  if (!findRowNums_('Operations', 'operation_id', id).length) return null;
  return withWriteLock_(function () {
    var ex = findOne_('Operations', 'operation_id', id);
    return ex ? existingOpResponse_(ctx, ex, payloadHash_(ctx)) : null;
  });
}

/**
 * executeWrite_ ném lỗi sau khi đã tạo tệp Drive: chỉ bỏ tệp vào thùng rác khi chắc chắn chưa dòng nào được ghi. Đã ghi một phần (hoặc
 * không đọc được để biết) thì giữ: lần gửi lại ghi nốt theo đúng mã tệp này. Tệp thừa không hại gì, tệp mất thì không lấy lại được.
 */
function trashUnlessWritten_(ctx, files) {
  try {
    var ex = findOne_('Operations', 'operation_id', ctx.req.operation_id);
    if (ex && (ex.state !== 'PREPARED' || opProgress_(ex, opIntent_(ex)) !== 'NONE')) return;
  } catch (e) { return; }
  files.forEach(trashQuietly_);
}

/** Thao tác đứt giữa chừng quá 1 giờ mà điện thoại không gửi lại; mỗi lượt trigger tối đa OP_STALE_MAX_ thao tác, mới nhất trước */
var OP_STALE_MS_ = 3600000;
var OP_STALE_MAX_ = 20;

/**
 * Google lỗi giữa lượt ghi rồi điện thoại gửi nó không mở lại (mất máy, xóa app): các dòng đã ghi nằm trong bảng mà máy khác không bao giờ
 * nhận, phần còn lại (mã QR, vật tư…) không có. Trigger làm thay lần gửi lại đó: đã ghi một phần → ghi nốt; chưa ghi dòng nào → bỏ dòng dở,
 * không tự ghi thay (điện thoại gửi lại sau này vẫn lưu bình thường). Trả số thao tác đã xong.
 */
function resumeStaleOps_() {
  var cut = now_().getTime() - OP_STALE_MS_, n = 0;
  readCols_('Operations', ['state', 'received_at']).filter(function (r) {
    var t = parseTime_(r.received_at);
    return r.state === 'PREPARED' && t && t.getTime() < cut;
  }).reverse().slice(0, OP_STALE_MAX_).forEach(function (r) {
    try {
      withWriteLock_(function () {
        var ex = findOne_('Operations', 'operation_id', r.operation_id);
        if (!ex || ex.state !== 'PREPARED') return;
        resumePrepared_({ user: { user_id: ex.user_id } }, ex);
        n++;
      });
    } catch (e) { console.warn('resumeStaleOps_ ' + r.operation_id + ' ' + (e && e.apiCode || e && e.message || e)); }
  });
  return n;
}

/**
 * Ghi của hệ thống không qua Operations (cảnh báo, dịch bù, phiếu bảo trì tới hạn…), gọi dưới khóa ghi: writeRows() ghi dòng, rồi nâng mốc
 * đồng bộ theo su. Google lỗi khi có thể đã ghi vài dòng: vẫn nâng mốc, không thì các dòng đó không tới máy nào (lần sau so lại thấy đã khớp
 * nên không ghi nữa).
 */
function commitRows_(st, su, by, writeRows) {
  try {
    writeRows();
    stateWrite_(st, su, by);
  } catch (e) {
    try { stateWrite_(readState_(), su, by); } catch (e2) { /* lỗi kéo dài */ }
    throw e;
  }
}

/** Các dòng mang mốc đồng bộ `from` → mốc `to` (ghi theo khối dòng liền nhau) */
function bumpRowsRev_(name, from, to) {
  if (!from || sheetSchema_(name).cols.indexOf('sync_revision') < 0) return;
  var blocks = [];
  readCols_(name, ['sync_revision']).forEach(function (r) {
    if (Number(r.sync_revision || 0) !== from) return;
    var b = blocks[blocks.length - 1];
    if (b && r.__row === b.end + 1) b.end = r.__row; else blocks.push({ start: r.__row, end: r.__row });
  });
  var ci = hdr_(name).idx.sync_revision;
  blocks.forEach(function (b) {
    var v = [];
    for (var i = b.start; i <= b.end; i++) v.push([to]);
    sh_(name).getRange(b.start, ci + 1, v.length, 1).setValues(v);
  });
}

/**
 * Thực hiện một thao tác ghi có xác nhận COMMITTED.
 * opts.build(st) chạy dưới khóa ghi, trả {writes, state, result, audit, record_version, noReplay}.
 *  - writes: [{sheet, mode:'insert'|'update', row, partial?}]
 *  - state: {khóa SystemState: [kiểu, giá trị]} (vd code_seq)
 *  - noReplay: không lưu nội dung các dòng vào Operations (mã PIN băm), chỉ lưu dấu (opMarks_)
 *  - audit: {action, entity_type, entity_id, before_json, after_json, reason}
 */
function executeWrite_(ctx, opts) {
  var req = ctx.req;
  var hash = payloadHash_(ctx);
  return withWriteLock_(function () {
    // Bảo trì vừa bật (Xóa sạch, 1.4 §21.5 bước 3): ghi đã qua bước kiểm ở dispatcher cũng dừng dưới khóa ghi
    if (PropertiesService.getScriptProperties().getProperty('MAINTENANCE_MODE') === 'true') throw apiError_('SYSTEM_MAINTENANCE');
    var ex = findOne_('Operations', 'operation_id', req.operation_id);
    var prev = ex ? existingOpResponse_(ctx, ex, hash) : null;
    if (prev) return prev;
    var st = readState_();
    var plan = opts.build(st);
    var rev = Number(stateGet_(st, 'sync_revision', 0)) + 1;
    var nowIso = isoVN_(now_());
    var touched = {};
    plan.writes.forEach(function (w) {
      if (sheetSchema_(w.sheet).cols.indexOf('sync_revision') >= 0) w.row.sync_revision = rev;
      touched[w.sheet] = true;
    });
    var su = plan.state || {};
    su.sync_revision = ['INT', rev];
    Object.keys(touched).forEach(function (s) { su['table_rev.' + s] = ['INT', rev]; });
    var audit = null;
    if (plan.audit) {
      audit = {
        user_id: ctx.user.user_id, device_id: req.device_id, action: req.action, entity_type: plan.audit.entity_type,
        entity_id: plan.audit.entity_id, before_json: plan.audit.before_json || null, after_json: plan.audit.after_json || null,
        operation_id: req.operation_id, reason: plan.audit.reason || '', auth_basis: plan.audit.auth_basis || authBasis_(ctx)
      };
    }
    var cells = opIntentCells_(plan, su, audit);
    var resultStr = opResultStr_(plan.result);
    var opRow = {
      operation_id: req.operation_id, user_id: ctx.user.user_id, device_id: isUuidV4_(req.device_id) ? req.device_id : '',
      entity_type: opts.entity_type || '', entity_id: opts.entity_id || '',
      expected_version: req.expected_version === undefined ? '' : req.expected_version, received_at: nowIso,
      state: 'PREPARED', result_code: '', sync_revision: rev, committed_at: '', dataset_epoch: sysProps_().dataset_epoch,
      action: req.action, payload_hash: hash, intent_json: cells.intent_json, progress_json: cells.progress_json || '', result_json: cells.result_json || ''
    };
    insertRows_('Operations', [opRow]);
    applyWrites_(plan.writes, false);
    stateWrite_(st, su, ctx.user.user_id);
    if (audit) writeAudit_(audit);
    writeCells_('Operations', opRow.__row, Object.assign({
      state: 'COMMITTED', result_code: 'OK', committed_at: isoVN_(now_()), result_json: resultStr
    }, cells.progress_json ? { progress_json: '' } : {}));
    return { ok: true, code: 'OK', state: 'COMMITTED', data: plan.result || null, record_version: plan.record_version };
  });
}

/* ---------------- Mã hiển thị (3.3) ---------------- */

var MANUAL_CODE_RE_ = /^[A-Z0-9][A-Z0-9._\/-]{0,31}$/;

function codeExists_(sheet, col, code) {
  return findRowNums_(sheet, col, code).length > 0;
}

/** Mã gửi lên khi sửa hồ sơ có đổi mã không: không gửi hoặc để trống = giữ mã đang có (d4.57 — trước đây ô trống lặng lẽ cấp mã mới, tem đã dán sai mã) */
function codeChanged_(v, cur) {
  var s = trimStr_(v).toUpperCase();
  return !!s && s !== cur;
}

/**
 * Cấp mã hiển thị dưới khóa ghi. Mã nhập tay: chuẩn hóa và kiểm trùng.
 * su: object state update để ghi bộ đếm. Trả mã hoặc ném VALIDATION_ERROR.
 */
function allocCode_(st, su, entityType, manual, bizDate) {
  var et = ENTITY_TYPES[entityType];
  var pat = CODE_PATTERNS[entityType];
  if (manual) {
    var m = trimStr_(manual).toUpperCase();
    if (!pat.manual) throw validationError_([fieldError_(et.code, 'INVALID_VALUE')]);
    if (!MANUAL_CODE_RE_.test(m)) throw validationError_([fieldError_(et.code, 'CODE_INVALID')]);
    if (codeExists_(et.sheet, et.code, m)) throw validationError_([fieldError_(et.code, 'CODE_DUPLICATE')]);
    return m;
  }
  var ym = pat.yymm ? yymm_(bizDate || now_()) : '';
  var key = 'code_seq.' + pat.prefix + (pat.yymm ? '.' + ym : '');
  var n = Number(stateGet_(st, key, 0));
  var code;
  for (var guard = 0; guard < 100000; guard++) {
    n++;
    var num = String(n);
    while (num.length < pat.digits) num = '0' + num;
    code = pat.prefix + '-' + (pat.yymm ? ym + '-' : '') + num;
    if (!codeExists_(et.sheet, et.code, code)) break;
  }
  st.map[key] = n;
  su[key] = ['INT', n];
  return code;
}

/** qr_key mới không trùng (2.8) */
function allocQrKey_() {
  for (var i = 0; i < 5; i++) {
    var k = newQrKey_();
    if (!findRowNums_('QrRegistry', 'qr_key', k).length) return k;
  }
  throw new Error('qr_key collision');
}

function qrRow_(qrKey, entityType, entityId, code, labelVi, labelZh) {
  return {
    qr_key: qrKey, entity_type: entityType, entity_id: entityId, code: code, label_vi: labelVi || '',
    label_zh: labelZh || '', active: true, dataset_epoch: sysProps_().dataset_epoch
  };
}

/** Hồ sơ đang có giữ nguyên mối nối tới mục đã lưu trữ thì vẫn sửa / ngừng được; chỉ chặn khi nối mới hoặc bật hoạt động lại */
function keepRef_(cur, field, value, p) {
  return !!cur && cur[field] === value && !(p && p.active === true && cur.active === false);
}

/** Bộ cột C cho dòng mới */
function cNew_(ctx, row) {
  var nowIso = isoVN_(now_());
  row.dataset_epoch = sysProps_().dataset_epoch;
  row.record_version = 1;
  row.created_at = nowIso; row.created_by = ctx.user.user_id;
  row.updated_at = nowIso; row.updated_by = ctx.user.user_id;
  row.archived_at = '';
  return row;
}

function cUpdate_(ctx, row) {
  row.record_version = (row.record_version || 0) + 1;
  row.updated_at = isoVN_(now_());
  row.updated_by = ctx.user.user_id;
  return row;
}

/** So expected_version với bản trên máy chủ (dưới khóa) */
function assertVersion_(ctx, current, entityType, sheet) {
  var ev = ctx.req.expected_version;
  if (ev === undefined || ev === null || Number(ev) !== Number(current.record_version || 0)) {
    var server = sheet === 'Documents' ? projectDoc_(ctx, current) : projectRow_(ctx, current, sheet);
    throw apiError_('VERSION_CONFLICT', { entity_type: entityType, server: server, server_version: current.record_version });
  }
}

/** Ghi lỗi validation cho ID client tạo (3.3) */
function assertNewId_(sheet, field, id) {
  if (!isUuidV4_(id)) throw validationError_([fieldError_(field, 'ID_INVALID')]);
  if (findRowNums_(sheet, sheetSchema_(sheet).key, id).length) throw validationError_([fieldError_(field, 'ID_EXISTS')]);
}

/* ---------------- Dịch máy (2.3) ---------------- */

/** Commit Excel không dịch (2.3 quy tắc 9): trường cần dịch đặt PENDING cho runBackgroundJobs */
var MT_DEFER_ = false;

function mtEnabled_() {
  if (!setting_('machine_translation_enabled')) return false;
  var paused = parseTime_(sysStateCached_().mt_paused_until);
  return !(paused && paused.getTime() > now_().getTime());
}

/** Dịch một chuỗi; lỗi thì trả null. Cache theo SHA-256(nguồn + chiều). */
function mtTranslate_(text, from, to) {
  if (!text) return '';
  if (isTestEnv_() && prop_('TEST_MT_FAIL') === 'true') return null;
  var ck = 'mt:' + b64url_(sha256_(from + '>' + to + ':' + text));
  var c = cache_().get(ck);
  if (c !== null && c !== undefined) return c;
  try {
    var out = LanguageApp.translate(text, from === 'zh' ? 'zh-CN' : from, to === 'zh' ? 'zh-CN' : to, { contentType: 'text' });
    if (out && out.length < 90000) cache_().put(ck, out, 21600);
    return out;
  } catch (e) {
    var msg = String(e && e.message || e);
    if (/quota|limit|too many/i.test(msg)) {
      try {
        withWriteLock_(function () {
          var st = readState_();
          stateWrite_(st, { mt_paused_until: ['DATETIME', isoVN_(new Date(now_().getTime() + 86400000))] });
        });
        cache_().remove('sys:state');
      } catch (e2) { /* bỏ qua */ }
    }
    return null;
  }
}

/**
 * Điền bên còn thiếu của các cặp trường *_vi/*_zh theo 2.3 (quy tắc 1, 5, 7).
 * fields: tên trường gốc (vd ['name']). current: bản ghi hiện có (khi sửa) hoặc null.
 * Trả {values: {name_vi, name_zh}, meta: i18n_meta mới}. Gọi NGOÀI khóa ghi.
 */
function applyTranslations_(sheet, fields, input, current) {
  var noMt = NO_MT_FIELDS[sheet] || [];
  var meta = current && current.i18n_meta ? clone_(current.i18n_meta) : {};
  var values = {};
  var budgetEnd = now_().getTime() + setting_('mt_sync_budget_seconds') * 1000;
  var nowIso = isoVN_(now_());
  var has = function (k) { return Object.prototype.hasOwnProperty.call(input, k) && input[k] !== undefined && input[k] !== null; };

  function oneSide(f, src, text) {
    var kv = f + '_vi', kz = f + '_zh';
    values[kv] = src === 'vi' ? text : '';
    values[kz] = src === 'zh' ? text : '';
    if (noMt.indexOf(f) >= 0) { meta[f] = { src: src, state: 'MANUAL_REQUIRED', at: nowIso }; return; }
    var tgt = src === 'vi' ? 'zh' : 'vi';
    // Cả chuỗi trùng thuật ngữ đã duyệt: lấy từ điển, không cần dịch máy (2.3 quy tắc 4)
    var g = glossaryExact_(text, src, tgt);
    if (g) { values[tgt === 'zh' ? kz : kv] = g; meta[f] = { src: src, state: 'GLOSSARY', at: nowIso }; return; }
    if (MT_DEFER_ || !mtEnabled_() || now_().getTime() > budgetEnd) { meta[f] = { src: src, state: 'PENDING', at: nowIso }; return; }
    var out = translateText_(text, src, tgt);
    if (out) {
      values[tgt === 'zh' ? kz : kv] = out.text;
      meta[f] = { src: src, state: out.state, at: nowIso };
    } else {
      meta[f] = { src: src, state: 'PENDING', at: nowIso };
    }
  }

  fields.forEach(function (f) {
    var kv = f + '_vi', kz = f + '_zh';
    var curVi = current ? trimStr_(current[kv]) : '', curZh = current ? trimStr_(current[kz]) : '';
    var newVi = has(kv) ? trimStr_(input[kv]) : curVi;
    var newZh = has(kz) ? trimStr_(input[kz]) : curZh;
    var m = meta[f] || null;

    if (current && m && (m.state === 'MACHINE' || m.state === 'PENDING')) {
      var src = m.src, tgt = src === 'vi' ? 'zh' : 'vi';
      var srcNew = src === 'vi' ? newVi : newZh, srcCur = src === 'vi' ? curVi : curZh;
      var tgtNew = tgt === 'vi' ? newVi : newZh, tgtCur = tgt === 'vi' ? curVi : curZh;
      var tgtTouched = has(f + '_' + tgt) && tgtNew !== '' && tgtNew !== tgtCur;
      if (tgtTouched) {
        if (!srcNew) { oneSide(f, tgt, tgtNew); return; }
        values[kv] = newVi; values[kz] = newZh;
        meta[f] = { src: src, state: 'HUMAN', at: nowIso };
        return;
      }
      if (!srcNew) { values[kv] = ''; values[kz] = ''; delete meta[f]; return; }
      if (srcNew !== srcCur || m.state === 'PENDING') { oneSide(f, src, srcNew); return; }
      values[kv] = curVi; values[kz] = curZh;
      return;
    }

    if (newVi && newZh) {
      values[kv] = newVi; values[kz] = newZh;
      if (!current || newVi !== curVi || newZh !== curZh || !m) {
        meta[f] = { src: m ? m.src : (has(kv) ? 'vi' : 'zh'), state: 'HUMAN', at: nowIso };
      }
      return;
    }
    if (!newVi && !newZh) { values[kv] = ''; values[kz] = ''; delete meta[f]; return; }
    var s1 = newVi ? 'vi' : 'zh';
    var t1 = newVi || newZh;
    if (current && m && m.state === 'MANUAL_REQUIRED' && t1 === (s1 === 'vi' ? curVi : curZh)) {
      values[kv] = newVi; values[kz] = newZh;
      return;
    }
    oneSide(f, s1, t1);
  });
  // Đã dùng "Gợi ý dịch" và người dùng tick đã kiểm tra: HUMAN kèm assisted (2.3)
  (Array.isArray(input.i18n_assisted) ? input.i18n_assisted : []).forEach(function (f) {
    if (fields.indexOf(f) >= 0 && meta[f] && meta[f].state === 'HUMAN') meta[f].assisted = true;
  });
  return { values: values, meta: meta };
}

/** Kiểm bắt buộc một thứ tiếng (3.9) */
function requireOneLang_(errs, input, current, f) {
  var vi = input[f + '_vi'] !== undefined ? trimStr_(input[f + '_vi']) : (current ? trimStr_(current[f + '_vi']) : '');
  var zh = input[f + '_zh'] !== undefined ? trimStr_(input[f + '_zh']) : (current ? trimStr_(current[f + '_zh']) : '');
  if (!vi && !zh) errs.push(fieldError_(f, 'REQUIRED_ONE_LANGUAGE'));
}

/* ---------------- Chiếu dữ liệu ra client (4.5) ---------------- */

/** Bỏ khóa nội bộ, khóa giá khi không có quyền giá */
function projectRow_(ctx, row, sheet) {
  if (!row) return null;
  var out = {};
  Object.keys(row).forEach(function (k) { if (k !== '__row') out[k] = row[k]; });
  var s = sheet || row.__sheet;
  if (s && COST_FIELDS[s]) {
    var et = Object.keys(ENTITY_TYPES).filter(function (k) { return ENTITY_TYPES[k].sheet === s; })[0];
    // Dòng con của hợp đồng (ContractEquipment, ContractServices) theo quyền giá của module hợp đồng;
    // lượng dùng vật tư theo module của phiếu (work_type, 4.4.5)
    var mod = et ? ENTITY_TYPES[et].module : (s.indexOf('Contract') === 0 ? 'contracts' :
      (s === 'MaterialUsageLines' && WORK_TYPES[row.work_type] ? WORK_TYPES[row.work_type].module : null));
    if (!mod || !canViewCost_(ctx, mod)) {
      COST_FIELDS[s].forEach(function (f) { delete out[f]; });
      out.meta = { cost_hidden: true };
    }
  }
  return annotateNames_(out);
}

/** Trường giá trong payload ghi của người không có quyền giá → COST_FIELD_FORBIDDEN */
function assertNoCostFields_(ctx, sheet, module, payload) {
  var fields = COST_FIELDS[sheet] || [];
  if (canViewCost_(ctx, module)) return;
  var bad = fields.filter(function (f) { return payload[f] !== undefined && payload[f] !== null && payload[f] !== ''; });
  if (bad.length) throw validationError_(bad.map(function (f) { return fieldError_(f, 'COST_FIELD_FORBIDDEN'); }));
}
