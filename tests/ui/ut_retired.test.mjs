// Tách điện nước – Phiên 1 (d4.45): Điện nước gỡ khỏi app M&E (chuyển sang app Checksheet). Sheet giả lập vẫn còn đồng hồ, chỉ số,
// báo cáo Điện nước đã lưu (dữ liệu thử, Phiên 4 mới xóa; Phiên 2 – d4.46 máy chủ bỏ mẫu Điện nước; Phiên 3 – d4.47 bỏ action điện nước
// nên ghi thẳng vào sheet) — app không được hiện chúng: không báo thất thoát ở "Chờ bạn xử lý",
// không mục Ngưỡng thất thoát, không mẫu Excel Đồng hồ/Biểu giá (Lộ điện vẫn còn), không báo cáo Điện nước (mẫu, bản đã lưu, lập mẫu mới);
// lần đọc đồng hồ còn trong hàng chờ ghi "Không còn dùng".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, userClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const viewText = (page) => page.textContent('.view');
const dayVN = (n = 0) => new Date(Date.now() + 7 * 3600000 - n * 86400000).toISOString().slice(0, 10);
const shift = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Tháng trước: đồng hồ tổng MSB1 (+10 000/ngày) → A (+4 000), B (+3 000), C (+2 600) = thất thoát 4 % > ngưỡng 3 % (trước d4.45 báo ở Chờ bạn xử lý) */
function setup() {
  const env = freshServer();
  ownerClient(env);
  userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const t = dayVN();
  const month = shift(t.slice(0, 8) + '01', -1).slice(0, 8) + '01';
  const id = {}, meters = [], reads = [];
  const ms = [['MSB1', null, 10000], ['A', 'MSB1', 4000], ['B', 'MSB1', 3000], ['C', 'MSB1', 2600]].map(([code, parent, step]) => {
    id[code] = uuid();
    meters.push({ meter_id: id[code], meter_code: code, name_vi: code === 'MSB1' ? 'Điện tổng' : 'Xưởng ' + code, utility_type: 'ELECTRICITY', multiplier: 1,
      reading_cycle_type: 'DAY_1', parent_meter_id: parent ? id[parent] : '', status: 'ACTIVE' });
    return { code, step, v: 50000 };
  });
  for (let d = month; d < t; d = shift(d, 1)) {
    ms.forEach((m, i) => { reads.push({ reading_id: uuid(), meter_id: id[m.code], measured_at: `${d}T08:0${i}:00+07:00`, cumulative_value: m.v, status: 'VALID' }); m.v += m.step; });
  }
  const c3 = userClient(env, 'U-C3', 3, '694127');
  const runUt = uuid(), runEq = uuid();
  // Từ d4.46 máy chủ không còn mẫu Điện nước: dựng dòng mẫu + bản lưu cũ (như sheet THẬT còn từ bản ≤ d4.45) thẳng vào sheet
  ok(c3.write('report.save', { report_run_id: runUt, code: 'RPT_EQUIPMENT', filters: {} }));
  ok(c3.write('report.save', { report_run_id: runEq, code: 'RPT_EQUIPMENT', filters: {} }));
  const g = env.g;
  g.dbReset_();
  const defUt = uuid();
  g.withWriteLock_(() => {
    g.insertRows_('Meters', meters);
    g.insertRows_('MeterReadings', reads);
    g.insertRows_('ReportDefinitions', [Object.assign({}, g.readRows_('ReportDefinitions')[0], {
      report_definition_id: defUt, code: 'RPT_UTILITIES', dataset: 'UTILITIES', title_vi: 'Điện nước', title_zh: '水电', group_key: 'utilities'
    })]);
    const r = g.readRows_('ReportRuns').find((x) => x.report_run_id === runUt);
    g.writeCells_('ReportRuns', r.__row, { report_definition_id: defUt, dataset: 'UTILITIES', title_vi: 'Điện nước', title_zh: '水电' });
  });
  g.dbReset_();
  return { env, id, runUt, runEq };
}

async function login(page, code = OWNER_CODE, pin = OWNER_PIN) {
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}

test('web C4: không báo thất thoát ở Chờ bạn xử lý, không Ngưỡng thất thoát; Excel Đồng hồ/Biểu giá "không còn dùng", Lộ điện còn; báo cáo Điện nước (mẫu, bản đã lưu, lập mẫu mới) ẩn', async () => {
  const s = setup();
  const app = await openApp({ env: s.env, ...WEB });
  const { page } = app;
  try {
    await login(page);
    assert.equal(await page.locator('.grid9 > .tile').count(), 8);
    assert.equal(await page.locator('.side-nav [href="#/utilities"], .grid9 [href="#/utilities"]').count(), 0);
    await page.waitForTimeout(1500); // mục Chờ bạn xử lý lấy nền rồi vẽ lại
    assert.ok(!(await viewText(page)).includes('Thất thoát'), 'không còn mục thất thoát');
    assert.ok(!(await viewText(page)).includes('cần đọc'), 'không còn "N cần đọc"');
    const items = await page.evaluate(async () => (await (await import('./js/work.js')).pendingForMe()).map((x) => x.kind));
    assert.ok(!items.includes('LOSS') && !items.includes('READING'), items.join(','));
    await page.screenshot({ path: path.join(SHOTS, 'ut-retired-home-web.png') });
    // Tài khoản → Quản trị: không Ngưỡng thất thoát
    await go(page, '#/account');
    await page.waitForSelector('#ac-sessions');
    assert.equal(await page.locator('a[href="#/utilities/loss"]').count(), 0);
    assert.ok(!(await viewText(page)).includes('Ngưỡng thất thoát'));
    // Excel: mẫu Đồng hồ / Biểu giá không còn dùng; Lộ điện vẫn có
    for (const k of ['meters', 'utility_tariffs']) {
      await go(page, '#/excel/' + k);
      await page.waitForFunction((x) => location.hash === x && document.querySelector('.view .ut-retired'), '#/excel/' + k);
      assert.ok((await viewText(page)).includes('không còn dùng trong M&E'), k);
      assert.equal(await page.locator('.view [href="#/excel/meters"], .view [href="#/excel/utility_tariffs"]').count(), 0);
    }
    await go(page, '#/excel/circuits');
    await page.waitForFunction(() => location.hash === '#/excel/circuits' && !document.querySelector('.view .ut-retired') && document.querySelector('.view .card'));
    assert.equal(await page.locator('.view [href="#/excel/meters"]').count(), 0, 'nhóm Lộ điện không còn chip Đồng hồ');
    // Báo cáo: danh sách mẫu và báo cáo đã lưu không có Điện nước; bản lưu Thiết bị vẫn còn
    await go(page, '#/reports');
    await page.waitForSelector('.rp-web');
    assert.equal(await page.locator('[data-view="RPT_UTILITIES"]').count(), 0);
    assert.equal(await page.locator(`a[href="#/reports/saved/${s.runUt}"]`).count(), 0, 'bản lưu Điện nước ẩn');
    assert.equal(await page.locator(`a[href="#/reports/saved/${s.runEq}"]`).count(), 1, 'bản lưu Thiết bị còn');
    // Mở thẳng link bản lưu Điện nước cũ: máy chủ trả "không tìm thấy" (app ghi "không còn dùng" nếu máy còn bản ghi cũ)
    await go(page, `#/reports/saved/${s.runUt}`);
    await page.waitForSelector('.view .ut-retired, .view .banner.warn', { timeout: 15000 });
    // Lập mẫu mới: không có nguồn Điện nước
    await go(page, '#/reports/templates/new');
    await page.waitForSelector('#f-dataset', { timeout: 15000 });
    const dsOpts = await page.locator('#f-dataset option').evaluateAll((os) => os.map((o) => o.value));
    assert.ok(!dsOpts.includes('UTILITIES') && dsOpts.includes('CIRCUITS'), dsOpts.join(','));
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('iPhone KT: lần đọc đồng hồ còn trong hàng chờ (bản cũ) → Nháp ghi "Không còn dùng"; trang chủ 8 ô không tràn ngang', async () => {
  const s = setup();
  const app = await openApp({ env: s.env, ...IPHONE });
  const { page, context } = app;
  try {
    await login(page, 'U-KT', '583016');
    assert.equal(await page.locator('.grid9 > .tile').count(), 8);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await context.setOffline(true);
    await page.evaluate(async (m) => {
      const { enqueue } = await import('./js/sync.js');
      const rid = crypto.randomUUID();
      await enqueue('reading.create', { reading_id: rid, meter_id: m, measured_at: new Date().toISOString(), cumulative_value: 999999 }, { entity_type: 'METER_READING', entity_id: rid });
    }, s.id.A);
    await go(page, '#/account/drafts');
    await page.waitForSelector('.ut-retired-op', { timeout: 15000 });
    assert.ok((await page.textContent('.ut-retired-op')).includes('Không còn dùng'));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.screenshot({ path: path.join(SHOTS, 'ut-retired-drafts-iphone.png'), fullPage: true });
    await context.setOffline(false);
    assert.deepEqual(app.consoleErrors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(e)), []);
  } finally { await app.close(); }
});
