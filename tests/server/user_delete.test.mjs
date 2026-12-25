// d4.72: xóa hẳn tài khoản đã khóa (user.delete)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, makeClient, addUser, uuid, OWNER_CODE, OWNER_PIN } from '../helpers.mjs';

function setup() {
  const env = freshServer({ approval: false });
  const c = ownerClient(env);
  c.pin = (action, payload, extra = {}) => c.write(action, payload, { reauth_token: c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token, ...extra });
  const row = (id) => env.rows('Users').find((u) => u.user_id === id);
  c.lock = (id) => { const r = c.pin('user.lock', { user_id: id, reason: 'không dùng' }, { expected_version: row(id).record_version }); assert.equal(r.ok, true, JSON.stringify(r)); };
  const codes = () => Array.from(c.call('user.view', {}).data.items).map((u) => u.employee_code);
  return { env, c, row, codes };
}
const idOf = (env, code) => env.rows('Users').find((u) => u.employee_code === code).user_id;

test('xóa nhiều tài khoản đã khóa một lượt: mất khỏi danh sách, xóa PIN + email + vai trò, không đăng nhập được, mã cũ dùng lại được', () => {
  const { env, c, row, codes } = setup();
  const a = addUser(env, 'KTV01', 2, '583016', 'KY_THUAT'), b = addUser(env, 'QT01', 4, '694127');
  assert.equal(c.pin('user.setRole', { user_id: a, role_level: 2, subroles: ['KY_THUAT'], email: 'a@example.test' }, { expected_version: 1 }).ok, true);
  c.lock(a); c.lock(b);
  assert.equal(c.call('user.view', {}).data.can_delete, true);
  const r = c.pin('user.delete', { user_ids: [a, b] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.data.deleted, 2);
  assert.deepEqual(codes(), [OWNER_CODE]);
  for (const id of [a, b]) {
    const u = row(id);
    assert.equal(u.active, false);
    assert.equal(`${u.pin_hash}${u.salt}${u.email}${u.temp_pin_expires_at}`, '');
  }
  assert.equal(env.rows('UserScopes').filter((s) => s.user_id === a && s.active).length, 0);
  // Không đăng nhập được bằng mã cũ, cũng không bằng mã đánh dấu; không thao tác tiếp được
  assert.equal(makeClient(env).login('KTV01', '583016').code, 'AUTH_FAILED');
  assert.equal(makeClient(env).login(row(a).employee_code, '583016').ok, false);
  for (const [act, p] of [['user.unlock', {}], ['user.resetPin', {}], ['user.setRole', { role_level: 1, subroles: [] }]]) {
    assert.equal(c.pin(act, { user_id: a, ...p }, { expected_version: row(a).record_version }).code, 'NOT_FOUND', act);
  }
  // Mã cũ dùng lại cho người mới, là tài khoản khác
  const n = c.pin('user.create', { user_id: uuid(), employee_code: 'KTV01', display_name: 'Người mới', role_level: 1, subroles: [] });
  assert.equal(n.ok, true, JSON.stringify(n));
  assert.deepEqual(codes(), ['KTV01', OWNER_CODE]);
  assert.equal(makeClient(env).login('KTV01', n.data.temp_pin).code, 'MUST_CHANGE_PIN');
  // Gửi lại (mất phản hồi) → vẫn báo xong, không ghi gì thêm
  const again = c.pin('user.delete', { user_ids: [a, b] });
  assert.equal(again.ok, true);
  assert.equal(again.data.deleted, 0);
});

test('chỉ xóa tài khoản đã khóa; không xóa mình, chủ hệ thống; chỉ cấp 4 và phải có PIN; một tài khoản sai thì không xóa tài khoản nào', () => {
  const { env, c, codes } = setup();
  const a = addUser(env, 'TC01', 1, '583016'), b = addUser(env, 'TC02', 1, '583017');
  c.lock(a);
  const r = c.pin('user.delete', { user_ids: [a, b] });
  assert.equal(r.code, 'VALIDATION_ERROR');
  assert.deepEqual(r.errors.map((e) => [e.row, e.code]), [[1, 'USER_NOT_LOCKED']]);
  assert.match(r.errors[0].message_vi, /khóa trước/);
  assert.deepEqual(codes(), [OWNER_CODE, 'TC01', 'TC02']);
  const own = idOf(env, OWNER_CODE);
  assert.equal(c.pin('user.delete', { user_ids: [own] }).errors[0].code, 'SELF_ACTION');
  assert.equal(c.pin('user.delete', { user_ids: [uuid()] }).errors[0].code, 'NOT_FOUND');
  assert.equal(c.pin('user.delete', { user_ids: [] }).errors[0].code, 'REQUIRED');
  assert.equal(c.pin('user.delete', { user_ids: ['x'] }).errors[0].code, 'ID_INVALID');
  assert.equal(c.pin('user.delete', { user_ids: Array.from({ length: 101 }, () => uuid()) }).errors[0].code, 'INVALID_VALUE');
  assert.equal(c.write('user.delete', { user_ids: [a] }).code, 'REAUTH_REQUIRED');
  const c4 = userClient(env, 'QT02', 4, '694127');
  const rt = c4.call('auth.reauth', { pin: '694127' }).data.reauth_token;
  assert.equal(c4.write('user.delete', { user_ids: [own] }, { reauth_token: rt }).code, 'FORBIDDEN', 'quản trị khác không xóa được chủ hệ thống');
  const c3 = userClient(env, 'TBP01', 3, '694128');
  assert.equal(c3.call('user.view', {}).data.can_delete, false);
  assert.equal(c3.write('user.delete', { user_ids: [a] }).code, 'FORBIDDEN');
});

test('hồ sơ cũ của người đã xóa: vẫn hiện tên, phiếu và PDF mở được, nhật ký ghi mã cũ, sửa thiết bị do người đó phụ trách được, Excel xuất rồi nhập lại không lỗi', () => {
  const { env, c, row } = setup();
  const kt = userClient(env, 'KTV01', 2, '583016', 'KY_THUAT');
  const id = idOf(env, 'KTV01');
  const eq = uuid(), rep = uuid();
  assert.equal(c.write('equipment.create', { equipment_id: eq, name_vi: 'Máy A', owner_user_id: id }).ok, true);
  assert.equal(kt.write('repair.report', { repair_id: rep, equipment_id: eq, symptom_vi: 'hỏng', severity: 'MEDIUM' }).ok, true);
  c.lock(id);
  assert.equal(c.pin('user.delete', { user_ids: [id] }).ok, true);
  assert.equal(c.call('repair.view', { repair_id: rep }).data.item.reported_by_name, 'KTV01');
  assert.equal(c.call('export.pdf', { entity_type: 'REPAIR', entity_id: rep }).ok, true);
  const names = Array.from(c.call('audit.view', {}).data.items).map((a) => a.user_name);
  assert.ok(names.includes('KTV01 · KTV01'), JSON.stringify(names));
  assert.ok(!JSON.stringify(c.call('audit.view', {}).data.items.map((a) => a.user_name)).includes('~'));
  // Người phụ trách cũ giữ nguyên khi sửa hồ sơ
  const e = env.rows('Equipment').find((x) => x.equipment_id === eq);
  const ed = c.write('equipment.edit', { equipment_id: eq, name_vi: 'Máy A1', owner_user_id: id }, { expected_version: e.record_version });
  assert.equal(ed.ok, true, JSON.stringify(ed));
  // Tệp xuất ghi mã cũ; sửa một ô khác rồi nhập lại → không báo lỗi người phụ trách, vẫn là người cũ
  const ex = c.call('export.xlsx', { template_key: 'equipment' });
  assert.equal(ex.ok, true, JSON.stringify(ex).slice(0, 300));
  const sh = ex.data.sheets[0];
  const v = Object.fromEntries(sh.keys.map((k, i) => [k, sh.rows[0][i]]));
  assert.equal(v.owner_code, 'KTV01');
  delete v.i18n_machine_fields;
  v.model = 'M-2';
  const batch = uuid();
  const pv = c.write('import.preview', { import_batch_id: batch, template_key: 'equipment', chunk_index: 0, chunk_count: 1, total_rows: 1, source_sha256: 'a'.repeat(64), rows: [{ sheet: 'equipment', row_number: 3, values: v }] });
  assert.equal(pv.data.status, 'READY', JSON.stringify(pv.data.errors || pv));
  assert.equal(c.pin('import.commit', { import_batch_id: batch }).data.status, 'COMMITTED');
  assert.deepEqual([env.rows('Equipment')[0].model, env.rows('Equipment')[0].owner_user_id], ['M-2', id]);
  // Người đã xóa không nhận hồ sơ mới qua Excel
  const nw = c.write('import.preview', { import_batch_id: uuid(), template_key: 'equipment', chunk_index: 0, chunk_count: 1, total_rows: 1, source_sha256: 'b'.repeat(64), rows: [{ sheet: 'equipment', row_number: 3, values: { name_vi: 'Máy B', owner_code: 'KTV01' } }] });
  assert.deepEqual(nw.data.errors.map((e) => `${e.field}:${e.code}`), ['owner_code:NOT_FOUND']);
  assert.equal(row(id).display_name, 'KTV01');
  // Không còn chọn được làm người nhận việc
  assert.ok(!Array.from(c.call('user.pickList', {}).data.items).some((u) => u.user_id === id));
});
