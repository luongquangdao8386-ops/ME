// Quản trị → Ảnh nền (người dùng yêu cầu 12/11/2026, chép cách làm app ISO bản 1.0.0-d3.3): thay ảnh nền màn đăng nhập (cả màn chờ lúc
// mở app) và trang chủ, hoặc dùng lại ảnh mặc định. Ảnh thu nhỏ trên máy (như ảnh hồ sơ, cạnh dài ≤ photo_max_edge_px, JPEG) rồi gửi
// bg.set (cấp 4, PIN); máy chủ giữ riêng tư trên Drive (43_bg.js). Mọi máy nhận ảnh mới ở lần đồng bộ kế tiếp (js/bg.js); màn đăng nhập
// của một máy chỉ đổi khi máy đó đã đăng nhập ít nhất một lần.
// d4.65: thẻ Video nền màn đăng nhập (ô LOGIN_VIDEO) — chọn tệp MP4 ≤ 3 MB, app lấy cảnh đầu làm ảnh tĩnh rồi gửi cả hai; video giữ riêng tư
// trên Drive như ảnh nền, không nằm trong mã app.
import { api, bi, esc, resMsg, blobToB64, session } from '../core.js';
import { ICON, dialog, toast, brandHtml } from '../ui.js';
import { can } from '../data.js';
import { writeWithPin, busy } from '../form.js';
import { processPhoto, drawScaled, canvasToBlob } from '../media.js';
import { handleWriteError } from './equipment.js';
import { BG_SLOTS, BG_VIDEO, BG_DEFAULT, rememberBg, bgUrl, bgCustom, bgVideoUrl, videoEl, playQuiet, reducedMotion } from '../bg.js';

/** Giới hạn của máy chủ (BG_VIDEO_MAX_BYTES_ trong 43_bg.js) */
const VIDEO_MAX_MB = 3;
/** Ảnh cảnh đầu phủ cả màn máy tính: giữ nét hơn ảnh hồ sơ (cạnh dài 1600 px, chất lượng 0,8 thì mờ so với video) */
const POSTER_EDGE = 1920, POSTER_QUALITY = 0.92;

/** Khung xem trước giống phần ảnh trên iPhone: đăng nhập (ảnh cao, lấy giữa hơi lên trên), trang chủ (ảnh ngang) */
const preview = (slot, url) => `<div class="bg-prev ${slot.toLowerCase()}" style="background-image:url('${esc(url)}')">${brandHtml()}</div>`;
/** Khung xem trước video: chạy lặp, không tiếng, trên nền ảnh tĩnh */
const videoPreview = (url, poster) => `<div class="bg-prev video" style="background-image:url('${esc(poster)}')"><video src="${esc(url)}" muted autoplay loop playsinline aria-hidden="true" tabindex="-1"></video>${brandHtml()}</div>`;

/** Chờ một sự kiện của thẻ video; lỗi giải mã hoặc quá 20 giây → báo lỗi */
function videoEvent(v, name, start) {
  return new Promise((resolve, reject) => {
    const done = (fn, arg) => { clearTimeout(timer); v.removeEventListener(name, ok); v.removeEventListener('error', bad); fn(arg); };
    const ok = () => done(resolve), bad = () => done(reject, new Error('VIDEO'));
    const timer = setTimeout(bad, 20000);
    v.addEventListener(name, ok);
    v.addEventListener('error', bad);
    start();
  });
}

/** Mở thử video trên máy này và lấy cảnh đầu làm ảnh tĩnh JPEG; không giải mã được thì báo lỗi */
async function firstFrame(url) {
  const v = videoEl(url, '');
  try {
    await videoEvent(v, 'loadeddata', () => playQuiet(v)); // iPhone chỉ nạp hình khi có lệnh phát
    v.pause();
    await videoEvent(v, 'seeked', () => { v.currentTime = 0; });
    if (!v.videoWidth) throw new Error('VIDEO');
    const cv = drawScaled(v, v.videoWidth, v.videoHeight, POSTER_EDGE);
    const poster = await canvasToBlob(cv, 'image/jpeg', POSTER_QUALITY);
    cv.width = cv.height = 0;
    return { poster, w: v.videoWidth, h: v.videoHeight, sec: Math.round(v.duration) || 0 };
  } finally { v.pause(); v.removeAttribute('src'); }
}

/**
 * Máy chủ trước d4.65 trả lỗi trường slot cho ô video. Hỏi thẳng máy chủ, không xem cài đặt đang giữ trên máy: ngay sau khi máy chủ lên bản
 * mới, cài đặt đó còn cũ tới lần đồng bộ sau (người dùng đã lên d4.65 vẫn bị báo "chưa lên bản", 23/12/2026).
 */
const slotUnknown = (r) => !r.ok && (r.errors || []).some((e) => e.field === 'slot');

/** Thẻ Video nền màn đăng nhập; on = đang có video; ver = bản máy chủ đang chạy (khi chưa có ô video) */
const videoCard = (supported, on, ver) => `<section class="card bg-card" data-slot="${BG_VIDEO}"><div class="card-head"><h3>${bi('bg.slot.LOGIN_VIDEO')}</h3>
    ${supported ? `<span class="badge ${on ? 't-green' : 't-grey'}">${bi(on ? 'bg.video_on' : 'bg.video_off')}</span>` : ''}</div>
  ${supported ? `<p class="muted small">${bi('bg.where.LOGIN_VIDEO', { X: VIDEO_MAX_MB })}</p>
  ${reducedMotion() ? `<p class="banner warn" id="bg-video-still">${bi('bg.video_still')}</p>` : ''}
  ${on ? videoPreview(bgVideoUrl(), bgUrl(BG_VIDEO)) : ''}
  <div class="row"><label class="btn file${on ? '' : ' primary'}">${ICON.upload}<span>${bi(on ? 'bg.video_replace' : 'bg.video_upload')}</span><input type="file" class="bg-video-file" accept="video/mp4,.mp4" hidden></label>
    ${on ? `<button type="button" class="btn" data-reset="${BG_VIDEO}">${ICON.trash}<span>${bi('bg.video_remove')}</span></button>` : ''}</div>`
    : `<p>${bi('bg.video_server_old', { V: ver || '?' })}</p><p class="muted small">${bi('bg.video_server_how')}</p>
  <div class="row"><button type="button" class="btn" id="bg-video-retry">${ICON.refresh}<span>${bi('btn.retry')}</span></button></div>`}
</section>`;

export async function renderBackgrounds(view, { shell }) {
  shell.setScreen({ title: 'admin.bg', back: '/account' });
  if (!(await can('bg.set'))) {
    // Máy chủ đã có Ảnh nền (cài đặt bg_login_rev gửi xuống) mà không có quyền → báo không có quyền, không báo "máy chủ cũ"
    const hasBg = Object.prototype.hasOwnProperty.call(session.settings || {}, 'bg_login_rev');
    view.innerHTML = `<div class="card empty-state" id="bg-old"><p class="muted">${bi(hasBg ? 'err.forbidden' : 'bg.server_old')}</p></div>`;
    return;
  }
  if (!navigator.onLine) { view.innerHTML = `<div class="card empty-state">${ICON.sync}<p class="muted">${bi('sync.need_network')}</p></div>`; return; }
  view.innerHTML = '<div class="spinner" role="status"></div>';
  // Lấy ảnh đang dùng của từng ô từ máy chủ (máy này có thể chưa đồng bộ ảnh mới)
  const cur = {};
  const got = await Promise.all([...BG_SLOTS, BG_VIDEO].map((slot) => api('bg.get', { slot }, { retry: true })));
  // Máy chủ cũ chưa có ô video: vẫn đổi được ảnh như trước, thẻ video ghi rõ máy chủ đang chạy bản nào
  const hasVideo = !slotUnknown(got[BG_SLOTS.length]);
  const slots = hasVideo ? [...BG_SLOTS, BG_VIDEO] : BG_SLOTS;
  const state = hasVideo ? null : await api('system.getPublicState', {}, { retry: true });
  for (const [i, slot] of slots.entries()) {
    const r = got[i];
    if (!r.ok) { view.innerHTML = `<div class="card">${esc(resMsg(r))}</div>`; return; }
    if (r.data.rev) { cur[slot] = true; await rememberBg(slot, r.data.rev, r.data.mime_type, r.data.content_b64, r.data.poster_b64); } else { cur[slot] = false; await rememberBg(slot, '', '', null); }
  }
  view.innerHTML = `<section class="card"><h2>${bi('admin.bg')}</h2><p class="muted small">${bi('bg.intro')}</p></section>
    ${BG_SLOTS.map((slot) => `<section class="card bg-card" data-slot="${slot}"><div class="card-head"><h3>${bi('bg.slot.' + slot)}</h3>
        ${cur[slot] ? `<span class="badge t-green">${bi('bg.custom')}</span>` : `<span class="badge t-grey">${bi('bg.default')}</span>`}</div>
      <p class="muted small">${bi('bg.where.' + slot)}</p>
      ${preview(slot, cur[slot] && bgCustom(slot) ? bgUrl(slot) : BG_DEFAULT[slot])}
      <div class="row"><label class="btn file${cur[slot] ? '' : ' primary'}">${ICON.upload}<span>${bi(cur[slot] ? 'bg.replace' : 'bg.upload')}</span><input type="file" class="bg-file" data-slot="${slot}" accept="image/*" hidden></label>
        ${cur[slot] ? `<button type="button" class="btn" data-reset="${slot}">${ICON.refresh}<span>${bi('bg.reset')}</span></button>` : ''}</div>
    </section>`).join('')}
    ${videoCard(hasVideo, cur[BG_VIDEO] && !!bgVideoUrl(), state && state.ok && state.data ? state.data.server_version : '')}
    <p class="muted small">${bi('bg.hint')}</p>`;
  const again = () => renderBackgrounds(view, { shell });
  const retry = view.querySelector('#bg-video-retry');
  if (retry) retry.addEventListener('click', again);
  view.querySelectorAll('.bg-file').forEach((inp) => inp.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    const slot = inp.dataset.slot;
    e.target.value = '';
    if (!f) return;
    const lab = inp.closest('label');
    busy(lab, true);
    let out;
    try { out = await processPhoto(f); } catch (err) { busy(lab, false); toast(bi('bg.bad_image'), 'err'); return; }
    busy(lab, false);
    const url = URL.createObjectURL(out.main);
    try {
      const yes = await dialog({
        title: bi('bg.slot.' + slot),
        body: `<p class="muted small">${bi('bg.preview_note')}</p>${preview(slot, url)}<p class="muted small">${bi('bg.size', { W: out.out_w, H: out.out_h, K: Math.round(out.main.size / 1024) })}</p>`,
        actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('bg.use'), kind: 'primary', value: true }]
      });
      if (!yes) return;
      const b64 = await blobToB64(out.main);
      const res = await writeWithPin('bg.set', { slot, content_b64: b64, mime_type: 'image/jpeg' });
      if (!res.ok) { if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res); return; }
      await rememberBg(slot, res.data.rev, 'image/jpeg', b64);
      toast(bi('bg.saved'), 'ok');
      again();
    } finally { URL.revokeObjectURL(url); }
  }));
  const vIn = view.querySelector('.bg-video-file');
  if (vIn) vIn.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.type !== 'video/mp4' && !/\.mp4$/i.test(f.name)) { toast(bi('bg.video_type'), 'err'); return; }
    if (f.size > VIDEO_MAX_MB * 1048576) { toast(bi('bg.video_big', { M: (f.size / 1048576).toFixed(1), X: VIDEO_MAX_MB }), 'err'); return; }
    const lab = vIn.closest('label');
    const url = URL.createObjectURL(f);
    let pUrl = '';
    try {
      busy(lab, true);
      let ff;
      try { ff = await firstFrame(url); } catch (err) { toast(bi('bg.bad_video'), 'err'); return; } finally { busy(lab, false); }
      pUrl = URL.createObjectURL(ff.poster);
      const yes = await dialog({
        title: bi('bg.slot.LOGIN_VIDEO'),
        body: `<p class="muted small">${bi('bg.video_preview')}</p>${videoPreview(url, pUrl)}<p class="muted small">${bi('bg.video_size', { W: ff.w, H: ff.h, S: ff.sec, M: (f.size / 1048576).toFixed(1) })}</p>`,
        actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('bg.video_use'), kind: 'primary', value: true }]
      });
      if (!yes) return;
      busy(lab, true);
      const b64 = await blobToB64(f), p64 = await blobToB64(ff.poster);
      const res = await writeWithPin('bg.set', { slot: BG_VIDEO, content_b64: b64, mime_type: 'video/mp4', poster_b64: p64 });
      if (!res.ok) { if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res); return; }
      await rememberBg(BG_VIDEO, res.data.rev, 'video/mp4', b64, p64);
      toast(bi('bg.video_saved'), 'ok');
      again();
    } finally { busy(lab, false); URL.revokeObjectURL(url); if (pUrl) URL.revokeObjectURL(pUrl); }
  });
  view.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', async () => {
    const slot = b.dataset.reset;
    const isVideo = slot === BG_VIDEO, act = bi(isVideo ? 'bg.video_remove' : 'bg.reset');
    const yes = await dialog({ title: act, body: `<p>${bi('bg.reset_confirm.' + slot)}</p>${isVideo ? '' : preview(slot, BG_DEFAULT[slot])}`,
      actions: [{ label: bi('btn.cancel'), value: null }, { label: act, kind: 'primary', value: true }] });
    if (!yes) return;
    const res = await writeWithPin('bg.set', { slot, remove: true });
    if (!res.ok) { if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res); return; }
    await rememberBg(slot, '', '', null);
    toast(bi(isVideo ? 'bg.video_removed' : 'bg.reset_ok'), 'ok');
    again();
  }));
}
