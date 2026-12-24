// Thiết bị: EQ-01 danh sách, EQ-02..04 hồ sơ 5 tab, WEB-EQ-01 bảng + vùng hồ sơ; biểu mẫu thêm/sửa (4.4.1, 5.5, 6.3)
import { bi, biText, esc, api, fmtDate, fmtDateTime, fmtNumber, badge, biName, nameText, resMsg, session, uuid, L, ls } from '../core.js';
import { ICON, toast, dialog, h, $, $$, setViewHtml, wireSearch, freshFilters, listChunk, wireMore } from '../ui.js';
import { excelLink } from '../excel-link.js';
import { reportLink, recordPdfBtn, wireRecordPdf } from '../report-link.js';
import { isWide, comingSoon, RELEASED_DOT } from '../shell.js';
import { recs, byId, mapOf, can, invalidate, today } from '../data.js';
import { navigate, back } from '../router.js';
import { app, afterCommit } from '../app.js';
import { pickable, saveEditDraft, sameAsRecord,
  textInput, selectInput, dateInput, numberInput, bilingualInputs, wireForm, readField, showErrors, writeOnline,
  loadFormDraft, saveFormDraft, clearFormDraft, clearOpenFormDraft, busy, unconfirmedAmbiguous, fieldWrap, parseNumberInput, retranslateButton, wireRetranslate
} from '../form.js';
import { conflictDialog } from './drafts.js';
import { docsTabHtml, wireDocsTab } from './docs.js';
import { partsTabHtml, wirePartsTab } from './materials.js';
import { eqCompare, eqCodeCompare } from '../eqsort.js';

const STATUSES = ['RUNNING', 'STOPPED', 'UNDER_REPAIR', 'UNDER_MAINTENANCE', 'STANDBY', 'RETIRED'];
const CRIT = ['HIGH', 'MEDIUM', 'LOW'];
const TABS = ['specs', 'parts', 'documents', 'year', 'history'];

/** Khóa thông số chuẩn 5.5: [đơn vị mặc định, đơn vị cho phép, kiểu giá trị] — khớp SPEC_STD_ của máy chủ */
export const SPEC_STD = {
  voltage: ['V', ['V', 'kV'], 'num'], rated_current: ['A', ['A'], 'num'], electrical_power: ['kW', ['kW', 'W', 'HP'], 'num'],
  frequency: ['Hz', ['Hz'], 'num'], working_pressure: ['bar', ['bar', 'MPa', 'kPa'], 'num'], flow_rate: ['m³/h', ['m³/h', 'L/min', 'L/s'], 'num'],
  speed: ['rpm', ['rpm'], 'num'], dimensions: ['mm', ['mm', 'm'], 'text'], weight: ['kg', ['kg', 't'], 'num'],
  throughput: ['kg/h', ['kg/h', 't/h', 'm³/h'], 'num'], rated_capacity_kva: ['kVA', ['kVA'], 'num']
};
/** Khớp UNITS_ của máy chủ */
const UNITS = ['kWh', 'm³', 'kW', 'kVA', 'W', 'HP', 'V', 'kV', 'A', 'Hz', 'bar', 'MPa', 'kPa', 'm³/h', 'L/min', 'L/s', 'rpm', 'kg/h', 't/h', 'mm²', 'mm', 'm', 'kg', 't', '°C', 'h', 'min', '%', 'cái', 'bộ', 'm²', 'L', 'cuộn', 'hộp', 'MΩ', 'kΩ', 'Ω'];

/** Giá trị + đơn vị (U+00A0 giữa số và đơn vị, 5.4.4) */
export function fmtQty(v, unit) {
  if (v === null || v === undefined || v === '') return '';
  const n = typeof v === 'number' ? fmtNumber(v) : esc(v);
  return unit ? `${n} ${esc(unit)}` : n;
}

/** "1200×800×1500" → "1 200 × 800 × 1 500 mm"; "380/220" giữ nguyên (5.4.1, 5.4.4) */
export function fmtSpecText(t, unit) {
  const parts = String(t).split('×').map((x) => (/^\d+(\.\d+)?$/.test(x.trim()) ? fmtNumber(Number(x)) : esc(x.trim())));
  const v = parts.join('\u00A0×\u00A0');
  return unit ? `${v}\u00A0${esc(unit)}` : v;
}

const lookupOpts = async (group, cur = '') => pickable((await recs('LOOKUP')).filter((l) => l.group_key === group), 'value_id', cur)
  .map((l) => [l.value_id, esc(nameText(l))]);

async function locLabel(id) {
  const l = await byId('LOCATION', id);
  return l ? `${esc(l.location_code)} · ${biName(l)}` : '';
}

/* ======================= Danh sách (EQ-01 / WEB-EQ-01) ======================= */

const filt = { q: '', status: '', location: '', category: '', retired: false };
const FILT0 = { ...filt };
/** Cách xếp danh sách: NAME (mặc định — máy cùng tên đứng liền nhau, #1 #2 #3…) hoặc CODE; nhớ trên máy */
const sortMode = () => (ls.get('eq_sort') === 'CODE' ? 'CODE' : 'NAME');
let selected = new Set();
let retiredCache = null;

async function listRows() {
  let rows = (await recs('EQUIPMENT')).slice();
  if (filt.retired && navigator.onLine) {
    if (!retiredCache) {
      // Đọc hết các trang: máy ngừng sử dụng có thể nằm sau 200 máy đầu (d4.57)
      const got = [];
      let token = '', bad = false;
      do {
        const r = await api('equipment.view', { include_archived: true, page_size: 200, page_token: token }, { retry: true });
        if (!r.ok) { bad = true; break; }
        got.push(...r.data.items.filter((x) => x.archived_at));
        token = r.data.next_page_token || '';
      } while (token);
      if (bad) return withFilters(rows.concat(got.filter((x) => !rows.some((y) => y.equipment_id === x.equipment_id))));
      retiredCache = got;
    }
    rows = rows.concat(retiredCache.filter((x) => !rows.some((y) => y.equipment_id === x.equipment_id)));
  }
  return withFilters(rows);
}

function withFilters(rows) {
  const q = filt.q.toLowerCase();
  return rows.filter((e) => (!filt.status || e.status === filt.status) && (!filt.location || e.location_id === filt.location) &&
      (!filt.category || e.category_id === filt.category) &&
      (!q || [e.equipment_code, e.name_vi, e.name_zh, e.model, e.serial, e.manufacturer].join(' ').normalize('NFC').toLowerCase().includes(q)))
    .sort(sortMode() === 'CODE' ? eqCodeCompare : eqCompare);
}

export async function renderEquipmentList(view, ctx) {
  const { shell, params, query } = ctx;
  freshFilters(ctx, filt, FILT0);
  const wide = isWide();
  const selId = params.id || query.get('sel') || '';
  const canCreate = await can('equipment.create');
  const canPrint = await can('qr.print');
  const excelBtn = await excelLink('equipment');
  const rptBtn = await reportLink('RPT_EQUIPMENT', { location_id: filt.location, status: filt.status });
  shell.setScreen({
    title: 'screen.equipment_list', back: params.id && !wide ? '/equipment' : '/',
    actions: canCreate && !wide ? [{ icon: 'plus', label: biText('btn.add'), onClick: () => navigate('/equipment/bulk'), disabled: !navigator.onLine }] : []
  });
  const rows = await listRows();
  const locs = await mapOf('LOCATION');
  const locOpts = [...locs.values()].filter((l) => l.active !== false).sort((a, b) => String(a.location_code).localeCompare(String(b.location_code)))
    .map((l) => [l.location_id, `${esc(l.location_code)} ${esc(nameText(l))}`]);
  const catOpts = await lookupOpts('EQUIPMENT_CATEGORY');
  const sel = (id, opts, cur, emptyKey) => `<select id="${id}" class="sel" aria-label="${esc(biText(emptyKey))}"><option value="">${bi(emptyKey)}</option>${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const toolbar = `<div class="toolbar">
    <div class="search"><span>${ICON.search}</span><input id="eq-q" type="search" value="${esc(filt.q)}" placeholder="${esc(biText('field.search_placeholder'))}" autocomplete="off"></div>
    <div class="row">
      ${sel('eq-status', STATUSES.filter((s) => s !== 'RETIRED').map((s) => [s, bi('equipment_status.' + s)]), filt.status, 'field.status')}
      ${sel('eq-loc', locOpts, filt.location, 'field.location')}
      ${catOpts.length ? sel('eq-cat', catOpts, filt.category, 'field.category') : ''}
      <select id="eq-sort" class="sel" aria-label="${esc(biText('field.sort_by'))}">${['NAME', 'CODE'].map((m) => `<option value="${m}"${sortMode() === m ? ' selected' : ''}>${bi(m === 'NAME' ? 'sort.name' : 'sort.code')}</option>`).join('')}</select>
      <label class="check inline"><input type="checkbox" id="eq-retired" ${filt.retired ? 'checked' : ''} ${navigator.onLine ? '' : 'disabled'}><span>${bi('field.include_retired')}</span></label>
    </div>
    <div class="row tools">
      ${canCreate && wide ? `<a class="btn small primary" id="eq-add" href="#/equipment/bulk">${ICON.plus}<span>${bi('btn.add')}</span></a>` : ''}
      ${rptBtn}
      ${canPrint && wide ? `<button type="button" class="btn small" id="eq-print" ${selected.size ? '' : 'disabled'}>${ICON.print}<span>${bi('btn.print_qr')}</span> <span class="count">${selected.size ? '(' + selected.size + ')' : ''}</span></button>` : ''}
      ${excelBtn}
    </div>
    <p class="muted small">${bi('field.total', { N: rows.length })}${!navigator.onLine && filt.retired ? ' · ' + bi('sync.need_network') : ''}</p>
  </div>`;
  const { shown, more } = listChunk('equipment', rows, JSON.stringify(filt) + sortMode());
  let body;
  if (wide) {
    body = `<div class="table-wrap eq-table"><table class="tbl"><thead><tr>
      ${canPrint ? `<th class="chk"><input type="checkbox" id="eq-all" aria-label="${esc(biText('btn.print_qr'))}"></th>` : ''}
      <th>${bi('col.code')}</th><th>${bi('col.name')}</th><th>${bi('field.location')}</th><th>${bi('field.model')}</th><th>${bi('field.serial')}</th><th>${bi('field.owner')}</th><th>${bi('field.status')}</th></tr></thead>
      <tbody>${shown.map((e) => `<tr class="click${e.equipment_id === selId ? ' sel' : ''}" data-id="${esc(e.equipment_id)}">
        ${canPrint ? `<td class="chk"><input type="checkbox" data-chk="${esc(e.equipment_id)}" ${selected.has(e.equipment_id) ? 'checked' : ''} ${e.qr_key ? '' : 'disabled'}></td>` : ''}
        <td class="code">${esc(e.equipment_code)}</td><td>${biName(e)}</td>
        <td>${esc((locs.get(e.location_id) || {}).location_code || '')}</td><td>${esc(e.model || '')}</td><td>${esc(e.serial || '')}</td>
        <td>${esc(e.owner_name || '')}</td><td>${badge('equipment_status.' + e.status)}${e.archived_at ? ' ' + badge('tag.archived') : ''}</td></tr>`).join('')}</tbody></table></div>
      ${more}${rows.length ? '' : `<p class="muted">${bi('field.no_records')}</p>`}
      <div id="eq-pane" class="pane">${selId ? '' : ''}</div>`;
  } else {
    body = `<div class="cards">${shown.map((e) => `<a class="card rec-card eq-card" href="#/equipment/${esc(e.equipment_id)}">
      <div class="rec-top"><span class="code">${esc(e.equipment_code)}</span>${badge('equipment_status.' + e.status)}</div>
      <div class="rec-name">${biName(e)}</div>
      <div class="muted small">${esc([(locs.get(e.location_id) || {}).location_code, nameText(locs.get(e.location_id))].filter(Boolean).join(' · '))}</div>
      <div class="muted small">${esc([e.model, e.serial].filter(Boolean).join(' · '))}</div>
      ${e.qr_key ? `<span class="qr-mini" aria-hidden="true">${ICON.qr}</span>` : ''}</a>`).join('') || `<p class="muted">${bi('field.no_records')}</p>`}</div>${more}`;
  }
  setViewHtml(view, toolbar + body);
  // Bộ lọc
  const again = () => renderEquipmentList(view, ctx);
  wireMore(view, again);
  let t = null;
  wireSearch(view, '#eq-q', (v) => { filt.q = v; }, again);
  $('#eq-status', view).addEventListener('change', (e) => { filt.status = e.target.value; again(); });
  $('#eq-loc', view).addEventListener('change', (e) => { filt.location = e.target.value; again(); });
  if ($('#eq-cat', view)) $('#eq-cat', view).addEventListener('change', (e) => { filt.category = e.target.value; again(); });
  $('#eq-sort', view).addEventListener('change', (e) => { ls.set('eq_sort', e.target.value); again(); });
  $('#eq-retired', view).addEventListener('change', (e) => { filt.retired = e.target.checked; retiredCache = null; again(); });
  if (wide) {
    $$('tr[data-id]', view).forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('input')) return;
      navigate('/equipment/' + tr.dataset.id, { replace: !!selId });
    }));
    $$('[data-chk]', view).forEach((c) => c.addEventListener('change', () => { if (c.checked) selected.add(c.dataset.chk); else selected.delete(c.dataset.chk); updPrint(); }));
    const all = $('#eq-all', view);
    if (all) all.addEventListener('change', () => { rows.filter((e) => e.qr_key).forEach((e) => (all.checked ? selected.add(e.equipment_id) : selected.delete(e.equipment_id))); $$('[data-chk]', view).forEach((c) => { c.checked = selected.has(c.dataset.chk); }); updPrint(); });
    const pb = $('#eq-print', view);
    function updPrint() { if (pb) { pb.disabled = !selected.size; pb.querySelector('.count').textContent = selected.size ? `(${selected.size})` : ''; } }
    if (pb) pb.addEventListener('click', () => navigate(`/print?type=EQUIPMENT&ids=${[...selected].join(',')}`));
    if (selId) {
      const pane = $('#eq-pane', view);
      await renderPane(pane, selId, query.get('tab') || 'specs', ctx);
      const row = $(`tr[data-id="${CSS.escape(selId)}"]`, view);
      if (row && ctx.query.get('scroll') !== '0') row.scrollIntoView({ block: 'nearest' });
    }
  }
}

/* ======================= Hồ sơ (EQ-02..04) ======================= */

export async function renderEquipment(view, ctx) {
  if (isWide()) return renderEquipmentList(view, ctx);
  const { shell, params, query } = ctx;
  const eq = await findEquipment(params.id);
  const canEdit = await can('equipment.edit');
  shell.setScreen({
    title: 'screen.equipment', back: '/equipment',
    actions: [
      ...(eq && eq.qr_key ? [{ icon: 'qr', label: biText('btn.view_qr'), onClick: () => navigate(`/qr/EQUIPMENT/${eq.equipment_id}`) }] : []),
      ...(eq && canEdit && !eq.archived_at ? [{ icon: 'edit', label: biText('btn.edit'), onClick: () => navigate(`/equipment/${eq.equipment_id}/edit`), disabled: !navigator.onLine }] : [])
    ]
  });
  view.innerHTML = '<div id="eq-pane" class="pane mobile"></div>';
  await renderPane($('#eq-pane', view), params.id, query.get('tab') || 'specs', ctx);
}

export async function findEquipment(id) {
  let eq = await byId('EQUIPMENT', id);
  if (!eq && navigator.onLine) {
    // Hồ sơ đã lưu trữ (không có trong dữ liệu tải về) — đọc trực tiếp khi có mạng
    const r = await api('equipment.view', { equipment_id: id }, { retry: true });
    if (r.ok) eq = r.data.item;
  }
  return eq;
}

/** Vùng hồ sơ: tóm tắt + 5 tab. Dùng cho trang hồ sơ iPhone và vùng dưới bảng trên web */
async function renderPane(pane, id, tab, ctx) {
  const eq = await findEquipment(id);
  if (!eq) { pane.innerHTML = `<div class="card">${bi(navigator.onLine ? 'qr.unavailable' : 'sync.need_network')}</div>`; return; }
  const showYear = RELEASED_DOT >= 2 && !eq.archived_at && (await can('maintenance.view'));
  // Kế hoạch năm của riêng máy (d4.70): cần quyền xem Bảo trì; máy đã lưu trữ không còn lịch
  const tabs = TABS.filter((t) => t !== 'year' || showYear);
  if (!tabs.includes(tab)) tab = 'specs';
  const wide = isWide();
  const canEdit = await can('equipment.edit');
  const canArchive = await can('equipment.archive');
  const online = navigator.onLine;
  const cat = eq.category_id ? await byId('LOOKUP', eq.category_id) : null;
  const vendor = eq.vendor_id ? await byId('VENDOR', eq.vendor_id) : null;
  const kv = (k, v) => (v ? `<div class="kv"><span>${bi(k)}</span><strong>${v}</strong></div>` : '');
  const work = RELEASED_DOT >= 2 && !eq.archived_at ? await openWorkHtml(eq) : { html: '', buttons: '' };
  // Đợt 3: lối sang Lộ điện khi thiết bị nối tủ hoặc là phụ tải (B2); In/xuất PDF hồ sơ
  const links = RELEASED_DOT >= 3 ? [await (await import('./circuits.js')).equipmentCircuitLinks(eq.equipment_id), await recordPdfBtn('EQUIPMENT', eq.equipment_id)].join('').trim() : '';
  pane.innerHTML = `<section class="card eq-head">
    ${eq.archived_at ? `<p class="banner warn">${bi('eq.archived_banner')} · ${esc(fmtDateTime(eq.archived_at))}</p>` : ''}
    <div class="rec-top"><span class="code big">${esc(eq.equipment_code || biText('tag.pending_code'))}</span>${badge('equipment_status.' + eq.status)}</div>
    <h2 class="eq-name">${biName(eq)}</h2>
    ${retranslateButton('EQUIPMENT', eq.equipment_id, eq, canEdit && !eq.archived_at) ? `<div class="row">${retranslateButton('EQUIPMENT', eq.equipment_id, eq, canEdit && !eq.archived_at)}</div>` : ''}
    <div class="kv-grid">
      ${kv('field.location', await locLabel(eq.location_id))}
      ${kv('field.model', esc(eq.model || ''))}
      ${kv('field.serial', esc(eq.serial || ''))}
    </div>
    <details class="more"${wide ? ' open' : ''}><summary>${bi('eq.summary')}</summary><div class="kv-grid">
      ${kv('field.category', cat ? biName(cat) : '')}
      ${kv('field.manufacturer', esc(eq.manufacturer || ''))}
      ${kv('field.manufacture_year', esc(eq.manufacture_year || ''))}
      ${kv('field.in_service_year', esc(eq.in_service_year || ''))}
      ${kv('field.install_date', esc(fmtDate(eq.install_date)))}
      ${kv('field.warranty_end', esc(fmtDate(eq.warranty_end)))}
      ${kv('field.criticality', eq.criticality ? bi('criticality.' + eq.criticality) : '')}
      ${RELEASED_DOT >= 7 ? kv('field.strict_safety', bi('yes_no.' + (eq.strict_safety === true ? 'YES' : 'NO'))) : ''}
      ${kv('field.registration_no', esc(eq.registration_no || ''))}
      ${kv('field.owner', esc(eq.owner_name || ''))}
      ${kv('field.vendor', vendor ? esc(vendor.vendor_code + ' · ' + vendor.name) : '')}
    </div></details>
    ${wide ? `<div class="row">
      ${eq.qr_key ? `<a class="btn small" href="#/qr/EQUIPMENT/${esc(eq.equipment_id)}">${ICON.qr}<span>${bi('btn.view_qr')}</span></a>` : ''}
      ${canEdit && !eq.archived_at ? `<a class="btn small" href="#/equipment/${esc(eq.equipment_id)}/edit" ${online ? '' : 'aria-disabled="true"'}>${ICON.edit}<span>${bi('btn.edit')}</span></a>` : ''}
      ${canArchive ? `<button type="button" class="btn small" id="eq-arch" ${online ? '' : 'disabled'}>${ICON.archive}<span>${bi(eq.archived_at ? 'btn.unarchive' : 'btn.archive')}</span></button>` : ''}
    </div>` : (canArchive ? `<div class="row"><button type="button" class="btn small" id="eq-arch" ${online ? '' : 'disabled'}>${ICON.archive}<span>${bi(eq.archived_at ? 'btn.unarchive' : 'btn.archive')}</span></button></div>` : '')}
    ${!online && (canEdit || canArchive) ? `<p class="muted small">${bi('sync.need_network')}</p>` : ''}
    ${work.buttons}${work.html}
    ${links ? `<div class="row">${links}</div>` : ''}
  </section>
  <div class="tabs-bar" role="tablist">${tabs.map((t) => `<button type="button" role="tab" class="tab${t === tab ? ' on' : ''}" data-tab="${t}" aria-selected="${t === tab}">${bi('tab.' + t)}</button>`).join('')}</div>
  <section class="card tab-body" id="eq-tab"></section>`;
  const tb = $('#eq-tab', pane);
  const repaint = () => renderPane(pane, id, tab, ctx);
  $$('[data-tab]', pane).forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.tab;
    const base = wide ? `/equipment/${id}?tab=${t}&scroll=0` : `/equipment/${id}?tab=${t}`;
    navigate(base, { replace: true });
  }));
  wireRetranslate(pane, async () => { await afterCommit(); repaint(); });
  wireRecordPdf(pane);
  const hrs = $('#eq-hours', pane);
  if (hrs) hrs.addEventListener('click', async () => { const { hoursDialog } = await import('./maintenance.js'); if (await hoursDialog(eq.equipment_id)) repaint(); });
  const arch = $('#eq-arch', pane);
  if (arch) arch.addEventListener('click', async () => {
    const from = pane.closest('.view-page');
    if (await archiveFlow(eq)) { invalidate(); retiredCache = null; if (eq.archived_at) repaint(); else navigate('/equipment', { replace: true, from }); }
  });
  if (tab === 'specs') { tb.innerHTML = await specsTabHtml(eq); wireSpecs(tb, eq, repaint); }
  if (tab === 'parts') { tb.innerHTML = await partsTabHtml(eq); wirePartsTab(tb, eq, repaint); }
  if (tab === 'documents') { tb.innerHTML = await docsTabHtml('EQUIPMENT', eq); wireDocsTab(tb, 'EQUIPMENT', eq, repaint); }
  if (tab === 'year') await (await import('./eqyear.js')).mountEqYear(tb, eq);
  if (tab === 'history') tb.innerHTML = await historyTabHtml(eq);
}

/** Nút Báo sự cố / Phiếu bảo trì / Ghi giờ chạy và các phiếu đang mở của thiết bị (Đợt 2; quét QR thiết bị → thấy việc đang làm) */
async function openWorkHtml(eq) {
  const id = eq.equipment_id;
  const canRep = await can('repair.report'), canWo = await can('maintenance.wo.create'), canHrs = await can('maintenance.hours.record');
  const hoursPlan = (await recs('MAINTENANCE_PLAN')).some((p) => p.equipment_id === id && p.active !== false && p.interval_type === 'OPERATING_HOURS');
  const { workItems, statusBadge, prioBadges } = await import('../work.js');
  const items = (await workItems({ mine: false })).filter((x) => x.rec.equipment_id === id);
  const buttons = canRep || canWo || canHrs ? `<div class="row">
      ${canRep ? `<a class="btn small primary" href="#/repairs/new?equipment=${esc(id)}">${ICON.repairs}<span>${bi('rp.new')}</span></a>` : ''}
      ${canWo ? `<a class="btn small" href="#/maintenance/wo/new?equipment=${esc(id)}">${ICON.maintenance}<span>${bi('mt.wo_new')}</span></a>` : ''}
      ${canHrs && hoursPlan ? `<button type="button" class="btn small" id="eq-hours">${ICON.sync}<span>${bi('mt.hours_record')}</span></button>` : ''}
    </div>` : '';
  const html = items.length ? `<div class="eq-work"><h3>${bi('eq.open_work')} <span class="count">${items.length}</span></h3><ul class="list">${items.map((x) => `<li><a href="#${esc(x.href)}"><span class="code">${x.code ? esc(x.code) : bi('tag.pending_code')}</span></a>
      ${bi('wk.kind.' + x.kind)} · ${statusBadge(x.kind, x.rec.status)} ${prioBadges(x.rec, x.kind)}</li>`).join('')}</ul></div>` : '';
  return { buttons, html };
}

/* ---------- Tab Thông số (EQ-02) ---------- */

async function specsTabHtml(eq) {
  const specs = (await recs('EQUIPMENT_SPEC')).filter((s) => s.equipment_id === eq.equipment_id)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.spec_key).localeCompare(String(b.spec_key)));
  const canEdit = (await can('equipment.spec.edit')) && !eq.archived_at;
  const online = navigator.onLine;
  return `${specs.length ? `<dl class="specs">${specs.map((s) => `<div class="spec-row" data-spec="${esc(s.spec_id)}">
      <dt>${bi([s.label_vi, s.label_zh])}</dt>
      <dd>${s.value_text ? fmtSpecText(s.value_text, s.unit) : fmtQty(s.value_num, s.unit)}</dd>
      ${canEdit ? `<div class="spec-act"><button type="button" class="icon-btn" data-edit="${esc(s.spec_id)}" ${online ? '' : 'disabled'} aria-label="${esc(biText('btn.edit'))}">${ICON.edit}</button>
        <button type="button" class="icon-btn" data-del="${esc(s.spec_id)}" ${online ? '' : 'disabled'} aria-label="${esc(biText('btn.remove'))}">${ICON.trash}</button></div>` : ''}
    </div>`).join('')}</dl>` : `<p class="muted">${bi('eq.no_specs')}</p>`}
    ${canEdit ? `<div class="row"><button type="button" class="btn small" id="sp-add" ${online ? '' : 'disabled'}>${ICON.plus}<span>${bi('eq.add_spec')}</span></button></div>
      ${online ? '' : `<p class="muted small">${bi('sync.need_network')}</p>`}` : ''}`;
}

function wireSpecs(tb, eq, repaint) {
  const add = $('#sp-add', tb);
  if (add) add.addEventListener('click', async () => { if (await specDialog(eq, null)) repaint(); });
  $$('[data-edit]', tb).forEach((b) => b.addEventListener('click', async () => {
    const s = (await recs('EQUIPMENT_SPEC')).find((x) => x.spec_id === b.dataset.edit);
    if (s && await specDialog(eq, s)) repaint();
  }));
  $$('[data-del]', tb).forEach((b) => b.addEventListener('click', async () => {
    const s = (await recs('EQUIPMENT_SPEC')).find((x) => x.spec_id === b.dataset.del);
    if (!s) return;
    const ok = await dialog({ title: bi('btn.remove'), body: `<p>${bi('eq.remove_spec_confirm')}</p><p><strong>${bi([s.label_vi, s.label_zh])}</strong></p>`, actions: [{ label: bi('btn.cancel'), value: false }, { label: bi('btn.remove'), kind: 'danger', value: true }] });
    if (!ok) return;
    const r = await writeOnline('equipment.spec.edit', { spec_id: s.spec_id, remove: true }, { expected_version: s.record_version });
    if (r.ok) { await afterCommit(); toast(bi('form.saved'), 'ok'); repaint(); } else await handleWriteError(r);
  }));
}

/** Hộp thoại thêm/sửa một dòng thông số; trả true khi đã lưu */
async function specDialog(eq, spec) {
  const custom = (await recs('LOOKUP')).filter((l) => l.group_key === 'SPEC_KEY' && (l.active !== false || (spec && spec.spec_key === l.code)));
  const unitLookups = (await recs('LOOKUP')).filter((l) => l.group_key === 'UNIT' && l.active !== false).map((l) => l.code);
  const keys = Object.keys(SPEC_STD).map((k) => [k, bi('spec.' + k)]).concat(custom.map((l) => [l.code, esc(nameText(l))]));
  if (spec && !keys.some(([k]) => k === spec.spec_key)) keys.push([spec.spec_key, bi([spec.label_vi, spec.label_zh])]);
  const used = new Set((await recs('EQUIPMENT_SPEC')).filter((s) => s.equipment_id === eq.equipment_id && (!spec || s.spec_id !== spec.spec_id)).map((s) => s.spec_key));
  const unitsFor = (k) => (SPEC_STD[k] ? SPEC_STD[k][1] : UNITS.concat(unitLookups));
  const wrap = h(`<div class="modal" role="dialog" aria-modal="true"><div class="modal-card form-card">
    <h2>${bi(spec ? 'btn.edit' : 'eq.add_spec')}</h2>
    <div class="fld" data-field="spec_key"><label for="f-spec_key">${bi('field.spec_key')}</label>
      <select class="inp sel" id="f-spec_key" ${spec ? 'disabled' : ''}><option value="">${bi('field.choose')}</option>${keys.filter(([k]) => !used.has(k) || (spec && spec.spec_key === k)).map(([k, t]) => `<option value="${esc(k)}"${spec && spec.spec_key === k ? ' selected' : ''}>${t}</option>`).join('')}</select><div class="ferr"></div></div>
    <div id="sp-val"></div>
    <p class="form-err err"></p>
    <div class="modal-actions"><button type="button" class="btn" data-x="cancel">${bi('btn.cancel')}</button><button type="button" class="btn primary" data-x="save">${bi('btn.save')}</button></div>
  </div></div>`);
  document.body.appendChild(wrap);
  const keySel = $('#f-spec_key', wrap);
  const paintVal = () => {
    const k = keySel.value;
    const isText = SPEC_STD[k] && SPEC_STD[k][2] === 'text';
    const curUnit = spec ? spec.unit || '' : (SPEC_STD[k] ? SPEC_STD[k][0] : '');
    // Dòng đang có: giữ đơn vị ngoài danh sách (danh mục đã ngừng) và giá trị kiểu kia (nhập từ Excel) — sửa không làm mất (d4.57)
    const units = [...new Set(unitsFor(k).concat(curUnit || []))];
    const has = (v) => v !== '' && v !== null && v !== undefined;
    const withText = k === 'voltage' || (spec && has(spec.value_text));
    $('#sp-val', wrap).innerHTML = (isText
      ? (spec && has(spec.value_num) ? numberInput('value_num', 'field.spec_value', spec.value_num) : '') +
        fieldWrap('value_text', 'field.spec_value', `<input class="inp" id="f-value_text" type="text" maxlength="200" value="${esc(spec ? spec.value_text : '')}" placeholder="1200×800×1500">`)
      : numberInput('value_num', 'field.spec_value', spec ? spec.value_num : '') +
        (withText ? fieldWrap('value_text', 'field.spec_text', `<input class="inp" id="f-value_text" type="text" maxlength="${k === 'voltage' ? 60 : 200}" value="${esc(spec ? spec.value_text : '')}"${k === 'voltage' ? ' placeholder="380/220"' : ''}>`) : '')) +
      fieldWrap('unit', 'field.unit', `<select class="inp sel" id="f-unit">${(SPEC_STD[k] ? [] : [['', '—']]).concat(units.map((u) => [u, u])).map(([v, t]) => `<option value="${esc(v)}"${v === curUnit ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`);
    wireForm(wrap);
  };
  keySel.addEventListener('change', paintVal);
  paintVal();
  return new Promise((resolve) => {
    const close = (v) => { wrap.remove(); resolve(v); };
    $('[data-x="cancel"]', wrap).addEventListener('click', () => close(false));
    $('[data-x="save"]', wrap).addEventListener('click', async (ev) => {
      const k = keySel.value;
      const errs = [];
      if (!k) errs.push({ field: 'spec_key', key: 'field.required' });
      const num = readField(wrap, 'value_num');
      const text = readField(wrap, 'value_text');
      if (Number.isNaN(num)) errs.push({ field: 'value_num', key: 'field.invalid' });
      if ((num === null || num === undefined) && !text) errs.push({ field: 'value_num', key: 'field.required' });
      const amb = unconfirmedAmbiguous(wrap);
      if (amb) errs.push({ field: 'value_num', key: 'field.number_ambiguous', vars: { A: amb.value } });
      if (errs.length) { showErrors(wrap, errs); return; }
      const btn = ev.currentTarget;
      busy(btn, true);
      const payload = { spec_id: spec ? spec.spec_id : uuid(), spec_key: k, value_num: num === undefined ? null : num, value_text: text || '', unit: $('#f-unit', wrap).value };
      if (!spec) payload.equipment_id = eq.equipment_id;
      const r = await writeOnline('equipment.spec.edit', payload, { expected_version: spec ? spec.record_version : 0 });
      busy(btn, false);
      if (r.ok) { await afterCommit(); toast(bi('form.saved'), 'ok'); close(true); return; }
      if (r.code === 'VALIDATION_ERROR') { showErrors(wrap, r.errors); return; }
      close(false);
      await handleWriteError(r);
    });
  });
}

/* ---------- Tab Lịch sử ---------- */

async function historyTabHtml(eq) {
  const items = [];
  if (eq.created_at) items.push({ at: eq.created_at, html: `${bi('history.created')}${eq.created_by_name ? ' · ' + esc(eq.created_by_name) : ''}` });
  const mats = await mapOf('MATERIAL');
  const wos = RELEASED_DOT >= 2 ? await mapOf('WORK_ORDER') : new Map();
  const reps = RELEASED_DOT >= 2 ? await mapOf('REPAIR') : new Map();
  const matLink = (m) => (m ? `<a href="#/materials/${esc(m.material_id)}">${esc(m.material_code)}</a> ${esc(nameText(m))}` : '');
  for (const ev of (await recs('EQUIPMENT_PART_EVENT')).filter((x) => x.equipment_id === eq.equipment_id)) {
    const m = mats.get(ev.material_id);
    const old = ev.old_material_id && ev.old_material_id !== ev.material_id ? mats.get(ev.old_material_id) : null;
    const w = ev.work_type === 'WORK_ORDER' ? wos.get(ev.work_id) : (ev.work_type === 'REPAIR' ? reps.get(ev.work_id) : null);
    const wLink = w ? ` · <a href="#/${ev.work_type === 'WORK_ORDER' ? 'maintenance/wo' : 'repairs'}/${esc(ev.work_id)}">${esc(w.work_order_code || w.repair_code || '')}</a>` : '';
    items.push({ at: ev.occurred_at || ev.created_at, html: `<span class="kind">${bi('history.part_events')}</span> ${L['part_event.' + ev.event_type] ? bi('part_event.' + ev.event_type) : esc(ev.event_type)} · ${old ? `${matLink(old)} → ` : ''}${matLink(m)}${ev.quantity ? ' · ' + fmtQty(ev.quantity, ev.unit) : ''}${wLink}${ev.created_by_name ? ' · ' + esc(ev.created_by_name) : ''}` });
  }
  const ces = (await recs('CONTRACT_EQUIPMENT')).filter((x) => x.equipment_id === eq.equipment_id);
  const contracts = await mapOf('CONTRACT');
  for (const ce of ces) {
    const c = contracts.get(ce.contract_id);
    if (c) items.push({ at: c.start_date || ce.created_at, html: `<span class="kind">${bi('history.contracts')}</span> <a href="#/contracts/${esc(c.contract_id)}">${esc(c.contract_code)}</a> ${biName(c, 'title')} · ${esc(fmtDate(c.start_date))} – ${esc(fmtDate(c.end_date))}` });
  }
  const reqs = (await recs('INSPECTION_REQUIREMENT')).filter((r) => r.equipment_id === eq.equipment_id);
  const insp = await recs('INSPECTION');
  const types = await mapOf('INSPECTION_TYPE');
  for (const r of reqs) {
    for (const i of insp.filter((x) => x.requirement_id === r.requirement_id)) {
      const t = types.get(r.inspection_type_id);
      items.push({ at: i.inspection_date, html: `<span class="kind">${bi('history.inspections')}</span> <a href="#/inspections/record/${esc(i.inspection_id)}">${esc(i.inspection_code || '')}</a> ${t ? esc(nameText(t)) : ''} · ${badge('inspection_result.' + i.result)} ${badge('cert_status.' + i.status)}` });
    }
  }
  // Đợt 2: phiếu bảo trì, sửa chữa, giờ chạy
  if (RELEASED_DOT >= 2) {
    for (const w of (await recs('WORK_ORDER')).filter((x) => x.equipment_id === eq.equipment_id)) {
      items.push({ at: w.end_at || w.approved_at || w.due_date, html: `<span class="kind">${bi('module.maintenance')}</span> <a href="#/maintenance/wo/${esc(w.work_order_id)}">${esc(w.work_order_code)}</a> ${biName(w, 'title')} · ${badge('wo_status.' + w.status)}${w.overall_result ? ' ' + badge('overall_result.' + w.overall_result) : ''}${w.assignee_name ? ' · ' + esc(w.assignee_name) : ''}` });
    }
    for (const r of (await recs('REPAIR')).filter((x) => x.equipment_id === eq.equipment_id)) {
      items.push({ at: r.reported_at, html: `<span class="kind">${bi('module.repairs')}</span> <a href="#/repairs/${esc(r.repair_id)}">${esc(r.repair_code)}</a> ${biName(r, 'symptom')} · ${badge('repair_status.' + r.status)}${r.severity ? ' ' + badge('severity.' + r.severity) : ''}` });
    }
    for (const h0 of (await recs('OPERATING_READING')).filter((x) => x.equipment_id === eq.equipment_id)) {
      items.push({ at: h0.measured_at, html: `<span class="kind">${bi('mt.hours')}</span> ${fmtQty(h0.cumulative_hours, 'h')}${h0.is_reset ? ' · ' + badge('mt.hours_reset_tag') : ''}${h0.reading_user_name ? ' · ' + esc(h0.reading_user_name) : ''}${h0.note ? ' · ' + esc(h0.note) : ''}` });
    }
  }
  items.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  return items.length ? `<ul class="timeline">${items.map((x) => `<li><span class="when">${esc(x.at && x.at.length > 10 ? fmtDateTime(x.at) : fmtDate(x.at))}</span><span class="what">${x.html}</span></li>`).join('')}</ul>`
    : `<p class="muted">${bi('history.empty')}</p>`;
}

/* ---------- Lưu trữ / dùng lại ---------- */

async function archiveFlow(eq) {
  const unarch = !!eq.archived_at;
  const v = await dialog({
    title: bi(unarch ? 'eq.unarchive_title' : 'eq.archive_title'),
    body: `<p class="muted small">${unarch ? '' : bi('eq.archive_help')}</p>
      ${unarch ? `<label for="ar-status">${bi('field.new_status')}</label><select id="ar-status" class="inp sel">${STATUSES.filter((s) => s !== 'RETIRED').map((s) => `<option value="${s}">${bi('equipment_status.' + s)}</option>`).join('')}</select>` : ''}
      <label for="ar-reason">${bi('field.reason')} <span class="req">*</span></label><input id="ar-reason" type="text" maxlength="300">`,
    actions: [{ label: bi('btn.cancel'), value: null }, { label: bi(unarch ? 'btn.unarchive' : 'btn.archive'), kind: unarch ? 'primary' : 'primary danger', read: (w) => ({ reason: $('#ar-reason', w).value.trim(), status: unarch ? $('#ar-status', w).value : '' }) }]
  });
  if (!v) return false;
  if (!v.reason) { toast(bi('field.reason_required'), 'err'); return false; }
  const r = await writeOnline(unarch ? 'equipment.unarchive' : 'equipment.archive', unarch ? { equipment_id: eq.equipment_id, reason: v.reason, status: v.status } : { equipment_id: eq.equipment_id, reason: v.reason }, { expected_version: eq.record_version });
  if (r.ok) { await afterCommit(); toast(bi('form.saved'), 'ok'); return true; }
  await handleWriteError(r);
  return false;
}

/** Lỗi ghi chung: phiên/epoch đã do app xử lý; còn lại báo song ngữ */
export async function handleWriteError(r) {
  if (['AUTH_REQUIRED', 'SESSION_EXPIRED', 'DATASET_RESET', 'MUST_CHANGE_PIN'].includes(r.code)) return;
  if (r.code === 'NETWORK_ERROR' || r.code === 'UNKNOWN_RESULT') { toast(bi('err.unknown_result'), 'err'); return; }
  if (r.code === 'VERSION_CONFLICT') { await handleConflict(r); return; }
  const extra = (r.errors || []).map((e) => `${e.message_vi || e.code} · ${e.message_zh || ''}`).join('; ');
  toast(`${esc(resMsg(r))}${extra ? ' — ' + esc(extra) : ''}`, 'err');
}

/* ---------------- Xung đột chung (rà soát d4.43) ----------------
 * Trước: ngoài Thiết bị / Vật tư, mọi biểu mẫu sửa và nút thao tác gặp VERSION_CONFLICT chỉ báo "Xung đột, cần xử lý"; bấm Lưu lại vẫn
 * xung đột (phiên bản cũ) → người dùng mắc kẹt. Nay: tải bản mới; biểu mẫu có ô đã sửa → hộp "Bản của tôi / Bản máy chủ":
 * Dùng bản máy chủ (mở lại biểu mẫu theo bản mới) hoặc Sửa tiếp trên bản máy chủ (mở lại rồi điền lại đúng các ô tôi đã sửa).
 * Nút thao tác (duyệt, nhận việc…) → tải bản mới, mở lại màn, báo xem lại. Hộp thoại đang mở → báo đóng rồi mở lại. */

/** Khóa của ô: name, không có thì id dạng f-<khóa> */
const fieldKey = (el) => el.name || (el.id && el.id.startsWith('f-') ? el.id.slice(2) : '');

/** Ô người dùng đã đổi so với lúc dựng biểu mẫu (so với defaultValue / defaultChecked / defaultSelected) */
function changedFields(form) {
  const out = {};
  for (const el of form.elements) {
    const k = fieldKey(el);
    if (!k || el.disabled || ['button', 'submit', 'file', 'reset'].includes(el.type)) continue;
    if (el.type === 'checkbox') { if (el.checked !== el.defaultChecked) out[k] = { v: el.checked, d: el.defaultChecked }; continue; }
    if (el.type === 'radio') { if (el.checked && !el.defaultChecked) out[k] = { v: el.value, d: null }; continue; }
    if (el.tagName === 'SELECT') {
      const def = [...el.options].find((o) => o.defaultSelected) || el.options[0];
      if (def && el.value !== def.value) out[k] = { v: el.value, d: def.value };
      continue;
    }
    if (el.value !== el.defaultValue) out[k] = { v: el.value, d: el.defaultValue };
  }
  return out;
}

/** Giá trị đang hiện của ô (sau khi biểu mẫu mở lại theo bản máy chủ) */
const curOf = (el) => (el.type === 'checkbox' ? el.checked : el.value);

function fieldLabel(form, k) {
  const lb = form.querySelector(`[data-field="${CSS.escape(k)}"] label`) || form.querySelector(`label[for="f-${CSS.escape(k)}"]`);
  return lb ? lb.innerHTML.replace(/<span class="req">.*?<\/span>/, '') : esc(k);
}

async function handleConflict(r) {
  // Đã sang màn khác trong lúc chờ lưu: biểu mẫu đang mở là của việc khác, không so và không mở lại nó
  if (r.left) { await afterCommit().catch(() => {}); toast(`${bi('form.left_not_saved')}: ${esc(resMsg(r))}`, 'err'); return; }
  if (document.querySelector('.modal')) { await afterCommit().catch(() => {}); toast(bi('conflict.reopen'), 'err'); return; }
  const view = document.querySelector('.view-page:last-child');
  const form = view && view.querySelector('form');
  const route = location.hash.slice(1) || '/';
  const changed = form ? changedFields(form) : {};
  await afterCommit().catch(() => {});
  if (!form || !Object.keys(changed).length) { toast(bi('conflict.reloaded'), 'err'); navigate(route, { replace: true }); return; }
  const mine = Object.fromEntries(Object.entries(changed).map(([k, x]) => [k, x.v]));
  const fields = Object.keys(mine).map((k) => ({ key: k, label: fieldLabel(form, k) }));
  const choice = await conflictDialog({ mine, server: (r.data && r.data.server) || {}, fields });
  if (!choice) return;
  await clearOpenFormDraft();
  navigate(route, { replace: true });
  if (choice !== 'edit') return;
  // Chờ biểu mẫu dựng lại theo bản mới rồi điền lại các ô tôi đã sửa
  let nf = null;
  for (let i = 0; i < 50 && !nf; i++) {
    await new Promise((res) => setTimeout(res, 100));
    const f = document.querySelector('.view-page:last-child form');
    if (f && f !== form && f.isConnected) nf = f;
  }
  if (!nf) return;
  // Ô chỉ tôi sửa: điền lại. Ô người kia CŨNG vừa sửa (bản máy chủ khác lúc tôi mở): giữ bản máy chủ, ghi "Bản của tôi: …" dưới ô —
  // không tự ghi đè thay đổi của người khác (người dùng tự chọn rồi gõ lại nếu muốn)
  let both = 0;
  for (const [k, x] of Object.entries(changed)) {
    const els = [...nf.elements].filter((el) => fieldKey(el) === k);
    if (!els.length) continue;
    const el0 = els[0];
    const serverChanged = el0.type !== 'radio' && x.d !== null && String(curOf(el0)) !== String(x.d) && String(curOf(el0)) !== String(x.v);
    if (serverChanged) {
      both++;
      const wrap = el0.closest('.fld') || el0.parentElement;
      if (wrap) {
        let hint = wrap.querySelector('.hint');
        if (!hint) { hint = document.createElement('div'); hint.className = 'hint'; wrap.insertBefore(hint, wrap.querySelector('.ferr')); }
        hint.innerHTML = `${bi('form.my_value')}: <strong>${esc(x.v === true ? '✓' : x.v === false ? '✗' : x.v)}</strong>`;
      }
      continue;
    }
    els.forEach((el) => {
      if (el.type === 'checkbox') el.checked = x.v === true;
      else if (el.type === 'radio') el.checked = el.value === x.v;
      else el.value = x.v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  if (both && !nf.querySelector('.banner.warn.conflict-both')) nf.insertAdjacentHTML('afterbegin', `<p class="banner warn conflict-both">${bi('form.server_loaded')}</p>`);
  toast(bi('conflict.kept'), 'ok');
}

/* ======================= Biểu mẫu thêm/sửa ======================= */

// d4.37: in_service_year, strict_safety, registration_no (biểu ISO 02-01, 06-05) chỉ hiện khi máy chủ đã migrateSchema 1.5.7 (đợt 7);
// ô không có trên form → readField trả undefined → không gửi
const EQ_FIELDS = ['equipment_code', 'category_id', 'location_id', 'vendor_id', 'manufacturer', 'model', 'serial', 'manufacture_year', 'in_service_year', 'install_date', 'warranty_end', 'status', 'criticality', 'strict_safety', 'registration_no', 'owner_user_id'];
const YEAR_FIELDS = ['manufacture_year', 'in_service_year'];

export async function renderEquipmentForm(view, ctx) {
  const { shell, params } = ctx;
  const isNew = !params.id;
  shell.setScreen({ title: isNew ? 'screen.equipment_new' : 'screen.equipment_edit', back: isNew ? '/equipment' : `/equipment/${params.id}` });
  if (!navigator.onLine) { view.innerHTML = `<div class="card">${bi('sync.need_network')}</div>`; return; }
  if (!(await can(isNew ? 'equipment.create' : 'equipment.edit'))) { view.innerHTML = `<div class="card">${bi('err.forbidden')}</div>`; return; }
  let rec = isNew ? { status: 'RUNNING' } : await findEquipment(params.id);
  if (!rec) { view.innerHTML = `<div class="card">${bi('err.not_found')}</div>`; return; }
  // Đã lưu trữ: phải Dùng lại trước (nút ở trang hồ sơ) — mở form rồi mới báo lỗi lúc Lưu là mất công điền
  if (!isNew && rec.archived_at) { navigate(`/equipment/${params.id}`, { replace: true }); return; }
  const draftKey = isNew ? 'equipment:new' : `equipment:${params.id}`;
  const draft = await loadFormDraft(draftKey);
  const mine = ctx.mine || null; // giá trị của tôi khi sửa tiếp trên bản máy chủ
  const vals = { ...rec, ...(draft || {}) };
  const locs = pickable(await recs('LOCATION'), 'location_id', vals.location_id).sort((a, b) => String(a.location_code).localeCompare(String(b.location_code)));
  const vendors = pickable(await recs('VENDOR'), 'vendor_id', vals.vendor_id);
  const cats = await lookupOpts('EQUIPMENT_CATEGORY', vals.category_id);
  let users = [];
  if (await can('user.pickList')) {
    const r = await api('user.pickList', {}, { retry: true });
    if (r.ok) users = r.data.items;
  }
  if (rec.owner_user_id && !users.some((u) => u.user_id === rec.owner_user_id)) users.push({ user_id: rec.owner_user_id, employee_code: '', display_name: rec.owner_name || rec.owner_user_id });
  const d7 = RELEASED_DOT >= 7;
  const mineHint = (f) => (mine && Object.prototype.hasOwnProperty.call(mine, f) && String(mine[f] ?? '') !== String(rec[f] ?? '') ? `${bi('form.my_value')}: <strong>${esc(mine[f])}</strong>` : '');
  view.innerHTML = `<form class="card form-card" novalidate>
    ${isNew ? `<p class="muted small"><a href="#/equipment/bulk" id="eq-to-bulk">${bi('screen.equipment_bulk')}</a></p>` : ''}
    ${draft ? `<p class="banner info">${bi('form.draft_restored')} <button type="button" class="btn tiny" id="fd-discard">${bi('form.discard_draft')}</button></p>` : ''}
    ${mine ? `<p class="banner warn">${bi('form.server_loaded')}</p>` : ''}
    <div class="form-grid">
      ${textInput('equipment_code', 'field.equipment_code', vals.equipment_code, { maxlength: 32, upper: true, hint: isNew ? bi('field.code_auto') : mineHint('equipment_code') })}
      ${bilingualInputs('name', vals)}
      ${selectInput('category_id', 'field.category', cats, vals.category_id, { hint: mineHint('category_id') })}
      ${selectInput('location_id', 'field.location', locs.map((l) => [l.location_id, `${esc(l.location_code)} · ${esc(nameText(l))}`]), vals.location_id, { hint: mineHint('location_id') })}
      ${selectInput('vendor_id', 'field.vendor', vendors.map((v) => [v.vendor_id, `${esc(v.vendor_code)} · ${esc(v.name)}`]), vals.vendor_id, { hint: mineHint('vendor_id') })}
      ${textInput('manufacturer', 'field.manufacturer', vals.manufacturer, { maxlength: 120, hint: mineHint('manufacturer') })}
      ${textInput('model', 'field.model', vals.model, { maxlength: 120, hint: mineHint('model') })}
      ${textInput('serial', 'field.serial', vals.serial, { maxlength: 120, hint: mineHint('serial') })}
      ${numberInput('manufacture_year', 'field.manufacture_year', vals.manufacture_year ? String(vals.manufacture_year) : '', { integer: true, hint: mineHint('manufacture_year') })}
      ${d7 ? numberInput('in_service_year', 'field.in_service_year', vals.in_service_year ? String(vals.in_service_year) : '', { integer: true, hint: mineHint('in_service_year') }) : ''}
      ${dateInput('install_date', 'field.install_date', vals.install_date, { hint: mineHint('install_date') })}
      ${dateInput('warranty_end', 'field.warranty_end', vals.warranty_end, { hint: mineHint('warranty_end') })}
      ${selectInput('status', 'field.status', STATUSES.filter((s) => s !== 'RETIRED').map((s) => [s, bi('equipment_status.' + s)]), vals.status, { empty: null, hint: mineHint('status') })}
      ${selectInput('criticality', 'field.criticality', CRIT.map((c) => [c, bi('criticality.' + c)]), vals.criticality, { hint: mineHint('criticality') })}
      ${d7 ? fieldWrap('strict_safety', 'field.strict_safety', `<label class="check"><input type="checkbox" id="f-strict_safety" ${vals.strict_safety === true ? 'checked' : ''}><span>${bi('field.strict_safety_on')}</span></label>`, { hint: mineHint('strict_safety') }) : ''}
      ${d7 ? textInput('registration_no', 'field.registration_no', vals.registration_no, { maxlength: 60, hint: mineHint('registration_no') || bi('field.registration_hint') }) : ''}
      ${selectInput('owner_user_id', 'field.owner', users.map((u) => [u.user_id, esc(`${u.employee_code ? u.employee_code + ' · ' : ''}${u.display_name}`)]), vals.owner_user_id, { hint: mineHint('owner_user_id') })}
    </div>
    ${d7 ? `<p class="muted small" id="eq-power-note">${bi('field.power_from_spec')}</p>` : ''}
    <p class="form-err err" role="alert"></p>
    <div class="row form-actions"><button type="button" class="btn" id="fm-cancel">${bi('btn.cancel')}</button><button type="submit" class="btn primary" id="fm-save">${bi('btn.save')}</button></div>
  </form>`;
  const form = $('form', view);
  // Ô năm hiện không nhóm hàng nghìn (năm không nhóm, 5.4.1)
  const years = YEAR_FIELDS.map((f) => [f, $('#f-' + f, form)]).filter(([, el]) => el);
  years.forEach(([f, el]) => { el.value = vals[f] ? String(vals[f]) : ''; });
  wireForm(form);
  years.forEach(([, el]) => el.addEventListener('blur', () => { el.value = el.value.replace(/\s/g, ''); }));
  const collect = () => {
    const out = { name_vi: readField(form, 'name_vi'), name_zh: readField(form, 'name_zh') };
    EQ_FIELDS.forEach((f) => { out[f] = readField(form, f); });
    return out;
  };
  const keepDraft = () => (isNew ? saveFormDraft(draftKey, collect()) : saveEditDraft(draftKey, collect(), rec));
  form.addEventListener('input', keepDraft);
  form.addEventListener('change', keepDraft);
  const dd = $('#fd-discard', form);
  if (dd) dd.addEventListener('click', async () => { await clearFormDraft(draftKey); renderEquipmentForm(view, ctx); });
  $('#fm-cancel', form).addEventListener('click', () => back(isNew ? '/equipment' : `/equipment/${params.id}`));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = collect();
    const errs = [];
    if (!v.name_vi && !v.name_zh) errs.push({ field: 'name', key: 'field.one_lang' });
    if (v.install_date === null) errs.push({ field: 'install_date', key: 'field.invalid_date' });
    if (v.warranty_end === null) errs.push({ field: 'warranty_end', key: 'field.invalid_date' });
    YEAR_FIELDS.forEach((f) => {
      const y = v[f];
      if (y === undefined) return;
      if (Number.isNaN(y) || (y !== null && (y < 1900 || y > 2100))) errs.push({ field: f, key: 'field.year_invalid' });
    });
    if (errs.length) { showErrors(form, errs); return; }
    const payload = {};
    if (isNew) {
      payload.equipment_id = uuid();
      Object.entries(v).forEach(([k, x]) => { if (x !== '' && x !== null && x !== undefined) payload[k] = x; });
    } else {
      payload.equipment_id = rec.equipment_id;
      Object.entries(v).forEach(([k, x]) => {
        const cur = rec[k] === null || rec[k] === undefined ? '' : rec[k];
        const nx = x === null || x === undefined ? '' : x;
        if (k === 'strict_safety' && x !== undefined) { if ((rec.strict_safety === true) !== (x === true)) payload[k] = x === true; return; }
        if (String(cur) !== String(nx)) payload[k] = nx;
      });
      if (!payload.equipment_code) delete payload.equipment_code; // xóa trống = giữ mã đang có (tem đã in)
    }
    if (!isNew && sameAsRecord(payload, rec, ['equipment_id'])) { await clearFormDraft(draftKey); toast(bi('form.no_change')); navigate(`/equipment/${rec.equipment_id}`, { replace: true, from: view }); return; }
    const btn = $('#fm-save', form);
    busy(btn, true);
    const r = await writeOnline(isNew ? 'equipment.create' : 'equipment.edit', payload, { expected_version: isNew ? 0 : rec.record_version });
    busy(btn, false);
    if (r.ok) {
      await clearFormDraft(draftKey);
      await afterCommit();
      toast(bi('form.saved'), 'ok');
      navigate(`/equipment/${payload.equipment_id}`, { replace: true, from: view });
      return;
    }
    if (r.code === 'VALIDATION_ERROR') { showErrors(form, r.errors); return; }
    await handleWriteError(r); // VERSION_CONFLICT: hộp xung đột chung (handleConflict)
  });
}

export { comingSoon, today, session, parseNumberInput };
