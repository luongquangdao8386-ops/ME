/* =====================================================================
 * M&E · 机电管理 — máy chủ Google Apps Script
 * 00_config: hằng số, Settings mặc định, khóa SystemState
 * (phụ lục 1.5 mục 3.14, 3.15)
 * ===================================================================== */

var APP_ID = 'ME';
var SERVER_VERSION = '1.0.0-d4.70';
var API_CONTRACT_VERSION = '1.0';
var SCHEMA_VERSION = '1.5.9';  // 1.5.0 = Đợt 1; 1.5.2 = thêm 10 sheet Đợt 2; 1.5.3 = thêm 10 sheet Đợt 3; 1.5.4 = thêm ResetRuns, ResetFiles (Đợt 4);
                               // 1.5.5 = kế hoạch năm: MaintenancePlans.plan_group_id + sheet AnnualPlans ("đợt" 5, d4.18);
                               // 1.5.6 = mã biểu ISO của mẫu checklist: ChecklistTemplates.form_code ("đợt" 6, d4.35);
                               // 1.5.7 = cột biểu ISO 02-01/06-05: Equipment.in_service_year, strict_safety, registration_no ("đợt" 7, d4.37);
                               // 1.5.8 = bỏ 5 sheet điện nước + xóa dữ liệu thử điện nước (Tách điện nước – Phiên 4, d4.48; vẫn "đợt" 7)
                               // 1.5.9 = kế hoạch theo ngày KH năm: MaintenancePlans.plan_dates ("đợt" 8, d4.54)
var TZ = 'Asia/Ho_Chi_Minh';
var TZ_OFFSET_MIN = 7 * 60; // Việt Nam không có giờ mùa hè
var RELEASED_DOT = 8;       // đợt đang phát hành (5 = kế hoạch bảo trì năm theo nhóm + duyệt, 29/10/2026; 6 = mã biểu ISO của checklist, 11/11/2026;
                            // 7 = năm đưa vào sử dụng / thiết bị nghiêm ngặt / số đăng ký của thiết bị, 14/11/2026;
                            // 8 = kế hoạch bảo trì theo ngày KH năm + cửa đọc feed.maintenance cho Checksheet, 16/12/2026)

/** schema_version của dữ liệu → đợt dữ liệu đã có đủ sheet (migrateSchema ghi schema_version) */
var SCHEMA_DOTS_ = { '1.5.0': 1, '1.5.1': 1, '1.5.2': 2, '1.5.3': 3, '1.5.4': 4, '1.5.5': 5, '1.5.6': 6, '1.5.7': 7, '1.5.8': 7, '1.5.9': 8 };
var NAME_PREFIX = 'ME_';    // tên spreadsheet, thư mục Drive

/** Bản ghi do máy chủ tạo thay mặt hệ thống (dịch nền, trigger). */
var SYSTEM_USER = 'SYSTEM';

/**
 * d4.35: bảng ánh xạ mã biểu ISO → nguồn "ngày có hồ sơ" cho cửa đọc feed.isoEvidence của app ISO (HUONG_DAN Phần K repo ISO).
 * Nguồn (42_iso_feed.js ISO_SOURCES_): EQUIPMENT_EDIT, PLAN_EDIT, ANNUAL_PLAN, WO_ACCEPTED, REPAIR_REPORTED, REPAIR_COMPLETED,
 * REPAIR_DOWNTIME, CONTRACT_SERVICE, INSPECTION[:loại], MATERIAL_EDIT, REPORT_SAVED[:mã mẫu]. (METER_READING bỏ ở d4.46 — điện nước
 * chuyển sang app Checksheet; BM-CĐ-08-01 không còn dòng mặc định.)
 * Checklist có mã biểu riêng (BM-CĐ-03-03a…i, 07-08, 07-09) tự tính theo mã của checklist, không cần dòng ở đây.
 */
var ISO_FORM_MAP_DEFAULT_ = {
  'BM-CĐ-02-01': 'EQUIPMENT_EDIT', 'BM-CĐ-02-02': 'EQUIPMENT_EDIT',
  'BM-CĐ-03-01': 'PLAN_EDIT', 'BM-CĐ-03-02': 'PLAN_EDIT',
  'BM-CĐ-03-03': 'WO_ACCEPTED',
  'BM-CĐ-04-01': 'REPAIR_REPORTED', 'BM-CĐ-04-02': 'REPAIR_COMPLETED', 'BM-CĐ-04-03': 'REPAIR_COMPLETED',
  'BM-CĐ-05-06': 'CONTRACT_SERVICE', 'BM-CĐ-06-05': 'INSPECTION',
  'BM-CĐ-05-01': 'MATERIAL_EDIT', 'BM-CĐ-06-01': 'INSPECTION:Hiệu chuẩn,校准',
  'BM-CĐ-09-09': 'INSPECTION:Dụng cụ an toàn,安全工器具', 'BM-CĐ-14-01': 'REPORT_SAVED:RPT_MAINTENANCE,RPT_REPAIRS'
};

/**
 * Settings mặc định — 50 khóa (3.14; thêm doc_mobile_upload_max_bytes sau PoC).
 * [khóa, kiểu, mặc định, gửi xuống client, đợt, mô tả Việt, mô tả Trung]
 */
var SETTINGS_DEFAULTS = [
  ['session_days', 'INT', 30, true, 1, 'Số ngày của phiên đăng nhập', '登录会话天数'],
  ['session_warn_days', 'INT', 3, true, 1, 'Cảnh báo trước khi phiên hết hạn (ngày)', '会话到期前提醒天数'],
  ['change_pin_session_minutes', 'INT', 10, false, 1, 'Hạn phiên đổi PIN (phút)', '修改PIN会话时限（分钟）'],
  ['reauth_window_minutes', 'INT', 5, true, 1, 'Hạn của lần nhập lại PIN (phút)', '重新输入PIN有效时间（分钟）'],
  ['temp_pin_hours', 'INT', 72, false, 1, 'Hạn PIN tạm (giờ)', '临时PIN有效期（小时）'],
  ['max_sessions_per_user', 'INT', 10, false, 1, 'Số phiên tối đa mỗi người', '每人最多会话数'],
  ['login_fail_limit', 'INT', 5, false, 1, 'Số lần sai PIN trước khi khóa', '锁定前允许输错PIN次数'],
  ['login_fail_window_minutes', 'INT', 15, false, 1, 'Cửa sổ đếm lần sai (phút)', '输错计数时间窗（分钟）'],
  ['login_lock_minutes', 'INT', 15, false, 1, 'Thời gian khóa (phút)', '锁定时长（分钟）'],
  ['login_global_fail_limit', 'INT', 30, false, 1, 'Số lần sai toàn hệ thống trước khi tạm dừng', '全系统暂停登录前的输错次数'],
  ['login_global_window_minutes', 'INT', 10, false, 1, 'Cửa sổ đếm sai toàn hệ thống (phút)', '全系统输错计数时间窗（分钟）'],
  ['login_global_pause_minutes', 'INT', 10, false, 1, 'Thời gian tạm dừng đăng nhập (phút)', '暂停登录时长（分钟）'],
  ['auth_attempts_retention_days', 'INT', 90, false, 1, 'Số ngày giữ nhật ký đăng nhập', '登录记录保留天数'],
  ['offline_unlock_attempts', 'INT', 5, true, 1, 'Số lần mở khóa ngoại tuyến sai trước khi khóa', '离线解锁锁定前允许输错次数'],
  ['offline_lock_minutes', 'INT', 15, true, 1, 'Thời gian khóa mở khóa ngoại tuyến (phút)', '离线解锁锁定时长（分钟）'],
  ['offline_max_lockouts', 'INT', 3, true, 1, 'Số lần bị khóa liên tiếp trước khi xóa dữ liệu đăng nhập trên máy', '连续锁定次数上限（超出则清除本机登录数据）'],
  ['offline_pbkdf2_iterations', 'INT', 200000, true, 1, 'Số vòng PBKDF2 cho mở khóa ngoại tuyến', '离线解锁PBKDF2迭代次数'],
  ['offline_probe_seconds', 'INT', 12, true, 1, 'Thời gian chờ máy chủ khi mở app (giây)', '打开应用时等待服务器时间（秒）'], // P-17: mở app 3–8,4 giây
  ['machine_translation_enabled', 'BOOL', true, false, 1, 'Bật dịch máy', '启用机器翻译'],
  ['mt_chunk_chars', 'INT', 1000, false, 1, 'Độ dài tối đa mỗi đoạn dịch', '每段翻译最大字符数'],
  ['mt_max_fields_per_request', 'INT', 20, false, 1, 'Số trường dịch tối đa mỗi lần lưu', '每次保存最多翻译字段数'],
  ['mt_sync_budget_seconds', 'INT', 4, false, 1, 'Thời gian dịch tối đa khi lưu (giây)', '保存时翻译最长时间（秒）'],
  ['mt_daily_budget', 'INT', 3000, false, 1, 'Số lượt dịch tối đa mỗi ngày', '每日最多翻译次数'],
  ['lead_days', 'INT', 40, true, 1, 'Số ngày nhắc trước hạn', '到期前提醒天数'],
  ['email_stages', 'STRING', '40,30,14,7,3,1,0', true, 1, 'Các mốc gửi email (chỉ đọc)', '邮件提醒节点（只读）'],
  ['overdue_repeat_days', 'INT', 7, true, 1, 'Nhắc quá hạn mỗi N ngày (chỉ đọc)', '逾期每N天提醒一次（只读）'],
  ['email_hour', 'INT', 7, false, 1, 'Giờ gửi email nhắc hạn', '到期提醒邮件发送时间'],
  ['email_max_attempts', 'INT', 3, false, 1, 'Số lần gửi lại email tối đa', '邮件最多重试次数'],
  ['gmail_enabled', 'BOOL', false, false, 1, 'Bật gửi Gmail', '启用Gmail发送'],
  ['app_base_url', 'STRING', '', false, 1, 'Địa chỉ app dùng trong link email', '邮件链接使用的应用地址'],
  ['min_client_version', 'STRING', '1.0.0', true, 1, 'Phiên bản app tối thiểu (vd 1.0.0-d4.63; không cao hơn bản máy chủ)', '最低应用版本（如 1.0.0-d4.63；不高于服务器版本）'],
  ['client_timeout_seconds', 'INT', 30, true, 1, 'Thời gian chờ request thường (giây)', '普通请求超时（秒）'],
  ['client_long_timeout_seconds', 'INT', 55, true, 1, 'Thời gian chờ request dài (giây)', '长请求超时（秒）'],
  ['list_page_size', 'INT', 50, true, 1, 'Số dòng mỗi trang danh sách', '列表每页行数'],
  ['sync_page_size', 'INT', 500, true, 1, 'Số dòng mỗi trang đồng bộ', '同步每页行数'],
  ['doc_max_bytes', 'INT', 10485760, true, 1, 'Dung lượng tối đa mỗi tệp (byte)', '单个文件最大字节数'],
  // P-16: tải lên từ điện thoại trên 5 MB dễ quá 55 giây → tệp lớn hơn tải lên từ máy tính (người dùng chốt 08/10/2026)
  ['doc_mobile_upload_max_bytes', 'INT', 5242880, true, 1, 'Dung lượng tối đa mỗi tệp khi tải lên từ điện thoại (byte)', '手机上传单个文件最大字节数'],
  ['offline_files_max_mb', 'INT', 100, true, 1, 'Dung lượng tệp ngoại tuyến tối đa (MB)', '离线文件最大容量（MB）'],
  ['photo_max_edge_px', 'INT', 1600, true, 1, 'Cạnh dài tối đa của ảnh (px)', '照片最长边（像素）'],
  ['photo_jpeg_quality', 'NUMBER', 0.8, true, 1, 'Chất lượng JPEG của ảnh', '照片JPEG质量'],
  ['photo_thumb_edge_px', 'INT', 400, true, 1, 'Cạnh dài của ảnh nhỏ (px)', '缩略图最长边（像素）'],
  ['warehouse_connected', 'BOOL', false, true, 1, 'Đã kết nối app Kho', '已连接仓库应用'],
  ['default_currency', 'STRING', 'VND', true, 1, 'Tiền tệ mặc định', '默认币种'],
  ['qr_label_size', 'ENUM', 'SMALL_70X37', true, 1, 'Cỡ tem QR mặc định', '默认二维码标签尺寸'],
  ['backup_weekday', 'ENUM', 'SUNDAY', false, 1, 'Ngày sao lưu trong tuần', '每周备份日'],
  ['backup_hour', 'INT', 1, false, 1, 'Giờ sao lưu', '备份时间'],
  ['backup_keep_count', 'INT', 8, false, 1, 'Số bản sao lưu giữ lại', '保留备份份数'],
  ['self_approval_exceptions', 'JSON', [], true, 1, 'Ngoại lệ tự duyệt', '自审批例外'],
  // d4.34 (người dùng yêu cầu 05/11/2026): cấp Quản trị (4) được tự duyệt/nghiệm thu/xác minh việc của chính mình; cấp 1–3 giữ quy tắc không tự duyệt
  ['admin_self_approval', 'BOOL', true, true, 1, 'Quản trị được tự duyệt việc của mình', '管理员可审批本人事项'],
  // d4.51 (M&E – Đơn giản duyệt, người dùng chốt 05/12/2026): Tắt (mặc định) = lưu là có hiệu lực — nhân viên tự hoàn thành phiếu
  // bảo trì/sửa chữa, đề nghị vật tư, lượng dùng, kiểm định, gia hạn HĐ, dịch vụ HĐ, bản vẽ, xác minh lộ điện… không gửi/duyệt;
  // Bật = luồng gửi → duyệt/nghiệm thu như trước (không tự duyệt)
  ['approval_required', 'BOOL', false, true, 1, 'Bắt buộc gửi duyệt / nghiệm thu (Tắt = lưu là có hiệu lực)', '必须提交审批/验收（关闭=保存即生效）'],
  // Đợt 2: phiếu bảo trì theo lịch được tạo trước hạn N ngày (đề xuất mặc định, phiên Đợt 2)
  ['wo_generate_days_ahead', 'INT', 7, true, 2, 'Tạo phiếu bảo trì trước hạn (ngày)', '提前生成保养工单（天）'],
  // d4.47 (Tách điện nước – Phiên 3): bỏ meter_boundary_window_hours, reading_self_edit_hours, meter_loss_tolerance; dòng cũ trong sheet
  // Settings do migrateSchema 1.5.8 xóa (44_retire_utilities.js)
  // d4.11: logo công ty trên báo cáo/PDF/Excel (tệp riêng tư trong thư mục dữ liệu; sửa bằng report.logo.set, không sửa ở đây)
  ['report_logo_file_id', 'STRING', '', false, 3, 'Tệp logo trên báo cáo (Drive)', '报表标志文件（云端硬盘）'],
  ['report_logo_rev', 'STRING', '', true, 3, 'Phiên bản logo trên báo cáo', '报表标志版本'],
  // d4.18: mã biểu mẫu in ở đầu PDF kế hoạch bảo trì năm (vd BM-BT-01); trống thì không in
  ['annual_plan_form_code', 'STRING', '', true, 5, 'Mã biểu mẫu trên PDF kế hoạch bảo trì năm (trống thì không in)', '年度维护计划PDF表单编号（留空则不打印）'],
  // d4.21: mã biểu mẫu ISO in trên từng loại PDF ({loại PDF: mã}; loại = WORK_ORDER, REPAIR, EQUIPMENT, ANNUAL_MONTH hoặc mã mẫu báo cáo).
  // Sửa ở Tài khoản → Quản trị → Mã biểu mẫu trên PDF; trống thì không in
  ['pdf_form_codes', 'JSON', {}, true, 5, 'Mã biểu mẫu in trên PDF (theo loại PDF)', 'PDF表单编号（按PDF类型）'],
  // d4.35: mã biểu ISO → nguồn ngày có hồ sơ cho app ISO (feed.isoEvidence); sửa ở Tài khoản → Quản trị → Kết nối app ISO
  ['iso_form_map', 'JSON', ISO_FORM_MAP_DEFAULT_, false, 1, 'Mã biểu ISO → nguồn ngày có hồ sơ (app ISO)', 'ISO表单编号 → 记录日期来源（ISO应用）'],
  // d4.35: giờ bắt đầu các ca (sổ dừng máy BM-CĐ-04-03 cột Ca); ca kéo dài tới giờ bắt đầu ca sau, ca cuối qua nửa đêm
  ['shift_starts', 'STRING', '06:00,14:00,22:00', false, 2, 'Giờ bắt đầu các ca (Ca 1, Ca 2…), cách nhau dấu phẩy', '各班次开始时间（1班、2班…），用逗号分隔'],
  // d4.36: ảnh nền màn đăng nhập / trang chủ (Quản trị → Ảnh nền, 43_bg.js): ID tệp trên Drive và mã phiên bản ('' = ảnh mặc định trong app);
  // sửa bằng bg.set, không sửa ở đây
  ['bg_login_file_id', 'STRING', '', false, 1, 'Tệp ảnh nền màn đăng nhập (Drive)', '登录页背景图片文件（云端硬盘）'],
  ['bg_login_rev', 'STRING', '', true, 1, 'Phiên bản ảnh nền màn đăng nhập (trống = ảnh mặc định)', '登录页背景图片版本（空=默认图片）'],
  ['bg_home_file_id', 'STRING', '', false, 1, 'Tệp ảnh nền trang chủ (Drive)', '首页背景图片文件（云端硬盘）'],
  ['bg_home_rev', 'STRING', '', true, 1, 'Phiên bản ảnh nền trang chủ (trống = ảnh mặc định)', '首页背景图片版本（空=默认图片）'],
  // d4.65: video nền màn đăng nhập + ảnh tĩnh cảnh đầu (cùng màn Quản trị → Ảnh nền)
  ['bg_login_video_file_id', 'STRING', '', false, 1, 'Tệp video nền màn đăng nhập (Drive)', '登录页背景视频文件（云端硬盘）'],
  ['bg_login_video_poster_id', 'STRING', '', false, 1, 'Ảnh tĩnh cảnh đầu của video nền (Drive)', '背景视频首帧图片（云端硬盘）'],
  ['bg_login_video_rev', 'STRING', '', true, 1, 'Phiên bản video nền màn đăng nhập (trống = không có video)', '登录页背景视频版本（空=无视频）']
];

/** Khóa SystemState ban đầu (3.14). Bộ đếm `code_seq.*`, `table_rev.*` thêm khi dùng. */
var SYSTEM_STATE_INITIAL = [
  ['dataset_epoch', 'STRING', ''],
  ['maintenance_mode', 'BOOL', false],
  ['sync_revision', 'INT', 0],
  ['schema_version', 'STRING', SCHEMA_VERSION],
  ['perm_version', 'INT', 1],
  ['login_paused_until', 'DATETIME', ''],
  ['mt_paused_until', 'DATETIME', ''],
  ['last_backup_at', 'DATETIME', ''],
  ['last_backup_ref', 'STRING', ''],
  ['last_backup_status', 'ENUM', ''],
  ['last_reset_at', 'DATETIME', ''],
  ['last_restore_at', 'DATETIME', ''],
  ['restored_from_ref', 'STRING', ''],
  ['restored_backup_at', 'DATETIME', ''],
  ['restored_by', 'STRING', '']
];

/** Mẫu mã hiển thị (3.3). yymm: true khi có phần năm-tháng. */
var CODE_PATTERNS = {
  LOCATION: { prefix: 'KV', digits: 3, yymm: false, manual: true },
  VENDOR: { prefix: 'NCC', digits: 4, yymm: false, manual: true },
  EQUIPMENT: { prefix: 'TB', digits: 4, yymm: false, manual: true },
  MATERIAL: { prefix: 'VT', digits: 4, yymm: false, manual: true },
  CONTRACT: { prefix: 'HD', digits: 4, yymm: false, manual: false },
  INSPECTION_REQUIREMENT: { prefix: 'KD', digits: 4, yymm: false, manual: false },
  INSPECTION: { prefix: 'LKD', digits: 3, yymm: true, manual: false },
  MAINTENANCE_PLAN: { prefix: 'KH', digits: 4, yymm: false, manual: false },
  WORK_ORDER: { prefix: 'BT', digits: 3, yymm: true, manual: false },
  REPAIR: { prefix: 'SC', digits: 3, yymm: true, manual: false },
  MATERIAL_REQUEST: { prefix: 'DN', digits: 3, yymm: true, manual: false },
  // Đợt 3 (3.3): tủ, lộ nhập tay được; báo cáo đã lưu theo tháng tạo (mã đồng hồ DH- bỏ cùng điện nước, d4.48)
  PANEL: { prefix: 'TU', digits: 4, yymm: false, manual: true },
  CIRCUIT: { prefix: 'LO', digits: 4, yymm: false, manual: true },
  REPORT_RUN: { prefix: 'BC', digits: 3, yymm: true, manual: false }
};

/** Vai trò cấp 2 và module chính (4.1). */
var SUBROLES = {
  KY_THUAT: ['equipment', 'warehouse', 'maintenance', 'repairs', 'circuits'],
  HD_KD: ['contracts', 'inspections'],
  THU_KHO: ['warehouse'],
  BAO_SU_CO: ['repairs']
};

/**
 * Vai trò cấp 2 đã gỡ (d4.47 — Tách điện nước – Phiên 3: Đọc điện nước chuyển sang app Checksheet). Dòng UserScopes còn vai trò này
 * không cho quyền gì (userScopes_ bỏ qua); Người dùng và Trạng thái hệ thống báo để Quản trị chọn vai trò khác (Đổi cấp/vai trò ngừng dòng cũ).
 * migrateSchema 1.5.8 (d4.48) ngừng các dòng này, tài khoản không còn vai trò nào thành cấp 1 Tra cứu; giữ khai báo để nhận ra dòng cũ
 * (vd khôi phục thủ công từ bản sao lưu cũ).
 */
var RETIRED_SUBROLES_ = { DOC_DIEN_NUOC: 1 };

/** 14 module của RolePermissions (4.8; d4.47 bỏ utilities, dòng cũ trong sheet do migrateSchema 1.5.8 xóa). */
var PERM_MODULES = ['equipment', 'maintenance', 'repairs', 'warehouse', 'reports', 'circuits',
  'contracts', 'inspections', 'catalog', 'users', 'notifications', 'audit', 'backup', 'system'];

/** Loại hồ sơ → module quyền và sheet. qr: có cấp qr_key. */
var ENTITY_TYPES = {
  EQUIPMENT: { module: 'equipment', sheet: 'Equipment', key: 'equipment_id', code: 'equipment_code', qr: true },
  MATERIAL: { module: 'warehouse', sheet: 'Materials', key: 'material_id', code: 'material_code', qr: true },
  CONTRACT: { module: 'contracts', sheet: 'Contracts', key: 'contract_id', code: 'contract_code', qr: true },
  INSPECTION_REQUIREMENT: { module: 'inspections', sheet: 'InspectionRequirements', key: 'requirement_id', code: 'requirement_code', qr: true },
  INSPECTION: { module: 'inspections', sheet: 'Inspections', key: 'inspection_id', code: 'inspection_code', qr: true },
  INSPECTION_TYPE: { module: 'inspections', sheet: 'InspectionTypes', key: 'inspection_type_id', code: 'code', qr: false },
  LOCATION: { module: 'catalog', sheet: 'Locations', key: 'location_id', code: 'location_code', qr: false },
  VENDOR: { module: 'catalog', sheet: 'Vendors', key: 'vendor_id', code: 'vendor_code', qr: false },
  DOCUMENT: { module: null, sheet: 'Documents', key: 'document_id', code: null, qr: false },
  // Đợt 2. Đề nghị vật tư tính module theo work_type (4.4.5): module ghi ở đây chỉ để mặc định
  MAINTENANCE_PLAN: { module: 'maintenance', sheet: 'MaintenancePlans', key: 'plan_id', code: 'plan_code', qr: true },
  WORK_ORDER: { module: 'maintenance', sheet: 'WorkOrders', key: 'work_order_id', code: 'work_order_code', qr: true },
  REPAIR: { module: 'repairs', sheet: 'Repairs', key: 'repair_id', code: 'repair_code', qr: true },
  MATERIAL_REQUEST: { module: 'maintenance', sheet: 'MaterialRequests', key: 'request_id', code: 'request_code', qr: false, byWork: true },
  // Đợt 3: Lộ điện, Báo cáo (đồng hồ, chỉ số, sự kiện, biểu giá điện nước đã gỡ — Tách điện nước, d4.45–d4.48)
  PANEL: { module: 'circuits', sheet: 'Panels', key: 'panel_id', code: 'panel_code', qr: true },
  CIRCUIT: { module: 'circuits', sheet: 'Circuits', key: 'circuit_id', code: 'circuit_code', qr: true },
  CIRCUIT_LOAD: { module: 'circuits', sheet: 'CircuitLoads', key: 'load_link_id', code: null, qr: false },
  REPORT_DEFINITION: { module: 'reports', sheet: 'ReportDefinitions', key: 'report_definition_id', code: 'code', qr: false },
  REPORT_RUN: { module: 'reports', sheet: 'ReportRuns', key: 'report_run_id', code: 'report_run_code', qr: true },
  // d4.18: kế hoạch bảo trì năm đã chốt (bản chụp JSON riêng tư trên Drive, Documents kind REPORT_FILE)
  ANNUAL_PLAN: { module: 'maintenance', sheet: 'AnnualPlans', key: 'annual_plan_id', code: 'annual_plan_code', qr: false }
};

/** work_type của đề nghị/lượng dùng/sự kiện linh kiện → loại hồ sơ, module quyền (4.4.5) */
var WORK_TYPES = {
  WORK_ORDER: { entity: 'WORK_ORDER', module: 'maintenance', sheet: 'WorkOrders', key: 'work_order_id', code: 'work_order_code' },
  REPAIR: { entity: 'REPAIR', module: 'repairs', sheet: 'Repairs', key: 'repair_id', code: 'repair_code' }
};

/** Loại tài liệu → phạm vi truy cập (3.10). */
var DOC_KIND_SCOPE = {
  PHOTO_EQUIPMENT: 'LINK_VIEW', PHOTO_MATERIAL: 'LINK_VIEW', PHOTO_SITE: 'LINK_VIEW',
  CERTIFICATE: 'MODULE_VIEW', DRAWING: 'MODULE_VIEW', MANUAL: 'MODULE_VIEW', IMPORT_FILE: 'MODULE_VIEW', OTHER: 'MODULE_VIEW',
  CONTRACT: 'COST_VIEW', INVOICE: 'COST_VIEW'
  // REPORT_FILE (Đợt 3): theo ReportRuns.access_scope — chỉ máy chủ tạo khi lưu báo cáo, không tải lên từ app
};

/** Trường giá (4.5). */
var COST_FIELDS = {
  Contracts: ['value', 'currency'],
  ContractEquipment: ['price', 'currency'],
  ContractServices: ['cost', 'currency'],
  Inspections: ['cost', 'currency'],
  WorkOrders: ['labor_cost', 'other_cost', 'cost_currency'],
  Repairs: ['labor_cost', 'outside_cost', 'cost_currency'],
  MaterialUsageLines: ['manual_unit_cost', 'currency', 'inventory_cost_snapshot']
};

/** Trường không dịch tự động (2.3). Tên trường gốc (không hậu tố _vi/_zh). */
var NO_MT_FIELDS = {
  Settings: ['description'],
  InspectionTypes: ['name', 'required_docs'],
  Inspections: ['restriction'],
  Contracts: ['scope', 'closed_reason'],
  ContractEquipment: ['service'],
  ContractServices: ['result'],
  // Đợt 2: yêu cầu an toàn nhập tay, có "Gợi ý dịch" (2.3)
  ChecklistTemplates: ['safety_note'],
  MaintenancePlans: ['safety_note']
};
