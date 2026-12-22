// Thêm nhiều thiết bị một lần (d4.49 — người dùng 09/12/2026: "khi thêm hiện ra một bảng, điền rồi lưu một lần, lưu từng máy chờ rất mất
// thời gian"). Web: bảng nhiều cột (dán được nhiều dòng từ Excel); iPhone: mỗi thiết bị một thẻ. Bấm Lưu tất cả → MỘT lượt gọi
// equipment.createMany (≤ 50 máy). Nội dung đang điền giữ trên máy (nháp biểu mẫu) tới khi lưu xong. Lỗi máy chủ theo dòng tô đúng dòng.
import { bi, biText, esc, fmtDate, nameText, uuid } from '../core.js';
import { ICON, toast, dialog, $ } from '../ui.js';
import { isWide, RELEASED_DOT } from '../shell.js';
import { recs, can } from '../data.js';
import { navigate, back } from '../router.js';
import { afterCommit } from '../app.js';
import { writeOnline, loadFormDraft, saveFormDraft, clearFormDraft, busy, parseDmy, parseNumberInput } from '../form.js';
import { handleWriteError, findEquipment } from './equipment.js';

export const BULK_MAX = 50;
const DRAFT = 'equipment:bulk';
const STATUSES = ['RUNNING', 'STOPPED', 'UNDER_REPAIR', 'UNDER_MAINTENANCE', 'STANDBY'];
const CRIT = ['HIGH', 'MEDIUM', 'LOW'];
// Nhân đôi dòng: chép mọi ô trừ các ô riêng từng máy
const OWN = ['equipment_code', 'name_vi', 'name_zh', 'serial', 'registration_no'];

function blank() {
  return { _id: uuid(), equipment_code: '', name_vi: '', name_zh: '', category_id: '', location_id: '', manufacturer: '', model: '', serial: '',
    manufacture_year: '', in_service_year: '', install_date: '', status: 'RUNNING', criticality: '', strict_safety: false, registration_no: '' };
}

/** Dòng chưa điền gì (bỏ qua khi lưu): Trạng thái mặc định, ô tick trống không tính */
function isBlank(r, cols) {
  return cols.every((c) => (c.k === 'status' ? true : c.type === 'check' ? !r[c.k] : !String(r[c.k] ?? '').trim()));
}

async function columns() {
  const d7 = RELEASED_DOT >= 7;
  const cats = (await recs('LOOKUP')).filter((l) => l.group_key === 'EQUIPMENT_CATEGORY' && l.active !== false)
    .map((l) => [l.value_id, nameText(l), l.code || '']).sort((a, b) => a[1].localeCompare(b[1]));
  const locs = (await recs('LOCATION')).filter((l) => l.active !== false)
    .sort((a, b) => String(a.location_code).localeCompare(String(b.location_code)))
    .map((l) => [l.location_id, `${l.location_code} · ${nameText(l)}`, l.location_code]);
  const cols = [
    { k: 'equipment_code', label: 'field.equipment_code', type: 'text', max: 32, upper: true, ph: biText('bk.code_ph'), w: 110 },
    { k: 'name_vi', label: 'bk.name_vi', type: 'text', max: 200, req: true, w: 220, full: true },
    { k: 'name_zh', label: 'bk.name_zh', type: 'text', max: 200, req: true, w: 200, full: true },
    { k: 'category_id', label: 'field.category', type: 'select', opts: cats, w: 170, full: true },
    { k: 'location_id', label: 'field.location', type: 'select', opts: locs, w: 190, full: true },
    { k: 'manufacturer', label: 'field.manufacturer', type: 'text', max: 120, w: 150 },
    { k: 'model', label: 'field.model', type: 'text', max: 120, w: 140 },
    { k: 'serial', label: 'field.serial', type: 'text', max: 120, w: 140 },
    { k: 'manufacture_year', label: 'field.manufacture_year', type: 'year', w: 90 }
  ];
  if (d7) cols.push({ k: 'in_service_year', label: 'field.in_service_year', type: 'year', w: 100 });
  cols.push(
    { k: 'install_date', label: 'field.install_date', type: 'date', w: 130 },
    { k: 'status', label: 'field.status', type: 'select', opts: STATUSES.map((s) => [s, biText('equipment_status.' + s), s]), noEmpty: true, w: 160 },
    { k: 'criticality', label: 'field.criticality', type: 'select', opts: CRIT.map((s) => [s, biText('criticality.' + s), s]), w: 130 }
  );
  if (d7) {
    cols.push({ k: 'strict_safety', label: 'field.strict_safety', type: 'check', w: 150 });
    cols.push({ k: 'registration_no', label: 'field.registration_no', type: 'text', max: 60, w: 140 });
  }
  return cols;
}

/** Ngày trong bảng / nháp: màn rộng gõ dd/mm/yyyy, màn hẹp dùng ô chọn ngày (ISO) — nhận cả hai dạng (nháp mở lại trên màn khác bề rộng) */
const isoDate = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : parseDmy(s));

function cellHtml(c, r, i, wide) {
  let v = r[c.k] ?? '';
  if (c.type === 'date' && v) { const iso = isoDate(v); if (iso) v = wide ? fmtDate(iso) : iso; }
  const a = `data-r="${i}" data-k="${c.k}" aria-label="${esc(biText(c.label))} ${i + 1}"`;
  if (c.type === 'select') {
    const opts = (c.noEmpty ? [] : [['', biText('field.choose')]]).concat(c.opts);
    return `<select class="inp sel" ${a}>${opts.map(([val, t]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  }
  if (c.type === 'check') return `<input type="checkbox" class="bk-chk" ${a} ${v === true ? 'checked' : ''}>`;
  if (c.type === 'date' && !wide) return `<input class="inp" type="date" ${a} value="${esc(v)}">`;
  if (c.type === 'date') return `<input class="inp" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" ${a} value="${esc(v)}" autocomplete="off">`;
  if (c.type === 'year') return `<input class="inp num" type="text" inputmode="numeric" maxlength="4" ${a} value="${esc(v)}" autocomplete="off">`;
  return `<input class="inp" type="text" maxlength="${c.max || 200}" ${c.upper ? 'autocapitalize="characters"' : ''} ${c.ph ? `placeholder="${esc(c.ph)}"` : ''} ${a} value="${esc(v)}" autocomplete="off" spellcheck="false">`;
}

/** Chuỗi dán từ Excel → giá trị ô; select: so mã / tên (bỏ dấu, không phân biệt hoa thường) */
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
function fromText(c, raw) {
  const t = String(raw ?? '').trim().normalize('NFC');
  if (c.type === 'check') return { v: /^(x|có|co|c|yes|y|1|true|是|有|✓|✔)$/i.test(t) };
  if (c.type === 'select') {
    if (!t) return { v: c.noEmpty ? c.opts[0][0] : '' };
    const f = fold(t);
    const hit = c.opts.find(([val, , code]) => fold(val) === f || (code && fold(code) === f)) ||
      c.opts.find(([, lab]) => fold(lab) === f || fold(lab).split(' · ').includes(f)) ||
      c.opts.find(([, lab]) => fold(lab).startsWith(f + ' ')) ||
      c.opts.find(([, lab]) => fold(lab).includes(f));
    return hit ? { v: hit[0] } : { v: c.noEmpty ? c.opts[0][0] : '', miss: t };
  }
  if (c.type === 'date') {
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
    return { v: iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : t };
  }
  if (c.type === 'year') return { v: t.replace(/\s/g, '') };
  return { v: c.upper ? t.toUpperCase() : t };
}

/** Bảng chữ dán (tab giữa cột, xuống dòng giữa dòng; ô có ngoặc kép của Excel) */
function parseGrid(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = String(text).replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === '\t') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch;
  }
  row.push(cell);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
}

export async function renderEquipmentBulk(view, ctx) {
  const { shell } = ctx;
  shell.setScreen({ title: 'screen.equipment_bulk', back: '/equipment' });
  if (!navigator.onLine) { view.innerHTML = `<div class="card">${bi('sync.need_network')}</div>`; return; }
  if (!(await can('equipment.create'))) { view.innerHTML = `<div class="card">${bi('err.forbidden')}</div>`; return; }
  const wide = isWide();
  const cols = await columns();
  const draft = await loadFormDraft(DRAFT);
  let rows = draft && Array.isArray(draft.rows) && draft.rows.length ? draft.rows.map((r) => ({ ...blank(), ...r, _id: r._id || uuid() })) : [];
  let restored = rows.some((r) => !isBlank(r, cols));
  if (!rows.length) rows = Array.from({ length: wide ? 5 : 1 }, blank);
  let errs = {}; // chỉ số dòng → {khóa cột | '_': chữ lỗi}
  let general = '';
  let timer = null;
  let done = false; // đã lưu xong: không ghi nháp nữa (hẹn giờ lưu nháp hoặc ô mất focus chạy trễ sẽ ghi lại bảng cũ)
  const keep = () => {
    clearTimeout(timer);
    if (done) return;
    timer = setTimeout(() => { if (!done && view.isConnected) saveFormDraft(DRAFT, { rows }); }, 300);
  };
  const filled = () => rows.filter((r) => !isBlank(r, cols)).length;
  const colLabel = (k) => { if (k === 'name') return biText('field.name'); const c = cols.find((x) => x.k === k); return c ? biText(c.label) : ''; };

  const errList = () => {
    const out = Object.entries(errs).sort((a, b) => a[0] - b[0]).map(([i, e]) => `<li><a href="#" data-go="${i}">${bi('bk.row_err', { N: Number(i) + 1 })}</a>: ${Object.entries(e)
      .map(([k, m]) => `${k === '_' ? '' : esc(colLabel(k)) + ' — '}${esc(m)}`).join('; ')}</li>`).join('');
    return (general ? `<p>${esc(general)}</p>` : '') + (out ? `<ul class="bk-errlist">${out}</ul>` : '');
  };

  const tableHtml = () => `<div class="table-wrap bk-wrap"><table class="tbl bk-table"><thead><tr><th class="bk-n">#</th>
    ${cols.map((c) => `<th style="min-width:${c.w}px">${bi(c.label)}${c.req ? ' <span class="req">*</span>' : ''}</th>`).join('')}<th class="bk-act"></th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-row="${i}"${errs[i] ? ' class="bad"' : ''}><td class="bk-n">${i + 1}</td>
      ${cols.map((c) => `<td class="${errs[i] && (errs[i][c.k] || (c.k.startsWith('name_') && errs[i].name)) ? 'bad' : ''}${c.type === 'check' ? ' bk-c' : ''}">${cellHtml(c, r, i, true)}</td>`).join('')}
      <td class="bk-act"><button type="button" class="icon-btn" data-dup="${i}" title="${esc(biText('bk.dup'))}" aria-label="${esc(biText('bk.dup'))}">${ICON.copy || ICON.plus}</button><button type="button" class="icon-btn" data-del="${i}" title="${esc(biText('bk.remove'))}" aria-label="${esc(biText('bk.remove'))}">${ICON.trash}</button></td></tr>`).join('')}</tbody></table></div>`;

  const cardsHtml = () => `<div class="bk-cards">${rows.map((r, i) => `<div class="card bk-rc${errs[i] ? ' bad' : ''}" data-row="${i}">
      <div class="bk-rc-head"><strong>${bi('bk.row', { N: i + 1 })}</strong><span><button type="button" class="btn tiny" data-dup="${i}"><span>${bi('bk.dup')}</span></button>
        <button type="button" class="icon-btn" data-del="${i}" aria-label="${esc(biText('bk.remove'))}">${ICON.trash}</button></span></div>
      <div class="bk-grid">${cols.map((c) => `<div class="bk-f${c.full ? ' full' : ''}${c.type === 'check' ? ' ck full' : ''}${errs[i] && (errs[i][c.k] || (c.k.startsWith('name_') && errs[i].name)) ? ' bad' : ''}">
        <span class="bk-l">${bi(c.label)}${c.req ? ' <span class="req">*</span>' : ''}</span>${cellHtml(c, r, i, false)}</div>`).join('')}</div>
      ${errs[i] ? `<p class="bk-msg">${Object.entries(errs[i]).map(([k, m]) => `${k === '_' ? '' : esc(colLabel(k)) + ' — '}${esc(m)}`).join('<br>')}</p>` : ''}</div>`).join('')}</div>`;

  function paint(focus) {
    const n = filled();
    view.innerHTML = `<div class="bk-root${wide ? ' wide' : ''}">
      <div class="card bk-head">
        ${restored ? `<p class="banner info">${bi('form.draft_restored')}</p>` : ''}
        <p>${bi('bk.intro', { N: BULK_MAX })}</p>
        ${wide ? `<p class="muted small">${bi('bk.paste_hint')}</p>` : ''}
        <p class="muted small">${bi('bk.full_hint')} <a href="#/equipment/new" id="bk-full">${bi('bk.full_form')}</a></p>
        <p class="muted small">${bi('field.one_lang')}</p>
      </div>
      ${wide ? tableHtml() : cardsHtml()}
      <div class="row bk-tools">
        <button type="button" class="btn small" id="bk-add">${ICON.plus}<span>${bi('bk.add_row')}</span></button>
        ${wide ? `<button type="button" class="btn small" id="bk-add5">${ICON.plus}<span>${bi('bk.add_5')}</span></button>` : ''}
        <button type="button" class="btn small" id="bk-clear">${ICON.trash}<span>${bi('bk.clear')}</span></button>
      </div>
      <div class="err bk-errs" role="alert">${errList()}</div>
      <div class="bk-bar">
        <span class="muted small" id="bk-n">${bi('bk.count', { N: n })}</span>
        <span class="row"><button type="button" class="btn" id="bk-cancel">${bi('btn.cancel')}</button>
        <button type="button" class="btn primary" id="bk-save">${ICON.check || ''}<span>${bi('bk.save_all')}</span></button></span>
      </div></div>`;
    wire();
    if (focus !== undefined) {
      const el = view.querySelector(`[data-r="${focus}"][data-k="name_vi"]`);
      if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); }
    }
  }

  const clearCellErr = (i, k) => {
    if (!errs[i]) return;
    delete errs[i][k];
    if (k.startsWith('name_')) delete errs[i].name;
    const cell = view.querySelector(`[data-r="${i}"][data-k="${k}"]`);
    const box = cell && (cell.closest('td') || cell.closest('.bk-f'));
    if (box) box.classList.remove('bad');
    if (!Object.keys(errs[i]).length) delete errs[i];
  };

  function addRows(n, from) {
    const room = BULK_MAX - rows.length;
    if (room <= 0) { toast(bi('bk.too_many', { N: BULK_MAX }), 'err'); return false; }
    for (let j = 0; j < Math.min(n, room); j++) rows.push(from ? { ...from, _id: uuid() } : blank());
    if (n > room) toast(bi('bk.too_many', { N: BULK_MAX }), 'err');
    return true;
  }

  function wire() {
    const root = $('.bk-root', view);
    const onEdit = (ev) => {
      const el = ev.target.closest('[data-k]');
      if (!el) return;
      const i = Number(el.dataset.r), k = el.dataset.k;
      const c = cols.find((x) => x.k === k);
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (c && c.upper && typeof v === 'string' && v !== v.toUpperCase()) { const p = el.selectionStart; el.value = v = v.toUpperCase(); try { el.setSelectionRange(p, p); } catch { /* ô không hỗ trợ */ } }
      rows[i][k] = v;
      clearCellErr(i, k);
      const nEl = $('#bk-n', view);
      if (nEl) nEl.innerHTML = bi('bk.count', { N: filled() });
      keep();
    };
    root.addEventListener('input', onEdit);
    root.addEventListener('change', onEdit);
    root.addEventListener('paste', (ev) => {
      const el = ev.target.closest('input[data-k]');
      if (!el || el.type === 'checkbox') return;
      const text = (ev.clipboardData || window.clipboardData).getData('text');
      if (!/[\t\n]/.test(text.replace(/\n+$/, ''))) return; // một ô: để trình duyệt dán như thường
      ev.preventDefault();
      const grid = parseGrid(text.replace(/\n+$/, ''));
      const r0 = Number(el.dataset.r), c0 = cols.findIndex((c) => c.k === el.dataset.k);
      const need = r0 + grid.length - rows.length;
      if (need > 0) addRows(need);
      grid.forEach((line, li) => {
        const i = r0 + li;
        if (!rows[i]) return;
        line.forEach((cell, cj) => {
          const c = cols[c0 + cj];
          if (!c) return;
          const res = fromText(c, cell);
          rows[i][c.k] = res.v;
          if (errs[i]) delete errs[i][c.k];
          if (res.miss) (errs[i] = errs[i] || {})[c.k] = biText('bk.no_match', { T: res.miss });
        });
      });
      keep();
      paint();
    });
    root.addEventListener('click', async (ev) => {
      const go = ev.target.closest('[data-go]');
      if (go) {
        ev.preventDefault();
        const box = view.querySelector(`[data-row="${go.dataset.go}"]`);
        if (box) { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = box.querySelector('.bad [data-k], [data-k]'); if (f) f.focus({ preventScroll: true }); }
        return;
      }
      const dup = ev.target.closest('[data-dup]');
      if (dup) {
        const i = Number(dup.dataset.dup);
        if (rows.length >= BULK_MAX) { toast(bi('bk.too_many', { N: BULK_MAX }), 'err'); return; }
        const copy = { ...rows[i], _id: uuid() };
        OWN.forEach((k) => { copy[k] = ''; });
        rows.splice(i + 1, 0, copy);
        errs = shiftErrs(errs, i + 1, 1);
        keep(); paint(i + 1);
        return;
      }
      const del = ev.target.closest('[data-del]');
      if (del) {
        const i = Number(del.dataset.del);
        rows.splice(i, 1);
        errs = shiftErrs(errs, i, -1);
        if (!rows.length) rows.push(blank());
        keep(); paint();
      }
    });
    $('#bk-add', view).addEventListener('click', () => { const at = rows.length; if (addRows(1)) { keep(); paint(at); } });
    const a5 = $('#bk-add5', view);
    if (a5) a5.addEventListener('click', () => { const at = rows.length; if (addRows(5)) { keep(); paint(at); } });
    $('#bk-clear', view).addEventListener('click', async () => {
      if (filled()) {
        const ok = await dialog({ title: bi('bk.clear'), body: `<p>${bi('bk.clear_ask')}</p>`, actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('bk.clear'), kind: 'primary danger', value: true }] });
        if (!ok) return;
      }
      rows = Array.from({ length: wide ? 5 : 1 }, blank); errs = {}; general = ''; restored = false;
      await clearFormDraft(DRAFT);
      paint();
    });
    $('#bk-cancel', view).addEventListener('click', () => back('/equipment'));
    $('#bk-save', view).addEventListener('click', (ev) => save(ev.currentTarget));
  }

  /** Dòng thêm/xóa: dời chỉ số lỗi theo */
  function shiftErrs(e, at, d) {
    const out = {};
    Object.entries(e).forEach(([k, v]) => {
      const i = Number(k);
      if (i < at) out[i] = v; else if (d < 0 && i === at) { /* dòng bị xóa */ } else out[i + d] = v;
    });
    return out;
  }

  async function save(btn) {
    errs = {}; general = '';
    const items = [], map = [];
    const codes = {};
    rows.forEach((r, i) => {
      if (isBlank(r, cols)) return;
      const e = {};
      const it = { equipment_id: r._id };
      const nv = String(r.name_vi || '').trim().normalize('NFC'), nz = String(r.name_zh || '').trim().normalize('NFC');
      if (!nv && !nz) e.name = biText('field.one_lang');
      if (nv) it.name_vi = nv;
      if (nz) it.name_zh = nz;
      cols.forEach((c) => {
        if (c.k === 'name_vi' || c.k === 'name_zh') return;
        const v = r[c.k];
        if (c.type === 'check') { if (v === true) it[c.k] = true; return; }
        const s = String(v ?? '').trim().normalize('NFC');
        if (!s) return;
        if (c.type === 'date') {
          const iso = isoDate(s);
          if (!iso) e[c.k] = biText('field.invalid_date'); else it[c.k] = iso;
        } else if (c.type === 'year') {
          const y = parseNumberInput(s, { integer: true });
          if (y.error || y.value < 1900 || y.value > 2100) e[c.k] = biText('field.year_invalid'); else it[c.k] = y.value;
        } else if (c.k === 'equipment_code') {
          const code = s.toUpperCase();
          if (codes[code] !== undefined) e[c.k] = biText('bk.code_dup', { N: codes[code] + 1 }); else codes[code] = i;
          it[c.k] = code;
        } else it[c.k] = s;
      });
      if (Object.keys(e).length) errs[i] = e; else { items.push(it); map.push(i); }
    });
    if (Object.keys(errs).length) { paint(); toast(bi('bk.fix_rows'), 'err'); scrollFirst(); return; }
    if (!items.length) { toast(bi('bk.none'), 'err'); return; }
    if (items.length > BULK_MAX) { toast(bi('bk.too_many', { N: BULK_MAX }), 'err'); return; }
    busy(btn, true);
    const total = items.length;
    let r = await writeOnline('equipment.createMany', { items }, { expected_version: 0 });
    // Lần trước đã ghi xong mà app mất phản hồi: máy chủ báo "đã có ID" cho các dòng đó → các dòng còn lại lưu mới, dòng đã có mà
    // người dùng sửa thêm sau đó thì ghi phần sửa (d4.57 — trước đây báo "đã lưu" mà phần sửa mất, có thêm dòng mới thì kẹt hẳn)
    const made = new Set((r.code === 'VALIDATION_ERROR' ? r.errors || [] : []).filter((e) => e.code === 'ID_EXISTS').map((e) => e.row));
    if (made.size) {
      const old = items.filter((_, j) => made.has(j)), oldMap = map.filter((_, j) => made.has(j));
      const rest = items.filter((_, j) => !made.has(j)), restMap = map.filter((_, j) => !made.has(j));
      items.splice(0, items.length, ...rest); map.splice(0, map.length, ...restMap);
      r = rest.length ? await writeOnline('equipment.createMany', { items }, { expected_version: 0 }) : { ok: true };
      if (r.ok) r = await editSaved(old, oldMap, map);
    }
    busy(btn, false);
    if (r.ok) {
      done = true;
      clearTimeout(timer);
      await clearFormDraft(DRAFT);
      await afterCommit();
      toast(bi('bk.saved', { N: total }), 'ok');
      navigate('/equipment', { replace: true, from: view });
      return;
    }
    if (r.code === 'VALIDATION_ERROR') {
      (r.errors || []).forEach((e) => {
        const msg = e.message_vi ? `${e.message_vi} · ${e.message_zh || ''}` : e.code;
        if (e.row === null || e.row === undefined || map[e.row] === undefined) { general = general ? `${general}; ${msg}` : msg; return; }
        const i = map[e.row];
        const k = e.field === 'name' || e.field === 'equipment_id' || !cols.some((c) => c.k === e.field) ? (e.field === 'name' ? 'name' : '_') : e.field;
        (errs[i] = errs[i] || {})[k] = msg;
      });
      paint(); toast(bi('bk.fix_rows'), 'err'); scrollFirst();
      return;
    }
    // Máy chủ chưa dán Code.gs d4.49: không biết equipment.createMany → báo FORBIDDEN dù người dùng có quyền Thêm
    if (r.code === 'FORBIDDEN') { toast(bi('bk.server_old'), 'err'); return; }
    await handleWriteError(r);
  }

  /** Các dòng máy chủ đã có từ lần lưu mất phản hồi: gửi phần khác với hồ sơ đang có. Dòng bị từ chối → map chỉ còn dòng đó để báo lỗi đúng chỗ */
  async function editSaved(old, oldMap, map) {
    await afterCommit();
    for (let j = 0; j < old.length; j++) {
      const it = old[j], rec = await findEquipment(it.equipment_id);
      if (!rec) continue;
      const p = { equipment_id: it.equipment_id };
      cols.forEach((c) => {
        const nx = c.type === 'check' ? it[c.k] === true : it[c.k] ?? '';
        if ((c.k === 'equipment_code' || c.k.startsWith('name_')) && !nx) return; // mã máy chủ cấp, tên máy chủ dịch
        const cur = c.type === 'check' ? rec[c.k] === true : rec[c.k] ?? '';
        if (String(cur) !== String(nx)) p[c.k] = nx;
      });
      if (Object.keys(p).length === 1) continue;
      const r = await writeOnline('equipment.edit', p, { expected_version: rec.record_version });
      if (!r.ok) {
        if (r.code === 'VALIDATION_ERROR') { map.splice(0, map.length, oldMap[j]); (r.errors || []).forEach((e) => { e.row = 0; }); }
        return r;
      }
    }
    return { ok: true };
  }

  function scrollFirst() {
    const first = Object.keys(errs).map(Number).sort((a, b) => a - b)[0];
    const box = first !== undefined ? view.querySelector(`[data-row="${first}"]`) : $('.bk-errs', view);
    if (box) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  paint();
}

