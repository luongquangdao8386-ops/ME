// d4.70: Thiết bị → tab Kế hoạch năm của RIÊNG một máy (iPhone 390 và web 1440): 12 tháng từng việc, từng lần kế hoạch – thực hiện, đổi năm,
// tải PDF (iPhone hai bước Mở / Lưu) và Excel của máy đó để đối ứng ISO; máy chủ bản cũ trả nhầm lý lịch thì báo, không đưa nhầm tệp;
// máy chưa có kế hoạch → nút lập kế hoạch điền sẵn máy; năm đang xem không đổi năm của tab Bảo trì.
// d4.71: nội dung từng kế hoạch theo checklist (bấm mở), kế hoạch chưa gắn checklist thì báo kèm đường sửa; Excel có trang tính ND
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const T = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const Y = Number(T.slice(0, 4));
const noOverflow = (page) => page.evaluate(() => {
  if (document.documentElement.scrollWidth > window.innerWidth + 1) return 'trang';
  const bad = [...document.querySelectorAll('.view *')].find((el) => {
    if (el.closest('.table-wrap, .chips, .modal')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.right > window.innerWidth + 1;
  });
  return bad ? bad.outerHTML.slice(0, 160) : '';
});
async function login(page) {
  await page.fill('#emp', OWNER_CODE);
  await page.fill('#pin', OWNER_PIN);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}

function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  const a = uuid(), b = uuid(), none = uuid();
  ok(c.write('equipment.create', { equipment_id: a, name_vi: 'Máy nén khí trục vít 01', name_zh: '螺杆空压机01', model: 'GA-37' }));
  ok(c.write('equipment.create', { equipment_id: b, name_vi: 'Máy nén khí 02' }));
  ok(c.write('equipment.create', { equipment_id: none, name_vi: 'Bơm dự phòng' }));
  const plan = uuid(), dates = uuid(), other = uuid();
  const tpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'KB-01 · Bảo dưỡng tháng – Máy nén khí', form_code: 'BM-CĐ-03-03a', items: [
    { label_vi: 'Lọc khí, lọc nước của máy nén khí trục vít (thay mỗi 1000 h, đặt lại bộ đếm)', label_zh: '空滤芯、水滤芯（每1000 h更换，计时清零）', result_type: 'PASS_FAIL', required: true,
      safety_note_vi: 'Cách làm: Dừng máy, xả áp về 0; thay lọc đúng mã. Không đạt: Báo tổ trưởng.', safety_note_zh: '做法：停机泄压至0；按型号更换。不合格：报告班组长。' },
    { label_vi: 'Ghi số đo: Điện trở cách điện', label_zh: '记录测量值：绝缘电阻', result_type: 'NUMBER', unit: 'MΩ', min_value: 1, required: true }] }));
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: a, title_vi: 'Bảo dưỡng tháng theo khuyến cáo của nhà sản xuất', title_zh: '按制造商建议进行月度保养', checklist_template_id: tpl, safety_note_vi: 'Khóa và treo biển trước khi làm', interval_type: 'MONTH', interval_value: 1, anchor_date: `${Y}-01-15` }));
  ok(c.write('maintenance.plan.edit', { plan_id: dates, equipment_id: a, title_vi: 'Bảo dưỡng lớn', interval_type: 'DATES', plan_dates: `${Y}-12-30,${Y + 1}-06-20` }));
  ok(c.write('maintenance.plan.edit', { plan_id: other, equipment_id: b, title_vi: 'Việc của máy 02', interval_type: 'MONTH', interval_value: 1, anchor_date: `${Y}-01-10` }));
  const wo = uuid();
  ok(c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: a, title_vi: 'Bảo dưỡng tháng 1', due_date: `${Y}-01-15` }));
  env.g.dbReset_();
  for (const p of env.rows('MaintenancePlans')) env.g.writeCells_('MaintenancePlans', p.__row, { created_at: `${Y}-01-01T08:00:00+07:00`, sync_revision: 99 });
  const owner = env.rows('Users').find((u) => u.employee_code === OWNER_CODE);
  const w = env.rows('WorkOrders').find((r) => r.work_order_id === wo);
  env.g.writeCells_('WorkOrders', w.__row, { plan_id: plan, status: 'COMPLETED', end_at: `${Y}-01-15T16:00:00+07:00`, assignee_user_id: owner.user_id, overall_result: 'PASS', sync_revision: 99 });
  env.g.dbReset_();
  const code = env.rows('Equipment').find((e) => e.equipment_id === a).equipment_code;
  return { env, a, b, none, plan, wo, woCode: w.work_order_code, code };
}

async function openTab(page, id) {
  await go(page, `#/equipment/${id}`);
  await page.waitForSelector('.tabs-bar [data-tab="year"]');
  await page.click('.tabs-bar [data-tab="year"]');
  await page.waitForSelector('#ey-next');
}
const yearShown = (page, y) => page.waitForFunction((v) => { const h = document.querySelector('#eq-tab .yr-top h2'); return h && h.textContent.includes(String(v)); }, y);

test('iPhone: tab Kế hoạch năm của một máy — đủ 5 tab trong màn, 12 tháng, từng lần, đổi năm, PDF hai bước Mở / Lưu; máy trống có nút lập kế hoạch điền sẵn máy', async () => {
  const { env, a, none, plan, wo, woCode, code } = setup();
  const app = await openApp({ env, ...IPHONE });
  const { page } = app;
  try {
    await login(page);
    await openTab(page, a);
    const tabs = await page.$$eval('.tabs-bar .tab', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height }; }));
    assert.equal(tabs.length, 5);
    for (const t of tabs) assert.ok(t.l >= 0 && t.r <= 390 && t.h >= 44, `tab khuất hoặc quá thấp: ${JSON.stringify(t)}`);
    assert.ok(Math.max(...tabs.map((t) => t.h)) < 60, 'tên tab gọn trong một dòng Việt + một dòng Trung');
    await page.screenshot({ path: path.join(SHOTS, 'd470-iphone-tabs.png') });
    const txt = await page.textContent('#eq-tab');
    assert.ok(txt.includes(`Kế hoạch bảo trì năm ${Y}`) && txt.includes('Bảo dưỡng tháng theo khuyến cáo') && txt.includes('Bảo dưỡng lớn'), txt);
    assert.ok(!txt.includes('Việc của máy 02'), 'chỉ việc của máy đang xem');
    assert.equal(await page.locator('#eq-tab .ystrip').count(), 2, 'mỗi kế hoạch một dải 12 tháng');
    assert.equal(await page.locator('#eq-tab .ystrip').first().locator('.ysc').count(), 12);
    // Từng lần: lần đầu 15/01 có ngày làm, số phiếu, kết quả; bấm mở phiếu
    const first = await page.locator('.ey-list .yr-mi').first().textContent();
    assert.ok(first.includes(`15/01/${Y}`) && first.includes('Xong đúng hạn') && first.includes(woCode) && first.includes('Ngày làm') && first.includes('Đạt'), first);
    assert.equal(await page.locator('.ey-list .yr-mlink').first().getAttribute('href'), `#/maintenance/wo/${wo}`);
    assert.equal(await noOverflow(page), '');
    await page.screenshot({ path: path.join(SHOTS, 'd470-iphone-eqyear.png'), fullPage: true });

    // Nội dung từng kế hoạch: thẻ bấm mở, đủ hạng mục – giới hạn – cách làm; kế hoạch chưa gắn checklist báo ngay kèm đường sửa
    const work = page.locator(`details.ey-work[data-plan="${plan}"]`);
    const sum = await work.locator('summary').textContent();
    assert.ok(sum.includes('Bảo dưỡng tháng theo khuyến cáo') && sum.includes('2 hạng mục') && sum.includes('BM-CĐ-03-03a'), sum);
    assert.ok((await work.locator('summary').boundingBox()).height >= 44);
    assert.equal(await work.locator('li').first().isVisible(), false, 'mặc định thu gọn');
    await work.locator('summary').click();
    const li = await work.locator('li').allTextContents();
    assert.equal(li.length, 2);
    assert.ok(li[0].includes('thay mỗi 1000 h') && li[0].includes('每1000 h更换') && li[0].includes('Cách làm: Dừng máy') && !li[0].includes('Giới hạn'), li[0]);
    assert.ok(li[1].includes('≥ 1 MΩ'), li[1]);
    assert.ok((await work.textContent()).includes('Khóa và treo biển trước khi làm'));
    const none1 = page.locator('.ey-work.none');
    assert.equal(await none1.count(), 1);
    assert.ok((await none1.textContent()).includes('Bảo dưỡng lớn') && (await none1.textContent()).includes('chưa gắn checklist'));
    assert.match(await none1.locator('a').getAttribute('href'), /^#\/maintenance\/plans\/[0-9a-f-]+\/edit$/);
    assert.equal(await noOverflow(page), '');
    await page.screenshot({ path: path.join(SHOTS, 'd471-iphone-work.png'), fullPage: true });

    // PDF: bấm Tải PDF → hiện nút Mở / Lưu → chia sẻ đúng tệp của máy
    await page.evaluate(() => {
      window.__shared = [];
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', { value: async (d) => { window.__shared.push([d.files[0].name, d.files[0].type, d.files[0].size]); }, configurable: true });
    });
    await page.click('#ey-pdf');
    await page.waitForFunction(() => !document.querySelector('#ey-file').hidden);
    await page.click('#ey-file');
    const sh = await page.evaluate(() => window.__shared);
    assert.equal(sh.length, 1);
    assert.deepEqual(sh[0].slice(0, 2), [`KeHoachBaoTri_${code}_${Y}.pdf`, 'application/pdf']);
    assert.ok(sh[0][2] > 0);

    // Năm sau: còn dự kiến; tab giữ năm đang xem khi đổi tab rồi quay lại
    await page.click('#ey-next');
    await yearShown(page, Y + 1);
    assert.equal(await page.locator('.ey-list .yr-mi').first().locator('.ys-planned').count(), 1);
    assert.equal(await page.isHidden('#ey-file'), true, 'đổi năm: tệp năm cũ không còn nút Mở / Lưu');
    await page.click('[data-tab="history"]');
    await page.waitForSelector('[data-tab="history"][aria-selected="true"]');
    await page.click('[data-tab="year"]');
    await yearShown(page, Y + 1);
    // Tab Kế hoạch năm của Bảo trì không bị đổi năm theo
    await go(page, '#/maintenance?tab=year');
    await page.waitForSelector('.yr-head h2');
    assert.ok((await page.textContent('.yr-head h2')).includes(String(Y)));

    // Máy chưa có kế hoạch: báo rõ, không có nút tải; bấm lập kế hoạch → máy điền sẵn
    await openTab(page, none);
    await yearShown(page, Y);
    assert.ok((await page.textContent('#eq-tab')).includes('Máy này chưa có kế hoạch bảo trì'));
    assert.equal(await page.locator('#ey-pdf, #ey-xlsx').count(), 0);
    await page.click('#eq-tab a[href^="#/maintenance/plans/new"]');
    await page.waitForSelector('[name="equipment_id"], #f-equipment_id');
    assert.equal(await page.$eval('[name="equipment_id"], #f-equipment_id', (el) => el.value), none);
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('web: tải PDF và Excel của riêng máy; Excel có thông tin máy, 12 tháng, từng lần; máy chủ bản cũ trả lý lịch → báo, không tải nhầm', async () => {
  const { env, a, code, woCode } = setup();
  const app = await openApp({ env, ...WEB });
  const { page } = app;
  try {
    await login(page);
    await openTab(page, a);
    assert.equal(await noOverflow(page), '');
    await page.screenshot({ path: path.join(SHOTS, 'd470-web-eqyear.png'), fullPage: true });
    const [pdf] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#ey-pdf')]);
    assert.equal(pdf.suggestedFilename(), `KeHoachBaoTri_${code}_${Y}.pdf`);
    assert.ok(!/PDF này chưa có nội dung bảo trì/.test(await page.textContent('body')));
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#ey-xlsx')]);
    assert.equal(dl.suggestedFilename(), `KeHoachBaoTri_${code}_${Y}.xlsx`);
    const file = path.join(SHOTS, 'd470-eqyear.xlsx');
    await dl.saveAs(file);
    const box = vm.createContext({});
    vm.runInContext(fs.readFileSync(path.resolve('vendor/xlsx-0.20.3.full.min.js'), 'utf8'), box);
    const wb = box.XLSX.read(fs.readFileSync(file), { type: 'buffer' });
    assert.deepEqual(Array.from(wb.SheetNames), [`KH ${Y}`, `ND ${Y}`, `TH ${Y}`]);
    const sheet = (n) => box.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' });
    const kh = sheet(`KH ${Y}`), th = sheet(`TH ${Y}`);
    assert.ok(String(kh[0][0]).includes(`Kế hoạch bảo trì năm ${Y} của thiết bị`) && String(kh[1][0]).includes(code), JSON.stringify(kh.slice(0, 2)));
    const plan = kh.find((r) => String(r[0]).startsWith('Bảo dưỡng tháng'));
    assert.equal(plan[2], '●15', 'T1 xong đúng hạn');
    assert.ok(kh.some((r) => String(r[0]).startsWith('Người lập') && r.some((x) => String(x).startsWith('Người duyệt'))), 'có chỗ ký');
    assert.ok(!JSON.stringify([kh, th]).includes('Việc của máy 02'));
    // Trang tính ND: từng hạng mục một dòng, ô tự xuống dòng để đọc và in được
    const nd = sheet(`ND ${Y}`);
    const s1 = nd.find((r) => r[3] === 1), s2 = nd.find((r) => r[3] === 2);
    assert.ok(String(s1[0]).startsWith('Bảo dưỡng tháng') && s1[2] === 'BM-CĐ-03-03a' && s1[4].includes('thay mỗi 1000 h') && s1[4].includes('\n空滤芯') && s1[6].startsWith('Cách làm'), JSON.stringify(s1));
    assert.equal(s2[5], '≥ 1 MΩ');
    assert.ok(nd.some((r) => String(r[0]).startsWith('Bảo dưỡng lớn') && String(r[4]).includes('chưa gắn checklist')) && nd.some((r) => String(r[4]).includes('Khóa và treo biển')));
    const styled = box.XLSX.read(fs.readFileSync(file), { type: 'buffer', bookFiles: true });
    const part = (p) => Buffer.from(styled.files[p].content).toString('utf8');
    const xfs = part('xl/styles.xml').match(/<cellXfs[\s\S]*<\/cellXfs>/)[0].match(/<xf [^>]*?(\/>|>[\s\S]*?<\/xf>)/g);
    const wrapAt = xfs.findIndex((x) => x.includes('wrapText="1"'));
    assert.ok(wrapAt > 0, 'có kiểu ô xuống dòng: ' + xfs.join(''));
    assert.ok(part('xl/worksheets/sheet2.xml').includes(` s="${wrapAt}"`) && !part('xl/worksheets/sheet1.xml').includes(` s="${wrapAt}"`), 'chỉ trang tính ND xuống dòng');
    const jan = th.find((r) => r[1] === `15/01/${Y}`);
    assert.ok(jan && jan[5] === `15/01/${Y}` && jan[6] === woCode && String(jan[8]).startsWith('Đạt'), JSON.stringify(jan));

    // Máy chủ d4.70: PDF chưa có phần nội dung → vẫn tải, kèm lời nhắc
    const real = env.g.exportPdf_;
    env.g.exportPdf_ = (...x) => { const r = real(...x); delete r.work; return r; };
    await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#ey-pdf')]);
    await page.waitForFunction(() => /PDF này chưa có nội dung bảo trì/.test(document.body.textContent));
    env.g.exportPdf_ = real;

    // Máy chủ chưa dán bản mới: bỏ qua part, trả Lý lịch → không tải, báo dán Code.gs
    env.g.exportPdf_ = () => ({ file_name: code + '.pdf', mime_type: 'application/pdf', content_b64: 'JVBERg==', size_bytes: 4 });
    let got = 0;
    page.on('download', () => { got++; });
    await page.click('#ey-pdf');
    await page.waitForFunction(() => /dán Code\.gs mới/.test(document.body.textContent));
    await page.waitForTimeout(300);
    assert.equal(got, 0, 'không đưa nhầm tệp lý lịch');
    env.g.exportPdf_ = real;
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});
