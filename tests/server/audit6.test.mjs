// Rà soát phiên 6 (d4.61): đăng nhập, quyền, bảo mật. Gọi thẳng máy chủ mọi thao tác trong bảng quyền với từng vai trò: ô không có quyền thì bị từ chối
// và không dòng nào đổi; giá, tệp riêng tư không lọt qua cửa nào; nhật ký đúng mục, không lộ chi phí; tên trùng thuộc tính JavaScript bị từ chối;
// khóa / hạ cấp / cấp PIN mới có hiệu lực ngay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { userClient, makeClient, uuid, fakeJpegB64 } from '../helpers.mjs';
import { world, requests, actionsOf, snap, changedIn, ROLES, COST } from '../world.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 700)); return r; };
const errCode = (r) => (r.errors && r.errors[0] ? r.errors[0].code : r.code);
const cellsOf = (d, i, lvl) => (lvl === 2 ? [d.cells[0], d.cells[i]] : [d.cells[lvl === 1 ? 0 : i]]);
const SELF = ['auth.logout', 'auth.logoutAll', 'pin.change', 'auth.reauth', 'session.revokeOwn'];
/** permission.edit một ô (role, module) */
function setFlags(w, lvl, module, change) {
  const x = ok(w.o.call('permission.view', {}, w.x)).data.rows.find((r) => r.role_level === lvl && r.module === module);
  ok(w.o.write('permission.edit', { changes: [{ role_level: lvl, module, flags: change(x.flags) }], reason: 'thử' }, w.x));
}

for (const approval of [true, false]) {
  test(`Q1 mọi thao tác × 7 vai trò (duyệt ${approval ? 'bật' : 'tắt'}): không phiên, không quyền → bị từ chối, không dòng nào đổi`, () => {
    const w = world({ approval });
    const R = requests(w);
    const acts = actionsOf(w.env);
    assert.deepEqual(Array.from(acts).filter((d) => !R[d.code]).map((d) => d.code), [], 'thao tác mới phải thêm mẫu yêu cầu ở tests/world.mjs');
    const nobody = makeClient(w.env);
    let before = snap(w.env);
    for (const d of acts) assert.equal(nobody.write(d.code, R[d.code][0], R[d.code][1] || {}).code, 'AUTH_REQUIRED', d.code);
    assert.deepEqual(changedIn(w.env, before), [], 'không phiên');
    let n = 0;
    for (const [i, [name, lvl, pin, sub]] of ROLES.entries()) {
      const c = userClient(w.env, name, lvl, pin, sub);
      before = snap(w.env);
      for (const d of acts) {
        const cells = cellsOf(d, i, lvl);
        const closed = cells.every((x) => x === 'N' || x === 'OWNER');
        // Chế độ có duyệt: phiếu của người khác, không giao cho mình thì không làm được (OWN / ASG)
        const others = approval && !closed && cells.every((x) => ['N', 'OWN', 'ASG'].includes(x)) && /^(maintenance\.(execute|submit)|repair\.(process|submit|editReport|cancel)|matreq\.(submit|cancel)|usage\.record|part\.replace)$/.test(d.code);
        if (!closed && !others) continue;
        n++;
        const r = c.write(d.code, R[d.code][0], R[d.code][1] || {});
        if (closed) assert.equal(r.code, 'FORBIDDEN', `${name} ${d.code}: ${JSON.stringify(r).slice(0, 300)}`);
        else assert.equal(r.ok, false, `${name} ${d.code} trên hồ sơ của người khác`);
      }
      assert.deepEqual(changedIn(w.env, before), [], name);
    }
    assert.ok(n > 350, 'số ô đã thử: ' + n);
  });
}

test('Q2 người không có quyền giá: đi qua mọi cửa đọc, báo cáo, PDF, Excel, đồng bộ đều không thấy giá, không tải được tệp hợp đồng', () => {
  const w = world({ approval: true });
  const R = requests(w);
  const nums = Object.values(COST).map(String);
  const leaks = (r) => { const s = JSON.stringify(r).replace(/[\s\u00a0\u202f.,]/g, ''); return nums.filter((x) => s.includes(x)); };
  const reads = Array.from(actionsOf(w.env)).filter((d) => /\.(view|get|run|own|status|resolve|errors|template|bootstrap|changes|export|xlsx|pdf|download|thumbs|list|preview)$/.test(d.code) && !SELF.includes(d.code));
  assert.ok(reads.length > 30);
  // Đối chứng: owner thấy giá ở đúng các cửa đó
  assert.ok(reads.filter((d) => leaks(w.o.call(d.code, R[d.code][0], w.x)).length).length >= 6);
  for (const [name, lvl, pin, sub] of ROLES.filter(([k]) => ['C1', 'KT', 'TK', 'BS'].includes(k))) {
    const c = userClient(w.env, name, lvl, pin, sub);
    for (const d of reads) assert.deepEqual(leaks(c.call(d.code, R[d.code][0])), [], `${name} ${d.code}`);
    for (const code of ['RPT_EQUIPMENT', 'RPT_MAINTENANCE', 'RPT_REPAIRS', 'RPT_CONTRACTS', 'RPT_CONTRACT_SERVICES', 'RPT_INSPECTIONS']) assert.deepEqual(leaks(c.call('report.run', { code, filters: {} })), [], `${name} ${code}`);
    assert.equal(c.call('doc.download', { document_id: w.secret }).ok, false, name + ' tải tệp hợp đồng');
  }
});

test('Q3 nhật ký thao tác: Trưởng bộ phận đã tắt quyền giá thì không thấy tiền công, chi phí khác, thuê ngoài, đơn giá trong nội dung trước / sau', () => {
  const w = world({ approval: true });
  const c3 = userClient(w.env, 'TBP', 3, '583921');
  const seen = () => { const s = JSON.stringify(ok(c3.call('audit.view', { limit: 500 })).data.items); return Object.entries(COST).filter(([, v]) => s.includes(String(v))).map(([k]) => k); };
  assert.ok(seen().includes('labor'), 'đối chứng: còn quyền giá thì thấy');
  for (const m of ['maintenance', 'repairs', 'contracts', 'inspections', 'equipment', 'warehouse']) setFlags(w, 3, m, (f) => f.replace('$', ''));
  assert.deepEqual(seen(), []);
  const keys = new Set();
  JSON.stringify(ok(c3.call('audit.view', { limit: 500 })).data.items, (k, v) => { keys.add(k); return v; });
  Object.values(w.env.g.COST_FIELDS).flatMap((a) => Array.from(a)).forEach((k) => assert.ok(!keys.has(k), 'còn khóa ' + k));
  // Phiếu, lý lịch, báo cáo PDF và Excel của người này cũng không có giá
  const n0 = w.env.drive._docs.size;
  const flat = (v) => JSON.stringify(v).replace(/[\s\u00a0\u202f.,]|\\u202f|\\u00a0/g, '');
  const priced = (v) => Object.values(COST).filter((x) => flat(v).includes(String(x)));
  for (const [entity_type, entity_id] of [['EQUIPMENT', w.eq], ['WORK_ORDER', w.wo], ['REPAIR', w.rpDone]]) ok(c3.call('export.pdf', { entity_type, entity_id }));
  for (const code of ['RPT_MAINTENANCE', 'RPT_REPAIRS', 'RPT_CONTRACTS', 'RPT_INSPECTIONS']) ok(c3.call('report.export', { format: 'PDF', code, filters: {} }));
  const docs = [...w.env.drive._docs.values()].slice(n0);
  assert.equal(docs.length, 7);
  assert.deepEqual(priced(docs), []);
  for (const k of ['contracts', 'inspections', 'repairs_history', 'equipment', 'materials']) assert.deepEqual(priced(c3.call('export.xlsx', { template_key: k })), [], k);
});

test('Q4 nhật ký thao tác xếp đúng mục: lộ điện, báo cáo, kế hoạch năm không rơi vào Hệ thống; lọc theo mục có kết quả; Trưởng bộ phận không thấy sao lưu', () => {
  const w = world({ approval: true });
  ok(w.o.write('report.logo.set', { remove: true }, w.x));
  ok(w.o.write('backup.run', {}, w.x));
  ok(w.o.write('export.xlsx', { template_key: 'circuits' }));
  const c3 = userClient(w.env, 'TBP', 3, '583921');
  const all = ok(w.o.call('audit.view', { limit: 500 })).data.items;
  const modOf = (action) => [...new Set(all.filter((a) => a.action === action).map((a) => a.module))];
  assert.deepEqual(modOf('circuit.edit'), ['circuits']);
  assert.deepEqual(modOf('circuit.drawing.upload'), ['circuits']);
  assert.deepEqual(modOf('report.save'), ['reports']);
  assert.deepEqual(modOf('annual_plan.save'), ['maintenance']);
  assert.deepEqual(modOf('report.logo.set'), ['system']);
  assert.deepEqual(modOf('export.xlsx'), ['circuits']);
  const up = all.filter((a) => a.action === 'doc.upload').map((a) => a.module);
  assert.ok(up.includes('contracts') && up.includes('equipment'), up.join());
  const mine = ok(c3.call('audit.view', { limit: 500 })).data.items;
  for (const a of ['circuit.edit', 'report.save', 'annual_plan.save']) assert.ok(mine.some((x) => x.action === a), 'Trưởng bộ phận thấy ' + a);
  for (const m of ['circuits', 'reports', 'backup']) assert.ok(ok(w.o.call('audit.view', { module: m })).data.items.length, 'lọc mục ' + m);
  assert.deepEqual([...new Set(mine.map((x) => x.module))].filter((m) => ['users', 'system', 'backup'].includes(m)), []);
  assert.deepEqual(ok(c3.call('audit.view', { module: 'backup' })).data.items.length, 0);
});

test('Q4b nhật ký: Trưởng bộ phận bị tắt quyền xem một mục thì không thấy việc của mục đó trong nhật ký', () => {
  const w = world({ approval: true });
  const c3 = userClient(w.env, 'TBP', 3, '583921');
  const has = () => ok(c3.call('audit.view', { limit: 500 })).data.items.some((x) => x.module === 'contracts');
  assert.equal(has(), true);
  setFlags(w, 3, 'contracts', () => '');
  assert.equal(has(), false);
});

test('Q5 chữ gửi lên trùng tên có sẵn của JavaScript (constructor, toString…): bị từ chối như chữ lạ khác, không lỗi máy chủ, không tạo người dùng thiếu vai trò', () => {
  const w = world({ approval: true });
  const { o, x, env } = w;
  for (const bad of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const eq = (r, code, what) => assert.equal(errCode(r), code, `${what} ${bad}: ${JSON.stringify(r).slice(0, 300)}`);
    eq(o.call(bad, {}), 'FORBIDDEN', 'action');
    eq(o.call('sync.push', { op: { action: bad, payload: {}, operation_id: uuid(), expected_version: 0 } }), 'FORBIDDEN', 'sync.push');
    const id = uuid();
    eq(o.write('user.create', { user_id: id, employee_code: 'NV-Z', display_name: 'Z', role_level: 2, subroles: [bad] }, x), 'INVALID_VALUE', 'user.create');
    assert.equal(env.rows('Users').some((u) => u.user_id === id), false);
    eq(o.call('import.template', { template_key: bad }), 'INVALID_VALUE', 'import.template');
    eq(o.call('export.xlsx', { template_key: bad }), 'INVALID_VALUE', 'export.xlsx');
    const codes = {
      preview: o.write('import.preview', { ...w.importPayload(uuid()), template_key: bad }),
      retranslate: o.write('i18n.retranslate', { entity_type: bad, entity_id: w.eq }, { expected_version: 1 }),
      matreq: o.write('matreq.create', { request_id: uuid(), work_type: bad, work_id: w.wo, lines: [{ request_line_id: uuid(), material_id: w.mat, requested_qty: 1 }] }),
      usage: o.write('usage.record', { work_type: bad, work_id: w.wo, lines: [{ usage_line_id: uuid(), material_id: w.mat, actual_used_qty: 1 }] }),
      upMime: o.write('doc.upload', { document_id: uuid(), entity_type: 'EQUIPMENT', entity_id: w.eq, kind: 'PHOTO_EQUIPMENT', mime_type: bad, content_b64: fakeJpegB64() }),
      upKind: o.write('doc.upload', { document_id: uuid(), entity_type: 'EQUIPMENT', entity_id: w.eq, kind: bad, mime_type: 'image/jpeg', content_b64: fakeJpegB64() }),
      upType: o.write('doc.upload', { document_id: uuid(), entity_type: bad, entity_id: w.eq, kind: 'PHOTO_EQUIPMENT', mime_type: 'image/jpeg', content_b64: fakeJpegB64() }),
      docView: o.call('doc.view', { entity_type: bad, entity_id: w.eq }),
      qr: o.call('qr.view', { entity_type: bad, ids: [w.eq] }),
      pdf: o.call('export.pdf', { entity_type: bad, entity_id: w.eq }),
      report: o.call('report.run', { code: bad, filters: {} }),
      annual: o.call('annual_plan.pdf', { annual_plan_id: w.annual, part: bad }),
      settings: o.write('settings.edit', { changes: { [bad]: 1 } }, x),
      settings2: o.write('settings.edit', { changes: { self_approval_exceptions: bad } }, x)
    };
    for (const [k, r] of Object.entries(codes)) {
      assert.equal(r.ok, false, `${k} ${bad}: ${JSON.stringify(r).slice(0, 200)}`);
      assert.notEqual(r.code, 'INTERNAL_ERROR', `${k} ${bad}`);
    }
  }
});

test('Q6 phiên PIN tạm chỉ đổi PIN và đăng xuất được; mọi thao tác khác trả MUST_CHANGE_PIN', () => {
  const w = world({ approval: true });
  const R = requests(w);
  const r0 = ok(w.o.write('user.create', { user_id: uuid(), employee_code: 'MOI-9', display_name: 'Mới', role_level: 4, subroles: [] }, w.x));
  const c = makeClient(w.env);
  assert.equal(c.login('MOI-9', r0.data.temp_pin).code, 'MUST_CHANGE_PIN');
  const before = snap(w.env);
  for (const d of actionsOf(w.env)) if (!['pin.change', 'auth.logout'].includes(d.code)) assert.equal(c.write(d.code, R[d.code][0], R[d.code][1] || {}).code, 'MUST_CHANGE_PIN', d.code);
  assert.deepEqual(changedIn(w.env, before), []);
  assert.equal(c.call('auth.logout', {}).ok, true);
});

test('Q7 khóa, hạ cấp, bỏ vai trò, cấp PIN mới, thu hồi phiên: hiệu lực ngay ở lần gọi kế tiếp, cả nháp gửi bù và lần nhập PIN xác nhận trước đó', () => {
  const w = world({ approval: true });
  const row = (id) => w.env.rows('Users').find((u) => u.user_id === id);
  const cases = {
    'user.lock': { reason: 'nghỉ' }, 'user.setRole': { role_level: 1, subroles: [], display_name: 'X' }, 'user.resetPin': {}, 'user.revokeSessions': {}
  };
  let n = 0;
  for (const [action, extra] of Object.entries(cases)) {
    const code = 'NG-' + (++n);
    const c = userClient(w.env, code, 4, '58393' + n);
    const id = w.env.rows('Users').find((u) => u.employee_code === code).user_id;
    const rt = ok(c.call('auth.reauth', { pin: '58393' + n })).data.reauth_token;
    ok(c.call('equipment.view', { equipment_id: w.eq }));
    ok(w.o.write(action, { user_id: id, ...extra }, { ...w.x, expected_version: row(id).record_version }));
    const before = snap(w.env);
    assert.equal(c.call('equipment.view', { equipment_id: w.eq }).code, 'AUTH_REQUIRED', action);
    assert.equal(c.write('user.lock', { user_id: w.target, reason: 'x' }, { reauth_token: rt, expected_version: 1 }).code, 'AUTH_REQUIRED', action);
    assert.equal(c.call('sync.push', { op: { action: 'repair.report', payload: { repair_id: uuid(), equipment_id: w.eq, symptom_vi: 'x', severity: 'LOW' }, operation_id: uuid(), expected_version: 0 } }).code, 'AUTH_REQUIRED', action);
    assert.deepEqual(changedIn(w.env, before), [], action);
    const again = c.login(code, '58393' + n);
    if (action === 'user.lock' || action === 'user.resetPin') assert.equal(again.ok, false, action);
    if (action === 'user.setRole') { assert.equal(again.ok, true); assert.equal(c.write('user.lock', { user_id: w.target, reason: 'x' }, { reauth_token: rt, expected_version: 1 }).code, 'FORBIDDEN'); }
    if (action === 'user.revokeSessions') assert.equal(c.write('user.lock', { user_id: w.target, reason: 'x' }, { reauth_token: rt, expected_version: 1 }).code, 'REAUTH_REQUIRED', 'PIN xác nhận của phiên cũ');
  }
});
