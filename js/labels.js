// Tem QR (phụ lục 1.5 mục 6.5.2): A4, nhỏ 70 × 37 mm (24 tem) hoặc lớn 105 × 74 mm (8 tem).
// Nội dung: QR ở trên; bên dưới tên Việt (đậm), tên Trung. Không in mã hiển thị, loại hồ sơ (d4.50) và khu vực (d4.64):
// quét QR là ra hồ sơ. Không logo, không chữ M&E. Tên không rộng hơn mã QR: dài thì thu chữ, xuống 2 dòng (d4.64).
import qrcode from '../vendor/qrcode-generator-2.0.4.mjs';
import { APP_BASE_URL, esc, bi } from './core.js';

const QUIET = 4; // vùng trắng quanh mã, tính bằng module
function makeQr(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr;
}
const svgOf = (qr) => qr.createSvgTag({ cellSize: 4, margin: 4 * QUIET, scalable: true });
export function qrSvg(text) { return svgOf(makeQr(text)); }

// Khớp .label-* trong css/app.css. qr, full (bề ngang tem trừ lề), room (chỗ cho chữ dưới QR): mm; base, min: pt
const SIZES = {
  SMALL: { qr: 24, full: 65, room: 11, base: 7, min: 5, loc: 7 },
  LARGE: { qr: 48, full: 100, room: 22, base: 10, min: 7, loc: 9 }
};
const PT = 25.4 / 72, LINE = 1.15;
// Dòng cuối là khu vực thì không in; các loại khác dòng này là mã máy (phiếu, kế hoạch) hoặc mã tủ (lộ) nên giữ
const AREA_TYPES = { EQUIPMENT: 1, PANEL: 1 };

let pen = null;
/** Bề rộng chữ (mm) ở cỡ 1 pt, đo bằng phông của trang */
function widthOf(text, bold) {
  if (!pen) pen = document.createElement('canvas').getContext('2d');
  pen.font = `${bold ? 700 : 400} 100px ${getComputedStyle(document.body).fontFamily}`;
  return pen.measureText(text).width / 100 * PT;
}

const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/;
/** Chia 2 dòng đều nhất: ngắt ở dấu cách, hoặc giữa hai chữ Trung (không để dấu câu đứng đầu dòng) */
function splitTwo(text, bold) {
  let best = null;
  for (let i = 1; i < text.length; i++) {
    const a = text[i - 1], b = text[i];
    if (a !== ' ' && !((CJK.test(a) || CJK.test(b)) && !/[，。、；：！？）】》”]/.test(b) && !/[（【《“]/.test(a) && b !== ' ')) continue;
    const lines = [text.slice(0, i).trim(), text.slice(i).trim()];
    const w = Math.max(widthOf(lines[0], bold), widthOf(lines[1], bold));
    if (!best || w < best.w) best = { lines, w };
  }
  return best;
}

/** Xếp một tên vào bề ngang mã QR (frame, mm) → {lines, size}. Quá dài thì giữ cỡ nhỏ nhất, chữ được rộng hơn mã QR */
function fitName(raw, bold, S, frame) {
  const text = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const one = frame / widthOf(text, bold);
  if (one >= S.base * 0.85) return { lines: [text], size: Math.min(S.base, one) };
  const two = splitTwo(text, bold);
  if (!two) return { lines: [text], size: Math.max(S.min, one) };
  return { lines: two.lines, size: Math.max(S.min, Math.min(S.base, frame / two.w)) };
}

const nameHtml = (n, cls) => (n ? `<div class="label-name ${cls}" style="font-size:${n.size.toFixed(2)}pt">${n.lines.map((l) => `<span>${esc(l)}</span>`).join(' ')}</div>` : '');

/** items: [{entity_type, code, qr_key, name_vi, name_zh, location_code}] ; size: SMALL | LARGE */
export function labelSheetHtml(items, size) {
  const S = SIZES[size] || SIZES.SMALL;
  const cls = size === 'LARGE' ? 'large' : 'small';
  const perPage = size === 'LARGE' ? 8 : 24;
  const pages = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages.map((page) => `<section class="label-page ${cls}">${page.map((it) => {
    const qr = makeQr(APP_BASE_URL + '#/r/' + it.qr_key);
    const n = qr.getModuleCount();
    const frame = S.qr * n / (n + 2 * QUIET) * 0.98; // phần đen của mã; chừa 2 % vì máy in làm tròn bề rộng chữ
    const loc = AREA_TYPES[it.entity_type] ? '' : it.location_code;
    const names = [fitName(it.name_vi, true, S, frame), fitName(it.name_zh, false, S, frame)];
    // Cả hai tên cùng 2 dòng mà không đủ chiều cao: thu đều
    const tall = names.reduce((s, x) => s + (x ? x.lines.length * x.size * LINE * PT : 0), 0);
    const room = S.room - (loc ? S.loc * LINE * PT + 0.3 : 0);
    if (tall > room) names.forEach((x) => { if (x) x.size *= room / tall; });
    return `<div class="label">
      <div class="label-qr">${svgOf(qr)}</div>
      <div class="label-text">
        ${nameHtml(names[0], 'vi')}${nameHtml(names[1], 'zh')}
        ${loc ? `<div class="label-loc">${esc(loc)}</div>` : ''}
        ${it.machine ? `<div class="label-mt no-print">${bi('tag.machine_translated')}</div>` : ''}
      </div></div>`;
  }).join('')}</section>`).join('');
}
