/* 48_equipment_year: PDF "Kế hoạch bảo trì năm của một thiết bị" (d4.70 — người dùng: ISO kiểm máy nào thì tải tệp của máy đó ra đối ứng).
 * export.pdf {entity_type: 'EQUIPMENT', entity_id, part: 'YEAR', year}. Tính như tab Kế hoạch năm của app (js/mtyear-model.js — test so hai
 * bên cùng dữ liệu): kế hoạch bảo trì ghép phiếu, kiểm định, dịch vụ nhà thầu của máy. Ba phần: bảng 12 tháng (ký hiệu + ngày); nội dung
 * từng kế hoạch lấy ở checklist đang dùng (d4.71: hạng mục – tiêu chuẩn, giới hạn đo, cách làm); rồi từng lần: ngày kế hoạch – ngày làm –
 * số phiếu – người làm – kết quả. Máy chủ cũ không hiểu `part` sẽ trả Lý lịch thiết bị, nên trả kèm {part, year} để app nhận ra;
 * work: true = PDF có phần nội dung (máy chủ d4.70 chưa có). */

var EQY_LIST_MAX_ = 500;
var EQY_SYM_ = { planned: '○', done: '●', late: '●', open: '◐', overdue: '✕', missed: '✕', cancelled: '⊘' };
var EQY_ORDER_ = ['done', 'late', 'open', 'overdue', 'missed', 'cancelled', 'planned'];
var EQY_FEED_ST_ = { DONE: 'done', LATE: 'late', OPEN: 'open', OVERDUE: 'overdue', CANCELLED: 'cancelled' };
var EQY_LATE_COLOR_ = '#9A5B00';

/** Tốc độ giờ chạy của máy (như hoursRate của app): 90 ngày tới lần đọc mới nhất, sau lần đặt lại đồng hồ; chưa đủ số liệu → null */
function eqYearRate_(readings) {
  var day = function (r) { return dayNum_(String(r.measured_at).slice(0, 10)); };
  var list = readings.filter(function (r) { return !r.archived_at && r.measured_at && isFinite(Number(r.cumulative_hours)); })
    .sort(function (a, b) { return String(a.measured_at).localeCompare(String(b.measured_at)); });
  var start = 0;
  list.forEach(function (r, i) { if (r.is_reset === true) start = i; });
  var seg = list.slice(start);
  if (seg.length < 2) return null;
  var last = seg[seg.length - 1];
  var win = seg.filter(function (r) { return day(last) - day(r) <= 90; });
  var span = day(last) - day(win[0]), dh = Number(last.cumulative_hours) - Number(win[0].cumulative_hours);
  if (win.length < 2 || span < 7 || !(dh > 0)) return null;
  return { perDay: dh / span, latestHours: Number(last.cumulative_hours), latestDate: String(last.measured_at).slice(0, 10) };
}

/** Ngày ước tính của kế hoạch theo giờ chạy từ hôm nay tới hết năm (như hoursDates của app) */
function eqYearHoursDates_(plan, rate, from, to, today, hasOpen) {
  var n = Number(plan.interval_value);
  if (!rate || !(n > 0)) return [];
  var target = Number(plan.operating_hours_target) > 0 ? Number(plan.operating_hours_target) : (Number(plan.last_done_hours) || 0) + n;
  var step = n / rate.perDay, t0 = dayNum_(today);
  var add = rate.latestHours >= target ? 0 : dayNum_(rate.latestDate) + Math.ceil((target - rate.latestHours) / rate.perDay) - t0;
  if (add < 0) add = 0;
  if (hasOpen) add += Math.round(step);
  var lo = Math.max(dayNum_(from), t0) - t0, hi = dayNum_(to) - t0, out = [];
  for (var g = 0; g < 400 && add <= hi; g++, add += Math.max(1, Math.round(step))) if (add >= lo) out.push(addDaysIso_(today, add));
  return out;
}

/** "Mỗi 3 tháng · 每3个月", "Theo ngày KH năm · 6 ngày", "500 giờ chạy" — như cột Mã · chu kỳ của app */
function eqYearCycle_(pl) {
  if (pl.interval_type === 'DATES') {
    var a = LABELS['mt.interval_type.DATES'], c = LABELS['mt.plan_dates_count'], n = planDatesOf_(pl).length;
    return [a[0] + ' · ' + c[0].replace('{N}', n), a[1] + ' · ' + c[1].replace('{N}', n)].join(' · ');
  }
  var v = fmtNumSrv_(Number(pl.interval_value)), u = LABELS['interval.' + pl.interval_type] || [pl.interval_type, pl.interval_type], e = LABELS['mt.every'];
  return pl.interval_type === 'OPERATING_HOURS' ? v + ' ' + u[0] + ' · ' + v + u[1] : e[0] + ' ' + v + ' ' + u[0] + ' · ' + e[1] + v + u[1];
}

/**
 * Các việc trong năm của một máy: [{kind: PLAN | HOURS | INSPECTION | SERVICE, title, code, sub, plan? (dòng kế hoạch), entries: [{date, st, est?, extra?, code,
 * done (ngày làm), who, result, note}]}]. show = {insp, svc}: người in được xem kiểm định / hợp đồng hay không.
 */
function eqYearRows_(eq, year, today, show) {
  var id = eq.equipment_id, from = year + '-01-01', to = year + '-12-31';
  var inYear = function (d) { return isDateStr_(d) && d >= from && d <= to; };
  var dir = userDirectory_(), rows = [];
  var push = function (row) {
    row.entries.sort(function (a, b) { return a.date.localeCompare(b.date); });
    rows.push(row);
  };

  var wos = {}, openOf = {};
  findAll_('WorkOrders', 'equipment_id', id).forEach(function (w) {
    if (!w.plan_id || w.archived_at || !isDateStr_(w.due_date)) return;
    if (w.status !== 'COMPLETED' && w.status !== 'CANCELLED') openOf[w.plan_id] = true;
    if (inYear(w.due_date)) (wos[w.plan_id] = wos[w.plan_id] || []).push(w);
  });
  var woEntry = function (w, date, extra) {
    var done = w.status === 'COMPLETED', notes = [];
    if (extra) notes.push(lab_('yr.extra'));
    if (w.due_date !== date) notes.push(lab_('mt.due_date') + ': ' + fmtDateVN_(w.due_date));
    if (w.status === 'CANCELLED' && w.cancel_reason) notes.push(String(w.cancel_reason));
    if (done && recBi_(w, 'result')) notes.push(recBi_(w, 'result'));
    var e = { date: date, st: EQY_FEED_ST_[pmFeedWoState_(w, date, today)], code: w.work_order_code || '', done: done ? String(w.end_at || w.approved_at || '').slice(0, 10) : '',
      who: recName_(dir, w.assignee_user_id) || (done ? recName_(dir, w.approved_by) : ''), result: done && w.overall_result ? lab_('overall_result.' + w.overall_result) : '', note: notes.join('\n') };
    if (extra) e.extra = true;
    return e;
  };
  var rate;
  findAll_('MaintenancePlans', 'equipment_id', id).forEach(function (pl) {
    if (pl.archived_at) return;
    var hours = pl.interval_type === 'OPERATING_HOURS';
    var list = (wos[pl.plan_id] || []).sort(function (a, b) { return a.due_date.localeCompare(b.due_date); });
    var row = { kind: hours ? 'HOURS' : 'PLAN', title: recBi_(pl, 'title') || pl.plan_code, code: pl.plan_code || '', sub: eqYearCycle_(pl), plan: pl, entries: [] };
    if (pl.active === false) row.sub += ' · ' + lab_('yr.plan_stopped');
    if (hours) {
      list.forEach(function (w) { row.entries.push(woEntry(w, w.due_date)); });
      if (rate === undefined) rate = eqYearRate_(findAll_('OperatingReadings', 'equipment_id', id));
      if (pl.active !== false) eqYearHoursDates_(pl, rate, from, to, today, !!openOf[pl.plan_id]).forEach(function (d) { row.entries.push({ date: d, st: 'planned', est: true }); });
    } else {
      // Từ ngày lập kế hoạch; kế hoạch ngừng không dự kiến sau ngày ngừng hay sau hôm nay (như feed.maintenance)
      var created = String(pl.created_at || '').slice(0, 10), used = {}, hi = to;
      if (pl.active === false) { var stop = String(pl.updated_at || '').slice(0, 10); hi = [to, isDateStr_(stop) ? stop : today, today].sort()[0]; }
      var dates = pmFeedDates_(pl, isDateStr_(created) && created > from ? created : from, hi);
      pairPlanWos_(dates, list, used).forEach(function (j, i) {
        row.entries.push(j < 0 ? { date: dates[i], st: dates[i] < today ? 'missed' : 'planned' } : woEntry(list[j], dates[i]));
      });
      list.forEach(function (w, j) { if (!used[j]) row.entries.push(woEntry(w, w.due_date, true)); });
    }
    if (pl.active === false && !row.entries.length) return;
    push(row);
  });

  var vendors = {};
  if (show.insp || show.svc) readRows_('Vendors').forEach(function (v) { vendors[v.vendor_id] = v.name || v.vendor_code || ''; });
  if (show.insp) {
    var types = {}, insp = {};
    readRows_('InspectionTypes').forEach(function (t) { types[t.inspection_type_id] = t; });
    readRows_('Inspections').forEach(function (i) { if (!i.archived_at && i.status === 'APPROVED' && inYear(i.inspection_date)) (insp[i.requirement_id] = insp[i.requirement_id] || []).push(i); });
    findAll_('InspectionRequirements', 'equipment_id', id).forEach(function (r) {
      if (r.active === false || r.archived_at) return;
      var row = { kind: 'INSPECTION', title: lab_('home.item_inspection') + ': ' + recBi_(types[r.inspection_type_id], 'name'), code: r.requirement_code || '', sub: '', entries: [] };
      (insp[r.requirement_id] || []).forEach(function (i) {
        row.entries.push({ date: i.inspection_date, st: 'done', code: i.certificate_number || i.inspection_code || '', done: i.inspection_date, who: vendors[i.vendor_id] || '',
          result: i.result ? lab_('inspection_result.' + i.result) : '', note: i.valid_to ? lab_('field.valid_to') + ': ' + fmtDateVN_(i.valid_to) : '' });
      });
      if (inYear(r.current_due_date)) row.entries.push({ date: r.current_due_date, st: r.current_due_date < today ? 'missed' : 'planned' });
      if (row.entries.length) push(row);
    });
  }
  if (show.svc) {
    var cons = {}, svcs = {};
    readRows_('Contracts').forEach(function (c) { cons[c.contract_id] = c; });
    readRows_('ContractServices').forEach(function (s) { if (!s.archived_at && s.contract_equipment_id) (svcs[s.contract_equipment_id] = svcs[s.contract_equipment_id] || []).push(s); });
    findAll_('ContractEquipment', 'equipment_id', id).forEach(function (ce) {
      var c = cons[ce.contract_id];
      if (ce.archived_at || !c || c.archived_at) return;
      var live = c.lifecycle_status === 'ACTIVE', list = svcs[ce.contract_equipment_id] || [];
      var row = { kind: 'SERVICE', title: lab_('home.item_service') + ': ' + recBi_(ce, 'service'), code: c.contract_code || '', sub: '', entries: [] };
      var put = function (e) { if (inYear(e.date)) row.entries.push(e); };
      list.forEach(function (s) {
        if (s.performed_at) {
          var dd = String(s.performed_at).slice(0, 10);
          put({ date: inYear(dd) ? dd : s.due_date, st: s.due_date && dd > s.due_date ? 'late' : 'done', code: c.contract_code || '', done: dd, who: vendors[c.vendor_id] || '',
            result: s.status ? lab_('service_status.' + s.status) : '', note: [s.due_date && s.due_date !== dd ? lab_('mt.due_date') + ': ' + fmtDateVN_(s.due_date) : '', recBi_(s, 'result')].filter(Boolean).join('\n') });
        } else if (s.due_date && live) put({ date: s.due_date, st: s.due_date < today ? 'missed' : 'planned' });
      });
      var nx = ce.next_service_date;
      if (live && inYear(nx) && !list.some(function (s) { return s.due_date === nx; })) put({ date: nx, st: nx < today ? 'missed' : 'planned' });
      if (row.entries.length) push(row);
    });
  }
  var ord = { PLAN: 0, HOURS: 0, INSPECTION: 1, SERVICE: 2 };
  return rows.sort(function (a, b) { return ord[a.kind] - ord[b.kind] || a.code.localeCompare(b.code); });
}

/** Đếm như tally của app: ước tính và phiếu ngoài lịch không vào % */
function eqYearTally_(entries, today) {
  var t = { planned: 0, est: 0, extra: 0, due: 0, done: 0, onTime: 0, missed: 0 };
  entries.forEach(function (e) {
    if (e.est) { t.est++; return; }
    if (e.extra) { t.extra++; return; }
    t.planned++;
    var ok = e.st === 'done' || e.st === 'late';
    if (!ok && !(e.date < today)) return;
    t.due++;
    if (ok) t.done++;
    if (e.st === 'done') t.onTime++;
    if (e.st === 'missed' || e.st === 'overdue' || e.st === 'cancelled') t.missed++;
  });
  return t;
}

/** Ô tháng: "●05", "●05 ✕20"; cùng ký hiệu trên 2 lần → "●×4". Xong trễ thêm dấu * (in đen trắng vẫn phân biệt), ngoài lịch thêm + */
function eqYearCell_(list) {
  var by = {};
  list.forEach(function (e) { var k = e.est ? 'est' : e.st; (by[k] = by[k] || []).push(e); });
  return EQY_ORDER_.concat(['est']).filter(function (k) { return by[k]; }).map(function (k) {
    var s = k === 'est' ? '≈' : EQY_SYM_[k], z = k === 'late' ? '*' : '';
    return by[k].length > 2 ? s + '×' + by[k].length + z : by[k].map(function (e) { return s + e.date.slice(8, 10) + z + (e.extra ? '+' : ''); }).join(' ');
  }).join(' ');
}

/** Bản kế hoạch năm đã duyệt có máy này (để ghi số bản + người duyệt lên tệp); không có → null */
function eqYearApproved_(eq, year) {
  if (releasedDot_() < 5) return null;
  var rec = readRows_('AnnualPlans').filter(function (r) { return Number(r.year) === year && r.status === 'APPROVED' && !r.archived_at; })[0];
  if (!rec) return null;
  try {
    var has = (annualSnapshot_(rec).groups || []).some(function (g) { return g.rows.some(function (r) { return r.equipment_id === eq.equipment_id; }); });
    return has ? rec : null;
  } catch (e) { return null; }
}

/**
 * Nội dung một kế hoạch theo checklist đang dùng (như rowWork của app): {steps: [{text, limit, how}], safety, form}. text, how: tiếng Việt
 * xuống dòng tiếng Trung; how = Lưu ý của bước (tệp nhập 2027 ghi "Cách làm… Không đạt…" ở đây); chưa gắn checklist → steps rỗng.
 */
function eqYearWork_(plan, checklists) {
  var two = function (vi, zh) { return [vi, zh].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join('\n'); };
  var items = plan.checklist_template_id ? latestChecklist_(plan.checklist_template_id, checklists).items : [];
  return {
    steps: items.map(function (it) { return { text: two(it.label_vi, it.label_zh), limit: checklistLimit_(it), how: two(it.safety_note_vi, it.safety_note_zh) }; }),
    safety: annualBi_(plan.safety_note_vi, plan.safety_note_zh), form: items.length ? String(items[0].form_code || '') : ''
  };
}

/** Phần "Nội dung bảo trì từng việc" của PDF: mỗi kế hoạch một dòng tên (mã, các ngày trong năm) và bảng hạng mục */
function eqYearWorkPdf_(pd, rows) {
  var plans = rows.filter(function (r) { return r.plan; });
  if (!plans.length) return;
  var checklists = readRows_('ChecklistTemplates');
  pdfHeading_(pd, lab_('yr.eq_work'), 10);
  plans.forEach(function (r, i) {
    var w = eqYearWork_(r.plan, checklists);
    var days = r.entries.filter(function (e) { return !e.est && !e.extra; }).map(function (e) { return fmtDateVN_(e.date).slice(0, 5); });
    var info = [r.code, days.length && days.length <= 12 ? lab_('yr.eq_plan_date') + ': ' + days.join(', ') : r.sub, w.form ? lab_('mt.form_code') + ': ' + w.form : ''];
    pdfPara_(pd.body.appendParagraph(r.title), { before: i ? 8 : 2, text: true, size: 8, color: PDF_C_.ink, bold: true });
    pdfPara_(pd.body.appendParagraph(info.filter(Boolean).join('  ·  ')), { after: 3, text: true, size: 7, color: PDF_C_.muted });
    if (w.steps.length) {
      // Cột Giới hạn, Cách làm chỉ có khi checklist có ghi
      var cols = [['yr.eq_work_item', 'text', 'text', 70], ['rec.col.limit', 'limit', 'text', 16], ['yr.eq_work_how', 'how', 'text', 100]]
        .filter(function (c) { return c[1] === 'text' || w.steps.some(function (s) { return s[c[1]]; }); });
      pdfTable_(pd, cols.map(function (c) { return lab_(c[0]); }), w.steps.map(function (s) { return cols.map(function (c) { return s[c[1]]; }); }),
        cols.map(function (c) { return c[2]; }), { numbered: true, fontSize: 7, caps: cols.map(function (c) { return c[3]; }) });
    } else pdfNote_(pd, lab_('yr.eq_work_none'));
    if (w.safety) pdfNote_(pd, '⚠ ' + lab_('mt.safety') + ': ' + w.safety);
  });
}

/** Dựng PDF A4 ngang; trả bytes */
function eqYearPdf_(eq, year, ctx) {
  var today = todayVN_(), L = rptLook_();
  var rows = eqYearRows_(eq, year, today, {
    insp: can_(ctx, 'inspection.view', { module: 'inspections' }), svc: can_(ctx, 'contract.view', { module: 'contracts' })
  });
  var all = [];
  rows.forEach(function (r) { r.entries.forEach(function (e) { all.push({ e: e, r: r }); }); });
  all.sort(function (a, b) { return a.e.date.localeCompare(b.e.date); });
  var t = eqYearTally_(all.map(function (x) { return x.e; }), today);
  var pct = function (a) { return t.due ? Math.round(a / t.due * 100) + '%' : '—'; };
  var tl = LABELS['yr.eq_title'], gen = fmtTimeSrv_(isoVN_(now_()));
  var titleVi = tl[0].split('{Y}').join(year), titleZh = tl[1].split('{Y}').join(year);
  var formCode = pdfFormCode_('EQUIPMENT_YEAR'), who = recName_(L.users, ctx.user.user_id);
  var pd = pdfStart_({ wide: true, footer: [titleVi + ' ' + (eq.equipment_code || ''), formCode, lab_('rpt.generated_at') + ': ' + gen].filter(Boolean).join('   ·   ') });
  try {
    var cat = L.lookups[eq.category_id], ap = eqYearApproved_(eq, year);
    pdfHead_(pd, {
      vi: titleVi, zh: titleZh, sub: [eq.equipment_code, recBi_(eq, 'name')].filter(Boolean).join(' · '),
      codes: [[lab_('ap.form_code'), formCode], [lab_('col.code'), eq.equipment_code || ''], [lab_('rpt.generated_at'), gen]],
      left: [[lab_('field.location'), rptLoc_(L, eq.location_id)], [lab_('field.category'), recBi_(cat, 'name')],
        [lab_('field.model') + ' / ' + lab_('field.serial'), [eq.model, eq.serial].filter(Boolean).join(' / ')]].filter(function (x) { return x[1]; }),
      right: [[lab_('rpt.prepared_by'), who], [lab_('yr.eq_approved'), ap ? [ap.annual_plan_code, recName_(L.users, ap.approved_by), fmtDateVN_(ap.approved_at)].filter(Boolean).join(' · ') : '']]
        .filter(function (x) { return x[1]; })
    });
    pdfTiles_(pd, [{ label: lab_('yr.kpi.planned'), value: fmtNumSrv_(t.planned) }, { label: lab_('yr.kpi.due'), value: fmtNumSrv_(t.due) },
      { label: lab_('yr.kpi.done'), value: pct(t.done) }, { label: lab_('yr.kpi.on_time'), value: pct(t.onTime) }, { label: lab_('yr.kpi.missed'), value: fmtNumSrv_(t.missed) }]);

    pdfHeading_(pd, lab_('yr.eq_months'), 8);
    var mh = [], cells = [];
    for (var m = 1; m <= 12; m++) mh.push('T' + m + '\n' + m + '月');
    var body = rows.map(function (r) {
      var months = mh.map(function (x, i) { var mm = annualPad2_(i + 1); return r.entries.filter(function (e) { return e.date.slice(5, 7) === mm; }); });
      cells.push(months);
      var rt = eqYearTally_(r.entries, today);
      return [r.title + '\n' + [r.code, r.sub].filter(Boolean).join(' · ')].concat(months.map(eqYearCell_)).concat([annualCount_(rt.planned, rt.est)]);
    });
    pdfTable_(pd, [lab_('ap.col.work_cycle')].concat(mh).concat([lab_('yr.col.year_sum')]), body, ['text'].concat(mh.map(function () { return 'date'; })).concat(['num']), {
      fontSize: 7, empty: lab_('yr.eq_empty', { Y: year }),
      cellColor: function (i, c) { return c >= 1 && c <= 12 && cells[i][c - 1].length ? eqYearColor_(cells[i][c - 1]) : null; }
    });
    pdfNote_(pd, lab_('yr.eq_legend'));
    eqYearWorkPdf_(pd, rows);

    if (all.length) {
      var shown = all.slice(0, EQY_LIST_MAX_);
      pdfHeading_(pd, lab_('yr.eq_list') + '  ·  ' + lab_('ap.month_count', { N: fmtNumSrv_(all.length) }), 10);
      // Mã kế hoạch để cột riêng: mỗi lần gọn một dòng, bảng không bị cắt đôi dòng ở cuối trang (d4.71, theo tệp thật)
      pdfTable_(pd, [lab_('yr.eq_plan_date'), lab_('rec.col.work'), lab_('col.code'), lab_('col.status'), lab_('yr.eq_done_date'), lab_('rec.col.ref'), lab_('rec.col.doer'), lab_('field.result'), lab_('field.note')],
        shown.map(function (x) {
          var e = x.e;
          return [(e.est ? '≈ ' : '') + fmtDateVN_(e.date), x.r.title, x.r.code || '', lab_(e.est ? 'yr.est' : 'yr.st.' + e.st), fmtDateVN_(e.done || ''), e.code || '', e.who || '', e.result || '', e.note || ''];
        }), ['date', 'text', 'code', 'text', 'date', 'code', 'text', 'text', 'text'], {
          numbered: true, fontSize: 7, caps: [11, 48, null, null, 11, null, 16, null, null], cellColor: function (i, c) { return c === 3 && !shown[i].e.est ? eqYearColor_([shown[i].e]) : null; }
        });
      if (all.length > EQY_LIST_MAX_) pdfNote_(pd, lab_('yr.eq_truncated', { N: EQY_LIST_MAX_, T: all.length }));
    }
    pdfSign_(pd, who);
  } catch (e) {
    try { DriveApp.getFileById(pd.doc.getId()).setTrashed(true); } catch (e2) { /* bỏ qua */ }
    throw e;
  }
  return pdfFinish_(pd);
}

/** Màu ô theo tình trạng nặng nhất: quá hạn/bỏ sót đỏ, xong trễ nâu, xong xanh; dự kiến, đang làm, hủy: màu chữ thường */
function eqYearColor_(list) {
  var has = function (k) { return list.some(function (e) { return !e.est && e.st === k; }); };
  return has('missed') || has('overdue') ? PDF_C_.bad : (has('late') ? EQY_LATE_COLOR_ : (has('done') ? PDF_C_.good : null));
}

/** Tên tệp: KeHoachBaoTri_<mã máy>_<năm> (bỏ ký tự Windows không cho đặt tên) */
function eqYearFileName_(eq, year) { return 'KeHoachBaoTri_' + (String(eq.equipment_code || 'TB').replace(/[\\\/:*?"<>|\s]+/g, '-')) + '_' + year; }
