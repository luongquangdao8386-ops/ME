// d4.52 (phiên "M&E – In hồ sơ tháng"): Báo cáo → In hồ sơ tháng. Chọn tháng (lọc khu vực, loại thiết bị tùy chọn) → một tệp PDF cả tập
// (mục lục + việc chưa xong + ô ký cả tập, từng phiếu bảo trì / sửa chữa đã xong, bảng kiểm định, bảng dịch vụ nhà thầu) để in, ký, cất
// bìa ISO. Máy chủ dựng theo lượt (dossier.start → dossier.step … → dossier.finish), app vẽ tiến độ; máy tính tải thẳng, iPhone bấm thêm
// "Mở / Lưu" (chia sẻ trong lần chạm). Bản lưu Drive (HoSo/YYYY/MM) liệt kê bên dưới, tải lại được. Chỉ Trưởng bộ phận, Quản trị.
import { bi, biText, esc, api, fmtDateTime, fmtNumber, nameText, resMsg, session, b64ToBytes } from '../core.js';
import { toast, $, $$ } from '../ui.js';
import { recs, mapOf, today } from '../data.js';
import { busy, selectInput } from '../form.js';
import { shareFileNow, isTouchMobile } from '../media.js';

const F = { ym: '', loc: '', cat: '', drive: true, year: '' };
let running = null;      // {stop, view, st} khi đang in
let note = '';           // lời báo của lần in vừa xong
let lastFile = null;     // tệp vừa tạo (iPhone: bấm Mở / Lưu)
const longMs = () => (session.settings.client_long_timeout_seconds || 55) * 1000;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ymText = (ym) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`;

/** 24 tháng gần nhất (tháng hiện tại trước). Mặc định: tới ngày 10 là tháng trước (in hồ sơ đầu tháng sau), sau đó là tháng này */
function months() {
  const t = today();
  let y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7));
  const out = [];
  for (let i = 0; i < 24; i++) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    if (--m === 0) { m = 12; y--; }
  }
  return { list: out, def: Number(t.slice(8, 10)) <= 10 ? out[1] : out[0] };
}

const errText = (r) => esc(resMsg(r) + ((r.errors || [])[0] ? ' — ' + (r.errors[0].message_vi || r.errors[0].code) : ''));
const errCode = (r) => ((r.errors || [])[0] || {}).code || '';

function deliver(view, file) {
  lastFile = file;
  if (isTouchMobile()) {
    const b = $('#ds-open', view);
    if (b) { b.hidden = false; b.focus(); }
  } else shareFileNow(file);
}

function runBox(st) {
  const pct = st.total ? Math.round(st.next / st.total * 100) : 0;
  const text = st.phase === 'start' ? bi('ds.starting') : (st.phase === 'finish' ? bi('ds.finishing') : bi('ds.building', { N: Math.min(st.next + 1, st.total), T: st.total }));
  return `<div class="ds-run" id="ds-run" role="status" aria-live="polite">
    <div class="ds-bar"><span style="width:${st.phase === 'finish' ? 100 : pct}%"></span></div>
    <p><strong>${text}</strong></p>
    ${st.counts ? `<p class="muted small">${bi('ds.counts', st.counts)}</p>` : ''}
    <p class="muted small">${bi('ds.keep_open')}</p>
    <button type="button" class="btn small" id="ds-stop">${bi('ds.stop')}</button></div>`;
}

export async function renderDossier(view, { shell }) {
  shell.setScreen({ title: 'ds.screen', back: '/reports' });
  if (!navigator.onLine) { view.innerHTML = `<div class="card">${bi('sync.need_network')}</div>`; return; }
  const m = months();
  if (!F.ym || !m.list.includes(F.ym)) F.ym = m.def;
  if (!F.year) F.year = today().slice(0, 4);
  const locs = [...(await mapOf('LOCATION')).values()].filter((l) => l.active !== false).sort((a, b) => String(a.location_code).localeCompare(String(b.location_code)));
  const cats = (await recs('LOOKUP')).filter((l) => l.group_key === 'EQUIPMENT_CATEGORY' && l.active !== false).sort((a, b) => String(a.code).localeCompare(String(b.code)));
  view.innerHTML = `<section class="card ds-card">
      <h2>${bi('ds.screen')}</h2>
      <p>${bi('ds.intro')}</p>
      <ul class="small ds-in">${['ds.in1', 'ds.in2', 'ds.in3'].map((k) => `<li>${bi(k)}</li>`).join('')}</ul>
      <div class="form-grid ds-grid">
        ${selectInput('ds-ym', 'ds.month', m.list.map((ym) => [ym, esc(ymText(ym))]), F.ym, { empty: '' })}
        ${selectInput('ds-loc', 'field.location', locs.map((l) => [l.location_id, `${esc(l.location_code)} · ${esc(nameText(l))}`]), F.loc, { empty: 'ds.all' })}
        ${cats.length ? selectInput('ds-cat', 'ds.category', cats.map((c) => [c.value_id, `${esc(c.code)} · ${esc(nameText(c))}`]), F.cat, { empty: 'ds.all' }) : ''}
      </div>
      <label class="check ds-drive"><input type="checkbox" id="ds-drive" ${F.drive ? 'checked' : ''}> <span>${bi('ds.save_drive')}</span></label>
      <div class="row ds-acts">
        <button type="button" class="btn primary" id="ds-print"><span>${bi('ds.print', { M: ymText(F.ym) })}</span></button>
        <button type="button" class="btn primary" id="ds-open" hidden><span>${bi('btn.open_save')}</span></button>
      </div>
      <div id="ds-slot"></div>
    </section>
    <section class="card"><div class="card-head"><h2>${bi('ds.saved')}</h2><span id="ds-years"></span></div><div id="ds-list"><div class="spinner small"></div></div></section>`;
  const ymSel = $('#f-ds-ym', view), printBtn = $('#ds-print', view);
  ymSel.addEventListener('change', () => { F.ym = ymSel.value; printBtn.innerHTML = `<span>${bi('ds.print', { M: ymText(F.ym) })}</span>`; });
  $('#f-ds-loc', view).addEventListener('change', (e) => { F.loc = e.target.value; });
  const cs = $('#f-ds-cat', view); if (cs) cs.addEventListener('change', (e) => { F.cat = e.target.value; });
  $('#ds-drive', view).addEventListener('change', (e) => { F.drive = e.target.checked; });
  $('#ds-open', view).addEventListener('click', () => { if (lastFile) shareFileNow(lastFile); });
  printBtn.addEventListener('click', () => printSet(view));
  if (running) { running.view = view; showRun(view); } else if (note) {
    // Lần in xong lúc đang ở màn khác: báo kết quả, iPhone có nút Mở / Lưu
    showRun(view);
    note = '';
    if (lastFile && isTouchMobile()) $('#ds-open', view).hidden = false;
  }
  loadList(view);
}

/** Danh sách hồ sơ đã lưu Drive của năm đang chọn */
async function loadList(view) {
  const box = $('#ds-list', view);
  if (!box) return;
  const r = await api('dossier.list', { year: F.year }, { retry: true, timeoutMs: longMs() });
  if (!$('#ds-list', view)) return;
  if (!r.ok) { box.innerHTML = `<p class="banner warn">${errText(r)}</p>`; return; }
  const d = r.data;
  const years = d.years.includes(d.year) ? d.years : [d.year, ...d.years];
  $('#ds-years', view).innerHTML = years.length > 1 ? `<select id="ds-year" class="sel" aria-label="${esc(biText('ds.year'))}">${years.map((y) => `<option value="${y}"${y === d.year ? ' selected' : ''}>${y}</option>`).join('')}</select>` : '';
  const ys = $('#ds-year', view);
  if (ys) ys.addEventListener('change', () => { F.year = ys.value; box.innerHTML = '<div class="spinner small"></div>'; loadList(view); });
  box.innerHTML = d.items.length ? `<ul class="list ds-list">${d.items.map((it) => `<li class="ds-item">
      <div class="ds-item-main"><strong>${esc(ymText(it.ym))}</strong> <span class="code">${esc(it.code)}</span>
        <div class="muted small">${[it.location, it.category].filter(Boolean).map(esc).join(' · ') || bi('ds.all')} · ${it.counts ? bi('ds.counts', it.counts) : ''}</div>
        <div class="muted small">${esc(it.by_name || '')} · ${esc(fmtDateTime(it.at))} · ${fmtNumber(Math.round((it.size || 0) / 1024))} KB</div></div>
      <button type="button" class="btn small" data-ds-get="${esc(it.file_id)}"><span>${bi('ds.redownload')}</span></button></li>`).join('')}</ul>`
    : `<p class="muted">${bi('ds.saved_none', { Y: d.year })}</p>`;
  $$('[data-ds-get]', box).forEach((b) => b.addEventListener('click', async () => {
    busy(b, true);
    try {
      const g = await api('dossier.get', { file_id: b.dataset.dsGet }, { retry: true, timeoutMs: longMs() });
      if (!g.ok) { toast(errText(g), 'err'); return; }
      deliver(view, new File([b64ToBytes(g.data.content_b64)], g.data.file_name, { type: 'application/pdf' }));
      if (isTouchMobile()) $('#ds-open', view).scrollIntoView({ block: 'center' });
    } finally { busy(b, false); }
  }));
}

/** Lỗi tạm: máy chủ đang giữ lượt trước, bận, mạng rớt — trạng thái việc còn nguyên ở máy chủ nên hỏi lại được */
const LOST = new Set(['NETWORK_ERROR', 'SERVER_BUSY', 'UNKNOWN_RESULT']);
/** Gọi một bước, tự hỏi lại khi lỗi tạm (≤ tries lần, cách 5 giây); lỗi máy chủ khác (Google trục trặc) thử lại 2 lần (d4.60) */
async function stepCall(run, action, payload, timeoutMs, tries) {
  let lost = 0, bad = 0;
  for (;;) {
    const r = await api(action, payload, { timeoutMs });
    if (r.ok) return r;
    if (errCode(r) === 'JOB_BUSY' || LOST.has(r.code)) { if (++lost > tries) return r; } else if (r.code !== 'INTERNAL_ERROR' || ++bad > 2) return r;
    if (run.stop && action === 'dossier.step') return r;
    await wait(5000);
  }
}

/** Màn đang mở theo việc đang in (rời màn rồi quay lại vẫn thấy tiến độ, d4.60) */
function showRun(view) {
  const slot = $('#ds-slot', view), btn = $('#ds-print', view);
  if (!slot) return;
  if (running) {
    busy(btn, true);
    slot.innerHTML = runBox(running.st);
    const sb = $('#ds-stop', slot), run = running;
    sb.disabled = run.stop;
    sb.addEventListener('click', () => { run.stop = true; sb.disabled = true; });
  } else { busy(btn, false); slot.innerHTML = note; }
}

/** In cả tập: start → step … → finish; mất phản hồi thì hỏi lại (máy chủ giữ trạng thái theo số mục đã xong) */
async function printSet(view) {
  if (running) return;
  const st = { phase: 'start', next: 0, total: 0, counts: null };
  const run = { stop: false, view, st };
  running = run;
  lastFile = null;
  note = '';
  $('#ds-open', view).hidden = true;
  const paint = () => showRun(run.view);
  let job = null, file = null, listed = false;
  try {
    paint();
    const payload = { ym: F.ym, drive: F.drive };
    if (F.loc) payload.location_id = F.loc;
    if (F.cat) payload.category_id = F.cat;
    const s = await api('dossier.start', payload, { timeoutMs: longMs() });
    if (!s.ok) { note = `<p class="banner warn">${errText(s)}</p>`; return; }
    job = s.data;
    Object.assign(st, { phase: 'step', total: job.total, next: 0, counts: job.counts });
    paint();
    while (st.next < st.total && !run.stop) {
      const r = await stepCall(run, 'dossier.step', { job_id: job.job_id, next: st.next }, longMs(), 12);
      if (r.ok) { st.next = r.data.next; paint(); continue; }
      if (run.stop) break;
      note = `<p class="banner warn">${bi('ds.failed')}<br><span class="small">${errText(r)}</span></p>`;
      return;
    }
    if (run.stop) { note = `<p class="banner info">${bi('ds.stopped')}</p>`; return; }
    st.phase = 'finish';
    paint();
    const fin = await stepCall(run, 'dossier.finish', { job_id: job.job_id }, Math.max(longMs(), 90000), 7);
    if (!fin.ok) {
      // Mất phản hồi lúc xuất mà máy chủ đã xong (việc đã xóa): tệp đã lưu Drive thì tải ở danh sách bên dưới
      note = `<p class="banner warn">${errCode(fin) === 'JOB_GONE' && payload.drive ? bi('ds.gone_drive') : bi('ds.failed')}<br><span class="small">${errText(fin)}</span></p>`;
      listed = true;
      return;
    }
    file = new File([b64ToBytes(fin.data.content_b64)], fin.data.file_name, { type: 'application/pdf' });
    note = `<p class="banner ok">${bi('ds.done', { F: fin.data.file_name })}${fin.data.file_id ? ' ' + bi('ds.done_drive') : ''}</p>`;
    if (fin.data.file_id) { F.year = fin.data.ym.slice(0, 4); listed = true; }
  } finally {
    // Đã nhận tệp hoặc bỏ dở: dọn việc ở máy chủ. Lỗi ở bước cuối thì để nguyên (tệp có thể đã xong)
    if (job && (file || st.phase !== 'finish')) api('dossier.cancel', { job_id: job.job_id }).catch(() => {});
    running = null;
    const v = run.view, seen = v.isConnected;
    showRun(v);
    if (file) { deliver(v, file); toast(bi('ds.done', { F: file.name }), 'ok'); }
    if (seen) { note = ''; if (listed) loadList(v); } // rời màn trước khi xong: lời báo chờ ở lần mở màn sau
  }
}
