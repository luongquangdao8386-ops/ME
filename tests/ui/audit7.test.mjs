// Rà soát lượt 2026-12, phiên 7, phần app: V1 app mở lần đầu cũng tự lên bản mới · V2 bản mới tới lúc đang gõ dở không làm mất chữ
// · V3 phiên bản app tối thiểu: app đang mở tự lấy bản mới, việc chờ gửi không mất · V4 khôi phục dữ liệu khi điện thoại đang mở
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, addUser, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const NOW = '2026-12-10T08:10:00+07:00';
const OLD = '1.0.0-d4.40';
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500)); return r; };
const go = async (page, hash, sel) => { await page.evaluate((h) => { location.hash = h; }, hash); if (sel) await page.waitForSelector(sel, { timeout: 15000 }); };
async function until(fn, what, ms = 20000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() - t0 > ms) throw new Error('hết giờ chờ: ' + what); await new Promise((r) => setTimeout(r, 150)); } }

async function login(page, code = OWNER_CODE, pin = OWNER_PIN) {
  await page.waitForSelector('#emp', { timeout: 15000 });
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 20000 });
  await page.waitForTimeout(400);
}

/** Trang đang phát hành bản cũ; release() đưa bản đang có trong repo lên */
const withRelease = (fn) => async () => {
  const env = freshServer({ now: NOW, approval: false });
  const c = ownerClient(env);
  const cur = env.g.SERVER_VERSION;
  let ver = OLD;
  const transform = (p, src) => (ver === cur ? src : p === 'config.js' ? src.replace(cur, ver) : src.replace(cur, ver).replace(/const BUILD_HASH = '[^']*'/, "const BUILD_HASH = 'cu0000000000'"));
  const app = await openApp({ env, ...IPHONE, transform });
  const { page } = app;
  const running = () => page.evaluate(async () => (await import(new URL('js/core.js', location.href).href)).BUILD_VERSION);
  const shells = () => page.evaluate(async () => (await caches.keys()).filter((k) => k.includes('-shell-')).join(' '));
  const release = async () => { ver = cur; };
  const update = () => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  try { await fn({ env, c, app, page, cur, running, shells, release, update }); } finally { await app.close(); }
};

test('V1 app mở lần đầu trên máy rồi để mở: có bản mới thì tự tải lại, không chạy lẫn mã cũ với màn của bản mới', withRelease(async ({ page, cur, running, shells, release, update }) => {
  await login(page);
  await until(() => page.evaluate(() => !!navigator.serviceWorker.controller), 'Service Worker nhận trang');
  assert.equal(await running(), OLD);
  await release();
  await update();
  await until(async () => (await shells()).includes(cur) && !(await shells()).includes(OLD), 'vỏ bản mới đã cài');
  await until(async () => (await running()) === cur, 'trang chạy bản mới');
}));

test('V2 bản mới tới đúng lúc đang gõ dở: chữ đang gõ còn nguyên; rời màn thì lên bản mới', withRelease(async ({ env, c, page, cur, running, shells, release, update }) => {
  ok(c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy A' }));
  await login(page);
  await until(() => page.evaluate(() => !!navigator.serviceWorker.controller), 'Service Worker nhận trang');
  // Mở lại app một lần: trang đã có Service Worker từ đầu (như mọi ngày)
  await page.reload();
  await page.waitForSelector('.grid9, #upin', { timeout: 20000 });
  // Mẫu hợp đồng dài, không giữ nháp trên máy
  const sel = '#f-title_vi';
  await go(page, '#/contracts/new', sel);
  await page.click(sel);
  await page.keyboard.type('Máy nén khí trục vít số 3');
  await release();
  await update();
  await until(async () => (await shells()).includes(cur) && !(await shells()).includes(OLD), 'vỏ bản mới đã cài');
  await page.waitForTimeout(2500);
  assert.equal(await page.inputValue(sel).catch(() => '(trang đã tải lại)'), 'Máy nén khí trục vít số 3');
  assert.equal(await running(), OLD);
  await page.evaluate(() => { location.hash = '#/contracts'; });
  await until(async () => (await running()) === cur, 'rời màn thì chạy bản mới');
  assert.ok(page.url().endsWith('#/contracts'), page.url());
}));

test('V3 Quản trị đặt Phiên bản app tối thiểu: app đang mở ở bản cũ tự lấy bản mới rồi chạy tiếp, phiếu chờ gửi không mất', withRelease(async ({ env, c, page, app, cur, running, release }) => {
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy A' }));
  addUser(env, 'KT-1', 2, '583920', 'KY_THUAT');
  await login(page, 'KT-1', '583920');
  await until(() => page.evaluate(() => !!navigator.serviceWorker.controller), 'Service Worker nhận trang');
  await app.context.setOffline(true);
  // Báo hỏng lúc mất mạng → vào hàng chờ
  await page.evaluate(async (id) => {
    const s = await import(new URL('js/sync.js', location.href).href);
    const rid = crypto.randomUUID();
    await s.enqueue('repair.report', { repair_id: rid, equipment_id: id, symptom_vi: 'Rò dầu lúc mất mạng', severity: 'MEDIUM' }, { entity_type: 'REPAIR', entity_id: rid });
  }, eq);
  await release();
  const rt = c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  ok(c.write('settings.edit', { changes: { min_client_version: cur }, reason: 'x' }, { reauth_token: rt }));
  await app.context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await until(() => env.rows('Repairs').length > 0, 'phiếu đã lên máy chủ', 40000);
  assert.equal(env.rows('Repairs').length, 1);
  assert.equal(await running(), cur);
}));

test('V4 khôi phục dữ liệu khi điện thoại đang mở app: báo dữ liệu đã đặt lại, đăng nhập lại thấy đúng bản sao lưu; việc chưa gửi nằm ở Nháp thế hệ dữ liệu cũ', async () => {
  const env = freshServer({ now: NOW, approval: false });
  const c = ownerClient(env);
  const a = uuid(), b = uuid();
  ok(c.write('equipment.create', { equipment_id: a, name_vi: 'Máy có trong bản sao lưu' }));
  addUser(env, 'KT-1', 2, '583920', 'KY_THUAT');
  const m = env.g.backupData();
  assert.equal(m.status, 'VERIFIED', JSON.stringify(m).slice(0, 300));
  env.clock.advance(5 * 60000);
  ok(c.write('equipment.create', { equipment_id: b, name_vi: 'Máy thêm sau sao lưu' }));
  const app = await openApp({ env, ...IPHONE });
  const { page } = app;
  const list = async (n) => { await go(page, '#/equipment', '#view'); await page.waitForFunction((x) => (document.querySelector('#view').textContent.match(/TB-\d{4}/g) || []).length === x, n, { timeout: 15000 }); };
  try {
    await login(page, 'KT-1', '583920');
    await list(2);
    await app.context.setOffline(true);
    await page.evaluate(async (id) => {
      const s = await import(new URL('js/sync.js', location.href).href);
      const rid = crypto.randomUUID();
      await s.enqueue('repair.report', { repair_id: rid, equipment_id: id, symptom_vi: 'Báo lúc mất mạng', severity: 'MEDIUM' }, { entity_type: 'REPAIR', entity_id: rid });
    }, a);
    // Khôi phục theo Phần E
    const f = env.g.listBackups_().find((x) => x.manifest && x.manifest.status === 'VERIFIED');
    const copy = env.g.DriveApp.getFileById(f.manifest.files.business).makeCopy('ME_NghiepVu_khoiphuc', null);
    env.g.adminMaintenanceOn();
    env.props.setProperty('RESTORE_SOURCE_ID', copy.getId());
    env.g.adminFinalizeManualRestore();
    env.g.adminMaintenanceOff();
    env.g.dbReset_();
    assert.equal(env.rows('Equipment').length, 1);
    await app.context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForSelector('#emp', { timeout: 20000 });
    await login(page, 'KT-1', '583920');
    await list(1);
    await page.waitForFunction(() => document.querySelector('#view').textContent.includes('Máy có trong bản sao lưu'), null, { timeout: 15000 });
    await page.waitForTimeout(1200);
    assert.equal(env.rows('Repairs').length, 0, 'không tự gửi việc của dữ liệu cũ');
    await go(page, '#/account/drafts', '#view');
    await page.waitForFunction(() => document.querySelector('#view').textContent.includes('Nháp thế hệ dữ liệu cũ'), null, { timeout: 15000 });
    // Ghi tiếp bình thường
    ok(c.login(OWNER_CODE, OWNER_PIN));
    ok(c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy mới sau khôi phục' }));
  } finally { await app.close(); }
});
