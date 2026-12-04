// Bấm Lưu khi để trống ở các biểu mẫu + mở mọi màn khi mất mạng. Cách chạy: tools/review/README.md
// Rà soát giao diện: dựng dữ liệu mẫu đủ module, mở mọi màn theo từng cấp, iPhone + web; ghi lỗi console, lỗi máy chủ, chữ lạ, tràn ngang.
import fs from 'node:fs';
import path from 'node:path';
import { openApp } from '../../tests/ui/harness.mjs';
import { OWNER_CODE, OWNER_PIN } from '../../tests/helpers.mjs';
import { seed, routes } from './crawl.mjs';

const OUT = process.argv[2];
const SHOTS = process.argv[3];
fs.mkdirSync(SHOTS, { recursive: true });
// Dữ liệu mẫu (seed) và danh sách màn (routes) dùng chung với crawl.mjs (d4.47: trước là bản sao y hệt)

const FORMS = (ids) => ['/equipment/new', '/materials/new', '/inspections/new', '/contracts/new', '/maintenance/plans/new', '/maintenance/checklists/new',
  '/maintenance/wo/new', '/repairs/new', '/circuits/p/new', '/circuits/c/new',
  `/equipment/${ids.equipment}/edit`, `/materials/${ids.material}/edit`, `/contracts/${ids.contract}/edit`, `/maintenance/plans/${ids.plan}/edit`,
  `/repairs/${ids.repair}/edit`, `/circuits/p/${ids.panel}/edit`, `/inspections/${ids.inspection}/submit`];
const TABLES = ['Equipment', 'Materials', 'Contracts', 'MaintenancePlans', 'ChecklistTemplates', 'WorkOrders', 'Repairs', 'Panels', 'Circuits', 'Inspections'];
const findings = [];
const add = (o) => findings.push(o);
async function login(page, who, pin) {
  await page.waitForSelector('#emp', { timeout: 15000 });
  await page.fill('#emp', who); await page.fill('#pin', pin); await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 20000 });
}
const settle = (page) => page.waitForFunction(() => { const v = document.querySelector('.view-page:last-child'); return v && !v.querySelector('.spinner') && v.textContent.trim().length > 0; }, null, { timeout: 15000 }).catch(() => 'TIMEOUT');

async function forms(env, ids, device) {
  const dev = device === 'web' ? { viewport: { width: 1440, height: 900 }, mobile: false } : { viewport: { width: 390, height: 844 }, mobile: true };
  const app = await openApp({ env, ...dev });
  const { page } = app;
  try {
    await login(page, OWNER_CODE, OWNER_PIN);
    let lastErr = 0;
    for (const r of FORMS(ids)) {
      const tag = `forms/${device} #${r}`;
      await page.evaluate((h) => { location.hash = '#/__x' + Math.random(); location.hash = h; }, '#' + r);
      if (await settle(page) === 'TIMEOUT') { add({ tag, kind: 'TIMEOUT' }); continue; }
      await page.waitForTimeout(300);
      const counts = Object.fromEntries(TABLES.map((t) => { try { return [t, env.rows(t).length]; } catch (e) { return [t, -1]; } }));
      // Biểu mẫu mới: xóa các ô chữ đã điền sẵn để thử để trống; biểu mẫu sửa: giữ nguyên rồi bấm Lưu (không đổi gì)
      if (/\/new$|\/read\/|\/event$|\/submit$/.test(r)) await page.evaluate(() => document.querySelectorAll('.view-page:last-child input[type=text], .view-page:last-child textarea, .view-page:last-child input:not([type])').forEach((i) => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }));
      const sel = ['#fm-save', '#ut-send', '.view-page:last-child form button[type="submit"]', '.view-page:last-child .form-actions .btn.primary'];
      let clicked = null;
      for (const s of sel) { const el = await page.$(s); if (el && await el.isVisible() && await el.isEnabled()) { await el.click(); clicked = s; break; } }
      if (!clicked) { add({ tag, kind: 'NO_SUBMIT' }); continue; }
      await page.waitForTimeout(1500);
      for (let k = 0; k < 4 && await page.$('.modal .pin-input'); k++) { await page.fill('.modal .pin-input', OWNER_PIN); await page.locator('.modal:has(.pin-input) .btn.primary').click(); await page.waitForTimeout(800); }
      const modal = await page.$('.modal');
      const modalText = modal ? (await modal.innerText()).slice(0, 200).replace(/\s+/g, ' ') : '';
      if (modal) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
      const hash = await page.evaluate(() => location.hash);
      const info = await page.evaluate(() => ({
        ferr: [...document.querySelectorAll('.view-page:last-child .ferr')].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 4),
        gen: (document.querySelector('.view-page:last-child .form-err') || {}).textContent || '',
        toast: (document.querySelector('#toast') || {}).textContent || ''
      }));
      const after = Object.fromEntries(TABLES.map((t) => { try { return [t, env.rows(t).length]; } catch (e) { return [t, -1]; } }));
      const created = TABLES.filter((t) => after[t] > counts[t]);
      add({ tag, kind: 'FORM', msg: JSON.stringify({ clicked, stay: hash === '#' + r, created, ferr: info.ferr, gen: info.gen.trim().slice(0, 120), toast: info.toast.trim().slice(0, 120), modal: modalText }) });
      const errs = app.consoleErrors.slice(lastErr); lastErr = app.consoleErrors.length;
      errs.forEach((e) => add({ tag, kind: 'CONSOLE', msg: e.slice(0, 300) }));
    }
  } catch (e) { add({ tag: 'forms/' + device, kind: 'CRASH', msg: String(e).slice(0, 400) }); } finally { await app.close(); }
}

async function offline(env, ids, device) {
  const dev = device === 'web' ? { viewport: { width: 1440, height: 900 }, mobile: false } : { viewport: { width: 390, height: 844 }, mobile: true };
  const app = await openApp({ env, ...dev, sw: true });
  const { page, context } = app;
  try {
    await login(page, OWNER_CODE, OWNER_PIN);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    for (let i = 0; i < 30 && !(await page.evaluate(() => !!navigator.serviceWorker.controller)); i++) await page.waitForTimeout(300);
    if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) { await page.reload(); await page.waitForSelector('.grid9', { timeout: 20000 }); }
    // lượt có mạng để nạp mô-đun, rồi mất mạng
    for (const r of routes(ids)) { await page.evaluate((h) => { location.hash = h; }, '#' + r); await settle(page); }
    await context.setOffline(true);
    await page.waitForTimeout(500);
    let lastErr = app.consoleErrors.length;
    for (const r of routes(ids)) {
      const tag = `offline/${device} #${r}`;
      await page.evaluate((h) => { location.hash = '#/__x' + Math.random(); location.hash = h; }, '#' + r);
      if (await settle(page) === 'TIMEOUT') add({ tag, kind: 'TIMEOUT', msg: 'spinner/empty 15s' });
      await page.waitForTimeout(300);
      for (let k = 0; k < 3 && await page.$('.modal'); k++) { add({ tag, kind: 'MODAL', msg: (await (await page.$('.modal')).innerText()).slice(0, 160).replace(/\s+/g, ' ') }); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
      const text = await page.evaluate(() => { const v = document.querySelector('.view-page:last-child'); return v ? v.innerText : ''; });
      const bad = text.match(/\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date|INTERNAL_ERROR|Lỗi máy chủ/g);
      if (bad) add({ tag, kind: 'TEXT', msg: [...new Set(bad)].join(',') });
      if (/NETWORK_ERROR|Failed to fetch|TypeError/.test(text)) add({ tag, kind: 'RAWERR', msg: text.replace(/\s+/g, ' ').slice(0, 200) });
      const errs = app.consoleErrors.slice(lastErr); lastErr = app.consoleErrors.length;
      errs.forEach((e) => add({ tag, kind: 'CONSOLE', msg: e.slice(0, 300) }));
    }
  } catch (e) { add({ tag: 'offline/' + device, kind: 'CRASH', msg: String(e).slice(0, 400) }); } finally { await app.close(); }
}

const { env, ids } = seed();
for (const d of ['iphone', 'web']) { await forms(env, ids, d); console.log('forms', d, findings.length); }
for (const d of ['iphone', 'web']) { await offline(env, ids, d); console.log('offline', d, findings.length); }
fs.writeFileSync(OUT, JSON.stringify(findings, null, 1));
