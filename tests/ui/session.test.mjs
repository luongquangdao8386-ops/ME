// Rà soát lượt 6 (d4.44): phiên trên máy và đồng bộ phía app.
// (1) Máy dùng chung: người trước hết phiên, người sau đăng nhập mà tải dữ liệu lỗi giữa chừng → không còn dữ liệu / quyền của người trước.
// (2) Mở khóa ngoại tuyến bị khóa lần cuối → xóa PIN ngoại tuyến, phiên và dữ liệu trên máy.
// (3) Cấu hình Quản trị vừa đổi xuống máy đang mở ở lần đồng bộ sau. (4) Chỉ số cũ hơn 45 ngày (trừ lần đọc hợp lệ mới nhất mỗi đồng hồ) được dọn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, addUser, uuid, OWNER_CODE, OWNER_PIN } from '../helpers.mjs';

const login = async (page, code, pin, { shared = false, wait = '.grid9' } = {}) => {
  await page.waitForSelector('#emp', { timeout: 20000 });
  await page.fill('#emp', code); await page.fill('#pin', pin);
  if (shared !== await page.isChecked('#shared')) await page.click('#shared');
  await page.click('#login-btn');
  if (wait) await page.waitForSelector(wait, { timeout: 30000 });
};
const idb = (page, op, db, store, key, v) => page.evaluate(async ([op, db, store, key, v]) => {
  const { idb } = await import(new URL('js/core.js', location.href).href);
  return op === 'get' ? idb.get(db, store, key).catch(() => null) : idb.put(db, store, key, v);
}, [op, db, store, key, v]);
const syncNow = (page) => page.evaluate(async () => { const m = await import(new URL('js/app.js', location.href).href); return (await m.syncNow({ quiet: true })).ok; });

test('máy dùng chung: đổi người khi tải dữ liệu lỗi không để lại dữ liệu và quyền người trước; khóa ngoại tuyến lần cuối xóa dữ liệu', async () => {
  const env = freshServer();
  const c = ownerClient(env);
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy nén khí RIÊNG' });
  addUser(env, 'U-C1', 1, '583019');
  let failBoot = false;
  const app = await openApp({ env, fault: (req) => (failBoot && req.action === 'sync.bootstrap' ? 'AS_GET' : null) });
  const { page } = app;
  try {
    await login(page, OWNER_CODE, OWNER_PIN, { shared: true });
    assert.equal(((await idb(page, 'get', 'me_data', 'records', 'EQUIPMENT')) || []).length, 1);
    // phiên owner hết hạn khi đang mở
    env.clock.advance(31 * 86400000);
    await syncNow(page);
    await page.waitForSelector('#emp', { timeout: 20000 });
    env.clock.advance(-31 * 86400000);
    // trang tải 1 dòng: trang đầu đi kèm đăng nhập chưa đủ, trang 2 lỗi
    env.g.dbReset_(); env.g.writeSetting_('sync_page_size', 1, 'test'); env.cache.remove('cfg:settings'); env.g.dbReset_();
    c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy 2' });
    failBoot = true;
    await login(page, 'U-C1', '583019', { shared: true, wait: null });
    await page.waitForFunction(() => document.querySelector('.grid9') || document.querySelector('.toast'), null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    failBoot = false;
    const boot = await idb(page, 'get', 'me_data', 'meta', 'bootstrap');
    assert.ok(!boot || !boot.user || boot.user.employee_code !== OWNER_CODE, 'không còn quyền của owner: ' + JSON.stringify(boot && boot.user));
    assert.equal(((await idb(page, 'get', 'me_data', 'records', 'EQUIPMENT')) || []).length, 0, 'dữ liệu owner đã xóa');
    assert.ok(!(await page.evaluate(() => document.body.innerText)).includes('RIÊNG'));
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }

  // Khóa ngoại tuyến lần cuối (lần 3): xóa PIN ngoại tuyến, phiên, dữ liệu
  const app2 = await openApp({ env });
  const p = app2.page;
  try {
    env.g.dbReset_(); env.g.writeSetting_('sync_page_size', 500, 'test'); env.cache.remove('cfg:settings'); env.g.dbReset_();
    await app2.context.addInitScript(() => { if (sessionStorage.getItem('test.offline') === '1') Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }); });
    await login(p, OWNER_CODE, OWNER_PIN);
    assert.equal(((await idb(p, 'get', 'me_data', 'records', 'EQUIPMENT')) || []).length, 2);
    const v = await idb(p, 'get', 'me_auth', 'kv', 'verifier');
    await idb(p, 'put', 'me_auth', 'kv', 'verifier', { ...v, failed_count: 4, lockout_count: 2 });
    await p.evaluate(() => sessionStorage.setItem('test.offline', '1'));
    await p.reload();
    await p.waitForSelector('#upin', { timeout: 20000 });
    await p.fill('#upin', '111111');
    await p.waitForSelector('#emp', { timeout: 20000 });
    assert.ok(!(await idb(p, 'get', 'me_auth', 'kv', 'verifier')));
    assert.ok(!(await idb(p, 'get', 'me_auth', 'kv', 'session')));
    assert.equal(((await idb(p, 'get', 'me_data', 'records', 'EQUIPMENT')) || []).length, 0, 'dữ liệu trên máy đã xóa');
  } finally { await app2.close(); }
});

test('cấu hình mới xuống máy đang mở; bản ghi điện nước cũ trên máy được xóa khi lấy thay đổi (d4.47)', async () => {
  const env = freshServer();
  ownerClient(env);
  const app = await openApp({ env, viewport: { width: 1440, height: 900 }, mobile: false });
  const { page } = app;
  try {
    await login(page, OWNER_CODE, OWNER_PIN);
    const cur = () => page.evaluate(async () => (await import(new URL('js/core.js', location.href).href)).session.settings.admin_self_approval);
    assert.equal(await cur(), true);
    env.g.dbReset_(); env.g.writeSetting_('admin_self_approval', false, 'test'); env.cache.remove('cfg:settings'); env.g.dbReset_();
    assert.equal(await syncNow(page), true);
    assert.equal(await cur(), false, 'đồng bộ xong nhận cấu hình mới');
    const boot = await idb(page, 'get', 'me_data', 'meta', 'bootstrap');
    assert.equal(boot.settings.admin_self_approval, false, 'lưu cho lần mở sau');
    // Máy đã tải từ bản cũ còn đồng hồ/chỉ số/biểu giá: lần lấy thay đổi sau xóa hẳn các loại đó, không đụng loại khác
    for (const t of ['METER', 'METER_READING', 'TARIFF']) await idb(page, 'put', 'me_data', 'records', t, [{ x: 1 }]);
    const eq = ((await idb(page, 'get', 'me_data', 'records', 'EQUIPMENT')) || []).length;
    assert.equal(await syncNow(page), true);
    for (const t of ['METER', 'METER_READING', 'TARIFF']) assert.equal(await idb(page, 'get', 'me_data', 'records', t), undefined, t);
    assert.equal(((await idb(page, 'get', 'me_data', 'records', 'EQUIPMENT')) || []).length, eq);
    const n = await page.evaluate(async () => (await import(new URL('js/sync.js', location.href).href)).dropRetiredTypes());
    assert.equal(n, 0, 'không còn gì để xóa');
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});
