// d4.54: kế hoạch bảo trì "Theo ngày KH năm" (interval_type DATES): danh sách ngày chép từ Kế hoạch bảo trì năm thay cho chu kỳ.
// Đọc ô nhập giống máy chủ (parsePlanDates_ trong server/src/26_maintenance.js): dd/mm/yyyy hoặc yyyy-mm-dd, cách nhau dấu phẩy,
// chấm phẩy, khoảng trắng hoặc xuống dòng; sắp xếp, bỏ trùng; tối đa 400 ngày.
import { bi, esc, fmtDate, L } from './core.js';
import { fieldWrap } from './form.js';
import { $ } from './ui.js';
import { RELEASED_DOT } from './shell.js';

export const PLAN_DATES_MAX = 400;

/** Kiểu chu kỳ chọn được: Theo ngày KH năm chỉ khi máy chủ đã migrateSchema 1.5.9 ("đợt" 8) */
export const planIntervals = () => (RELEASED_DOT >= 8 ? ['DAY', 'MONTH', 'OPERATING_HOURS', 'DATES'] : ['DAY', 'MONTH', 'OPERATING_HOURS']);

const okDate = (y, m, d) => {
  if (!(y >= 2000 && y <= 2100)) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

/** Chữ hoặc mảng → {dates: ISO tăng dần không trùng, bad: các mẩu không đọc được} */
export function parsePlanDates(v) {
  const toks = (Array.isArray(v) ? v.map(String) : String(v ?? '').split(/[\s,;]+/)).map((s) => s.trim()).filter(Boolean);
  const set = new Set(), bad = [];
  for (const t of toks) {
    let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t), iso = '';
    if (m) iso = okDate(+m[3], +m[2], +m[1]);
    else if ((m = /^(\d{4})-(\d{2})-(\d{2})(T.*)?$/.exec(t))) iso = okDate(+m[1], +m[2], +m[3]);
    if (iso) set.add(iso); else bad.push(t);
  }
  return { dates: [...set].sort(), bad };
}

/** Ngày của kế hoạch DATES (ISO tăng dần) */
export const planDatesOf = (p) => (p && p.interval_type === 'DATES' ? parsePlanDates(p.plan_dates || '').dates : []);

/** Chữ để nhập/sửa: dd/mm/yyyy, cách nhau dấu phẩy */
export const datesInputText = (dates) => dates.map(fmtDate).join(', ');

/** Danh sách ngày gọn theo năm: "2027: 15/01, 19/02, …" (HTML) */
export function datesListHtml(dates) {
  const by = new Map();
  for (const d of dates) { const y = d.slice(0, 4); if (!by.has(y)) by.set(y, []); by.get(y).push(d.slice(8, 10) + '/' + d.slice(5, 7)); }
  return [...by].map(([y, ds]) => `<div class="pd-year"><strong>${esc(y)}</strong>: ${esc(ds.join(', '))}</div>`).join('');
}

/** Ô nhập danh sách ngày + dòng xem trước (số ngày, theo tháng) */
export function planDatesField(rec) {
  const dates = planDatesOf(rec);
  return fieldWrap('plan_dates', 'mt.plan_dates', `<textarea class="inp" id="f-plan_dates" name="plan_dates" rows="3" maxlength="6000" placeholder="15/01/2027, 19/02/2027, 19/03/2027" spellcheck="false">${esc(datesInputText(dates))}</textarea>
    <div class="pd-prev muted small" id="pd-prev" aria-live="polite"></div>`, { required: true, hint: bi('mt.plan_dates_hint') });
}

/** Cập nhật dòng xem trước khi gõ */
export function wirePlanDates(form) {
  const ta = $('#f-plan_dates', form), out = $('#pd-prev', form);
  if (!ta || !out) return;
  const upd = () => {
    const { dates, bad } = parsePlanDates(ta.value);
    out.innerHTML = (dates.length ? `${bi('mt.plan_dates_count', { N: dates.length })}${datesListHtml(dates)}` : '') +
      (bad.length ? `<div class="err">${bi('mt.plan_dates_bad')}: ${esc(bad.slice(0, 5).join(', '))}</div>` : '') +
      (dates.length > PLAN_DATES_MAX ? `<div class="err">${bi('mt.plan_dates_too_many', { N: PLAN_DATES_MAX })}</div>` : '');
  };
  ta.addEventListener('input', () => {
    const f = ta.closest('.fld');
    if (f && f.classList.contains('bad')) { f.classList.remove('bad'); const e = $('.ferr', f); if (e) e.textContent = ''; }
    upd();
  });
  upd();
}

/** Đọc ô: {value: 'ISO,ISO', error: key|null} */
export function readPlanDates(form) {
  const ta = $('#f-plan_dates', form);
  const { dates, bad } = parsePlanDates(ta ? ta.value : '');
  if (bad.length) return { value: '', error: 'mt.plan_dates_bad', bad };
  if (!dates.length) return { value: '', error: 'field.required' };
  if (dates.length > PLAN_DATES_MAX) return { value: '', error: 'mt.plan_dates_too_many' };
  return { value: dates.join(','), error: null, dates };
}

/** Chữ chu kỳ ngắn: "Theo ngày KH năm · 12 ngày" */
export function datesCycleText(p) {
  const a = L['mt.interval_type.DATES'], c = L['mt.plan_dates_count'], n = planDatesOf(p).length;
  return bi([`${a[0]} · ${c[0]}`, `${a[1]} · ${c[1]}`], { N: n });
}

