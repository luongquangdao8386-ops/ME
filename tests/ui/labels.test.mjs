// d4.64: tem QR — tên Việt in đậm; tên dài thu gọn trong bề ngang mã QR (xuống 2 dòng, chữ nhỏ dần), không mất chữ;
// không in khu vực ở tem thiết bị/tủ. Đo cả trên màn hình lẫn khi in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, SHOTS } from './harness.mjs';
import { freshServer, ownerClient, OWNER_CODE, OWNER_PIN, uuid } from '../helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const NAMES = [
  ['Xử lý khí thải #4', '废气处理 #4'],
  ['Máy hút ẩm #1', '除湿机01'],
  ['Hệ thống tủ điện hạ thế, tụ bù điện tổng', '低压配电及电容补偿系统'],
  ['Hệ thống xử lý khí thải khu vực in offset và cán màng', '胶印及覆膜区域废气处理系统（含活性炭吸附装置）'],
  ['Chiller #2', '冷水机2号'],
  ['MAYNENKHITRUCVITSO1KHONGCODAUCACH', '螺杆空压机']
];
const VERY_LONG = 'Hệ thống cấp khí nén trung tâm cho dây chuyền in offset, bế hộp, dán hộp và cán màng của xưởng số 2 tầng 1';
const WIDER = [VERY_LONG, NAMES[5][0]]; // quá dài, hoặc không có chỗ xuống dòng: chữ nhỏ nhất, được rộng hơn mã QR
const flat = (s) => s.replace(/\s+/g, ' ').trim();

function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  const loc = uuid();
  ok(c.write('location.edit', { location_id: loc, location_code: 'KV-014', name_vi: 'Khu xử lý khí thải', type: 'WORKSHOP' }));
  const ids = [];
  for (const [vi, zh] of [...NAMES, [VERY_LONG, '一号厂房空压系统']]) {
    const id = uuid();
    ok(c.write('equipment.create', { equipment_id: id, name_vi: vi, name_zh: zh, location_id: loc }));
    ids.push(id);
  }
  return { env, ids };
}

/** Mỗi tem: bề rộng chữ thật của từng dòng so với phần đen của mã QR (đơn vị px trên màn) */
const measure = (page) => page.$$eval('#lb-sheets .label', (els) => els.map((l) => {
  const rect = (e) => e.getBoundingClientRect();
  const svg = l.querySelector('.label-qr svg'), n = svg.viewBox.baseVal.width;
  const code = rect(svg).width * (n - 32) / n; // vùng trắng 4 module × 4 mỗi bên
  const lines = [...l.querySelectorAll('.label-name span')].map((s) => {
    const r = document.createRange(); r.selectNodeContents(s);
    return { t: s.textContent, w: rect(r).width, cut: s.scrollWidth > s.clientWidth + 1 };
  });
  const vi = l.querySelector('.label-name.vi'), zh = l.querySelector('.label-name.zh');
  const last = [...l.querySelectorAll('.label-text > div')].filter((e) => !e.classList.contains('no-print')).pop();
  return {
    code, lines, vi: vi.innerText.replace(/\s+/g, ' ').trim(), zh: zh.innerText.replace(/\s+/g, '').trim(),
    viLines: vi.children.length, viW: getComputedStyle(vi).fontWeight, zhW: getComputedStyle(zh).fontWeight,
    viPt: parseFloat(getComputedStyle(vi).fontSize) * 0.75,
    inside: rect(svg).top >= rect(l).top - 0.5 && rect(last).bottom <= rect(l).bottom + 0.5,
    below: rect(vi).top >= rect(svg).bottom - 0.5, text: l.textContent
  };
}));

test('tem QR: tên Việt đậm, tên dài gọn trong bề ngang mã QR, đủ chữ, không in khu vực (nhỏ + lớn, màn hình + in)', async () => {
  const { env, ids } = setup();
  const app = await openApp({ env, viewport: { width: 1440, height: 900 }, mobile: false });
  const { page } = app;
  try {
    await page.fill('#emp', OWNER_CODE);
    await page.fill('#pin', OWNER_PIN);
    await page.click('#login-btn');
    await page.waitForSelector('.grid9', { timeout: 15000 });
    await page.evaluate((q) => { location.hash = '#/print?type=EQUIPMENT&ids=' + q; }, ids.join(','));
    await page.waitForSelector('#lb-sheets svg', { timeout: 25000 });
    for (const [size, min] of [['SMALL', 5], ['LARGE', 7]]) {
      await page.check(`input[name=lbsize][value=${size}]`);
      await page.waitForSelector(`.label-page.${size.toLowerCase()}`);
      for (const media of ['screen', 'print']) {
        await page.emulateMedia({ media });
        const got = await measure(page);
        assert.equal(got.length, ids.length);
        for (const g of got) {
          const why = `${size} ${media} ${JSON.stringify(g)}`;
          assert.ok(Number(g.viW) >= 700, why);
          assert.ok(Number(g.zhW) < 600, why);
          assert.ok(!g.text.includes('KV-014'), why);
          assert.ok(g.below && g.viLines <= 2 && g.viPt >= min - 0.1, why);
          assert.ok(g.lines.every((l) => !l.cut), 'không cắt chữ: ' + why);
          if (media === 'print' || size === 'LARGE') assert.ok(g.inside, 'không tràn khỏi tem: ' + why);
          // Tên bình thường nằm trong mã QR; chỉ tên dài bất thường mới được rộng hơn
          if (!WIDER.includes(g.vi) && !(size === 'SMALL' && g.vi === NAMES[3][0])) for (const l of g.lines) assert.ok(l.w <= g.code + 0.5, `${l.t}: ${l.w} > ${g.code} · ${why}`);
        }
        const names = got.map((g) => g.vi);
        for (const [vi, zh] of NAMES) {
          const g = got[names.indexOf(vi)];
          assert.ok(g, 'thiếu tên ' + vi);
          assert.equal(g.zh, zh.replace(/\s+/g, ''));
        }
        assert.equal(got[names.indexOf('Máy hút ẩm #1')].viLines, 1, 'tên ngắn vẫn một dòng');
        assert.equal(got[names.indexOf(NAMES[2][0])].viLines, 2);
        assert.ok(names.includes(flat(VERY_LONG)));
        // Dấu trên đầu chữ (ế, ổ, ẩ) không bị cắt: ảnh tem phải y hệt khi bỏ hẳn việc cắt
        const two = page.locator('.label-name.vi', { hasText: 'tủ điện hạ' });
        const shot = await two.screenshot({ style: '.hdr, .side { visibility: hidden }' });
        const free = await two.screenshot({ style: '.hdr, .side { visibility: hidden } .label-name span { overflow: visible !important }' });
        assert.ok(shot.equals(free), `${size} ${media}: dấu trên đầu chữ bị cắt`);
        await page.locator('.label-page').first().screenshot({ path: path.join(SHOTS, `labels-${size}-${media}.png`) });
      }
      await page.emulateMedia({ media: 'screen' });
    }
    // Phiếu, kế hoạch: dòng cuối là mã máy, vẫn in; tủ điện: dòng cuối là khu vực, bỏ. Tên dài + dòng cuối vẫn nằm trong tem nhỏ
    const kinds = await page.evaluate(async ([vi, zh]) => {
      const { labelSheetHtml } = await import(new URL('js/labels.js', location.href.split('#')[0]).href);
      const box = document.querySelector('#lb-sheets');
      box.innerHTML = labelSheetHtml(['WORK_ORDER', 'PANEL'].map((t) => ({ entity_type: t, qr_key: 'k'.repeat(22), name_vi: vi, name_zh: zh, location_code: 'TB-0007' })), 'SMALL');
      return [...box.querySelectorAll('.label')].map((l) => {
        const b = l.getBoundingClientRect(), t = l.querySelector('.label-text').getBoundingClientRect(), q = l.querySelector('svg').getBoundingClientRect();
        return { loc: l.textContent.includes('TB-0007'), inside: t.bottom <= b.bottom + 0.5 && q.top >= b.top - 0.5 };
      });
    }, NAMES[3]);
    assert.deepEqual(kinds, [{ loc: true, inside: true }, { loc: false, inside: true }]);
  } finally { await app.close(); }
});
