// d4.51 M&E – Đơn giản duyệt: Settings approval_required Tắt (mặc định) — KT không được giao vẫn bắt đầu làm phiếu Nháp,
// bấm Hoàn thành/Xong là xong; không còn nhóm Chờ nghiệm thu; đề nghị vật tư lưu là Đã duyệt, vẫn sửa được (390×844 và 1440×900)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, userClient, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1440, height: 900 }, mobile: false };
const go = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
const steps = (page) => page.$$eval('.next-step', (els) => els.map((e) => e.textContent));
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function login(page, code, pin) {
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 15000 });
}

function setup() {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  assert.equal(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }).ok, true);
  userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const ktId = env.rows('Users').find((u) => u.employee_code === 'U-KT').user_id;
  // Phiếu BT ngoài kế hoạch chưa giao ai (Nháp) + sự cố chưa phân công
  const wo = uuid();
  const w = c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Siết lại bu lông chân máy' });
  assert.equal(w.ok, true, JSON.stringify(w));
  const rid = uuid();
  const r = c.write('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Máy rung mạnh', severity: 'MEDIUM' });
  assert.equal(r.ok, true, JSON.stringify(r));
  env.clock.advance(3600000);
  return { env, c, eq, ktId, wo, rid };
}

test('iPhone KT (không được giao): Công việc không có nhóm Chờ nghiệm thu; phiếu BT Nháp → Hoàn thành, sự cố Mới báo → Xong; vẫn bấm Bắt đầu được khi muốn ghi giờ', async () => {
  const { env, ktId, wo, rid } = setup();
  const app = await openApp({ env, ...IPHONE });
  try {
    const { page } = app;
    await login(page, 'U-KT', '583016');
    await page.click('.bnav-item[data-nav="work"]');
    await page.waitForSelector('.group-title');
    const wk = await page.textContent('.view');
    assert.ok(!wk.includes('Chờ nghiệm thu'), 'không còn nhóm Chờ nghiệm thu');
    // "Của tôi": việc chưa giao ai là việc chung
    assert.equal(await page.locator(`a.rec-card[href="#/maintenance/wo/${wo}"]`).count(), 1);
    assert.equal(await page.locator(`a.rec-card[href="#/repairs/${rid}"]`).count(), 1);
    // Phiếu BT
    await page.click(`a.rec-card[href="#/maintenance/wo/${wo}"]`);
    await page.waitForSelector('#wo-start', { timeout: 15000 });
    let s = await steps(page);
    assert.ok(s[0].includes('Chọn kết quả chung rồi bấm Hoàn thành'), s[0]); // d4.63: không bắt buộc bấm Bắt đầu làm
    await page.click('#wo-start');
    await page.waitForSelector('#wo-start', { state: 'detached', timeout: 15000 });
    await page.waitForSelector('#wo-submit');
    let w = env.rows('WorkOrders').find((x) => x.work_order_id === wo);
    assert.equal(w.status, 'IN_PROGRESS');
    assert.equal(w.assignee_user_id, ktId, 'người bắt đầu nhận việc');
    assert.ok((await page.textContent('#wo-submit')).includes('Hoàn thành'));
    s = await steps(page);
    assert.ok(s.some((x) => x.includes('rồi bấm Hoàn thành')), s.join(' | '));
    await page.click('[data-overall="PASS"]');
    await page.waitForSelector('[data-overall="PASS"].on');
    await page.click('#wo-end-now');
    await page.waitForSelector('#wo-submit:not([disabled])');
    assert.ok(await noOverflow(page));
    await page.screenshot({ path: path.join(SHOTS, 'approval-off-wo-iphone.png'), fullPage: true });
    await page.click('#wo-submit');
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Đã hoàn thành'), null, { timeout: 15000 });
    w = env.rows('WorkOrders').find((x) => x.work_order_id === wo);
    assert.equal(w.status, 'COMPLETED');
    assert.equal(w.approved_by, ktId);
    await page.waitForFunction(() => !document.querySelector('#wo-submit'), null, { timeout: 15000 });
    assert.ok(!(await page.textContent('.view')).includes('Chờ nghiệm thu'));
    // Sự cố
    await go(page, `#/repairs/${rid}`);
    await page.waitForSelector('#rp-start', { timeout: 15000 });
    s = await steps(page);
    assert.ok(s[0].includes('Ghi việc đã làm') && s[0].includes('rồi bấm Xong'), s[0]);
    await page.click('#rp-start');
    await page.waitForSelector('#rp-start', { state: 'detached', timeout: 15000 });
    assert.ok((await page.textContent('#rp-submit')).includes('Xong'));
    await page.click('[data-test="PASS"]');
    await page.waitForSelector('[data-test="PASS"].on');
    await page.waitForSelector('#rp-submit:not([disabled])');
    await page.click('#rp-submit');
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Đã hoàn thành'), null, { timeout: 15000 });
    const r = env.rows('Repairs').find((x) => x.repair_id === rid);
    assert.equal(r.status, 'COMPLETED');
    assert.equal(r.approved_by, ktId);
    await page.screenshot({ path: path.join(SHOTS, 'approval-off-repair-iphone.png'), fullPage: true });
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});

test('web KT: đề nghị vật tư lưu là Đã duyệt, còn nút Sửa, không có Gửi duyệt; lượng dùng Đã xác nhận vẫn sửa được', async () => {
  const { env, c, wo } = setup();
  const m = uuid();
  assert.equal(c.write('material.create', { material_id: m, name_vi: 'Bu lông M12', base_unit: 'cái', is_equipment_component: false }).ok, true);
  const kt = userClient(env, 'U-KT2', 2, '583017', 'KY_THUAT');
  assert.equal(kt.write('maintenance.execute', { work_order_id: wo, start_at: env.g.isoVN_(new env.clock.Date()) }, { expected_version: 1 }).ok, true);
  const rq = uuid();
  const r = kt.write('matreq.create', { request_id: rq, work_type: 'WORK_ORDER', work_id: wo, lines: [{ request_line_id: uuid(), material_id: m, requested_qty: 4 }] });
  assert.equal(r.ok, true, JSON.stringify(r));
  const u1 = uuid();
  assert.equal(kt.write('usage.record', { work_type: 'WORK_ORDER', work_id: wo, lines: [{ usage_line_id: u1, material_id: m, actual_used_qty: 4 }] }).ok, true);
  const app = await openApp({ env, ...WEB });
  try {
    const { page } = app;
    await login(page, 'U-KT2', '583017');
    await go(page, `#/maintenance/wo/${wo}`);
    await page.waitForSelector('#wm-card', { timeout: 15000 });
    const card = await page.textContent('#wm-card');
    assert.ok(card.includes('Đã duyệt'), 'đề nghị Đã duyệt');
    assert.ok(card.includes('Đã xác nhận'), 'lượng dùng Đã xác nhận');
    assert.equal(await page.locator(`[data-req-edit="${rq}"]`).count(), 1, 'còn nút Sửa đề nghị');
    assert.equal(await page.locator('[data-req-submit]').count(), 0, 'không có Gửi duyệt');
    assert.equal(await page.locator(`[data-use-edit="${u1}"]`).count(), 1, 'lượng dùng vẫn sửa được');
    assert.ok((await page.textContent('#wo-submit')).includes('Hoàn thành'));
    await page.screenshot({ path: path.join(SHOTS, 'approval-off-workmat-web.png'), fullPage: true });
    assert.deepEqual(app.consoleErrors, []);
  } finally { await app.close(); }
});
