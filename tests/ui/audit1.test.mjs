// d4.56 (Rà soát – phiên 1) phần app: A1 một thao tác lỗi không chặn thao tác khác · A2 đọc bộ nhớ máy lỗi không làm mất hồ sơ
// · A3 tải lại toàn bộ đứt giữa chừng · A4 mở bằng PIN lúc máy chủ chậm rồi tự nối lại + tự gửi lại · A5 đổi quyền thì màn đang mở vẽ lại
// · A6 lưu đúng lúc đang gửi · A7 đồng hồ máy chỉnh lùi, qua nửa đêm · A8 mất phản hồi khi đang có mạng: không mất chữ, không ghi trùng
// · A9 đổi người dùng giữa lượt gửi · A10 hai lượt lấy thay đổi chồng nhau · A11 ảnh chứng nhận đi sau chứng nhận · A12 sửa dịch vụ hai lần khi mất mạng
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './harness.mjs';
import { freshServer, ownerClient, userClient, addUser, fakeJpegB64, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const IPHONE = { viewport: { width: 390, height: 844 }, mobile: true };

function seeded({ wos = 1, approval = true } = {}) {
  const env = freshServer({ approval });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const eq = uuid();
  assert.equal(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy nén khí 01' }).ok, true);
  const kt = userClient(env, 'U-KT', 2, '583016', 'KY_THUAT');
  const ktId = env.rows('Users').find((u) => u.employee_code === 'U-KT').user_id;
  const tpl = uuid();
  assert.equal(c.write('maintenance.checklist.edit', { template_id: tpl, template_name_vi: 'Bảo dưỡng', items: [{ label_vi: 'Kiểm tra dầu', result_type: 'PASS_FAIL', required: true }, { label_vi: 'Tiếng ồn', result_type: 'TEXT' }] }).ok, true);
  const ids = [];
  for (let i = 0; i < wos; i++) {
    const id = uuid();
    const r = c.write('maintenance.wo.create', { work_order_id: id, equipment_id: eq, title_vi: 'Phiếu ' + (i + 1), due_date: env.g.todayVN_(), checklist_template_id: tpl, assignee_user_id: ktId });
    assert.equal(r.ok, true, JSON.stringify(r.errors));
    ids.push(id);
  }
  return { env, c, kt, ktId, eq, ids };
}
async function login(page, code = 'U-KT', pin = '583016') {
  await page.waitForSelector('#emp', { timeout: 15000 });
  await page.fill('#emp', code);
  await page.fill('#pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('.grid9', { timeout: 20000 });
  await page.waitForTimeout(600);
}
async function until(page, fn, arg, timeout = 15000) {
  const t0 = Date.now();
  for (;;) {
    if (await page.evaluate(fn, arg)) return;
    if (Date.now() - t0 > timeout) throw new Error('until: hết giờ chờ');
    await page.waitForTimeout(150);
  }
}
/** Mọi chờ dài của app (thử lại 2–10 giây, hết giờ 30–55 giây) rút còn 1/25 để thử mất mạng lâu */
const FAST = () => { const real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, ms > 900 ? ms / 25 : ms, ...a); };
const openWith = async (fn, { user, fast, ...opt } = {}, seed = {}) => {
  const s = seeded(seed);
  const app = await openApp({ env: s.env, ...IPHONE, ...opt });
  try {
    if (fast) { await app.context.addInitScript(FAST); await app.page.reload(); }
    await login(app.page, ...(user || []));
    await fn({ ...s, app, page: app.page });
  } finally { await app.close(); }
};
const exec = (page, ids, opt = {}) => page.evaluate(async ({ ids, opt }) => {
  const { queueWork, mergeExecPayload } = await import('./js/work.js');
  const { byId } = await import('./js/data.js');
  for (const id of ids) {
    const w = await byId('WORK_ORDER', id);
    await queueWork('maintenance.execute', { work_order_id: id, ...(opt.fields || { start_at: w.created_at }) }, { entity_type: 'WORK_ORDER', entity_id: id, expected_version: opt.v ?? Number(w.record_version), chain: true, merge: mergeExecPayload });
  }
}, { ids, opt });
const sync = (page) => page.evaluate(async () => { const r = await (await import('./js/app.js')).syncNow({ quiet: true }); return { ok: r.ok, code: r.code }; });
const queued = (page) => page.evaluate(async () => (await (await import('./js/sync.js')).queueItems()).map((o) => ({ a: o.action, id: o.entity_id, state: o.state, code: o.last_code })));
const count = (page, type) => page.evaluate(async (t) => (await (await import('./js/sync.js')).getRecords(t)).length, type);
const wo = (env, id) => env.rows('WorkOrders').find((x) => x.work_order_id === id);

test('A1 một phiếu bị lỗi máy chủ lặp lại: các phiếu sau vẫn được gửi; ảnh của phiếu lỗi chờ phiếu', () => openWith(async ({ env, ids, page }) => {
  const bad = ids[0];
  const real = env.g.executeWrite_;
  env.g.executeWrite_ = (ctx, o) => { if ((ctx.req.payload || {}).work_order_id === bad) throw new Error('hỏng'); return real(ctx, o); };
  await exec(page, ids.slice(0, 1));
  await page.evaluate(async ({ id, b64 }) => { const d = crypto.randomUUID(); await (await import('./js/work.js')).queueWork('doc.upload', { document_id: d, entity_type: 'WORK_ORDER', entity_id: id, kind: 'PHOTO_SITE', mime_type: 'image/jpeg', content_b64: b64 }, { entity_type: 'DOCUMENT', entity_id: d, expected_version: 0, parent_id: id, chain: false }); }, { id: bad, b64: fakeJpegB64() });
  await exec(page, ids.slice(1));
  await sync(page);
  assert.deepEqual(ids.slice(1).map((id) => wo(env, id).status), ['IN_PROGRESS', 'IN_PROGRESS'], 'phiếu sau bị chặn');
  assert.deepEqual((await queued(page)).map((o) => [o.a, o.state]), [['maintenance.execute', 'UNKNOWN'], ['doc.upload', 'QUEUED']]);
  env.g.executeWrite_ = real;
  await sync(page);
  assert.deepEqual(await queued(page), []);
  assert.equal(wo(env, bad).status, 'IN_PROGRESS');
  assert.equal(env.rows('Documents').length, 1);
}, {}, { wos: 3 }));

test('A2 đọc bộ nhớ máy lỗi lúc lấy thay đổi: không ghi đè mất hồ sơ, lần sau lấy lại đủ', () => openWith(async ({ c, eq, page }) => {
  for (let i = 0; i < 3; i++) c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Bơm ' + i });
  await sync(page);
  assert.equal(await count(page, 'EQUIPMENT'), 4);
  assert.equal(c.write('equipment.edit', { equipment_id: eq, name_vi: 'Tên mới' }, { expected_version: 1 }).ok, true);
  await page.evaluate(() => {
    const p = IDBObjectStore.prototype, real = p.get;
    window.__fix = () => { p.get = real; };
    p.get = function (k) { if (k === 'EQUIPMENT') throw new DOMException('Connection to Indexed Database server lost', 'UnknownError'); return real.call(this, k); };
  });
  const r = await sync(page).catch(() => null);
  await page.evaluate(() => window.__fix());
  assert.equal(await count(page, 'EQUIPMENT'), 4, 'mất danh sách thiết bị trên máy');
  assert.equal(r && r.ok, false, 'lỗi bộ nhớ mà báo đã đồng bộ');
  await sync(page);
  const name = await page.evaluate(async (id) => (await (await import('./js/sync.js')).getRecords('EQUIPMENT')).find((x) => x.equipment_id === id).name_vi, eq);
  assert.equal(name, 'Tên mới');
}));

test('A3 tải lại toàn bộ đứt lúc đang ghi vào máy: dữ liệu cũ còn nguyên', () => openWith(async ({ page }) => {
  await page.evaluate(async () => {
    const p = IDBObjectStore.prototype, real = p.put;
    p.put = function (v, k) { if (k === 'WORK_ORDER') throw new DOMException('hết chỗ', 'QuotaExceededError'); return real.call(this, v, k); };
    try { await (await import('./js/sync.js')).bootstrap(); } catch (e) { /* bộ nhớ máy lỗi */ }
    p.put = real;
  });
  assert.equal(await count(page, 'WORK_ORDER'), 1);
  assert.equal(await count(page, 'EQUIPMENT'), 1);
}));

test('A4 mở bằng PIN lúc máy chủ không tới được rồi mạng tốt lại (điện thoại vẫn báo có mạng): phiếu chờ tự gửi', () => openWith(async ({ env, ids, app, page }) => {
  await page.evaluate(async () => { (await import('./js/app.js')).app.offline = true; });
  await exec(page, ids);
  await app.context.clock.setFixedTime(new Date(Date.now() + 180000));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await until(page, async () => !(await (await import('./js/sync.js')).queueItems()).length, null, 8000);
  assert.equal(wo(env, ids[0]).status, 'IN_PROGRESS');
  assert.equal(await page.evaluate(async () => (await import('./js/app.js')).app.offline), false);
}));

test('A4b gửi lỗi mạng lúc app đang mở: mỗi phút tự gửi lại; đang gõ thì để yên', () => openWith(async ({ env, ids, page, app }) => {
  await exec(page, ids);
  const tick = () => page.evaluate(async () => (await import('./js/app.js')).retryQueued());
  const from = app.calls.length;
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'go'; document.body.append(i); i.focus(); });
  await tick();
  assert.ok(!app.calls.slice(from).includes('sync.push'));
  await page.evaluate(() => document.getElementById('go').remove());
  await tick();
  assert.deepEqual(await queued(page), []);
  assert.equal(wo(env, ids[0]).status, 'IN_PROGRESS');
}));

test('A5 quyền vừa đổi lúc app đang mở: quay lại app thì màn danh sách vẽ lại ngay theo dữ liệu mới', () => openWith(async ({ env, c, app, page }) => {
  await page.evaluate(() => { location.hash = '#/equipment'; });
  await page.waitForFunction(() => /Máy nén khí 01/.test(document.querySelector('.view').textContent));
  await page.evaluate(() => { location.hash = '#/work'; });
  await page.waitForFunction(() => /Phiếu 1/.test(document.querySelector('.view').textContent));
  const v = wo(env, env.rows('WorkOrders')[0].work_order_id);
  assert.equal(c.write('maintenance.cancel', { work_order_id: v.work_order_id, reason: 'thử' }, { expected_version: v.record_version, reauth_token: c.reauth() }).ok, true);
  await app.context.clock.setFixedTime(new Date(Date.now() + 180000));
  await page.evaluate(async () => { const S = await import('./js/sync.js'); const b = await S.getMeta('bootstrap'); b.permissions.perm_version = 'cũ'; await S.setMeta('bootstrap', b); window.dispatchEvent(new Event('focus')); });
  await until(page, () => !/Phiếu 1/.test(document.querySelector('.view').textContent), null, 8000);
}));

test('A6 lưu thêm đúng lúc mục trước bắt đầu gửi: máy chủ có đủ cả hai lần, không mất sửa', () => openWith(async ({ env, ids, page }) => {
  for (let k = 0; k < ids.length; k++) {
    const id = ids[k];
    await exec(page, [id]);
    await page.evaluate(async ({ k, id }) => {
      const S = await import('./js/sync.js');
      const { queueWork, mergeExecPayload } = await import('./js/work.js');
      const { byId } = await import('./js/data.js');
      const w = await byId('WORK_ORDER', id);
      const f = S.flushQueue();
      for (let i = 0; i < k * 3; i++) await new Promise((r) => (k % 2 ? setTimeout(r, 0) : queueMicrotask(r)));
      const e = queueWork('maintenance.execute', { work_order_id: id, downtime_note: 'mới' }, { entity_type: 'WORK_ORDER', entity_id: id, expected_version: Number(w.record_version), chain: true, merge: mergeExecPayload });
      await Promise.all([f, e]);
      await S.flushQueue();
    }, { k, id });
    assert.deepEqual([wo(env, id).status, wo(env, id).downtime_note], ['IN_PROGRESS', 'mới'], 'lần ' + k);
  }
  assert.deepEqual(await queued(page), []);
}, {}, { wos: 8 }));

test('A6b phiếu đang mở, mục trước gửi xong ở nền rồi lưu tiếp: không tự xung đột với mình', () => openWith(async ({ env, ids, page }) => {
  await exec(page, ids, { v: 1 });
  await page.evaluate(async () => (await import('./js/sync.js')).flushQueue());
  // Màn phiếu còn giữ bản cũ (phiên bản 1) — lưu tiếp lúc mất sóng
  await exec(page, ids, { v: 1, fields: { downtime_note: 'lần hai' } });
  await sync(page);
  assert.deepEqual(await queued(page), []);
  assert.equal(wo(env, ids[0]).downtime_note, 'lần hai');
}));

test('A7 đồng hồ điện thoại bị chỉnh lùi giữa lúc báo sự cố và ảnh: ảnh vẫn đi sau phiếu', () => openWith(async ({ env, app, eq, page }) => {
  const put = (a, p, o) => page.evaluate(async ({ a, p, o }) => { await (await import('./js/work.js')).queueWork(a, p, o); }, { a, p, o });
  const rid = uuid(), did = uuid();
  await put('repair.report', { repair_id: rid, equipment_id: eq, symptom_vi: 'Rò dầu', severity: 'HIGH' }, { entity_type: 'REPAIR', entity_id: rid, expected_version: 0 });
  await app.context.clock.setFixedTime(new Date(Date.now() - 600000));
  await put('doc.upload', { document_id: did, entity_type: 'REPAIR', entity_id: rid, kind: 'PHOTO_SITE', mime_type: 'image/jpeg', content_b64: fakeJpegB64() }, { entity_type: 'DOCUMENT', entity_id: did, expected_version: 0, parent_id: rid, chain: false });
  await sync(page);
  assert.deepEqual(await queued(page), []);
  assert.equal(env.rows('Documents').length, 1);
}));

test('A7b đồng bộ lúc vừa qua nửa đêm, máy chủ còn 23:59: điện thoại không bị giữ ở "hôm qua"', () => openWith(async ({ app, env, page }) => {
  const day = env.g.todayVN_();
  env.clock.offset += Date.parse(day + 'T23:59:00+07:00') - env.g.now_().getTime();
  await app.context.clock.setFixedTime(new Date(Date.parse(day + 'T23:59:00+07:00') + 120000));
  const off = await page.evaluate(async () => {
    const r = await (await import('./js/sync.js')).pullChanges();
    return [r.ok, (await import('./js/core.js')).session.settings.__today_offset_days];
  });
  assert.deepEqual(off, [true, 0]);
}));

/** Máy chủ đã ghi nhưng mọi phản hồi mất tới khi __net bật lại */
const lossy = (st, acts) => (req) => {
  if (!st.down) return null;
  if (acts.includes(req.action)) return st.write === false ? 'AS_GET' : 'EXEC_THEN_AS_GET';
  return 'AS_GET';
};

test('A8 báo sự cố kèm ảnh, máy chủ đã ghi mà mất hết phản hồi: phiếu và ảnh vào hàng chờ, có mạng tự gửi — đúng một phiếu, một ảnh', async () => {
  const st = { down: false };
  await openWith(async ({ env, eq, page }) => {
    await page.evaluate((id) => { location.hash = '#/repairs/new?equipment=' + id; }, eq);
    await page.waitForSelector('#rp-photo', { state: 'attached' });
    const jpg = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 40, 40); return c.toDataURL('image/jpeg').split(',')[1]; });
    await page.setInputFiles('#rp-photo', { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
    await page.fill('#f-symptom', 'Rò dầu ở đầu nén');
    await page.locator('[data-sev="HIGH"], input[name="severity"][value="HIGH"]').first().click();
    st.down = true;
    await page.click('#fm-save');
    await page.waitForFunction(() => /^#\/repairs\/[0-9a-f-]{36}/.test(location.hash), null, { timeout: 30000 });
    assert.equal((await queued(page)).length, 2);
    st.down = false;
    await sync(page);
    assert.deepEqual(await queued(page), []);
    assert.equal(env.rows('Repairs').length, 1);
    assert.equal(env.rows('Documents').length, 1);
  }, { fast: true, fault: lossy(st, ['repair.report', 'doc.upload']) });
});

test('A8b thêm thiết bị, mất hết phản hồi rồi bấm Lưu lại: chỉ một thiết bị, mở đúng hồ sơ', async () => {
  const st = { down: false };
  await openWith(async ({ env, page }) => {
    await page.evaluate(() => { location.hash = '#/equipment/new'; });
    await page.waitForSelector('#f-name_vi');
    await page.fill('#f-name_vi', 'Bơm nước số 9');
    st.down = true;
    await page.click('#fm-save');
    await page.waitForFunction(() => document.querySelector('#fm-save') && document.querySelector('#fm-save').disabled);
    await page.waitForFunction(() => !document.querySelector('#fm-save').disabled, null, { timeout: 30000 });
    st.down = false;
    await page.click('#fm-save');
    await page.waitForFunction(() => /^#\/equipment\/[0-9a-f-]{36}$/.test(location.hash), null, { timeout: 30000 });
    const mine = env.rows('Equipment').filter((e) => e.name_vi === 'Bơm nước số 9');
    assert.equal(mine.length, 1, 'ghi trùng thiết bị');
    assert.equal(await page.evaluate(() => location.hash), '#/equipment/' + mine[0].equipment_id);
  }, { fast: true, user: [OWNER_CODE, OWNER_PIN], fault: lossy(st, ['equipment.create']) });
});

test('A8d hai thiết bị vừa thêm, cùng một nội dung kế hoạch: lần trước mất phản hồi thì lần sau vẫn ghi đúng thiết bị kia', async () => {
  const st = { down: false };
  await openWith(async ({ env, page }) => {
    const write = (action, p) => page.evaluate(async ({ action, p }) => { const r = await (await import('./js/form.js')).writeOnline(action, p); return { ok: r.ok, code: r.code, p }; }, { action, p });
    const ids = await page.evaluate(async () => { const { uuid } = await import('./js/core.js'); return [uuid(), uuid()]; });
    for (const [i, id] of ids.entries()) assert.equal((await write('equipment.create', { equipment_id: id, name_vi: 'Quạt ' + i })).ok, true);
    const plan = async (eq) => page.evaluate(async (eq) => {
      const { uuid } = await import('./js/core.js');
      const p = { repair_id: uuid(), equipment_id: eq, symptom_vi: 'Kêu to', severity: 'LOW' };
      const r = await (await import('./js/form.js')).writeOnline('repair.report', p); return { ok: r.ok, eq: p.equipment_id };
    }, eq);
    st.down = true;
    assert.equal((await plan(ids[0])).ok, false);
    st.down = false;
    assert.deepEqual(await plan(ids[1]), { ok: true, eq: ids[1] });
    assert.deepEqual(env.rows('Repairs').map((r) => r.equipment_id).sort(), [...ids].sort());
  }, { fast: true, user: [OWNER_CODE, OWNER_PIN], fault: lossy(st, ['repair.report']) });
});

test('A8e lập hợp đồng, lưu báo cáo mà mất phản hồi rồi bấm lại: đúng một hồ sơ, mở đúng hồ sơ đó', async () => {
  const st = { down: false };
  await openWith(async ({ env, page }) => {
    const twice = async (btn, re) => {
      st.down = true;
      await page.click(btn);
      await page.waitForFunction((b) => document.querySelector(b).disabled, btn);
      await page.waitForFunction((b) => !document.querySelector(b).disabled, btn, { timeout: 30000 });
      st.down = false;
      await page.click(btn);
      await page.waitForFunction((x) => new RegExp(x).test(location.hash), re, { timeout: 30000 });
      return page.evaluate(() => location.hash.split('/').pop());
    };
    await page.evaluate(() => { location.hash = '#/contracts/new'; });
    await page.waitForSelector('#f-title_vi');
    await page.fill('#f-title_vi', 'Bảo trì điều hòa'); await page.fill('#f-start_date', '2026-01-01'); await page.fill('#f-end_date', '2027-12-31');
    const id = await twice('#fm-save', '^#/contracts/[0-9a-f-]{36}$');
    assert.deepEqual(env.rows('Contracts').map((x) => x.contract_id), [id]);
    await page.evaluate(() => { location.hash = '#/reports/run/RPT_EQUIPMENT'; });
    await page.waitForSelector('#rp-save');
    const rid = await twice('#rp-save', '^#/reports/saved/[0-9a-f-]{36}$');
    assert.deepEqual(env.rows('ReportRuns').map((x) => x.report_run_id), [rid]);
  }, { fast: true, user: [OWNER_CODE, OWNER_PIN], fault: lossy(st, ['contract.create', 'report.save']) });
});

test('A8f tải bản vẽ tủ điện mà mất phản hồi, chọn lại đúng tệp đó: không thành hai bản vẽ', async () => {
  const st = { down: false };
  await openWith(async ({ env, c, page }) => {
    const pid = uuid();
    const r = c.write('circuit.edit', { entity: 'PANEL', panel_id: pid, name_vi: 'Tủ tổng', panel_type: 'DISTRIBUTION_BOARD' });
    assert.equal(r.ok, true, JSON.stringify(r.errors));
    const up = () => page.evaluate(async (id) => {
      const { uploadDoc } = await import('./js/media.js');
      const x = await uploadDoc({ action: 'circuit.drawing.upload', entity_type: 'PANEL', entity_id: id, kind: 'DRAWING', blob: new Blob(['%PDF-1.4\n%âã\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'], { type: 'application/pdf' }), mime: 'application/pdf', title_vi: 'Sơ đồ', title_zh: '' });
      return [x.ok, x.code];
    }, pid);
    st.down = true;
    assert.equal((await up())[0], false);
    st.down = false;
    assert.equal((await up())[0], true);
    assert.equal(env.rows('Documents').length, 1);
  }, { fast: true, user: [OWNER_CODE, OWNER_PIN], fault: lossy(st, ['circuit.drawing.upload']) });
});

test('A8c ghi giờ chạy máy lúc sóng chập chờn: số đã nhập không mất, có mạng gửi đúng một lần', async () => {
  const st = { down: false, write: false };
  await openWith(async ({ env, eq, page }) => {
    await page.evaluate((id) => { location.hash = '#/equipment/' + id; }, eq);
    await page.waitForFunction(() => /Máy nén khí 01/.test(document.querySelector('.view').textContent));
    await page.evaluate(async (id) => { const m = await import('./js/pages/maintenance.js'); window.__done = m.hoursDialog(id); }, eq);
    await page.fill('#hr-val', '1250');
    st.down = true;
    await page.click('.modal [data-x="save"]');
    await page.waitForFunction(() => !document.querySelector('.modal'), null, { timeout: 30000 });
    assert.deepEqual((await queued(page)).map((o) => o.a), ['maintenance.hours.record']);
    st.down = false;
    await sync(page);
    assert.equal(env.rows('OperatingReadings').length, 1);
  }, { fast: true, fault: lossy(st, ['maintenance.hours.record']) });
});

test('A9 đổi người dùng giữa lúc hàng chờ đang gửi: thao tác của người trước không gửi dưới tên người sau', () => openWith(async ({ env, ids, page, app }) => {
  addUser(env, 'U-KT2', 2, '583922', 'KY_THUAT');
  const b = userClient(env, 'U-KT3', 2, '583923', 'KY_THUAT');
  await exec(page, ids);
  await page.evaluate(async ({ token, user }) => {
    const { session } = await import('./js/core.js');
    const S = await import('./js/sync.js');
    let n = 0;
    const p = S.flushQueue(() => { if (++n === 1) setTimeout(() => { session.token = token; session.user = user; }, 0); });
    await p;
  }, { token: b.token, user: { user_id: env.rows('Users').find((u) => u.employee_code === 'U-KT3').user_id, employee_code: 'U-KT3', role_level: 2 } });
  assert.equal(app.calls.filter((a) => a === 'sync.push').length, 1, 'gửi tiếp hàng chờ của người trước bằng phiên người sau');
  assert.equal((await queued(page)).filter((o) => o.state === 'QUEUED').length, ids.length - 1);
}, {}, { wos: 3 }));

test('A10 hai lượt lấy thay đổi chồng nhau (vừa lưu vừa tự đồng bộ): bản cũ không đè bản mới', async () => {
  const st = { hold: null };
  await openWith(async ({ c, eq, page }) => {
    assert.equal(c.write('equipment.edit', { equipment_id: eq, name_vi: 'Tên 2' }, { expected_version: 1 }).ok, true);
    const p = page.evaluate(async () => { const S = await import('./js/sync.js'); const real = window.fetch; let n = 0;
      window.fetch = async (...a) => { const r = await real(...a); const t = await r.text(); if (/sync\.changes/.test(a[1].body) && ++n === 1) { window.__first = 1; await new Promise((res) => { window.__go = res; }); } return new Response(t, { status: 200 }); };
      const one = S.pullChanges(); while (!window.__first) await new Promise((r) => setTimeout(r, 20));
      window.__ready = 1; while (!window.__edited) await new Promise((r) => setTimeout(r, 20));
      const two = S.pullChanges(); await new Promise((r) => setTimeout(r, 700)); window.__go(); await Promise.all([one, two]); window.fetch = real; });
    await page.waitForFunction(() => window.__ready);
    assert.equal(c.write('equipment.edit', { equipment_id: eq, name_vi: 'Tên 3' }, { expected_version: 2 }).ok, true);
    await page.evaluate(() => { window.__edited = 1; });
    await p;
    const cur = await page.evaluate(async (id) => (await (await import('./js/sync.js')).getRecords('EQUIPMENT')).find((x) => x.equipment_id === id).name_vi, eq);
    const after = await page.evaluate(async (id) => { const S = await import('./js/sync.js'); await S.pullChanges(); return (await S.getRecords('EQUIPMENT')).find((x) => x.equipment_id === id).name_vi; }, eq);
    assert.deepEqual([cur, after], ['Tên 3', 'Tên 3']);
  }, { fault: () => st.hold });
});

test('A11 nộp chứng nhận kèm ảnh lúc mất mạng, chứng nhận bị từ chối: ảnh chờ theo, không gửi lẻ', () => openWith(async ({ env, c, eq, page, app }) => {
  const ty = uuid(), rq = uuid();
  const r1 = c.write('inspection.type.edit', { inspection_type_id: ty, code: 'KD1', name_vi: 'Kiểm định áp lực', name_zh: '压力检定' });
  assert.equal(r1.ok, true, JSON.stringify(r1));
  const r2 = c.write('inspection.requirement.edit', { requirement_id: rq, equipment_id: eq, inspection_type_id: ty });
  assert.equal(r2.ok, true, JSON.stringify(r2));
  await sync(page);
  await page.evaluate((id) => { location.hash = `#/inspections/${id}/submit`; }, rq);
  await page.waitForSelector('#f-valid_from');
  await page.fill('#f-valid_from', '2026-01-01'); await page.fill('#f-valid_to', '2027-01-01');
  const jpg = await page.evaluate(() => { const cv = document.createElement('canvas'); cv.width = 80; cv.height = 60; cv.getContext('2d').fillRect(0, 0, 40, 40); return cv.toDataURL('image/jpeg').split(',')[1]; });
  await page.setInputFiles('[data-att="cert"]', { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  await app.context.setOffline(true);
  await page.click('#fm-save');
  await until(page, async () => (await (await import('./js/sync.js')).queueItems()).length === 2);
  const real = env.g.HANDLERS_['inspection.submit'];
  env.g.HANDLERS_['inspection.submit'] = () => { throw env.g.validationError_([env.g.fieldError_('valid_to', 'INVALID_DATE')]); };
  await app.context.setOffline(false);
  await sync(page);
  assert.deepEqual((await queued(page)).map((o) => [o.a, o.state]), [['inspection.submit', 'REJECTED'], ['doc.upload', 'QUEUED']]);
  env.g.HANDLERS_['inspection.submit'] = real;
}, { user: [OWNER_CODE, OWNER_PIN] }));

test('A12 ghi dịch vụ hợp đồng hai lần liền lúc mất mạng: lần sau thay lần trước, không tự xung đột', () => openWith(async ({ env, c, eq, page, app }) => {
  const cid = uuid(), ce = uuid(), sid = uuid(), vid = uuid();
  assert.equal(c.write('vendor.edit', { vendor_id: vid, name: 'NCC A' }).ok, true);
  const day = env.g.todayVN_();
  const r = c.write('contract.create', { contract_id: cid, title_vi: 'Bảo trì thang máy', vendor_id: vid, contract_number: 'HD-1', start_date: day, end_date: env.g.addDaysIso_ ? env.g.addDaysIso_(day, 300) : '2027-10-01', equipment: [{ contract_equipment_id: ce, equipment_id: eq, interval_type: 'MONTH', interval_value: 1 }], services: [{ service_id: sid, contract_equipment_id: ce, due_date: day }] });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  await sync(page);
  await page.evaluate((id) => { location.hash = '#/contracts/' + id; }, cid);
  await page.waitForFunction(() => /Bảo trì thang máy/.test(document.querySelector('.view').textContent));
  await app.context.setOffline(true);
  const rec = async (t) => {
    await page.locator('[data-rec]').first().click();
    await page.fill('.modal #f-result', t);
    await page.click('.modal [data-x="save"]');
    await page.waitForFunction(() => !document.querySelector('.modal'));
  };
  await rec('Lần một'); await rec('Lần hai');
  await app.context.setOffline(false);
  await sync(page);
  assert.deepEqual(await queued(page), []);
  assert.equal(env.rows('ContractServices').find((s) => s.service_id === sid).result_vi, 'Lần hai');
}, { user: [OWNER_CODE, OWNER_PIN] }, { approval: false }));
