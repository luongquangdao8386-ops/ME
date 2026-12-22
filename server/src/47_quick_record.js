/* 47_quick_record (d4.63 "Lưu hồ sơ"): việc đã làm xong ghi một lần là thành hồ sơ Hoàn thành — không phải Báo → Bắt đầu → Xong.
 * Chỉ chạy khi không bắt duyệt (approvalOff_): bật lại approval_required thì trả FORBIDDEN, luồng nghiệm thu cũ giữ nguyên.
 * Không tự điền mốc thiếu (C9): giờ bắt đầu bỏ trống thì để trống; không tạo kết quả checklist (phiếu có checklist làm theo cách cũ). */

/** Người làm ghi trong hồ sơ: C3/C4 chọn được người khác, người khác thì là chính mình */
function recordDoer_(ctx, p, assignAction, errs) {
  if (!p.assignee_user_id || p.assignee_user_id === ctx.user.user_id) return ctx.user.user_id;
  if (!can_(ctx, assignAction, null) || !isUuidV4_(p.assignee_user_id)) { errs.push(fieldError_('assignee_user_id', 'INVALID_VALUE')); return ''; }
  return p.assignee_user_id;
}

/** Mốc sớm nhất trong các thời điểm đã biết (chuỗi ISO, bỏ trống được) */
function earliest_(list) {
  return list.filter(function (x) { return x && tms_(x) !== null; }).sort(function (a, b) { return tms_(a) - tms_(b); })[0] || '';
}

/**
 * repair.record (KT/C3/C4, offline được): sự cố đã sửa xong.
 * {repair_id, equipment_id, symptom_vi/zh, severity, action_vi/zh, test_run_result, reported_at?, stopped_at?, repair_start_at?,
 *  repair_end_at? (trống = bây giờ), restored_at?, downtime_note?, root_cause_code?, assignee_user_id? (C3/C4)}
 * Giờ báo = giờ gửi kèm, không muộn hơn các mốc khác (nhập bù việc hôm trước thì mã phiếu theo đúng tháng xảy ra).
 */
function repairRecord_(ctx) {
  if (!approvalOff_()) throw apiError_('FORBIDDEN');
  var p = ctx.req.payload || {};
  var errs = [];
  if (!isUuidV4_(p.repair_id)) errs.push(fieldError_('repair_id', 'ID_INVALID'));
  if (!isUuidV4_(p.equipment_id)) errs.push(fieldError_('equipment_id', 'REQUIRED'));
  requireOneLang_(errs, p, null, 'symptom');
  requireOneLang_(errs, p, null, 'action');
  if (SEVERITIES_.indexOf(p.severity) < 0) errs.push(fieldError_('severity', p.severity ? 'INVALID_VALUE' : 'REQUIRED'));
  if (['PASS', 'FAIL'].indexOf(p.test_run_result) < 0) errs.push(fieldError_('test_run_result', p.test_run_result ? 'INVALID_VALUE' : 'REQUIRED'));
  ['reported_at'].concat(REPAIR_TIME_FIELDS_).forEach(function (f) { checkTimeField_(p, f, errs); });
  if (p.downtime_note !== undefined && String(p.downtime_note).length > 500) errs.push(fieldError_('downtime_note', 'INVALID_VALUE'));
  if (p.root_cause_code && !causeOk_(trimStr_(p.root_cause_code))) errs.push(fieldError_('root_cause_code', 'NOT_FOUND'));
  if (Number(ctx.req.expected_version || 0) !== 0) errs.push(fieldError_('expected_version', 'INVALID_VALUE'));
  var doer = recordDoer_(ctx, p, 'repair.assign', errs);
  if (errs.length) throw validationError_(errs);
  var tr = applyTranslations_('Repairs', ['symptom', 'action'], p, null);
  return executeWrite_(ctx, {
    entity_type: 'REPAIR', entity_id: p.repair_id,
    build: function (st) {
      var e2 = [];
      if (findRowNums_('Repairs', 'repair_id', p.repair_id).length) e2.push(fieldError_('repair_id', 'ID_EXISTS'));
      var eq = findOne_('Equipment', 'equipment_id', p.equipment_id);
      if (!eq || eq.archived_at) e2.push(fieldError_('equipment_id', 'NOT_FOUND'));
      if (doer !== ctx.user.user_id && !workerOk_(doer)) e2.push(fieldError_('assignee_user_id', 'NOT_FOUND'));
      var nowIso = isoVN_(now_());
      var t = function (f) { return p[f] ? normTime_(p[f]) : ''; };
      var times = { stopped_at: t('stopped_at'), repair_start_at: t('repair_start_at'), repair_end_at: t('repair_end_at') || nowIso, restored_at: t('restored_at') };
      e2 = e2.concat(repairSubmitErrors_({
        repair_id: p.repair_id, stopped_at: times.stopped_at, repair_start_at: times.repair_start_at, repair_end_at: times.repair_end_at,
        restored_at: times.restored_at, test_run_result: p.test_run_result, downtime_note: p.downtime_note
      }, [], {}));
      if (e2.length) throw validationError_(e2);
      var sent = ctx.req.client_time && timeOk_(ctx.req.client_time) ? normTime_(ctx.req.client_time) : nowIso;
      var at = earliest_([t('reported_at') || sent, times.stopped_at, times.repair_start_at, times.repair_end_at]);
      var su = {};
      var code = allocCode_(st, su, 'REPAIR', null, at.slice(0, 10));
      var qrKey = allocQrKey_();
      var row = cNew_(ctx, {
        repair_id: p.repair_id, repair_code: code, equipment_id: p.equipment_id, reported_by: ctx.user.user_id, reported_at: at,
        symptom_vi: tr.values.symptom_vi, symptom_zh: tr.values.symptom_zh, severity: p.severity, priority: 'NORMAL', status: 'COMPLETED',
        assignee_user_id: doer, stopped_at: times.stopped_at, repair_start_at: times.repair_start_at, repair_end_at: times.repair_end_at,
        restored_at: times.restored_at, root_cause_code: trimStr_(p.root_cause_code || ''),
        action_vi: tr.values.action_vi, action_zh: tr.values.action_zh, labor_cost: '', outside_cost: '',
        acceptance_result: 'PASS', approved_by: ctx.user.user_id, approved_at: nowIso,
        submitted_by: ctx.user.user_id, submitted_at: nowIso, assigned_at: '', cost_currency: '', diagnosis_vi: '', diagnosis_zh: '', vendor_id: '',
        outside_service_vi: '', outside_service_zh: '', test_run_result: p.test_run_result, test_run_note_vi: '', test_run_note_zh: '',
        downtime_note: trimStr_(p.downtime_note || ''), source_work_order_id: '', returned_reason: '', returned_at: '', cancel_reason: '', cancelled_at: '',
        reopen_reason: '', reopened_at: '', i18n_meta: tr.meta
      });
      return {
        writes: [
          { sheet: 'Repairs', mode: 'insert', row: row },
          { sheet: 'QrRegistry', mode: 'insert', row: qrRow_(qrKey, 'REPAIR', p.repair_id, code, '', '') }
        ],
        state: su,
        result: { entity_type: 'REPAIR', entity_id: p.repair_id, display_code: code, qr_key: qrKey, status: 'COMPLETED', record_version: 1, record: projectRow_(ctx, row, 'Repairs') },
        record_version: 1,
        audit: { entity_type: 'REPAIR', entity_id: p.repair_id, before_json: null, after_json: { repair_code: code, equipment_id: p.equipment_id, severity: p.severity, status: 'COMPLETED', repair_end_at: times.repair_end_at, assignee_user_id: doer }, auth_basis: 'APPROVAL_OFF' }
      };
    }
  });
}

/**
 * maintenance.record (KT/C3/C4, offline được): việc bảo trì ngoài kế hoạch đã làm xong.
 * {work_order_id, equipment_id, title_vi/zh, overall_result, start_at?, end_at? (trống = bây giờ), result_vi/zh?, labor_minutes?,
 *  assignee_user_id? (C3/C4)}. Hạn = ngày làm xong. Phiếu theo kế hoạch vẫn làm trên phiếu của kế hoạch (có checklist, có hạn kế tiếp).
 */
function maintenanceRecord_(ctx) {
  if (!approvalOff_()) throw apiError_('FORBIDDEN');
  var p = ctx.req.payload || {};
  var errs = [];
  if (!isUuidV4_(p.work_order_id)) errs.push(fieldError_('work_order_id', 'ID_INVALID'));
  if (!isUuidV4_(p.equipment_id)) errs.push(fieldError_('equipment_id', 'REQUIRED'));
  requireOneLang_(errs, p, null, 'title');
  if (['PASS', 'FAIL'].indexOf(p.overall_result) < 0) errs.push(fieldError_('overall_result', p.overall_result ? 'INVALID_VALUE' : 'REQUIRED'));
  ['start_at', 'end_at'].forEach(function (f) { checkTimeField_(p, f, errs); });
  var lm = p.labor_minutes === undefined || p.labor_minutes === '' || p.labor_minutes === null ? '' : Number(p.labor_minutes);
  if (lm !== '' && !(lm >= 0 && lm <= 100000 && Math.floor(lm) === lm)) errs.push(fieldError_('labor_minutes', 'INVALID_VALUE'));
  if (Number(ctx.req.expected_version || 0) !== 0) errs.push(fieldError_('expected_version', 'INVALID_VALUE'));
  var doer = recordDoer_(ctx, p, 'maintenance.assign', errs);
  if (errs.length) throw validationError_(errs);
  var hasNote = !!(trimStr_(p.result_vi) || trimStr_(p.result_zh));
  var tr = applyTranslations_('WorkOrders', ['title'].concat(hasNote ? ['result'] : []), p, null);
  return executeWrite_(ctx, {
    entity_type: 'WORK_ORDER', entity_id: p.work_order_id,
    build: function (st) {
      var e2 = [];
      if (findRowNums_('WorkOrders', 'work_order_id', p.work_order_id).length) e2.push(fieldError_('work_order_id', 'ID_EXISTS'));
      var eq = findOne_('Equipment', 'equipment_id', p.equipment_id);
      if (!eq || eq.archived_at) e2.push(fieldError_('equipment_id', 'NOT_FOUND'));
      if (doer !== ctx.user.user_id && !workerOk_(doer)) e2.push(fieldError_('assignee_user_id', 'NOT_FOUND'));
      var nowIso = isoVN_(now_());
      var start = p.start_at ? normTime_(p.start_at) : '', end = p.end_at ? normTime_(p.end_at) : nowIso;
      e2 = e2.concat(woSubmitErrors_({ work_order_id: p.work_order_id, start_at: start, end_at: end, overall_result: p.overall_result }, [], {}).errors);
      if (e2.length) throw validationError_(e2);
      var su = {};
      var gen = newWorkOrder_(st, su, {
        id: p.work_order_id, equipment_id: p.equipment_id, equipment: eq, title_vi: tr.values.title_vi, title_zh: tr.values.title_zh,
        title_meta: tr.meta.title, due_date: end.slice(0, 10), priority: 'NORMAL', assignee: '', template_id: '', source: 'MANUAL', created_by: ctx.user.user_id
      });
      var row = Object.assign(gen.wo, {
        status: 'COMPLETED', assignee_user_id: doer, start_at: start, end_at: end, labor_minutes: lm, overall_result: p.overall_result,
        submitted_by: ctx.user.user_id, submitted_at: nowIso, approved_by: ctx.user.user_id, approved_at: nowIso
      });
      if (hasNote) {
        row.result_vi = tr.values.result_vi; row.result_zh = tr.values.result_zh;
        if (tr.meta.result) row.i18n_meta = Object.assign({}, row.i18n_meta || {}, { result: tr.meta.result });
      }
      return {
        writes: [{ sheet: 'WorkOrders', mode: 'insert', row: row }, { sheet: 'QrRegistry', mode: 'insert', row: gen.qr }],
        state: su,
        result: { entity_type: 'WORK_ORDER', entity_id: p.work_order_id, display_code: row.work_order_code, qr_key: gen.qr_key, status: 'COMPLETED', record_version: 1, record: projectRow_(ctx, row, 'WorkOrders') },
        record_version: 1,
        audit: { entity_type: 'WORK_ORDER', entity_id: p.work_order_id, before_json: null, after_json: { work_order_code: row.work_order_code, status: 'COMPLETED', equipment_id: p.equipment_id, end_at: end, overall_result: p.overall_result, assignee_user_id: doer }, auth_basis: 'APPROVAL_OFF' }
      };
    }
  });
}
