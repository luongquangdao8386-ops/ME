// d4.58 (Rà soát – phiên 3) phần app: C1 điều kiện gửi khớp máy chủ · C2 lưu xong mà gửi bị từ chối thì bấm lại không xung đột · C3 ô số gõ sai có báo,
// không gửi số cũ · C4 phiếu tạo trên máy không hiện hai lần · C5 sửa chữ bằng thứ tiếng kia · C6 đơn giá nhiều số lẻ · C7 dòng vật tư đã ngừng dùng
// · C8 việc con giữ người làm · C9 mốc giờ có số lẻ · C10 form kế hoạch cho cả loại không bị vẽ lại · C11 phiếu theo giờ chạy mở từ năm trước
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, addUser, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };
const WEB = { viewport: { width: 1360, height: 900 }, mobile: false };
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500)); return r; };

async function login(page, code = OWNER_CODE, pin = OWNER_PIN) {
  await page.waitForSelector('#emp', { timeout: 15000 });
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 20000 });
  await page.waitForTimeout(500);
}
const openWith = (fn, { seed = () => ({}), ...opt } = {}) => async () => {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }));
  const s = { eq, ...seed(env, c, eq) };
  const st = { down: false };
  // Mất phản hồi của sync.push khi st.down (máy chủ không nhận), các lệnh đọc vẫn chạy
  const app = await openApp({ env, ...IPHONE, fault: (req) => (st.down && req.action === 'sync.push' ? 'AS_GET' : null), ...opt });
  try {
    await login(app.page);
    await fn({ env, c, app, page: app.page, st, ...s });
  } finally { await app.close(); }
};
const go = async (page, hash, sel) => { await page.evaluate((h) => { location.hash = h; }, hash); if (sel) await page.waitForSelector(sel, { timeout: 15000 }); };
const row = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
const toastGone = (page) => page.waitForTimeout(500);
async function until(fn, what, ms = 12000) { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('hết giờ chờ: ' + what); await new Promise((r) => setTimeout(r, 120)); } }

/** Phiếu bảo trì đang làm, chỉ còn bấm Hoàn thành */
const seedWo = (env, c, eq) => {
  const id = uuid();
  ok(c.write('maintenance.wo.create', { work_order_id: id, equipment_id: eq, title_vi: 'Thay dầu', due_date: env.g.todayVN_() }));
  const t = env.g.isoVN_(new env.clock.Date());
  ok(c.write('maintenance.execute', { work_order_id: id, start_at: t, end_at: t, overall_result: 'PASS' }, { expected_version: 1 }));
  return { id };
};
/** Phiếu sửa đang xử lý, chỉ còn bấm Hoàn thành */
const seedRp = (env, c, eq) => {
  const id = uuid();
  ok(c.write('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'HIGH' }));
  const t = env.g.isoVN_(new env.clock.Date());
  ok(c.write('repair.process', { repair_id: id, repair_start_at: t, repair_end_at: t, test_run_result: 'PASS' }, { expected_version: 1 }));
  return { id };
};

/* ---------------- C1 ---------------- */

test('C1 chỉ ghi giờ hoạt động lại mà chưa ghi giờ dừng máy: nút Hoàn thành chưa sáng, có dòng nhắc (máy chủ sẽ từ chối)', openWith(async ({ page, id }) => {
  await go(page, '#/maintenance/wo/' + id, '#wo-submit');
  assert.equal(await page.isDisabled('#wo-submit'), false);
  const now = await page.inputValue('#f-end_at');
  await page.click('#wo-more > summary'); // d4.63: ô ít dùng nằm trong Thêm chi tiết
  await page.fill('#f-downtime_end_at', now);
  await page.locator('#f-downtime_end_at').blur();
  await page.waitForSelector('#wo-save:not([disabled])');
  await until(() => page.isDisabled('#wo-submit'), 'nút Hoàn thành khóa');
  assert.ok(await page.locator('[data-goto="downtime_start_at"]').count(), 'có dòng nhắc giờ dừng máy');
}, { seed: seedWo }));

/* ---------------- C2 ---------------- */

test('C2a phiếu bảo trì: lưu xong mà Hoàn thành bị từ chối → bấm lại được, không báo xung đột phiên bản', openWith(async ({ env, page, id }) => {
  await go(page, '#/maintenance/wo/' + id, '#wo-submit');
  await page.fill('#f-result', 'Đã thay dầu');
  await page.locator('#f-result').blur();
  await page.waitForSelector('#wo-save:not([disabled])');
  const real = env.g.woSubmitErrors_;
  env.g.woSubmitErrors_ = () => ({ errors: [env.g.fieldError_('end_at', 'TIME_ORDER_INVALID')], anyFail: false });
  await page.click('#wo-submit');
  await until(() => page.locator('#toast.show.err, .modal').count(), 'báo lỗi');
  env.g.woSubmitErrors_ = real;
  assert.equal(row(env, 'WorkOrders', 'work_order_id', id).result_vi, 'Đã thay dầu');
  await toastGone(page);
  await page.waitForSelector('#wo-submit:not([disabled])');
  await page.click('#wo-submit');
  await until(() => row(env, 'WorkOrders', 'work_order_id', id).status === 'COMPLETED', 'phiếu hoàn thành');
}, { seed: seedWo }));

test('C2b phiếu sửa: như trên', openWith(async ({ env, page, id }) => {
  await go(page, '#/repairs/' + id, '#rp-submit');
  await page.fill('#f-action', 'Thay phớt');
  await page.locator('#f-action').blur();
  await page.waitForSelector('#rp-save:not([disabled])');
  const real = env.g.repairSubmitErrors_;
  env.g.repairSubmitErrors_ = () => [env.g.fieldError_('repair_end_at', 'TIME_ORDER_INVALID')];
  await page.click('#rp-submit');
  await until(() => page.locator('#toast.show.err, .modal').count(), 'báo lỗi');
  env.g.repairSubmitErrors_ = real;
  assert.equal(row(env, 'Repairs', 'repair_id', id).action_vi, 'Thay phớt');
  await toastGone(page);
  await page.waitForSelector('#rp-submit:not([disabled])');
  await page.click('#rp-submit');
  await until(() => row(env, 'Repairs', 'repair_id', id).status === 'COMPLETED', 'phiếu hoàn thành');
}, { seed: seedRp }));

/* ---------------- C3 ---------------- */

test('C3 số phút công gõ sai: báo ngay ở ô, không cho Lưu / Hoàn thành kèm số cũ', openWith(async ({ env, page, id }) => {
  await go(page, '#/maintenance/wo/' + id, '#wo-submit');
  await page.click('#wo-more > summary'); // d4.63: ô ít dùng nằm trong Thêm chi tiết
  await page.fill('#f-labor_minutes', '30p');
  await page.locator('#f-labor_minutes').blur();
  await until(() => page.locator('[data-field="labor_minutes"] .ferr').evaluate((e) => !!e.textContent.trim()), 'dòng báo dưới ô');
  await page.click('#wo-submit');
  await page.waitForTimeout(900);
  assert.equal(row(env, 'WorkOrders', 'work_order_id', id).status, 'IN_PROGRESS', 'chưa gửi khi còn ô sai');
  assert.equal(await page.inputValue('#f-labor_minutes'), '30p');
  await page.fill('#f-labor_minutes', '30');
  await page.locator('#f-labor_minutes').blur();
  await page.waitForSelector('#wo-save:not([disabled])');
  await page.click('#wo-submit');
  await until(() => row(env, 'WorkOrders', 'work_order_id', id).status === 'COMPLETED', 'phiếu hoàn thành');
  assert.equal(Number(row(env, 'WorkOrders', 'work_order_id', id).labor_minutes), 30);
}, { seed: seedWo }));

/* ---------------- C4 ---------------- */

test('C4 máy chủ đã có phiếu mà mục trong hàng chờ chưa xóa (mất phản hồi): danh sách, công việc, lịch chỉ hiện một phiếu', openWith(async ({ c, page, eq, st }) => {
  st.down = true;
  const wo = uuid(), rp = uuid();
  await page.evaluate(async ({ wo, rp, eq }) => {
    const { enqueue } = await import('./js/sync.js');
    await enqueue('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Siết bu lông' }, { entity_type: 'WORK_ORDER', entity_id: wo, chain: true });
    await enqueue('repair.report', { repair_id: rp, equipment_id: eq, symptom_vi: 'Kêu to', severity: 'LOW' }, { entity_type: 'REPAIR', entity_id: rp, chain: true });
  }, { wo, rp, eq });
  ok(c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: 'Siết bu lông' }));
  ok(c.write('repair.report', { repair_id: rp, equipment_id: eq, symptom_vi: 'Kêu to', severity: 'LOW' }));
  await page.evaluate(async () => { const s = await import('./js/sync.js'); await s.pullChanges(); (await import('./js/data.js')).invalidate(); });
  await go(page, '#/repairs', '#rp-q');
  assert.equal(await page.locator(`a[href="#/repairs/${rp}"]`).count(), 1, 'Sửa chữa');
  await go(page, '#/maintenance', '#mt-q, .chips');
  await page.waitForSelector(`a[href="#/maintenance/wo/${wo}"]`);
  assert.equal(await page.locator(`a[href="#/maintenance/wo/${wo}"]`).count(), 1, 'Bảo trì');
  const n = await page.evaluate(async ({ wo, rp }) => (await (await import('./js/work.js')).workItems({})).filter((x) => x.id === wo || x.id === rp).length, { wo, rp });
  assert.equal(n, 2, 'Công việc');
}));

/* ---------------- C5 ---------------- */

test('C5a sửa phiếu báo: gõ lại bằng tiếng Trung thay chữ Việt đang hiện → màn hiện chữ mới, không còn chữ cũ', openWith(async ({ env, page, id }) => {
  await go(page, `#/repairs/${id}/edit`, '#f-symptom');
  await page.fill('#f-symptom', '电机异响');
  await page.click('#fm-save');
  await until(() => row(env, 'Repairs', 'repair_id', id).symptom_zh === '电机异响', 'lưu chữ Trung');
  assert.notEqual(row(env, 'Repairs', 'repair_id', id).symptom_vi, 'Rò dầu', 'chữ Việt cũ còn nguyên');
}, { seed: (env, c, eq) => { const id = uuid(); ok(c.write('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'HIGH' })); return { id }; } }));

test('C5b việc con, ghi chú lượng dùng: gõ lại bằng thứ tiếng kia thì thay hẳn chữ cũ; không đổi gì thì không đụng bản dịch', openWith(async ({ env, page, id, t1, u1 }) => {
  await go(page, '#/repairs/' + id, '[data-tedit]');
  await page.click('[data-tedit]');
  await page.fill('#tk-res', '已更换油封');
  await page.click('.modal [data-x="save"]');
  await page.waitForSelector('#rp-save:not([disabled])');
  await page.click('#rp-save');
  await until(() => row(env, 'RepairTasks', 'repair_task_id', t1).result_zh === '已更换油封', 'lưu kết quả việc con');
  assert.notEqual(row(env, 'RepairTasks', 'repair_task_id', t1).result_vi, 'Đang chờ phớt');
  await page.waitForSelector('[data-use-edit]');
  await page.click('[data-use-edit]');
  await page.fill('.ml-note', '旧件已坏');
  await page.click('.modal [data-x="save"]');
  await until(() => row(env, 'MaterialUsageLines', 'usage_line_id', u1).note_zh === '旧件已坏', 'lưu ghi chú');
  assert.notEqual(row(env, 'MaterialUsageLines', 'usage_line_id', u1).note_vi, 'Hỏng do mòn');
  const r = await page.evaluate(async () => {
    const { oneLangEdit } = await import('./js/form.js');
    const rec = { note_vi: 'Cũ', note_zh: '旧' };
    return [oneLangEdit('note', 'Cũ', rec), oneLangEdit('note', 'Mới', rec), oneLangEdit('note', '新', rec), oneLangEdit('note', '', rec), oneLangEdit('note', 'Mới', null), oneLangEdit('note', 'Mới', { note_vi: '', note_zh: '旧' })];
  });
  assert.deepEqual(r, [{}, { note_vi: 'Mới' }, { note_vi: '', note_zh: '新' }, { note_vi: '', note_zh: '' }, { note_vi: 'Mới' }, { note_zh: '', note_vi: 'Mới' }]);
}, { seed: (env, c, eq) => {
  const { id } = seedRp(env, c, eq);
  const t1 = uuid(), u1 = uuid(), m = uuid();
  ok(c.write('repair.process', { repair_id: id, tasks: [{ repair_task_id: t1, task_vi: 'Thay phớt', result_vi: 'Đang chờ phớt', status: 'DONE' }] }, { expected_version: 2 }));
  ok(c.write('material.create', { material_id: m, name_vi: 'Phớt', base_unit: 'cái' }));
  ok(c.write('usage.record', { work_type: 'REPAIR', work_id: id, lines: [{ usage_line_id: u1, material_id: m, actual_used_qty: 1, note_vi: 'Hỏng do mòn' }] }));
  return { id, t1, u1 };
} }));

/* ---------------- C6, C7 ---------------- */

const seedMat = (env, c, eq) => {
  const { id } = seedWo(env, c, eq);
  const m = uuid(), u1 = uuid();
  ok(c.write('material.create', { material_id: m, name_vi: 'Ốc M6', base_unit: 'cái' }));
  ok(c.write('usage.record', { work_type: 'WORK_ORDER', work_id: id, lines: [{ usage_line_id: u1, material_id: m, actual_used_qty: 8 }] }));
  ok(c.write('work.cost.edit', { work_type: 'WORK_ORDER', work_id: id, usage_costs: [{ usage_line_id: u1, manual_unit_cost: 12.3456, currency: 'VND' }] }, { expected_version: row(env, 'WorkOrders', 'work_order_id', id).record_version }));
  return { id, m, u1 };
};

test('C6 sửa chi phí công: đơn giá 12,3456 của dòng vật tư không bị làm tròn theo', openWith(async ({ env, page, id, u1 }) => {
  await go(page, '#/maintenance/wo/' + id, '#wm-cost');
  await page.click('#wm-cost');
  await page.fill('[data-c="labor_cost"]', '50000');
  await page.click('.modal [data-x="save"]');
  await until(() => Number(row(env, 'WorkOrders', 'work_order_id', id).labor_cost) === 50000, 'lưu tiền công');
  assert.equal(Number(row(env, 'MaterialUsageLines', 'usage_line_id', u1).manual_unit_cost), 12.3456);
}, { ...WEB, seed: seedMat }));

test('C7 vật tư đã ngừng dùng: sửa số lượng dòng đã ghi vẫn được, vật tư không bị trống', openWith(async ({ env, page, id, m, u1 }) => {
  await go(page, '#/maintenance/wo/' + id, '[data-use-edit]');
  await page.click('[data-use-edit]');
  assert.equal(await page.inputValue('.ml-sel'), m);
  await page.fill('[data-k="actual_used_qty"]', '9');
  await page.click('.modal [data-x="save"]');
  await until(() => Number(row(env, 'MaterialUsageLines', 'usage_line_id', u1).actual_used_qty) === 9, 'lưu số lượng');
}, { seed: (env, c, eq) => {
  const s = seedMat(env, c, eq);
  ok(c.write('material.edit', { material_id: s.m, active: false }, { expected_version: row(env, 'Materials', 'material_id', s.m).record_version }));
  return s;
} }));

/* ---------------- C8 ---------------- */

test('C8 sửa kết quả việc con khi mất mạng (không tải được danh sách người): không làm mất người đang được giao', openWith(async ({ env, app, page, id, t1, kt }) => {
  await go(page, '#/repairs/' + id, '[data-tedit]');
  await app.context.setOffline(true);
  await page.waitForTimeout(300);
  await page.click('[data-tedit]');
  assert.equal(await page.inputValue('#tk-who'), kt);
  await page.fill('#tk-res', 'Đã thay');
  await page.click('.modal [data-x="save"]');
  await page.waitForSelector('#rp-save:not([disabled])');
  await page.click('#rp-save');
  await page.waitForTimeout(500);
  await app.context.setOffline(false);
  await until(() => row(env, 'RepairTasks', 'repair_task_id', t1).result_vi === 'Đã thay', 'gửi lại khi có mạng', 25000);
  assert.equal(row(env, 'RepairTasks', 'repair_task_id', t1).assignee_user_id, kt);
}, { seed: (env, c, eq) => {
  const kt = addUser(env, 'KT7', 2, '583016', 'KY_THUAT');
  const { id } = seedRp(env, c, eq);
  const t1 = uuid();
  ok(c.write('repair.process', { repair_id: id, tasks: [{ repair_task_id: t1, task_vi: 'Thay phớt', assignee_user_id: kt }] }, { expected_version: 2 }));
  return { id, t1, kt };
} }));

/* ---------------- C9, C10 ---------------- */

test('C9 tạo kế hoạch theo giờ chạy cho cả loại: mốc "1250,5" là 1 250,5 giờ, không phải 12 505', openWith(async ({ env, page, eq }) => {
  await go(page, '#/maintenance/plans/group', '#fm-save');
  await page.fill('#f-title_vi', 'Thay dầu');
  await page.selectOption('#f-interval_type', 'OPERATING_HOURS');
  await page.fill('#f-interval_value', '500');
  await page.fill(`[data-target="${eq}"]`, '1250,5');
  await page.click('#fm-save');
  const p = await until(() => env.rows('MaintenancePlans')[0], 'tạo kế hoạch');
  assert.equal(Number(p.operating_hours_target), 1250.5);
}, WEB));

test('C10 đang nhập form kế hoạch cho cả loại, app tự gửi nháp xong: không vẽ lại form, chữ và máy đã chọn còn nguyên', openWith(async ({ env, page, eq }) => {
  await go(page, '#/maintenance/plans/group', '#fm-save');
  await page.fill('#f-title_vi', 'Bảo dưỡng quý');
  await page.click('#pg-none');
  await page.evaluate(async (eq) => {
    const { enqueue } = await import('./js/sync.js');
    const id = (await import('./js/core.js')).uuid();
    await enqueue('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Kêu', severity: 'LOW' }, { entity_type: 'REPAIR', entity_id: id, chain: true });
    document.activeElement.blur();
    window.dispatchEvent(new Event('online'));
  }, eq);
  await until(() => env.rows('Repairs').length === 1, 'gửi nháp');
  await page.waitForTimeout(1200);
  assert.equal(await page.inputValue('#f-title_vi'), 'Bảo dưỡng quý');
  assert.equal(await page.isChecked(`input[data-eq="${eq}"]`), false);
}, WEB));

/* ---------------- C11 ---------------- */

test('C11 máy đã lưu trữ: form sửa phiếu báo vẫn chọn đúng máy và lưu được; form sửa kế hoạch không để trống ô máy', openWith(async ({ env, page, id, plan, eq }) => {
  await go(page, `#/repairs/${id}/edit`, '#f-symptom');
  assert.equal(await page.inputValue('#f-equipment_id'), eq);
  await page.fill('#f-symptom', 'Rò dầu nhiều');
  await page.click('#fm-save');
  await until(() => row(env, 'Repairs', 'repair_id', id).symptom_vi === 'Rò dầu nhiều', 'lưu phiếu báo');
  await go(page, `#/maintenance/plans/${plan}/edit`, '#f-title_vi');
  assert.ok((await page.textContent('.view .form-grid > .fld:first-child > div')).trim(), 'ô máy trống');
}, { ...WEB, seed: (env, c, eq) => {
  const id = uuid(), plan = uuid();
  ok(c.write('repair.report', { repair_id: id, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'HIGH' }));
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD', interval_type: 'MONTH', interval_value: 1, anchor_date: env.g.addDaysIso_(env.g.todayVN_(), 60) }));
  const g = env.g;
  g.withWriteLock_(() => g.writeCells_('Equipment', g.findRowNums_('Equipment', 'equipment_id', eq)[0], { archived_at: g.isoVN_(new env.clock.Date()) }));
  g.dbReset_();
  return { id, plan };
} }));

/* ---------------- C12 ---------------- */

test('C12 phiếu đã dời hạn sớm hơn: trang phiếu không hiện kỳ gốc như thể là hạn kế tiếp', openWith(async ({ env, c, page, plan }) => {
  const w = env.rows('WorkOrders').find((x) => x.plan_id === plan);
  const me = env.rows('Users')[0].user_id;
  ok(c.write('maintenance.assign', { work_order_id: w.work_order_id, assignee_user_id: me, due_date: env.g.addDaysIso_(w.due_date, -1) }, { expected_version: w.record_version }));
  await page.evaluate(async () => { await (await import('./js/app.js')).syncNow({ quiet: true }); });
  await go(page, '#/maintenance/wo/' + w.work_order_id, '#wo-exec');
  assert.ok(!(await page.textContent('.view .kv-grid')).includes('Hạn kế tiếp'));
}, { seed: (env, c, eq) => { const plan = uuid(); ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD', interval_type: 'MONTH', interval_value: 1, anchor_date: env.g.addDaysIso_(env.g.todayVN_(), 5) })); return { plan }; } }));
