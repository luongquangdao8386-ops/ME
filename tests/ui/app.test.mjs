// Khung app Đợt 1, Thiết bị, Kho vật tư, Tài khoản — chạy với máy chủ giả lập (390×844 và 1440×900)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, addUser, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };

function seeded() {
  const env = freshServer();
  ownerClient(env); // đổi PIN tạm → OWNER_PIN
  env.g.pocSeedSampleData();
  return env;
}
async function login(page) {
  await page.fill('#emp', OWNER_CODE);
  await page.fill('#pin', OWNER_PIN);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

for (const [name, vp] of [['iphone', IPHONE], ['web', WEB]]) {
  test(`trang chủ ${name}: lưới 8 ô (Đợt 3 đã chạy, d4.45 tách điện nước: không còn ô Điện nước), nav/menu, logo chỉ ở trang chủ, không M&E ở header nghiệp vụ (NT1-01, 02, 04)`, async () => {
    const app = await openApp({ env: seeded(), ...vp });
    try {
      const { page } = app;
      await login(page);
      assert.equal(await page.locator('.grid9 > .tile').count(), 8);
      assert.equal(await page.locator('.grid9 [href="#/utilities"], .side-nav [href="#/utilities"]').count(), 0, 'không còn Điện nước');
      assert.equal(await page.locator('.grid9 > .tile.dim[aria-disabled="true"]').count(), 0, 'Đợt 3 đã chạy: không còn ô "Sắp có"');
      for (const h of ['maintenance', 'repairs', 'reports', 'circuits']) assert.equal(await page.locator(`.grid9 > a.tile[href="#/${h}"]`).count(), 1, h);
      const grid = await page.textContent('.grid9');
      assert.ok(grid.includes('Kho vật tư · 物料库') && grid.includes('Tra cứu lộ điện · 电路查询'), 'C1');
      assert.ok(!grid.includes('Sắp có'));
      assert.ok(!/Kho linh kiện|备件库|mạch điện/.test(await page.textContent('body')));
      assert.equal(await page.locator('img.brand-logo').count(), 1);
      if (name === 'iphone') {
        assert.equal(await page.locator('.bnav > *').count(), 5);
        assert.equal(await page.getAttribute('.bnav-item[data-nav="work"]', 'aria-disabled'), null, 'Công việc đã mở (Đợt 2)');
        assert.ok((await page.textContent('.bnav')).includes('Nhắc hạn'));
      } else {
        assert.equal(await page.locator('.side-nav .side-item').count(), 12);
        assert.ok((await page.textContent('.side-title')).includes('Danh mục · 功能菜单'));
        assert.ok((await page.textContent('.home-today')).includes('Công việc hôm nay · 今日工作'));
        // d4.23: menu trái có nền màu nhẹ (khác nền trắng), mục đang mở là thẻ trắng có ô biểu tượng navy, mục khác ô biểu tượng trắng
        const side = await page.evaluate(() => {
          const bg = (el) => getComputedStyle(el).backgroundColor;
          const act = document.querySelector('.side-item.active');
          const other = document.querySelector('.side-item:not(.active)');
          return { side: bg(document.querySelector('.side')), act: act && act.dataset.nav, actBg: bg(act), actIcon: bg(act.querySelector('svg')), otherIcon: bg(other.querySelector('svg')) };
        });
        assert.equal(side.side, 'rgb(235, 241, 247)', 'nền menu trái');
        assert.equal(side.act, 'home');
        assert.equal(side.actBg, 'rgb(255, 255, 255)');
        assert.equal(side.actIcon, 'rgb(23, 50, 79)', 'ô biểu tượng mục đang mở = navy');
        assert.equal(side.otherIcon, 'rgb(255, 255, 255)');
      }
      // d4.30 bố cục Mẫu 3: khung ô chức năng (biểu tượng trong ô màu z3 — d4.32 xanh logo PAISHING #0054A7) + bảng Việc cần làm (ô số, dải 7 ngày, hôm nay nền z1)
      const zones = await page.evaluate(() => {
        const bg = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor;
        return { mods: !!document.querySelector('.hl-mods .grid9'), panel: !!document.querySelector('.hl-side .hl-panel'), icon: bg('.home .tile-ic'), iconFg: getComputedStyle(document.querySelector('.home .tile-ic')).color,
          today: bg('.hl-pill.today'), pills: document.querySelectorAll('.hl-strip .hl-pill').length, stats: document.querySelectorAll('.hl-stats .hl-stat').length };
      });
      assert.deepEqual(zones, { mods: true, panel: true, icon: 'rgb(224, 235, 247)', iconFg: 'rgb(0, 84, 167)', today: 'rgb(47, 109, 181)', pills: 7, stats: 3 });
      assert.ok((await page.textContent('.hl-panel')).includes('Việc cần làm · 待办事项'));
      assert.ok(await noOverflow(page));
      await page.screenshot({ path: path.join(SHOTS, `home-${name}.png`) });
      // Màn nghiệp vụ: không logo, header không có chữ M&E (C2)
      await go(page, '#/equipment');
      await page.waitForFunction(() => document.querySelector('#hdr-title').textContent.includes('Thiết bị'));
      assert.equal(await page.locator('img.brand-logo').count(), 0);
      assert.ok(!(await page.textContent('.hdr')).includes('M&E'));
      for (const h of ['#/alerts', '#/account', '#/account/drafts', '#/materials', '#/alerts/month', '#/work', '#/maintenance', '#/repairs', '#/maintenance/checklists',
        '#/utilities', '#/circuits', '#/reports', '#/reports/templates']) {
        await go(page, h);
        await page.waitForTimeout(400);
        assert.ok(await noOverflow(page), h);
        assert.equal(await page.locator('img.brand-logo').count(), 0, h);
      }
      assert.deepEqual(await page.evaluate(() => window.__meCsp), [], 'không vi phạm CSP');
      assert.deepEqual(app.consoleErrors, []);
    } finally { await app.close(); }
  });
}

test('máy chủ đã dán Code.gs Đợt 2 nhưng chưa chạy migrateSchema: app giữ Đợt 1 — Bảo trì, Sửa chữa, Công việc mờ "Sắp có"', async () => {
  const env = seeded();
  const g = env.g;
  g.dbReset_();
  g.withWriteLock_(() => { const st = g.readState_(); g.stateWrite_(st, { schema_version: ['STRING', '1.5.0'] }, 'TEST'); });
  g.clearSysCaches_();
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page);
    assert.equal(await page.locator('.grid9 > .tile.dim[aria-disabled="true"]').count(), 4);
    assert.equal(await page.getAttribute('.bnav-item[data-nav="work"]', 'aria-disabled'), 'true');
    await go(page, '#/maintenance');
    await page.waitForFunction(() => document.querySelector('.view').textContent.includes('Chức năng sẽ có ở đợt sau'));
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('máy chủ đã dán Code.gs Đợt 3 nhưng chưa chạy migrateSchema: app giữ Đợt 2 — Báo cáo, Tra cứu lộ điện mờ "Sắp có", chạm báo đợt sau', async () => {
  const env = seeded();
  const g = env.g;
  g.dbReset_();
  g.withWriteLock_(() => { const st = g.readState_(); g.stateWrite_(st, { schema_version: ['STRING', '1.5.2'] }, 'TEST'); });
  g.clearSysCaches_();
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page);
    const dims = page.locator('.grid9 > .tile.dim[aria-disabled="true"]');
    assert.equal(await dims.count(), 2);
    for (let i = 0; i < 2; i++) assert.ok((await dims.nth(i).textContent()).includes('Sắp có · 即将推出'));
    const dimText = (await dims.allTextContents()).join('|');
    assert.ok(!dimText.includes('Điện nước') && dimText.includes('Báo cáo') && dimText.includes('Tra cứu lộ điện'), dimText);
    assert.equal(await page.locator('.grid9 > a.tile[href="#/maintenance"]').count(), 1);
    assert.equal(await page.getAttribute('.bnav-item[data-nav="work"]', 'aria-disabled'), null, 'Công việc vẫn mở (Đợt 2)');
    // Chạm ô mờ: không chuyển màn, báo "Chức năng sẽ có ở đợt sau"
    await dims.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await dims.first().click({ force: true }); // aria-disabled không chặn chạm thật
    assert.equal(await page.evaluate(() => location.hash), '#/');
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('该功能将在后续版本推出'));
    // Mở thẳng địa chỉ màn Đợt 3 (tem QR, link cũ): báo đợt sau, không gọi action chưa bật
    for (const h of ['#/reports', '#/circuits']) {
      await go(page, h);
      await page.waitForFunction(() => document.querySelector('.view').textContent.includes('Chức năng sẽ có ở đợt sau'));
    }
    // d4.45: địa chỉ cũ Điện nước báo không còn dùng trong M&E (ở mọi đợt)
    await go(page, '#/utilities');
    await page.waitForSelector('.view .ut-retired');
    // Nút Báo cáo ở module đã chạy (Thiết bị) còn mờ "Sắp có", chưa có nút xuất PDF hồ sơ
    await go(page, '#/equipment');
    await page.waitForSelector('.view button.btn[data-soon="1"]');
    assert.ok((await page.textContent('.view button.btn[data-soon="1"]')).includes('Sắp có'));
    assert.equal(await page.locator('a[href^="#/reports/run/"]').count(), 0);
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('thiết bị web: thêm (ngày dd/mm/yyyy), thông số "12 350 kg/h", xung đột → sửa tiếp trên bản máy chủ, ngừng sử dụng có lý do', async () => {
  const env = seeded();
  const app = await openApp({ env, ...WEB });
  try {
    const { page } = app;
    await login(page);
    await go(page, '#/equipment/new');
    await page.waitForSelector('#f-name_vi');
    await page.fill('#f-name_vi', 'Máy sấy khí');
    await page.fill('#f-install_date', '6/10/2026');
    await page.fill('#f-manufacture_year', '2019');
    await page.click('#fm-save');
    await page.waitForSelector('#eq-pane .code.big', { timeout: 15000 });
    const row = env.rows('Equipment').find((e) => e.name_vi === 'Máy sấy khí');
    assert.ok(row, 'đã lưu máy chủ');
    assert.equal(row.install_date, '2026-10-06');
    assert.equal(row.manufacture_year, 2019);
    assert.equal(row.equipment_code, 'TB-0006');
    assert.match(row.name_zh, /Máy sấy khí/, 'dịch máy bên còn lại');
    // Thông số
    await page.click('#sp-add');
    await page.selectOption('#f-spec_key', 'throughput');
    await page.fill('#f-value_num', '12350');
    await page.click('[data-x="save"]');
    await page.waitForFunction(() => document.querySelector('.specs') && document.querySelector('.specs').textContent.includes('12 350 kg/h'));
    // Xung đột: máy khác sửa trước
    await go(page, `#/equipment/${row.equipment_id}/edit`);
    await page.waitForSelector('#f-model');
    const other = ownerClient2(env);
    assert.equal(other.write('equipment.edit', { equipment_id: row.equipment_id, model: 'MÁY-KHÁC' }, { expected_version: 1 }).ok, true);
    await page.fill('#f-model', 'CỦA-TÔI');
    await page.click('#fm-save');
    await page.waitForSelector('.tbl.conflict', { timeout: 15000 });
    const cf = await page.textContent('.modal');
    assert.ok(cf.includes('Bản của tôi · 我的版本') && cf.includes('Bản máy chủ · 服务器版本') && cf.includes('MÁY-KHÁC') && cf.includes('CỦA-TÔI'));
    assert.ok(!/ghi đè|覆盖/i.test(await page.textContent('.modal-actions')), 'không có nút ghi đè');
    assert.equal(await page.locator('.modal-actions .btn').count(), 3);
    await page.screenshot({ path: path.join(SHOTS, 'conflict-web.png') });
    await page.click('.modal-actions .btn.primary');
    await page.waitForSelector('.banner.warn');
    assert.equal(await page.inputValue('#f-model'), 'MÁY-KHÁC');
    assert.ok((await page.textContent('[data-field="model"] .hint')).includes('CỦA-TÔI'));
    // Ngừng sử dụng
    await go(page, `#/equipment/${row.equipment_id}`);
    await page.waitForSelector('#eq-arch');
    await page.click('#eq-arch');
    await page.fill('#ar-reason', 'Thanh lý thử');
    await page.click('.modal-actions .btn.primary');
    await page.waitForFunction(() => location.hash === '#/equipment', null, { timeout: 15000 });
    const after = env.rows('Equipment').find((e) => e.equipment_id === row.equipment_id);
    assert.equal(after.status, 'RETIRED');
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

function ownerClient2(env) {
  // Phiên thứ hai của owner (máy khác) đăng nhập bằng PIN đã đổi
  const c = { token: null, deviceId: uuid() };
  const r = env.post({ api_contract_version: '1.0', action: 'auth.login', payload: { employee_code: OWNER_CODE, pin: OWNER_PIN, device_label: 'may-khac' }, device_id: c.deviceId, app_version: '1.0.0' });
  c.token = r.data.token;
  c.write = (action, payload, extra = {}) => { env.g.dbReset_(); return env.post({ api_contract_version: '1.0', action, payload, device_id: c.deviceId, app_version: '1.0.0', dataset_epoch: env.props.getProperty('DATASET_EPOCH'), token: c.token, operation_id: uuid(), ...extra }); };
  return c;
}

test('iPhone: thêm linh kiện mới từ tab Linh kiện → gắn ngay vào máy; không có Tồn kho, có "Chưa kết nối kho" (C3, NT1-90, 91)', async () => {
  const env = seeded();
  const eq = env.rows('Equipment')[0];
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page);
    await go(page, `#/equipment/${eq.equipment_id}?tab=parts`);
    await page.waitForSelector('#pt-new');
    const tab = await page.textContent('#eq-tab');
    assert.ok(tab.includes('Chưa kết nối kho · 尚未连接仓库'));
    assert.ok(!tab.includes('Tồn kho') && !tab.includes('库存:'));
    await page.click('#pt-new');
    await page.waitForSelector('#f-name_vi');
    await page.fill('#f-name_vi', 'Vòng bi 6205');
    await page.fill('#f-part_number', '6205-2RS');
    await page.fill('#f-base_unit', 'cái');
    await page.click('#fm-save');
    await page.waitForSelector('#f-installed_qty', { timeout: 15000 });
    await page.fill('#f-installed_qty', '2');
    await page.fill('#f-position_vi', 'Đầu trục');
    await page.click('[data-x="save"]');
    await page.waitForSelector('.part', { timeout: 15000 });
    const part = await page.textContent('.parts');
    assert.ok(part.includes('VT-0001') && part.includes('2 cái') && part.includes('Đã xác nhận'));
    assert.equal(env.rows('EquipmentParts').length, 1);
    assert.equal(env.rows('Materials')[0].is_equipment_component, true);
    await page.screenshot({ path: path.join(SHOTS, 'parts-iphone.png'), fullPage: true });
    // Hồ sơ vật tư: dùng cho thiết bị, khối Tồn kho chỉ có dòng chưa kết nối
    await page.click('.part a.code');
    await page.waitForSelector('#mt-pane .code.big');
    const mat = await page.textContent('#mt-pane');
    assert.ok(mat.includes(eq.equipment_code) && mat.includes('Chưa kết nối kho'));
    assert.ok(!/\b0\s*cái/.test(mat), 'không hiện số tồn 0 giả');
    assert.ok(await noOverflow(page));
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('web: Gắn linh kiện có sẵn — vật tư chưa đánh dấu "Gắn máy được" không có trong danh sách và có dòng giải thích', async () => {
  const env = seeded();
  const eq = env.rows('Equipment')[0];
  const c = ownerClient2(env);
  assert.equal(c.write('material.create', { material_id: uuid(), name_vi: 'Lọc gió MẪU', base_unit: 'cái' }).ok, true);
  const app = await openApp({ env, viewport: { width: 1440, height: 900 }, mobile: false });
  try {
    const { page } = app;
    await login(page);
    await go(page, `#/equipment/${eq.equipment_id}?tab=parts`);
    await page.waitForSelector('#pt-link');
    await page.click('#pt-link');
    await page.waitForSelector('#pl-q');
    await page.fill('#pl-q', 'Lọc gió');
    await page.waitForSelector('#pl-empty:not([hidden])');
    assert.match(await page.textContent('#pl-empty'), /Gắn máy được/);
    await page.click('[data-x="cancel"]');
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('Tài khoản: phiên đăng nhập có "Máy này"; đăng xuất khi còn nháp hỏi 4 lựa chọn, giữ nháp (2.5)', async () => {
  const env = seeded();
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page);
    await go(page, '#/account');
    await page.waitForFunction(() => (document.querySelector('#ac-sessions') || {}).textContent?.includes('Máy này'), null, { timeout: 15000 });
    const acc = await page.textContent('.view');
    assert.ok(acc.includes('NV-001') && acc.includes('Quản trị · 管理员') && acc.includes('1.0'));
    // Tạo một nháp chờ gửi trên máy
    await page.evaluate(async () => { const s = await import('./js/sync.js'); await s.enqueue('inspection.submit', { inspection_id: crypto.randomUUID() }, { entity_type: 'INSPECTION' }); });
    await go(page, '#/account/drafts');
    await page.waitForFunction(() => document.querySelector('.view').textContent.includes('Nộp chứng nhận kiểm định'));
    await go(page, '#/account');
    await page.waitForSelector('#ac-logout');
    await page.click('#ac-logout');
    await page.waitForSelector('.modal');
    const dlg = await page.textContent('.modal');
    for (const s of ['Đồng bộ ngay · 立即同步', 'Xuất dự phòng · 导出备份', 'Giữ nháp trên máy · 保留本机草稿', 'Xóa nháp · 删除草稿']) assert.ok(dlg.includes(s), s);
    await page.screenshot({ path: path.join(SHOTS, 'logout-drafts-iphone.png') });
    await page.click('.modal-actions .btn.primary'); // Giữ nháp trên máy
    await page.waitForSelector('.login-card');
    const left = await page.evaluate(async () => { const s = await import('./js/sync.js'); return (await s.queueItems()).length; });
    assert.equal(left, 1, 'nháp còn nguyên');
  } finally { await app.close(); }
});

test('đổi người dùng khi còn nháp (NT1-18): người khác thấy "nháp của người dùng khác", không gửi hộ; chủ nháp đăng nhập lại thì nháp tự gửi, hiện "Đã lưu máy chủ"', async () => {
  const env = seeded();
  addUser(env, 'U-C3', 3, '694127');
  const req = env.rows('InspectionRequirements')[0];
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page);
    const pay = { inspection_id: uuid(), requirement_id: req.requirement_id, inspection_date: '2026-10-01', valid_from: '2026-10-01', valid_to: '2027-09-30', result: 'PASS', certificate_number: 'CN-DOI-NGUOI' };
    await page.evaluate(async (p) => { const s = await import('./js/sync.js'); await s.enqueue('inspection.submit', p, { entity_type: 'INSPECTION', entity_id: p.inspection_id }); }, pay);
    await go(page, '#/account');
    await page.waitForSelector('#ac-logout');
    await page.click('#ac-logout');
    await page.waitForSelector('.modal');
    await page.click('.modal-actions .btn.primary'); // Giữ nháp trên máy
    await page.waitForSelector('.login-card');
    // Người khác đăng nhập
    await page.fill('#emp', 'U-C3');
    await page.fill('#pin', '694127');
    await page.click('#login-btn');
    await page.waitForSelector('.grid9', { timeout: 15000 });
    await go(page, '#/account/drafts');
    await page.waitForFunction(() => document.querySelector('.view').textContent.includes('nháp của người dùng khác'), null, { timeout: 10000 });
    await page.waitForTimeout(800);
    assert.equal(env.rows('Inspections').filter((r) => r.inspection_id === pay.inspection_id).length, 0, 'không gửi hộ nháp người khác');
    assert.equal(await page.locator('#dr-sent').count(), 0);
    // Chủ nháp đăng nhập lại: tự gửi, không cần bấm
    await go(page, '#/account');
    await page.waitForSelector('#ac-logout');
    await page.click('#ac-logout');
    await page.waitForSelector('.login-card');
    await login(page);
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Đã lưu máy chủ'), null, { timeout: 15000 });
    assert.equal(env.rows('Inspections').filter((r) => r.inspection_id === pay.inspection_id).length, 1, 'gửi đúng 1 lần');
    await go(page, '#/account/drafts');
    await page.waitForSelector('#dr-sent [data-done]');
    assert.ok((await page.textContent('#dr-sent')).includes('Đã lưu máy chủ'));
    assert.ok(!(await page.textContent('.view')).includes('nháp của người dùng khác'));
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('Nhắc hạn: lọc trạng thái kèm số lượng, sắp xếp quá hạn trước; thẻ hạn ở trang chủ', async () => {
  const env = seeded();
  const g = env.g;
  const today = g.dateVN_(new env.clock.Date());
  const plus = (n) => g.dateVN_(new env.clock.Date(Date.parse(today + 'T00:00:00+07:00') + n * 86400000));
  g.dbReset_();
  g.withWriteLock_(() => {
    const reqs = g.readRows_('InspectionRequirements');
    g.writeCells_('InspectionRequirements', reqs[0].__row, { current_due_date: plus(5), sync_revision: 99 });
    g.writeCells_('InspectionRequirements', reqs[1].__row, { current_due_date: plus(-3), sync_revision: 99 });
  });
  const app = await openApp({ env, ...WEB });
  try {
    const { page } = app;
    await login(page);
    assert.ok((await page.textContent('.hl-panel')).includes('Quá 3 ngày · 逾期 3 天'), 'bảng Việc cần làm có mục quá hạn');
    assert.deepEqual(await page.$$eval('.hl-stats .hl-stat .n', (ns) => ns.slice(0, 2).map((n) => n.textContent)), ['1', '1'], 'ô số Quá hạn 1, Sắp tới hạn 1');
    await go(page, '#/alerts');
    await page.waitForSelector('.chips .chip');
    const chips = await page.textContent('.filters');
    assert.ok(chips.includes('Quá hạn · 已逾期 1') && chips.includes('Sắp tới hạn · 即将到期 1') && chips.includes('Chưa đủ hồ sơ · 资料不全 1'));
    const rows = await page.$$eval('.tbl tbody tr', (trs) => trs.map((t) => t.textContent));
    assert.ok(rows[0].includes('Quá hạn 3 ngày'), 'quá hạn đứng đầu');
    assert.ok(rows[1].includes('Còn 5 ngày'));
    assert.ok(rows[2].includes('Chưa đủ hồ sơ'));
    await page.screenshot({ path: path.join(SHOTS, 'alerts-web.png') });
  } finally { await app.close(); }
});
