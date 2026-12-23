// Khởi động app M&E: Service Worker, phiên, mở offline (2.5), đăng nhập, vào khung app
import { api, session, ls, ss, bi, esc, execUrl, resMsg, isoNowVN, applyEnvTitle } from './core.js';
import { loadSession, logout, handleRevoked, flushPendingLogout, isIosSafariTab, getVerifier, isSharedDevice, clearUserData, checkServerBinding, serverBound, bindServer, useRecoverySession } from './auth.js';
import { bootstrap, pullChanges, getMeta, queueItems, exportBackup, deleteQueued } from './sync.js';
import { shareFileNow } from './media.js';
import { renderLogin, renderChangePin, renderUnlock, renderBoot, toast, dialog, $, reloadFreshHtml, wireReloadFresh } from './ui.js';
import { app, enterApp, syncNow } from './app.js';
import { stopRouter, setLeaveHook } from './router.js';
import { invalidate } from './data.js';
import { applyBg, forgetBg } from './bg.js';

const root = document.getElementById('app');
applyEnvTitle(ls.get('env'));
// Ảnh nền riêng (Quản trị → Ảnh nền) đã giữ trên máy: gắn ngay cho màn chờ / đăng nhập (js/early.js đã gắn lớp trước khi vẽ)
const bgReady = applyBg().catch(() => {});

// Ghi lại vi phạm CSP (NT1-08, P-15)
window.__meCsp = [];
document.addEventListener('securitypolicyviolation', (e) => {
  window.__meCsp.push({ directive: e.violatedDirective, blocked: e.blockedURI, at: isoNowVN() });
});

/** Sắp sang màn khác hoặc vừa vào app: hết gõ dở; có bản mới đang đợi thì tải lại, trả true */
let screenDone = () => false;
if ('serviceWorker' in navigator) {
  // Bản mới của app được kích hoạt → tải lại một lần để không chạy lẫn mã cũ và mới (nháp ở IndexedDB giữ nguyên).
  // Lần mở đầu tiên trên máy: lượt nhận quyền đầu là của chính bản đang chạy (bỏ qua), các lượt sau là bản mới thật (d4.62: trước đây cũng
  // bỏ qua → app mở lần đầu rồi để đó chạy lõi cũ với các màn của bản mới).
  // Đang gõ dở (nhiều mẫu không giữ nháp: hợp đồng, tủ điện, hộp thoại…): đợi sang màn khác mới tải lại, không làm mất chữ đang gõ.
  let hadController = !!navigator.serviceWorker.controller;
  let reloaded = false, typing = false, waiting = false;
  const reloadNew = () => { if (!reloaded) { reloaded = true; location.reload(); } return true; };
  for (const t of ['input', 'change']) document.addEventListener(t, () => { typing = true; }, true);
  screenDone = () => { typing = false; return waiting ? reloadNew() : false; };
  setLeaveHook(screenDone);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    if (typing) waiting = true; else reloadNew();
  });
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* tab riêng tư có thể chặn */ });
}

/** Lưu mẫu đo thời gian mở app (P-17): giữ 5 lần gần nhất */
function noteColdStart(ms, timedOut) {
  let list = [];
  try { list = JSON.parse(ls.get('cold_starts') || '[]'); } catch (e) { list = []; }
  list.push({ ms, timed_out: !!timedOut, at: isoNowVN() });
  ls.set('cold_starts', JSON.stringify(list.slice(-5)));
}

/** Đích đến tạm khi mở link QR mà chưa đăng nhập (1.4 §4.2) */
function rememberTarget() {
  const h = location.hash || '';
  if (h.startsWith('#/r/') || /^#\/(equipment|materials|inspections|contracts)\//.test(h)) ss.set('pending_route', h);
}
function takeTarget() {
  const h = ss.get('pending_route');
  ss.del('pending_route');
  return h;
}

/** Phiên đã hết hạn mà đang offline: chỉ cho xem nháp và xuất dự phòng (2.5 mục 3) */
async function renderDraftsOnly() {
  const q = await queueItems();
  root.innerHTML = `<div class="page narrow">
    <header class="bar"><h1>${bi('draft.title')}</h1></header>
    <div class="card"><p class="banner warn">${bi('auth.expired_offline')}</p>
    <ul class="list">${q.map((o) => `<li>${esc(o.action)} · ${esc(o.local_created_at || '')}</li>`).join('') || `<li class="muted">${bi('draft.empty')}</li>`}</ul>
    <div class="row"><button type="button" class="btn small primary" id="dr-backup">${bi('btn.export_backup')}</button>
    <button type="button" class="btn small" id="dr-login">${bi('login')}</button></div></div></div>`;
  $('#dr-backup', root).addEventListener('click', async () => {
    const b = await exportBackup();
    shareFileNow(new File([b], `me-du-phong-${Date.now()}.json`, { type: 'application/json' }));
  });
  $('#dr-login', root).addEventListener('click', () => showLogin());
}

/** SYS-RESET-03: trang tiến độ Xóa sạch ngoài khung app (đang bảo trì; phiên phục hồi của owner) */
async function showRecovery(runId) {
  const { renderResetProgress } = await import('./pages/sysreset.js');
  const relogin = async (target) => {
    await logout().catch(() => {});
    ls.del('reset_run');
    if (target) ss.set('pending_route', target);
    showLogin(bi('reset.relogin_note'));
  };
  renderResetProgress(root, {
    runId: runId || ls.get('reset_run') || '',
    onRelogin: () => relogin(),
    onImport: () => relogin('#/excel/locations'),
    onRecovery: (rec) => useRecoverySession(rec)
  });
}

/** Người vào app gần nhất trong lần mở trang này */
let appUser = null;

/** Người khác đăng nhập trong cùng trang: các màn còn nhớ dữ liệu của người trước (lô Excel, tệp PDF vừa tạo, bộ lọc…) → tải lại trang (d4.61) */
function switchedUser() {
  if (!appUser || !session.user || session.user.user_id === appUser) return false;
  location.reload();
  return true;
}

async function goApp(offline = false, maintenance = false) {
  if (screenDone()) return;
  appUser = session.user ? session.user.user_id : null;
  const target = takeTarget();
  if (target) history.replaceState(null, '', target);
  await enterApp(root, { offline, maintenance });
}

/**
 * Đăng xuất (2.5): còn nháp chưa gửi → hộp thoại 4 lựa chọn
 * (Đồng bộ ngay / Xuất dự phòng / Giữ nháp trên máy / Xóa nháp, hỏi lại lần hai)
 */
async function doLogout() {
  const uid = session.user && session.user.user_id;
  const mine = (await queueItems()).filter((o) => o.user_id === uid);
  if (mine.length) {
    for (;;) {
      const online = navigator.onLine;
      const choice = await dialog({
        title: bi('btn.logout'),
        body: `<p>${bi('auth.logout_has_drafts', { N: mine.length })}</p>`,
        actions: [
          { label: bi('btn.cancel'), value: null },
          ...(online ? [{ label: bi('btn.sync_now'), value: 'sync' }] : []),
          { label: bi('btn.export_backup'), value: 'backup' },
          { label: bi('btn.delete_drafts'), kind: 'danger', value: 'delete' },
          { label: bi('btn.keep_drafts'), kind: 'primary', value: 'keep' }
        ]
      });
      if (!choice) return;
      if (choice === 'sync') { await syncNow(); const left = (await queueItems()).filter((o) => o.user_id === uid); if (!left.length) break; mine.splice(0, mine.length, ...left); continue; }
      if (choice === 'backup') { const b = await exportBackup(); shareFileNow(new File([b], `me-du-phong-${Date.now()}.json`, { type: 'application/json' })); continue; }
      if (choice === 'delete') {
        const sure = await dialog({ title: bi('btn.delete_drafts'), body: `<p><strong>${bi('draft.delete_all_confirm', { N: mine.length })}</strong></p>`, actions: [{ label: bi('btn.cancel'), kind: 'primary', value: false }, { label: bi('btn.delete_drafts'), kind: 'danger', value: true }] });
        if (!sure) continue;
        for (const o of mine) await deleteQueued(o.operation_id);
      }
      break;
    }
  }
  await logout();
  leaveApp();
  showLogin();
}

function leaveApp() {
  stopRouter();
  app.shell = null;
  invalidate();
  history.replaceState(null, '', '#/');
}

function showLogin(reason) {
  leaveApp();
  renderLogin(root, {
    reason,
    onLoggedIn: async (_r, { status } = {}) => {
      // Đang bảo trì (Xóa sạch): owner nhận phiên phục hồi → trang tiến độ, không tải dữ liệu
      if (_r && _r.data && _r.data.session_kind === 'RECOVERY') { if (_r.data.reset_run_id) ls.set('reset_run', _r.data.reset_run_id); return showRecovery(_r.data.reset_run_id); }
      if (switchedUser()) return; // dữ liệu tải ở lần mở lại trang
      const b = await bootstrap({ onPage: (n) => status && status(n > 1 ? 'auth.loading_page' : 'auth.loading_data', { N: n }), page1: _r && _r.data && _r.data.bootstrap });
      if (!b.ok) toast(esc(resMsg(b)), 'err');
      flushPendingLogout().catch(() => {});
      await goApp(false);
    },
    onMustChange: (tempPin) => {
      renderChangePin(root, {
        tempPin, forced: true,
        onDone: async () => {
          toast(bi('sync.committed'), 'ok');
          if (switchedUser()) return;
          const b = await bootstrap();
          if (!b.ok) toast(esc(resMsg(b)), 'err');
          flushPendingLogout().catch(() => {});
          goApp(false);
        },
        onCancel: async () => { await logout(); showLogin(); },
        onSessionError: async () => { await handleRevoked(); showLogin(bi('auth.temp_pin_stale')); }
      });
    }
  });
}

/** Xử lý lỗi phiên/epoch chung (2.5, 2.8). Trả true nếu đã chuyển màn */
async function handleSessionError(r) {
  if (!r) return false;
  if (r.code === 'AUTH_REQUIRED' && r.data && (r.data.reason === 'REVOKED' || r.data.reason === 'AUTH_VERSION')) {
    await handleRevoked();
    showLogin(bi('auth.revoked'));
    return true;
  }
  if (r.code === 'AUTH_REQUIRED' || r.code === 'SESSION_EXPIRED') { showLogin(bi('btn.relogin')); return true; }
  if (r.code === 'DATASET_RESET') { await handleRevoked(); showLogin(bi('sync.dataset_reset')); return true; }
  if (r.code === 'MUST_CHANGE_PIN') {
    renderChangePin(root, { forced: true, onDone: async () => { await bootstrap(); goApp(false); }, onCancel: async () => { await logout(); showLogin(); },
      onSessionError: async () => { await handleRevoked(); showLogin(bi('auth.temp_pin_stale')); } });
    return true;
  }
  return false;
}

app.onLogout = doLogout;
/** Đợt 4: owner vừa xác nhận Xóa sạch → dùng phiên phục hồi, rời khung app, sang trang tiến độ */
app.onResetStarted = async (d) => {
  await useRecoverySession(d.recovery);
  ls.set('reset_run', d.reset_run_id);
  leaveApp();
  await showRecovery(d.reset_run_id);
};
app.onResetProgress = async (id) => { ls.set('reset_run', id); leaveApp(); await showRecovery(id); };
app.onSessionError = handleSessionError;
app.onRevoked = async () => { await handleRevoked(); showLogin(bi('auth.revoked')); };
app.onRelogin = async () => { await logout(); showLogin(bi('btn.relogin')); };
app.onChangePin = () => {
  leaveApp();
  renderChangePin(root, {
    forced: false,
    onDone: async () => { toast(bi('auth.others_relogin'), 'ok'); await pullChanges(); goApp(false); },
    onCancel: () => { history.replaceState(null, '', '#/account'); goApp(false); },
    onSessionError: handleSessionError
  });
};

/**
 * Máy chủ báo bản đang chạy cũ hơn Phiên bản app tối thiểu (Trạng thái hệ thống): hỏi ngay trang có bản mới không — có thì Service Worker mới
 * lên thay và trang tự tải lại (controllerchange ở trên), nháp và việc chờ gửi ở IndexedDB giữ nguyên. App mở suốt ngày nên không tự hỏi.
 */
let askedNewAt = 0;
async function askNewVersion() {
  if (!('serviceWorker' in navigator) || (askedNewAt && Date.now() - askedNewAt < 60000)) return;
  askedNewAt = Date.now();
  try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* lần sau hỏi lại */ }
}

// Lỗi phiên từ bất kỳ request nào khi đang ở trong app
let handlingAuth = false;
import('./core.js').then(({ onApiEvent }) => onApiEvent(async (r) => {
  if (r.code === 'CLIENT_UPDATE_REQUIRED') askNewVersion();
  if (!app.shell || handlingAuth) return;
  if (['AUTH_REQUIRED', 'SESSION_EXPIRED', 'DATASET_RESET', 'MUST_CHANGE_PIN'].includes(r.code) && r.request && r.request.action !== 'auth.login') {
    handlingAuth = true;
    try { await handleSessionError(r); } finally { handlingAuth = false; }
  }
}));

async function start() {
  const hash = location.hash || '';
  if (hash.startsWith('#/labels') && await isTestServer()) { await loadSession(); const { renderLabels } = await import('./poc.js'); return renderLabels(root); }
  await loadSession();
  // Trang đã đổi máy chủ (THỬ → THẬT): dữ liệu của máy chủ cũ không dùng được nữa
  if (await checkServerBinding()) { await bgReady; await forgetBg(); applyEnvTitle(''); return showLogin(bi('auth.server_changed')); }
  const boot = await getMeta('bootstrap');
  if (boot) { session.settings = boot.settings || {}; if (!session.user) session.user = boot.user; }
  // Máy dùng chung mà không còn phiên: xóa cache nghiệp vụ của người trước (2.5)
  if (isSharedDevice() && !session.token) await clearUserData();
  rememberTarget();
  if (!execUrl() || !session.token) return showLogin();
  if (session.kind === 'CHANGE_PIN') return showLogin();
  if (session.kind === 'RECOVERY') return showRecovery();

  // Mở app: có mạng thì hỏi máy chủ (tối đa offline_probe_seconds); không thì mở khóa ngoại tuyến (2.5)
  const probeSec = Number(session.settings.offline_probe_seconds || 12);
  // maintenance: máy chủ trả SYSTEM_MAINTENANCE — mở dữ liệu trên máy như ngoại tuyến, dòng báo bảo trì không tự tắt
  const tryOffline = async (maintenance = false) => {
    const why = bi(maintenance ? 'sys.maintenance' : 'sync.need_network');
    if (!serverBound()) return showLogin(why);
    const v = await getVerifier();
    if (!v) return showLogin(why);
    renderUnlock(root, {
      notice: maintenance ? bi('sys.maintenance_unlock') : '',
      onUnlocked: async ({ expired, ms }) => {
        ls.set('p04_offline_open', isoNowVN());
        ls.set('offline_unlock_ms', String(ms));
        if (expired) return renderDraftsOnly();
        goApp(true, maintenance);
      },
      onLogin: () => showLogin()
    });
  };
  if (!navigator.onLine) return tryOffline();

  // Màn chờ: ảnh nhà máy, lời chào, 3 bước có tiến độ; nút Mở bằng PIN khi máy có verifier
  let decided = false;
  const hasVerifier = serverBound() && !!(await getVerifier());
  const u = session.user || {};
  const bootUi = renderBoot(root, {
    name: u.display_name, code: u.employee_code, pin: hasVerifier,
    onPin: () => { if (!decided) { decided = true; tryOffline(); } }
  });
  const t0 = performance.now();
  const cur0 = await getMeta('cursor');
  const cursor0 = Number(cur0 || 0);
  // Lần hỏi máy chủ cũng là trang thay đổi đầu tiên (một lượt gọi thay vì hai); chưa có dữ liệu thì chỉ hỏi phiên
  const probe = { cursor: cursor0, limit: cur0 === null || cur0 === undefined ? 1 : 200 };
  if (boot) probe.settings_hash = boot.settings_hash || ''; // d4.44: cấu hình đổi → máy chủ gửi kèm
  let r = await api('sync.changes', probe, { timeoutMs: probeSec * 1000 });
  if (decided) return;
  const timedOut = r.code === 'NETWORK_ERROR' && r.transport === 'TIMEOUT';
  noteColdStart(Math.round(performance.now() - t0), timedOut);
  if (r.code === 'NETWORK_ERROR' && navigator.onLine && (timedOut || !hasVerifier)) {
    // Còn mạng mà máy chủ chậm, hoặc không có verifier (tab Safari, máy dùng chung): chờ tiếp tới 30 giây
    bootUi.slow();
    r = await api('sync.changes', probe, { timeoutMs: 30000, retry: true });
    if (decided) return;
  }
  decided = true;
  if (r.code === 'NETWORK_ERROR') return tryOffline();
  if (await handleSessionError(r)) return;
  if (r.ok) bindServer(); // máy chủ đang dùng đã nhận phiên trên máy
  if (r.code === 'SYSTEM_MAINTENANCE') {
    // Owner: có thể đang Xóa sạch → đăng nhập lại để nhận phiên phục hồi và xem tiến độ (1.4 §21.5.1)
    if (session.user && session.user.is_system_owner) return showLogin(bi('reset.login_owner'));
    return tryOffline(true);
  }
  bootUi.step(2);
  flushPendingLogout().catch(() => {});
  const onPage = (n) => bootUi.page(n);
  if (cur0 === null || cur0 === undefined) { const b = await bootstrap({ onPage }); if (!b.ok) toast(esc(resMsg(b)), 'err'); } else await pullChanges({ first: { ...r, since: cursor0 }, onPage });
  bootUi.step(3);
  await bgReady; // video giữ trên máy đã gắn vào màn chờ (nếu có) rồi mới biết có phải chờ hết lượt không
  await bootUi.videoLap();
  await goApp(false); // enterApp tự gửi nháp của người này ở nền
}

window.addEventListener('hashchange', async () => {
  if (location.hash.startsWith('#/labels') && !app.shell && await isTestServer()) import('./poc.js').then((m) => m.renderLabels(root));
});

/** Trang tem thử (PoC) chỉ mở khi máy đã từng kết nối máy chủ THỬ */
async function isTestServer() {
  const b = await getMeta('bootstrap');
  return !!b && b.env === 'THU';
}

start().catch((e) => {
  root.innerHTML = `<div class="page narrow"><p class="banner warn">${esc(e && e.message)}</p>${reloadFreshHtml()}</div>`;
  wireReloadFresh(root);
  console.error(e);
});
