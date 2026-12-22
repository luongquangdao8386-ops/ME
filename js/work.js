// Phiếu công việc Đợt 2 (bảo trì, sửa chữa): gộp nháp trên máy lên bản máy chủ, điều kiện Gửi nghiệm thu (5.1.1, C8),
// danh sách Công việc (5.2), quyền phía client (chỉ để ẩn/hiện nút; máy chủ kiểm lại)
import { session, bi, badge, esc, nameText, fmtNumber } from './core.js';
import { recs, mapOf, can, today, daysBetween, adminSelf, approvalOff } from './data.js';
import { queueItems, enqueue } from './sync.js';

export const WO_OPEN = new Set(['DRAFT', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_ACCEPTANCE']);
export const REPAIR_OPEN = new Set(['REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_ACCEPTANCE']);
export const PRIORITIES = ['URGENT', 'HIGH', 'NORMAL', 'LOW'];
export const SEVERITIES = ['HIGH', 'MEDIUM', 'LOW'];

export const uid = () => (session.user && session.user.user_id) || '';
export const level = () => Number(session.user && session.user.role_level) || 0;

/** Thao tác của tôi trong hàng chờ (thế hệ dữ liệu hiện tại) */
export async function myQueue() {
  const u = uid();
  return (await queueItems().catch(() => [])).filter((o) => o.user_id === u && o.dataset_epoch === session.epoch);
}

/** Phiếu còn mục của tôi chờ gửi: thao tác tiếp theo của phiếu phải vào hàng chờ, không gửi thẳng (đi trước mục đang chờ) */
export async function hasPending(id) {
  return (await myQueue()).some((o) => (o.entity_id === id || o.parent_id === id) && o.state !== 'REJECTED' && o.state !== 'CONFLICT');
}

/* ---------------- Gộp nháp lên bản máy chủ ---------------- */

/**
 * Phiếu bảo trì + kết quả checklist sau khi áp các mục chờ gửi của tôi (maintenance.execute/submit theo thứ tự).
 * Trả {wo, results, local: bool, pending: [ops], blocked: bool, rejected: [ops]}
 */
export function overlayWorkOrder(wo, results, ops) {
  const mine = ops.filter((o) => o.entity_id === wo.work_order_id || o.parent_id === wo.work_order_id);
  const w = { ...wo };
  const rs = results.map((r) => ({ ...r }));
  const byId = new Map(rs.map((r) => [r.result_id, r]));
  const open = mine.filter((o) => o.state !== 'REJECTED' && o.state !== 'CONFLICT');
  for (const o of open) {
    const p = o.payload || {};
    if (o.action === 'maintenance.execute') {
      // d4.51: không bắt duyệt → phiếu Nháp cũng bắt đầu làm được, người bắt đầu nhận việc nếu chưa giao
      if (w.status === 'ASSIGNED' || (approvalOff() && w.status === 'DRAFT')) {
        w.status = 'IN_PROGRESS';
        if (approvalOff() && !w.assignee_user_id) { w.assignee_user_id = o.user_id || uid(); w.assignee_name = (session.user && session.user.display_name) || ''; }
      }
      for (const k of ['start_at', 'end_at', 'downtime_start_at', 'downtime_end_at', 'downtime_note', 'labor_minutes', 'operating_hours', 'overall_result', 'result_vi', 'result_zh']) {
        if (p[k] !== undefined) w[k] = p[k];
      }
      for (const r of p.results || []) {
        const cur = byId.get(r.result_id);
        if (!cur) continue;
        for (const k of ['result_status', 'measured_value', 'note_vi', 'note_zh']) if (r[k] !== undefined) cur[k] = r[k];
        cur._local = true;
      }
      w._local = true;
    }
    if (o.action === 'maintenance.submit') { w.status = approvalOff() ? 'COMPLETED' : 'PENDING_ACCEPTANCE'; w._local = true; w._local_submit = true; }
  }
  return {
    wo: w, results: rs, local: open.length > 0, pending: open,
    blocked: open.some((o) => o.blocked), rejected: mine.filter((o) => o.state === 'REJECTED' || o.state === 'CONFLICT')
  };
}

/** Phiếu sửa chữa + việc con sau khi áp các mục chờ gửi của tôi (repair.editReport/process/submit) */
export function overlayRepair(rep, tasks, ops) {
  const mine = ops.filter((o) => o.entity_id === rep.repair_id || o.parent_id === rep.repair_id);
  const r = { ...rep };
  const ts = tasks.map((t) => ({ ...t }));
  const open = mine.filter((o) => o.state !== 'REJECTED' && o.state !== 'CONFLICT');
  for (const o of open) {
    const p = o.payload || {};
    if (o.action === 'repair.editReport' || o.action === 'repair.process') {
      if (o.action === 'repair.process' && (r.status === 'ASSIGNED' || (approvalOff() && r.status === 'REPORTED'))) {
        r.status = 'IN_PROGRESS';
        if (approvalOff() && !r.assignee_user_id) { r.assignee_user_id = o.user_id || uid(); r.assignee_name = (session.user && session.user.display_name) || ''; }
      }
      for (const [k, v] of Object.entries(p)) if (k !== 'repair_id' && k !== 'tasks') r[k] = v;
      for (const t of p.tasks || []) {
        const cur = ts.find((x) => x.repair_task_id === t.repair_task_id);
        if (t.remove) { if (cur) cur._removed = true; continue; }
        if (cur) { Object.assign(cur, t, { _local: true }); } else ts.push({ status: 'PENDING', ...t, _local: true });
      }
      r._local = true;
    }
    if (o.action === 'repair.submit') { r.status = approvalOff() ? 'COMPLETED' : 'PENDING_ACCEPTANCE'; r._local = true; r._local_submit = true; }
  }
  return { repair: r, tasks: ts.filter((t) => !t._removed), local: open.length > 0, pending: open, blocked: open.some((o) => o.blocked), rejected: mine.filter((o) => o.state === 'REJECTED' || o.state === 'CONFLICT') };
}

/**
 * Bản ghi máy chủ + phiếu tạo trên máy còn trong hàng chờ. Máy chủ đã ghi mà mất phản hồi thì phiếu có ở cả hai nơi tới khi hàng chờ gửi lại xong
 * → lấy bản máy chủ, không hiện hai lần (d4.58).
 */
export function withLocal(server, local, key) {
  const has = new Set(server.map((r) => r[key]));
  return [...server, ...local.filter((r) => !has.has(r[key]))];
}

/**
 * d4.63 chế độ hồ sơ: không bắt duyệt và máy chủ có thao tác ghi một bước → ô mở sẵn (không phải bấm Bắt đầu), giờ bắt đầu không bắt buộc,
 * việc đã xong lưu một lần. Máy chủ cũ hoặc bật duyệt → như trước.
 */
export async function recordMode(kind) { return approvalOff() && can(kind === 'WO' ? 'maintenance.record' : 'repair.record'); }

/** Phiếu tạo trên máy chưa gửi (maintenance.wo.create/record, repair.report/record): bản giả có nhãn Chờ cấp mã */
export function localCreations(ops) {
  const wos = [], reps = [];
  for (const o of ops) {
    if (o.state === 'REJECTED') continue;
    const p = o.payload || {};
    if (o.action === 'maintenance.wo.create') {
      wos.push({ work_order_id: p.work_order_id, work_order_code: '', equipment_id: p.equipment_id, title_vi: p.title_vi || '', title_zh: p.title_zh || '', due_date: p.due_date || today(), status: 'DRAFT', priority: p.priority || 'NORMAL', created_by: uid(), _local: true, _op: o });
    }
    if (o.action === 'maintenance.record') {
      const end = p.end_at || o.local_created_at;
      wos.push({ ...p, title_vi: p.title_vi || '', title_zh: p.title_zh || '', work_order_code: '', due_date: String(end).slice(0, 10), end_at: end, status: 'COMPLETED', priority: 'NORMAL', created_by: uid(), _local: true, _op: o });
    }
    if (o.action === 'repair.record') {
      reps.push({ ...p, symptom_vi: p.symptom_vi || '', symptom_zh: p.symptom_zh || '', repair_code: '', priority: 'NORMAL', status: 'COMPLETED', reported_by: uid(), reported_at: p.reported_at || o.local_created_at, repair_end_at: p.repair_end_at || o.local_created_at, _local: true, _op: o });
    }
    if (o.action === 'repair.report') {
      reps.push({ repair_id: p.repair_id, repair_code: '', equipment_id: p.equipment_id, symptom_vi: p.symptom_vi || '', symptom_zh: p.symptom_zh || '', severity: p.severity, priority: 'NORMAL', status: 'REPORTED', reported_by: uid(), reported_at: o.local_created_at, stopped_at: p.stopped_at || (p.machine_stopped ? o.local_created_at : ''), _local: true, _op: o });
    }
  }
  return { wos, reps };
}

/* ---------------- Điều kiện Gửi nghiệm thu (5.1.1) — client kiểm trước, máy chủ kiểm lại ---------------- */

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

/**
 * Trả [{field, key, vars?}] — field dạng results[<id>] để cuộn tới mục thiếu đầu tiên (C8).
 * rec: chế độ hồ sơ — không đòi giờ bắt đầu; giờ kết thúc trống thì lấy lúc bấm Hoàn thành.
 */
export function woSubmitIssues(w, results, usage = [], rec = false) {
  const out = [];
  let anyFail = false;
  for (const r of results) {
    const f = `results[${r.result_id}]`;
    const st = r.result_status || 'PENDING';
    if (st === 'FAIL') anyFail = true;
    if (r.required !== false && st !== 'PASS' && st !== 'FAIL') { out.push({ field: f, key: 'mt.issue.item_missing', step: r.step_no, vars: { N: r.step_no } }); continue; }
    const hasNote = !!(String(r.note_vi || '').trim() || String(r.note_zh || '').trim());
    const mv = num(r.measured_value);
    if (r.result_type === 'NUMBER' && r.required !== false && (mv === null || Number.isNaN(mv))) { out.push({ field: f, key: 'mt.issue.item_missing', step: r.step_no, vars: { N: r.step_no } }); continue; }
    if (r.result_type === 'NUMBER' && mv !== null && st === 'PASS' && outOfRange(r, mv) && !hasNote) out.push({ field: f, key: 'mt.issue.range_note', step: r.step_no, vars: { N: r.step_no } });
    if (st === 'FAIL' && !hasNote) out.push({ field: f, key: 'mt.issue.fail_note', step: r.step_no, vars: { N: r.step_no } });
  }
  if (!w.overall_result) out.push({ field: 'overall_result', key: 'mt.issue.overall' });
  else if (anyFail && w.overall_result !== 'FAIL') out.push({ field: 'overall_result', key: 'mt.issue.overall_mismatch' });
  const s = Date.parse(w.start_at || ''), e = Date.parse(w.end_at || '');
  if (!w.start_at && !rec) out.push({ field: 'start_at', key: 'mt.issue.start' });
  if (!w.end_at && !rec) out.push({ field: 'end_at', key: 'mt.issue.end', now: 'end_at' });
  if (w.end_at && ((w.start_at && s > e) || e > Date.now() + 5 * 60000)) out.push({ field: 'end_at', key: 'mt.issue.time_order' });
  if (w.downtime_start_at && !w.downtime_end_at && !String(w.downtime_note || '').trim()) out.push({ field: 'downtime_note', key: 'mt.issue.downtime_note' });
  if (w.downtime_start_at && w.downtime_end_at && Date.parse(w.downtime_start_at) > Date.parse(w.downtime_end_at)) out.push({ field: 'downtime_end_at', key: 'mt.issue.time_order' });
  if (w.downtime_end_at && !w.downtime_start_at) out.push({ field: 'downtime_start_at', key: 'mt.issue.downtime_start' });
  for (const u of usage) if (Number(u.actual_used_qty || 0) < 0 || Number(u.scrap_qty || 0) < 0) out.push({ field: 'usage', key: 'mt.issue.usage' });
  return { issues: out, anyFail };
}

export function outOfRange(r, v) {
  const lo = num(r.min_value), hi = num(r.max_value);
  return (lo !== null && v < lo) || (hi !== null && v > hi);
}

/** Kết quả chung suy từ checklist: đủ mọi mục bắt buộc thì Đạt, có mục Không đạt thì Không đạt; không có checklist hoặc còn thiếu → '' */
export function overallFromChecklist(results) {
  if (!results.length) return '';
  if (results.some((r) => r.result_status === 'FAIL')) return 'FAIL';
  return results.some((r) => (r.required !== false && r.result_status !== 'PASS')) || !results.some((r) => r.result_status === 'PASS') ? '' : 'PASS';
}

export function repairSubmitIssues(r, tasks, rec = false) {
  const out = [];
  if (!r.repair_start_at && !rec) out.push({ field: 'repair_start_at', key: 'rp.issue.start' });
  if (!r.repair_end_at && !rec) out.push({ field: 'repair_end_at', key: 'rp.issue.end', now: 'repair_end_at' });
  if (!r.test_run_result) out.push({ field: 'test_run_result', key: 'rp.issue.test_run' });
  if (r.repair_end_at && ((r.repair_start_at && Date.parse(r.repair_start_at) > Date.parse(r.repair_end_at)) || Date.parse(r.repair_end_at) > Date.now() + 5 * 60000)) out.push({ field: 'repair_end_at', key: 'mt.issue.time_order' });
  if (r.stopped_at && r.restored_at && Date.parse(r.stopped_at) > Date.parse(r.restored_at)) out.push({ field: 'restored_at', key: 'mt.issue.time_order' });
  if (r.stopped_at && !r.restored_at && !String(r.downtime_note || '').trim()) out.push(rec ? { field: 'restored_at', key: 'rp.issue.restored', now: 'restored_at' } : { field: 'downtime_note', key: 'mt.issue.downtime_note' });
  for (const t of tasks) if (t.status === 'PENDING' || t.status === 'IN_PROGRESS') out.push({ field: `tasks[${t.repair_task_id}]`, key: 'rp.issue.task_open', vars: { T: t.task_vi || t.task_zh || '' }, task: t.repair_task_id });
  return out;
}

/**
 * Mục còn thiếu để Gửi nghiệm thu, hiện ngay dưới nút (5.1.1, C8): bấm từng mục để tới ô; giờ kết thúc có nút "Bây giờ",
 * việc con có nút "Xong". leftId: nút "Còn N mục chưa xong" (cuộn tới mục đầu + báo, như trước).
 */
export function issueListHtml(issues, leftId) {
  if (!issues.length) return '';
  const item = (x) => `<li><button type="button" class="link small" data-goto="${esc(x.field)}">${bi(x.key, x.vars)}</button>${x.now ? `<button type="button" class="btn tiny" data-now="${esc(x.now)}">${bi('mt.now')}</button>` : ''}${x.task ? `<button type="button" class="btn tiny" data-task-done="${esc(x.task)}">${bi('task_status.DONE')}</button>` : ''}</li>`;
  return `<div class="issue-box"><button type="button" class="link small" id="${leftId}">${bi('mt.items_left', { N: issues.length })}</button><ul>${issues.map(item).join('')}</ul></div>`;
}

/** Bấm một mục còn thiếu: cuộn tới ô đó và nháy sáng */
export function wireIssueList(view) {
  view.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => {
    const el = view.querySelector(`[data-field="${CSS.escape(b.dataset.goto)}"]`);
    if (!el) return;
    const fold = el.closest('details'); if (fold) fold.open = true; // ô nằm trong "Thêm chi tiết"
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
  }));
}

/* ---------------- Không tự nghiệm thu (4.6) và việc chờ tôi ---------------- */

/** Người không được nghiệm thu phiếu bảo trì: người được giao, người gửi, người lập (trừ SYSTEM), người sửa kết quả checklist */
export function woSelfPeople(w, results) {
  if (adminSelf()) return [];
  return [w.assignee_user_id, w.submitted_by, w.created_by === 'SYSTEM' ? '' : w.created_by,
    ...results.filter((r) => r.updated_by && r.updated_by !== r.created_by).map((r) => r.updated_by)].filter(Boolean);
}
/** Người không được nghiệm thu phiếu sửa: người báo, người gửi, người phụ trách, người làm việc con */
export function repairSelfPeople(r, tasks) {
  if (adminSelf()) return [];
  return [r.reported_by, r.submitted_by, r.assignee_user_id, ...tasks.map((t) => t.assignee_user_id)].filter(Boolean);
}

/**
 * Việc đang chờ tôi (C3/C4): phiếu BT/SC chờ nghiệm thu mà tôi được nghiệm thu, đề nghị vật tư chờ duyệt không phải của tôi.
 * Đếm từ dữ liệu trên máy (đồng bộ xong là mới). Trả [{kind, code, sub, href, at}] cũ trước.
 */
export async function pendingForMe() {
  const u = uid();
  if (!u) return [];
  const [cw, cr, cm, cd] = [await can('maintenance.accept'), await can('repair.accept'), await can('matreq.approve'), await can('circuit.drawing.approve')];
  // d4.18: kế hoạch năm chờ duyệt / bị trả lại / nhắc lập năm sau (tải động: lỗi phần này không làm hỏng ô Chờ bạn xử lý)
  let annual = [];
  try { const m = await import('./pages/mtannual.js'); if (typeof m.annualPending === 'function') annual = await m.annualPending(); } catch (e) { annual = []; }
  if (!cw && !cr && !cm && !cd) return annual;
  const eqs = await mapOf('EQUIPMENT');
  const eqText0 = (id) => { const e = eqs.get(id); return e ? e.equipment_code : ''; };
  const out = [];
  const wos = await recs('WORK_ORDER');
  const reps = await recs('REPAIR');
  if (cw) {
    const res = await recs('WO_RESULT');
    for (const w of wos) {
      if (w.status !== 'PENDING_ACCEPTANCE' || woSelfPeople(w, res.filter((r) => r.work_order_id === w.work_order_id)).includes(u)) continue;
      out.push({ kind: 'WO', code: w.work_order_code, sub: eqText0(w.equipment_id), href: '/maintenance/wo/' + w.work_order_id, at: w.submitted_at || '' });
    }
  }
  if (cr) {
    const tasks = (await recs('REPAIR_TASK')).filter((t) => !t.archived_at);
    for (const r of reps) {
      if (r.status !== 'PENDING_ACCEPTANCE' || repairSelfPeople(r, tasks.filter((t) => t.repair_id === r.repair_id)).includes(u)) continue;
      out.push({ kind: 'REPAIR', code: r.repair_code, sub: eqText0(r.equipment_id), href: '/repairs/' + r.repair_id, at: r.submitted_at || '' });
    }
  }
  if (cm) {
    for (const q of await recs('MATERIAL_REQUEST')) {
      if (q.status !== 'PENDING_APPROVAL' || q.archived_at || (!adminSelf() && (q.requested_by === u || q.created_by === u))) continue;
      const w = q.work_type === 'REPAIR' ? reps.find((x) => x.repair_id === q.work_id) : wos.find((x) => x.work_order_id === q.work_id);
      if (!w) continue;
      const href = q.work_type === 'REPAIR' ? '/repairs/' + q.work_id : '/maintenance/wo/' + q.work_id;
      out.push({ kind: 'MATREQ', code: q.request_code, sub: [w.repair_code || w.work_order_code, eqText0(w.equipment_id)].filter(Boolean).join(' · '), href, at: q.submitted_at || q.requested_at || '' });
    }
  }
  if (cd) {
    // Bản vẽ tủ/lộ chờ duyệt (người tải lên không tự duyệt): bấm tới hồ sơ, mở sẵn tab Tài liệu
    const pns = await mapOf('PANEL'), cis = await mapOf('CIRCUIT');
    for (const d of await recs('DOCUMENT')) {
      if (d.kind !== 'DRAWING' || d.approval_status !== 'DRAFT' || d.active === false || (!adminSelf() && d.created_by === u)) continue;
      const host = d.entity_type === 'CIRCUIT' ? cis.get(d.entity_id) : (d.entity_type === 'PANEL' ? pns.get(d.entity_id) : null);
      if (!host || host.archived_at) continue;
      const href = d.entity_type === 'CIRCUIT' ? `/circuits/c/${d.entity_id}?tab=documents` : `/circuits/p/${d.entity_id}`;
      out.push({ kind: 'DRAWING', code: host.circuit_code || host.panel_code, sub: [d.title_vi || d.title_zh, d.created_by_name].filter(Boolean).join(' · '), href, at: d.created_at || '' });
    }
  }
  return out.concat(annual).sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

/** Ô "Chờ bạn xử lý" (trang chủ, Công việc): mỗi dòng bấm tới phiếu có nút nghiệm thu/duyệt */
export function pendingPanelHtml(items) {
  if (!items.length) return '';
  const label = { WO: 'wk.pending.wo', REPAIR: 'wk.pending.repair', MATREQ: 'wk.pending.matreq', DRAWING: 'wk.pending.drawing',
    ANNUAL: 'wk.pending.annual', ANNUAL_RET: 'wk.pending.annual_returned', ANNUAL_TODO: 'wk.pending.annual_todo' };
  return `<section class="card pending-me"><div class="card-head"><h2>${bi('wk.pending_me')} <span class="badge t-amber">${items.length}</span></h2></div>
    <ul class="list">${items.slice(0, 8).map((x) => `<li><a class="link-row row" href="#${esc(x.href)}"><span class="code">${esc(x.code)}</span><span>${bi(label[x.kind])}</span>${x.sub ? `<span class="muted small">${esc(x.sub)}</span>` : ''}</a></li>`).join('')}</ul>
    ${items.length > 8 ? `<p class="muted small">${bi('wk.pending_more', { N: items.length - 8 })}</p>` : ''}</section>`;
}

/* ---------------- Bước tiếp theo trên phiếu ---------------- */

/**
 * Dòng "Bước tiếp" trên phiếu BT/SC: ai bấm gì tiếp theo. next = {key, vars?, target?, at: 'top' | 'exec', wait?}.
 * here: chỗ đặt dòng ('top' đầu phiếu, 'exec' cuối khung Thực hiện/Xử lý); nút nằm ở chỗ khác thì kèm link "Tới nút".
 */
export function nextStepHtml(next, here) {
  if (!next) return '';
  const go = next.target && next.at !== here ? ` <button type="button" class="link small" data-jump="${esc(next.target)}">${bi('wk.next_go')}</button>` : '';
  return `<p class="next-step${next.wait ? ' wait' : ''}">${bi(next.key, next.vars)}${go}</p>`;
}

/** Link "Tới nút": cuộn tới nút và nháy sáng */
export function wireNextStep(view) {
  view.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => {
    const el = view.querySelector('#' + CSS.escape(b.dataset.jump));
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
  }));
}

/* ---------------- Danh sách Công việc (5.2) ---------------- */

/** Nhóm theo hạn: Quá hạn, Hôm nay, Sắp tới, Chờ nghiệm thu */
function groupOf(kind, rec) {
  if (rec.status === 'PENDING_ACCEPTANCE') return 'PENDING_ACCEPTANCE';
  const d = kind === 'WO' ? rec.due_date : String(rec.reported_at || '').slice(0, 10);
  if (kind === 'REPAIR') return 'TODAY'; // sự cố đang mở luôn là việc cần làm ngay
  const n = daysBetween(today(), d);
  if (n === null) return 'UPCOMING';
  if (n < 0) return 'OVERDUE';
  if (n === 0) return 'TODAY';
  return 'UPCOMING';
}

/**
 * Phiếu bảo trì/sửa chữa đang mở (kể cả phiếu tạo trên máy chưa gửi). opts.mine: chỉ của tôi (được giao, tôi báo/lập).
 * Trả [{kind, id, code, rec, eq, loc, date, group, href, local, sortKey}]
 */
export async function workItems({ mine = false, kinds = ['WO', 'REPAIR'] } = {}) {
  const ops = await myQueue();
  const eqs = await mapOf('EQUIPMENT');
  const locs = await mapOf('LOCATION');
  const tasks = await recs('REPAIR_TASK');
  const u = uid();
  const loc = { wos: [], reps: [] };
  Object.assign(loc, localCreations(ops));
  const out = [];
  if (kinds.includes('WO')) {
    for (const w0 of withLocal(await recs('WORK_ORDER'), loc.wos, 'work_order_id')) {
      if (!WO_OPEN.has(w0.status)) continue;
      const w = w0._local ? w0 : overlayWorkOrder(w0, [], ops).wo;
      if (!WO_OPEN.has(w.status)) continue; // Hoàn thành trên máy, chờ gửi
      // d4.51: không bắt duyệt → phiếu chưa giao ai là việc chung, hiện trong "Của tôi" để ai cũng nhận làm
      if (mine && w.assignee_user_id !== u && w.created_by !== u && !(approvalOff() && !w.assignee_user_id)) continue;
      const e = eqs.get(w.equipment_id);
      out.push({ kind: 'WO', id: w.work_order_id, code: w.work_order_code, rec: w, eq: e, loc: e ? locs.get(e.location_id) : null, date: w.due_date, group: groupOf('WO', w), href: '/maintenance/wo/' + w.work_order_id, local: !!w._local });
    }
  }
  if (kinds.includes('REPAIR')) {
    for (const r0 of withLocal(await recs('REPAIR'), loc.reps, 'repair_id')) {
      if (!REPAIR_OPEN.has(r0.status)) continue;
      const r = overlayRepair(r0, [], ops).repair;
      if (!REPAIR_OPEN.has(r.status)) continue;
      const assignees = [r.assignee_user_id, ...tasks.filter((t) => t.repair_id === r.repair_id).map((t) => t.assignee_user_id)];
      if (mine && !assignees.includes(u) && r.reported_by !== u && !(approvalOff() && !r.assignee_user_id)) continue;
      const e = eqs.get(r.equipment_id);
      out.push({ kind: 'REPAIR', id: r.repair_id, code: r.repair_code, rec: r, eq: e, loc: e ? locs.get(e.location_id) : null, date: String(r.reported_at || '').slice(0, 10), group: groupOf('REPAIR', r), href: '/repairs/' + r.repair_id, local: !!r._local });
    }
  }
  const rank = { OVERDUE: 0, TODAY: 1, PENDING_ACCEPTANCE: 2, UPCOMING: 3 };
  const prio = (x) => PRIORITIES.indexOf(x.rec.priority || 'NORMAL');
  out.sort((a, b) => rank[a.group] - rank[b.group] || String(a.date || '').localeCompare(String(b.date || '')) || prio(a) - prio(b) || String(a.code || '').localeCompare(String(b.code || '')));
  return out;
}

/* ---------------- Hiển thị ---------------- */

export function statusBadge(kind, status) {
  return badge((kind === 'WO' ? 'wo_status.' : 'repair_status.') + status);
}

/** Thẻ phụ: ưu tiên, mức độ (C4) */
export function prioBadges(rec, kind) {
  // Đứng cạnh nhãn mức độ (cùng chữ "Cao") → ghi rõ "Ưu tiên cao"
  const p = rec.priority && rec.priority !== 'NORMAL' ? badge('priority_tag.' + rec.priority) : '';
  const s = kind === 'REPAIR' && rec.severity ? badge('severity.' + rec.severity) : '';
  return [s, p].filter(Boolean).join(' ');
}

export function workTitle(item) {
  const r = item.rec;
  return item.kind === 'WO' ? (r.title_vi || r.title_zh ? biNameSafe(r, 'title') : '') : biNameSafe(r, 'symptom');
}

function biNameSafe(r, f) {
  const vi = r[f + '_vi'] || '', zh = r[f + '_zh'] || '';
  if (vi && zh && vi !== zh) return `<span class="vi">${esc(firstLine(vi))}</span> <span class="zh">${esc(firstLine(zh))}</span>`;
  return esc(firstLine(vi || zh));
}

function firstLine(s) { return String(s).split('\n')[0].slice(0, 140); }

export function eqText(e) { return e ? `${e.equipment_code} · ${nameText(e)}` : ''; }

/** Số lượng theo đơn vị cơ sở (5.4.1: tối đa 3 số lẻ) */
export function qtyText(v, unit) {
  if (v === '' || v === null || v === undefined) return '';
  return `${fmtNumber(v, 3)}${unit ? ' ' + esc(unit) : ''}`;
}

/** Quyền thao tác theo vai trò (chưa xét hồ sơ) */
export async function workPerms() {
  const p = {};
  for (const a of ['maintenance.view', 'maintenance.plan.edit', 'maintenance.checklist.edit', 'maintenance.wo.create', 'maintenance.record', 'maintenance.assign', 'maintenance.execute',
    'maintenance.submit', 'maintenance.accept', 'maintenance.cancel', 'maintenance.hours.record', 'repair.view', 'repair.report', 'repair.record', 'repair.editReport', 'repair.assign',
    'repair.process', 'repair.submit', 'repair.accept', 'repair.cancel', 'repair.reopen', 'matreq.create', 'matreq.submit', 'matreq.approve', 'matreq.cancel',
    'usage.record', 'usage.confirm', 'work.cost.edit', 'part.replace', 'qr.print', 'doc.upload', 'user.pickList']) p[a] = await can(a);
  return p;
}

/** Danh sách người nhận việc (C3/C4 có user.pickList) */
let pickCache = null;
/** Danh sách người làm đã tải (không gọi mạng); null nếu chưa có */
export const pickCached = () => pickCache;

export async function workerPick() {
  if (pickCache) return pickCache;
  const { api } = await import('./core.js');
  const r = await api('user.pickList', {}, { retry: true });
  pickCache = r.ok ? r.data.items : [];
  setTimeout(() => { pickCache = null; }, 60000);
  return pickCache;
}

/** Hàng chờ của phiếu: thêm thao tác gửi tuần tự sau các mục trước của cùng phiếu */
export function queueWork(action, payload, { entity_type, entity_id, expected_version, parent_id = '', chain = true, merge = null, sent = null }) {
  return enqueue(action, payload, { entity_type, entity_id, expected_version, parent_id, chain, merge, sent });
}

/** Gộp hai lần ghi maintenance.execute/repair.process chưa gửi (kết quả theo result_id, việc con theo repair_task_id) */
export function mergeExecPayload(a, b) {
  const out = { ...a, ...b };
  for (const key of ['results', 'tasks']) {
    const idk = key === 'results' ? 'result_id' : 'repair_task_id';
    if (!a[key] && !b[key]) continue;
    const m = new Map((a[key] || []).map((x) => [x[idk], { ...x }]));
    for (const x of b[key] || []) m.set(x[idk], { ...(m.get(x[idk]) || {}), ...x });
    out[key] = [...m.values()];
  }
  return out;
}

