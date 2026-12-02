// Rà soát lượt 6 — bảo mật phiên trên giao diện (iPhone 390, máy chủ giả lập). Kịch bản:
//  A token sửa tay trên máy → mở app về Đăng nhập, không vào được dữ liệu; B phiên hết hạn (đồng hồ máy chủ +31 ngày) khi đang mở app;
//  C Quản trị thu hồi phiên → về Đăng nhập, dữ liệu trên máy bị xóa; D mở khóa ngoại tuyến sai 5 lần → khóa 15 phút, PIN đúng cũng không mở;
//  khóa lần 3 → xóa PIN ngoại tuyến + dữ liệu; E hỏi lại PIN (reauth) quá 5 phút → hỏi lại; F đăng nhập sai PIN 5 lần → khóa, PIN đúng bị từ chối;
//  G máy dùng chung: người trước hết phiên, người sau đăng nhập mà tải dữ liệu lỗi → không thấy dữ liệu / quyền của người trước.
// Cách chạy: node tools/review/session-ui.mjs   → "lỗi 0" là đạt.
import { openApp } from '../../tests/ui/harness.mjs';
import { freshServer, ownerClient, userClient, addUser, uuid, OWNER_CODE, OWNER_PIN } from '../../tests/helpers.mjs';

let bad = 0;
const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ĐẠT ' : '  LỖI ') + msg); };
const env = freshServer();
const c = ownerClient(env);
const eq = uuid();
c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí BÍ MẬT' });
const c3 = userClient(env, 'U-C3', 3, '694127');
void c3;
addUser(env, 'U-C1', 1, '583019');
let failBoot = false;
const app = await openApp({ env, fault: (req) => (failBoot && req.action === 'sync.bootstrap' ? 'AS_GET' : null) });
const { page, context } = app;
await context.addInitScript(() => { if (sessionStorage.getItem('test.offline') === '1') Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }); });
const reload = async (offline = false) => { await page.evaluate((v) => { if (v) sessionStorage.setItem('test.offline', '1'); else sessionStorage.removeItem('test.offline'); }, offline); await page.reload(); };
const login = async (code, pin, { shared = false, expect = '.grid9' } = {}) => {
  await page.waitForSelector('#emp', { timeout: 20000 });
  await page.fill('#emp', code); await page.fill('#pin', pin);
  if (shared !== await page.isChecked('#shared')) await page.click('#shared');
  await page.click('#login-btn');
  if (expect) await page.waitForSelector(expect, { timeout: 30000 });
};
const idbGet = (db, store, key) => page.evaluate(async ([db, store, key]) => {
  const { idb } = await import(new URL('js/core.js', location.href).href);
  return idb.get(db, store, key).catch(() => null);
}, [db, store, key]);
const idbPut = (db, store, key, v) => page.evaluate(async ([db, store, key, v]) => {
  const { idb } = await import(new URL('js/core.js', location.href).href);
  return idb.put(db, store, key, v);
}, [db, store, key, v]);
const localEq = async () => ((await idbGet('me_data', 'records', 'EQUIPMENT')) || []).length;
const text = () => page.evaluate(() => document.body.innerText);
const bodyHas = async (s) => (await text()).includes(s);

try {
  console.log('A. token sửa tay');
  await login(OWNER_CODE, OWNER_PIN);
  check(await localEq() === 1, 'có 1 thiết bị trên máy');
  const s = await idbGet('me_auth', 'kv', 'session');
  const parts = s.token.split('.');
  await idbPut('me_auth', 'kv', 'session', { ...s, token: [parts[0], parts[1], String(Number(parts[2]) + 86400 * 365), parts[3]].join('.') });
  await reload();
  await page.waitForSelector('#emp', { timeout: 20000 });
  check(true, 'kéo dài hạn token → về Đăng nhập');
  check(!(await bodyHas('BÍ MẬT')), 'không hiện dữ liệu');
  await login(OWNER_CODE, OWNER_PIN);

  console.log('B. phiên hết hạn khi đang mở app');
  env.clock.advance(31 * 86400000);
  await page.evaluate(() => { location.hash = '#/account'; });
  await page.waitForTimeout(500);
  await page.evaluate(async () => { const m = await import(new URL('js/app.js', location.href).href); await m.syncNow({ quiet: true }); });
  await page.waitForSelector('#emp', { timeout: 20000 });
  check(true, 'SESSION_EXPIRED → Đăng nhập');
  env.clock.advance(-31 * 86400000);
  await login(OWNER_CODE, OWNER_PIN);

  console.log('C. Quản trị thu hồi phiên');
  await page.evaluate(() => { location.hash = '#/'; });
  const owner = env.rows('Users').find((u) => u.employee_code === OWNER_CODE);
  // thu hồi bằng "Đăng xuất mọi máy" từ một máy khác của chính owner
  const other = (await import('../../tests/helpers.mjs')).makeClient(env);
  other.login(OWNER_CODE, OWNER_PIN);
  const rt = other.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  check(other.call('auth.logoutAll', {}, { operation_id: uuid(), reauth_token: rt }).ok, 'logoutAll từ máy khác');
  void owner;
  await page.evaluate(async () => { const m = await import(new URL('js/app.js', location.href).href); await m.syncNow({ quiet: true }); });
  await page.waitForSelector('#emp', { timeout: 20000 });
  check(await localEq() === 0, 'dữ liệu trên máy đã xóa');
  check(!(await idbGet('me_auth', 'kv', 'verifier')), 'PIN ngoại tuyến đã xóa');

  console.log('D. mở khóa ngoại tuyến sai 5 lần');
  await login(OWNER_CODE, OWNER_PIN);
  await reload(true);
  await page.waitForSelector('#upin', { timeout: 20000 });
  for (let i = 0; i < 5; i++) { await page.fill('#upin', '111111'); await page.waitForTimeout(700); }
  check(/15/.test(await page.textContent('#u-err')), 'khóa 15 phút: ' + (await page.textContent('#u-err')));
  await page.fill('#upin', OWNER_PIN); await page.waitForTimeout(800);
  check(!(await page.$('.grid9')), 'PIN đúng khi đang khóa vẫn không mở');
  // khóa lần 2, lần 3 (đặt lại hạn khóa cho nhanh)
  for (let k = 0; k < 2; k++) {
    const v = await idbGet('me_auth', 'kv', 'verifier');
    if (!v) break;
    await idbPut('me_auth', 'kv', 'verifier', { ...v, locked_until: 0 });
    await reload(true);
    await page.waitForSelector('#upin', { timeout: 20000 });
    for (let i = 0; i < 5; i++) { if (!(await page.$('#upin'))) break; await page.fill('#upin', '111111'); await page.waitForTimeout(700); }
  }
  check(!(await idbGet('me_auth', 'kv', 'verifier')), 'khóa lần 3 → xóa PIN ngoại tuyến');
  check(!(await idbGet('me_auth', 'kv', 'session')), 'khóa lần 3 → xóa phiên');
  check(await localEq() === 0, 'khóa lần 3 → xóa dữ liệu trên máy');
  await reload(false);

  console.log('E. hỏi lại PIN quá 5 phút');
  await login(OWNER_CODE, OWNER_PIN);
  const ask = async () => page.evaluate(async () => {
    const f = await import(new URL('js/form.js', location.href).href);
    const p = f.writeWithPin('settings.edit', { changes: { overdue_repeat_days: 7 }, reason: 'thử' });
    return 'started';
  });
  await ask();
  await page.waitForSelector('.modal input', { timeout: 10000 });
  await page.fill('.modal input', OWNER_PIN); await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  check(!(await page.$('.modal input')), 'lần 1: nhập PIN xong');
  await ask(); await page.waitForTimeout(1500);
  check(!(await page.$('.modal input')), 'trong 5 phút: không hỏi lại');
  env.clock.advance(6 * 60000);
  await ask();
  await page.waitForSelector('.modal input', { timeout: 10000 }).then(() => check(true, 'quá 5 phút: hỏi lại PIN'), () => check(false, 'quá 5 phút: hỏi lại PIN'));
  await page.fill('.modal input', OWNER_PIN); await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);

  console.log('F. đăng nhập sai PIN 5 lần');
  await page.evaluate(async () => { const a = await import(new URL('js/auth.js', location.href).href); await a.logout(); });
  await reload();
  for (let i = 0; i < 5; i++) { await login('U-C1', '000111', { expect: null }); await page.waitForTimeout(900); }
  const msg = await text();
  check(/khóa|锁/i.test(msg), 'sau 5 lần sai: báo khóa');
  await login('U-C1', '583019', { expect: null }); await page.waitForTimeout(1200);
  check(!(await page.$('.grid9')), 'PIN đúng trong lúc khóa bị từ chối');
  env.clock.advance(16 * 60000);
  await login('U-C1', '583019');
  check(true, 'hết 15 phút: đăng nhập được');
  await page.evaluate(async () => { const a = await import(new URL('js/auth.js', location.href).href); await a.logout(); });
  await reload();

  console.log('G. máy dùng chung, đổi người khi tải dữ liệu lỗi');
  await login(OWNER_CODE, OWNER_PIN, { shared: true });
  check(await localEq() === 1, 'owner (máy dùng chung) có dữ liệu');
  env.clock.advance(31 * 86400000);
  await page.evaluate(async () => { const m = await import(new URL('js/app.js', location.href).href); await m.syncNow({ quiet: true }); });
  await page.waitForSelector('#emp', { timeout: 20000 });
  env.clock.advance(-31 * 86400000);
  failBoot = true;
  // cấp 1 không xem chi phí, không có quyền quản trị; tải dữ liệu lỗi (trang đầu đi kèm đăng nhập vẫn có, trang sau lỗi)
  // trang tải 1 dòng → trang đầu đi kèm đăng nhập chưa đủ, trang 2 lỗi
  env.g.dbReset_(); env.g.writeSetting_('sync_page_size', 1, 'test'); env.cache.remove('cfg:settings'); env.g.dbReset_();
  c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy 2' });
  await login('U-C1', '583019', { shared: true, expect: null });
  await page.waitForTimeout(4000);
  failBoot = false;
  const boot = await idbGet('me_data', 'meta', 'bootstrap');
  check(!boot || !boot.user || boot.user.employee_code !== OWNER_CODE, 'không còn quyền/người của owner trên máy (meta bootstrap: ' + (boot && boot.user && boot.user.employee_code) + ')');
  check(!(await bodyHas('BÍ MẬT')), 'không hiện thiết bị owner đã tải');
  check((await localEq()) === 0, 'dữ liệu owner trên máy đã xóa: ' + (await localEq()));
} catch (e) {
  bad++;
  console.log('  LỖI ngoại lệ', e && e.stack);
} finally {
  console.log('console:', app.consoleErrors.slice(0, 5));
  await app.close();
  console.log(`lỗi ${bad}`);
}
