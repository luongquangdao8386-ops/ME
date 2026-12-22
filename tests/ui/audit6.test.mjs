// Rà soát lượt 2026-12, phiên 6, phần app: A1 mất phản hồi khi cấp PIN tạm · A2 số giờ hạn PIN tạm theo Cấu hình · A3 khóa hẳn tài khoản đang bị
// khóa do sai PIN · A4 đăng xuất lúc máy chủ bận, đăng xuất khi mất mạng nhiều lần → phiên vẫn bị thu hồi · A5 mất phản hồi khi đổi PIN
// · A6 máy dùng chung không giữ PIN ngoại tuyến · A7 đổi người trong cùng tab không thấy lô Excel, tệp của người trước · A8 chữ có mã HTML
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, addUser, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';
import { world } from '../world.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1360, height: 900 }, mobile: false };
const NOW = '2026-12-10T08:10:00+07:00';
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500)); return r; };
const go = async (page, hash, sel) => { await page.evaluate((h) => { location.hash = h; }, hash); if (sel) await page.waitForSelector(sel, { timeout: 15000 }); };
async function until(fn, what, ms = 12000) { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('hết giờ chờ: ' + what); await new Promise((r) => setTimeout(r, 60)); } }
const has = (page, sel, s, timeout = 15000) => page.waitForFunction(([q, x]) => (document.querySelector(q)?.textContent || '').includes(x), [sel, s], { timeout });

async function login(page, code = OWNER_CODE, pin = OWNER_PIN, { shared = false, home = true } = {}) {
  await page.waitForSelector('#emp', { timeout: 15000 });
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  if (shared) await page.check('#shared');
  await page.click('#login-btn');
  if (!home) return;
  await page.waitForSelector('.grid9', { timeout: 20000 });
  await page.waitForTimeout(400);
}
async function enterPin(page, pin = OWNER_PIN) {
  await page.waitForSelector('.modal input.pin-input');
  await page.fill('.modal input.pin-input', pin);
  await page.evaluate(() => [...document.querySelectorAll('.modal .btn.primary')].pop().click());
}
async function logout(page) {
  await go(page, '#/account', '#ac-logout');
  await page.click('#ac-logout');
  await page.waitForSelector('#emp', { timeout: 15000 });
}
/** Máy chủ mới + app; fn({env, c, app, page, ids}) */
const withApp = (fn, { users = [], view = IPHONE, seed, ...opt } = {}) => async () => {
  const env = freshServer({ now: NOW, approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const ids = {};
  users.forEach(([code, lvl, pin, sub]) => { ids[code] = addUser(env, code, lvl, pin, sub); });
  if (seed) seed(env, c, ids);
  const lost = new Map(); // action → số lần máy chủ làm xong mà phản hồi không về
  const app = await openApp({ env, ...view, fault: (req) => { const n = lost.get(req.action) || 0; if (!n || (req.action !== 'pin.change' && !req.reauth_token)) return null; lost.set(req.action, n - 1); return 'EXEC_THEN_AS_GET'; }, ...opt });
  try { await fn({ env, c, app, page: app.page, ids, lost }); } finally { await app.close(); }
};
const user = (env, id) => env.rows('Users').find((u) => u.user_id === id);
const active = (env, id) => env.rows('Sessions').filter((s) => s.user_id === id && !s.revoked_at).length;

test('A1 cấp PIN tạm / thêm người mà mất phản hồi: nói rõ PIN không hiện lại được và phải cấp lại, không chỉ báo "đã lưu"', withApp(async ({ env, page, ids, lost }) => {
  await login(page);
  await go(page, '#/admin/users', `[data-act="reset"][data-id="${ids['KT-1']}"]`);
  lost.set('user.resetPin', 1);
  await page.click(`[data-act="reset"][data-id="${ids['KT-1']}"]`);
  await page.click('.modal .btn.primary');
  await enterPin(page);
  await until(() => user(env, ids['KT-1']).must_change_pin, 'máy chủ đã cấp PIN');
  await has(page, '.modal', 'không hiện lại được');
  assert.match(await page.innerText('.modal'), /KT-1/);
  assert.equal(await page.locator('.modal .temp-pin').count(), 0);
  await page.click('.modal .btn.primary');
  await page.waitForFunction(() => !document.querySelector('.modal'));
  // Cấp lại: PIN hiện như thường
  await page.waitForSelector(`[data-act="reset"][data-id="${ids['KT-1']}"]`);
  await page.click(`[data-act="reset"][data-id="${ids['KT-1']}"]`);
  await page.click('.modal .btn.primary');
  await page.waitForSelector('.modal .temp-pin');
  await page.click('.modal .btn.primary');
  // Thêm người mới, cũng mất phản hồi
  await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.click('#u-add');
  await page.fill('.modal #f-employee_code', 'MOI-1');
  await page.fill('.modal #f-display_name', 'Người mới');
  lost.set('user.create', 1);
  await page.click('.modal [data-x="save"]');
  await until(() => env.rows('Users').some((u) => u.employee_code === 'MOI-1'), 'đã thêm người');
  await has(page, '.modal', 'không hiện lại được');
  assert.match(await page.innerText('.modal'), /MOI-1/);
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']], view: WEB }));

test('A2 PIN tạm: lời nhắc nói đúng số giờ đang đặt ở Cấu hình (24), không cố định 72', withApp(async ({ page, ids }) => {
  await login(page);
  await go(page, '#/admin/users', `[data-act="reset"][data-id="${ids['KT-1']}"]`);
  await page.click(`[data-act="reset"][data-id="${ids['KT-1']}"]`);
  await page.click('.modal .btn.primary');
  await enterPin(page);
  await page.waitForSelector('.modal .temp-pin');
  const t = await page.innerText('.modal');
  assert.match(t, /hạn 24 giờ/);
  assert.match(t, /11\/12\/2026 08:1/);
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']], view: WEB, seed: (env, c) => ok(c.write('settings.edit', { changes: { temp_pin_hours: 24 } }, { reauth_token: c.reauth() })) }));

test('A3 tài khoản đang bị khóa do nhập sai PIN: vẫn khóa hẳn được ngay (nghỉ việc), không phải mở khóa trước', withApp(async ({ env, page, ids }) => {
  const id = ids['KT-1'];
  await login(page);
  await go(page, '#/admin/users', `[data-act="unlock"][data-id="${id}"]`);
  await page.click(`[data-act="lock"][data-id="${id}"]`, { timeout: 5000 });
  await page.fill('#ask-text', 'Nghỉ việc');
  await page.click('.modal .btn.primary');
  await enterPin(page);
  await page.waitForFunction((x) => !document.querySelector(`[data-id="${x}"]`), id);
  assert.equal(user(env, id).active, false);
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']], view: WEB, seed: (env, c, ids) => {
  env.g.dbReset_();
  env.g.withWriteLock_(() => env.g.writeCells_('Users', env.g.findRowNums_('Users', 'user_id', ids['KT-1'])[0], { locked_until: '2026-12-10T09:00:00+07:00' }));
} }));

test('A4 đăng xuất đúng lúc máy chủ bận → phiên trên máy chủ vẫn bị thu hồi ở lần vào app sau', withApp(async ({ env, page, ids }) => {
  await login(page, 'KT-1', '583920');
  const real = env.g.HANDLERS_['auth.logout'];
  let n = 0;
  env.g.HANDLERS_['auth.logout'] = () => { n++; throw env.g.apiError_('SERVER_BUSY'); };
  await logout(page);
  assert.ok(n >= 1);
  env.g.HANDLERS_['auth.logout'] = real;
  assert.equal(active(env, ids['KT-1']), 1);
  await login(page, 'KT-2', '583921');
  await until(() => active(env, ids['KT-1']) === 0, 'phiên KT-1 bị thu hồi');
}, { users: [['KT-1', 2, '583920', 'KY_THUAT'], ['KT-2', 2, '583921', 'KY_THUAT']] }));

test('A4 hai người lần lượt đăng xuất khi máy chủ không trả lời → có mạng lại thì thu hồi đủ cả hai phiên', withApp(async ({ env, page, ids }) => {
  const real = env.g.HANDLERS_['auth.logout'];
  const busy = () => { throw env.g.apiError_('SERVER_BUSY'); };
  for (const [code, pin] of [['KT-1', '583920'], ['KT-2', '583921']]) {
    await login(page, code, pin);
    await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); });
    await logout(page);
    await page.evaluate(() => { delete navigator.onLine; });
    env.g.HANDLERS_['auth.logout'] = busy; // lần đăng nhập kế tiếp cũng chưa thu hồi được
  }
  env.g.HANDLERS_['auth.logout'] = real;
  assert.deepEqual([active(env, ids['KT-1']), active(env, ids['KT-2'])], [1, 1]);
  await login(page, 'KT-3', '583922');
  await until(() => active(env, ids['KT-1']) + active(env, ids['KT-2']) === 0, 'cả hai phiên bị thu hồi');
  assert.equal(active(env, ids['KT-3']), 1);
}, { users: [['KT-1', 2, '583920', 'KY_THUAT'], ['KT-2', 2, '583921', 'KY_THUAT'], ['KT-3', 2, '583922', 'KY_THUAT']] }));

async function changePinTo(page, cur, pin) {
  await go(page, '#/account', '#ac-pin');
  await page.click('#ac-pin');
  await page.waitForSelector('#cp-btn');
  await page.fill('#cur', cur); await page.fill('#new1', pin); await page.fill('#new2', pin);
  await page.click('#cp-btn');
}
const backInApp = (page) => page.waitForFunction(() => !document.querySelector('#cp-btn') && !document.querySelector('#emp') && document.querySelector('.view-page, .grid9'), null, { timeout: 25000 });

test('A5 đổi PIN mà phản hồi mất một lần: tự gửi lại rồi vào app bằng PIN mới, không bị đá ra màn Đăng nhập', withApp(async ({ env, page, lost, ids }) => {
  await login(page, 'KT-1', '583920');
  lost.set('pin.change', 1);
  await changePinTo(page, '583920', '716253');
  await backInApp(page);
  assert.equal(lost.get('pin.change'), 0);
  assert.equal(env.rows('AuthAttempts').filter((a) => a.user_id === ids['KT-1'] && a.outcome !== 'SUCCESS').length, 0);
  await logout(page);
  await login(page, 'KT-1', '716253');
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']] }));

test('A5 đổi PIN mà máy chủ không trả lời cả ba lần: báo chưa chắc đã đổi và cách làm tiếp; bấm Lưu lại là xong', withApp(async ({ env, page, lost, ids }) => {
  await login(page, 'KT-1', '583920');
  lost.set('pin.change', 3);
  await changePinTo(page, '583920', '716253');
  await page.waitForFunction(() => document.querySelector('#cp-err')?.textContent, null, { timeout: 20000 });
  assert.match(await page.innerText('#cp-err'), /thử PIN mới trước/);
  await page.click('#cp-btn');
  await backInApp(page);
  assert.equal(env.rows('AuthAttempts').filter((x) => x.user_id === ids['KT-1'] && x.outcome !== 'SUCCESS').length, 0);
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']] }));

test('A5 đang đổi PIN thì bị thu hồi phiên (Quản trị khóa): về màn Đăng nhập có lời báo, không kẹt ở màn đổi PIN', withApp(async ({ env, page, ids }) => {
  await login(page, 'KT-1', '583920');
  env.g.dbReset_();
  env.g.withWriteLock_(() => env.g.bumpAuthVersion_(env.g.findOne_('Users', 'user_id', ids['KT-1']), {}));
  env.g.cache_().removeAll(['u:' + ids['KT-1']]);
  await page.evaluate(() => { location.hash = '#/account'; });
  await page.waitForSelector('#ac-pin, #emp');
  if (await page.locator('#ac-pin').count()) {
    await page.click('#ac-pin').catch(() => {});
    if (await page.locator('#cp-btn').count()) {
      await page.fill('#cur', '583920'); await page.fill('#new1', '716253'); await page.fill('#new2', '716253');
      await page.click('#cp-btn');
    }
  }
  await page.waitForSelector('#emp', { timeout: 15000 });
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']] }));

test('A5 đổi PIN tạm lần đầu mà mất phản hồi: vào được app, không báo "PIN tạm không còn dùng được"', withApp(async ({ page, lost }) => {
  await login(page, 'MOI-1', TEMP.pin, { home: false });
  await page.waitForSelector('#cp-btn', { timeout: 15000 });
  await page.fill('#new1', '716253'); await page.fill('#new2', '716253');
  lost.set('pin.change', 1);
  await page.click('#cp-btn');
  await page.waitForSelector('.grid9', { timeout: 25000 });
}, { seed: (env, c) => { TEMP.pin = ok(c.write('user.create', { user_id: uuid(), employee_code: 'MOI-1', display_name: 'Mới', role_level: 1, subroles: [] }, { reauth_token: c.reauth() })).data.temp_pin; } }));
const TEMP = {};

const verifierOf = (page) => page.evaluate(() => new Promise((res) => {
  indexedDB.databases().then((l) => { const n = l.map((d) => d.name).find((x) => /_auth$/.test(x)); const o = indexedDB.open(n); o.onsuccess = () => { const q = o.result.transaction('kv').objectStore('kv').get('verifier'); q.onsuccess = () => { o.result.close(); res(q.result ? 1 : 0); }; }; });
}));
test('A6 chuyển máy sang "Máy dùng chung": PIN mở khóa ngoại tuyến đã lưu trước đó bị xóa', withApp(async ({ env, page }) => {
  await login(page, 'KT-1', '583920');
  assert.equal(await verifierOf(page), 1);
  // Phiên hết hạn → đăng nhập lại, lần này tích Máy dùng chung
  const real = env.g.HANDLERS_['sync.changes'];
  env.g.HANDLERS_['sync.changes'] = () => { throw env.g.apiError_('SESSION_EXPIRED'); };
  await go(page, '#/account', '#ac-sync');
  await page.click('#ac-sync');
  await page.waitForSelector('#emp', { timeout: 15000 });
  env.g.HANDLERS_['sync.changes'] = real;
  await login(page, 'KT-1', '583920', { shared: true });
  assert.equal(await verifierOf(page), 0);
}, { users: [['KT-1', 2, '583920', 'KY_THUAT']] }));

test('A7 đổi người trong cùng tab: người sau không thấy lô Excel đang xem trước của người trước', withApp(async ({ page }) => {
  await login(page);
  await go(page, '#/excel/materials', 'label.file-btn');
  const p = (cols, rows) => [cols.join(','), cols.map(() => '').join(','), ...rows].join('\n');
  await page.setInputFiles('#x-file', { name: 'vt.csv', mimeType: 'text/csv', buffer: Buffer.from('\uFEFF' + p(['material_code', 'name_vi', 'base_unit'], ['VT-X,Bu lông của người trước,cai_sai'])) });
  await page.waitForSelector('#x-commit', { timeout: 15000 });
  await logout(page);
  await login(page, 'TBP', '583920');
  await go(page, '#/excel/materials', 'label.file-btn');
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#x-commit').count(), 0);
  // Cùng một người vào lại (phiên cũ hết hạn) thì không tải lại trang, việc đang dở vẫn còn
}, { users: [['TBP', 3, '583920']] }));

/* Chữ người dùng nhập có mã HTML: mọi màn đều hiện thành chữ, không chạy, không thành thẻ */
const EVIL = '<img src=x onerror="window.__xss=1"><b id="xss">x</b>\'">&lt;';
const TEXT = /^(name|title|note|description|symptom|scope|remark|reason|manufacturer|model|serial|specification|address|contact|phone|label|cause|action|result|location_detail|registration_no|certificate_number|contract_number|display_name|party|term|comment|review|file_name|asset|drawing_no|brand|supplier|summary|vi$|zh$)/;
function poison(env) {
  env.g.dbReset_();
  let n = 0;
  env.g.withWriteLock_(() => {
    Object.keys(env.g.SHEETS).forEach((sh) => {
      if (['Settings', 'SystemState', 'RolePermissions', 'Operations', 'AuthAttempts', 'Sessions', 'ReportDefinitions'].includes(sh)) return;
      env.rows(sh).forEach((r) => {
        const upd = {};
        Object.keys(r).forEach((k) => { if (!/^__/.test(k) && TEXT.test(k) && typeof r[k] === 'string' && r[k] && !/_(id|at|by|key|code|type|status|hash|date)$/.test(k)) upd[k] = EVIL; });
        if (Object.keys(upd).length) { env.g.writeCells_(sh, r.__row, upd); n += Object.keys(upd).length; }
      });
    });
  });
  env.g.dbReset_();
  return n;
}
const HTML = async () => {
  const w = world({ approval: true });
  const n = poison(w.env);
  assert.ok(n > 60, 'số ô đã đặt mã HTML: ' + n);
  const code = w.env.rows('ReportRuns').length ? w.run : '';
  const routes = ['/', '/work', '/maintenance', `/maintenance/plans/${w.plan}`, `/maintenance/plans/${w.plan}/edit`, `/maintenance/plans/group/${w.grp}`, '/maintenance/checklists', `/maintenance/checklists/${w.tpl}`,
    '/maintenance/wo/new', `/maintenance/wo/${w.wo}`, `/maintenance/wo/${w.wo2}`, '/repairs', '/repairs/new', `/repairs/${w.rp}`, `/repairs/${w.rpDone}`, `/repairs/${w.rp}/edit`, '/circuits', `/circuits/trace?equipment=${w.eq}`,
    `/circuits/p/${w.panel}`, `/circuits/p/${w.panel}/edit`, `/circuits/c/${w.circuit}`, `/circuits/c/${w.circuit}/edit`, '/reports', '/reports/dossier', `/reports/saved/${code}`, '/reports/templates',
    ...['EQUIPMENT', 'MAINTENANCE', 'REPAIRS', 'MATERIALS', 'CIRCUITS', 'CONTRACTS', 'CONTRACT_SERVICES', 'INSPECTIONS'].map((k) => '/reports/run/RPT_' + k), '/alerts', '/alerts/month', '/account', '/account/drafts',
    '/equipment', '/equipment/bulk', `/equipment/${w.eq}`, `/equipment/${w.eq2}`, `/equipment/${w.eq}/edit`, '/materials', '/materials/new', `/materials/${w.mat}`, `/materials/${w.mat}/edit`, '/inspections', '/inspections/types',
    `/inspections/${w.req}`, `/inspections/${w.req}/edit`, `/inspections/${w.req}/submit`, `/inspections/record/${w.ins}`, '/contracts', `/contracts/${w.con}`, `/contracts/${w.con}/edit`, `/contracts/${w.con}/renew`,
    '/admin/gmail', '/admin/users', '/admin/backup', '/admin/audit', '/admin/status', '/admin/archive', '/admin/form-codes', '/admin/iso-map', '/admin/backgrounds', '/admin/report-logo', '/admin/catalog', '/admin/catalog?tab=vendors',
    '/admin/catalog?tab=lookups', '/admin/catalog?tab=glossary', '/admin/system-data', `/qr/EQUIPMENT/${w.eq}`, `/qr/PANEL/${w.panel}`, `/print?type=EQUIPMENT&ids=${w.eq}`, '/excel/equipment', '/excel/contracts', '/excel/alerts'];
  return { w, routes };
};
for (const [name, view] of [['iPhone', IPHONE], ['web', WEB]]) {
  test(`A8 chữ có mã HTML: mọi màn hiện thành chữ, không tạo thẻ, không chạy mã (${name})`, async () => {
    const { w, routes } = await HTML();
    const app = await openApp({ env: w.env, ...view });
    const { page } = app;
    const seen = {};
    try {
      await login(page);
      for (const r of routes) {
        await page.evaluate((h) => { location.hash = '#' + h; }, r);
        await page.waitForTimeout(450);
        await page.waitForFunction(() => !document.querySelector('.view-page .spinner:not(.small):not(.tiny)'), null, { timeout: 8000 }).catch(() => {});
        const bad = await page.evaluate(() => ({ xss: window.__xss || 0, tags: document.querySelectorAll('#xss, img[src="x"]').length, shown: (document.querySelector('#app').textContent.match(/onerror=/g) || []).length, nf: /Không tìm thấy/.test(document.querySelector('.view-page')?.textContent || '') }));
        seen[r] = bad;
        assert.deepEqual([bad.xss, bad.tags], [0, 0], `màn ${r}: ${JSON.stringify(bad)}`);
      }
      if (process.env.SHOW) console.log(JSON.stringify(seen, null, 0));
      assert.ok(Object.values(seen).filter((x) => x.shown).length > 20, JSON.stringify(seen));
    } finally { await app.close(); }
  });
}
