// Rà soát lượt 2026-12, phiên 7, phần app: V1 app mở lần đầu cũng tự lên bản mới · V2 bản mới tới lúc đang gõ dở không làm mất chữ
// · V3 phiên bản app tối thiểu: app đang mở tự lấy bản mới, việc chờ gửi không mất · V4 khôi phục dữ liệu khi điện thoại đang mở
// · V5–V7 bấm Lưu rồi sang màn khác trong lúc chờ: không bị kéo về, máy chủ từ chối thì vẫn có báo
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, addUser, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';
import { world } from '../world.mjs';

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

/** Bấm Lưu lúc máy chủ chậm rồi sang ngay màn khác gõ tiếp: lưu xong không bị kéo về hồ sơ vừa lưu */
const row = (x, sheet, key, id) => x.env.rows(sheet).find((r) => r[key] === id) || {};
const leaveWhileSaving = [
  ['thiết bị', 'equipment.edit', (x) => `#/equipment/${x.eq}/edit`, '#f-model', (x) => row(x, 'Equipment', 'equipment_id', x.eq).model],
  ['hợp đồng', 'contract.edit', (x) => `#/contracts/${x.con}/edit`, '#f-title_vi', (x) => row(x, 'Contracts', 'contract_id', x.con).title_vi],
  ['kế hoạch bảo trì', 'maintenance.plan.edit', (x) => `#/maintenance/plans/${x.plan}/edit`, '#f-title_vi', (x) => row(x, 'MaintenancePlans', 'plan_id', x.plan).title_vi],
  ['vật tư', 'material.edit', (x) => `#/materials/${x.mat}/edit`, '#f-model', (x) => row(x, 'Materials', 'material_id', x.mat).model],
  ['tủ điện', 'circuit.edit', (x) => `#/circuits/p/${x.panel}/edit`, '#f-name_vi', (x) => row(x, 'Panels', 'panel_id', x.panel).name_vi],
  ['lộ điện', 'circuit.edit', (x) => `#/circuits/c/${x.circuit}/edit`, '#f-name_vi', (x) => row(x, 'Circuits', 'circuit_id', x.circuit).name_vi],
  ['phiếu sửa', 'repair.editReport', (x) => `#/repairs/${x.rp0}/edit`, '#f-symptom', (x) => row(x, 'Repairs', 'repair_id', x.rp0).symptom_vi]
];
async function slowForm(action, fn) {
  const w = world({ approval: false });
  w.rp0 = uuid();
  ok(w.o.write('repair.report', { repair_id: w.rp0, equipment_id: w.eq, symptom_vi: 'Rò dầu', severity: 'LOW' }));
  const app = await openApp({ env: w.env, viewport: { width: 1360, height: 900 }, mobile: false, delays: { [action]: 2500 } });
  try { await login(app.page); await fn(app, app.page, w); } finally { await app.close(); }
}
/** Mở mẫu, gõ, bấm Lưu, sang ngay phiếu báo sự cố gõ tiếp */
async function saveThenLeave(app, page, action, hash, sel) {
  await go(page, hash, sel);
  await page.fill(sel, 'Chữ vừa sửa');
  await page.click('#fm-save');
  await until(() => app.calls.includes(action), 'đã gửi');
  await go(page, '#/repairs/new', '#f-symptom');
  await page.fill('#f-symptom', 'Bơm kêu to');
}
async function stillTyping(page) {
  await page.waitForTimeout(3500);
  assert.ok(page.url().endsWith('#/repairs/new'), 'bị kéo về ' + page.url());
  assert.equal(await page.inputValue('#f-symptom'), 'Bơm kêu to');
}
for (const [name, action, hash, sel, saved] of leaveWhileSaving) {
  test(`V5 ${name}: bấm Lưu rồi sang ngay màn khác gõ tiếp — lưu xong vẫn ở màn đang gõ, không mất chữ`, () => slowForm(action, async (app, page, w) => {
    await saveThenLeave(app, page, action, hash(w), sel);
    await until(() => saved(w) === 'Chữ vừa sửa', 'máy chủ đã lưu', 8000);
    await stillTyping(page);
  }));
}

test('V6 bấm Lưu rồi sang màn khác mà máy chủ từ chối hoặc xung đột: có báo, màn đang gõ không bị đụng tới', () => slowForm('contract.edit', async (app, page, w) => {
  // Người khác sửa trước → xung đột
  await go(page, `#/contracts/${w.con}/edit`, '#f-title_vi');
  const v = row(w, 'Contracts', 'contract_id', w.con).record_version;
  ok(w.o.write('contract.edit', { contract_id: w.con, title_vi: 'Người khác đổi' }, { expected_version: v }));
  await page.fill('#f-title_vi', 'Chữ vừa sửa');
  await page.click('#fm-save');
  await until(() => app.calls.includes('contract.edit'), 'đã gửi');
  await go(page, '#/repairs/new', '#f-symptom');
  await page.fill('#f-symptom', 'Bơm kêu to');
  await page.waitForSelector('#toast.err', { timeout: 8000 });
  assert.match(await page.textContent('#toast'), /Chưa lưu được nội dung vừa gửi/);
  assert.equal(await page.$('.modal'), null, 'không hỏi xung đột trên mẫu của màn khác');
  await stillTyping(page);
}));

test('V7 bấm Lưu rồi sang màn khác mà máy chủ báo sai ô nhập: có báo chưa lưu được', () => slowForm('contract.edit', async (app, page, w) => {
  const post = w.env.post;
  w.env.post = (req) => (req.action === 'contract.edit' ? { ok: false, code: 'VALIDATION_ERROR', message_vi: 'Dữ liệu chưa đúng', message_zh: '数据有误', errors: [{ field: 'title_vi', code: 'TOO_LONG', message_vi: 'Quá dài', message_zh: '过长' }] } : post(req));
  await saveThenLeave(app, page, 'contract.edit', `#/contracts/${w.con}/edit`, '#f-title_vi');
  await page.waitForSelector('#toast.err', { timeout: 8000 });
  assert.match(await page.textContent('#toast.err'), /Quá dài/);
  await stillTyping(page);
}));
