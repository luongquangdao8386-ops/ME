// d4.55: danh sách Thiết bị xếp theo tên máy (Máy sấy lạnh #1 #2 #3 #4 liền nhau dù nhập ở hai đợt, #2 trước #10);
// ô "Xếp theo mã thiết bị" nhớ trên máy; ô chọn máy ở form kế hoạch bảo trì cũng theo tên.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
async function login(page) {
  await page.fill('#emp', OWNER_CODE);
  await page.fill('#pin', OWNER_PIN);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}
// Đợt 1 nhập #1 #2 và máy nén; đợt sau mới nhập #3 #4 → mã lớn hơn
const FIRST = [['TB-0007', 'Máy sấy lạnh #1'], ['TB-0008', 'Máy sấy lạnh #2'], ['TB-0009', 'Máy nén khí #2'], ['TB-0010', 'Máy nén khí #10']];
const LATER = [['TB-0031', 'Máy sấy lạnh #3'], ['TB-0032', 'Máy sấy lạnh #4'], ['TB-0033', 'Bình tích khí #1']];
const BY_NAME = ['Bình tích khí #1', 'Máy nén khí #2', 'Máy nén khí #10', 'Máy sấy lạnh #1', 'Máy sấy lạnh #2', 'Máy sấy lạnh #3', 'Máy sấy lạnh #4'];
function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  for (const [code, name] of [...FIRST, ...LATER]) ok(c.write('equipment.create', { equipment_id: uuid(), equipment_code: code, name_vi: name }));
  return env;
}
const codesOf = (page, sel) => page.$$eval(sel, (els) => els.map((e) => e.textContent.trim()));

for (const [label, opts, sel] of [
  ['web', { viewport: { width: 1440, height: 900 }, mobile: false }, '.eq-table tbody tr td.code'],
  ['iPhone', { viewport: { width: 390, height: 844 }, mobile: true }, '.eq-card .code']
]) {
  test(`${label}: Thiết bị xếp theo tên máy; chọn Xếp theo mã thì theo mã, mở lại vẫn giữ`, async () => {
    const env = setup();
    const app = await openApp({ env, ...opts });
    const { page } = app;
    try {
      await login(page);
      await page.evaluate(() => { location.hash = '#/equipment'; });
      await page.waitForSelector(sel);
      const nameOf = Object.fromEntries([...FIRST, ...LATER]);
      const codes = await codesOf(page, sel);
      assert.deepEqual(codes.map((c) => nameOf[c]), BY_NAME, codes.join(','));
      assert.equal(await page.inputValue('#eq-sort'), 'NAME');
      await page.screenshot({ path: path.join(SHOTS, `eqsort-${label}.png`) });
      await page.selectOption('#eq-sort', 'CODE');
      await page.waitForFunction((s) => document.querySelector(s).textContent.trim() === 'TB-0007', sel);
      assert.deepEqual(await codesOf(page, sel), ['TB-0007', 'TB-0008', 'TB-0009', 'TB-0010', 'TB-0031', 'TB-0032', 'TB-0033']);
      // Về trang chủ rồi vào lại: vẫn xếp theo mã (nhớ trên máy)
      await page.evaluate(() => { location.hash = '#/'; });
      await page.waitForSelector('.grid9');
      await page.evaluate(() => { location.hash = '#/equipment'; });
      await page.waitForSelector(sel);
      assert.equal(await page.inputValue('#eq-sort'), 'CODE');
      assert.equal((await codesOf(page, sel))[0], 'TB-0007');
      // Chọn lại theo tên
      await page.selectOption('#eq-sort', 'NAME');
      await page.waitForFunction((s) => document.querySelector(s).textContent.trim() === 'TB-0033', sel);
      // Ô Xếp theo không làm tràn ngang
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const box = await page.locator('#eq-sort').boundingBox();
      assert.ok(box.x + box.width <= opts.viewport.width + 1, JSON.stringify(box));
    } finally { await app.close(); }
  });
}

test('web: ô chọn máy ở form Thêm kế hoạch bảo trì theo tên máy', async () => {
  const env = setup();
  const app = await openApp({ env, viewport: { width: 1440, height: 900 }, mobile: false });
  const { page } = app;
  try {
    await login(page);
    await page.evaluate(() => { location.hash = '#/maintenance/plans/new'; });
    await page.waitForSelector('select#f-equipment_id', { timeout: 15000 });
    const texts = await page.$$eval('select#f-equipment_id option', (els) => els.map((o) => o.textContent).filter((t) => /#\d/.test(t)));
    const order = texts.map((t) => BY_NAME.find((n) => t.includes(n)));
    assert.deepEqual(order, BY_NAME, texts.join(' | '));
  } finally { await app.close(); }
});
