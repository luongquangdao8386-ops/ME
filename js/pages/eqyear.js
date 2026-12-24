// Thiết bị → tab Kế hoạch năm (d4.70): kế hoạch năm của RIÊNG một máy — dải 12 tháng từng việc, nội dung từng kế hoạch theo checklist
// (d4.71: hạng mục – tiêu chuẩn, giới hạn, cách làm), danh sách từng lần (ngày kế hoạch, ngày làm, số phiếu, người làm, kết quả) và tải tệp để đối ứng khi kiểm ISO: PDF có logo + mã biểu mẫu + chỗ ký (máy chủ dựng,
// server/src/48_equipment_year.js) và Excel (dựng trên máy, dùng được cả khi máy chủ chưa lên bản mới). Tính như tab Kế hoạch năm
// của Bảo trì (js/mtyear-model.js) nhưng giữ năm đang xem riêng, không đổi năm của tab đó.
import { bi, biText, esc, api, fmtDate, fmtDateTime, fmtNumber, nameText, isoNowVN, resMsg, b64ToBytes } from '../core.js';
import { ICON, toast, listChunk, wireMore, $ } from '../ui.js';
import { recs, mapOf, byId, today, can } from '../data.js';
import { RELEASED_DOT } from '../shell.js';
import { navigate } from '../router.js';
import { busy } from '../form.js';
import { pct } from '../mtyear-model.js';
import { loadModel, rowInfo, cellHtml, sym, kpiHtml, legendHtml, SYM, stKey, pctText } from './mtyear.js';
import { latestChecklists, stepLimit } from './mtannual.js';
import { loadXlsx, aoaSheet, wrapSheet, workbookFile } from '../xlsx.js';
import { reportLogo, logoBytes, logoSize } from '../report-logo.js';
import { shareFileNow, isTouchMobile } from '../media.js';

let cur = { id: '', year: 0 };   // máy + năm đang xem (đổi máy → về năm nay)
let lastFile = null;             // tệp vừa tạo (iPhone bấm tiếp "Mở / Lưu" trong lần chạm)

const day = (t) => String(t || '').slice(0, 10);

/** Tên tệp như máy chủ (eqYearFileName_): KeHoachBaoTri_<mã máy>_<năm> */
const fileName = (eq, y) => `KeHoachBaoTri_${String(eq.equipment_code || 'TB').replace(/[\\/:*?"<>|\s]+/g, '-')}_${y}`;

/** Mọi lần trong năm của máy, xếp theo ngày: [{e, r}] */
const entriesOf = (m) => m.groups.flatMap((g) => g.rows.flatMap((r) => r.months.flat().map((e) => ({ e, r })))).sort((a, b) => a.e.date.localeCompare(b.e.date));

/** Phần thực hiện của một lần: {href, code, done (ngày làm), who, result, note} */
function doneInfo({ e, r }, vendors) {
  const x = e.ref || {}, v = (id) => { const o = id && vendors.get(id); return o ? o.name || o.vendor_code || '' : ''; };
  const base = { href: rowInfo(r).href, code: '', done: '', who: '', result: '', note: '' };
  if (x.work_order_id) {
    const ok = x.status === 'COMPLETED';
    const notes = [e.extra ? biText('yr.extra') : '', x.due_date !== e.date ? `${biText('mt.due_date')}: ${fmtDate(x.due_date)}` : '', x.status === 'CANCELLED' ? x.cancel_reason || '' : '', ok ? nameText(x, 'result') : ''];
    return { href: '/maintenance/wo/' + x.work_order_id, code: x.work_order_code || '', done: ok ? day(x.end_at || x.approved_at) : '', who: x.assignee_name || '',
      result: ok && x.overall_result ? biText('overall_result.' + x.overall_result) : '', note: notes.filter(Boolean).join('; ') };
  }
  if (r.kind === 'INSPECTION' && x.inspection_id) {
    return { ...base, href: '/inspections/record/' + x.inspection_id, code: x.certificate_number || x.inspection_code || '', done: x.inspection_date, who: v(x.vendor_id),
      result: x.result ? biText('inspection_result.' + x.result) : '', note: x.valid_to ? `${biText('field.valid_to')}: ${fmtDate(x.valid_to)}` : '' };
  }
  if (r.kind === 'SERVICE' && x.performed_at) {
    const d = day(x.performed_at);
    return { ...base, code: r.contract.contract_code || '', done: d, who: v(r.contract.vendor_id), result: x.status ? biText('service_status.' + x.status) : '',
      note: [x.due_date && x.due_date !== d ? `${biText('mt.due_date')}: ${fmtDate(x.due_date)}` : '', nameText(x, 'result')].filter(Boolean).join('; ') };
  }
  return base;
}

function rowsHtml(m) {
  const now = m.today.slice(0, 4) === String(m.year) ? Number(m.today.slice(5, 7)) - 1 : -1;
  return m.groups.flatMap((g) => g.rows).map((r) => {
    const info = rowInfo(r);
    return `<div class="yrow yk-${r.kind.toLowerCase()}"><a class="yrow-label" href="#${esc(info.href)}">${esc(info.title)}<span class="ysub muted">${esc(info.sub)}</span></a>
      <div class="ystrip">${r.months.map((list, i) => `<div class="ysc${i === now ? ' cur' : ''}"><span class="ysm">${i + 1}</span>${cellHtml(list)}</div>`).join('')}</div></div>`;
  }).join('');
}

const two = (vi, zh) => [vi, zh].filter((x, i, a) => x && a.indexOf(x) === i);

/** Nội dung từng kế hoạch của máy theo checklist đang dùng (như eqYearWork_ của máy chủ): [{r, steps: [{text: [Việt, Trung], limit, how}], safety, form}] */
function rowWorks(m, checklists) {
  return m.groups.flatMap((g) => g.rows).filter((r) => r.kind === 'PLAN' || r.kind === 'HOURS').map((r) => {
    const cl = r.plan.checklist_template_id ? checklists.get(r.plan.checklist_template_id) : null, items = cl ? cl.items : [];
    return { r, steps: items.map((it) => ({ text: two(it.label_vi, it.label_zh), limit: stepLimit(it), how: two(it.safety_note_vi, it.safety_note_zh) })),
      safety: two(r.plan.safety_note_vi, r.plan.safety_note_zh).join(' · '), form: items.length ? items[0].form_code || '' : '' };
  });
}

/** Khối "Nội dung bảo trì từng việc": mỗi kế hoạch một thẻ bấm mở; chưa gắn checklist thì báo ngay (tệp đưa ISO sẽ thiếu hạng mục) */
function worksHtml(works, canPlan) {
  if (!works.length) return '';
  const lines = (a) => a.map((x) => `<span class="ey-ln">${esc(x)}</span>`).join('');
  return `<h3 class="ey-h">${bi('yr.eq_work')}</h3>${works.map(({ r, steps, safety, form }) => {
    const info = rowInfo(r), fix = canPlan && navigator.onLine ? ` <a class="link" href="#/maintenance/plans/${esc(r.plan.plan_id)}/edit">${bi('yr.eq_work_fix')}</a>` : '';
    if (!steps.length) return `<div class="ey-work none"><b>${esc(info.title)}</b><p class="small t-amber-text">${bi('yr.eq_work_none')}${fix}</p></div>`;
    return `<details class="ey-work" data-plan="${esc(r.plan.plan_id)}"><summary><span><b>${esc(info.title)}</b><span class="muted small">${[r.plan.plan_code || '', form].filter(Boolean).map(esc).join(' · ')}</span></span>
      <span class="ey-n">${bi('yr.eq_work_n', { N: steps.length })}</span></summary>
      <ol class="yr-steps">${steps.map((s) => `<li>${lines(s.text)}${s.limit ? `<b class="small">${bi('rec.col.limit')}: ${esc(s.limit)}</b>` : ''}${s.how.length ? `<div class="muted small">${lines(s.how)}</div>` : ''}</li>`).join('')}</ol>
      ${safety ? `<p class="small t-amber-text">⚠ ${esc(safety)}</p>` : ''}</details>`;
  }).join('')}`;
}

function listHtml(items, vendors, sig) {
  const { shown, more } = listChunk('eqyear', items, sig);
  return `<ul class="yr-mlist ey-list">${shown.map((it) => {
    const d = doneInfo(it, vendors), { e, r } = it;
    const meta = [d.done ? `${bi('yr.eq_done_date')}: <b>${esc(fmtDate(d.done))}</b>` : '', d.code ? `<span class="code">${esc(d.code)}</span>` : '', esc(d.who), esc(d.result)].filter(Boolean).join(' · ');
    return `<li class="yr-mi"><div class="yr-mtop"><span class="yr-mdate">${e.est ? '≈' : ''}${esc(fmtDate(e.date))}</span>${sym(e)}<span class="small">${bi(e.est ? 'yr.est' : stKey(e.st))}</span></div>
      <a class="yr-mlink" href="#${esc(d.href)}">${esc(rowInfo(r).title)}</a>
      ${meta ? `<p class="small">${meta}</p>` : ''}${d.note ? `<p class="muted small">${esc(d.note)}</p>` : ''}</li>`;
  }).join('')}</ul>${more}`;
}

/** Vẽ tab vào `box` (gọi từ trang hồ sơ thiết bị); đổi năm chỉ vẽ lại tab */
export async function mountEqYear(box, eq) {
  if (cur.id !== eq.equipment_id) { cur = { id: eq.equipment_id, year: Number(today().slice(0, 4)) }; lastFile = null; }
  const y = cur.year;
  const m = await loadModel(y, eq);
  const vendors = await mapOf('VENDOR'), works = rowWorks(m, await latestChecklists());
  const canPdf = RELEASED_DOT >= 3 && (await can('export.pdf')), canPlan = await can('maintenance.plan.edit');
  if (cur.id !== eq.equipment_id || cur.year !== y) return; // đã bấm sang năm/máy khác trong lúc đọc dữ liệu
  const items = entriesOf(m), again = () => mountEqYear(box, eq);
  const newPlan = canPlan && !eq.archived_at ? `<a class="btn small" href="#/maintenance/plans/new?equipment=${esc(eq.equipment_id)}">${ICON.plus}<span>${bi('mt.plan_new')}</span></a>` : '';
  box.innerHTML = `<div class="yr-top"><button type="button" class="icon-btn" id="ey-prev" aria-label="‹ ${y - 1}">${ICON.back}</button>
      <h2>${bi('yr.title', { Y: y })}</h2><button type="button" class="icon-btn flip" id="ey-next" aria-label="${y + 1} ›">${ICON.back}</button></div>
    ${items.length ? `<div class="row ey-files">
        ${canPdf ? `<button type="button" class="btn small primary" id="ey-pdf" ${navigator.onLine ? '' : 'disabled'}>${ICON.download}<span>${bi('yr.eq_pdf')}</span></button>` : ''}
        <button type="button" class="btn small" id="ey-xlsx">${ICON.download}<span>${bi('yr.eq_xlsx')}</span></button>
        <button type="button" class="btn small primary" id="ey-file" hidden><span>${bi('btn.open_save')}</span></button></div>
      ${kpiHtml(m)}${rowsHtml(m)}${legendHtml()}${worksHtml(works, canPlan)}
      <h3 class="ey-h">${bi('yr.eq_list')} <span class="count">${fmtNumber(items.length)}</span></h3>${listHtml(items, vendors, `${eq.equipment_id}:${y}`)}
      ${newPlan ? `<div class="row">${newPlan}</div>` : ''}`
    : `<div class="empty-state">${ICON.calendar}<p class="muted">${bi('yr.eq_empty', { Y: y })}</p>${newPlan}</div>`}`;
  const step = (d) => () => { cur = { id: eq.equipment_id, year: Math.min(2100, Math.max(2020, y + d)) }; lastFile = null; again(); };
  $('#ey-prev', box).addEventListener('click', step(-1));
  $('#ey-next', box).addEventListener('click', step(1));
  wireMore(box, again);
  box.querySelectorAll('.yrow-label, .yr-mlink').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); navigate(a.getAttribute('href').slice(1)); }));
  const openBtn = $('#ey-file', box);
  /** Máy tính tải thẳng; iPhone hiện nút "Mở / Lưu" để chia sẻ trong lần chạm */
  const deliver = (file) => {
    if (isTouchMobile()) { lastFile = file; openBtn.hidden = false; openBtn.focus(); } else shareFileNow(file);
    toast(bi('rpt.export_done', { F: file.name }), 'ok');
  };
  if (openBtn) openBtn.addEventListener('click', () => { if (lastFile) shareFileNow(lastFile); });
  const pdf = $('#ey-pdf', box);
  if (pdf) pdf.addEventListener('click', async () => {
    busy(pdf, true);
    const r = await api('export.pdf', { entity_type: 'EQUIPMENT', entity_id: eq.equipment_id, part: 'YEAR', year: y }, { retry: true, timeoutMs: 90000 });
    busy(pdf, false);
    if (!r.ok) { toast(esc(resMsg(r)), 'err'); return; }
    // Máy chủ chưa dán bản mới bỏ qua `part` và trả Lý lịch thiết bị: không đưa nhầm tệp
    if (r.data.part !== 'YEAR' || Number(r.data.year) !== y) { toast(bi('yr.eq_pdf_old'), 'err'); return; }
    deliver(new File([b64ToBytes(r.data.content_b64)], r.data.file_name, { type: 'application/pdf' }));
    if (!r.data.work && works.length) toast(bi('yr.eq_pdf_nowork'), 'err'); // máy chủ d4.70: PDF chưa có phần nội dung
  });
  const xl = $('#ey-xlsx', box);
  if (xl) xl.addEventListener('click', async () => {
    busy(xl, true);
    try { deliver(await excelFile(eq, m, items, vendors, works)); } catch (e) { toast(bi('yr.export_failed'), 'err'); } finally { busy(xl, false); }
  });
}

const cellText = (list) => list.map((e) => `${e.est ? '≈' : SYM[e.st]}${e.date.slice(8, 10)}${e.st === 'late' ? '*' : ''}${e.extra ? '+' : ''}`).join(' ');

/** Excel của một máy: sheet KH (thông tin máy, 12 tháng, chú giải, chỗ ký), sheet ND (nội dung: hạng mục từng kế hoạch), sheet TH (từng lần) */
async function excelFile(eq, m, items, vendors, works) {
  const X = await loadXlsx();
  const logo = await reportLogo().catch(() => null);
  const loc = eq.location_id ? await byId('LOCATION', eq.location_id) : null;
  const cat = eq.category_id ? (await recs('LOOKUP')).find((l) => l.value_id === eq.category_id) : null;
  const title = biText('yr.eq_title', { Y: m.year }), who = [eq.equipment_code, nameText(eq)].filter(Boolean).join(' · ');
  const t = m.tally, kv = (k, v) => (v ? [[biText(k), v]] : []);
  const aoa = [];
  if (logo) aoa.push([''], [''], [''], ['']);
  aoa.push([title], [who], ...kv('field.location', loc ? [loc.location_code, nameText(loc)].filter(Boolean).join(' · ') : ''), ...kv('field.category', cat ? nameText(cat) : ''),
    ...kv('field.model', eq.model), ...kv('field.serial', eq.serial), [biText('rpt.generated_at'), fmtDateTime(isoNowVN())], [],
    [biText('yr.kpi.planned'), t.planned], [biText('yr.kpi.due'), t.due], [biText('yr.kpi.done'), pctText(pct(t.done, t.due))],
    [biText('yr.kpi.on_time'), pctText(pct(t.onTime, t.due))], [biText('yr.kpi.missed'), t.missed], [],
    [biText('yr.col.work'), biText('yr.col.cycle'), ...Array.from({ length: 12 }, (_, i) => `T${i + 1} · ${i + 1}月`), biText('yr.col.planned'), biText('yr.col.done'), biText('yr.col.on_time')]);
  for (const r of m.groups.flatMap((g) => g.rows)) {
    const info = rowInfo(r);
    aoa.push([info.title, info.sub, ...r.months.map(cellText), r.tally.planned, r.tally.due ? pctText(pct(r.tally.done, r.tally.due)) : '', r.tally.due ? pctText(pct(r.tally.onTime, r.tally.due)) : '']);
  }
  aoa.push([], [biText('yr.eq_legend')], [], [biText('rpt.prepared_by'), '', '', '', '', '', '', biText('rpt.approved_by')]);
  const ws = aoaSheet(X, aoa);
  ws['!cols'] = [{ wch: 34 }, { wch: 30 }, ...Array.from({ length: 12 }, () => ({ wch: 9 })), { wch: 12 }, { wch: 12 }, { wch: 12 }];
  const th = [[title], [who], [], ['#', biText('yr.eq_plan_date'), biText('rec.col.work'), biText('yr.col.cycle'), biText('col.status'), biText('yr.eq_done_date'), biText('rec.col.ref'),
    biText('rec.col.doer'), biText('field.result'), biText('field.note')]];
  items.forEach((it, i) => {
    const d = doneInfo(it, vendors), info = rowInfo(it.r);
    th.push([i + 1, (it.e.est ? '≈ ' : '') + fmtDate(it.e.date), info.title, info.sub, biText(it.e.est ? 'yr.est' : stKey(it.e.st)), d.done ? fmtDate(d.done) : '', d.code, d.who, d.result, d.note]);
  });
  const wt = aoaSheet(X, th);
  wt['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 34 }, { wch: 28 }, { wch: 24 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 34 }];
  const nd = [[title], [who], [], [biText('rec.col.work'), biText('yr.col.cycle'), biText('mt.form_code'), biText('mt.step'), biText('yr.eq_work_item'), biText('rec.col.limit'), biText('yr.eq_work_how')]];
  for (const w of works) {
    const info = rowInfo(w.r), head = [info.title, info.sub, w.form];
    w.steps.forEach((s, i) => nd.push([...head, i + 1, s.text.join('\n'), s.limit, s.how.join('\n')]));
    if (!w.steps.length) nd.push([...head, '', biText('yr.eq_work_none'), '', '']);
    if (w.safety) nd.push([...head, '', `${biText('mt.safety')}: ${w.safety}`, '', '']);
  }
  const wn = wrapSheet(aoaSheet(X, nd));
  wn['!cols'] = [{ wch: 34 }, { wch: 28 }, { wch: 16 }, { wch: 7 }, { wch: 60 }, { wch: 14 }, { wch: 80 }];
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, ws, `KH ${m.year}`);
  if (works.length) X.utils.book_append_sheet(wb, wn, `ND ${m.year}`);
  X.utils.book_append_sheet(wb, wt, `TH ${m.year}`);
  const z = logo ? await logoSize(logo, 60) : null;
  return workbookFile(X, wb, `${fileName(eq, m.year)}.xlsx`, logo ? { sheet: 1, bytes: logoBytes(logo), mime: logo.mime, wPx: z.w, hPx: z.h } : null);
}
