// Tách điện nước – Phiên 3 (d4.47): vai trò cấp 2 "Đọc điện nước" (DOC_DIEN_NUOC) đã gỡ.
// Tài khoản còn dòng UserScopes cũ: đăng nhập được, không còn quyền điện nước (như cấp 2 chưa có vai trò);
// Quản trị thấy vai trò cũ ở user.view (retired_subroles) và dòng cảnh báo ở Trạng thái hệ thống; Đổi cấp/vai trò xóa vai trò cũ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

function setup() {
  const env = freshServer();
  const c = ownerClient(env);
  c.reauth = () => c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  c.pin = (action, payload, extra = {}) => c.write(action, payload, { reauth_token: c.reauth(), ...extra });
  const dn = userClient(env, 'U-DN', 2, '583016', 'DOC_DIEN_NUOC');
  const kt = userClient(env, 'U-KT', 2, '583017', 'KY_THUAT');
  return { env, c, dn, kt };
}
const userRow = (env, code) => env.rows('Users').find((u) => u.employee_code === code);

test('tài khoản còn vai trò Đọc điện nước: đăng nhập được, không còn vai trò/quyền điện nước; action điện nước không còn', () => {
  const { dn } = setup();
  const me = dn.call('account.view', {});
  assert.equal(me.ok, true, JSON.stringify(me));
  assert.deepEqual(me.data.subroles, [], 'vai trò đã gỡ không tính');
  for (const a of ['utility.view', 'reading.create', 'reading.bulk', 'meter.edit', 'tariff.view']) assert.equal(dn.call(a, {}).code, 'FORBIDDEN', a);
  const b = dn.call('sync.bootstrap', {});
  assert.equal(b.ok, true);
  assert.ok(!Object.keys(b.data.records).some((t) => /^METER|^TARIFF/.test(t)), Object.keys(b.data.records).join(','));
  assert.ok(!JSON.stringify(b.data.permissions).includes('utilit'), 'không còn module điện nước trong quyền');
  assert.ok(!b.data.subroles || !b.data.subroles.includes('DOC_DIEN_NUOC'));
});

test('Quản trị: user.view báo vai trò cũ, Trạng thái hệ thống cảnh báo; Đổi cấp/vai trò xóa vai trò cũ; không tạo mới được vai trò cũ', () => {
  const { env, c } = setup();
  const v = c.call('user.view', {});
  assert.equal(v.ok, true);
  assert.ok(!v.data.subroles.includes('DOC_DIEN_NUOC'), 'danh sách vai trò để chọn không còn Đọc điện nước');
  const u = v.data.items.find((x) => x.employee_code === 'U-DN');
  assert.deepEqual(u.subroles, []);
  assert.deepEqual(u.retired_subroles, ['DOC_DIEN_NUOC']);
  assert.deepEqual(v.data.items.find((x) => x.employee_code === 'U-KT').retired_subroles, []);
  let s = c.call('system.status', {});
  const row = () => s.data.checks.find((x) => x.key === 'retired_subrole');
  assert.equal(row().status, 'WARN');
  assert.equal(row().value, 1);
  assert.ok(row().note.includes('U-DN') && !row().note.includes('U-KT'), row().note);
  // Đổi sang Thủ kho
  const uid = userRow(env, 'U-DN').user_id;
  const r = c.pin('user.setRole', { user_id: uid, role_level: 2, subroles: ['THU_KHO'] }, { expected_version: userRow(env, 'U-DN').record_version });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(env.rows('UserScopes').filter((x) => x.user_id === uid && x.active).map((x) => x.subrole), ['THU_KHO']);
  assert.deepEqual(c.call('user.view', {}).data.items.find((x) => x.employee_code === 'U-DN').retired_subroles, []);
  s = c.call('system.status', {});
  assert.equal(row().status, 'OK');
  assert.equal(row().value, 0);
  // Không cấp lại được vai trò đã gỡ
  const bad = c.pin('user.create', { user_id: uuid(), employee_code: 'U-NEW', display_name: 'Mới', role_level: 2, subroles: ['DOC_DIEN_NUOC'] });
  assert.equal(bad.ok, false);
  assert.ok(JSON.stringify(bad).includes('INVALID_VALUE'), JSON.stringify(bad));
  const bad2 = c.pin('user.setRole', { user_id: uid, role_level: 2, subroles: ['DOC_DIEN_NUOC'] }, { expected_version: userRow(env, 'U-DN').record_version });
  assert.equal(bad2.ok, false);
});

test('tài khoản bị khóa (không active) còn vai trò cũ: không tính vào cảnh báo', () => {
  const { env, c } = setup();
  const g = env.g;
  g.dbReset_();
  const u = g.readRows_('Users').find((x) => x.employee_code === 'U-DN');
  g.withWriteLock_(() => g.writeCells_('Users', u.__row, { active: false }));
  g.dbReset_();
  g.cache_().remove('users:dir');
  const s = c.call('system.status', {});
  assert.equal(s.data.checks.find((x) => x.key === 'retired_subrole').status, 'OK');
});
