/* 45_dossier: In hồ sơ tháng M&E (d4.52, phiên "M&E – In hồ sơ tháng"; người dùng chốt 05/12/2026 — ISO kiểm giấy: mỗi tháng in cả tập,
 * ký ngay, cất bìa; PDF tải về máy + app lưu một bản trên Drive). Cùng khung với "Hồ sơ tháng" của app Checksheet (37_dossier bên CS).
 *
 * Một tệp PDF cả tập (A4 dọc):
 *  - Trang đầu: dải đầu (logo công ty, "Hồ sơ cơ điện tháng MM/YYYY", số, thời gian lập), ô tóm tắt, MỤC LỤC (mỗi mục một dòng: phiếu bảo
 *    trì đã xong, phiếu sửa chữa đã xong, bảng kiểm định, bảng dịch vụ nhà thầu), bảng VIỆC CHƯA XONG trong tháng (phiếu bảo trì tới hạn
 *    mà chưa xong, sự cố báo trong tháng còn mở — chỉ liệt kê), ô ký xác nhận cả tập.
 *  - Mỗi phiếu một trang mới theo đúng mẫu PDF phiếu (39_record_pdf: BM-CĐ-03-03, 04-01/04-02), ô mã bên phải ghi "Phần N/T".
 *  - Kiểm định trong tháng, dịch vụ nhà thầu đã làm trong tháng: mỗi loại một bảng.
 * Lọc tùy chọn: khu vực (gồm khu vực con), loại thiết bị.
 *
 * Apps Script chạy tối đa 6 phút, DocumentApp chậm → dựng THEO BƯỚC: dossier.start (kế hoạch + trang đầu), app gọi dossier.step lặp lại
 * (mỗi lượt vài mục, ≤ ~25 giây vì app chờ tối đa 55 giây), dossier.finish xuất PDF, lưu Drive HoSo/YYYY/MM (riêng tư, tắt được), bỏ
 * tài liệu tạm. Trạng thái việc ở ScriptProperties (chia khúc ≤ 3 000 ký tự). Danh sách hồ sơ đã in đọc từ Drive (mô tả tệp giữ tháng, số,
 * người in, phạm vi); tải lại bằng dossier.get. Không đổi schema (không cần migrateSchema).
 */

var DOSSIER_PREFIX_ = 'MEDS_';
var DOSSIER_CHUNK_ = 3000;        // ký tự mỗi khúc: Google cho 9 KB mỗi ô, chữ Việt/Trung tới 3 byte một ký tự (d4.60)
var DOSSIER_STEP_MS_ = 22000;     // chỉ mở mục mới khi lượt đã chạy chưa tới 22 giây (app chờ 55 giây)
var DOSSIER_LEASE_MS_ = 120000;   // một lượt đang chạy giữ việc; gọi trùng (app thử lại khi mạng chậm) → JOB_BUSY
var DOSSIER_STALE_MS_ = 6 * 3600000;
var DOSSIER_MAX_SECTIONS_ = 300;
var DOSSIER_OPEN_MAX_ = 200;      // việc chưa xong liệt kê tối đa
var DOSSIER_FOLDER_ = 'HoSo';
var DOSSIER_KINDS_ = { W: 'ds.k.W', R: 'ds.k.R', I: 'ds.k.I', S: 'ds.k.S' };

/* ---------------- Trạng thái việc (ScriptProperties chia khúc) ---------------- */

function dsProps_() { return PropertiesService.getScriptProperties(); }

function dsJobGet_(id) {
  if (!isUuidV4_(id)) return null;
  var props = dsProps_();
  var n = Number(props.getProperty(DOSSIER_PREFIX_ + id) || 0);
  if (!n) return null;
  var s = '';
  for (var i = 0; i < n; i++) s += props.getProperty(DOSSIER_PREFIX_ + id + '_' + i) || '';
  try { return JSON.parse(s); } catch (e) { return null; }
}

function dsJobPut_(job) {
  var props = dsProps_();
  var s = JSON.stringify(job), o = {}, n = 0;
  for (var i = 0; i < s.length; i += DOSSIER_CHUNK_) o[DOSSIER_PREFIX_ + job.id + '_' + (n++)] = s.slice(i, i + DOSSIER_CHUNK_);
  var old = Number(props.getProperty(DOSSIER_PREFIX_ + job.id) || 0);
  o[DOSSIER_PREFIX_ + job.id] = String(n);
  props.setProperties(o);
  for (var k = n; k < old; k++) props.deleteProperty(DOSSIER_PREFIX_ + job.id + '_' + k);
}

function dsJobDel_(id) {
  var props = dsProps_();
  var n = Number(props.getProperty(DOSSIER_PREFIX_ + id) || 0);
  for (var i = 0; i < Math.max(n, 1); i++) props.deleteProperty(DOSSIER_PREFIX_ + id + '_' + i);
  props.deleteProperty(DOSSIER_PREFIX_ + id);
}

function dsTrash_(id) { if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* bỏ qua */ } } }

/** Bỏ việc dở quá 6 giờ (app đóng giữa chừng): xóa trạng thái, tài liệu tạm vào thùng rác */
function dsCleanStale_() {
  var all = dsProps_().getProperties() || {};
  Object.keys(all).forEach(function (k) {
    var m = /^MEDS_([0-9a-f-]{36})$/.exec(k);
    if (!m) return;
    var job = dsJobGet_(m[1]);
    if (job && Date.now() - Number(job.at || 0) < DOSSIER_STALE_MS_) return;
    if (job) dsTrash_(job.doc_id);
    dsJobDel_(m[1]);
  });
}

/** Việc của chính người gọi (không ai khác bước/kết thúc/hủy được) */
function dsJobOf_(ctx, id) {
  var job = dsJobGet_(id);
  if (!job) throw validationError_([fieldError_('job_id', 'JOB_GONE')]);
  if (job.by !== ctx.user.user_id) throw apiError_('FORBIDDEN');
  return job;
}

/** Giữ việc cho một lượt (dưới khóa ghi: hai lần gọi trùng không cùng chạy). Lỗi giữa chừng: nhả việc, giữ trạng thái đã lưu trước lượt */
function dsLease_(ctx, id, fn) {
  var job = withWriteLock_(function () {
    var j = dsJobOf_(ctx, id);
    if (Number(j.lease || 0) > Date.now()) throw validationError_([fieldError_('job_id', 'JOB_BUSY')]);
    j.lease = Date.now() + DOSSIER_LEASE_MS_;
    dsJobPut_(j);
    return j;
  });
  var ok = false;
  try {
    var out = fn(job);
    ok = true;
    return out;
  } finally {
    try {
      var cur = ok ? job : dsJobGet_(id);
      if (cur && dsJobGet_(id)) { cur.lease = 0; dsJobPut_(cur); }
    } catch (e) { /* bỏ qua */ }
  }
}

/* ---------------- Phạm vi: mục nào vào tập ---------------- */

function dsYm_(ym) {
  ym = trimStr_(ym);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) throw validationError_([fieldError_('ym', 'INVALID_VALUE')]);
  if (ym > todayVN_().slice(0, 7)) throw validationError_([fieldError_('ym', 'DS_FUTURE_MONTH')]);
  return ym;
}

function dsInYm_(iso, ym) { return String(iso || '').slice(0, 7) === ym; }
function dsDay_(iso) { return String(iso || '').slice(0, 10); }

/** Ngày xong của phiếu: nghiệm thu, không có thì lúc kết thúc */
function dsWoDone_(w) { return w.approved_at || w.end_at || ''; }
/** Phiếu nhập lịch sử từ Excel có thể trống mọi mốc sau "Báo lúc" → tính theo lúc báo (d4.60) */
function dsRpDone_(r) { return r.approved_at || r.repair_end_at || r.restored_at || r.reported_at || ''; }

/** Thiết bị thuộc phạm vi lọc (khu vực gồm khu vực con; loại thiết bị) */
function dsEqOk_(L, f, eqId, locId) {
  var e = L.eqs[eqId] || null;
  if (f.cat && (!e || e.category_id !== f.cat)) return false;
  return rptInLoc_(L, locId || (e ? e.location_id : ''), f.loc);
}

function dsEqText_(L, id) { return [rptEq_(L, id), rptEqName_(L, id)].filter(Boolean).join(' · '); }
function dsView_(ctx, action, module) { return can_(ctx, action, { module: module }); }

/**
 * Kế hoạch của tập (không ghi gì): mục (W phiếu BT, R phiếu SC, I bảng kiểm định, S bảng dịch vụ nhà thầu), dòng mục lục, việc chưa
 * xong, số đếm. Bỏ hẳn nhóm của module người in không xem được.
 */
function dsPlan_(ctx, p) {
  var ym = dsYm_(p.ym);
  var f = { loc: trimStr_(p.location_id), cat: trimStr_(p.category_id) };
  var L = rptLook_();
  if (f.loc && !L.locs[f.loc]) throw validationError_([fieldError_('location_id', 'NOT_FOUND')]);
  if (f.cat && !(L.lookups[f.cat] && L.lookups[f.cat].group_key === 'EQUIPMENT_CATEGORY')) throw validationError_([fieldError_('category_id', 'NOT_FOUND')]);
  var today = todayVN_();
  var dir = L.users;
  var sections = [], open = [];
  var cnt = { W: 0, R: 0, I: 0, S: 0, open_wo: 0, open_rp: 0 };
  var d2 = releasedDot_() >= 2;
  if (d2 && dsView_(ctx, 'maintenance.view', 'maintenance')) {
    var wos = readRows_('WorkOrders').filter(function (w) { return !w.archived_at && dsEqOk_(L, f, w.equipment_id); });
    wos.filter(function (w) { return w.status === 'COMPLETED' && dsInYm_(dsWoDone_(w), ym); })
      .sort(function (a, b) { return String(dsWoDone_(a)).localeCompare(String(dsWoDone_(b))) || String(a.work_order_code).localeCompare(String(b.work_order_code)); })
      .forEach(function (w) {
        sections.push({ k: 'W', id: w.work_order_id, code: w.work_order_code, eq: dsEqText_(L, w.equipment_id), what: recBi_(w, 'title'),
          day: dsDay_(dsWoDone_(w)), res: w.overall_result ? 'overall_result.' + w.overall_result : '' });
        cnt.W++;
      });
    wos.filter(function (w) { return w.status !== 'COMPLETED' && w.status !== 'CANCELLED' && dsInYm_(w.due_date, ym) && String(w.due_date) <= today; })
      .sort(function (a, b) { return String(a.due_date).localeCompare(String(b.due_date)); })
      .forEach(function (w) {
        cnt.open_wo++;
        open.push({ k: 'W', code: w.work_order_code, eq: dsEqText_(L, w.equipment_id), what: recBi_(w, 'title'), day: w.due_date,
          st: 'wo_status.' + w.status, who: recName_(dir, w.assignee_user_id) });
      });
  }
  if (d2 && dsView_(ctx, 'repair.view', 'repairs')) {
    var rps = readRows_('Repairs').filter(function (r) { return !r.archived_at && dsEqOk_(L, f, r.equipment_id); });
    rps.filter(function (r) { return r.status === 'COMPLETED' && dsInYm_(dsRpDone_(r), ym); })
      .sort(function (a, b) { return String(dsRpDone_(a)).localeCompare(String(dsRpDone_(b))) || String(a.repair_code).localeCompare(String(b.repair_code)); })
      .forEach(function (r) {
        sections.push({ k: 'R', id: r.repair_id, code: r.repair_code, eq: dsEqText_(L, r.equipment_id), what: recBi_(r, 'symptom'),
          day: dsDay_(dsRpDone_(r)), res: r.acceptance_result ? 'acceptance_result.' + r.acceptance_result : (r.test_run_result ? 'check_result.' + r.test_run_result : '') });
        cnt.R++;
      });
    rps.filter(function (r) { return r.status !== 'COMPLETED' && r.status !== 'CANCELLED' && dsInYm_(r.reported_at, ym); })
      .sort(function (a, b) { return String(a.reported_at).localeCompare(String(b.reported_at)); })
      .forEach(function (r) {
        cnt.open_rp++;
        open.push({ k: 'R', code: r.repair_code, eq: dsEqText_(L, r.equipment_id), what: recBi_(r, 'symptom'), day: dsDay_(r.reported_at),
          st: 'repair_status.' + r.status, who: recName_(dir, r.assignee_user_id) });
      });
  }
  if (dsView_(ctx, 'inspection.view', 'inspections')) {
    var n = dsInspRows_(L, f, ym, false).length;
    if (n) { sections.push({ k: 'I', n: n }); cnt.I = n; }
  }
  if (dsView_(ctx, 'contract.view', 'contracts')) {
    var m = dsSvcRows_(L, f, ym, false).length;
    if (m) { sections.push({ k: 'S', n: m }); cnt.S = m; }
  }
  if (!sections.length && !open.length) throw validationError_([fieldError_('ym', 'DOSSIER_EMPTY')]);
  if (sections.length > DOSSIER_MAX_SECTIONS_) throw validationError_([fieldError_('ym', 'DOSSIER_TOO_BIG')]);
  return { ym: ym, f: f, L: L, sections: sections, open: open.slice(0, DOSSIER_OPEN_MAX_), open_total: open.length, counts: cnt };
}

/** Lần kiểm định trong tháng (đã duyệt / đã thay thế / đã thu hồi; theo ngày kiểm định) — dòng bảng */
function dsInspRows_(L, f, ym, cost) {
  var reqs = {}, types = {}, vendors = {};
  readRows_('InspectionRequirements').forEach(function (r) { reqs[r.requirement_id] = r; });
  readRows_('InspectionTypes').forEach(function (t) { types[t.inspection_type_id] = t; });
  readRows_('Vendors').forEach(function (v) { vendors[v.vendor_id] = v; });
  return readRows_('Inspections').filter(function (i) {
    var r = reqs[i.requirement_id];
    return !i.archived_at && r && (i.status === 'APPROVED' || i.status === 'SUPERSEDED' || i.status === 'REVOKED') &&
      dsInYm_(i.inspection_date, ym) && dsEqOk_(L, f, r.equipment_id, r.location_id);
  }).sort(function (a, b) { return String(a.inspection_date).localeCompare(String(b.inspection_date)) || String(a.inspection_code).localeCompare(String(b.inspection_code)); })
    .map(function (i) {
      var r = reqs[i.requirement_id], t = types[r.inspection_type_id] || {}, e = L.eqs[r.equipment_id] || {}, v = vendors[i.vendor_id];
      var row = [fmtDateVN_(i.inspection_date), rptEq_(L, r.equipment_id), rptEqName_(L, r.equipment_id), e.registration_no || '', recBi_(t, 'name'),
        v ? (v.name || v.vendor_code) : '', i.certificate_number || '', fmtDateVN_(i.valid_to || i.next_due_date || ''),
        i.result ? lab_('inspection_result.' + i.result) : '', lab_('cert_status.' + i.status), i.inspection_code || ''];
      if (cost) row.push(recHasNum_(i.cost) ? fmtMoneySrv_(i.cost, i.currency) : '');
      return { row: row, bad: i.result === 'FAIL' || i.status === 'REVOKED' };
    });
}

/** Lần dịch vụ nhà thầu đã làm trong tháng (Đã làm / Đã nghiệm thu; theo ngày làm) — dòng bảng */
function dsSvcRows_(L, f, ym, cost) {
  var vendors = {}, cons = {}, ces = {};
  readRows_('Vendors').forEach(function (v) { vendors[v.vendor_id] = v.vendor_code + ' · ' + v.name; });
  readRows_('Contracts').forEach(function (c) { cons[c.contract_id] = c; });
  readRows_('ContractEquipment').forEach(function (x) { ces[x.contract_equipment_id] = x; });
  return readRows_('ContractServices').filter(function (s) {
    var ce = ces[s.contract_equipment_id] || {};
    return !s.archived_at && (s.status === 'DONE' || s.status === 'ACCEPTED') && dsInYm_(s.performed_at, ym) && dsEqOk_(L, f, ce.equipment_id);
  }).sort(function (a, b) { return String(a.performed_at).localeCompare(String(b.performed_at)); })
    .map(function (s) {
      var c = cons[s.contract_id] || {}, ce = ces[s.contract_equipment_id] || {};
      var row = [fmtDateVN_(s.performed_at), fmtDateVN_(s.due_date), c.contract_code || '', vendors[c.vendor_id] || '', dsEqText_(L, ce.equipment_id),
        recBi_(ce, 'service'), recBi_(s, 'result'), s.vendor_contact || '', lab_('service_status.' + s.status),
        [recName_(L.users, s.accepted_by), fmtDateVN_(s.accepted_at)].filter(Boolean).join(' · ')];
      if (cost) row.push(recHasNum_(s.cost) ? fmtMoneySrv_(s.cost, s.currency || c.currency) : '');
      return { row: row, bad: false };
    });
}

/* ---------------- Tài liệu ---------------- */

/** Nhãn hai tiếng riêng (Việt, Trung) có thay biến — tiêu đề dải đầu cần hai dòng tách */
function dsLab2_(key, vars) { var x = lab_(key, vars), i = x.indexOf(' · '); return i < 0 ? [x, x] : [x.slice(0, i), x.slice(i + 3)]; }

function dsTitle_(job) { return dsLab2_('ds.title', { MM: job.ym.slice(5, 7), M: String(Number(job.ym.slice(5, 7))), Y: job.ym.slice(0, 4) }); }

function dsFooter_(job) {
  return [dsTitle_(job)[0], lab_('rpt.number') + ': ' + job.code, lab_('rpt.generated_at') + ': ' + job.gen].join('   ·   ');
}

/** Mở lại tài liệu tạm của việc (lượt sau) */
function dsOpen_(job) {
  var doc = DocumentApp.openById(job.doc_id);
  return { doc: doc, body: doc.getBody(), width: 595 - 2 * PDF_MARGIN_, t0: Date.now(), logo: reportLogoBlob_() };
}

/** Lượt trước hỏng giữa chừng: bỏ phần tử đã thêm sau mốc đã lưu (không in trùng nửa phiếu) */
function dsTrim_(pd, n) {
  if (!n) return;
  for (var i = pd.body.getNumChildren() - 1; i >= n; i--) {
    var el = pd.body.getChild(i);
    try { el.removeFromParent(); } catch (e) {
      // Docs không cho bỏ đoạn cuối của thân tài liệu: để trống đoạn đó
      try { el.asParagraph().setText(''); } catch (e2) { /* bỏ qua */ }
    }
  }
}

/** Ngắt trang trước mỗi mục */
function dsBreak_(pd) { pd.body.appendPageBreak(); }

function dsKindText_(k) { return lab_(DOSSIER_KINDS_[k]); }

/** Ô tóm tắt trang đầu */
function dsTiles_(job) {
  var c = job.counts;
  return [
    { label: lab_('ds.tile.W'), value: String(c.W) }, { label: lab_('ds.tile.R'), value: String(c.R) },
    { label: lab_('ds.tile.I'), value: String(c.I) }, { label: lab_('ds.tile.S'), value: String(c.S) },
    { label: lab_('ds.tile.open_wo'), value: String(c.open_wo) }, { label: lab_('ds.tile.open_rp'), value: String(c.open_rp) }
  ];
}

/** Trang đầu: dải đầu, ô tóm tắt, mục lục, việc chưa xong, ô ký cả tập */
function dsCover_(pd, job) {
  var t = dsTitle_(job);
  pdfHead_(pd, {
    vi: t[0], zh: t[1],
    codes: [[lab_('ap.form_code'), job.form_code || ''], [lab_('rpt.number'), job.code], [lab_('rpt.generated_at'), job.gen]],
    left: [[lab_('ds.month'), job.ym.slice(5, 7) + '/' + job.ym.slice(0, 4)], [lab_('field.location'), job.loc_name || lab_('ds.all')],
      [lab_('ds.category'), job.cat_name || lab_('ds.all')]],
    right: [[lab_('rpt.prepared_by'), job.by_name], [lab_('ds.n_sections'), String(job.sections.length)]]
  });
  pdfTiles_(pd, dsTiles_(job));
  pdfHeading_(pd, lab_('ds.toc'), 8);
  var res = function (k) { return k ? lab_(k).split(' · ')[0] : ''; };
  pdfTable_(pd, [lab_('ds.col.kind'), lab_('col.code'), lab_('module.equipment'), lab_('ds.col.what'), lab_('ds.col.day'), lab_('ds.col.result')],
    job.sections.map(function (s) {
      if (s.k === 'I' || s.k === 'S') return [dsKindText_(s.k).split(' · ')[0], '—', '', lab_('ds.table_n', { N: s.n }).split(' · ')[0], '', ''];
      return [dsKindText_(s.k).split(' · ')[0], s.code, s.eq, s.what, fmtDateVN_(s.day), res(s.res)];
    }), ['text', 'code', 'text', 'text', 'date', 'text'],
    { numbered: true, empty: lab_('ds.toc_empty'), caps: [16, 14, 30, 40, 10, 14] });
  pdfNote_(pd, lab_('ds.toc_note'));
  pdfHeading_(pd, lab_('ds.open') + (job.open_total ? '  ·  ' + job.open_total : ''), 10);
  pdfTable_(pd, [lab_('ds.col.kind'), lab_('col.code'), lab_('module.equipment'), lab_('ds.col.what'), lab_('ds.col.due'), lab_('col.status'), lab_('wk.col.assignee')],
    job.open.map(function (o) {
      return [dsKindText_(o.k).split(' · ')[0], o.code, o.eq, o.what, fmtDateVN_(o.day), lab_(o.st).split(' · ')[0], o.who];
    }), ['text', 'code', 'text', 'text', 'date', 'text', 'text'],
    { numbered: true, empty: lab_('ds.open_none'), caps: [16, 14, 28, 34, 10, 14, 16], cellColor: function (i, c) { return c === 5 ? PDF_C_.bad : null; } });
  if (job.open_total > job.open.length) pdfNote_(pd, lab_('rpt.truncated', { N: job.open_total }));
  pdfHeading_(pd, lab_('ds.sign_set'), 10);
  pdfSign_(pd, job.by_name);
}

/** Bảng kiểm định / dịch vụ nhà thầu của tháng (một trang mới, dải đầu riêng) */
function dsTablePage_(ctx, pd, job, sec, i, L) {
  var isI = sec.k === 'I';
  var cost = canViewCost_(ctx, isI ? 'inspections' : 'contracts');
  var rows = isI ? dsInspRows_(L, job.f, job.ym, cost) : dsSvcRows_(L, job.f, job.ym, cost);
  var head = isI
    ? [lab_('ds.col.insp_date'), lab_('field.equipment_code'), lab_('module.equipment'), lab_('field.registration_no'), lab_('ds.col.insp_type'),
      lab_('field.inspection_vendor'), lab_('ds.col.cert'), lab_('ds.col.valid_to'), lab_('ds.col.result'), lab_('col.status'), lab_('col.code')]
    : [lab_('ds.col.performed'), lab_('ds.col.due'), lab_('ds.col.contract'), lab_('ds.col.vendor'), lab_('module.equipment'), lab_('ds.col.service'),
      lab_('ds.col.result'), lab_('ds.col.vendor_contact'), lab_('col.status'), lab_('ds.col.accepted')];
  if (cost) head.push(lab_('ds.col.cost'));
  var types = isI ? ['date', 'code', 'text', 'code', 'text', 'text', 'code', 'date', 'text', 'text', 'code'] : ['date', 'date', 'code', 'text', 'text', 'text', 'text', 'text', 'text', 'text'];
  if (cost) types.push('money');
  dsBreak_(pd);
  pd.t0 = Date.now();
  var t = dsTitle_(job);
  var kt = dsLab2_(isI ? 'ds.page.I' : 'ds.page.S');
  pdfHead_(pd, {
    vi: kt[0], zh: kt[1], sub: t[0],
    codes: [[lab_('ap.form_code'), pdfFormCode_(isI ? 'DOSSIER_INSPECTIONS' : 'DOSSIER_SERVICES')], [lab_('rpt.number'), job.code],
      [lab_('ds.part'), (i + 1) + '/' + job.sections.length], [lab_('rpt.generated_at'), job.gen]],
    left: [[lab_('ds.month'), job.ym.slice(5, 7) + '/' + job.ym.slice(0, 4)], [lab_('field.location'), job.loc_name || lab_('ds.all')]],
    right: [[lab_('rpt.prepared_by'), job.by_name]]
  });
  pdfTable_(pd, head, rows.map(function (r) { return r.row; }), types, {
    numbered: true, fontSize: 7, empty: lab_('field.no_records'),
    cellColor: isI ? function (r, c) { return c === 8 && rows[r].bad ? PDF_C_.bad : null; } : null
  });
  if (!cost) pdfNote_(pd, lab_('cost.hidden'));
  pdfNote_(pd, lab_('ds.sign_on_cover'));
  return { n: rows.length };
}

/** Một phiếu (bảo trì / sửa chữa): trang mới, đúng mẫu PDF phiếu */
function dsRecord_(ctx, pd, job, sec, i, L) {
  var isW = sec.k === 'W';
  var rec = findOne_(isW ? 'WorkOrders' : 'Repairs', isW ? 'work_order_id' : 'repair_id', sec.id);
  if (!rec || rec.archived_at) return { skip: true };
  var o = isW ? recWorkOrderPdf_(rec, L, canViewCost_(ctx, 'maintenance')) : recRepairPdf_(rec, L, canViewCost_(ctx, 'repairs'));
  o.preparedName = job.by_name;
  o.part = (i + 1) + '/' + job.sections.length;
  dsBreak_(pd);
  pd.t0 = Date.now();
  entityBody_(pd, o, job.gen);
  return {};
}

/* ---------------- Actions ---------------- */

/**
 * dossier.start {ym, location_id?, category_id?, drive?: bool (mặc định lưu Drive)} — C3/C4. Kế hoạch + tài liệu tạm có trang đầu.
 * Trả {job_id, code, ym, total, next: 0, counts, sections: [{k, code?}]}.
 */
function dossierStart_(ctx) {
  var p = ctx.req.payload || {};
  dsCleanStale_();
  var plan = dsPlan_(ctx, p);
  var code = withWriteLock_(function () {
    var st = readState_(), su = {};
    var c = allocCode_(st, su, 'REPORT_RUN');
    stateWrite_(st, su, ctx.user.user_id);
    return c;
  });
  var L = plan.L;
  var loc = plan.f.loc ? L.locs[plan.f.loc] : null, cat = plan.f.cat ? L.lookups[plan.f.cat] : null;
  var nowIso = isoVN_(now_());
  var job = {
    v: 1, id: uuid_(), ym: plan.ym, by: ctx.user.user_id, by_name: (L.users[ctx.user.user_id] || {}).display_name || ctx.user.display_name || '',
    at: Date.now(), gen: fmtTimeSrv_(nowIso), gen_iso: nowIso, code: code, f: plan.f, drive: p.drive !== false,
    loc_name: loc ? rptLoc_(L, loc.location_id) : '', loc_code: loc ? String(loc.location_code || '') : '',
    cat_name: cat ? [cat.code, recBi_(cat, 'name')].filter(Boolean).join(' · ') : '', cat_code: cat ? String(cat.code || '') : '',
    form_code: pdfFormCode_('DOSSIER'), sections: plan.sections, open: plan.open, open_total: plan.open_total, counts: plan.counts,
    next: 0, lease: 0
  };
  var pd = pdfStart_({ wide: false, footer: dsFooter_(job) });
  try {
    dsCover_(pd, job);
    job.doc_id = pd.doc.getId();
    job.n_child = pd.body.getNumChildren();
    pd.doc.saveAndClose();
    dsJobPut_(job);
  } catch (e) {
    dsTrash_(pd.doc.getId());
    throw e;
  }
  return {
    job_id: job.id, code: code, ym: job.ym, total: job.sections.length, next: 0, counts: job.counts,
    sections: job.sections.map(function (s) { return { k: s.k, code: s.code || '' }; })
  };
}

/**
 * dossier.step {job_id, next} — dựng tiếp các mục từ `next` (app gửi số mục nó biết đã xong; khác máy chủ thì trả trạng thái máy chủ,
 * không dựng lại). Mỗi lượt ít nhất một mục. Trả {next, total, done}.
 */
function dossierStep_(ctx) {
  var p = ctx.req.payload || {};
  return dsLease_(ctx, p.job_id, function (job) {
    var total = job.sections.length;
    if (Number(p.next) !== job.next || job.next >= total) return { job_id: job.id, next: job.next, total: total, done: job.next >= total };
    var t0 = Date.now();
    var pd = dsOpen_(job);
    dsTrim_(pd, job.n_child);
    var L = rptLook_();
    var n = 0;
    while (job.next < total && (n === 0 || Date.now() - t0 < DOSSIER_STEP_MS_)) {
      var sec = job.sections[job.next];
      if (sec.k === 'I' || sec.k === 'S') dsTablePage_(ctx, pd, job, sec, job.next, L);
      else dsRecord_(ctx, pd, job, sec, job.next, L);
      job.next++;
      n++;
    }
    job.n_child = pd.body.getNumChildren();
    pd.doc.saveAndClose();
    dsJobPut_(job);
    return { job_id: job.id, next: job.next, total: total, done: job.next >= total };
  });
}

function dsSubFolder_(parent, name) {
  var it = parent.getFolders();
  while (it.hasNext()) { var f = it.next(); if (f.getName() === name && !f.isTrashed()) return f; }
  return parent.createFolder(name);
}

function dsFindFolder_(parent, name) {
  var it = parent.getFolders();
  while (it.hasNext()) { var f = it.next(); if (f.getName() === name && !f.isTrashed()) return f; }
  return null;
}

function dsFileName_(job) {
  var tag = (job.loc_code ? '_' + job.loc_code : '') + (job.cat_code ? '_' + job.cat_code : '');
  return ('HoSo_ME_' + job.ym + tag).replace(/[\\/:*?"<>|\s]+/g, '-') + '.pdf';
}

/**
 * dossier.finish {job_id} — xuất PDF, lưu Drive HoSo/YYYY/MM (khi drive), bỏ tài liệu tạm, ghi nhật ký.
 * Trả {file_name, report_code, file_id ('' khi không lưu Drive), mime_type, content_b64, counts}.
 * Gọi lại sau khi đã xong (app mất phản hồi, mạng rớt lúc tải tệp) → trả đúng tệp đó, không lưu thêm tệp, không ghi nhật ký lần nữa (d4.60);
 * app nhận được tệp thì gọi dossier.cancel để dọn, không gọi thì dọn sau 6 giờ như việc bỏ dở.
 */
function dossierFinish_(ctx) {
  var p = ctx.req.payload || {};
  return dsLease_(ctx, p.job_id, function (job) {
    if (job.done) {
      if (!job.done.file_id) return dsResult_(job, pdfBytes_(dsOpen_(job)));
      var df = null;
      try { df = DriveApp.getFileById(job.done.file_id); } catch (e) { df = null; }
      if (!df || df.isTrashed()) { dsJobDel_(job.id); throw validationError_([fieldError_('job_id', 'JOB_GONE')]); }
      return dsResult_(job, df.getBlob().getBytes());
    }
    if (job.next < job.sections.length) throw validationError_([fieldError_('job_id', 'JOB_NOT_DONE')]);
    var pd = dsOpen_(job);
    dsTrim_(pd, job.n_child);
    // Tài liệu tạm chỉ bỏ khi đã xong hẳn: bước nào hỏng (Drive, máy chủ bận) thì gọi lại là được, không phải in lại từ đầu (d4.60)
    var bytes = pdfBytes_(pd);
    var name = dsFileName_(job);
    var fileId = '', f = null;
    var meta = { me: 'dossier', v: 1, ym: job.ym, code: job.code, at: job.gen_iso, by: job.by, by_name: job.by_name,
      location_id: job.f.loc, location: job.loc_name, category_id: job.f.cat, category: job.cat_name, sections: job.sections.length, counts: job.counts };
    if (job.drive) {
      var folder = dsSubFolder_(dsSubFolder_(dsSubFolder_(appFolder_(), DOSSIER_FOLDER_), job.ym.slice(0, 4)), job.ym.slice(5, 7));
      f = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', name));
      try { f.setDescription(JSON.stringify(meta)); } catch (e) { /* bỏ qua: danh sách không thấy tệp này */ }
      fileId = f.getId();
    }
    try {
      withWriteLock_(function () {
        writeAudit_({ user_id: ctx.user.user_id, device_id: ctx.req.device_id, action: 'dossier.print', entity_type: 'DOSSIER', entity_id: job.ym,
          before_json: null, after_json: { report_code: job.code, ym: job.ym, location_id: job.f.loc, category_id: job.f.cat, sections: job.sections.length, file_id: fileId, bytes: bytes.length },
          operation_id: '', auth_basis: authBasis_(ctx) });
      });
    } catch (e) {
      if (f) trashQuietly_(f); // chưa xong: không để hồ sơ "ma" trong danh sách, lần gọi lại tạo tệp mới
      throw e;
    }
    // Bản đã lưu Drive đủ để trả lại khi app hỏi lần nữa; không lưu Drive thì giữ tài liệu tạm tới khi app báo đã nhận
    if (fileId) dsTrash_(job.doc_id);
    job.done = { file_id: fileId };
    job.next = 0; job.sections = []; job.open = [];
    dsJobPut_(job);
    return dsResult_(job, bytes);
  });
}

function dsResult_(job, bytes) {
  return { file_name: dsFileName_(job), report_code: job.code, file_id: job.done.file_id, mime_type: 'application/pdf', content_b64: b64_(bytes), counts: job.counts, ym: job.ym };
}

/** dossier.cancel {job_id} — bỏ việc dở, hoặc dọn việc đã xong sau khi app nhận được tệp (tài liệu tạm vào thùng rác, bản lưu Drive giữ nguyên) */
function dossierCancel_(ctx) {
  var p = ctx.req.payload || {};
  var job = dsJobGet_(p.job_id);
  if (!job) return { cancelled: false };
  if (job.by !== ctx.user.user_id) throw apiError_('FORBIDDEN');
  dsTrash_(job.doc_id);
  dsJobDel_(job.id);
  return { cancelled: true };
}

function dsMeta_(f) {
  try {
    var m = JSON.parse(f.getDescription() || '');
    return m && m.me === 'dossier' ? m : null;
  } catch (e) { return null; }
}

/** dossier.list {year?} — hồ sơ đã lưu Drive trong năm (mới nhất trước) + các năm có hồ sơ */
function dossierList_(ctx) {
  var p = ctx.req.payload || {};
  var year = /^\d{4}$/.test(String(p.year || '')) ? String(p.year) : todayVN_().slice(0, 4);
  var root = dsFindFolder_(appFolder_(), DOSSIER_FOLDER_);
  if (!root) return { year: year, years: [], items: [] };
  var years = [], yf = null;
  var it1 = root.getFolders();
  while (it1.hasNext()) { var f1 = it1.next(); if (/^\d{4}$/.test(f1.getName()) && !f1.isTrashed()) { years.push(f1.getName()); if (f1.getName() === year) yf = f1; } }
  years.sort().reverse();
  var items = [];
  if (yf) {
    var it2 = yf.getFolders();
    while (it2.hasNext()) {
      var mf = it2.next();
      if (mf.isTrashed()) continue;
      var it3 = mf.getFiles();
      while (it3.hasNext()) {
        var file = it3.next();
        var meta = dsMeta_(file);
        if (!meta) continue;
        items.push({ file_id: file.getId(), file_name: file.getName(), size: file.getSize(), ym: meta.ym, code: meta.code, at: meta.at, by_name: meta.by_name,
          location: meta.location || '', category: meta.category || '', sections: meta.sections, counts: meta.counts || null });
      }
    }
  }
  items.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  return { year: year, years: years, items: items };
}

/** dossier.get {file_id} — tải lại PDF hồ sơ đã lưu (chỉ tệp hồ sơ của app) */
function dossierGet_(ctx) {
  var p = ctx.req.payload || {};
  var f = null;
  try { f = DriveApp.getFileById(String(p.file_id || '')); } catch (e) { f = null; }
  var meta = f && !f.isTrashed() ? dsMeta_(f) : null;
  if (!meta) throw apiError_('NOT_FOUND');
  return { file_name: f.getName(), report_code: meta.code, mime_type: 'application/pdf', content_b64: b64_(f.getBlob().getBytes()) };
}
