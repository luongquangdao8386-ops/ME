// Rà soát d4.43: hai người sửa cùng hồ sơ. Trước: ngoài Thiết bị / Vật tư, biểu mẫu sửa gặp VERSION_CONFLICT chỉ báo "Xung đột, cần xử lý",
// bấm Lưu lại vẫn xung đột (mắc kẹt); Thiết bị / Vật tư "Sửa tiếp" bắt gõ lại. Nay mọi biểu mẫu: hộp Bản của tôi / Bản máy chủ →
// "Sửa tiếp trên bản máy chủ" mở lại theo bản mới và điền lại đúng các ô tôi đã sửa (giữ thay đổi của người kia ở ô khác);
// "Dùng bản máy chủ" bỏ phần tôi sửa. Nút thao tác gặp xung đột → tải bản mới, mở lại màn, báo rõ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, userClient, uuid, OWNER_CODE, OWNER_PIN } from '../helpers.mjs';

const go = (page, h) => page.evaluate((x) => { location.hash = '#/__x' + Math.random(); location.hash = x; }, h);
const row = (env, s, k, id) => env.rows(s).find((x) => x[k] === id);

test('web: Tủ điện, Thiết bị, Phiếu báo sự cố — người khác lưu trước → hộp xung đột → Sửa tiếp giữ ô tôi sửa + ô người kia; Dùng bản máy chủ', async () => {
  const env = freshServer();
  const c = ownerClient(env);
  const other = userClient(env, 'U-C3', 3, '694127');
  const m = uuid(), eq = uuid(), rp = uuid();
  // d4.45 tách điện nước: biểu mẫu Đồng hồ không còn trong M&E → thử bằng biểu mẫu Tủ điện (cùng đường xử lý xung đột chung)
  assert.equal(c.write('circuit.edit', { entity: 'PANEL', panel_id: m, name_vi: 'Tủ xưởng', panel_type: 'DISTRIBUTION_BOARD' }).ok, true);
  assert.equal(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén 01' }).ok, true);
  assert.equal(c.write('repair.report', { repair_id: rp, equipment_id: eq, symptom_vi: 'Kêu to', severity: 'MEDIUM' }).ok, true);
  const app = await openApp({ env, viewport: { width: 1440, height: 900 }, mobile: false });
  const { page } = app;
  try {
    await page.fill('#emp', OWNER_CODE); await page.fill('#pin', OWNER_PIN); await page.click('#login-btn');
    await page.waitForSelector('.grid9', { timeout: 20000 });
    // Tủ điện: tôi đổi tên, người khác đổi dòng định mức
    await go(page, `#/circuits/p/${m}/edit`);
    await page.waitForSelector('#f-name_vi');
    assert.equal(c.write('circuit.edit', { entity: 'PANEL', panel_id: m, rated_current: 250 }, { expected_version: row(env, 'Panels', 'panel_id', m).record_version }).ok, true);
    await page.fill('#f-name_vi', 'Tủ xưởng A');
    await page.click('#fm-save');
    await page.waitForSelector('.modal .tbl.conflict');
    assert.match(await page.textContent('.modal'), /Tủ xưởng A/);
    await page.locator('.modal .btn.primary').click(); // Sửa tiếp trên bản máy chủ
    // biểu mẫu mở lại theo bản máy chủ (vị trí của người kia) rồi điền lại ô tôi sửa
    await page.waitForFunction(() => /giữ các ô bạn đã sửa/.test(document.querySelector('#toast').textContent));
    assert.equal(await page.inputValue('#f-rated_current'), '250');
    assert.equal(await page.inputValue('#f-name_vi'), 'Tủ xưởng A');
    await page.click('#fm-save');
    await page.waitForFunction((id) => location.hash === '#/circuits/p/' + id, m);
    const mr = row(env, 'Panels', 'panel_id', m);
    assert.equal(mr.name_vi, 'Tủ xưởng A');
    assert.equal(Number(mr.rated_current), 250);
    // Thiết bị (trước có hộp riêng, Sửa tiếp bắt gõ lại): nay điền lại
    await go(page, `#/equipment/${eq}/edit`);
    await page.waitForSelector('#f-name_vi');
    assert.equal(other.write('equipment.edit', { equipment_id: eq, model: 'GA37' }, { expected_version: row(env, 'Equipment', 'equipment_id', eq).record_version }).ok, true, 'Trưởng bộ phận sửa trước');
    await page.fill('#f-name_vi', 'Máy nén khí 01');
    await page.click('#fm-save');
    await page.waitForSelector('.modal .tbl.conflict');
    await page.locator('.modal .btn.primary').click();
    await page.waitForFunction(() => document.querySelector('#f-model') && document.querySelector('#f-model').value === 'GA37' && document.querySelector('#f-name_vi').value === 'Máy nén khí 01');
    await page.click('#fm-save');
    await page.waitForFunction((id) => location.hash === '#/equipment/' + id, eq);
    assert.equal(row(env, 'Equipment', 'equipment_id', eq).name_vi, 'Máy nén khí 01');
    assert.equal(row(env, 'Equipment', 'equipment_id', eq).model, 'GA37');
    // Phiếu báo sự cố: ô Triệu chứng không có name (id f-symptom) vẫn điền lại; Dùng bản máy chủ thì bỏ phần tôi sửa
    await go(page, `#/repairs/${rp}/edit`);
    await page.waitForSelector('#f-symptom');
    assert.equal(c.write('repair.editReport', { repair_id: rp, symptom_vi: 'Người khác sửa' }, { expected_version: row(env, 'Repairs', 'repair_id', rp).record_version }).ok, true);
    await page.fill('#f-symptom', 'Tôi sửa');
    await page.click('#fm-save');
    await page.waitForSelector('.modal .tbl.conflict');
    await page.locator('.modal .btn', { hasText: 'Dùng bản máy chủ' }).click();
    await page.waitForFunction(() => document.querySelector('#f-symptom') && document.querySelector('#f-symptom').value === 'Người khác sửa');
    assert.equal(row(env, 'Repairs', 'repair_id', rp).symptom_vi, 'Người khác sửa');
    assert.deepEqual(app.consoleErrors, []);
  } finally {
    await app.close();
  }
});
