// d4.49: Thêm nhiều thiết bị một lần — bấm Thêm mở bảng (web) / thẻ (iPhone), điền nhiều máy, Lưu tất cả = MỘT lượt equipment.createMany.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
async function login(page) {
  await page.fill('#emp', OWNER_CODE);
  await page.fill('#pin', OWNER_PIN);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}
function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  ok(c.write('location.edit', { location_id: uuid(), location_code: 'KV-A', name_vi: 'Xưởng A', type: 'WORKSHOP' }));
  ok(c.write('location.edit', { location_id: uuid(), location_code: 'KV-B', name_vi: 'Xưởng B', type: 'WORKSHOP' }));
  ok(c.write('lookup.edit', { value_id: uuid(), group_key: 'EQUIPMENT_CATEGORY', code: 'BOM', name_vi: 'Bơm', name_zh: '泵' }));
  return { env, c };
}
const cell = (page, r, k) => page.locator(`[data-r="${r}"][data-k="${k}"]`);
async function paste(page, r, k, text) {
  await page.evaluate(({ r, k, text }) => {
    const el = document.querySelector(`[data-r="${r}"][data-k="${k}"]`);
    el.focus();
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, { r, k, text });
}

test('web: Thêm → bảng; dán 3 dòng từ Excel, nhân đôi dòng, lỗi đúng dòng, Lưu tất cả một lượt; nháp giữ khi rời màn', async () => {
  const { env } = setup();
  const app = await openApp({ env, ...WEB });
  const { page, calls } = app;
  try {
    await login(page);
    await page.evaluate(() => { location.hash = '#/equipment'; });
    await page.click('#eq-add');
    await page.waitForSelector('.bk-table');
    assert.equal(await page.locator('.bk-table tbody tr').count(), 5);
    // Dán từ Excel bắt đầu ở cột Tên tiếng Việt: Việt | Trung | Loại | Khu vực | Hãng | Model
    await paste(page, 0, 'name_vi', 'Bơm nước 01\t\tbơm\tKV-A\tGrundfos\tCR-10\r\nBơm nước 02\t\tBOM\tXưởng B\tGrundfos\tCR-10\r\n\t空压机\t\tkv-a\tAtlas\tGA-37\r\n');
    await page.waitForFunction(() => document.querySelector('[data-r="2"][data-k="name_zh"]').value === '空压机');
    const cat0 = await cell(page, 0, 'category_id').inputValue();
    assert.ok(cat0, 'loại máy khớp theo tên không dấu');
    assert.equal(await cell(page, 1, 'category_id').inputValue(), cat0, 'khớp theo mã loại');
    assert.ok((await cell(page, 1, 'location_id').locator('option:checked').textContent()).startsWith('KV-B'), 'khớp theo tên khu vực');
    assert.ok((await cell(page, 2, 'location_id').locator('option:checked').textContent()).startsWith('KV-A'));
    assert.equal(await cell(page, 2, 'model').inputValue(), 'GA-37');
    // Dán khu vực không có → ô tô đỏ, có chữ báo
    await paste(page, 3, 'name_vi', 'Quạt hút\t\t\tKV-Z\n');
    await page.waitForSelector('tr[data-row="3"].bad');
    assert.ok((await page.textContent('.bk-errs')).includes('KV-Z'));
    await cell(page, 3, 'location_id').selectOption({ index: 1 });
    // Nhân đôi dòng 1: giữ loại/khu vực/hãng/model, bỏ tên
    await page.click('[data-dup="0"]');
    await page.waitForFunction(() => document.querySelectorAll('.bk-table tbody tr').length === 6);
    assert.equal(await cell(page, 1, 'name_vi').inputValue(), '');
    assert.equal(await cell(page, 1, 'model').inputValue(), 'CR-10');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.r), '1');
    // Dòng nhân đôi chưa có tên → lỗi đúng dòng 2, không gửi gì
    await cell(page, 1, 'install_date').fill('31/02/2026');
    const n0 = calls.length;
    await page.click('#bk-save');
    await page.waitForSelector('tr[data-row="1"].bad');
    assert.equal(calls.length, n0, 'lỗi trên máy thì không gọi máy chủ');
    assert.ok((await page.textContent('.bk-errs')).includes('Ngày không hợp lệ'));
    await cell(page, 1, 'name_vi').fill('Bơm dự phòng');
    await cell(page, 1, 'install_date').fill('01/03/2026');
    await cell(page, 4, 'equipment_code').fill('mnk-01');
    assert.equal(await cell(page, 4, 'equipment_code').inputValue(), 'MNK-01');
    // Rời màn rồi quay lại: còn nguyên (nháp trên máy)
    await page.waitForTimeout(400);
    await page.evaluate(() => { location.hash = '#/equipment'; });
    await page.waitForSelector('#eq-add');
    await page.click('#eq-add');
    await page.waitForSelector('.bk-table .banner, .bk-head .banner');
    assert.equal(await cell(page, 1, 'name_vi').inputValue(), 'Bơm dự phòng');
    assert.ok((await page.textContent('#bk-n')).includes('5'), await page.textContent('#bk-n'));
    await page.screenshot({ path: path.join(SHOTS, 'eqbulk-web.png') });
    const n1 = calls.length;
    await page.click('#bk-save');
    await page.waitForFunction(() => location.hash === '#/equipment', null, { timeout: 15000 });
    const sent = calls.slice(n1).filter((a) => a.startsWith('equipment.'));
    assert.deepEqual(sent, ['equipment.createMany'], 'một lượt ghi: ' + calls.slice(n1).join(','));
    const rows = env.rows('Equipment');
    assert.equal(rows.length, 5);
    assert.ok(rows.some((x) => x.equipment_code === 'MNK-01' && x.name_vi === 'Quạt hút'));
    assert.ok(rows.some((x) => x.name_vi === 'Bơm dự phòng' && x.install_date === '2026-03-01' && x.model === 'CR-10'));
    assert.ok(rows.some((x) => x.name_zh === '空压机' && x.manufacturer === 'Atlas'));
    await page.waitForFunction(() => document.querySelectorAll('.eq-table tbody tr').length === 5);
    // Lưu xong thì nháp bị xóa: vào lại là bảng trống
    await page.click('#eq-add');
    await page.waitForSelector('.bk-table');
    assert.equal(await cell(page, 0, 'name_vi').inputValue(), '');
    assert.equal(await page.locator('.bk-head .banner').count(), 0);
  } finally { await app.close(); }
});

test('iPhone: Thêm → thẻ từng máy, Thêm dòng, Lưu tất cả; không tràn ngang; lỗi máy chủ (mã trùng) tô đúng thẻ', async () => {
  const { env, c } = setup();
  ok(c.write('equipment.create', { equipment_id: uuid(), equipment_code: 'TB-CU', name_vi: 'Máy cũ' }));
  const app = await openApp({ env, ...IPHONE });
  const { page } = app;
  try {
    await login(page);
    await page.evaluate(() => { location.hash = '#/equipment'; });
    await page.waitForSelector('.eq-card');
    await page.click('.hdr [aria-label*="Thêm"], .hdr-actions button');
    await page.waitForSelector('.bk-rc');
    assert.equal(await page.locator('.bk-rc').count(), 1);
    await cell(page, 0, 'name_vi').fill('Máy nén khí 1');
    await cell(page, 0, 'equipment_code').fill('TB-CU');
    await page.click('#bk-add');
    await page.waitForFunction(() => document.querySelectorAll('.bk-rc').length === 2);
    await cell(page, 1, 'name_zh').fill('冷却塔');
    await cell(page, 1, 'install_date').fill('2025-06-15');
    const over = await page.evaluate(() => {
      const w = window.innerWidth;
      return [...document.querySelectorAll('.view *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > w + 1; }).map((el) => el.className).slice(0, 5);
    });
    assert.deepEqual(over, []);
    await page.screenshot({ path: path.join(SHOTS, 'eqbulk-iphone.png'), fullPage: true });
    await page.click('#bk-save');
    await page.waitForSelector('.bk-rc[data-row="0"].bad');
    assert.equal(await page.locator('.bk-rc[data-row="1"].bad').count(), 0);
    assert.equal(env.rows('Equipment').length, 1, 'lỗi một dòng → không ghi dòng nào');
    await cell(page, 0, 'equipment_code').fill('');
    await page.click('#bk-save');
    await page.waitForFunction(() => location.hash === '#/equipment', null, { timeout: 15000 });
    const rows = env.rows('Equipment');
    assert.equal(rows.length, 3);
    assert.ok(rows.some((x) => x.name_zh === '冷却塔' && x.install_date === '2025-06-15'));
  } finally { await app.close(); }
});
