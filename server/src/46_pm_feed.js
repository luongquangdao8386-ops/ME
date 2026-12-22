/* 46_pm_feed: cửa chỉ-đọc lịch bảo trì cho app Checksheet (d4.54 — "M&E – Lịch bảo dưỡng theo ngày KH năm + mở cho Checksheet đọc").
 * Cùng mã kết nối FEED_KEY_CS với feed.equipment (không cần phiên, không cần mã mới). Checksheet đọc để đặt phần việc M&E cạnh phần
 * bảo dưỡng trong biểu (báo cáo Kế hoạch – Thực hiện cả năm, "hôm nay M&E có việc gì"): mỗi kế hoạch bảo trì của năm → các ngày kế
 * hoạch, mỗi ngày ghép phiếu bảo trì như tab Kế hoạch năm của M&E (js/mtyear-model.js): cùng hạn, không thì cùng tháng; phiếu còn
 * lại là việc ngoài lịch. Không có giá, vật tư, người dùng ngoài tên người làm; dữ liệu chỉ đọc, sửa vẫn ở M&E.
 *
 * POST {action:'feed.maintenance', payload:{key, year?, since_rev?, client?}}
 * → {rev, year, today, plans: [{plan_id, plan_code, equipment_id, equipment_code, equipment_name_vi/zh, location_id, title_vi/zh,
 *     interval_type, interval_value, active, checklist: {template_id, name_vi, name_zh, form_code, steps: [{no, label_vi, label_zh}]} | null,
 *     occurrences: [{date, status, extra?, work_order_id?, work_order_code?, done_date?, done_by_name?}]}], server_time}
 *    status: DONE (xong đúng hạn) · LATE (xong sau ngày kế hoạch) · OPEN (phiếu đang mở) · OVERDUE (phiếu mở, quá ngày) ·
 *    CANCELLED · MISSED (quá ngày, không phiếu) · PLANNED (chưa tới). Không đổi gì từ lần trước (cùng rev) → {unchanged: true, rev}.
 */

var PM_FEED_TABLES_ = ['MaintenancePlans', 'WorkOrders', 'Equipment', 'ChecklistTemplates'];
var PM_FEED_STEPS_MAX_ = 40;

/** Mốc phiên bản: đổi khi bảng nguồn đổi, khi sang ngày (trạng thái quá hạn đổi theo ngày) hoặc khi xem năm khác */
function pmFeedRev_(st, year, today) {
  return PM_FEED_TABLES_.map(function (n) { return Number(stateGet_(st, 'table_rev.' + n, 0)); }).join('.') + ':' + year + ':' + today +
    ':' + String(sysProps_().dataset_epoch || '').slice(0, 8);
}

/** Các ngày kế hoạch của một kế hoạch (ngày/tháng/theo ngày KH năm) trong [from, to] */
function pmFeedDates_(plan, from, to) {
  if (plan.interval_type === 'OPERATING_HOURS') return [];
  if (plan.interval_type === 'DATES') return planDatesOf_(plan).filter(function (d) { return d >= from && d <= to; });
  var out = [];
  var o = occurrenceFrom_(plan, from, false);
  for (var g = 0; g < 2000 && o && o <= to; g++) { out.push(o); o = occurrenceFrom_(plan, o, true); }
  return out;
}

/**
 * Ghép phiếu với các ngày kế hoạch (như pairDates của js/mtyear-model.js): phiếu đúng ngày trước cho MỌI ngày, xong mới tới phiếu cùng tháng
 * chưa ghép (phiếu đã dời hạn). d4.57: trước đây ghép tuần tự nên ngày bỏ lỡ lấy mất phiếu đúng ngày của lần sau. Cùng ngày có phiếu hủy và
 * phiếu làm lại → phiếu làm lại. Trả [vị trí phiếu trong list hoặc -1] theo dates; used: đánh dấu phiếu đã ghép.
 */
function pairPlanWos_(dates, list, used) {
  var out = dates.map(function () { return -1; });
  var take = function (i, ok) {
    for (var j = 0; j < list.length; j++) if (!used[j] && ok(list[j])) { out[i] = j; used[j] = true; return; }
  };
  dates.forEach(function (d, i) { take(i, function (w) { return w.due_date === d && w.status !== 'CANCELLED'; }); });
  dates.forEach(function (d, i) { if (out[i] < 0) take(i, function (w) { return w.due_date === d; }); });
  dates.forEach(function (d, i) { if (out[i] < 0) take(i, function (w) { return String(w.due_date).slice(0, 7) === d.slice(0, 7); }); });
  return out;
}

/** Trạng thái một ngày kế hoạch theo phiếu (như woState của tab Kế hoạch năm) */
function pmFeedWoState_(w, due, today) {
  if (w.status === 'COMPLETED') return w.end_at && String(w.end_at).slice(0, 10) > due ? 'LATE' : 'DONE';
  if (w.status === 'CANCELLED') return 'CANCELLED';
  return due < today ? 'OVERDUE' : 'OPEN';
}

/** feed.maintenance {key, year?, since_rev?} — public; sai mã → FORBIDDEN */
function feedMaintenance_(req) {
  var p = req.payload || {};
  var want = prop_('FEED_KEY_CS') || '';
  if (want.length < FEED_MIN_KEY_ || !ctEqualStr_(String(p.key || ''), want)) throw apiError_('FORBIDDEN');
  if (releasedDot_() < 2) return { rev: '', year: 0, today: todayVN_(), plans: [], server_time: isoVN_(now_()) };
  var today = todayVN_();
  var year = p.year === undefined || p.year === null || p.year === '' ? Number(today.slice(0, 4)) : Number(p.year);
  if (!(year >= 2020 && year <= 2100 && Math.floor(year) === year)) throw validationError_([fieldError_('year', 'INVALID_VALUE')]);
  var st = readState_();
  var rev = pmFeedRev_(st, year, today);
  if (p.since_rev && String(p.since_rev) === rev) return { unchanged: true, rev: rev };
  var tc = tableCache_(PM_FEED_TABLES_, st);
  var from = year + '-01-01', to = year + '-12-31';
  var eqs = {};
  tc.rows('Equipment').forEach(function (e) { eqs[e.equipment_id] = e; });
  var tplRows = {};
  tc.rows('ChecklistTemplates').forEach(function (r) { (tplRows[r.template_id] = tplRows[r.template_id] || []).push(r); });
  var wos = {};
  tc.rows('WorkOrders').forEach(function (w) {
    if (!w.plan_id || w.archived_at || !isDateStr_(w.due_date) || w.due_date < from || w.due_date > to) return;
    (wos[w.plan_id] = wos[w.plan_id] || []).push(w);
  });
  var dir = userDirectory_();
  var nameOf = function (id) { var u = id && dir[id]; return u ? u.display_name || u.employee_code || '' : ''; };
  var plans = [];
  tc.rows('MaintenancePlans').forEach(function (pl) {
    if (pl.archived_at) return;
    var eq = eqs[pl.equipment_id];
    if (!eq || eq.archived_at) return;
    var list = (wos[pl.plan_id] || []).sort(function (a, b) { return String(a.due_date).localeCompare(String(b.due_date)); });
    // Lịch cố định tính từ ngày lập kế hoạch; kế hoạch ngừng không dự kiến sau ngày ngừng (ngày sửa cuối) hay sau hôm nay
    var created = String(pl.created_at || '').slice(0, 10);
    var lo = isDateStr_(created) && created > from ? created : from;
    var hi = to;
    if (pl.active === false) { var stop = String(pl.updated_at || '').slice(0, 10) || today; hi = [to, isDateStr_(stop) ? stop : today, today].sort()[0]; }
    var occ = [], used = {};
    var woOut = function (w, due) {
      var o = { status: pmFeedWoState_(w, due, today), work_order_id: w.work_order_id, work_order_code: w.work_order_code || '' };
      if (w.status === 'COMPLETED') {
        o.done_date = String(w.end_at || w.approved_at || '').slice(0, 10);
        o.done_by_name = nameOf(w.assignee_user_id) || nameOf(w.approved_by);
      }
      return o;
    };
    var hours = pl.interval_type === 'OPERATING_HOURS';
    if (!hours) {
      var dates = pmFeedDates_(pl, lo, hi), pair = pairPlanWos_(dates, list, used);
      dates.forEach(function (d, i) {
        var w = pair[i] < 0 ? null : list[pair[i]];
        var e = w ? woOut(w, d) : { status: d < today ? 'MISSED' : 'PLANNED' };
        e.date = d;
        occ.push(e);
      });
    }
    list.forEach(function (w, i) {
      if (used[i]) return;
      var e = woOut(w, w.due_date);
      e.date = w.due_date;
      if (!hours) e.extra = true;
      occ.push(e);
    });
    occ.sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (!occ.length) return; // năm đó không có ngày kế hoạch, không có phiếu
    var checklist = null;
    if (pl.checklist_template_id && tplRows[pl.checklist_template_id]) {
      var cl = latestChecklist_(pl.checklist_template_id, tplRows[pl.checklist_template_id]);
      if (cl.items.length) {
        var h = cl.items[0];
        checklist = {
          template_id: pl.checklist_template_id, revision: cl.revision, name_vi: h.template_name_vi || '', name_zh: h.template_name_zh || '',
          form_code: h.form_code || '',
          steps: cl.items.slice(0, PM_FEED_STEPS_MAX_).map(function (r) { return { no: Number(r.step_no), label_vi: r.label_vi || '', label_zh: r.label_zh || '' }; })
        };
      }
    }
    plans.push({
      plan_id: pl.plan_id, plan_code: pl.plan_code || '', equipment_id: pl.equipment_id, equipment_code: eq.equipment_code || '',
      equipment_name_vi: eq.name_vi || '', equipment_name_zh: eq.name_zh || '', location_id: eq.location_id || '',
      title_vi: pl.title_vi || '', title_zh: pl.title_zh || '', interval_type: pl.interval_type || '',
      interval_value: pl.interval_value === '' || pl.interval_value === null || pl.interval_value === undefined ? '' : Number(pl.interval_value),
      active: pl.active !== false, checklist: checklist, occurrences: occ
    });
  });
  plans.sort(function (a, b) { return a.equipment_code.localeCompare(b.equipment_code) || a.plan_code.localeCompare(b.plan_code); });
  return { rev: rev, year: year, today: today, plans: plans, server_time: isoVN_(now_()) };
}
