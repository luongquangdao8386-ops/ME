import crypto from 'node:crypto';
import { loadServer } from './gas-mock.mjs';

export const OWNER_CODE = 'NV-001';
export const OWNER_TEMP_PIN = '358024';
export const OWNER_PIN = '604817';
export const APP_VERSION = '1.0.0-d4.52';

export const uuid = () => crypto.randomUUID();

/** Máy chủ đã setup + owner (PIN tạm) */
export function freshServer({ envName = 'THU', now, approval = true } = {}) {
  const env = loadServer();
  if (now) env.clock.offset = Date.parse(now) - Date.now(); // đồng hồ giả đặt trước setup để PIN tạm của owner còn hạn
  env.props.setProperty('ENV', envName);
  env.g.setup();
  env.props.setProperty('SETUP_OWNER_CODE', OWNER_CODE);
  env.props.setProperty('SETUP_OWNER_NAME', 'Chủ hệ thống');
  env.props.setProperty('SETUP_OWNER_TEMP_PIN', OWNER_TEMP_PIN);
  env.g.adminSetupOwner();
  env.g.dbReset_();
  // d4.51: mặc định máy chủ là không bắt duyệt; test cũ thử luồng gửi/duyệt → bật approval_required (approval: false = luồng đơn giản)
  if (approval) { env.g.withWriteLock_(() => env.g.writeSetting_('approval_required', true, 'TEST')); env.g.dbReset_(); }
  return env;
}

/** Client giả: giữ device_id, token, epoch */
export function makeClient(env, deviceId = uuid()) {
  const c = {
    deviceId, token: null, reauth: null,
    epoch() { return env.props.getProperty('DATASET_EPOCH'); },
    req(action, payload = {}, extra = {}) {
      return {
        api_contract_version: '1.0', action, payload, device_id: deviceId, app_version: APP_VERSION,
        dataset_epoch: c.epoch(), token: c.token || undefined, ...extra
      };
    },
    call(action, payload = {}, extra = {}) {
      env.g.dbReset_();
      return env.post(c.req(action, payload, extra));
    },
    write(action, payload = {}, extra = {}) {
      return c.call(action, payload, { operation_id: uuid(), expected_version: 0, ...extra });
    },
    login(code, pin) {
      const r = c.call('auth.login', { employee_code: code, pin, device_label: 'test' });
      if ((r.ok || r.code === 'MUST_CHANGE_PIN') && r.data && r.data.token) c.token = r.data.token;
      return r;
    }
  };
  return c;
}

/** Đăng nhập owner, đổi PIN tạm → phiên FULL */
export function ownerClient(env) {
  const c = makeClient(env);
  const r1 = c.login(OWNER_CODE, OWNER_TEMP_PIN);
  if (r1.code !== 'MUST_CHANGE_PIN') throw new Error('expected MUST_CHANGE_PIN, got ' + r1.code);
  const r2 = c.call('pin.change', { current_pin: OWNER_TEMP_PIN, new_pin: OWNER_PIN });
  if (!r2.ok) throw new Error('pin.change failed ' + JSON.stringify(r2));
  c.token = r2.data.token;
  return c;
}

/** d4.34: tắt "Quản trị tự duyệt" (Settings admin_self_approval) để thử quy tắc không tự duyệt với tài khoản cấp 4 */
export function noAdminSelf(env, c) {
  const rt = c.call('auth.reauth', { pin: OWNER_PIN }).data.reauth_token;
  const r = c.call('settings.edit', { changes: { admin_self_approval: false }, reason: 'thử quy tắc không tự duyệt' }, { operation_id: uuid(), reauth_token: rt });
  if (!r.ok) throw new Error('settings.edit admin_self_approval ' + JSON.stringify(r));
  env.g.dbReset_();
}

/** Thêm người dùng trực tiếp (không qua API) */
export function addUser(env, code, level, pin, subrole) {
  const g = env.g;
  g.dbReset_();
  const rec = g.newPinRecord_(pin);
  const uid = uuid();
  const now = g.isoVN_(new env.clock.Date());
  g.withWriteLock_(() => {
    g.insertRows_('Users', [{
      user_id: uid, employee_code: code, display_name: code, email: '', role_level: level, active: true,
      pin_hash: rec.pin_hash, salt: rec.salt, pin_hash_version: rec.pin_hash_version, failed_attempts: 0, locked_until: '',
      created_at: now, updated_at: now, auth_version: 1, is_system_owner: false, must_change_pin: false,
      temp_pin_expires_at: '', pin_changed_at: now, failed_window_started_at: '', last_login_at: '', record_version: 1,
      created_by: 'TEST', updated_by: 'TEST'
    }]);
    if (subrole) g.insertRows_('UserScopes', [{ scope_id: uuid(), user_id: uid, location_id: '', module: '', subrole, active: true, created_at: now, created_by: 'TEST', updated_at: now, updated_by: 'TEST' }]);
  });
  // Như thao tác thêm người dùng qua API: danh bạ người dùng trong cache được làm mới
  g.cache_().remove('users:dir');
  g.dbReset_();
  return uid;
}

export function userClient(env, code, level, pin, subrole) {
  addUser(env, code, level, pin, subrole);
  const c = makeClient(env);
  const r = c.login(code, pin);
  if (!r.ok) throw new Error('login failed ' + JSON.stringify(r));
  return c;
}

/** JPEG nhỏ hợp lệ về chữ ký byte (FF D8 FF …) */
export function fakeJpegB64(size = 2000) {
  const b = Buffer.alloc(size, 7);
  b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0;
  return b.toString('base64');
}

export function fakePdfB64(size = 3000) {
  const b = Buffer.alloc(size, 65);
  Buffer.from('%PDF-1.4\n').copy(b);
  return b.toString('base64');
}

/**
 * Dải đầu PDF (d4.22): bảng đầu tiên của thân tài liệu [logo? | tiêu đề | mã] — {title: [Việt, Trung, dòng phụ], codes: "nhãn: giá trị"
 * mỗi dòng, logo: ảnh trong ô logo (hoặc null), table}
 */
export function pdfHeadOf(doc) {
  const t = doc.body.children.find((x) => x.kind === 'table');
  const cells = t.rows[0].cells;
  const n = cells.length;
  const title = cells[n - 2].children.map((x) => x.text);
  const cp = cells[n - 1].children.map((x) => x.text);
  const codes = [];
  for (let i = 0; i + 1 < cp.length; i += 2) codes.push(cp[i] + ': ' + cp[i + 1]);
  return { table: t, title, codes: codes.join('\n'), logo: n === 3 ? (cells[0].children[0].images[0] || null) : null };
}
