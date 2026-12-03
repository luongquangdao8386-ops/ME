/* 33_import_d3: Mẫu Excel Đợt 3 — phụ lục 1.5 mục 6.9.2 ("Excel: mẫu … panels, circuits, circuit_loads, metadata bản vẽ"), 1.4 §11.2.
 * circuits: panels, circuits, circuit_loads, circuit_drawings (liên kết https; chờ duyệt như bản vẽ tải lên trong app).
 * d4.46 (Tách điện nước – Phiên 2): bỏ mẫu meters (đồng hồ + chỉ số) và utility_tariffs (biểu giá) — điện nước chuyển sang app Checksheet;
 * lô cũ của hai mẫu này còn dở thì không ghi tiếp được (không còn mẫu). */

IMPORT_TEMPLATES_.circuits = { module: 'circuits', dot: 3, sheets: [
  { name: 'panels', table: 'Panels', entity: 'PANEL', id: 'panel_id', code: 'panel_code', cols: [
    ic_('panel_id', 'id', 'ID (trống = thêm mới)', 'ID（空=新增）'),
    ic_('row_key', 'key', 'Khóa dòng (để sheet lộ, phụ tải tham chiếu tủ mới)', '行键（供回路、负载表引用新配电柜）'),
    ic_('panel_code', 'code', 'Mã tủ (trống = tự cấp)', '配电柜编号（空=自动）'),
    ic_('name_vi', 'text', 'Tên tiếng Việt', '越南语名称', { pair: 'name', max: 200 }), ic_('name_zh', 'text', 'Tên tiếng Trung', '中文名称', { pair: 'name', max: 200 }),
    ic_('panel_type', 'enum', 'Loại tủ', '配电柜类型', { req: 'add', options: PANEL_TYPES_ }),
    ic_('equipment_code', 'ref', 'Mã thiết bị của tủ (hồ sơ dùng chung)', '配电柜对应设备编号（共用档案）', { ref: 'Equipment', to: 'equipment_id', upper: 1 }),
    ic_('location_code', 'ref', 'Mã khu vực (có thiết bị thì theo thiết bị)', '区域编号（有设备时以设备为准）', { ref: 'Locations', to: 'location_id' }),
    ic_('supply_voltage', 'num', 'Điện áp (V)', '电压（V）'), ic_('rated_current', 'num', 'Dòng định mức (A)', '额定电流（A）'),
    ic_('status', 'enum', 'Trạng thái', '状态', { options: CIRCUIT_STATUS_ }),
    ic_('note_vi', 'text', 'Ghi chú (Việt)', '备注（越）', { pair: 'note', opt: 1, max: 500 }), ic_('note_zh', 'text', 'Ghi chú (Trung)', '备注（中）', { pair: 'note', opt: 1, max: 500 }),
    ic_('record_version', 'ver', 'Phiên bản bản ghi', '记录版本')] },
  { name: 'circuits', table: 'Circuits', entity: 'CIRCUIT', id: 'circuit_id', code: 'circuit_code', cols: [
    ic_('circuit_id', 'id', 'ID (trống = thêm mới)', 'ID（空=新增）'),
    ic_('row_key', 'key', 'Khóa dòng (để lộ con, phụ tải tham chiếu lộ mới)', '行键（供下级回路、负载引用新回路）'),
    ic_('circuit_code', 'code', 'Mã lộ (trống = tự cấp)', '回路编号（空=自动）'),
    ic_('panel_key', 'ref', 'Tủ cha (mã tủ hoặc khóa dòng)', '所属配电柜（编号或行键）', { req: 'add', ref: 'Panels', to: 'panel_id', fileSheet: 'panels', upper: 1 }),
    ic_('upstream_circuit_key', 'ref', 'Lộ cấp trên (mã hoặc khóa dòng)', '上级回路（编号或行键）', { ref: 'Circuits', to: 'upstream_circuit_id', self: 1, upper: 1 }),
    ic_('supply_role', 'enum', 'Vai trò nguồn (PRIMARY = chính, BACKUP = dự phòng)', '供电角色（PRIMARY=主，BACKUP=备用）', { options: SUPPLY_ROLES_ }),
    ic_('name_vi', 'text', 'Tên tiếng Việt', '越南语名称', { pair: 'name', max: 200 }), ic_('name_zh', 'text', 'Tên tiếng Trung', '中文名称', { pair: 'name', max: 200 }),
    ic_('phases', 'int', 'Số pha', '相数'), ic_('voltage', 'num', 'Điện áp (V)', '电压（V）'),
    ic_('breaker_model', 'text', 'Thiết bị bảo vệ', '保护装置型号', { max: 120, keep: 1 }), ic_('breaker_rating_a', 'num', 'Dòng bảo vệ (A)', '保护电流（A）'),
    ic_('protection_setting', 'text', 'Chỉnh định bảo vệ', '保护整定值', { max: 120, keep: 1 }),
    ic_('cable_type', 'text', 'Loại cáp', '电缆型号', { max: 120, keep: 1 }), ic_('cable_section_mm2', 'text', 'Tiết diện cáp (mm²)', '电缆截面（mm²）', { max: 120, keep: 1 }),
    ic_('cable_length_m', 'num', 'Chiều dài cáp (m)', '电缆长度（m）'),
    ic_('route_vi', 'text', 'Đường đi (Việt)', '走向（越）', { pair: 'route', opt: 1, max: 500 }), ic_('route_zh', 'text', 'Đường đi (Trung)', '走向（中）', { pair: 'route', opt: 1, max: 500 }),
    ic_('status', 'enum', 'Trạng thái', '状态', { options: CIRCUIT_STATUS_ }),
    ic_('note_vi', 'text', 'Ghi chú (Việt)', '备注（越）', { pair: 'note', opt: 1, max: 500 }), ic_('note_zh', 'text', 'Ghi chú (Trung)', '备注（中）', { pair: 'note', opt: 1, max: 500 }),
    ic_('record_version', 'ver', 'Phiên bản bản ghi', '记录版本')] },
  { name: 'circuit_loads', table: 'CircuitLoads', entity: 'CIRCUIT_LOAD', id: 'load_link_id', cols: [
    ic_('load_link_id', 'id', 'ID (trống = thêm mới)', 'ID（空=新增）'),
    ic_('circuit_key', 'ref', 'Lộ (mã hoặc khóa dòng)', '回路（编号或行键）', { req: 1, ref: 'Circuits', to: 'circuit_id', fileSheet: 'circuits', fixed: 1, upper: 1 }),
    ic_('equipment_code', 'ref', 'Thiết bị nhận điện (mã)', '受电设备（编号）', { ref: 'Equipment', to: 'equipment_id', upper: 1 }),
    ic_('downstream_panel_key', 'ref', 'Hoặc tủ nhận nguồn (mã tủ hoặc khóa dòng)', '或受电配电柜（编号或行键）', { ref: 'Panels', to: 'downstream_panel_id', fileSheet: 'panels', upper: 1 }),
    ic_('supply_role', 'enum', 'Vai trò nguồn (PRIMARY = chính, BACKUP = dự phòng)', '供电角色（PRIMARY=主，BACKUP=备用）', { options: SUPPLY_ROLES_ }),
    ic_('rated_load_kw', 'num', 'Công suất điện (kW)', '电功率（kW）'),
    ic_('note_vi', 'text', 'Ghi chú (Việt)', '备注（越）', { pair: 'note', opt: 1, max: 500 }), ic_('note_zh', 'text', 'Ghi chú (Trung)', '备注（中）', { pair: 'note', opt: 1, max: 500 }),
    ic_('record_version', 'ver', 'Phiên bản bản ghi', '记录版本')] },
  { name: 'circuit_drawings', table: 'Documents', entity: 'DOCUMENT', id: 'document_id', addOnly: true, exportEmpty: true, cols: [
    ic_('document_id', 'id', 'ID (để trống)', 'ID（留空）'),
    ic_('panel_key', 'ref', 'Bản vẽ của tủ (mã tủ hoặc khóa dòng)', '配电柜图纸（编号或行键）', { ref: 'Panels', to: 'panel_id', fileSheet: 'panels', upper: 1 }),
    ic_('circuit_key', 'ref', 'Hoặc của lộ (mã lộ hoặc khóa dòng)', '或回路图纸（编号或行键）', { ref: 'Circuits', to: 'circuit_id', fileSheet: 'circuits', upper: 1 }),
    ic_('title_vi', 'text', 'Tên bản vẽ (Việt)', '图纸名称（越）', { pair: 'title', max: 200 }), ic_('title_zh', 'text', 'Tên bản vẽ (Trung)', '图纸名称（中）', { pair: 'title', max: 200 }),
    ic_('external_url', 'text', 'Liên kết bản vẽ (https://…)', '图纸链接（https://…）', { req: 1, max: 2000, keep: 1 }),
    ic_('document_date', 'date', 'Ngày bản vẽ', '图纸日期')] }] };

REF_CODE_COL_.Panels = 'panel_code';
REF_CODE_COL_.Circuits = 'circuit_code';

/** Danh mục mã thêm trong mẫu: tủ, lộ (mã · tên) */
function importTemplateListsD3_(t, addList) {
  var pick = function (sheet, code) {
    return readRows_(sheet).filter(function (r) { return !r.archived_at && r.active !== false; }).map(function (r) { return [r[code], r.name_vi || r.name_zh]; })
      .sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
  };
  if (t.module === 'circuits') { addList('panels', pick('Panels', 'panel_code')); addList('circuits', pick('Circuits', 'circuit_code')); }
}

/** Mẫu cần quyền riêng ngoài cờ Nhập của module (t.requires / t.exportRequires; từ d4.46 không mẫu nào dùng — giữ cho mẫu sau) */
function assertImportTemplateUse_(ctx, t, forExport) {
  var a = forExport ? (t.exportRequires || t.requires) : t.requires;
  if (a && !can_(ctx, a, { module: t.module })) throw apiError_('FORBIDDEN');
}

function numOk_(v, min, max) { return v === undefined || v === '' || (Number(v) >= min && Number(v) <= max); }

/** Kiểm thêm theo dòng (lượt 2, đã có tham chiếu). st: trạng thái dùng chung của cả lô */
function importRowCheckD3_(x, st) {
  if (!x.sh) return;
  var v = x.vals, cur = x.cur || {};
  switch (x.sh.table) {
    case 'Panels':
      ['supply_voltage', 'rated_current'].forEach(function (f) { if (!numOk_(v[f], 0, 1e9)) x.errs.push([f, 'INVALID_VALUE']); });
      break;
    case 'Circuits':
      if (v.phases !== undefined && v.phases !== '' && [1, 2, 3].indexOf(Number(v.phases)) < 0) x.errs.push(['phases', 'INVALID_VALUE']);
      ['voltage', 'breaker_rating_a', 'cable_length_m'].forEach(function (f) { if (!numOk_(v[f], 0, 1e9)) x.errs.push([f, 'INVALID_VALUE']); });
      break;
    case 'CircuitLoads': {
      if (!numOk_(v.rated_load_kw, 0, 1e9)) x.errs.push(['rated_load_kw', 'INVALID_VALUE']);
      var eq = x.refs.equipment_id !== undefined ? x.refs.equipment_id : cur.equipment_id;
      var dp = x.refs.downstream_panel_id !== undefined ? x.refs.downstream_panel_id : cur.downstream_panel_id;
      if (!!eq === !!dp && !x.errs.some(function (e) { return e[0] === 'equipment_code' || e[0] === 'downstream_panel_key'; })) x.errs.push(['equipment_code', 'LOAD_TARGET_ONE']);
      break;
    }
    case 'Documents':
      if (!!x.refs.panel_id === !!x.refs.circuit_id && !x.errs.some(function (e) { return e[0] === 'panel_key' || e[0] === 'circuit_key'; })) x.errs.push(['panel_key', 'DRAWING_TARGET_ONE']);
      if (v.external_url && !/^https:\/\/[^\s<>"]{3,2000}$/.test(String(v.external_url))) x.errs.push(['external_url', 'URL_INVALID']);
      break;
  }
}

/** Người chạy thao tác của dòng: người nhập nếu có quyền đó (người tải bản vẽ), không thì người commit */
function importActor_(ctx, importer, action, module) {
  if (!importer || importer.user_id === ctx.user.user_id) return null;
  var sub = { user: importer, req: { payload: {} } };
  try { return can_(sub, action, { module: module }) ? importer : null; } catch (e) { return null; }
}

/** Ghi một dòng của mẫu Đợt 3; undefined = không phải bảng Đợt 3 */
function commitImportRowD3_(ctx, b, sh, r, importer, run, p, ev, add) {
  switch (sh.table) {
    case 'Panels': p.entity = 'PANEL'; return run('circuit.edit', p, r.import_row_id, ev);
    case 'Circuits': p.entity = 'CIRCUIT'; return run('circuit.edit', p, r.import_row_id, ev);
    case 'CircuitLoads': p.entity = 'LOAD'; if (!add) delete p.circuit_id; return run('circuit.edit', p, r.import_row_id, ev);
    case 'Documents': {
      var q = {
        document_id: r.entity_id, entity_type: p.panel_id ? 'PANEL' : 'CIRCUIT', entity_id: p.panel_id || p.circuit_id,
        external_url: p.external_url, title_vi: p.title_vi, title_zh: p.title_zh, document_date: p.document_date
      };
      return run('circuit.drawing.upload', q, r.import_row_id, 0, importActor_(ctx, importer, 'circuit.drawing.upload', 'circuits'));
    }
  }
  return undefined;
}
