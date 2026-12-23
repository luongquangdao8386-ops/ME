// Ảnh nền màn đăng nhập (cả màn chờ lúc mở app) và trang chủ do Quản trị thay (máy chủ 43_bg.js, màn Quản trị → Ảnh nền; chép cách làm
// của app ISO bản 1.0.0-d3.3). Máy giữ ảnh riêng trong Cache Storage `<NS>-bg` (sw.js chỉ dọn `<NS>-shell-*`, không xóa cache này) và dấu
// "có ảnh riêng" ở localStorage `<NS>.bg` — js/early.js đọc dấu này trước khi vẽ để gắn lớp bg-login / bg-home (không chớp ảnh mặc định).
// NS theo trang (/ME/ → me, /ME-thu/ → me_thu), không đụng bộ nhớ của app ISO. Cài đặt bg_login_rev / bg_home_rev đổi (bootstrap, hoặc
// bg_revs trong sync.changes) → tải ảnh mới một lần (syncBg sau mỗi lần đồng bộ). Máy chưa đăng nhập lần nào chỉ có ảnh mặc định.
// Ô LOGIN_VIDEO (d4.65): video nền màn đăng nhập (MP4 không tiếng) + ảnh tĩnh cảnh đầu. Máy có video → lớp bg-video trên <html>, ảnh tĩnh ở
// biến --bg-poster (lúc video chưa chạy, máy không tự phát được); video chạy ở cả màn đăng nhập lẫn màn chờ mở app (d4.67); không có video → màn đăng nhập dùng ảnh của ô LOGIN như trước.
import { NS, ls, api, session, b64ToBytes } from './core.js';

/** Các ô ảnh; ô video tách riêng vì cách chọn tệp và xem trước khác */
export const BG_SLOTS = ['LOGIN', 'HOME'];
export const BG_VIDEO = 'LOGIN_VIDEO';
const ALL = [...BG_SLOTS, BG_VIDEO];
/** Ảnh mặc định của từng ô */
export const BG_DEFAULT = { LOGIN: 'assets/bg/factory.jpg', HOME: 'assets/bg/home.jpg' };
const CACHE = NS + '-bg';
const CLS = { LOGIN: 'bg-login', HOME: 'bg-home', LOGIN_VIDEO: 'bg-video' };
const CSS_VAR = { LOGIN: '--bg-login', HOME: '--bg-home', LOGIN_VIDEO: '--bg-poster' };
const urls = {};
/** URL blob của video nền đang dùng ('' = không có) */
let videoUrl = '';
const VIDEO_EVENT = 'me:bg-video';
/** rev đang áp dụng trong lần mở app này ('' = ảnh mặc định; chưa có khóa = chưa biết, hỏi máy chủ ở lần đồng bộ) */
const cur = {};

const keyOf = (slot) => slot.toLowerCase();
const reqOf = (slot) => new Request('bg-' + keyOf(slot) + '.img');
const POSTER_REQ = () => new Request('bg-login_video-poster.img');
function readFlag() { try { return JSON.parse(ls.get('bg') || '{}') || {}; } catch (e) { return {}; } }
function writeFlag(f) { if (Object.keys(f).length) ls.set('bg', JSON.stringify(f)); else ls.del('bg'); }
async function openCache() { return self.caches ? caches.open(CACHE) : null; }

/** Gắn / bỏ ảnh riêng của một ô lên trang (biến CSS + lớp trên <html>); ô video: blob = ảnh tĩnh, video = tệp video */
function show(slot, blob, video = null) {
  if (slot === BG_VIDEO) {
    const old = videoUrl;
    videoUrl = blob && video ? URL.createObjectURL(video) : '';
    if (old || videoUrl) window.dispatchEvent(new Event(VIDEO_EVENT));
    if (old) URL.revokeObjectURL(old);
  }
  const root = document.documentElement;
  if (urls[slot]) { URL.revokeObjectURL(urls[slot]); delete urls[slot]; }
  if (blob) {
    urls[slot] = URL.createObjectURL(blob);
    root.style.setProperty(CSS_VAR[slot], `url("${urls[slot]}")`);
    root.classList.add(CLS[slot]);
  } else {
    root.style.removeProperty(CSS_VAR[slot]);
    root.classList.remove(CLS[slot]);
  }
}

async function cachedBlob(req) {
  try {
    const c = await openCache();
    const r = c && await c.match(req);
    return r ? await r.blob() : null;
  } catch (e) { return null; }
}

/** Mở app: gắn ảnh riêng đã giữ trên máy (máy đã xóa dữ liệu trang → bỏ dấu, về ảnh mặc định) */
export async function applyBg() {
  const f = readFlag();
  let changed = false;
  for (const slot of ALL) {
    const k = keyOf(slot);
    if (!f[k]) { show(slot, null); continue; }
    if (!f[k].on) { show(slot, null); cur[slot] = String(f[k].rev || ''); continue; }
    const main = await cachedBlob(reqOf(slot));
    const poster = slot === BG_VIDEO ? await cachedBlob(POSTER_REQ()) : null;
    const blob = slot === BG_VIDEO ? main && poster : main;
    if (blob) { show(slot, blob, main); cur[slot] = String(f[k].rev || ''); } else { delete f[k]; changed = true; show(slot, null); }
  }
  if (changed) writeFlag(f);
}

/**
 * Giữ ảnh của một ô trên máy rồi gắn lên trang; b64 rỗng = dùng ảnh mặc định (rev giữ lại để không hỏi máy chủ nữa).
 * Ô LOGIN_VIDEO: b64 = video, posterB64 = ảnh tĩnh cảnh đầu (thiếu một trong hai = coi như không có video)
 */
export async function rememberBg(slot, rev, mime, b64, posterB64 = '') {
  const isVideo = slot === BG_VIDEO;
  const f = readFlag();
  const k = keyOf(slot);
  // Cài đặt của phiên theo ảnh vừa nhận (lần đồng bộ sau không tải lại cùng ảnh)
  if (session.settings) session.settings['bg_' + k + '_rev'] = String(rev || '');
  if (b64 && (!isVideo || posterB64)) {
    const blob = new Blob([b64ToBytes(b64)], { type: mime || 'image/jpeg' });
    const poster = isVideo ? new Blob([b64ToBytes(posterB64)], { type: 'image/jpeg' }) : null;
    let kept = false;
    try {
      const c = await openCache();
      if (c) {
        await c.put(reqOf(slot), new Response(blob, { headers: { 'content-type': blob.type } }));
        if (poster) await c.put(POSTER_REQ(), new Response(poster, { headers: { 'content-type': poster.type } }));
        kept = true;
      }
    } catch (e) { /* hết chỗ / không có Cache Storage: chỉ hiện trong lần mở này */ }
    // Không giữ được trên máy: không ghi dấu (lần mở sau hỏi lại máy chủ), chỉ hiện trong lần mở này
    if (kept) f[k] = { rev: String(rev || ''), on: true }; else delete f[k];
    writeFlag(f);
    if (isVideo) show(slot, poster, blob); else show(slot, blob);
    cur[slot] = String(rev || '');
    return;
  }
  try { const c = await openCache(); if (c) { await c.delete(reqOf(slot)); if (isVideo) await c.delete(POSTER_REQ()); } } catch (e) { /* bỏ qua */ }
  if (rev) f[k] = { rev: String(rev), on: false }; else delete f[k];
  writeFlag(f);
  show(slot, null);
  cur[slot] = String(rev || '');
}

/** Trang đổi máy chủ (link /exec khác): bỏ ảnh riêng của máy chủ cũ, về ảnh mặc định tới khi máy chủ mới báo */
export async function forgetBg() {
  ls.del('bg');
  try { if (self.caches) await caches.delete(CACHE); } catch (e) { /* bỏ qua */ }
  for (const slot of ALL) { show(slot, null); delete cur[slot]; }
}

/** Ảnh đang hiện của ô (URL blob của ảnh riêng, hoặc ảnh mặc định) */
export function bgUrl(slot) { return urls[slot] || BG_DEFAULT[slot]; }
/** URL blob của video nền màn đăng nhập ('' = không có) */
export function bgVideoUrl() { return videoUrl; }
/** Thẻ <video> nền: không tiếng (iPhone chỉ tự phát video không tiếng), lặp, không mở toàn màn hình */
export function videoEl(url, cls) {
  const v = document.createElement('video');
  v.className = cls;
  v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.tabIndex = -1;
  for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture']) v.setAttribute(a, '');
  v.setAttribute('aria-hidden', 'true');
  v.src = url;
  return v;
}
/** Máy đặt Giảm chuyển động (iPhone) / tắt Hiệu ứng hoạt họa (Windows): chỉ hiện ảnh tĩnh */
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Phát, bỏ qua lỗi trình duyệt chặn tự phát (Chế độ nguồn điện thấp): khi đó còn ảnh tĩnh */
export function playQuiet(v, onBlocked) { const p = v.play(); if (p && p.catch) p.catch((e) => { if (onBlocked && e && e.name === 'NotAllowedError') onBlocked(); }); }

/** Màn chờ giữ lại cho video chạy hết một lượt: video dài thì tối đa 20 giây; 2,5 giây mà video không chạy được thì thôi chờ */
const LAP_MAX_SEC = 20, LAP_START_MS = 2500;

/**
 * Gắn video nền vào khung `host` của màn đăng nhập / màn chờ mở app; tự gắn khi video tới sau (đang đọc bộ nhớ máy) và tự gỡ khi rời màn.
 * Video chỉ hiện (lớp on) khi đã chạy thật; lỗi, bị chặn tự phát hoặc máy đặt Giảm chuyển động → giữ ảnh tĩnh.
 * Trả { lapDone(), lap() }: lapDone = không phải chờ nữa (video đã chạy hết một lượt, hoặc không có video / không chạy được / đang ẩn trang);
 * lap = chờ tới lúc đó. Video lặp liền mạch nên nhận ra hết lượt khi thời điểm phát nhảy lùi về đầu.
 */
export function mountBgVideo(host) {
  let v = null, lapped = false, blocked = false, playedAt = 0, last = 0;
  const lapDone = () => lapped || blocked || !v || !host.isConnected || document.hidden
    || (playedAt > 0 && performance.now() - playedAt > Math.min(v.duration || 0, LAP_MAX_SEC) * 1000 + LAP_START_MS);
  const lap = async () => {
    const from = performance.now();
    while (!lapDone() && (playedAt || performance.now() - from < LAP_START_MS)) await new Promise((r) => setTimeout(r, 100));
  };
  const still = reducedMotion();
  const drop = () => { if (v) { v.pause(); v.removeAttribute('src'); v.remove(); v = null; } };
  const off = () => { window.removeEventListener(VIDEO_EVENT, attach); document.removeEventListener('visibilitychange', onVis); drop(); };
  function attach() {
    if (!host.isConnected) { off(); return; }
    drop();
    if (!videoUrl || still) return;
    v = videoEl(videoUrl, 'login-video');
    blocked = false; playedAt = 0; last = 0;
    // Sự kiện đến muộn của thẻ video đã gỡ (video vừa đổi) thì bỏ qua
    const on = (name, fn) => v.addEventListener(name, (e) => { if (e.target === v) fn(); });
    const onTime = () => { const t = v.currentTime; if (t < last - 0.5) lapped = true; last = t; };
    on('playing', () => { v.classList.add('on'); playedAt = playedAt || performance.now(); });
    on('error', () => { blocked = true; v.remove(); });
    on('timeupdate', onTime);
    on('seeked', onTime);
    host.append(v);
    playQuiet(v, () => { blocked = true; });
  }
  function onVis() {
    if (!host.isConnected) { off(); return; }
    if (v) { if (document.hidden) v.pause(); else playQuiet(v); }
  }
  window.addEventListener(VIDEO_EVENT, attach);
  document.addEventListener('visibilitychange', onVis);
  attach();
  return { lapDone, lap };
}
/** Ô đang dùng ảnh riêng */
export function bgCustom(slot) { return !!urls[slot]; }

let running = null;
/** Sau mỗi lần đồng bộ: cài đặt bg_<ô>_rev khác bản đang giữ → tải ảnh riêng mới / bỏ ảnh riêng */
export function syncBg() {
  if (!running) running = doSync().catch(() => {}).finally(() => { running = null; });
  return running;
}
async function doSync() {
  const st = session.settings || {};
  if (!session.token) return;
  for (const slot of ALL) {
    const name = 'bg_' + keyOf(slot) + '_rev';
    // Máy chủ cũ (chưa có Ảnh nền) không gửi khóa này: giữ nguyên ảnh đang có
    if (!Object.prototype.hasOwnProperty.call(st, name)) continue;
    const want = String(st[name] || '');
    const now = cur[slot] === undefined ? null : cur[slot];
    if (!want) {
      // Quản trị chọn lại ảnh mặc định: bỏ ảnh riêng đang giữ (chưa từng có thì thôi)
      if (now === '' || (now === null && !readFlag()[keyOf(slot)])) continue;
      await rememberBg(slot, '', '', null);
      continue;
    }
    if (want === now) continue;
    if (!navigator.onLine) continue;
    const r = await api('bg.get', { slot }, { retry: true });
    if (!r.ok) continue;
    if (r.data.rev) await rememberBg(slot, r.data.rev, r.data.mime_type, r.data.content_b64, r.data.poster_b64);
    else await rememberBg(slot, want, '', null); // tệp trên Drive đã mất: ảnh mặc định, không hỏi lại
  }
}
