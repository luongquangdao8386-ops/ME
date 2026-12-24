// d4.36: Ảnh nền màn đăng nhập / trang chủ (Quản trị → Ảnh nền đăng nhập, trang chủ; chép cách làm app ISO 1.0.0-d3.3) — đúng các bước gửi
// người dùng: Tài khoản → Quản trị → Ảnh nền đăng nhập, trang chủ → Màn đăng nhập: Chọn ảnh → xem trước → Dùng ảnh này → PIN → Trang chủ:
// Chọn ảnh → … → trang chủ đổi ảnh ngay → Đăng xuất: màn đăng nhập ảnh mới → mở lại trang (lần mở mới): ảnh mới ngay từ đầu, không chớp
// ảnh mặc định → máy thứ hai: lần đầu ảnh mặc định, đăng nhập xong nhận ảnh mới → Dùng ảnh mặc định → máy thứ hai về ảnh mặc định ở lần
// đồng bộ sau. Trưởng bộ phận không có mục Ảnh nền. Bộ nhớ theo trang: /ME/ dùng me.bg / me-bg, trang THỬ /ME-thu/ không nhận ảnh của /ME/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, addUser, OWNER_PIN } from '../helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
// Hai ảnh JPEG thật (để app giải mã, thu nhỏ như trên iPhone): đổi vai cho nhau
const PHOTO_A = { name: 'cong-ty.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(ROOT, 'assets/bg/home.jpg')) };
const PHOTO_B = { name: 'xuong.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(ROOT, 'assets/bg/factory.jpg')) };

async function login(page, code, pin) {
  await page.waitForSelector('#emp', { timeout: 15000 });
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 20000 });
}
async function answerPin(page, pin) {
  await page.waitForSelector('.modal .pin-input');
  await page.fill('.modal .pin-input', pin);
  await page.locator('.modal:has(.pin-input) .btn.primary').click();
}
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const bgOf = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); return el ? getComputedStyle(el).backgroundImage : ''; }, sel);
const modalPrimary = (page) => page.locator('.modal').last().locator('.modal-actions .btn.primary').click();
const noOverflow = (page) => page.evaluate(() => {
  if (document.documentElement.scrollWidth > window.innerWidth + 1) return false;
  const w = window.innerWidth;
  return ![...document.querySelectorAll('.view *')].some((el) => {
    if (el.closest('.table-wrap, .chips, .tabs-bar, .modal')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.right > w + 1;
  });
});
async function logout(page) {
  await go(page, '#/account');
  await page.waitForSelector('#ac-logout');
  await page.click('#ac-logout');
  await page.waitForSelector('#emp', { timeout: 15000 });
}
async function pickPhoto(page, slot, file) {
  await page.setInputFiles(`.bg-file[data-slot="${slot}"]`, file);
  await page.waitForSelector('.modal .bg-prev');
  assert.match(await page.textContent('.modal'), /Ảnh sau khi thu nhỏ: \d+×\d+ px/);
  await modalPrimary(page);
}

function server() {
  const env = freshServer();
  ownerClient(env);
  addUser(env, 'QT', 4, '583922');
  addUser(env, 'TBP', 3, '583923');
  env.g.dbReset_();
  return env;
}

test('iPhone: Quản trị thay ảnh nền màn đăng nhập + trang chủ → đổi ngay, mở lại trang vẫn ảnh mới (không chớp ảnh mặc định); máy thứ hai nhận sau khi đăng nhập; Dùng ảnh mặc định; trang THỬ không lẫn', async () => {
  const env = server();
  const app = await openApp({ env, ...IPHONE });
  let app2 = null;
  try {
    const { page } = app;
    // Lần đầu: ảnh mặc định
    await page.waitForSelector('.login-hero');
    assert.match(await bgOf(page, '.login-hero'), /assets\/bg\/factory\.jpg/);
    await login(page, 'QT', '583922');
    assert.match(await bgOf(page, '.home-hero'), /assets\/bg\/home\.jpg/);
    // 1. Tài khoản → Quản trị → Ảnh nền đăng nhập, trang chủ
    await go(page, '#/account');
    await page.waitForSelector('a[href="#/admin/backgrounds"]');
    assert.match(await page.textContent('a[href="#/admin/backgrounds"]'), /Ảnh nền đăng nhập, trang chủ/);
    await page.click('a[href="#/admin/backgrounds"]');
    await page.waitForSelector('.bg-card[data-slot="LOGIN"]');
    assert.equal(await page.locator('.bg-card .badge:has-text("Ảnh mặc định")').count(), 2);
    assert.match(await page.textContent('.view-page:last-child'), /登录页、首页背景图片/, 'song ngữ');
    assert.ok(await noOverflow(page));
    // 2. Màn đăng nhập: Chọn ảnh → xem trước → Dùng ảnh này → PIN
    await pickPhoto(page, 'LOGIN', PHOTO_A);
    await answerPin(page, '583922');
    await page.waitForSelector('.bg-card[data-slot="LOGIN"] .badge:has-text("Ảnh riêng")');
    // 3. Trang chủ: Chọn ảnh (PIN còn hạn 5 phút: không hỏi lại)
    await pickPhoto(page, 'HOME', PHOTO_B);
    await page.waitForSelector('.bg-card[data-slot="HOME"] .badge:has-text("Ảnh riêng")');
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd436-bg-admin-iphone.png'), fullPage: true });
    env.g.dbReset_();
    assert.ok(env.g.setting_('bg_login_rev') && env.g.setting_('bg_home_rev'));
    // Bộ nhớ của app này: localStorage me.bg + Cache Storage me-bg (không phải iso_bg / tiền tố khác)
    const store = await page.evaluate(async () => ({ flag: JSON.parse(localStorage.getItem('me.bg') || 'null'), caches: await caches.keys(),
      other: Object.keys(localStorage).filter((k) => /bg/.test(k) && k !== 'me.bg') }));
    assert.equal(store.flag.login.on, true);
    assert.equal(store.flag.home.on, true);
    assert.ok(store.caches.includes('me-bg'), JSON.stringify(store.caches));
    assert.deepEqual(store.other, []);
    // Trang chủ đổi ngay
    await go(page, '#/');
    await page.waitForSelector('.home-hero');
    assert.match(await bgOf(page, '.home-hero'), /^url\("blob:/);
    // 4. Đăng xuất → màn đăng nhập ảnh mới
    await logout(page);
    assert.match(await bgOf(page, '.login-hero'), /^url\("blob:/);
    // 5. Mở lại trang (như mở lại app): lớp bg-login có trước khi vẽ, ảnh mặc định không được tải
    const loaded = [];
    page.on('request', (rq) => { if (/assets\/bg\//.test(rq.url())) loaded.push(rq.url()); });
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('bg-login')), true);
    await page.waitForSelector('.login-hero');
    await page.waitForFunction(() => /blob:/.test(getComputedStyle(document.querySelector('.login-hero')).backgroundImage));
    assert.deepEqual(loaded.filter((u) => /factory\.jpg/.test(u)), [], 'không tải ảnh mặc định màn đăng nhập');
    await page.screenshot({ path: path.join(SHOTS, 'd436-bg-login-iphone.png') });
    // Trang THỬ (/ME-thu/) cùng máy, cùng origin: bộ nhớ riêng → vẫn ảnh mặc định
    const thu = await app.context.newPage();
    await thu.goto(app.base.replace('/ME/', '/ME-thu/'));
    await thu.waitForSelector('.login-hero');
    assert.equal(await thu.evaluate(() => document.documentElement.classList.contains('bg-login')), false);
    assert.match(await bgOf(thu, '.login-hero'), /assets\/bg\/factory\.jpg/);
    await thu.close();

    // 6. Máy thứ hai (chưa đăng nhập lần nào): ảnh mặc định; đăng nhập xong nhận ảnh mới
    app2 = await openApp({ env, ...IPHONE });
    const p2 = app2.page;
    await p2.waitForSelector('.login-hero');
    assert.match(await bgOf(p2, '.login-hero'), /factory\.jpg/);
    await login(p2, 'TBP', '583923');
    await p2.waitForFunction(() => /blob:/.test(getComputedStyle(document.querySelector('.home-hero')).backgroundImage));
    // Trưởng bộ phận không có mục Ảnh nền; mở thẳng địa chỉ → báo không có quyền / máy chủ cũ, không lỗi
    await go(p2, '#/account');
    await p2.waitForSelector('#ac-logout');
    assert.equal(await p2.locator('a[href="#/admin/backgrounds"]').count(), 0);
    await go(p2, '#/admin/backgrounds');
    await p2.waitForSelector('#bg-old');
    assert.match(await p2.textContent('#bg-old'), /Không có quyền/, 'không báo nhầm "máy chủ chưa lên bản"');
    await logout(p2);
    assert.match(await bgOf(p2, '.login-hero'), /^url\("blob:/);

    // 7. Quản trị: Màn đăng nhập → Dùng ảnh mặc định
    await login(page, 'QT', '583922');
    await go(page, '#/admin/backgrounds');
    await page.waitForSelector('[data-reset="LOGIN"]');
    await page.click('[data-reset="LOGIN"]');
    await modalPrimary(page);
    await answerPin(page, '583922');
    await page.waitForSelector('.bg-card[data-slot="LOGIN"] .badge:has-text("Ảnh mặc định")');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('bg-login')), false);
    // Máy thứ hai: lần đồng bộ sau về ảnh mặc định ở màn đăng nhập, trang chủ vẫn ảnh riêng
    await login(p2, 'TBP', '583923');
    await p2.waitForFunction(() => !document.documentElement.classList.contains('bg-login'));
    assert.match(await bgOf(p2, '.home-hero'), /^url\("blob:/);
    await logout(p2);
    assert.match(await bgOf(p2, '.login-hero'), /factory\.jpg/);
    assert.deepEqual(app.consoleErrors, []);
    assert.deepEqual(app2.consoleErrors, []);
  } finally {
    await app.close();
    if (app2) await app2.close();
  }
});

test('web 1440: trang Ảnh nền không tràn; ảnh riêng trang chủ hiện trên trang chủ web; Trạng thái hệ thống có dòng Ảnh nền', async () => {
  const env = server();
  const app = await openApp({ env, ...WEB });
  try {
    const { page } = app;
    await login(page, 'QT', '583922');
    await go(page, '#/admin/backgrounds');
    await page.waitForSelector('.bg-card[data-slot="HOME"]');
    await pickPhoto(page, 'HOME', PHOTO_A);
    await answerPin(page, '583922');
    await page.waitForSelector('.bg-card[data-slot="HOME"] .badge:has-text("Ảnh riêng")');
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd436-bg-admin-web.png'), fullPage: true });
    await go(page, '#/');
    await page.waitForSelector('.home-hero');
    assert.match(await bgOf(page, '.home-hero'), /^url\("blob:/);
    await page.screenshot({ path: path.join(SHOTS, 'd436-bg-home-web.png') });
    await go(page, '#/admin/status');
    await page.waitForFunction(() => /Ảnh nền đăng nhập, trang chủ/.test(document.body.textContent) && /Trang chủ: ảnh riêng/.test(document.body.textContent), null, { timeout: 15000 });
    assert.deepEqual(app.consoleErrors, []);
  } finally {
    await app.close();
  }
});

/* ---------- d4.65: video nền màn đăng nhập ---------- */
// Video tự sinh (ffmpeg testsrc 320×180, 2 giây) — repo công khai, không đưa video thật của công ty vào đây
const VIDEO = { name: 'nen.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(path.join(ROOT, 'tests/ui/login-video-sample.mp4')) };
const playing = (page) => page.waitForFunction(() => { const v = document.querySelector('.login-media video.on'); return v && !v.paused && v.currentTime > 0; }, null, { timeout: 15000 });
/** Màn chờ mở app: video đang chạy và thẻ đã trượt lên xong */
async function bootPlaying(page) {
  await page.waitForFunction(() => { const v = document.querySelector('.boot-photo video.on'); return v && !v.paused && v.currentTime > 0; }, null, { timeout: 3000 });
  await page.waitForFunction(() => document.querySelector('.boot-card').getAnimations().every((a) => a.playState === 'finished'));
}
const boxOf = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, top: r.top, bottom: r.bottom, right: r.right, h: r.height }; }, sel);

test('iPhone: Quản trị → Ảnh nền → Chọn video → Dùng video này → PIN; màn đăng nhập và màn chờ chạy video, thẻ gọn không che hình; mở lại vẫn có; máy thứ hai nhận; Bỏ video về ảnh', async () => {
  const env = server();
  const delays = {};
  const app = await openApp({ env, ...IPHONE, delays });
  let app2 = null;
  try {
    const { page } = app;
    await page.waitForSelector('.login-hero');
    assert.equal(await page.locator('.login-media video').count(), 0, 'chưa có video: chỉ ảnh nền');
    assert.ok((await boxOf(page, '.login-card')).h < 200, 'thẻ đăng nhập gọn cả khi không có video');
    await login(page, 'QT', '583922');
    await go(page, '#/admin/backgrounds');
    const card = '.bg-card[data-slot="LOGIN_VIDEO"]';
    await page.waitForSelector(card);
    assert.match(await page.textContent(card), /Video nền màn đăng nhập.*登录页背景视频[\s\S]*Chưa có/);
    // Tệp sai: không phải MP4, quá 3 MB, MP4 hỏng → báo rõ, không mở hộp xem trước
    const pick = (f) => page.setInputFiles('.bg-video-file', f);
    const toastText = (re) => page.waitForFunction((x) => new RegExp(x).test(document.querySelector('#toast').textContent), re.source, { timeout: 10000 });
    await pick({ name: 'IMG_1.MOV', mimeType: 'video/quicktime', buffer: VIDEO.buffer });
    await toastText(/Chỉ nhận video MP4/);
    await pick({ ...VIDEO, buffer: Buffer.concat([VIDEO.buffer, Buffer.alloc(3 * 1048576)]) });
    await toastText(/Video 3\.0 MB, tối đa 3 MB/);
    await pick({ ...VIDEO, buffer: Buffer.alloc(5000, 1) });
    await toastText(/Không mở được video này/);
    assert.equal(await page.locator('.modal .bg-prev').count(), 0);
    // Ảnh riêng màn đăng nhập đặt trước: video vẫn được ưu tiên
    await pickPhoto(page, 'LOGIN', PHOTO_A);
    await answerPin(page, '583922');
    await page.waitForSelector('.bg-card[data-slot="LOGIN"] .badge:has-text("Ảnh riêng")');
    await pick(VIDEO);
    await page.waitForSelector('.modal .bg-prev.video video');
    assert.match(await page.textContent('.modal'), /Video 320×180 px, 2 giây, 0\.0 MB/);
    await modalPrimary(page);
    await page.waitForSelector(`${card} .badge:has-text("Đang dùng")`);
    await page.waitForSelector(`${card} .bg-prev.video video`);
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd465-bg-video-admin-iphone.png'), fullPage: true });
    // Màn đăng nhập: video chạy, không tiếng; thẻ gọn nằm dưới hình
    const layout = async (p) => {
      const m = await boxOf(p, '.login-media'), c = await boxOf(p, '.login-card');
      assert.ok(m.h >= 230, 'khung hình ' + m.h);
      assert.ok(c.top >= m.bottom, `thẻ (${c.top}) không che hình (${m.bottom})`);
      assert.ok(c.h < 200, 'thẻ cao ' + c.h);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      assert.ok(parseFloat(await p.evaluate(() => getComputedStyle(document.querySelector('#emp')).fontSize)) >= 16, 'iPhone không tự phóng to');
    };
    await logout(page);
    await playing(page);
    assert.equal(await page.evaluate(() => document.querySelector('.login-media video').muted), true);
    assert.equal(await bgOf(page, '.login-hero'), 'none', 'ảnh riêng không đè lên video');
    await layout(page);
    // Màn chờ mở app trên iPhone: cùng khung hình với màn đăng nhập, thẻ gọn nằm dưới hình
    const lm = await boxOf(page, '.login-media');
    await login(page, 'QT', '583922');
    delays['sync.changes'] = 3500;
    await page.reload();
    await bootPlaying(page);
    const bp = await boxOf(page, '.boot-photo'), bc = await boxOf(page, '.boot-card');
    assert.ok(Math.abs(bp.top - lm.top) <= 1 && Math.abs(bp.h - lm.h) <= 1, `khung hình màn chờ ${bp.top}/${bp.h}, màn đăng nhập ${lm.top}/${lm.h}`);
    assert.ok(bc.top >= bp.bottom && bc.h < 150, `thẻ màn chờ từ ${bc.top} (hình tới ${bp.bottom}), cao ${bc.h}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.screenshot({ path: path.join(SHOTS, 'd467-boot-video-iphone.png') });
    delays['sync.changes'] = 0;
    await page.waitForSelector('.boot-card', { state: 'detached', timeout: 20000 });
    await logout(page);
    // Mở lại trang: lớp bg-video có trước khi vẽ, không tải ảnh mặc định, video lấy từ bộ nhớ máy
    const loaded = [];
    page.on('request', (rq) => { if (/assets\/bg\//.test(rq.url())) loaded.push(rq.url()); });
    const gets = app.calls.filter((a) => a === 'bg.get').length;
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('bg-video')), true);
    await playing(page);
    assert.match(await bgOf(page, '.login-media'), /^url\("blob:/, 'ảnh tĩnh cảnh đầu nằm sau video');
    assert.deepEqual(loaded.filter((u) => /factory\.jpg/.test(u)), []);
    assert.equal(app.calls.filter((a) => a === 'bg.get').length, gets, 'không tải lại từ máy chủ');
    await page.screenshot({ path: path.join(SHOTS, 'd465-login-video-iphone.png') });
    // Máy thứ hai: đăng nhập một lần rồi có video
    app2 = await openApp({ env, ...IPHONE });
    const p2 = app2.page;
    await p2.waitForSelector('.login-hero');
    assert.equal(await p2.locator('.login-media video').count(), 0);
    await login(p2, 'TBP', '583923');
    await p2.waitForFunction(() => document.documentElement.classList.contains('bg-video'), null, { timeout: 15000 });
    await logout(p2);
    await playing(p2);
    // Máy đặt Giảm chuyển động: chỉ ảnh tĩnh
    await p2.emulateMedia({ reducedMotion: 'reduce' });
    await p2.reload();
    await p2.waitForFunction(() => /^url\("blob:/.test(getComputedStyle(document.querySelector('.login-media') || document.body).backgroundImage));
    assert.equal(await p2.locator('.login-media video').count(), 0);
    // Bỏ video → về ảnh riêng của màn đăng nhập, ở cả hai máy
    await login(page, 'QT', '583922');
    // Máy quản trị đang tắt hiệu ứng chuyển động: khung video nói rõ vì sao chỉ thấy ảnh tĩnh
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await go(page, '#/admin/backgrounds');
    await page.waitForSelector('#bg-video-still');
    assert.match(await page.textContent('#bg-video-still'), /chỉ hiện ảnh tĩnh/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await go(page, '#/account');
    await page.waitForSelector('#ac-logout');
    await go(page, '#/admin/backgrounds');
    await page.waitForSelector('[data-reset="LOGIN_VIDEO"]');
    assert.equal(await page.locator('#bg-video-still').count(), 0);
    await page.click('[data-reset="LOGIN_VIDEO"]');
    assert.match(await page.textContent('.modal'), /Bỏ video nền\?/);
    await modalPrimary(page);
    await answerPin(page, '583922');
    await page.waitForSelector(`${card} .badge:has-text("Chưa có")`);
    await logout(page);
    assert.equal(await page.locator('.login-media video').count(), 0);
    assert.match(await bgOf(page, '.login-hero'), /^url\("blob:/);
    await login(p2, 'TBP', '583923');
    await p2.waitForFunction(() => !document.documentElement.classList.contains('bg-video'), null, { timeout: 15000 });
    assert.equal(await p2.evaluate(async () => !!(await (await caches.open('me-bg')).match('bg-login_video.img'))), false, 'video đã xóa khỏi máy');
    assert.deepEqual(app.consoleErrors, []);
    assert.deepEqual(app2.consoleErrors, []);
  } finally {
    await app.close();
    if (app2) await app2.close();
  }
});

test('web: video phủ cả màn đăng nhập và màn chờ, thẻ là một thanh mỏng ở đáy; máy chủ cũ vẫn đổi được ảnh', async () => {
  const env = server();
  const delays = {};
  const app = await openApp({ env, ...WEB, delays });
  try {
    const { page } = app;
    await login(page, 'QT', '583922');
    await go(page, '#/admin/backgrounds');
    await page.waitForSelector('.bg-video-file', { state: 'attached' });
    await page.setInputFiles('.bg-video-file', VIDEO);
    await page.waitForSelector('.modal .bg-prev.video');
    await modalPrimary(page);
    await answerPin(page, '583922');
    await page.waitForSelector('.bg-card[data-slot="LOGIN_VIDEO"] .badge:has-text("Đang dùng")');
    assert.ok(await noOverflow(page));
    // Màn chờ lúc mở app (người dùng còn đăng nhập thấy màn này hằng ngày): video chạy, thẻ là thanh mỏng ở đáy, không che giữa hình
    await go(page, '#/');
    await page.waitForSelector('.grid9');
    delays['sync.changes'] = 3500;
    await page.reload();
    await bootPlaying(page);
    assert.match(await bgOf(page, '.boot-photo'), /^url\("blob:/, 'ảnh cảnh đầu nằm sau video');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.boot-photo')).animationName), 'none', 'không phóng to làm nhòe hình');
    const bp = await boxOf(page, '.boot-photo'), bc = await boxOf(page, '.boot-card');
    assert.ok(bp.h >= 899 && bp.right >= 1439, 'video phủ màn chờ');
    assert.ok(bc.h <= 72 && bc.top > 900 * 0.88, `thanh màn chờ cao ${bc.h}, từ ${bc.top}`);
    assert.ok(Math.abs((bc.x + bc.right) / 2 - 720) < 2, 'nằm giữa theo chiều ngang');
    await page.screenshot({ path: path.join(SHOTS, 'd467-boot-video-web.png') });
    delays['sync.changes'] = 0;
    // Dữ liệu đã xong mà video chưa hết lượt: nút Vào ngay thế chỗ nút Mở bằng PIN, thanh vẫn mỏng, không đổi bề rộng
    await page.waitForSelector('.boot-card', { state: 'detached', timeout: 20000 });
    await page.reload();
    await page.waitForSelector('#boot-enter:not([hidden])');
    const be = await boxOf(page, '.boot-card');
    assert.ok(be.h <= 72, `thanh cao ${be.h} khi có nút Vào ngay`);
    assert.ok(Math.abs((be.right - be.x) - (bc.right - bc.x)) <= 12, `bề rộng ${be.right - be.x}, trước đó ${bc.right - bc.x}`);
    await page.waitForSelector('.grid9', { timeout: 20000 });
    // Máy chủ trước d4.65: thẻ video ghi rõ bản đang chạy và bước còn thiếu, hai thẻ ảnh vẫn dùng được
    const g = env.g, ver = g.SERVER_VERSION;
    const dropKey = () => page.evaluate(async () => { const { session } = await import('./js/core.js'); delete session.settings.bg_login_video_rev; });
    delete g.BG_SLOTS_.LOGIN_VIDEO;
    g.SERVER_VERSION = '1.0.0-d4.64';
    await go(page, '#/admin/backgrounds');
    await page.waitForSelector('#bg-video-retry');
    assert.match(await page.textContent('.bg-card[data-slot="LOGIN_VIDEO"]'), /Máy chủ đang chạy bản 1\.0\.0-d4\.64.*[\s\S]*Phiên bản mới/);
    assert.equal(await page.locator('.bg-file').count(), 2);
    assert.equal(await page.locator('.bg-video-file').count(), 0);
    // Máy chủ vừa lên bản mới, cài đặt trên máy còn cũ (chưa có bg_login_video_rev): bấm Thử lại là có ngay, không phải tải lại app
    g.BG_SLOTS_.LOGIN_VIDEO = 'bg_login_video';
    g.SERVER_VERSION = ver;
    await dropKey();
    await page.click('#bg-video-retry');
    await page.waitForSelector('.bg-card[data-slot="LOGIN_VIDEO"] .badge:has-text("Đang dùng")');
    assert.equal(await page.locator('.bg-video-file').count(), 1);
    await logout(page);
    await playing(page);
    for (const [w, h] of [[1920, 950], [1440, 900], [1366, 650], [1024, 768], [900, 700]]) {
      await page.setViewportSize({ width: w, height: h });
      const m = await boxOf(page, '.login-media'), c = await boxOf(page, '.login-card');
      assert.ok(m.h >= h - 1 && m.right >= w - 1, `video phủ màn ${w}×${h}`);
      assert.ok(c.h <= 90 && c.top > h * 0.8, `thanh đăng nhập ${w}×${h}: cao ${c.h}, từ ${c.top}`);
      assert.ok(c.x >= 0 && c.right <= w, 'không tràn ngang');
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: path.join(SHOTS, 'd465-login-video-web.png') });
    assert.deepEqual(app.consoleErrors, []);
  } finally {
    await app.close();
  }
});

/* ---------- d4.68: màn chờ giữ lại cho video chạy hết ít nhất một lượt (video thử dài 2 giây) ---------- */
test('màn chờ có video: máy chủ nhanh vẫn chờ hết một lượt; máy chủ chậm thì video lặp, xong là vào; Vào ngay; tắt chuyển động hoặc video bị chặn thì không giữ lại', async () => {
  const env = freshServer();
  const c = ownerClient(env);
  const ok = c.write('bg.set', { slot: 'LOGIN_VIDEO', content_b64: VIDEO.buffer.toString('base64'), mime_type: 'video/mp4', poster_b64: PHOTO_A.buffer.toString('base64') },
    { reauth_token: c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  addUser(env, 'TBP', 3, '583923');
  env.g.dbReset_();
  const delays = {};
  const app = await openApp({ env, ...IPHONE, delays });
  try {
    const { page } = app;
    // Đo trong trang: lúc video bắt đầu chạy, số lần quay về đầu, lúc trang chủ hiện
    await page.addInitScript(() => {
      const m = window.__m = { play: 0, laps: 0, home: 0, boot: 0 };
      let last = 0;
      document.addEventListener('playing', (e) => { if (e.target.closest('.boot-photo') && !m.play) m.play = performance.now(); }, true);
      document.addEventListener('timeupdate', (e) => { if (!e.target.closest('.boot-photo')) return; const t = e.target.currentTime; if (t < last - 0.5) m.laps++; last = t; }, true);
      new MutationObserver(() => {
        if (!m.boot && document.querySelector('.boot-card')) m.boot = performance.now();
        if (!m.home && document.querySelector('.grid9')) m.home = performance.now();
      }).observe(document, { childList: true, subtree: true });
    });
    await login(page, 'TBP', '583923');
    await page.waitForFunction(() => document.documentElement.classList.contains('bg-video'), null, { timeout: 15000 });
    const reopen = async () => { await page.reload(); await page.waitForFunction(() => window.__m.home > 0, null, { timeout: 20000 }); return page.evaluate(() => window.__m); };
    // 1. Máy chủ nhanh: đợi hết lượt đầu (2 giây) rồi vào ngay, không đợi lượt thứ hai
    let m = await reopen();
    assert.ok(m.play > 0, 'video có chạy');
    assert.ok(m.home - m.play >= 1900, `vào sau khi video chạy ${Math.round(m.home - m.play)} ms`);
    assert.ok(m.home - m.play < 3600, `không đợi thêm lượt nữa: ${Math.round(m.home - m.play)} ms`);
    // 2. Máy chủ chậm hơn một lượt: video lặp lại, có dữ liệu là vào luôn
    delays['sync.changes'] = 3000;
    m = await reopen();
    assert.ok(m.laps >= 1, 'video đã lặp lại');
    assert.ok(m.home - m.boot >= 2900 && m.home - m.boot < 4300, `xong là vào, không đợi hết lượt đang chạy: ${Math.round(m.home - m.boot)} ms`);
    delays['sync.changes'] = 0;
    // 3. Vào ngay: bỏ qua phần còn lại; nút nằm ở chỗ nút Mở bằng PIN, đủ to để bấm
    await page.reload();
    await page.waitForSelector('#boot-enter:not([hidden])');
    assert.equal(await page.textContent('#boot-enter'), 'Vào ngay · 直接进入');
    assert.equal(await page.isVisible('#open-pin'), false);
    assert.ok((await boxOf(page, '#boot-enter')).h >= 44);
    assert.ok((await boxOf(page, '.boot-card')).h < 150, 'thẻ vẫn gọn');
    await page.screenshot({ path: path.join(SHOTS, 'd468-boot-enter-iphone.png') });
    await page.click('#boot-enter');
    await page.waitForSelector('.grid9', { timeout: 5000 });
    m = await page.evaluate(() => window.__m);
    assert.equal(m.laps, 0, 'vào khi video chưa hết lượt');
    // 4. Máy tắt hiệu ứng chuyển động: chỉ có ảnh tĩnh nên không giữ lại
    await page.emulateMedia({ reducedMotion: 'reduce' });
    m = await reopen();
    assert.equal(m.play, 0);
    assert.ok(m.home - m.boot < 1900, `không giữ lại: ${Math.round(m.home - m.boot)} ms`);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // 5. iPhone chặn tự phát (Chế độ nguồn điện thấp): không kẹt ở màn chờ
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('blocked', 'NotAllowedError')); }; });
    m = await reopen();
    assert.equal(m.play, 0);
    assert.ok(m.home - m.boot < 1900, `không giữ lại: ${Math.round(m.home - m.boot)} ms`);
    // 6. Video không bao giờ chạy mà trình duyệt cũng không báo gì: chờ tối đa khoảng 2,5 giây
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return new Promise(() => {}); }; });
    m = await reopen();
    assert.ok(m.home - m.boot < 4500, `vẫn vào được: ${Math.round(m.home - m.boot)} ms`);
    assert.deepEqual(app.consoleErrors, []);
  } finally {
    await app.close();
  }
});

/* ---------- d4.69: iPhone bật Chế độ nguồn điện thấp (pin vàng) chặn video tự phát ---------- */
test('video bị chặn tự phát: chạy tệp MP4 ở thẻ ảnh và vẫn giữ đủ một lượt; thẻ ảnh không chạy được thì chạm màn hình là video chạy', async () => {
  const env = freshServer();
  const c = ownerClient(env);
  const ok = c.write('bg.set', { slot: 'LOGIN_VIDEO', content_b64: VIDEO.buffer.toString('base64'), mime_type: 'video/mp4', poster_b64: PHOTO_A.buffer.toString('base64') },
    { reauth_token: c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  addUser(env, 'TBP', 3, '583923');
  env.g.dbReset_();
  const delays = {};
  const app = await openApp({ env, ...IPHONE, delays });
  try {
    const { page } = app;
    await page.addInitScript(() => {
      // Như iOS: chỉ cho phát khi người dùng vừa chạm
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        return navigator.userActivation.isActive ? play.call(this) : Promise.reject(new DOMException('blocked', 'NotAllowedError'));
      };
      // Như Safari: thẻ ảnh nhận tệp MP4 (Chromium báo lỗi) — bật bằng localStorage t_mp4img
      const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      const m = window.__m = { img: 0, home: 0, boot: 0, src: '' };
      Object.defineProperty(HTMLImageElement.prototype, 'src', { ...d, set(u) {
        if (this.className === 'login-video') { m.src = u; if (localStorage.getItem('t_mp4img')) u = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; }
        d.set.call(this, u);
      } });
      new MutationObserver(() => {
        if (!m.boot && document.querySelector('.boot-card')) m.boot = performance.now();
        if (!m.img && document.querySelector('.boot-photo img.login-video.on')) m.img = performance.now();
        if (!m.home && document.querySelector('.grid9')) m.home = performance.now();
      }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    await login(page, 'TBP', '583923');
    await page.waitForFunction(() => document.documentElement.classList.contains('bg-video'), null, { timeout: 15000 });
    // 1. Safari: tệp MP4 chạy ở thẻ ảnh, màn chờ giữ đủ độ dài video (2 giây) dù thẻ video không cho biết độ dài
    await page.evaluate(() => localStorage.setItem('t_mp4img', '1'));
    await page.reload();
    await page.waitForFunction(() => window.__m.home > 0, null, { timeout: 20000 });
    let m = await page.evaluate(() => window.__m);
    assert.ok(m.src.startsWith('blob:'), m.src);
    assert.ok(m.img > 0, 'thẻ ảnh có hiện');
    assert.ok(m.home - m.img >= 1900 && m.home - m.img < 3200, `giữ đúng một lượt: ${Math.round(m.home - m.img)} ms`);
    // 2. Thẻ ảnh không chạy được: ảnh tĩnh, chạm màn hình là video chạy
    await page.evaluate(() => localStorage.removeItem('t_mp4img'));
    delays['sync.changes'] = 4000;
    await page.reload();
    await page.waitForSelector('.boot-card');
    await page.waitForFunction(() => window.__m.src && !document.querySelector('.boot-photo img'));
    assert.equal(await page.locator('.boot-photo video.on').count(), 0);
    await page.touchscreen.tap(195, 200);
    await page.waitForSelector('.boot-photo video.login-video.on');
    await page.waitForSelector('.grid9', { timeout: 20000 });
    delays['sync.changes'] = 0;
    // Lỗi tải ảnh của Chromium với tệp MP4 không ghi ra console, không vi phạm CSP
    assert.deepEqual(await page.evaluate(() => window.__meCsp), []);
    assert.deepEqual(app.consoleErrors, []);
  } finally {
    await app.close();
  }
});
