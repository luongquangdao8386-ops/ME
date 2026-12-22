/* 03_db: đọc/ghi Sheet theo tên cột; SystemState; Settings */

var DB_ = { books: {}, sheets: {}, headers: {}, settings: null };

/** Xóa bộ nhớ đệm trong một lần chạy (dùng trong test và sau setup) */
function dbReset_() {
  DB_ = { books: {}, sheets: {}, headers: {}, settings: null };
  if (PROPS_MEMO_ON_) propsReset_(true);
}

function book_(b) {
  if (!DB_.books[b]) {
    var id = prop_(b === 'S' ? 'SECURITY_SPREADSHEET_ID' : 'BUSINESS_SPREADSHEET_ID');
    if (!id) throw apiError_('SYSTEM_NOT_READY');
    DB_.books[b] = SpreadsheetApp.openById(id);
  }
  return DB_.books[b];
}

function sh_(name) {
  if (!DB_.sheets[name]) {
    var s = sheetSchema_(name);
    var sheet = book_(s.book).getSheetByName(name);
    if (!sheet) throw apiError_('SYSTEM_NOT_READY', { missing_sheet: name });
    DB_.sheets[name] = sheet;
  }
  return DB_.sheets[name];
}

/** Hàng tiêu đề thực tế của sheet (có thể nhiều cột hơn schema sau migrate) */
function hdr_(name) {
  if (!DB_.headers[name]) {
    var sheet = sh_(name);
    var n = sheet.getLastColumn();
    setHeader_(name, n > 0 ? sheet.getRange(1, 1, 1, n).getValues()[0] : []);
  }
  return DB_.headers[name];
}

/** Ghi nhớ tiêu đề trong lượt chạy; bỏ các cột trống ở cuối (không tên thì không đọc/ghi) */
function setHeader_(name, row) {
  var cols = row.map(function (v) { return v === null || v === undefined ? '' : String(v); });
  while (cols.length && cols[cols.length - 1] === '') cols.pop();
  var idx = {};
  cols.forEach(function (c, i) { if (c) idx[c] = i; });
  DB_.headers[name] = { cols: cols, idx: idx };
  return DB_.headers[name];
}

function rowToObj_(name, h, r, rowNum) {
  var types = sheetSchema_(name).types;
  var o = { __row: rowNum };
  for (var j = 0; j < h.cols.length; j++) {
    var c = h.cols[j];
    if (!c) continue;
    o[c] = fromCell_(types[c] || 'STRING', r[j]);
  }
  return o;
}

function objToRow_(name, h, o) {
  var types = sheetSchema_(name).types;
  return h.cols.map(function (c) { return toCell_(types[c] || 'STRING', o[c]); });
}

/**
 * Đọc toàn bộ dòng dữ liệu. Bảng trống: 1 lần gọi Sheets (getLastRow); có dữ liệu: đọc tiêu đề cùng dữ liệu trong một
 * getValues (getLastRow + getLastColumn + getValues = 3 lần; trước là 4 vì đọc tiêu đề riêng).
 */
function readRows_(name) {
  var sheet = sh_(name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var n = DB_.headers[name] ? DB_.headers[name].cols.length : sheet.getLastColumn();
  if (!n) return [];
  var vals = sheet.getRange(1, 1, last, n).getValues();
  var h = setHeader_(name, vals[0]);
  var out = [];
  for (var i = 1; i < vals.length; i++) {
    if (vals[i][0] === '' || vals[i][0] === null) continue;
    out.push(rowToObj_(name, h, vals[i], i + 1));
  }
  return out;
}

/* ---------------- Đệm bảng theo phiên bản bảng (đăng nhập/đồng bộ đọc hàng chục bảng) ---------------- */

var TBL_CHUNK_ = 30000;      // ký tự mỗi ô đệm (≤ 100 KB kể cả chữ Việt/Trung 3 byte)
var TBL_CACHE_V_ = 1;        // tăng khi đổi cách chuyển ô → bản ghi (rowToObj_/fromCell_); dán Code.gs mới không làm mất đệm
var TBL_MAX_CHUNKS_ = 40;    // bảng lớn hơn ~1,2 triệu ký tự thì không đệm

function tblKey_(name, st) {
  var props = sysProps_();
  return 'tb' + TBL_CACHE_V_ + ':' + name + ':' + Number(stateGet_(st, 'table_rev.' + name, 0)) + ':' + (props.dataset_epoch || '') + ':' +
    (st.map.schema_version || '') + ':' + (st.map.last_restore_at || '') + ':' + (st.map.last_reset_at || '');
}

/**
 * Bộ đọc bảng có đệm CacheService theo table_rev: bảng không đổi phiên bản từ lần đọc trước thì không gọi Sheets.
 * Mọi ghi qua executeWrite_ tăng table_rev của bảng đã ghi — cùng điều kiện mà sync.changes dựa vào để biết bảng đổi.
 * st = readState_(). Trả {rows(name)}: bản sao mới mỗi lần (người gọi được sửa thoải mái).
 */
function tableCache_(names, st) {
  var c = cache_();
  var keys = {};
  names.forEach(function (n) { keys[n] = tblKey_(n, st); });
  var metas = {}, chunks = {};
  try {
    metas = c.getAll(names.map(function (n) { return keys[n]; })) || {};
    var need = [];
    names.forEach(function (n) { var m = Number(metas[keys[n]] || 0); for (var i = 0; i < m; i++) need.push(keys[n] + ':' + i); });
    if (need.length) chunks = c.getAll(need) || {};
  } catch (e) { metas = {}; chunks = {}; }
  var bigs = {};
  return {
    /** Bảng quá lớn để đệm (đọc Sheets mỗi lần): sync.bootstrap gửi trang lớn hơn cho bảng này, đỡ đọc lại cả bảng mỗi trang */
    big: function (n) { return !!bigs[keys[n] || tblKey_(n, st)]; },
    rows: function (n) {
      var k = keys[n] || tblKey_(n, st);
      var m = Number(metas[k] || 0);
      if (m) {
        var parts = [];
        for (var i = 0; i < m; i++) { var v = chunks[k + ':' + i]; if (v === null || v === undefined) { parts = null; break; } parts.push(v); }
        if (parts) { try { return JSON.parse(parts.join('')); } catch (e) { /* đọc lại từ Sheets */ } }
      }
      var rows = readRows_(n);
      try {
        var js = JSON.stringify(rows);
        if (js.length <= TBL_CHUNK_ * TBL_MAX_CHUNKS_) {
          var put = {}, cnt = 0;
          // Không cắt giữa cặp surrogate (emoji 👍 = 2 đơn vị UTF-16): nửa cặp lưu vào đệm có thể thành '?' khi đọc lại
          for (var j = 0; j < js.length;) {
            var e = Math.min(js.length, j + TBL_CHUNK_);
            if (e < js.length && /[\uD800-\uDBFF]/.test(js.charAt(e - 1))) e--;
            put[k + ':' + (cnt++)] = js.slice(j, e);
            j = e;
          }
          put[k] = String(cnt);
          c.putAll(put, 21600);
          metas[k] = String(cnt);
          Object.keys(put).forEach(function (pk) { if (pk !== k) chunks[pk] = put[pk]; });
        } else bigs[k] = true;
      } catch (e2) { /* đầy đệm: bỏ qua */ }
      return rows;
    }
  };
}

/** Đọc các dòng từ dòng `fromRow` tới cuối (đọc phần đuôi, vd AuthAttempts) */
function readTail_(name, maxRows) {
  var sheet = sh_(name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var start = Math.max(2, last - maxRows + 1);
  var h = hdr_(name);
  var vals = sheet.getRange(start, 1, last - start + 1, h.cols.length).getValues();
  return vals.map(function (r, i) { return rowToObj_(name, h, r, start + i); });
}

function readRowAt_(name, rowNum) {
  var h = hdr_(name);
  var r = sh_(name).getRange(rowNum, 1, 1, h.cols.length).getValues()[0];
  return rowToObj_(name, h, r, rowNum);
}

/** Tìm các số dòng có ô `col` khớp nguyên ô `value` */
function findRowNums_(name, col, value) {
  if (value === null || value === undefined || value === '') return [];
  var sheet = sh_(name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var h = hdr_(name);
  var ci = h.idx[col];
  if (ci === undefined) throw new Error('Unknown column ' + name + '.' + col);
  var found = sheet.getRange(2, ci + 1, last - 1, 1)
    .createTextFinder(String(value)).matchEntireCell(true).matchCase(true).findAll();
  return found.map(function (r) { return r.getRow(); });
}

function findOne_(name, col, value) {
  var rows = findRowNums_(name, col, value);
  if (!rows.length) return null;
  return readRowAt_(name, rows[0]);
}

function findAll_(name, col, value) {
  return readRowsAt_(name, findRowNums_(name, col, value));
}

/**
 * Đọc các dòng theo số dòng (giữ thứ tự): dòng gần nhau (cách ≤ READ_GAP_) gom thành một khối, mỗi khối một lượt gọi Sheets. Trước d4.62 mỗi
 * dòng một lượt gọi → lô Excel 1 000 dòng, phiếu nhiều bước, kế hoạch có nhiều phiếu cũ rất chậm.
 */
var READ_GAP_ = 40;
var READ_BLOCK_ = 2000;
function readRowsAt_(name, nums) {
  if (!nums.length) return [];
  var h = hdr_(name), sheet = sh_(name), at = {};
  var asc = nums.slice().sort(function (a, b) { return a - b; });
  var i = 0;
  while (i < asc.length) {
    var start = asc[i], end = start;
    while (i < asc.length && asc[i] - end <= READ_GAP_ && asc[i] - start < READ_BLOCK_) { end = asc[i]; i++; }
    sheet.getRange(start, 1, end - start + 1, h.cols.length).getValues().forEach(function (v, k) { at[start + k] = v; });
  }
  return nums.map(function (r) { return rowToObj_(name, h, at[r], r); });
}

function ensureRows_(sheet, needLastRow, name) {
  var max = sheet.getMaxRows();
  if (needLastRow > max) {
    var add = needLastRow - max + 500;
    sheet.insertRowsAfter(max, add);
    applyColumnFormats_(sheet, name, max + 1, add);
  }
}

/** Xóa n dòng liền nhau từ dòng start (dưới khóa ghi). Sheets không cho xóa hết mọi dòng dưới tiêu đề: thiếu dòng trống thì thêm trước */
function deleteRowBlock_(name, start, n) {
  if (!(n > 0)) return;
  var sheet = sh_(name);
  if (sheet.getMaxRows() - n < 2) ensureRows_(sheet, sheet.getMaxRows() + 1, name);
  sheet.deleteRows(start, n);
}

/** Thêm dòng ở cuối; trả số dòng đầu tiên */
function insertRows_(name, objs) {
  if (!objs.length) return 0;
  var sheet = sh_(name);
  var h = hdr_(name);
  var start = sheet.getLastRow() + 1;
  ensureRows_(sheet, start + objs.length - 1, name);
  var values = objs.map(function (o) { return objToRow_(name, h, o); });
  sheet.getRange(start, 1, values.length, h.cols.length).setValues(values);
  objs.forEach(function (o, i) { o.__row = start + i; });
  return start;
}

/** Ghi đè cả dòng */
function writeRow_(name, rowNum, obj) {
  var h = hdr_(name);
  sh_(name).getRange(rowNum, 1, 1, h.cols.length).setValues([objToRow_(name, h, obj)]);
}

/** Ghi nhiều dòng liền nhau từ dòng start, một lượt gọi Sheets */
function writeRowBlock_(name, start, objs) {
  if (objs.length === 1) { writeRow_(name, start, objs[0]); return; }
  var h = hdr_(name);
  sh_(name).getRange(start, 1, objs.length, h.cols.length).setValues(objs.map(function (o) { return objToRow_(name, h, o); }));
}

/** Ghi một vài ô của một dòng */
function writeCells_(name, rowNum, partial) {
  var h = hdr_(name);
  var types = sheetSchema_(name).types;
  var sheet = sh_(name);
  Object.keys(partial).forEach(function (c) {
    if (c === '__row') return;
    var ci = h.idx[c];
    if (ci === undefined) throw new Error('Unknown column ' + name + '.' + c);
    sheet.getRange(rowNum, ci + 1).setValue(toCell_(types[c] || 'STRING', partial[c]));
  });
}

/**
 * Xóa hẳn các dòng có ô `col` thuộc `values` (đọc một-hai cột, xóa từng khối dòng liền nhau từ dưới lên).
 * Dùng dưới khóa ghi. Trả số dòng đã xóa.
 */
function deleteWhere_(name, col, values) {
  if (!values || !values.length) return 0;
  var sheet = sh_(name);
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var h = hdr_(name);
  var ci = h.idx[col], ki = h.idx[sheetSchema_(name).key];
  if (ci === undefined) throw new Error('Unknown column ' + name + '.' + col);
  var want = {};
  values.forEach(function (v) { want[String(v)] = true; });
  var vals = sheet.getRange(2, ci + 1, last - 1, 1).getValues();
  var keys = ci === ki ? vals : sheet.getRange(2, ki + 1, last - 1, 1).getValues();
  var blocks = [];
  for (var i = 0; i < vals.length; i++) {
    var k = keys[i][0];
    if (k === '' || k === null || !want[String(vals[i][0])]) continue;
    var b = blocks[blocks.length - 1], rn = i + 2;
    if (b && rn === b.end + 1) b.end = rn; else blocks.push({ start: rn, end: rn });
  }
  if (!blocks.length) return 0;
  // Sheets không cho xóa hết mọi dòng dưới tiêu đề: luôn để lại dòng trống ở cuối
  if (sheet.getMaxRows() <= last) ensureRows_(sheet, last + 1, name);
  var n = 0;
  for (var j = blocks.length - 1; j >= 0; j--) {
    sheet.deleteRows(blocks[j].start, blocks[j].end - blocks[j].start + 1);
    n += blocks[j].end - blocks[j].start + 1;
  }
  return n;
}

/** Đọc vài cột của mọi dòng có khóa (nhẹ hơn readRows_ với bảng có cột JSON lớn như Runs). Trả [{__row, cột…}] */
function readCols_(name, cols) {
  var sheet = sh_(name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var h = hdr_(name);
  var types = sheetSchema_(name).types;
  var key = sheetSchema_(name).key;
  var list = [key].concat(cols.filter(function (c) { return c !== key; }));
  var data = {};
  list.forEach(function (c) {
    var ci = h.idx[c];
    data[c] = ci === undefined ? null : sheet.getRange(2, ci + 1, last - 1, 1).getValues();
  });
  var out = [];
  for (var i = 0; i < last - 1; i++) {
    var kv = data[key][i][0];
    if (kv === '' || kv === null) continue;
    var o = { __row: i + 2 };
    list.forEach(function (c) { o[c] = data[c] ? fromCell_(types[c] || 'STRING', data[c][i][0]) : null; });
    out.push(o);
  }
  return out;
}

/** Định dạng ô Văn bản cho cột ID/CODE/DATE/DATETIME/JSON/STRING/ENUM (3.1) ở các dòng mới thêm */
function applyColumnFormats_(sheet, name, fromRow, numRows) {
  var types = sheetSchema_(name).types;
  var n = sheet.getLastColumn();
  var header = n > 0 ? sheet.getRange(1, 1, 1, n).getValues()[0] : [];
  header.forEach(function (c, i) {
    var t = types[String(c)] || 'STRING';
    if (TEXT_FORMAT_TYPES_[t]) sheet.getRange(fromRow, i + 1, numRows, 1).setNumberFormat('@');
  });
}

/* ---------------- SystemState ---------------- */

function parseStateValue_(type, v) {
  var s = v === null || v === undefined ? '' : String(v);
  if (type === 'INT' || type === 'NUMBER') return s === '' ? 0 : Number(s);
  if (type === 'BOOL') return s === 'true' || s === 'TRUE';
  if (type === 'JSON') { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  if (v instanceof Date) return isoVN_(v);
  return s;
}

function stateValueToCell_(type, v) {
  if (type === 'JSON') return JSON.stringify(v);
  if (type === 'BOOL') return v ? 'true' : 'false';
  return v === null || v === undefined ? '' : String(v);
}

/** Đọc SystemState (đọc thẳng Sheet; dùng dưới khóa ghi) */
function readState_() {
  var rows = readRows_('SystemState');
  var st = { map: {}, rows: {} };
  rows.forEach(function (r) {
    st.map[r.state_key] = parseStateValue_(r.value_type, r.value);
    st.rows[r.state_key] = { row: r.__row, type: r.value_type };
  });
  return st;
}

function stateGet_(st, key, def) {
  return Object.prototype.hasOwnProperty.call(st.map, key) ? st.map[key] : def;
}

/**
 * Ghi nhiều khóa SystemState; khóa mới thêm dòng. updates: {key: [type, value]}. sync_revision (mốc chung) luôn ghi sau cùng: máy khác hỏi
 * thay đổi đúng lúc này mà thấy mốc chung đã nâng, mốc bảng (table_rev) thì chưa, sẽ nhảy qua các dòng vừa ghi và không bao giờ hỏi lại (d4.56).
 */
function stateWrite_(st, updates, by) {
  if (updates.sync_revision && st.rows.sync_revision && Object.keys(updates).length > 1) {
    var rest = {};
    Object.keys(updates).forEach(function (k) { if (k !== 'sync_revision') rest[k] = updates[k]; });
    stateWrite_(st, rest, by);
    stateWrite_(st, { sync_revision: updates.sync_revision }, by);
    return;
  }
  var nowIso = isoVN_(now_());
  var inserts = [];
  Object.keys(updates).forEach(function (k) {
    var type = updates[k][0], val = updates[k][1];
    if (st.rows[k]) {
      writeCells_('SystemState', st.rows[k].row, { value: stateValueToCell_(type, val), updated_at: nowIso, updated_by: by || SYSTEM_USER });
    } else {
      inserts.push({ state_key: k, value: stateValueToCell_(type, val), value_type: type, updated_at: nowIso, updated_by: by || SYSTEM_USER });
    }
    st.map[k] = val;
  });
  if (inserts.length) {
    insertRows_('SystemState', inserts);
    inserts.forEach(function (o) { st.rows[o.state_key] = { row: o.__row, type: o.value_type }; });
  }
}

/** SystemState qua cache `sys:state` (TTL 60 giây, 3.7) */
function sysStateCached_() {
  var c = cache_().get('sys:state');
  if (c) return JSON.parse(c);
  var st = readState_().map;
  var small = {
    perm_version: st.perm_version || 1,
    login_paused_until: st.login_paused_until || '',
    mt_paused_until: st.mt_paused_until || '',
    last_reset_at: st.last_reset_at || '',
    last_restore_at: st.last_restore_at || '',
    restored_backup_at: st.restored_backup_at || '',
    schema_version: st.schema_version || ''
  };
  cache_().put('sys:state', JSON.stringify(small), 60);
  return small;
}

/** ScriptProperties không bí mật qua cache `sys:props` (TTL 30 giây) */
function sysProps_() {
  var c = cache_().get('sys:props');
  if (c) return JSON.parse(c);
  var props = {
    dataset_epoch: prop_('DATASET_EPOCH') || '',
    maintenance_mode: prop_('MAINTENANCE_MODE') === 'true',
    env: envName_()
  };
  cache_().put('sys:props', JSON.stringify(props), 30);
  return props;
}

/* ---------------- Settings ---------------- */

function parseSetting_(type, v) {
  if (type === 'INT' || type === 'NUMBER') return v === '' ? null : Number(v);
  if (type === 'BOOL') return String(v) === 'true' || String(v) === 'TRUE' || v === true;
  if (type === 'JSON') { try { return JSON.parse(String(v)); } catch (e) { return null; } }
  return String(v);
}

/** Settings: Sheet → cache 60 giây; thiếu khóa thì lấy mặc định */
function settings_() {
  if (DB_.settings) return DB_.settings;
  var c = cache_().get('cfg:settings');
  var map;
  if (c) {
    map = JSON.parse(c);
  } else {
    map = {};
    SETTINGS_DEFAULTS.forEach(function (d) { map[d[0]] = d[2]; });
    try {
      readRows_('Settings').forEach(function (r) { map[r.setting_key] = parseSetting_(r.value_type, r.value); });
    } catch (e) {
      // trước setup: dùng mặc định
    }
    cache_().put('cfg:settings', JSON.stringify(map), 60);
  }
  DB_.settings = map;
  return map;
}

function setting_(key) {
  var m = settings_();
  if (Object.prototype.hasOwnProperty.call(m, key)) return m[key];
  for (var i = 0; i < SETTINGS_DEFAULTS.length; i++) if (SETTINGS_DEFAULTS[i][0] === key) return SETTINGS_DEFAULTS[i][2];
  return null;
}
