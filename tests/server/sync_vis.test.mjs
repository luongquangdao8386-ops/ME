// Rà soát lượt 6 (d4.44): đồng bộ khi quyền xem đổi mà bản ghi không đổi; cấu hình xuống máy đang mở.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshServer, ownerClient, userClient, uuid, OWNER_PIN } from '../helpers.mjs';

const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r; };

test('mẫu báo cáo đổi cấp được xem / ngừng / dùng lại → báo cáo đã lưu của mẫu: TOMBSTONE cho người mất quyền, gửi lại khi được xem lại', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const c3 = userClient(env, 'U-C3', 3, '694127');
  const c1 = userClient(env, 'U-C1', 1, '583019');
  ok(c.write('equipment.create', { equipment_id: uuid(), name_vi: 'Máy nén khí' }));
  const run = uuid();
  ok(c3.write('report.save', { report_run_id: run, code: 'RPT_EQUIPMENT', filters: {} }));
  const runsOf = (cl) => (ok(cl.call('sync.bootstrap', {})).data.records.REPORT_RUN || []).map((r) => r.report_run_id);
  assert.deepEqual(runsOf(c1), [run], 'cấp 1 thấy báo cáo đã lưu');
  const head = () => Number(env.g.readState_().map.sync_revision);
  const changesOf = (cl, since) => ok(cl.call('sync.changes', { cursor: since, limit: 500 })).data.changes.filter((x) => x.entity_type === 'REPORT_RUN');
  const edit = (p) => {
    const d = env.rows('ReportDefinitions').find((x) => x.code === 'RPT_EQUIPMENT');
    return ok(c.write('report.definition.edit', { report_definition_id: d.report_definition_id, ...p }, { expected_version: d.record_version }));
  };
  let at = head();
  edit({ allowed_roles: '3,4' });
  assert.deepEqual(changesOf(c1, at).map((x) => x.op), ['TOMBSTONE'], 'cấp 1 mất quyền xem mẫu → báo cáo đã lưu bị gỡ khỏi máy');
  assert.deepEqual(changesOf(c3, at).map((x) => x.op), ['UPSERT'], 'cấp 3 vẫn thấy');
  at = head();
  edit({ allowed_roles: '1,2,3,4' });
  const back = changesOf(c1, at);
  assert.deepEqual(back.map((x) => x.op), ['UPSERT'], 'xem lại được → gửi lại');
  assert.equal(back[0].data.report_run_id, run);
  at = head();
  edit({ active: false });
  assert.deepEqual(changesOf(c3, at).map((x) => x.op), ['TOMBSTONE'], 'ngừng mẫu: C3 (không sửa mẫu) mất báo cáo đã lưu');
  at = head();
  edit({ visible_columns: ['equipment_code', 'name'] });
  assert.deepEqual(changesOf(c1, at), [], 'đổi cột không gửi lại báo cáo đã lưu');
  const r = env.rows('ReportRuns').find((x) => x.report_run_id === run);
  assert.equal(r.record_version, 1, 'nội dung báo cáo đã lưu không đổi');
});

test('cấu hình: sync.changes trả cấu hình mới khi mã băm app gửi khác; app cũ không gửi mã → không trả', () => {
  const env = freshServer();
  const c = ownerClient(env);
  const b = ok(c.call('sync.bootstrap', {})).data;
  assert.match(b.settings_hash, /^[\w-]{16}$/);
  const ch = (p) => ok(c.call('sync.changes', { cursor: Number(b.sync_cursor), limit: 10, ...p })).data;
  assert.equal(ch({ settings_hash: b.settings_hash }).settings, undefined, 'không đổi → không gửi');
  assert.equal(ch({}).settings, undefined, 'app cũ');
  assert.equal(ch({ settings_hash: '' }).settings.admin_self_approval, true, 'chưa có mã → gửi');
  const rt = ok(c.call('auth.reauth', { pin: OWNER_PIN })).data.reauth_token;
  ok(c.call('settings.edit', { changes: { admin_self_approval: false }, reason: 'thử' }, { operation_id: uuid(), reauth_token: rt }));
  const d = ch({ settings_hash: b.settings_hash });
  assert.equal(d.settings.admin_self_approval, false, 'cấu hình mới xuống máy đang mở');
  assert.notEqual(d.settings_hash, b.settings_hash);
  assert.equal(ch({ settings_hash: d.settings_hash }).settings, undefined);
});
