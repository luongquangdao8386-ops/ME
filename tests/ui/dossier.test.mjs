// d4.52 M&E – In hồ sơ tháng: thẻ ở Báo cáo (C3/C4, không có ở KT), màn In hồ sơ tháng: chọn tháng/khu vực/loại, tiến độ, tải PDF
// (máy tính tải thẳng; iPhone bấm "Mở / Lưu"), danh sách Hồ sơ đã lưu + tải lại (1440×900 và 390×844, không tràn ngang)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, userClient, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };

async function login(page, code, pin) {
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}

/** Tháng này có một phiếu BT xong (làm theo luồng đơn giản) + một sự cố mới báo chưa xong */
function setup() {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const cat = uuid();
  ok(c.write('lookup.edit', { value_id: cat, group_key: 'EQUIPMENT_CATEGORY', code: 'AIR_COMP', name_vi: 'Máy nén khí' }));
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01', category_id: cat }));
  userClient(env, 'U-C3', 3, '694127');
  userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const wo = uuid();
  ok(c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Siết lại bu lông chân máy' }));
  const cur = () => env.rows('WorkOrders').find((x) => x.work_order_id === wo).record_version;
  const iso = (m) => env.g.isoVN_(new env.clock.Date(env.clock.Date.now() + m * 60000));
  ok(c.write('maintenance.execute', { work_order_id: wo, start_at: iso(-60) }, { expected_version: cur() }));
  ok(c.write('maintenance.execute', { work_order_id: wo, end_at: iso(-5), overall_result: 'PASS' }, { expected_version: cur() }));
  ok(c.write('maintenance.submit', { work_order_id: wo }, { expected_version: cur() }));
  assert.equal(env.rows('WorkOrders').find((x) => x.work_order_id === wo).status, 'COMPLETED');
  ok(c.write('repair.report', { repair_id: uuid(), equipment_id: eq, symptom_vi: 'Rò khí đầu nén', severity: 'LOW' }));
  const t = env.g.todayVN_();
  const ym = t.slice(0, 7);
  const back = (n) => { let y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7)) - n; while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
  return { env, c, wo, ym, mm: `${ym.slice(5, 7)}/${ym.slice(0, 4)}`, def: Number(t.slice(8, 10)) <= 10 ? back(1) : ym, empty: back(3) };
}

test('máy tính C3: Báo cáo có thẻ In hồ sơ tháng → in tháng này (tải PDF, lưu Drive) → danh sách Hồ sơ đã lưu, tải lại', async () => {
  const { env, ym, mm, def, empty } = setup();
  const app = await openApp({ env, ...WEB });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-'));
  try {
    const { page } = app;
    await login(page, 'U-C3', '694127');
    await go(page, '#/reports');
    await page.waitForSelector('#rp-dossier', { timeout: 15000 });
    assert.ok((await page.textContent('#rp-dossier')).includes('In hồ sơ tháng'));
    await page.click('#rp-dossier');
    await page.waitForSelector('#ds-print', { timeout: 15000 });
    // Mặc định: tới ngày 10 là tháng trước, sau đó tháng này
    assert.equal(await page.inputValue('#f-ds-ym'), def);
    await page.selectOption('#f-ds-ym', ym);
    assert.ok((await page.textContent('#ds-print')).includes(mm));
    assert.equal(await page.locator('#f-ds-cat option').count(), 2, 'Tất cả + 1 loại');
    assert.ok(await page.isChecked('#ds-drive'));
    await page.waitForSelector('#ds-list .muted', { timeout: 15000 });
    assert.ok((await page.textContent('#ds-list')).includes('Chưa có hồ sơ'));
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd452-dossier-web.png'), fullPage: true });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#ds-print')]);
    assert.equal(dl.suggestedFilename(), `HoSo_ME_${ym}.pdf`);
    const file = path.join(dir, 'hs.pdf');
    await dl.saveAs(file);
    assert.ok(fs.readFileSync(file, 'utf8').startsWith('%PDF'));
    await page.waitForSelector('#ds-slot .banner.ok', { timeout: 15000 });
    assert.ok((await page.textContent('#ds-slot')).includes('Drive'));
    await page.waitForSelector('[data-ds-get]', { timeout: 15000 });
    const item = await page.textContent('#ds-list');
    assert.ok(item.includes(mm) && item.includes(`BC-${ym.slice(2, 4)}${ym.slice(5, 7)}-`), item);
    assert.ok(item.includes('1 phiếu bảo trì'), item);
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd452-dossier-web-done.png'), fullPage: true });
    const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-ds-get]')]);
    assert.equal(dl2.suggestedFilename(), `HoSo_ME_${ym}.pdf`);
    assert.ok(env.rows('AuditLogs').some((a) => a.action === 'dossier.print'));
    // Tháng trống → báo lỗi rõ ràng, không treo
    await page.selectOption('#f-ds-ym', empty);
    await page.click('#ds-print');
    await page.waitForSelector('#ds-slot .banner.warn', { timeout: 15000 });
    assert.ok((await page.textContent('#ds-slot')).includes('không có phiếu'));
  } finally { await app.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('iPhone: C3 in hồ sơ tháng không lưu Drive → bấm Mở / Lưu; KT không thấy thẻ', async () => {
  const { env, ym } = setup();
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page, 'U-C3', '694127');
    await go(page, '#/reports');
    await page.waitForSelector('#rp-dossier', { timeout: 15000 });
    assert.ok(await noOverflow(page));
    await page.click('#rp-dossier');
    await page.waitForSelector('#ds-print', { timeout: 15000 });
    await page.selectOption('#f-ds-ym', ym);
    await page.uncheck('#ds-drive');
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd452-dossier-iphone.png'), fullPage: true });
    await page.click('#ds-print');
    await page.waitForSelector('#ds-open:not([hidden])', { timeout: 30000 });
    assert.ok(!(await page.textContent('#ds-slot')).includes('Drive'), 'không lưu Drive');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#ds-open')]);
    assert.equal(dl.suggestedFilename(), `HoSo_ME_${ym}.pdf`);
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd452-dossier-iphone-done.png'), fullPage: true });
    assert.ok((await page.textContent('#ds-list')).includes('Chưa có') || (await page.locator('[data-ds-get]').count()) === 0);
  } finally { await app.close(); }

  const app2 = await openApp({ env, ...IPHONE });
  try {
    const { page } = app2;
    await login(page, 'U-KT', '583016');
    await go(page, '#/reports');
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('#rp-dossier').count(), 0);
  } finally { await app2.close(); }
});
