/* 10b_equipment_bulk: thêm nhiều thiết bị một lượt (người dùng yêu cầu 09/12/2026: "điền bảng rồi lưu một lần, lưu từng máy chờ rất
 * mất thời gian"). equipment.createMany ghi tối đa 50 thiết bị trong MỘT thao tác (một lượt gọi Apps Script, một lần khóa ghi): mỗi
 * máy vẫn một hồ sơ riêng (mã TB, tem QR, nhật ký như equipment.create). Lỗi theo dòng (row = vị trí trong items) → không ghi máy nào,
 * app tô đúng dòng. Dịch tên: dùng chung một hạn giờ cho cả lượt; hết giờ thì để PENDING (dịch nền mỗi 3 giờ / nút Dịch lại). */

var EQUIPMENT_BULK_MAX_ = 50;

/**
 * equipment.createMany {items: [{equipment_id, name_vi, name_zh, equipment_code?, category_id, location_id, vendor_id, manufacturer,
 * model, serial, manufacture_year, in_service_year, install_date, warranty_end, status, criticality, strict_safety, registration_no,
 * owner_user_id}]} — expected_version 0. Trả {items: [{equipment_id, display_code, qr_key, record_version}]}.
 */
function equipmentCreateMany_(ctx) {
  var p = ctx.req.payload || {};
  var items = Array.isArray(p.items) ? p.items : [];
  var errs = [];
  if (!items.length) errs.push(fieldError_('items', 'REQUIRED'));
  else if (items.length > EQUIPMENT_BULK_MAX_) errs.push(fieldError_('items', 'BULK_TOO_LARGE'));
  if (Number(ctx.req.expected_version || 0) !== 0) errs.push(fieldError_('expected_version', 'INVALID_VALUE'));
  if (errs.length) throw validationError_(errs);
  var seenId = {}, seenCode = {};
  items.forEach(function (it, i) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) { errs.push(fieldError_('items', 'INVALID_VALUE', i)); items[i] = {}; return; }
    if (!isUuidV4_(it.equipment_id) || seenId[it.equipment_id]) errs.push(fieldError_('equipment_id', 'ID_INVALID', i));
    seenId[it.equipment_id] = true;
    var e1 = [];
    requireOneLang_(e1, it, null, 'name');
    equipmentFieldsNorm_(it);
    validateEquipmentFields_(it, e1);
    if (it.status === 'RETIRED') e1.push(fieldError_('status', 'INVALID_VALUE'));
    var code = trimStr_(it.equipment_code).toUpperCase();
    if (code) {
      if (!MANUAL_CODE_RE_.test(code)) e1.push(fieldError_('equipment_code', 'CODE_INVALID'));
      else if (seenCode[code]) e1.push(fieldError_('equipment_code', 'CODE_DUPLICATE'));
      seenCode[code] = true;
      it.equipment_code = code;
    } else delete it.equipment_code;
    e1.forEach(function (e) { e.row = i; errs.push(e); });
  });
  if (errs.length) throw validationError_(errs);

  // Dịch ngoài khóa ghi, chung một hạn giờ cho cả lượt (tên trùng nhau trúng bộ đệm dịch)
  var budgetEnd = now_().getTime() + Math.max(4, Number(setting_('mt_sync_budget_seconds')) || 4) * 2000;
  var trs = [];
  var deferBefore = MT_DEFER_;
  try {
    items.forEach(function (it) {
      if (now_().getTime() > budgetEnd) MT_DEFER_ = true;
      trs.push(applyTranslations_('Equipment', ['name'], it, null));
    });
  } finally { MT_DEFER_ = deferBefore; }

  return executeWrite_(ctx, {
    entity_type: 'EQUIPMENT', entity_id: items[0].equipment_id,
    build: function (st) {
      var e2 = [];
      var existsId = {}, existsCode = {};
      readRows_('Equipment').forEach(function (e) { existsId[e.equipment_id] = true; existsCode[String(e.equipment_code).toUpperCase()] = true; });
      items.forEach(function (it, i) {
        var one = [];
        if (existsId[it.equipment_id]) one.push(fieldError_('equipment_id', 'ID_EXISTS'));
        if (it.equipment_code && existsCode[it.equipment_code]) one.push(fieldError_('equipment_code', 'CODE_DUPLICATE'));
        assertRefs_(it, one);
        one.forEach(function (e) { e.row = i; e2.push(e); });
      });
      if (e2.length) throw validationError_(e2);
      var su = {}, writes = [], out = [], codes = [];
      var used = {};
      items.forEach(function (it) { if (it.equipment_code) used[it.equipment_code] = true; });
      items.forEach(function (it, i) {
        var code = it.equipment_code;
        if (!code) {
          // Mã tự cấp không được trùng mã nhập tay của dòng khác trong cùng lượt (chưa có trên sheet)
          for (var g = 0; g < 1000; g++) { code = allocCode_(st, su, 'EQUIPMENT', null, null); if (!used[code]) break; }
          used[code] = true;
        }
        var tr = trs[i];
        var row = { equipment_id: it.equipment_id, equipment_code: code, name_vi: tr.values.name_vi, name_zh: tr.values.name_zh, i18n_meta: tr.meta };
        EQUIPMENT_FIELDS_.forEach(function (f) { row[f] = it[f] !== undefined ? it[f] : ''; });
        if (!row.status) row.status = 'RUNNING';
        if (row.manufacture_year !== '' && row.manufacture_year !== null) row.manufacture_year = Number(row.manufacture_year);
        if (releasedDot_() >= 7) row.strict_safety = row.strict_safety === true;
        else EQUIPMENT_FIELDS_D7_.forEach(function (f) { delete row[f]; });
        cNew_(ctx, row);
        var qrKey = allocQrKey_();
        writes.push({ sheet: 'Equipment', mode: 'insert', row: row });
        writes.push({ sheet: 'QrRegistry', mode: 'insert', row: qrRow_(qrKey, 'EQUIPMENT', it.equipment_id, code, row.name_vi, row.name_zh) });
        out.push({ equipment_id: it.equipment_id, display_code: code, qr_key: qrKey, record_version: 1 });
        codes.push(code);
      });
      return {
        writes: writes, state: su,
        result: { entity_type: 'EQUIPMENT', items: out },
        record_version: 1,
        audit: { entity_type: 'EQUIPMENT', entity_id: items[0].equipment_id, before_json: null,
          after_json: { count: out.length, equipment_codes: codes } }
      };
    }
  });
}
