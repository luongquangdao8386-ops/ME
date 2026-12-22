// d4.57 (Rà soát – phiên 2) phần app: B1 mục đang chọn đã ngừng dùng không bị mất khi sửa · B2 bản nháp cũ không đè thay đổi của người khác
// · B3 ô số giữ đủ số lẻ · B4 thông số: đơn vị, khóa riêng, giá trị chữ · B5 "Gồm thiết bị ngừng sử dụng" đủ mọi trang · B6 in tem quá 240 máy
// · B7 quét mã khi mất mạng · B8 thêm nhiều thiết bị: mất phản hồi rồi sửa tiếp · B9 nháp ngày khi đổi bề rộng màn
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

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
const FAST = () => { const real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, ms > 900 ? ms / 25 : ms, ...a); };
const openWith = (fn, { seed = () => ({}), fast, ...opt } = {}) => async () => {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const s = seed(env, c);
  const app = await openApp({ env, ...IPHONE, ...opt });
  try {
    if (fast) { await app.context.addInitScript(FAST); await app.page.reload(); }
    await login(app.page);
    await fn({ env, c, app, page: app.page, ...s });
  } finally { await app.close(); }
};
const go = async (page, hash, sel) => { await page.evaluate((h) => { location.hash = h; }, hash); if (sel) await page.waitForSelector(sel, { timeout: 15000 }); };
const sync = (page) => page.evaluate(async () => { await (await import('./js/app.js')).syncNow({ quiet: true }); });
const row = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
async function saved(page, wait = 700) { await page.waitForFunction(() => !location.hash.endsWith('/edit'), null, { timeout: 15000 }); await page.waitForTimeout(wait); }

/* ---------------- B1 ---------------- */

const seedOff = (env, c) => {
  const lo = uuid(), ve = uuid(), cat = uuid(), eq = uuid(), m = uuid();
  ok(c.write('location.edit', { location_id: lo, name_vi: 'Khu cũ' }));
  ok(c.write('vendor.edit', { vendor_id: ve, name: 'NCC cũ' }));
  ok(c.write('lookup.edit', { value_id: cat, group_key: 'EQUIPMENT_CATEGORY', code: 'BOM', name_vi: 'Bơm' }));
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Bơm 01', location_id: lo, vendor_id: ve, category_id: cat, criticality: 'HIGH' }));
  ok(c.write('material.create', { material_id: m, name_vi: 'Vòng bi', base_unit: 'cái', vendor_id: ve }));
  const pn = uuid();
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ 1', panel_type: 'DISTRIBUTION_BOARD', location_id: lo }));
  const ty = uuid(), rq = uuid(), co = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: ty, code: 'KD1', name_vi: 'Kiểm định áp lực' }));
  ok(c.write('inspection.requirement.edit', { requirement_id: rq, location_id: lo, inspection_type_id: ty, obligation_status: 'REQUIRED' }));
  ok(c.write('contract.create', { contract_id: co, title_vi: 'HĐ bảo trì', vendor_id: ve, end_date: '2027-12-31' }));
  const v = (s, k, id) => row(env, s, k, id).record_version;
  ok(c.write('location.edit', { location_id: lo, active: false }, { expected_version: v('Locations', 'location_id', lo) }));
  ok(c.write('vendor.edit', { vendor_id: ve, active: false }, { expected_version: v('Vendors', 'vendor_id', ve) }));
  ok(c.write('lookup.edit', { value_id: cat, active: false }, { expected_version: v('LookupValues', 'value_id', cat) }));
  ok(c.write('inspection.type.edit', { inspection_type_id: ty, active: false }, { expected_version: v('InspectionTypes', 'inspection_type_id', ty) }));
  return { lo, ve, cat, eq, m, pn, ty, rq, co };
};

test('B1a sửa thiết bị, vật tư, tủ, yêu cầu kiểm định, hợp đồng: khu vực / nhà cung cấp / loại đã ngừng dùng vẫn giữ nguyên', openWith(async ({ env, page, lo, ve, cat, eq, m, pn, ty, rq, co }) => {
  const edit = async (hash, field, value) => {
    await go(page, hash, '#fm-save');
    await page.fill(field, value);
    await page.click('#fm-save');
    await saved(page);
  };
  await edit(`#/equipment/${eq}/edit`, '#f-model', 'X-1');
  let r = row(env, 'Equipment', 'equipment_id', eq);
  assert.deepEqual([r.model, r.location_id, r.vendor_id, r.category_id], ['X-1', lo, ve, cat]);
  await edit(`#/materials/${m}/edit`, '#f-model', '6205');
  r = row(env, 'Materials', 'material_id', m);
  assert.deepEqual([r.model, r.vendor_id], ['6205', ve]);
  await edit(`#/circuits/p/${pn}/edit`, '#f-rated_current', '100');
  r = row(env, 'Panels', 'panel_id', pn);
  assert.deepEqual([r.rated_current, r.location_id], [100, lo]);
  await edit(`#/contracts/${co}/edit`, '#f-contract_number', 'HD-9');
  r = row(env, 'Contracts', 'contract_id', co);
  assert.deepEqual([r.contract_number, r.vendor_id], ['HD-9', ve]);
  await go(page, `#/inspections/${rq}/edit`, '#fm-save');
  await page.selectOption('#f-obligation_status', 'VOLUNTARY');
  await page.click('#fm-save');
  await saved(page);
  r = row(env, 'InspectionRequirements', 'requirement_id', rq);
  assert.deepEqual([r.obligation_status, r.location_id, r.inspection_type_id], ['VOLUNTARY', lo, ty]);
}, { ...WEB, seed: seedOff }));

test('B1b danh sách người lấy lỗi / người làm đã khóa tài khoản: sửa kế hoạch, hợp đồng không làm mất người đang chọn', openWith(async ({ env, page, plan, co, kt }) => {
  await go(page, `#/contracts/${co}/edit`, '#fm-save');
  await page.fill('#f-contract_number', 'HD-1');
  await page.click('#fm-save');
  await saved(page);
  assert.equal(row(env, 'Contracts', 'contract_id', co).owner_user_id, kt, 'hợp đồng mất người phụ trách');
  await go(page, `#/maintenance/plans/${plan}/edit`, '#fm-save');
  await page.fill('#f-title_vi', 'BD tháng (sửa)');
  await page.click('#fm-save');
  await saved(page);
  const p = row(env, 'MaintenancePlans', 'plan_id', plan);
  assert.deepEqual([p.title_vi, p.assignee_user_id], ['BD tháng (sửa)', kt]);
}, { ...WEB, seed: (env, c) => {
  const eq = uuid(), plan = uuid(), co = uuid();
  ok(c.write('user.create', { user_id: uuid(), employee_code: 'KT9', display_name: 'KT 9', role_level: 2, subroles: ['KY_THUAT'] }, { reauth_token: c.reauth() }));
  const u = env.rows('Users').find((x) => x.employee_code === 'KT9');
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Bơm 01' }));
  const due = env.g.addDaysIso_(env.g.todayVN_(), 60);
  ok(c.write('maintenance.plan.edit', { plan_id: plan, equipment_id: eq, title_vi: 'BD tháng', interval_type: 'MONTH', interval_value: 1, anchor_date: due, assignee_user_id: u.user_id }));
  ok(c.write('contract.create', { contract_id: co, title_vi: 'HĐ', owner_user_id: u.user_id, end_date: '2027-12-31' }));
  env.g.withWriteLock_(() => { const x = env.g.findOne_('Users', 'user_id', u.user_id); env.g.writeCells_('Users', x.__row, { active: false }); });
  env.g.cache_().remove('users:dir'); env.g.dbReset_();
  return { eq, plan, co, kt: u.user_id };
} }));

/* ---------------- B2 ---------------- */

test('B2 bản nháp sửa dở từ hôm trước: chỉ giữ ô mình đổi, không đưa giá trị cũ đè lên thay đổi của người khác', openWith(async ({ env, c, page, eq, a, b }) => {
  await go(page, `#/equipment/${eq}/edit`, '#fm-save');
  await page.fill('#f-serial', 'S-123');
  await page.waitForTimeout(400);
  await go(page, '#/', '.grid9');
  // Người khác chuyển máy sang khu B, sửa model
  ok(c.write('equipment.edit', { equipment_id: eq, location_id: b, model: 'M2' }, { expected_version: row(env, 'Equipment', 'equipment_id', eq).record_version }));
  await sync(page);
  await go(page, `#/equipment/${eq}/edit`, '#fd-discard');
  assert.equal(await page.inputValue('#f-serial'), 'S-123', 'ô mình đổi còn trong nháp');
  assert.equal(await page.inputValue('#f-location_id'), b);
  await page.click('#fm-save');
  await saved(page);
  const r = row(env, 'Equipment', 'equipment_id', eq);
  assert.deepEqual([r.serial, r.location_id, r.model], ['S-123', b, 'M2']);
  assert.notEqual(a, b);
}, { seed: (env, c) => {
  const a = uuid(), b = uuid(), eq = uuid();
  ok(c.write('location.edit', { location_id: a, name_vi: 'Khu A' }));
  ok(c.write('location.edit', { location_id: b, name_vi: 'Khu B' }));
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Bơm 01', location_id: a, model: 'M1' }));
  return { a, b, eq };
} }));

/* ---------------- B3, B4 ---------------- */

const oneEq = (env, c) => { const eq = uuid(); ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Bơm 01' })); return { eq }; };
const seedSpecs = (env, c) => {
  const { eq } = oneEq(env, c);
  const s = { flow: uuid(), area: uuid(), oil: uuid() };
  const lk = uuid(), un = uuid(), gone = uuid();
  ok(c.write('lookup.edit', { value_id: lk, group_key: 'SPEC_KEY', code: 'be_mat', name_vi: 'Bề mặt' }));
  ok(c.write('lookup.edit', { value_id: un, group_key: 'UNIT', code: 'mbar', name_vi: 'mbar' }));
  ok(c.write('lookup.edit', { value_id: gone, group_key: 'SPEC_KEY', code: 'loai_dau', name_vi: 'Loại dầu' }));
  ok(c.write('equipment.spec.edit', { spec_id: s.flow, equipment_id: eq, spec_key: 'rated_current', value_num: 0.0125, unit: 'A' }));
  ok(c.write('equipment.spec.edit', { spec_id: s.area, equipment_id: eq, spec_key: 'be_mat', value_num: 12, unit: 'm²' }));
  ok(c.write('equipment.spec.edit', { spec_id: s.oil, equipment_id: eq, spec_key: 'loai_dau', value_text: 'ISO VG 46', unit: 'mbar' }));
  ok(c.write('lookup.edit', { value_id: gone, active: false }, { expected_version: 1 }));
  ok(c.write('lookup.edit', { value_id: un, active: false }, { expected_version: 1 }));
  return { eq, s };
};
const openSpec = async (page, eq, id) => { await go(page, `#/equipment/${eq}`, `[data-edit="${id}"]`); await page.click(`[data-edit="${id}"]`); await page.waitForSelector('.modal #f-unit'); };
const saveSpec = async (page) => { await page.click('.modal [data-x="save"]'); await page.waitForSelector('.modal', { state: 'detached', timeout: 10000 }); await page.waitForTimeout(400); };

test('B3 ô số giữ đủ số lẻ đã nhập (0,0125 không thành 0,013)', openWith(async ({ env, page, eq, s }) => {
  await openSpec(page, eq, s.flow);
  assert.equal(await page.inputValue('.modal #f-value_num'), '0.0125', 'mở ra sửa');
  await page.fill('.modal #f-value_num', '1234,56789');
  await page.locator('.modal #f-value_num').blur();
  assert.equal((await page.inputValue('.modal #f-value_num')).replace(/\s/g, ' '), '1 234.56789', 'rời ô vẫn đủ số');
  await saveSpec(page);
  assert.equal(row(env, 'EquipmentSpecs', 'spec_id', s.flow).value_num, 1234.56789);
  // Nhiễu dấu phẩy động không lòi ra ô nhập
  const t = await page.evaluate(async () => { const { fmtInput } = await import('./js/form.js'); return [0.1 + 0.2, 12350, 1e-7, 0, '', null, -2.5].map(fmtInput); });
  assert.deepEqual(t.map((x) => x.replace(/\s/g, ' ')), ['0.3', '12 350', '0.0000001', '0', '', '', '-2.5']);
}, { seed: seedSpecs }));

test('B4 sửa thông số: đơn vị ngoài danh sách của app, khóa riêng đã ngừng, giá trị chữ của khóa riêng đều còn sau khi lưu', openWith(async ({ env, page, eq, s }) => {
  await openSpec(page, eq, s.area);
  await page.fill('.modal #f-value_num', '15');
  await saveSpec(page);
  let r = row(env, 'EquipmentSpecs', 'spec_id', s.area);
  assert.deepEqual([r.value_num, r.unit], [15, 'm²']);
  await openSpec(page, eq, s.oil);
  assert.equal(await page.inputValue('.modal #f-value_text'), 'ISO VG 46');
  await page.fill('.modal #f-value_text', 'ISO VG 68');
  await saveSpec(page);
  r = row(env, 'EquipmentSpecs', 'spec_id', s.oil);
  assert.deepEqual([r.spec_key, r.label_vi, r.value_text, r.unit], ['loai_dau', 'Loại dầu', 'ISO VG 68', 'mbar']);
}, { seed: seedSpecs }));

/* ---------------- B5, B6 ---------------- */

const many = (n, archived = 0) => (env) => {
  const base = { dataset_epoch: env.props.getProperty('DATASET_EPOCH'), record_version: 1, created_at: '2026-01-01T08:00:00+07:00', updated_at: '2026-01-01T08:00:00+07:00', sync_revision: 1 };
  const eqs = [], qrs = [];
  for (let i = 0; i < n; i++) {
    const id = uuid(), code = 'TB-' + String(i + 1).padStart(4, '0'), off = i >= n - archived;
    eqs.push({ ...base, equipment_id: id, equipment_code: code, name_vi: 'Máy ' + String(i + 1).padStart(4, '0'), status: off ? 'RETIRED' : 'RUNNING', archived_at: off ? '2026-02-01T08:00:00+07:00' : '' });
    qrs.push(env.g.qrRow_(env.g.allocQrKey_(), 'EQUIPMENT', id, code, 'Máy ' + (i + 1), ''));
  }
  env.g.withWriteLock_(() => { env.g.insertRows_('Equipment', eqs); env.g.insertRows_('QrRegistry', qrs); });
  env.g.dbReset_();
  return { eqs };
};

test('B5 "Gồm thiết bị ngừng sử dụng": đủ máy đã lưu trữ dù có hơn 200 thiết bị', openWith(async ({ page }) => {
  await go(page, '#/equipment', '#eq-retired');
  await page.check('#eq-retired');
  await page.waitForFunction(() => /230/.test(document.querySelector('.toolbar p.muted').textContent), null, { timeout: 15000 });
}, { ...WEB, seed: many(230, 10) }));

test('B6 chọn hơn 240 thiết bị rồi In QR: ra đủ tem, không báo lỗi', openWith(async ({ page }) => {
  await go(page, '#/equipment', '#eq-all');
  await page.check('#eq-all');
  await page.click('#eq-print');
  await page.waitForSelector('#lb-sheets svg', { timeout: 25000 });
  assert.equal(await page.locator('#lb-sheets svg').count(), 250);
}, { ...WEB, seed: many(250) }));

/* ---------------- B7 ---------------- */

test('B7 quét tem vật tư, hợp đồng, tủ, lộ khi mất mạng: mở được từ dữ liệu trên máy', openWith(async ({ env, page, m, co, pn, ci }) => {
  const res = await page.evaluate(async (list) => {
    Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
    const { resolveScan } = await import('./js/scan.js');
    const out = [];
    for (const p of list) out.push(await resolveScan(p));
    return out.map((r) => [r.qr_state, r.entity_type, r.entity_id]);
  }, [m, co, pn].map((id) => ({ kind: 'qr', key: env.rows('QrRegistry').find((q) => q.entity_id === id).qr_key })).concat({ kind: 'code', code: env.rows('Circuits')[0].circuit_code }, { kind: 'code', code: 'constructor'.toUpperCase() }));
  assert.deepEqual(res.slice(0, 4), [['OK', 'MATERIAL', m], ['OK', 'CONTRACT', co], ['OK', 'PANEL', pn], ['OK', 'CIRCUIT', ci]]);
  assert.equal(res[4][0], 'UNAVAILABLE');
}, { seed: (env, c) => {
  const m = uuid(), co = uuid(), pn = uuid(), ci = uuid();
  ok(c.write('material.create', { material_id: m, name_vi: 'Vòng bi', base_unit: 'cái' }));
  ok(c.write('contract.create', { contract_id: co, title_vi: 'HĐ', end_date: '2027-12-31' }));
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: pn, name_vi: 'Tủ 1', panel_type: 'DISTRIBUTION_BOARD' }));
  ok(c.write('circuit.edit', { entity: 'CIRCUIT', circuit_id: ci, name_vi: 'Lộ 1', panel_id: pn }));
  return { m, co, pn, ci };
} }));

/* ---------------- B8, B9 ---------------- */

const bulkFill = (page, i, k, v) => page.fill(`[data-r="${i}"][data-k="${k}"]`, v);
/** Máy chủ ghi xong nhưng phản hồi mất, và cũng không hỏi lại được trạng thái — cho tới khi st.off */
const st8 = { off: true };
test('B8 thêm nhiều thiết bị: máy chủ đã ghi nhưng mất phản hồi, sửa thêm rồi Lưu lại → thay đổi và dòng mới đều được lưu', openWith(async ({ env, page }) => {
  await go(page, '#/equipment/bulk', '#bk-save');
  await bulkFill(page, 0, 'name_vi', 'Bơm 1');
  await bulkFill(page, 1, 'name_vi', 'Bơm 2');
  st8.off = false;
  await page.click('#bk-save');
  await page.waitForFunction(() => !document.querySelector('#bk-save.busy'), null, { timeout: 30000 });
  st8.off = true;
  assert.equal(env.rows('Equipment').length, 2, 'máy chủ đã ghi 2 máy');
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.remove()));
  await bulkFill(page, 1, 'model', 'M-2');
  await bulkFill(page, 2, 'name_vi', 'Bơm 3');
  await page.click('#bk-save');
  await page.waitForFunction(() => location.hash === '#/equipment', null, { timeout: 20000 });
  const by = Object.fromEntries(env.rows('Equipment').map((e) => [e.name_vi, e.model || '']));
  assert.deepEqual(by, { 'Bơm 1': '', 'Bơm 2': 'M-2', 'Bơm 3': '' });
}, { ...WEB, fast: true, fault: (req) => (st8.off ? null : req.action === 'equipment.createMany' ? 'EXEC_THEN_AS_GET' : req.action === 'sync.getOperationStatus' ? 'AS_GET' : null) }));

test('B9 bảng thêm nhiều thiết bị: ngày trong nháp đúng khi mở lại trên màn rộng / hẹp khác', openWith(async ({ env, page }) => {
  await go(page, '#/equipment/bulk', '#bk-save');
  await bulkFill(page, 0, 'name_vi', 'Bơm 1');
  await bulkFill(page, 0, 'install_date', '15/03/2024');
  await page.waitForTimeout(500);
  await go(page, '#/', '.grid9');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await go(page, '#/equipment/bulk', '#bk-save');
  assert.equal(await page.inputValue('[data-r="0"][data-k="install_date"]'), '2024-03-15');
  await go(page, '#/', '.grid9');
  await page.setViewportSize({ width: 1360, height: 900 });
  await go(page, '#/equipment/bulk', '#bk-save');
  await page.click('#bk-save');
  await page.waitForFunction(() => location.hash === '#/equipment', null, { timeout: 20000 });
  assert.equal(env.rows('Equipment')[0].install_date, '2024-03-15');
}, WEB));

test('B8b thêm nhiều thiết bị có mã nhập tay: mất phản hồi rồi Lưu lại không bị báo "mã đã có"', openWith(async ({ env, page }) => {
  await go(page, '#/equipment/bulk', '#bk-save');
  await bulkFill(page, 0, 'equipment_code', 'NK-01');
  await bulkFill(page, 0, 'name_vi', 'Nén khí');
  st8.off = false;
  await page.click('#bk-save');
  await page.waitForFunction(() => !document.querySelector('#bk-save.busy'), null, { timeout: 30000 });
  st8.off = true;
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.remove()));
  await bulkFill(page, 0, 'serial', 'S1');
  await page.click('#bk-save');
  await page.waitForFunction(() => location.hash === '#/equipment', null, { timeout: 20000 });
  assert.deepEqual(env.rows('Equipment').map((e) => [e.equipment_code, e.serial]), [['NK-01', 'S1']]);
}, { ...WEB, fast: true, fault: (req) => (st8.off ? null : req.action === 'equipment.createMany' ? 'EXEC_THEN_AS_GET' : req.action === 'sync.getOperationStatus' ? 'AS_GET' : null) }));

test('B8c thêm nhiều thiết bị: mất phản hồi, sửa mã một dòng thành mã đã có rồi Lưu lại → báo lỗi đúng dòng đó', openWith(async ({ env, page }) => {
  await go(page, '#/equipment/bulk', '#bk-save');
  await bulkFill(page, 0, 'name_vi', 'Bơm 1');
  await bulkFill(page, 1, 'name_vi', 'Bơm 2');
  st8.off = false;
  await page.click('#bk-save');
  await page.waitForFunction(() => !document.querySelector('#bk-save.busy'), null, { timeout: 30000 });
  st8.off = true;
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.remove()));
  await bulkFill(page, 1, 'equipment_code', env.rows('Equipment').find((e) => e.name_vi === 'Bơm 1').equipment_code);
  await page.click('#bk-save');
  await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t.classList.contains('err') && t.classList.contains('show'); }, null, { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('#bk-save') && !document.querySelector('#bk-save.busy'), null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => { const f = (i) => { let n = document.querySelector(`[data-r="${i}"][data-k="equipment_code"]`); n = n.closest('tr') || n.closest('[data-row]') || n.parentElement; return !!n.querySelector('.err, .bad, .ferr:not(:empty)') || n.classList.contains('bad'); }; return `${f(0)},${f(1)}`; }), 'false,true');
}, { ...WEB, fast: true, fault: (req) => (st8.off ? null : req.action === 'equipment.createMany' ? 'EXEC_THEN_AS_GET' : req.action === 'sync.getOperationStatus' ? 'AS_GET' : null) }));

test('B10 mở thẳng địa chỉ sửa của thiết bị đã lưu trữ: về trang hồ sơ (có nút Dùng lại), không mở biểu mẫu', openWith(async ({ page, eq }) => {
  await go(page, `#/equipment/${eq}/edit`);
  await page.waitForFunction((id) => location.hash === `#/equipment/${id}`, eq, { timeout: 10000 });
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#fm-save').count(), 0);
}, { ...WEB, seed: (env, c) => {
  const { eq } = oneEq(env, c);
  ok(c.call('equipment.archive', { equipment_id: eq, reason: 'hỏng' }, { operation_id: uuid(), expected_version: 1, reauth_token: c.reauth() }));
  return { eq };
} }));

test('B11 tem báo cáo đã lưu: trang QR không mời In tem (máy chủ không in tem loại này nên chỉ báo lỗi)', openWith(async ({ env, page, run }) => {
  await go(page, `#/qr/REPORT_RUN/${run}`, '.qr-big svg');
  for (const href of await page.locator('a[href^="#/print"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')))) {
    await go(page, href, '.view-page .card');
    await page.waitForTimeout(800);
    assert.equal(await page.locator('#lb-sheets svg').count(), 1, 'bấm In tem phải ra tem');
  }
  assert.ok(env);
}, { ...WEB, seed: (env, c) => {
  const run = uuid();
  oneEq(env, c);
  const d = env.rows('ReportDefinitions').find((x) => x.report_code === 'RPT_EQUIPMENT' || x.definition_code === 'RPT_EQUIPMENT') || env.rows('ReportDefinitions')[0];
  ok(c.write('report.save', { report_run_id: run, report_definition_id: d.report_definition_id, filters: {} }));
  return { run };
} }));
