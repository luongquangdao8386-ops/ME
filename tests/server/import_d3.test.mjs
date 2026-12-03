// Mẫu Excel Đợt 3 (phụ lục 6.9.2): tủ/lộ/phụ tải/bản vẽ. Tách điện nước – Phiên 2 (d4.46): bỏ mẫu đồng hồ + chỉ số và biểu giá
// (điện nước chuyển sang app Checksheet)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function preview(cl, template, rows, { batch = uuid() } = {}) {
  const r = cl.write('import.preview', { import_batch_id: batch, template_key: template, chunk_index: 0, chunk_count: 1, total_rows: rows.length, source_sha256: sha(JSON.stringify(rows) + Math.random()), rows });
  r.batch = batch;
  return r;
}
const row = (sheet, n, values) => ({ sheet, row_number: n, values });
const errsAt = (r, sheet, n) => r.data.errors.filter((e) => e.row === n && e.sheet === sheet).map((e) => `${e.field}:${e.code}`);
const exportRows = (ex) => ex.data.sheets.flatMap((s) => s.rows.map((r, i) => row(s.name, i + 3, Object.fromEntries(s.keys.map((k, j) => [k, r[j]]).filter(([k]) => k !== 'i18n_machine_fields')))));
const T = (s) => s + ':00+07:00';

function setup() {
  const env = freshServer({ now: T('2026-10-20T10:00') });
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const c3 = userClient(env, 'U-C3', 3, '694127');
  c3.reauth = () => c3.call('auth.reauth', { pin: '694127' }).data.reauth_token;
  const dn = userClient(env, 'U-DN', 2, '583016', 'DOC_DIEN_NUOC');
  const kt = userClient(env, 'U-KT', 2, '583017', 'KY_THUAT');
  const uid = (code) => env.rows('Users').find((u) => u.employee_code === code).user_id;
  return { env, c, c3, dn, kt, uid };
}
const ok3 = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };
const commit = (cl, batch) => cl.call('import.commit', { import_batch_id: batch }, { operation_id: uuid(), reauth_token: cl.reauth ? cl.reauth() : undefined });

test('mẫu đồng hồ + chỉ số (meters) và biểu giá (utility_tariffs) không còn: tải mẫu, xuất, nhập đều báo sai mẫu', () => {
  const { c, c3, dn } = setup();
  for (const k of ['meters', 'utility_tariffs']) {
    for (const cl of [c, c3, dn]) {
      const t = cl.call('import.template', { template_key: k });
      assert.equal(t.ok, false, k);
      assert.notEqual(t.code, 'INTERNAL_ERROR', JSON.stringify(t));
    }
    const p = preview(c3, k, [row(k, 3, { name_vi: 'X' })]);
    assert.equal(p.ok, false, k);
    assert.notEqual(p.code, 'INTERNAL_ERROR', JSON.stringify(p));
  }
  assert.equal(ok3(c3.call('import.template', { template_key: 'circuits' })).data.sheets[0].name, 'panels', 'mẫu lộ điện giữ nguyên');
});

test('lộ điện: KT nhập tủ (nối thiết bị), lộ, phụ tải, bản vẽ (khóa dòng) → gửi duyệt → C3 ghi; truy đường cấp OK; bản vẽ chờ duyệt do KT tải; lỗi theo dòng', () => {
  const { env, c, c3, kt, uid } = setup();
  const eqDb = uuid(), eqM = uuid();
  assert.equal(c.write('equipment.create', { equipment_id: eqDb, name_vi: 'Tủ DB1' }).ok, true);
  assert.equal(c.write('equipment.create', { equipment_id: eqM, name_vi: 'Máy nén khí' }).ok, true);
  const bad = preview(kt, 'circuits', [
    row('panels', 3, { row_key: 'MSB', name_vi: 'Tủ tổng', panel_type: 'MAIN_SWITCHBOARD' }),
    row('circuits', 3, { row_key: 'L1', panel_key: 'MSB', name_vi: 'Lộ 1', phases: 4 }),
    row('circuit_loads', 3, { circuit_key: 'L1', equipment_code: 'TB-0002', downstream_panel_key: 'MSB' }),
    row('circuit_loads', 4, { circuit_key: 'L1' }),
    row('circuit_drawings', 3, { panel_key: 'MSB', title_vi: 'Sơ đồ', external_url: 'http://x.test/a.pdf' })
  ]);
  assert.equal(bad.data.status, 'NEEDS_FIX');
  assert.deepEqual(errsAt(bad, 'circuits', 3), ['phases:INVALID_VALUE']);
  assert.deepEqual(errsAt(bad, 'circuit_loads', 3), ['equipment_code:LOAD_TARGET_ONE']);
  assert.deepEqual(errsAt(bad, 'circuit_loads', 4), ['equipment_code:LOAD_TARGET_ONE']);
  assert.deepEqual(errsAt(bad, 'circuit_drawings', 3), ['external_url:URL_INVALID']);
  const r = preview(kt, 'circuits', [
    row('panels', 3, { row_key: 'GRID', name_vi: 'Điểm nhận lưới', panel_type: 'SOURCE_GRID' }),
    row('panels', 4, { row_key: 'MSB', panel_code: 'TU-MSB', name_vi: 'Tủ tổng', panel_type: 'MAIN_SWITCHBOARD' }),
    row('panels', 5, { row_key: 'DB1', name_vi: 'Tủ DB1', panel_type: 'DISTRIBUTION_BOARD', equipment_code: 'tb-0001' }),
    row('circuits', 3, { row_key: 'L0', panel_key: 'GRID', name_vi: 'Lộ lưới → MSB' }),
    row('circuits', 4, { row_key: 'L1', panel_key: 'TU-MSB', name_vi: 'Lộ MSB → DB1', breaker_rating_a: 250, cable_section_mm2: '4x95' }),
    row('circuits', 5, { row_key: 'L2', panel_key: 'DB1', name_vi: 'Lộ máy nén', upstream_circuit_key: '', phases: 3 }),
    row('circuit_loads', 3, { circuit_key: 'L0', downstream_panel_key: 'MSB' }),
    row('circuit_loads', 4, { circuit_key: 'L1', downstream_panel_key: 'DB1' }),
    row('circuit_loads', 5, { circuit_key: 'L2', equipment_code: 'TB-0002', rated_load_kw: 37 }),
    row('circuit_drawings', 3, { panel_key: 'MSB', title_vi: 'Sơ đồ một sợi', external_url: 'https://drive.example/msb.pdf', document_date: '01/09/2026' })
  ]);
  assert.equal(r.data.status, 'READY', JSON.stringify(r.data.errors));
  assert.equal(r.data.add_count, 10);
  assert.equal(kt.call('import.commit', { import_batch_id: r.batch }, { operation_id: uuid() }).code, 'FORBIDDEN');
  assert.equal(kt.write('import.submit', { import_batch_id: r.batch }).ok, true);
  const cm = commit(c3, r.batch);
  assert.equal(cm.data.status, 'COMMITTED', JSON.stringify(cm.data.errors));
  const db1 = env.rows('Panels').find((p) => p.name_vi === 'Tủ DB1');
  assert.equal(db1.equipment_id, eqDb);
  assert.equal(env.rows('Circuits').find((x) => x.name_vi === 'Lộ MSB → DB1').cable_section_mm2, '4×95');
  const tr = c3.call('circuit.view', { trace: { equipment_id: eqM, supply_role: 'ALL' } }).data.paths;
  assert.equal(tr.length, 1);
  assert.equal(tr[0].status, 'OK');
  assert.equal(tr[0].nodes[tr[0].nodes.length - 1].name_vi, 'Điểm nhận lưới');
  const d = env.rows('Documents').find((x) => x.kind === 'DRAWING');
  assert.equal(d.approval_status, 'DRAFT');
  assert.equal(d.created_by, uid('U-KT'));
  assert.equal(d.entity_type, 'PANEL');
  // Vòng tạo bằng Excel: lộ của DB1 cấp ngược lên MSB → dòng lỗi khi ghi, phần còn lại không đổi
  const loop = preview(c3, 'circuits', [row('circuit_loads', 3, { circuit_key: env.rows('Circuits').find((x) => x.name_vi === 'Lộ máy nén').circuit_code, downstream_panel_key: 'TU-MSB' })]);
  assert.equal(loop.data.status, 'READY');
  const lc = commit(c3, loop.batch);
  assert.equal(lc.data.status, 'PARTIAL');
  assert.ok(lc.data.errors.some((e) => e.code === 'CIRCUIT_LOOP'));
  // Xuất → nhập lại nguyên trạng: bỏ qua; sheet bản vẽ xuất trống
  const ex = c3.call('export.xlsx', { template_key: 'circuits' });
  assert.equal(ex.ok, true);
  assert.equal(ex.data.sheets.find((s) => s.name === 'circuit_drawings').rows.length, 0);
  const again = preview(c3, 'circuits', exportRows(ex));
  assert.equal(again.data.status, 'READY', JSON.stringify(again.data.errors));
  assert.equal(again.data.add_count + again.data.update_count, 0);
});
