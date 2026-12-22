// Đăng nhập, đổi PIN, mở khóa ngoại tuyến, đăng xuất (phụ lục 1.5 mục 2.5, 3.6, 3.8)
import { api, session, idb, ls, ss, uuid, bytesToB64, b64ToBytes, deviceInfo, execUrl } from './core.js';

const SALT_BYTES = 16;

export function isIosSafariTab() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) && window.navigator.standalone === false;
}
export function isSharedDevice() { return ls.get('shared_device') === '1'; }

export function deviceLabel() {
  const d = deviceInfo();
  return `${d.platform} · ${d.standalone ? 'Màn hình chính' : d.browser}`;
}

/* ---------------- PIN yếu (3.5), kiểm sớm ở app; máy chủ kiểm lại ---------------- */
export function pinWeakReason(pin, employeeCode, currentPin) {
  if (!/^\d{6}$/.test(pin)) return 'pin_format';
  if (/^(\d)\1{5}$/.test(pin)) return 'pin_weak';
  if ('0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'pin_weak';
  const digits = String(employeeCode || '').replace(/\D/g, '');
  if (digits && pin === (digits.length >= 6 ? digits.slice(-6) : digits.padStart(6, '0'))) return 'pin_weak';
  if (currentPin && pin === currentPin) return 'pin_weak';
  return null;
}

/* ---------------- Lưu phiên ---------------- */
export async function loadSession() {
  let s = null;
  if (isSharedDevice()) {
    try { s = JSON.parse(ss.get('session') || 'null'); } catch (e) { s = null; }
  } else {
    s = await idb.get('me_auth', 'kv', 'session').catch(() => null);
  }
  if (s && s.token) {
    session.token = s.token; session.epoch = s.epoch; session.user = s.user; session.kind = s.kind; session.expires_at = s.expires_at;
  }
  return s;
}

async function saveSession(data, epoch) {
  const s = { token: data.token, expires_at: data.expires_at, kind: data.session_kind, epoch, user: data.user, saved_at: Date.now() };
  if (session.token !== s.token) session.reauth = null; // lần nhập lại PIN gắn với phiên cũ
  session.token = s.token; session.epoch = epoch; session.user = s.user; session.kind = s.kind; session.expires_at = s.expires_at;
  if (isSharedDevice()) ss.set('session', JSON.stringify(s));
  else await idb.put('me_auth', 'kv', 'session', s);
}

/** Đợt 4: sau khi owner xác nhận Xóa sạch (hoặc Tiếp tục), máy chủ cấp phiên phục hồi — dùng thay phiên thường (phiên thường sẽ bị thu hồi) */
export async function useRecoverySession(rec) {
  await saveSession({ token: rec.token, expires_at: rec.expires_at, session_kind: 'RECOVERY', user: session.user }, session.epoch);
}

export async function clearSession() {
  session.token = null; session.user = null; session.kind = null; session.reauth = null;
  ss.del('session');
  await idb.del('me_auth', 'kv', 'session').catch(() => {});
}

/* ---------------- Verifier PBKDF2 cho mở khóa ngoại tuyến ---------------- */
export async function pbkdf2(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function createVerifier(pin, user, expiresAt) {
  if (isSharedDevice() || isIosSafariTab()) return false;
  const iterations = Number(session.settings.offline_pbkdf2_iterations || ls.get('pbkdf2_iterations') || 200000);
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const v = await pbkdf2(pin, salt, iterations);
  await idb.put('me_auth', 'kv', 'verifier', {
    user_id: user.user_id, employee_code: user.employee_code, display_name: user.display_name,
    verifier: bytesToB64(v), local_salt: bytesToB64(salt), iterations, session_expires_at: expiresAt,
    failed_count: 0, locked_until: 0, lockout_count: 0
  });
  return true;
}

export function getVerifier() {
  return idb.get('me_auth', 'kv', 'verifier').catch(() => null);
}

export async function clearVerifier() {
  await idb.del('me_auth', 'kv', 'verifier').catch(() => {});
}

/** Mở khóa ngoại tuyến. Trả {ok, expired, locked_minutes, attempts_left, wiped} */
export async function offlineUnlock(pin) {
  const v = await getVerifier();
  if (!v) return { ok: false, wiped: true };
  const now = Date.now();
  if (v.locked_until && v.locked_until > now) return { ok: false, locked_minutes: Math.ceil((v.locked_until - now) / 60000) };
  const got = await pbkdf2(pin, b64ToBytes(v.local_salt), v.iterations);
  const want = b64ToBytes(v.verifier);
  let diff = got.length ^ want.length;
  for (let i = 0; i < Math.max(got.length, want.length); i++) diff |= (got[i] || 0) ^ (want[i] || 0);
  const maxTry = Number(session.settings.offline_unlock_attempts || 5);
  const lockMin = Number(session.settings.offline_lock_minutes || 15);
  const maxLockouts = Number(session.settings.offline_max_lockouts || 3);
  if (diff === 0) {
    v.failed_count = 0; v.lockout_count = 0; v.locked_until = 0;
    await idb.put('me_auth', 'kv', 'verifier', v);
    const expired = v.session_expires_at && Date.parse(v.session_expires_at) <= now;
    return { ok: true, expired, verifier: v };
  }
  v.failed_count = (v.failed_count || 0) + 1;
  if (v.failed_count >= maxTry) {
    v.failed_count = 0;
    v.lockout_count = (v.lockout_count || 0) + 1;
    v.locked_until = now + lockMin * 60000;
    if (v.lockout_count >= maxLockouts) {
      await clearVerifier();
      await clearSession();
      await clearUserData(); // d4.44: khóa lần cuối → không để dữ liệu trên máy cho người không biết PIN (nháp giữ lại)
      return { ok: false, wiped: true };
    }
    await idb.put('me_auth', 'kv', 'verifier', v);
    return { ok: false, locked_minutes: lockMin };
  }
  await idb.put('me_auth', 'kv', 'verifier', v);
  return { ok: false, attempts_left: maxTry - v.failed_count };
}

/* ---------------- Đăng nhập, đổi PIN, hỏi lại PIN, đăng xuất ---------------- */

/** Dữ liệu nghiệp vụ của người dùng cũ bị xóa khi người khác đăng nhập (2.5); nháp giữ lại */
export async function clearUserData() {
  await idb.clear('me_data', 'records').catch(() => {});
  await idb.clear('me_data', 'meta').catch(() => {});
  await idb.clear('me_files', 'files').catch(() => {});
}

/**
 * Dữ liệu trên máy gắn với một máy chủ (link /exec). Trang đổi máy chủ (vd. /ME/ chuyển từ THỬ sang THẬT):
 * phiên, PIN ngoại tuyến và bản sao dữ liệu của máy chủ cũ bị xóa — không mở khóa ngoại tuyến vào dữ liệu cũ;
 * nháp giữ lại, thành "Nháp thế hệ dữ liệu cũ" (khác dataset_epoch, không tự gửi). Trả true khi đã xóa.
 * Máy từ bản trước chưa ghi dấu gắn: chưa biết dữ liệu thuộc máy chủ nào → không mở khóa ngoại tuyến (serverBound)
 * cho tới khi máy chủ hiện tại nhận phiên (bindServer) hoặc đăng nhập lại.
 */
export async function checkServerBinding() {
  const cur = execUrl();
  const bound = ls.get('server');
  if (!cur || !bound || bound === cur) return false;
  await clearSession();
  await clearVerifier();
  await clearUserData();
  await idb.del('me_auth', 'kv', 'pending_logout').catch(() => {});
  ls.del('server');
  ls.del('env');
  return true;
}

export function serverBound() { return !!execUrl() && ls.get('server') === execUrl(); }
export function bindServer() { if (execUrl()) ls.set('server', execUrl()); }

/**
 * Đăng nhập. Mất phản hồi (chặng chuyển hướng của Google, PoC P-01) → tự gửi lại đúng request (cùng login_id,
 * máy chủ trả lại kết quả lần đầu, không tính thêm lần sai) tối đa 2 lần. onStatus('resending') khi gửi lại.
 */
export async function login(code, pin, shared, { onStatus } = {}) {
  // with_bootstrap: máy chủ kèm trang dữ liệu đầu trong phản hồi đăng nhập (một lượt gọi thay vì hai)
  const payload = { employee_code: code, pin, device_label: deviceLabel(), login_id: uuid(), with_bootstrap: true };
  let r = await api('auth.login', payload, { token: null, epoch: null, timeoutMs: 20000 });
  for (const wait of [1000, 2500]) {
    if (r.code !== 'NETWORK_ERROR' || !navigator.onLine || r.transport === 'NO_URL') break;
    if (onStatus) onStatus('resending');
    await new Promise((res) => setTimeout(res, wait));
    r = await api('auth.login', payload, { token: null, epoch: null, timeoutMs: 20000 });
  }
  if (r.ok || r.code === 'MUST_CHANGE_PIN') {
    // Chỉ đổi cờ "Máy dùng chung" khi đăng nhập thành công (2.5)
    if (shared) ls.set('shared_device', '1'); else ls.del('shared_device');
    const prev = await getVerifier();
    const prevSession = await idb.get('me_auth', 'kv', 'session').catch(() => null);
    // Rà soát lượt 6 (d4.44): máy dùng chung (không có PIN ngoại tuyến, phiên chỉ trong tab) hay PIN ngoại tuyến đã bị xóa do sai nhiều lần
    // → không biết người trước qua verifier/phiên; dữ liệu và quyền của lần tải trước vẫn nằm trên máy. Nếu lần tải mới lỗi giữa chừng, người
    // sau thấy dữ liệu (cả giá) và menu theo quyền của người trước → nhận ra người trước cả qua bản tải dữ liệu (meta bootstrap).
    const prevBoot = await idb.get('me_data', 'meta', 'bootstrap').catch(() => null);
    const prevUser = (prev && prev.user_id) || (prevSession && prevSession.user && prevSession.user.user_id) || (prevBoot && prevBoot.user && prevBoot.user.user_id);
    if (prevUser && prevUser !== r.data.user.user_id) {
      // Người khác đăng nhập: thu hồi và xóa token, verifier, cache của người trước; nháp giữ riêng
      if (prevSession && prevSession.token) { await noteLogout(prevSession); flushPendingLogout().catch(() => {}); }
      await idb.del('me_auth', 'kv', 'session').catch(() => {});
      await clearUserData(); await clearVerifier();
    }
    // Máy dùng chung không giữ phiên lẫn PIN mở khóa ngoại tuyến của lần đăng nhập trước (d4.61: PIN ngoại tuyến từng còn lại)
    if (shared) { await idb.del('me_auth', 'kv', 'session').catch(() => {}); await clearVerifier(); }
    await saveSession(r.data, r.dataset_epoch);
    bindServer();
    // Phiên phục hồi (đang Xóa sạch) không tạo PIN ngoại tuyến: không mở app ngoại tuyến vào dữ liệu đang bị xóa
    if (r.ok && r.data.session_kind !== 'RECOVERY') {
      try { await createVerifier(pin, r.data.user, r.data.expires_at); } catch (e) { /* không chặn đăng nhập */ }
      if (!isSharedDevice() && navigator.storage && navigator.storage.persist) {
        try { ls.set('persist_granted', String(await navigator.storage.persist())); } catch (e) { /* bỏ qua */ }
      }
    }
  }
  return r;
}

const DEAD_SESSION = ['AUTH_REQUIRED', 'SESSION_EXPIRED', 'DATASET_RESET'];
/** PIN mới của lần đổi mà máy chủ không trả lời: chưa chắc đã đổi hay chưa */
let unsurePin = null;

/**
 * Đổi PIN. Mất phản hồi thì tự gửi lại như đăng nhập. Máy chủ đổi xong là thu hồi mọi phiên cũ, nên gửi lại mà phiên đã hết dùng nghĩa là lần
 * trước đã đổi xong → đăng nhập bằng PIN mới (d4.61: trước đây bị đá ra màn Đăng nhập, nhập PIN cũ thì báo sai).
 */
export async function changePin(currentPin, newPin) {
  const payload = { current_pin: currentPin, new_pin: newPin };
  const opts = { token: session.token, epoch: session.epoch }; // giữ phiên lúc bấm cho mọi lần gửi lại
  let r = await api('pin.change', payload, opts);
  for (const wait of [1000, 2500]) {
    if (r.code !== 'NETWORK_ERROR' || !navigator.onLine || r.transport === 'NO_URL') break;
    unsurePin = newPin;
    await new Promise((res) => setTimeout(res, wait));
    r = await api('pin.change', payload, opts);
  }
  if (r.code === 'NETWORK_ERROR') {
    if (navigator.onLine) unsurePin = newPin;
    return { ...r, unsure: unsurePin === newPin };
  }
  if (r.code === 'AUTH_REQUIRED' && unsurePin === newPin && session.user) {
    unsurePin = null;
    const again = await login(session.user.employee_code, newPin, isSharedDevice());
    return again.ok ? again : r;
  }
  unsurePin = null;
  if (r.ok) {
    await saveSession(r.data, r.dataset_epoch || session.epoch);
    try { await createVerifier(newPin, r.data.user, r.data.expires_at); } catch (e) { /* bỏ qua */ }
  }
  return r;
}

export async function reauth(pin) {
  const r = await api('auth.reauth', { pin });
  if (r.ok) session.reauth = r.data.reauth_token;
  return r;
}

export async function logout() {
  const tok = session.token;
  if (tok) {
    const r = navigator.onLine ? await api('auth.logout') : null;
    if (!logoutDone(r)) await noteLogout({ token: tok, epoch: session.epoch });
  }
  await clearSession();
  await clearVerifier();
  await clearUserData();
}

/** Máy chủ đã thu hồi phiên, hoặc phiên đã hết dùng từ trước */
const logoutDone = (r) => !!r && (r.ok || DEAD_SESSION.includes(r.code));

/** Các phiên chờ thu hồi (d4.61: danh sách; bản trước chỉ giữ một phiên, lần đăng xuất sau đè lần trước) */
async function pendingLogouts() {
  const p = await idb.get('me_auth', 'kv', 'pending_logout').catch(() => null);
  return Array.isArray(p) ? p : p && p.token ? [p] : [];
}
async function noteLogout({ token, epoch }) {
  const list = (await pendingLogouts()).filter((x) => x.token !== token);
  await idb.put('me_auth', 'kv', 'pending_logout', [...list, { token, epoch }]).catch(() => {});
}

let flushing = null;
/** Gọi auth.logout cho các phiên chờ thu hồi khi có mạng lại; máy chủ bận / không trả lời thì giữ lại cho lần sau */
export function flushPendingLogout() {
  if (!flushing) flushing = flushLogouts().finally(() => { flushing = null; });
  return flushing;
}
async function flushLogouts() {
  for (const p of await pendingLogouts()) {
    if (!navigator.onLine) return;
    if (!logoutDone(await api('auth.logout', {}, { token: p.token, epoch: p.epoch }))) return;
    const left = (await pendingLogouts()).filter((x) => x.token !== p.token);
    if (left.length) await idb.put('me_auth', 'kv', 'pending_logout', left); else await idb.del('me_auth', 'kv', 'pending_logout');
  }
}

/** Xử lý AUTH_REQUIRED REVOKED/AUTH_VERSION: xóa token, verifier, cache; giữ nháp (2.5) */
export async function handleRevoked() {
  await clearSession();
  await clearVerifier();
  await clearUserData();
}
