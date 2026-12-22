// Rà soát lượt 2026-12, phiên 5, phần app: G1 số nhỏ hiện đủ chữ số (phiếu, xem trước, Excel) · G2 đổi kỳ trong lúc xem trước đang tải
// · G3 vào lại báo cáo thì hỏi máy chủ, người khác đăng nhập cùng máy không thấy số liệu của người trước · G4 kỳ mặc định theo ngày hôm nay
// · G5 rời màn khi đang in hồ sơ tháng · G6 bước cuối hồ sơ: máy chủ bận, mất phản hồi
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, userClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

/** SheetJS trong Node (không đụng module toàn cục) */
function xlsxNode() {
  const box = { console, setTimeout, clearTimeout, Uint8Array, ArrayBuffer, Buffer, TextDecoder, TextEncoder, module: undefined, exports: undefined };
  vm.runInNewContext(fs.readFileSync(new URL('../../vendor/xlsx-0.20.3.full.min.js', import.meta.url), 'utf8') + ';this.XLSX = XLSX;', box);
  return box.XLSX;
}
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
const openWith = (fn, { seed = () => ({}), user = [], ...opt } = {}) => async () => {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  ok(c.write('equipment.create', { equipment_id: eq, name_vi: 'Tủ điện tổng' }));
  const s = { eq, ...seed(env, c, eq) };
  const app = await openApp({ env, ...IPHONE, ...opt });
  try {
    await login(app.page, ...user);
    await fn({ env, c, app, page: app.page, delays: opt.delays, ...s });
  } finally { await app.close(); }
};
const go = async (page, hash, sel) => { await page.evaluate((h) => { location.hash = h; }, hash); if (sel) await page.waitForSelector(sel, { timeout: 15000 }); };
const row = (env, sheet, key, id) => env.rows(sheet).find((x) => x[key] === id);
async function until(fn, what, ms = 12000) { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('hết giờ chờ: ' + what); await new Promise((r) => setTimeout(r, 120)); } }
const isoAt = (env, m) => env.g.isoVN_(new env.clock.Date(env.clock.Date.now() + m * 60000));
const ymOf = (env) => env.g.todayVN_().slice(0, 7);

/** Phiếu bảo trì xong trong tháng này */
function doneWo(env, c, eq, title, extra = {}) {
  const wo = uuid();
  ok(c.write('maintenance.wo.create', { work_order_id: wo, equipment_id: eq, title_vi: title, ...extra }));
  const v = () => row(env, 'WorkOrders', 'work_order_id', wo).record_version;
  ok(c.write('maintenance.execute', { work_order_id: wo, start_at: isoAt(env, -60) }, { expected_version: v() }));
  const results = env.rows('WorkOrderResults').filter((r) => r.work_order_id === wo).map((r) => ({ result_id: r.result_id, measured_value: 0.00125, result_status: 'PASS' }));
  ok(c.write('maintenance.execute', { work_order_id: wo, end_at: isoAt(env, -5), overall_result: 'PASS', ...(results.length ? { results } : {}) }, { expected_version: v() }));
  ok(c.write('maintenance.submit', { work_order_id: wo }, { expected_version: v() }));
  assert.equal(row(env, 'WorkOrders', 'work_order_id', wo).status, 'COMPLETED');
  return wo;
}

/* ---------------- G1 ---------------- */

test('G1 số đo, giới hạn nhỏ hiện đủ chữ số trên phiếu (0,00125 không thành 0,001); số tính ra gọn 3 số lẻ; Excel giữ đủ và vẫn là số', openWith(async ({ page, wo }) => {
  await go(page, `#/maintenance/wo/${wo}`, '.cl-item, .cl-res, .cl-read, [data-res]');
  const t = await page.evaluate(() => document.querySelector('main').textContent);
  assert.ok(/0\.0005\s*–\s*0\.0015/.test(t), 'giới hạn: ' + (t.match(/.{30}Ω.{10}/) || [''])[0]);
  assert.equal(await page.evaluate(() => (document.querySelector('[data-mv]') || {}).value || document.querySelector('main').textContent.match(/0\.00125/)[0]), '0.00125', 'số đo');
  const r = await page.evaluate(async () => {
    const { fmtNumber } = await import('./js/core.js');
    const x = await import('./js/xlsx.js');
    const X = await x.loadXlsx();
    const ws = x.buildSheet(X, ['a'], [['A', 'A']], ['num'], [[0.00125], [10 / 3], [12.5], [7]]);
    const cells = Object.keys(ws).filter((k) => !k.startsWith('!') && ws[k].t === 'n').map((k) => [ws[k].v, ws[k].z]);
    return { n: [0.00125, 10 / 3, 0.1 + 0.2, 12350.5, -0.0004, 1e-10, 1234567].map((v) => fmtNumber(v)), two: fmtNumber(1.23456, 2), cells };
  });
  assert.deepEqual(r.n, ['0.00125', '3.333', '0.3', '12\u202F350.5', '-0.0004', '0', '1\u202F234\u202F567']);
  assert.equal(r.two, '1.23');
  assert.deepEqual(r.cells, [[0.00125, '#,##0.00000'], [10 / 3, '#,##0.0##'], [12.5, '#,##0.0##'], [7, '#,##0']]);
}, { ...IPHONE, seed: (env, c, eq) => {
  const tpl = uuid();
  ok(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Đo tiếp xúc', items: [{ label_vi: 'Điện trở tiếp xúc', result_type: 'NUMBER', unit: 'Ω', min_value: 0.0005, max_value: 0.0015, required: true }] }));
  return { wo: doneWo(env, c, eq, 'Đo điện trở', { checklist_template_id: tpl }) };
} }));

/* ---------------- G2 ---------------- */

const dG2 = { 'report.run': 0 };
test('G2 máy tính: đổi kỳ trong lúc xem trước đang tải → chạy ngay kỳ mới; kỳ cũ trả lời muộn không đè, Excel xuất đúng kỳ đang hiện', openWith(async ({ env, page, delays }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-'));
  const ym = ymOf(env);
  delays['report.run'] = 3500;
  await go(page, '#/reports', '[data-view="RPT_MAINTENANCE"]');
  await page.click('[data-view="RPT_MAINTENANCE"]');
  await page.waitForSelector('#rp-paper .spinner', { timeout: 5000 });
  await page.waitForTimeout(400);
  delays['report.run'] = 0;
  await page.fill('#f-rf-to', '02/' + ym.slice(5, 7) + '/' + ym.slice(0, 4)).catch(async () => { await page.fill('#f-rf-to', ym + '-02'); });
  await page.evaluate(() => document.querySelector('#f-rf-to').dispatchEvent(new Event('change', { bubbles: true })));
  const period = () => page.evaluate(() => (document.querySelector('#rp-paper .paper-meta') || {}).textContent || '');
  await until(async () => (await period()).includes(`– 02/${ym.slice(5, 7)}/${ym.slice(0, 4)}`), 'xem trước kỳ mới ngay trong lúc kỳ cũ còn tải', 2500);
  await page.waitForTimeout(4000); // kỳ cũ trả lời muộn
  assert.ok((await period()).includes(`– 02/${ym.slice(5, 7)}/${ym.slice(0, 4)}`), 'vẫn hiện kỳ mới');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#rp-acts [data-x="xlsx"]')]);
  const f = path.join(dir, 'a.xlsx');
  await dl.saveAs(f);
  const XLSX = xlsxNode();
  const wb = XLSX.read(fs.readFileSync(f), { type: 'buffer' });
  assert.ok(JSON.stringify(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[2]], { header: 1 })).includes(`– 02/${ym.slice(5, 7)}/${ym.slice(0, 4)}`), 'Excel đúng kỳ đang hiện');
  fs.rmSync(dir, { recursive: true, force: true });
}, { ...WEB, delays: dG2, seed: (env, c, eq) => ({ wo: doneWo(env, c, eq, 'Bảo dưỡng tháng') }) }));

/* ---------------- G3 ---------------- */

test('G3 vào lại báo cáo sau khi có phiếu mới xong → số liệu mới, không phải bản chạy lần trước; người khác đăng nhập cùng máy không thấy cột giá của người trước', openWith(async ({ env, c, page, eq, app }) => {
  const h = '#/reports/run/RPT_CONTRACTS';
  await go(page, h, '.paper');
  const cols = () => page.evaluate(() => document.querySelector('.paper-tbl, .paper').textContent);
  assert.ok(/1\s?234\s?567/.test(await cols()), 'chủ hệ thống xem được giá');
  const runs = () => app.calls.filter((a) => a === 'report.run').length;
  const n0 = runs();
  // Phiếu mới xong ở máy khác rồi quay lại báo cáo Bảo trì đã xem
  const w = '#/reports/run/RPT_MAINTENANCE';
  await go(page, w, '.paper');
  assert.equal(await page.locator('.paper-tbl tbody tr').count(), 1);
  doneWo(env, c, eq, 'Phiếu thứ hai');
  await go(page, '#/', '.grid9');
  await page.waitForTimeout(100);
  await page.evaluate(() => { const D = Date.now; Date.now = () => D() + 5 * 60000; }); // 5 phút sau
  await go(page, w, '.paper');
  await until(async () => (await page.locator('.paper-tbl tbody tr').count()) === 2, 'phiếu mới có trong báo cáo', 6000);
  assert.ok(runs() > n0 + 1);
}, { ...IPHONE, seed: (env, c, eq) => {
  const id = uuid();
  ok(c.write('contract.create', { contract_id: id, title_vi: 'Bảo trì tủ điện', start_date: '2026-01-01', end_date: '2027-06-30', value: 1234567 }));
  return { wo: doneWo(env, c, eq, 'Phiếu thứ nhất') };
} }));

/* ---------------- G4 ---------------- */

test('G4 app để mở qua ngày hôm sau: kỳ mặc định của Báo cáo tới hôm nay; kỳ tự chọn thì giữ nguyên', openWith(async ({ env, page }) => {
  await go(page, '#/reports', '#f-rf-to');
  const val = () => page.evaluate(() => document.querySelector('#f-rf-to').value);
  const a = await val();
  const shift = (d) => page.evaluate((n) => { const { session } = window.__me; session.settings = { ...session.settings, __today_offset_days: n }; }, d);
  await page.evaluate(async () => { window.__me = await import('./js/core.js'); });
  await go(page, '#/', '.grid9');
  await shift(1);
  await go(page, '#/reports', '#f-rf-to');
  const b = await val();
  assert.notEqual(b, a, 'đến ngày = hôm nay');
  // Tự chọn kỳ thì giữ
  await page.fill('#f-rf-to', a);
  await page.evaluate(() => document.querySelector('#f-rf-to').dispatchEvent(new Event('change', { bubbles: true })));
  await go(page, '#/', '.grid9');
  await shift(2);
  await go(page, '#/reports', '#f-rf-to');
  assert.equal(await val(), a, 'kỳ tự chọn');
}, IPHONE));

/* ---------------- G5, G6: hồ sơ tháng ---------------- */

const dG5 = { 'dossier.step': 2500 };
test('G5 iPhone: đang in hồ sơ tháng mà sang màn khác rồi quay lại → thấy tiến độ; in xong có nút Mở / Lưu ở màn đang mở', openWith(async ({ env, page, app }) => {
  await go(page, '#/reports/dossier', '#ds-print');
  await page.selectOption('#f-ds-ym', ymOf(env));
  await page.click('#ds-print');
  await page.waitForSelector('#ds-run', { timeout: 10000 });
  await until(() => app.calls.includes('dossier.step'), 'đã bắt đầu dựng');
  await go(page, '#/', '.grid9');
  await go(page, '#/reports/dossier', '#ds-print');
  await page.waitForSelector('#ds-run', { timeout: 1500 });
  assert.ok(await page.evaluate(() => document.querySelector('#ds-print').disabled), 'nút In báo bận');
  await page.waitForSelector('#ds-open:not([hidden])', { timeout: 20000 });
  assert.ok((await page.textContent('#ds-slot')).includes('HoSo_ME_'));
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#ds-open')]);
  assert.equal(dl.suggestedFilename(), `HoSo_ME_${ymOf(env)}.pdf`);
}, { ...IPHONE, delays: dG5, seed: (env, c, eq) => ({ wo: doneWo(env, c, eq, 'Bảo dưỡng tháng') }) }));

const dG5b = { 'dossier.finish': 2500 };
test('G5b iPhone: in xong trong lúc đang ở màn khác → mở lại màn In hồ sơ tháng có lời báo và nút Mở / Lưu', openWith(async ({ env, page, app }) => {
  await go(page, '#/reports/dossier', '#ds-print');
  await page.selectOption('#f-ds-ym', ymOf(env));
  await page.click('#ds-print');
  await until(() => app.calls.includes('dossier.finish'), 'tới bước xuất', 20000);
  await go(page, '#/', '.grid9');
  await page.waitForTimeout(3500);
  await go(page, '#/reports/dossier', '#ds-print');
  await page.waitForSelector('#ds-open:not([hidden])', { timeout: 3000 });
  assert.ok((await page.textContent('#ds-slot')).includes('HoSo_ME_'));
}, { ...IPHONE, delays: dG5b, seed: (env, c, eq) => ({ wo: doneWo(env, c, eq, 'Bảo dưỡng tháng') }) }));

test('G6 máy tính: bước cuối hồ sơ gặp máy chủ bận rồi mất phản hồi → app tự hỏi lại, tải đúng một tệp, Drive có một hồ sơ', openWith(async ({ env, page }) => {
  const keep = env.g.writeAudit_;
  let busyLeft = 1;
  env.g.writeAudit_ = (a) => { if (a.action === 'dossier.print' && busyLeft-- > 0) throw env.g.apiError_('SERVER_BUSY'); return keep(a); };
  try {
    await go(page, '#/reports/dossier', '#ds-print');
    await page.selectOption('#f-ds-ym', ymOf(env));
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.click('#ds-print')]);
    assert.equal(dl.suggestedFilename(), `HoSo_ME_${ymOf(env)}.pdf`);
    await page.waitForSelector('#ds-slot .banner.ok', { timeout: 5000 });
    await until(async () => (await page.locator('[data-ds-get]').count()) === 1, 'một hồ sơ trong danh sách');
    assert.equal(env.rows('AuditLogs').filter((l) => l.action === 'dossier.print').length, 1);
    await until(() => Object.keys(env.g.PropertiesService.getScriptProperties().getProperties()).every((k) => !k.startsWith('MEDS_')), 'việc đã dọn', 5000);
  } finally { env.g.writeAudit_ = keep; }
}, { ...WEB, fault: (req, n) => (req.action === 'dossier.finish' && n === 2 ? 'EXEC_THEN_AS_GET' : null), seed: (env, c, eq) => ({ wo: doneWo(env, c, eq, 'Bảo dưỡng tháng') }) }));

/* ---------------- G7: máy dùng chung ---------------- */

test('G7 người sau đăng nhập cùng máy mở đúng báo cáo người trước vừa xem → hỏi máy chủ theo quyền của mình, không hiện giá', openWith(async ({ page }) => {
  await go(page, '#/reports/run/RPT_CONTRACTS', '.paper');
  assert.ok(/1\s?234\s?567/.test(await page.evaluate(() => document.querySelector('.paper').textContent)), 'chủ hệ thống xem được giá');
  await go(page, '#/account', '#ac-logout');
  await page.click('#ac-logout');
  const cf = page.locator('.modal-actions .btn.primary, .modal-actions .btn.danger').last();
  if (await cf.isVisible().catch(() => false)) await cf.click();
  await login(page, 'U-KT', '583016');
  await go(page, '#/reports/run/RPT_CONTRACTS');
  await page.waitForTimeout(1500);
  assert.ok(!/1\s?234\s?567/.test(await page.evaluate(() => document.querySelector('main').textContent)), 'Kỹ thuật không thấy giá');
}, { ...IPHONE, seed: (env, c) => {
  const id = uuid();
  ok(c.write('contract.create', { contract_id: id, title_vi: 'Bảo trì tủ điện', start_date: '2026-01-01', end_date: '2027-06-30', value: 1234567 }));
  userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  return { id };
} }));
