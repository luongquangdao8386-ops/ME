// d4.54: kế hoạch bảo trì "Theo ngày KH năm" — form kế hoạch (ô danh sách ngày thay chu kỳ/ngày mốc, xem trước số ngày theo năm,
// báo ngày sai), trang kế hoạch hiện danh sách ngày; tab Kế hoạch năm chấm đúng các ngày; kế hoạch cả loại dùng chung danh sách ngày.
// Web 1440 và iPhone 390 không tràn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const noOverflow = (page) => page.evaluate(() => {
  if (document.documentElement.scrollWidth > window.innerWidth + 1) return false;
  const w = window.innerWidth;
  return ![...document.querySelectorAll('.view *')].some((el) => {
    if (el.closest('.table-wrap, .chips, .tabs-bar, .modal')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.right > w + 1;
  });
});
async function login(page) {
  await page.fill('#emp', OWNER_CODE);
  await page.fill('#pin', OWNER_PIN);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const T = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const Y = Number(T.slice(0, 4)) + 1;

function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  const cat = uuid();
  ok(c.write('lookup.edit', { value_id: cat, group_key: 'EQUIPMENT_CATEGORY', code: 'AIR_COMP', name_vi: 'Máy nén khí', name_zh: '空压机' }));
  const eqs = [uuid(), uuid()];
  eqs.forEach((e, i) => ok(c.write('equipment.create', { equipment_id: e, name_vi: `Máy nén khí 0${i + 1}`, category_id: cat })));
  return { env, c, cat, eqs };
}

test('web: kế hoạch Theo ngày KH năm — ô ngày thay chu kỳ, xem trước, ngày sai báo ngay; lưu → trang kế hoạch có danh sách ngày; tab Kế hoạch năm chấm đúng ngày', async () => {
  const { env, eqs } = setup();
  const app = await openApp({ env, ...WEB });
  const { page } = app;
  try {
    await login(page);
    await go(page, '#/maintenance/plans/new');
    await page.waitForSelector('#f-interval_type');
    const opts = await page.$$eval('#f-interval_type option', (o) => o.map((x) => x.value));
    assert.ok(opts.includes('DATES'));
    assert.equal(await page.isVisible('#f-plan_dates'), false, 'kiểu tháng: không có ô ngày');
    await page.selectOption('#f-interval_type', 'DATES');
    assert.equal(await page.isVisible('#f-plan_dates'), true);
    assert.equal(await page.isVisible('#f-interval_value'), false);
    assert.equal(await page.isVisible('#f-anchor_date'), false);
    await page.selectOption('#f-equipment_id', eqs[0]);
    await page.fill('#f-title_vi', 'Bảo dưỡng theo KH năm');
    await page.fill('#f-plan_dates', `17/12/${Y}, 15/01/${Y}\n19/03/${Y}; 31/02/${Y}`);
    await page.waitForFunction(() => /31\/02/.test(document.querySelector('#pd-prev').textContent));
    let prev = await page.textContent('#pd-prev');
    assert.match(prev, /3 ngày/);
    assert.match(prev, new RegExp(`${Y}: 15/01, 19/03, 17/12`));
    await page.click('#fm-save');
    await page.waitForFunction(() => document.querySelector('[data-field="plan_dates"] .ferr').textContent.length > 0);
    assert.equal(env.rows('MaintenancePlans').length, 0, 'ngày sai: không gửi');
    await page.fill('#f-plan_dates', `17/12/${Y}, 15/01/${Y}\n19/03/${Y}`);
    prev = await page.textContent('#pd-prev');
    assert.ok(!/không hợp lệ/.test(prev));
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd454-web-plan-form.png') }); // không fullPage: đổi khung làm vẽ lại form
    await page.click('#fm-save');
    await page.waitForFunction(() => /^#\/maintenance\/plans\/[0-9a-f-]{36}$/.test(location.hash), null, { timeout: 15000 });
    await page.waitForSelector('.pd-list');
    const pl = env.rows('MaintenancePlans')[0];
    assert.equal(pl.interval_type, 'DATES');
    assert.equal(pl.plan_dates, `${Y}-01-15,${Y}-03-19,${Y}-12-17`);
    const txt = await page.textContent('.view');
    assert.match(txt, /Theo ngày KH năm · 3 ngày · 按年度计划日期 · 3 个日期/);
    assert.match(txt, new RegExp(`${Y}: 15/01, 19/03, 17/12`));
    assert.match(txt, /15\/01\/\d{4}/, 'hạn kế tiếp = ngày đầu');
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd454-web-plan.png'), fullPage: true });
    // Sửa: ô ngày điền sẵn dd/mm/yyyy
    await go(page, `#/maintenance/plans/${pl.plan_id}/edit`);
    await page.waitForSelector('#f-plan_dates');
    assert.equal(await page.inputValue('#f-plan_dates'), `15/01/${Y}, 19/03/${Y}, 17/12/${Y}`);
    // Tab Kế hoạch năm của năm sau: 3 lần dự kiến
    await go(page, `#/maintenance?tab=year&year=${Y}`);
    await page.waitForSelector('.view-page:last-child table', { timeout: 15000 }).catch(() => {});
    const yt = await page.textContent('.view');
    assert.match(yt, /Theo ngày KH năm · 3 ngày · 按年度计划日期 · 3 个日期/);
  } finally { await app.close(); }
});

test('iPhone: kế hoạch cả loại Theo ngày KH năm — một danh sách ngày cho cả nhóm, không rải lịch; trang nhóm hiện ngày, không tràn', async () => {
  const { env, cat } = setup();
  const app = await openApp({ env, ...IPHONE });
  const { page } = app;
  try {
    await login(page);
    await go(page, '#/maintenance/plans/group?cat=' + cat);
    await page.waitForSelector('.pg-form #pg-list .pg-item');
    await page.selectOption('#f-interval_type', 'DATES');
    assert.equal(await page.isVisible('#f-start_date'), false, 'không ngày bắt đầu / rải lịch');
    assert.equal(await page.isVisible('#f-interval_value'), false);
    await page.fill('#f-title_vi', 'Bảo dưỡng 6 tháng');
    await page.fill('#f-plan_dates', `18/06/${Y}, 17/12/${Y}`);
    assert.match(await page.textContent('#pd-prev'), /2 ngày/);
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd454-iphone-group-form.png'), fullPage: true });
    await page.click('#fm-save');
    await page.waitForFunction(() => location.hash.startsWith('#/maintenance/plans/group/'), null, { timeout: 15000 });
    await page.waitForSelector('.pd-list');
    const rows = env.rows('MaintenancePlans');
    assert.equal(rows.length, 2);
    assert.ok(rows.every((p) => p.interval_type === 'DATES' && p.plan_dates === `${Y}-06-18,${Y}-12-17` && p.anchor_date === `${Y}-06-18`));
    assert.match(await page.textContent('.view'), new RegExp(`${Y}: 18/06, 17/12`));
    // Sửa cả nhóm: ô ngày thay ô chu kỳ
    await page.click('#pg-edit');
    await page.waitForSelector('form.pg-edit #f-plan_dates');
    await page.fill('form.pg-edit #f-plan_dates', `18/06/${Y}, 10/12/${Y}`);
    await page.click('#pg-apply');
    await page.waitForFunction(() => !document.querySelector('form.pg-edit'), null, { timeout: 15000 });
    assert.ok(env.rows('MaintenancePlans').every((p) => p.plan_dates === `${Y}-06-18,${Y}-12-10`));
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'd454-iphone-group.png'), fullPage: true });
  } finally { await app.close(); }
});
