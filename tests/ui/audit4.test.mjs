// Rà soát lượt 2026-12, phiên 4, phần app: E1 đơn giá thiết bị trong form hợp đồng · E2 xóa trống giá trị dự thảo · E3 ghi lại dịch vụ không đổi ngày
// · E4 nộp chứng nhận: ảnh hỏng, bấm hai lần, tệp quá lớn · E5 hộp phụ tải không mất chữ khi nhập sai · E6 tìm vật tư khi gắn linh kiện
// · E7 số có 3 số lẻ đang lưu không chặn Lưu, số mơ hồ phải bấm Đúng · E8 dịch vụ của hợp đồng đã kết thúc không báo quá hạn
import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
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
const openWith = (fn, { seed = () => ({}), ...opt } = {}) => async () => {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Điều hòa trung tâm' }));
  const s = { eq, ...seed(env, c, eq) };
  const app = await openApp({ env, ...IPHONE, ...opt });
  try {
    await login(app.page);
    await fn({ env, c, app, page: app.page, ...s });
  } finally { await app.close(); }
};
const go = async (page, hash, sel) => { await page.evaluate((h) => { location.hash = h; }, hash); if (sel) await page.waitForSelector(sel, { timeout: 15000 }); };
const row = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
async function until(fn, what, ms = 12000) { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('hết giờ chờ: ' + what); await new Promise((r) => setTimeout(r, 120)); } }
const toastText = (page) => page.evaluate(() => { const t = document.querySelector('#toast'); return t && t.classList.contains('show') ? t.className + '|' + t.textContent : ''; });

const seedCo = (env, c, eq) => {
  const id = uuid(), ce = uuid(), sv = uuid();
  ok(c.write('contract.create', { contract_id: id, title_vi: 'Bảo trì điều hòa', start_date: '2026-01-01', end_date: '2027-06-30', value: 5000000,
    equipment: [{ contract_equipment_id: ce, equipment_id: eq, service_vi: 'Vệ sinh', interval_type: 'MONTH', interval_value: 3, next_service_date: '2026-09-15', price: 800000 }],
    services: [{ service_id: sv, contract_equipment_id: ce, due_date: '2026-09-15' }] }));
  return { id, ce, sv };
};

/* ---------------- E1 ---------------- */

test('E1 form hợp đồng: đơn giá gõ "1.200.000" hay chữ → báo ngay, không lưu trống; gõ đúng thì lưu; xóa trống thì bỏ đơn giá', openWith(async ({ env, page, id, ce }) => {
  const price = () => row(env, 'ContractEquipment', 'contract_equipment_id', ce).price;
  const inp = '.ce-row [data-k="price"]';
  await go(page, `#/contracts/${id}/edit`, inp);
  await page.fill(inp, '1.200.000');
  await page.click('#fm-save');
  await until(() => page.evaluate(() => [...document.querySelectorAll('.ferr, .form-err')].some((e) => e.textContent.trim())), 'báo lỗi đơn giá', 5000);
  assert.equal(price(), 800000, 'chưa ghi gì');
  await page.fill(inp, '1200000');
  await page.click('#fm-save');
  await until(() => price() === 1200000, 'lưu đơn giá mới');
  await until(() => page.url().endsWith(`#/contracts/${id}`), 'về trang hợp đồng');
  await go(page, `#/contracts/${id}/edit`, inp);
  await page.fill(inp, '');
  await page.click('#fm-save');
  await until(() => price() === null || price() === '', 'xóa đơn giá');
}, { seed: seedCo, ...WEB }));

/* ---------------- E2 ---------------- */

test('E2 dự thảo gia hạn: xóa trống Giá trị → lưu là trống, không giữ số cũ', openWith(async ({ env, page, d }) => {
  await go(page, `#/contracts/${d}/edit`, '#f-value');
  await page.fill('#f-value', '');
  await page.click('#fm-save');
  await until(() => { const v = row(env, 'Contracts', 'contract_id', d).value; return v === null || v === ''; }, 'giá trị trống');
}, { seed: (env, c, eq) => { const s = seedCo(env, c, eq); const d = uuid(); ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: s.id, start_date: '2027-07-01', end_date: '2028-06-30' })); return { ...s, d }; }, ...WEB }));

/* ---------------- E3 ---------------- */

test('E3 sửa lại kết quả dịch vụ đã ghi: ngày thực hiện giữ nguyên; xóa chi phí thì bỏ chi phí', openWith(async ({ env, page, id, sv }) => {
  await go(page, `#/contracts/${id}`, `[data-rec="${sv}"]`);
  await page.click(`[data-rec="${sv}"]`);
  await page.waitForSelector('.modal #f-result');
  await page.fill('.modal #f-result', 'Đã vệ sinh, thay lọc');
  await page.fill('.modal #f-cost', '');
  await page.click('.modal [data-x="save"]');
  await until(() => row(env, 'ContractServices', 'service_id', sv).result_vi === 'Đã vệ sinh, thay lọc', 'lưu kết quả');
  const s = row(env, 'ContractServices', 'service_id', sv);
  assert.equal(String(s.performed_at).slice(0, 10), '2026-09-14');
  assert.ok(s.cost === null || s.cost === '', 'chi phí đã xóa: ' + s.cost);
}, { seed: (env, c, eq) => { const s = seedCo(env, c, eq); ok(c.write('contract.service.record', { service_id: s.sv, performed_at: '2026-09-14', result_vi: 'Đã vệ sinh', cost: 500000 }, { expected_version: 1 })); return s; } }));

/* ---------------- E4 ---------------- */

const seedReq = (env, c, eq) => {
  const type = uuid(), req = uuid();
  ok(c.write('inspection.type.edit', { inspection_type_id: type, code: 'AP_LUC', name_vi: 'Kiểm định bình chịu áp lực' }));
  ok(c.write('inspection.requirement.edit', { requirement_id: req, equipment_id: eq, inspection_type_id: type }));
  return { req };
};
function png(w = 32, h = 24, rgb = [200, 60, 40]) {
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgb, y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const fillCert = async (page, req) => {
  await go(page, `#/inspections/${req}/submit`, '#f-valid_from');
  await page.fill('#f-inspection_date', '2026-10-01');
  await page.fill('#f-valid_from', '2026-10-01');
  await page.fill('#f-valid_to', '2027-09-30');
};

test('E4a nộp chứng nhận kèm ảnh không đọc được: báo rõ, nút dùng lại được, chưa gửi gì', openWith(async ({ env, page, req }) => {
  await fillCert(page, req);
  await page.setInputFiles('input[data-att="cert"]', [{ name: 'hong.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('khong phai anh') }]);
  await page.click('#fm-save');
  const t = await until(async () => { const x = await toastText(page); return x.includes('err') && x; }, 'báo ảnh hỏng', 6000);
  assert.match(t, /hong\.jpg|ảnh/);
  await until(async () => !(await page.isDisabled('#fm-save')), 'nút bấm lại được', 3000);
  assert.equal(env.rows('Inspections').length, 0);
}, { seed: seedReq }));

test('E4b bấm nút nộp hai lần trong lúc đang thu nhỏ ảnh → chỉ một lần kiểm định', openWith(async ({ env, page, req }) => {
  await fillCert(page, req);
  await page.setInputFiles('input[data-att="cert"]', [{ name: 'cn1.png', mimeType: 'image/png', buffer: png(900, 700) }]);
  await page.evaluate(() => { const o = window.createImageBitmap; window.createImageBitmap = async (...a) => { await new Promise((r) => setTimeout(r, 700)); return o(...a); }; });
  await page.evaluate(() => { const f = document.querySelector('.view form'); f.requestSubmit(document.querySelector('#fm-save')); });
  await page.waitForTimeout(150);
  await page.evaluate(() => { const b = document.querySelector('#fm-save'); if (b) b.click(); });
  await until(() => env.rows('Documents').length >= 1, 'gửi xong');
  await page.waitForTimeout(1500);
  assert.equal(env.rows('Inspections').length, 1);
}, { seed: seedReq }));

test('E4c tệp chứng nhận quá lớn cho điện thoại: chứng nhận vẫn lưu, báo lỗi tên tệp còn trên màn (không bị "Đã lưu" che mất)', openWith(async ({ env, page, req }) => {
  await fillCert(page, req);
  await page.setInputFiles('input[data-att="cert"]', [{ name: 'to-qua.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(6 * 1024 * 1024, 32)]) }]);
  await page.click('#fm-save');
  await until(() => env.rows('Inspections').length === 1, 'chứng nhận đã lưu');
  await page.waitForFunction((h) => location.hash === h, `#/inspections/${req}`, { timeout: 12000 });
  await page.waitForTimeout(300);
  const t = await toastText(page);
  assert.match(t, /err/);
  assert.match(t, /to-qua\.pdf/);
}, { seed: seedReq }));

/* ---------------- E5 ---------------- */

const seedCi = (env, c, eq) => {
  const p = uuid(), ci = uuid();
  ok(c.write('circuit.edit', { entity: 'PANEL', panel_id: p, name_vi: 'Tủ chính', panel_type: 'MAIN_SWITCHBOARD' }));
  ok(c.write('circuit.edit', { entity: 'CIRCUIT', circuit_id: ci, panel_id: p, name_vi: 'Lộ máy nén', cable_length_m: 12.345 }));
  void eq;
  return { p, ci };
};

test('E5 thêm phụ tải: công suất gõ sai hoặc mơ hồ → hộp thoại còn nguyên chữ đã nhập, sửa rồi lưu được', openWith(async ({ env, page, eq, ci }) => {
  await go(page, `#/circuits/c/${ci}`, '[data-tab="loads"]');
  await page.click('[data-tab="loads"]');
  await page.click('#ld-add');
  await page.waitForSelector('.modal #ld-kw');
  await page.selectOption('.modal #ld-e', eq);
  await page.fill('.modal #ld-n', 'Cấp từ át số 3');
  await page.fill('.modal #ld-kw', '7,5 kW');
  await page.click('.modal .btn.primary');
  await page.waitForTimeout(600);
  assert.equal(await page.locator('.modal #ld-n').count(), 1, 'hộp thoại còn mở');
  assert.equal(await page.inputValue('.modal #ld-n'), 'Cấp từ át số 3');
  assert.ok((await page.textContent('.modal')).includes('không hợp lệ'));
  await page.fill('.modal #ld-kw', '1.250');
  await page.click('.modal .btn.primary');
  await page.waitForTimeout(600);
  assert.equal(env.rows('CircuitLoads').length, 0, 'số mơ hồ chưa xác nhận thì chưa lưu');
  await page.fill('.modal #ld-kw', '7,5');
  await page.click('.modal .btn.primary');
  await until(() => env.rows('CircuitLoads').length === 1, 'lưu phụ tải');
  const l = env.rows('CircuitLoads')[0];
  assert.equal(l.rated_load_kw, 7.5);
  assert.equal(l.note_vi, 'Cấp từ át số 3');
  assert.equal(l.equipment_id, eq);
}, { seed: seedCi, ...WEB }));

/* ---------------- E6 ---------------- */

test('E6 gắn linh kiện: gõ tìm thì danh sách rút gọn thật (iPhone không ẩn được dòng của ô chọn)', openWith(async ({ env, page, eq }) => {
  await go(page, `#/equipment/${eq}?tab=parts`, '#pt-link');
  await page.click('#pt-link');
  await page.waitForSelector('#pl-q');
  assert.equal(await page.locator('#f-material_id option').count(), 3);
  await page.fill('#pl-q', '6205');
  await until(async () => (await page.locator('#f-material_id option').count()) === 1, 'còn 1 dòng', 3000);
  await page.selectOption('#f-material_id', { index: 0 });
  await page.fill('#pl-q', '');
  await until(async () => (await page.locator('#f-material_id option').count()) === 3, 'đủ lại', 3000);
  await page.click('.modal [data-x="save"]');
  await until(() => env.rows('EquipmentParts').length === 1, 'lưu');
  assert.equal(row(env, 'Materials', 'material_id', env.rows('EquipmentParts')[0].material_id).name_vi, 'Vòng bi 6205');
}, { seed: (env, c) => { for (const n of ['Vòng bi 6204', 'Vòng bi 6205', 'Dây curoa']) ok(c.write('material.create', { material_id: uuid(), name_vi: n, base_unit: 'cái', is_equipment_component: true })); return {}; } }));

/* ---------------- E7 ---------------- */

test('E7a hồ sơ đang có số 3 chữ số lẻ (12,345 m): sửa tên rồi Lưu được ngay, không kẹt im lặng', openWith(async ({ env, page, ci }) => {
  await go(page, `#/circuits/c/${ci}/edit`, '#f-name_vi');
  await page.fill('#f-name_vi', 'Lộ máy nén số 2');
  await page.click('#fm-save');
  await until(() => row(env, 'Circuits', 'circuit_id', ci).name_vi === 'Lộ máy nén số 2', 'lưu tên', 6000);
  assert.equal(row(env, 'Circuits', 'circuit_id', ci).cable_length_m, 12.345);
}, { seed: seedCi, ...WEB }));

test('E7b giá trị hợp đồng gõ "1.250": app hiểu là 1,25 thì phải bấm Đúng mới lưu', openWith(async ({ env, page, d }) => {
  const val = () => row(env, 'Contracts', 'contract_id', d).value;
  await go(page, `#/contracts/${d}/edit`, '#f-value');
  await page.fill('#f-value', '1.250');
  await page.click('#fm-save');
  await page.waitForTimeout(1500);
  assert.equal(val(), 5000000, 'chưa xác nhận thì chưa lưu');
  assert.ok(await page.locator('.amb:not([hidden]) button').count(), 'còn nút Đúng để xác nhận');
  await page.fill('#f-value', '1250000');
  await page.click('#fm-save');
  await until(() => val() === 1250000, 'lưu số gõ lại');
}, { seed: (env, c, eq) => { const s = seedCo(env, c, eq); const d = uuid(); ok(c.write('contract.renewal.create', { contract_id: d, previous_contract_id: s.id, start_date: '2027-07-01', end_date: '2028-06-30' })); return { ...s, d }; }, ...WEB }));

/* ---------------- E8 ---------------- */

test('E8 hợp đồng đã kết thúc: dịch vụ dự kiến còn sót không nằm trong Quá hạn, Công việc hôm nay, lịch', openWith(async ({ page, sv }) => {
  const r = await page.evaluate(async () => {
    const m = await import('./js/pages/home.js');
    return (await m.calendarItems('2026-01-01', '2027-12-31')).filter((x) => x.kind === 'SERVICE').length;
  });
  assert.equal(r, 0);
  await go(page, '#/', '.grid9');
  assert.equal(await page.locator(`.view a[href*="/contracts/"], .view [data-href*="/contracts/"]`).count(), 0, 'trang chủ không còn dòng hợp đồng quá hạn');
  void sv;
}, { seed: (env, c, eq) => { const s = seedCo(env, c, eq); ok(c.write('contract.close', { contract_id: s.id, lifecycle_status: 'ENDED', closed_reason_vi: 'Đổi nhà thầu' }, { expected_version: 1, reauth_token: c.reauth() })); return s; }, ...WEB }));
