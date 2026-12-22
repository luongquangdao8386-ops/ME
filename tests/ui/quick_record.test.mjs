// d4.63 "Lưu hồ sơ": việc đã xong ghi một lần là hồ sơ; phiếu đang mở thì ô mở sẵn, không phải bấm Bắt đầu; ô ít dùng nằm trong Thêm chi tiết;
// hồ sơ đã xong chỉ hiện ô có dữ liệu và vẫn thêm được ảnh. Bật duyệt hoặc máy chủ cũ → màn hình như trước (390×844 và 1440×900)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, userClient, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC', 'base64');
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const go = (page, h, sel) => page.evaluate((x) => { location.hash = x; }, h).then(() => (sel ? page.waitForSelector(sel, { timeout: 15000 }) : null));
const has = (page, sel) => page.locator(sel).count().then((n) => n > 0);
const text = (page, sel = '.view') => page.textContent(sel);
const toast = (page, s) => page.waitForFunction((x) => document.querySelector('#toast').textContent.includes(x), s, { timeout: 15000 });
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `quick-${name}.png`), fullPage: true });
const WRITES = /^(repair|maintenance)\.(report|record|process|submit|execute|wo\.create)$/;

async function login(page, code, pin) {
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}

function setup({ approval = false, old = false } = {}) {
  const env = freshServer({ approval });
  if (old) { delete env.g.HANDLERS_['repair.record']; delete env.g.HANDLERS_['maintenance.record']; } // máy chủ d4.62: không gửi quyền hai thao tác này
  const c = ownerClient(env);
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  userClient(env, 'U-C3', 3, '694127');
  const id = (code) => env.rows('Users').find((u) => u.employee_code === code).user_id;
  return { env, c, kt, eq, ktId: id('U-KT'), c3Id: id('U-C3') };
}

async function withApp(ctx, opts, who, fn) {
  const app = await openApp({ env: ctx.env, ...opts });
  try {
    await login(app.page, ...who);
    await fn({ ...ctx, ...app });
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
}
const KT = ['U-KT', '583016'], C3 = ['U-C3', '694127'];

test('iPhone KT: Báo sự cố chọn Đã sửa xong → một lần lưu là hồ sơ Hoàn thành, có ảnh; trang hồ sơ gọn, thêm được ảnh', () => withApp(setup(), IPHONE, KT, async ({ env, page, eq, ktId, calls }) => {
  await go(page, `#/repairs/new?equipment=${eq}`, '[data-done="1"]');
  assert.ok(!(await page.isVisible('#rp-done-box')), 'mặc định là Đang hỏng, form như cũ');
  assert.ok((await text(page, '#fm-save')).includes('Gửi báo sự cố'));
  await page.click('[data-done="1"]');
  assert.ok(await page.isVisible('#f-action'));
  assert.ok((await text(page, '#fm-save')).includes('Lưu hồ sơ'));
  assert.equal(await page.locator('#rp-done-box [data-test].on').count(), 0, 'chạy thử không chọn sẵn');
  await page.click('#fm-save');
  await page.waitForFunction(() => document.querySelector('[data-field="action"].bad'));
  for (const f of ['symptom', 'severity', 'action', 'test_run_result']) assert.ok((await text(page, `[data-field="${f}"] > .ferr`)).trim(), f);
  assert.equal(env.rows('Repairs').length, 0);
  await page.fill('#f-symptom', 'Rò dầu ở phớt');
  await page.click('[data-sev="MEDIUM"]');
  await page.fill('#f-action', 'Thay phớt trục');
  assert.equal(await page.locator('[data-field="action"].bad, [data-field="symptom"].bad').count(), 0, 'gõ xong thì hết dòng báo thiếu');
  await page.check('#f-stopped');
  assert.ok(await page.isVisible('#f-restored_at'));
  assert.ok((await text(page, '#rp-stop-label')).includes('Có dừng máy'));
  assert.equal(await page.inputValue('#f-stopped_at'), '', 'giờ dừng máy phải tự chọn, không điền sẵn');
  await page.click('#rp-done-box [data-test="PASS"]');
  await page.click('#fm-save');
  await page.waitForFunction(() => document.querySelector('[data-field="stopped_at"].bad'));
  assert.equal(env.rows('Repairs').length, 0);
  const stop = new Date(Date.parse(await page.inputValue('#f-repair_end_at') + 'Z') - 3600000).toISOString().slice(0, 16);
  await page.fill('#f-stopped_at', stop);
  await page.locator('#f-stopped_at').blur();
  await page.setInputFiles('#rp-photo', [{ name: 'a.png', mimeType: 'image/png', buffer: PNG }]);
  await page.waitForSelector('#rp-photo-list figure');
  assert.ok(await noOverflow(page));
  await shot(page, 'repair-form-iphone');
  calls.length = 0;
  await page.click('#fm-save');
  await toast(page, 'Đã lưu hồ sơ SC-');
  const r = env.rows('Repairs')[0];
  assert.equal(r.status, 'COMPLETED');
  assert.equal(r.assignee_user_id, ktId);
  assert.equal(r.repair_start_at, '');
  assert.equal(r.stopped_at.slice(0, 16), stop);
  assert.equal(Date.parse(r.restored_at) - Date.parse(r.stopped_at), 3600000, 'dừng 1 giờ: hoạt động lại lấy theo giờ sửa xong');
  assert.deepEqual(calls.filter((a) => WRITES.test(a)), ['repair.record'], 'đúng một lượt ghi phiếu');
  assert.equal(env.rows('Documents').filter((d) => d.entity_id === r.repair_id).length, 1);
  await page.waitForFunction(() => /^SC-/.test((document.querySelector('.code.big') || {}).textContent || ''), null, { timeout: 15000 });
  const v = await text(page);
  assert.ok(v.includes('Thay phớt trục'));
  assert.ok(!/Phân công|Nghiệm thu/.test(v), 'không còn chữ của bước duyệt');
  assert.equal(await page.locator('#rp-exec input, #rp-exec select, #rp-exec textarea').count(), 0, 'hồ sơ xong: không còn ô khóa');
  assert.ok(!(await has(page, '#wm-card')), 'không ghi vật tư thì không hiện khung trống');
  assert.ok(await has(page, '#rp-docs input[type=file]'), 'vẫn thêm được ảnh vào hồ sơ');
  assert.ok(await noOverflow(page));
  await shot(page, 'repair-done-iphone');
}));

test('iPhone KT: Lập phiếu bảo trì chọn Đã làm xong → một lần lưu là hồ sơ Hoàn thành', () => withApp(setup(), IPHONE, KT, async ({ env, page, eq, calls }) => {
  await go(page, `#/maintenance/wo/new?equipment=${eq}`, '[data-done="1"]');
  assert.ok(!/trưởng ca|giao người làm/.test(await text(page)), 'không còn nhắc giao việc');
  await page.click('[data-done="1"]');
  assert.ok(!(await page.isVisible('#f-due_date')));
  await page.fill('#f-title_vi', 'Vệ sinh lọc gió');
  await page.click('#fm-save');
  await page.waitForFunction(() => document.querySelector('[data-field="overall_result"].bad'));
  await page.click('[data-overall="PASS"]');
  await page.fill('#f-result', 'Lọc còn tốt');
  await page.click('.fold > summary');
  await page.fill('#f-labor_minutes', '30');
  assert.ok(await noOverflow(page));
  await shot(page, 'wo-form-iphone');
  calls.length = 0;
  await page.click('#fm-save');
  await toast(page, 'Đã lưu hồ sơ BT-');
  const w = env.rows('WorkOrders')[0];
  assert.equal(w.status, 'COMPLETED');
  assert.equal(w.labor_minutes, 30);
  assert.deepEqual(calls.filter((a) => WRITES.test(a)), ['maintenance.record']);
  await page.waitForFunction(() => /^BT-/.test((document.querySelector('.code.big') || {}).textContent || ''), null, { timeout: 15000 });
  const v = await text(page);
  assert.ok(v.includes('Lọc còn tốt'));
  assert.ok(!v.includes('Giao việc'));
  assert.equal(await page.locator('#wo-exec input, #wo-exec button').count(), 0);
  assert.ok(await has(page, '#wo-docs input[type=file]'));
  await shot(page, 'wo-done-iphone');
}));

test('iPhone KT: phiếu sự cố Mới báo mở là điền được ngay, bấm Xong là hoàn thành; giờ bắt đầu không ghi thì để trống', () => {
  const ctx = setup();
  const rid = uuid();
  ok(ctx.c.write('repair.report', { repair_id: rid, equipment_id: ctx.eq, symptom_vi: 'Máy rung mạnh', severity: 'MEDIUM', machine_stopped: true }));
  ctx.env.clock.advance(3600000);
  return withApp(ctx, IPHONE, KT, async ({ env, page, ktId }) => {
    await go(page, `#/repairs/${rid}`, '#f-action:not([disabled])');
    assert.ok(!(await text(page)).includes('Các ô bên dưới mở khi'), 'không còn khóa ô');
    assert.ok(!(await page.isVisible('#f-diagnosis')), 'ô ít dùng nằm trong Thêm chi tiết');
    assert.ok(await page.isDisabled('#rp-submit'));
    const box = await text(page, '#rp-exec .issue-box');
    assert.ok(box.includes('chạy thử') && box.includes('Máy còn dừng'), box);
    assert.ok(!/giờ bắt đầu|giờ kết thúc/.test(box), 'không đòi giờ bắt đầu, giờ kết thúc');
    await shot(page, 'repair-open-iphone');
    await page.fill('#f-action', 'Siết chân máy');
    await page.click('.issue-box [data-now="restored_at"]');
    await page.waitForFunction(() => document.querySelector('#f-ra').value !== '');
    await page.click('[data-test="PASS"]');
    await page.waitForSelector('#rp-submit:not([disabled])');
    assert.equal(await page.inputValue('#f-action'), 'Siết chân máy');
    // Thêm chi tiết mở ra thì vẽ lại màn vẫn mở
    await page.click('#rp-more > summary');
    await page.click('[data-test="PASS"]');
    await page.waitForFunction(() => !document.querySelector('[data-test="PASS"].on'));
    assert.ok(await page.isVisible('#f-diagnosis'));
    await page.click('[data-test="PASS"]');
    await page.waitForSelector('#rp-submit:not([disabled])');
    await page.click('#rp-submit');
    await toast(page, 'Đã hoàn thành');
    const r = env.rows('Repairs')[0];
    assert.equal(r.status, 'COMPLETED');
    assert.equal(r.repair_start_at, '');
    assert.ok(r.repair_end_at);
    assert.equal(r.action_vi, 'Siết chân máy');
    assert.equal(r.approved_by, ktId);
  });
});

test('iPhone KT: phiếu bảo trì có checklist mở là điền được; đủ mục thì Kết quả chung tự ra, sửa Không đạt thành Đạt thì tính lại; Hoàn thành', () => {
  const ctx = setup();
  const tpl = uuid(), wo = uuid();
  ok(ctx.c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'BD máy nén', items: [{ label_vi: 'Kiểm tra dầu', result_type: 'PASS_FAIL', required: true }, { label_vi: 'Lau máy', result_type: 'PASS_FAIL', required: true }] }));
  ok(ctx.c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: ctx.eq, title_vi: 'Bảo dưỡng tháng', checklist_template_id: tpl }));
  return withApp(ctx, IPHONE, KT, async ({ env, page }) => {
    const [a, b] = env.rows('WorkOrderResults').sort((x, y) => x.step_no - y.step_no).map((r) => r.result_id);
    const pick = async (id, v) => { await page.click(`[data-res="${id}"][data-v="${v}"]`); await page.waitForSelector(`[data-res="${id}"][data-v="${v}"].on`); };
    await go(page, `#/maintenance/wo/${wo}`, `[data-res="${a}"]:not([disabled])`);
    assert.ok((await text(page)).includes('Điền checklist rồi bấm Hoàn thành'));
    await pick(a, 'PASS');
    assert.equal(await page.locator('[data-overall].on').count(), 0, 'còn thiếu mục thì chưa có kết quả chung');
    await pick(b, 'FAIL');
    await page.waitForSelector('[data-overall="FAIL"].on');
    await pick(b, 'PASS');
    await page.waitForSelector('[data-overall="PASS"].on');
    await page.waitForSelector('#wo-submit:not([disabled])');
    assert.ok(await noOverflow(page));
    await shot(page, 'wo-open-iphone');
    await page.click('#wo-submit');
    await toast(page, 'Đã hoàn thành');
    const w = env.rows('WorkOrders')[0];
    assert.equal(w.status, 'COMPLETED');
    assert.equal(w.overall_result, 'PASS');
    assert.equal(w.start_at, '');
    assert.ok(w.end_at);
    await page.waitForSelector('.cl-read');
    assert.equal(await page.locator('.cl-read').count(), 2);
    assert.equal(await page.locator('#wo-checklist button').count(), 0);
    await shot(page, 'wo-checklist-done-iphone');
  });
});

test('iPhone KT mất mạng: Lưu hồ sơ vào hàng chờ, danh sách hiện Hoàn thành, không lọt vào việc đang mở; có mạng tự gửi, không trùng', () => withApp(setup(), IPHONE, KT, async ({ env, page, context, eq }) => {
  await go(page, `#/repairs/new?equipment=${eq}`, '[data-done="1"]');
  await go(page, '#/work', '.group-title, .empty, .card'); // tải sẵn màn Công việc (test chặn Service Worker)
  await go(page, `#/repairs/new?equipment=${eq}`, '[data-done="1"]');
  await page.click('[data-done="1"]');
  await context.setOffline(true);
  await page.fill('#f-symptom', 'Đứt dây curoa');
  await page.click('[data-sev="LOW"]');
  await page.fill('#f-action', 'Thay dây mới');
  await page.click('#rp-done-box [data-test="PASS"]');
  await page.setInputFiles('#rp-photo', [{ name: 'a.png', mimeType: 'image/png', buffer: PNG }]);
  await page.waitForSelector('#rp-photo-list figure');
  await page.click('#fm-save');
  await page.waitForFunction(() => /#\/repairs\/[0-9a-f-]{36}$/.test(location.hash), null, { timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('.view').textContent.includes('Thay dây mới'));
  assert.ok((await text(page)).includes('Hoàn thành'));
  await go(page, '#/work', '.view');
  await page.waitForTimeout(500);
  assert.ok(!(await text(page)).includes('Đứt dây curoa'));
  assert.equal(env.rows('Repairs').length, 0);
  await context.setOffline(false);
  for (let i = 0; i < 100 && !env.rows('Repairs').length; i++) await page.waitForTimeout(150);
  for (let i = 0; i < 100 && !env.rows('Documents').length; i++) await page.waitForTimeout(150);
  await page.waitForTimeout(500);
  assert.equal(env.rows('Documents').filter((d) => d.entity_id === env.rows('Repairs')[0].repair_id).length, 1, 'ảnh đi sau hồ sơ');
  assert.equal(env.rows('Repairs').length, 1);
  assert.equal(env.rows('Repairs')[0].status, 'COMPLETED');
}));

test('web C3: ghi hồ sơ thay người làm; mốc thời gian không có Phân công; đề nghị vật tư thu gọn, mở lại phiếu không hỏi PIN', () => {
  const ctx = setup();
  const rid = uuid();
  ok(ctx.c.write('repair.report', { repair_id: rid, equipment_id: ctx.eq, symptom_vi: 'Kêu to', severity: 'HIGH' }));
  return withApp(ctx, WEB, C3, async ({ env, page, eq, ktId, c3Id }) => {
    await go(page, `#/repairs/new?equipment=${eq}&done=1`, '#f-action');
    assert.ok(await page.isVisible('#f-action'), '?done=1 mở sẵn Đã sửa xong');
    await page.fill('#f-symptom', 'Hỏng công tắc');
    await page.click('[data-sev="LOW"]');
    await page.fill('#f-action', 'Thay công tắc');
    await page.click('#rp-done-box [data-test="PASS"]');
    await page.click('#rp-done-box .fold > summary');
    await page.selectOption('#f-assignee_user_id', ktId);
    await shot(page, 'repair-form-web');
    await page.click('#fm-save');
    await toast(page, 'Đã lưu hồ sơ SC-');
    const r = env.rows('Repairs').find((x) => x.repair_id !== rid);
    assert.equal(r.assignee_user_id, ktId);
    assert.equal(r.approved_by, c3Id);
    await page.waitForSelector('#rp-reopen');
    await page.click('#rp-reopen');
    await page.fill('#rp-reason', 'Ghi nhầm máy');
    await page.click('.modal .btn.primary');
    await page.waitForFunction(() => !document.querySelector('#rp-reopen') && document.querySelector('#rp-submit'), null, { timeout: 15000 });
    assert.equal(env.rows('Repairs').find((x) => x.repair_id === r.repair_id).status, 'ASSIGNED');
    await page.waitForSelector('#rp-submit:not([disabled])');
    await go(page, `#/repairs/${rid}`, '#wm-card .fold');
    assert.ok(!(await text(page, '.timeline')).includes('Phân công'));
    assert.ok(!(await page.isVisible('#wm-req-new')));
    await page.click('#wm-card .fold > summary');
    assert.ok(await page.isVisible('#wm-req-new'), 'vẫn làm được khi cần');
    await shot(page, 'repair-open-web');
  });
});

for (const [name, opt] of [['bật duyệt', { approval: true }], ['máy chủ cũ', { old: true }]]) {
  test(`${name}: không có lựa chọn Đã sửa xong / Đã làm xong, phiếu vẫn khóa tới khi bấm Bắt đầu`, () => {
    const ctx = setup(opt);
    const rid = uuid(), wo = uuid();
    ok(ctx.c.write('repair.report', { repair_id: rid, equipment_id: ctx.eq, symptom_vi: 'Kêu to', severity: 'HIGH' }));
    ok(ctx.c.write('repair.assign', { repair_id: rid, assignee_user_id: ctx.ktId }, { expected_version: 1 }));
    ok(ctx.c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: ctx.eq, title_vi: 'Siết ốc', assignee_user_id: ctx.ktId }));
    return withApp(ctx, IPHONE, KT, async ({ page, eq }) => {
      await go(page, `#/repairs/new?equipment=${eq}&done=1`, '#f-symptom');
      assert.ok(!(await has(page, '[data-done], #rp-done-box')));
      await go(page, '#/maintenance/wo/new', '#f-title_vi');
      assert.ok(!(await has(page, '[data-done], #wo-done-box')));
      assert.ok(await page.isVisible('#f-due_date'));
      await go(page, `#/repairs/${rid}`, '#rp-start.primary');
      assert.ok(await page.isDisabled('#f-action'));
      assert.ok(!(await has(page, '#rp-submit')));
      await go(page, `#/maintenance/wo/${wo}`, '#wo-start.primary');
      assert.ok(await page.isDisabled('#f-end_at'));
      assert.ok(!(await has(page, '#wo-submit')));
      assert.equal((await text(page, '.timeline')).includes('Giao việc'), !!opt.approval);
    });
  });
}
