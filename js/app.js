// Điều khiển app sau đăng nhập: khung, định tuyến, đồng bộ nền, quét QR (phụ lục 1.5 mục 6.3)
import { bi, esc, session, resMsg } from './core.js';
import { getMeta, pullChanges, queueItems, flushQueue, takeWriteChanges, localFail } from './sync.js';
import { syncBg } from './bg.js';
import { mountShell, isWide, MODULES, setReleasedDot, RELEASED_DOT } from './shell.js';
import { route, match, currentPath, queryParams, navigate, back, startRouter, refresh, lastNavKind } from './router.js';
import { invalidate, boot as bootData } from './data.js';
import { toast, dialog, reloadFreshHtml, wireReloadFresh, resetListChunks } from './ui.js';
import { openScanner, parseScan, resolveScan, qrStateText } from './scan.js';

export const app = {
  shell: null,
  offline: false,
  /** máy chủ đang bảo trì (SYSTEM_MAINTENANCE): chỉ xem dữ liệu trên máy */
  maintenance: false,
  /** do main.js gán: đăng xuất, đăng nhập lại, xử lý lỗi phiên */
  onLogout: null,
  onRelogin: null,
  onSessionError: null
};

/** Đường dẫn hồ sơ theo loại (QR, liên kết trong app) */
const ENTITY_PATHS = {
  EQUIPMENT: '/equipment/', MATERIAL: '/materials/', INSPECTION_REQUIREMENT: '/inspections/', INSPECTION: '/inspections/record/',
  CONTRACT: '/contracts/', MAINTENANCE_PLAN: '/maintenance/plans/', WORK_ORDER: '/maintenance/wo/', REPAIR: '/repairs/',
  // Đợt 3: tủ, lộ điện, báo cáo đã lưu (đồng hồ điện nước đã gỡ khỏi M&E ở d4.47 — máy chủ trả tem cũ là UNAVAILABLE)
  PANEL: '/circuits/p/', CIRCUIT: '/circuits/c/', REPORT_RUN: '/reports/saved/'
};
export function entityPath(type, id) {
  return ENTITY_PATHS[type] + encodeURIComponent(id);
}

let lastWide = null;
let renderSeq = 0;

async function renderRoute() {
  const seq = ++renderSeq;
  const path = currentPath();
  const m = match(path);
  const shell = app.shell;
  if (!m) { navigate('/', { replace: true }); return; }
  shell.setActive(m.route.opts.nav || '');
  shell.setBackHandler((target) => back(target || '/'));
  const main = shell.view;
  main.className = 'view';
  // Mỗi địa chỉ một khung nội dung riêng: màn trước tải chậm (vd Người dùng) xong muộn chỉ vẽ vào khung cũ đã gỡ,
  // không đè lên màn mới (vd Danh mục chung). Cùng địa chỉ (vẽ lại) thì dùng lại khung.
  const hash = location.hash || '#/';
  let view = main.firstElementChild;
  const redraw = !!view && view.classList.contains('view-page') && view.dataset.hash === hash;
  if (!redraw) {
    const fresh = document.createElement('div');
    fresh.className = 'view-page';
    fresh.dataset.hash = hash;
    if (view && view.classList.contains('view-page')) fresh.append(...view.childNodes);
    main.replaceChildren(fresh);
    view = fresh;
  }
  // Không để nội dung màn trước (vd cụm logo trang chủ) còn hiện trong lúc màn mới đang tải. Vẽ lại cùng màn (đồng bộ xong,
  // xoay máy) thì giữ nội dung cũ tới khi có nội dung mới: không nháy, không mất chỗ đang xem
  if (!redraw && (!view.querySelector('.pane') || !path.startsWith(main.dataset.path || '\u0000'))) view.innerHTML = '<div class="loading"><div class="spinner small" aria-hidden="true"></div></div>';
  // Vào module từ chỗ khác (trang chủ, menu, link) — không phải ‹/lùi lịch sử, không phải vẽ lại — thì danh sách bỏ ô tìm/bộ lọc cũ
  const mod = path.split('/').slice(0, 2).join('/');
  const kind = lastNavKind();
  const entered = mod !== main.dataset.path && kind !== 'pop' && kind !== 'refresh';
  if (entered) resetListChunks();
  main.dataset.path = mod;
  // Màn đã bị thay không được đổi tiêu đề/nút trên header nữa
  const pageShell = Object.assign(Object.create(shell), { setScreen: (o) => { if (seq === renderSeq) shell.setScreen(o); } });
  try {
    await m.route.handler(view, { params: m.params, query: queryParams(), shell: pageShell, app, seq, entered, isCurrent: () => seq === renderSeq });
  } catch (e) {
    if (seq !== renderSeq) return;
    view.innerHTML = `<div class="card"><p class="banner warn">${bi('err.client')}: ${esc(e && e.message)}</p>${reloadFreshHtml()}</div>`;
    wireReloadFresh(view);
    console.error(e);
  }
}

/** Cập nhật dải đồng bộ (header web, dải ngoại tuyến) */
export async function updateSyncStatus() {
  if (!app.shell) return;
  const q = await queueItems().catch(() => []);
  const mine = q.filter((o) => o.user_id === (session.user && session.user.user_id) && o.dataset_epoch === session.epoch);
  const problems = mine.filter((o) => o.state === 'CONFLICT' || o.state === 'REJECTED').length;
  app.shell.setSync({ offline: app.offline || !navigator.onLine, maintenance: !!app.maintenance, lastSync: await getMeta('last_sync'), queued: mine.length - problems, problems });
  // Số việc chờ tôi nghiệm thu/duyệt trên nút Công việc (C3/C4, Đợt 2)
  // (phần phụ: lỗi ở đây — vd tệp cũ chưa có hàm — không được làm hỏng khởi động app)
  if (RELEASED_DOT >= 2) {
    try {
      const m = await import('./work.js');
      if (app.shell && typeof app.shell.setBadge === 'function' && typeof m.pendingForMe === 'function') app.shell.setBadge('work', (await m.pendingForMe()).length);
    } catch (e) { console.warn(e); }
  }
}

let syncing = null;

async function runSync() {
  const f = await flushQueue();
  if (f.stopped_code === 'SYSTEM_MAINTENANCE') { await setMaintenance(true); return { ok: false, code: f.stopped_code, committed: f.committed }; }
  if (f.stopped_code && app.onSessionError && await app.onSessionError({ code: f.stopped_code, data: f.response && f.response.data })) return { ok: false, code: f.stopped_code, handled: true, committed: f.committed };
  const r = await pullChanges();
  if (r.code === 'SYSTEM_MAINTENANCE') { await setMaintenance(true); return { ...r, committed: f.committed }; }
  invalidate();
  await noteReleasedDot();
  const wasOff = app.offline;
  if (r.code !== 'NETWORK_ERROR') app.offline = false; // máy chủ đã trả lời
  if (r.ok && app.maintenance) { app.maintenance = false; toast(bi('sys.maintenance_over'), 'ok'); }
  await updateSyncStatus();
  if (r.ok) syncBg(); // ảnh nền riêng (Quản trị → Ảnh nền) đổi thì tải ở nền
  if (!r.ok) {
    if (app.onSessionError && await app.onSessionError(r)) return { ...r, handled: true, committed: f.committed };
    return { ...r, committed: f.committed };
  }
  return { ok: true, committed: f.committed, applied: r.applied || (wasOff ? 1 : 0) }; // vừa nối lại: vẽ lại màn xem (nút cần mạng sáng lên)
}

/**
 * Máy chủ đang bảo trì (vd Xóa sạch): app chỉ xem dữ liệu trên máy (như ngoại tuyến), dải đỏ cố định;
 * mỗi phút và khi quay lại app hỏi lại — hết bảo trì thì đồng bộ tiếp, dữ liệu đã đặt lại thì về Đăng nhập
 */
export async function setMaintenance(on) {
  app.maintenance = on;
  if (on) app.offline = true;
  await updateSyncStatus();
}

let rechecking = false;
async function recheckMaintenance() {
  if (!app.shell || !app.maintenance || rechecking || !navigator.onLine || document.visibilityState !== 'visible') return;
  rechecking = true;
  try {
    const r = await syncNow({ quiet: true });
    if (r && r.ok) refresh();
  } finally { rechecking = false; }
}
setInterval(recheckMaintenance, 60000);

/**
 * Đồng bộ ngay: gửi hàng chờ rồi lấy thay đổi. Trả {ok, code, committed}.
 * Hai lần gọi trùng nhau (nút bấm + tự gửi khi có mạng lại) dùng chung một lượt, không gửi hai lần.
 */
export async function syncNow({ quiet = false } = {}) {
  if (!navigator.onLine) { if (!quiet) toast(bi('sync.need_network'), 'err'); return { ok: false, code: 'NETWORK_ERROR' }; }
  const r = await (syncing || (syncing = runSync().catch(localFail).finally(() => { syncing = null; })));
  if (!r.ok) { if (!quiet && !r.handled) toast(esc(resMsg(r)), 'err'); return r; }
  // Có mục vừa lên máy chủ: luôn báo "Đã lưu máy chủ" (NT1-33), kể cả khi tự gửi ở nền
  if (r.committed) toast(bi('sync.committed_n', { N: r.committed }), 'ok');
  else if (!quiet) toast(bi('sync.done'), 'ok');
  return r;
}

/** Máy chủ bật đợt mới khi app đang mở (đồng bộ vừa tải lại): màn của đợt mới mở được ngay; menu cập nhật khi mở lại app */
async function noteReleasedDot() {
  const before = RELEASED_DOT;
  if (setReleasedDot(await bootData()) > before && app.shell) toast(bi('sync.new_features'), 'ok');
}

/**
 * Sau một thao tác ghi COMMITTED: lấy thay đổi (1.4 §14.3). Phản hồi ghi đã kèm thay đổi từ đúng cursor đang lưu
 * (changes_since) thì dùng luôn, không gọi thêm sync.changes; không khớp (cursor đã đổi, máy chủ cũ) thì gọi như cũ.
 */
export async function afterCommit() {
  const r = await pullChanges({ first: takeWriteChanges(await getMeta('cursor')) });
  invalidate();
  await noteReleasedDot();
  await updateSyncStatus();
  return r;
}

/** Quét QR từ nav/menu: mở đúng hồ sơ hoặc báo theo khóa qr.* (5.3.8) */
export function scanAndOpen() {
  openScanner({
    onResult: async (raw, info) => {
      const p = parseScan(raw, info.manual);
      const r = await resolveScan(p);
      await openResolved(r);
    }
  });
}

export async function openResolved(r) {
  // Loại hồ sơ app không có màn (vd tem đồng hồ điện nước từ máy chủ cũ, trước d4.47) → báo như tem không xem được
  if (r.entity_type && !ENTITY_PATHS[r.entity_type]) r = { qr_state: 'UNAVAILABLE' };
  if (r.qr_state === 'OK' && r.entity_type && r.entity_id) { navigate(entityPath(r.entity_type, r.entity_id)); return; }
  if (r.qr_state === 'UNAVAILABLE' && r.offline) { toast(bi('sync.need_network'), 'err'); return; }
  const key = r.qr_state === 'INACTIVE' && r.entity_type ? null : qrStateText(r.qr_state);
  if (!key && r.entity_type) { navigate(entityPath(r.entity_type, r.entity_id)); toast(bi('qr.inactive')); return; }
  await dialog({
    title: bi('nav.scan'),
    body: `<p>${bi(key || 'qr_unavailable')}</p>${r.qr_state === 'FOREIGN' && r.raw ? `<p class="raw">${esc(r.raw.slice(0, 300))}</p>` : ''}`,
    actions: [{ label: bi('btn.close'), kind: 'primary', value: true }]
  });
}

function registerRoutes() {
  const lazy = (mod, fn) => async (view, ctx) => { const m = await import(mod); return m[fn](view, ctx); };
  // Bàn thử PoC và tem thử chỉ có ở máy chủ THỬ (6.7: gỡ ở THẬT); máy chủ THẬT cũng trả FEATURE_NOT_ENABLED cho poc.*
  // Màn của đợt máy chủ chưa chạy (vd vừa cập nhật app mà máy chủ chưa dán Code.gs mới): giữ màn "Sắp có"
  const soonOr = (dot, fn) => async (view, ctx) => {
    if (RELEASED_DOT < dot) { const m = await import('./pages/misc.js'); return m.renderComingSoon(view, ctx); }
    return fn(view, ctx);
  };
  const testOnly = (fn) => async (view, ctx) => {
    if ((await bootData()).env !== 'THU') { navigate('/', { replace: true }); return; }
    return fn(view, ctx);
  };
  route('/', lazy('./pages/home.js', 'renderHome'), { nav: 'home' });
  route('/work', soonOr(2, lazy('./pages/work.js', 'renderWork')), { nav: 'work' });
  // Đợt 2: Bảo trì (MT-01..03, WEB-MT-01), Sửa chữa (RP-01..03, WEB-RP-01)
  route('/maintenance', soonOr(2, lazy('./pages/maintenance.js', 'renderMaintenance')), { nav: 'maintenance' });
  route('/maintenance/plans/new', soonOr(2, lazy('./pages/maintenance.js', 'renderPlanForm')), { nav: 'maintenance' });
  route('/maintenance/plans/group', soonOr(5, lazy('./pages/plangroup.js', 'renderPlanGroupForm')), { nav: 'maintenance' });
  route('/maintenance/plans/group/:gid', soonOr(5, lazy('./pages/plangroup.js', 'renderPlanGroup')), { nav: 'maintenance' });
  route('/maintenance/plans/:id', soonOr(2, lazy('./pages/maintenance.js', 'renderPlan')), { nav: 'maintenance' });
  route('/maintenance/plans/:id/edit', soonOr(2, lazy('./pages/maintenance.js', 'renderPlanForm')), { nav: 'maintenance' });
  route('/maintenance/checklists', soonOr(2, lazy('./pages/maintenance.js', 'renderChecklists')), { nav: 'maintenance' });
  route('/maintenance/checklists/new', soonOr(2, lazy('./pages/maintenance.js', 'renderChecklistForm')), { nav: 'maintenance' });
  route('/maintenance/checklists/:id', soonOr(2, lazy('./pages/maintenance.js', 'renderChecklistForm')), { nav: 'maintenance' });
  route('/maintenance/wo/new', soonOr(2, lazy('./pages/maintenance.js', 'renderWoForm')), { nav: 'maintenance' });
  route('/maintenance/wo/:id', soonOr(2, lazy('./pages/maintenance.js', 'renderWorkOrder')), { nav: 'maintenance' });
  route('/repairs', soonOr(2, lazy('./pages/repairs.js', 'renderRepairList')), { nav: 'repairs' });
  route('/repairs/new', soonOr(2, lazy('./pages/repairs.js', 'renderReportForm')), { nav: 'repairs' });
  route('/repairs/:id', soonOr(2, lazy('./pages/repairs.js', 'renderRepair')), { nav: 'repairs' });
  route('/repairs/:id/edit', soonOr(2, lazy('./pages/repairs.js', 'renderReportForm')), { nav: 'repairs' });
  // Tách điện nước (d4.45): Điện nước không còn trong M&E — mọi địa chỉ cũ #/utilities… (đánh dấu, link cũ) chỉ báo "không còn dùng"
  for (const p of ['/utilities', '/utilities/:a', '/utilities/:a/:b', '/utilities/:a/:b/:c']) route(p, lazy('./pages/misc.js', 'renderUtilitiesRetired'), { nav: '' });
  // Đợt 3: Lộ điện (CI-01..03, WEB-CI-01), Báo cáo (RE-01..03, WEB-RE-01)
  route('/circuits', soonOr(3, lazy('./pages/circuits.js', 'renderCircuitList')), { nav: 'circuits' });
  route('/circuits/trace', soonOr(3, lazy('./pages/circuits.js', 'renderTrace')), { nav: 'circuits' });
  route('/circuits/p/new', soonOr(3, lazy('./pages/circuits.js', 'renderPanelForm')), { nav: 'circuits' });
  route('/circuits/p/:id', soonOr(3, lazy('./pages/circuits.js', 'renderPanel')), { nav: 'circuits' });
  route('/circuits/p/:id/edit', soonOr(3, lazy('./pages/circuits.js', 'renderPanelForm')), { nav: 'circuits' });
  route('/circuits/c/new', soonOr(3, lazy('./pages/circuits.js', 'renderCircuitForm')), { nav: 'circuits' });
  route('/circuits/c/:id', soonOr(3, lazy('./pages/circuits.js', 'renderCircuit')), { nav: 'circuits' });
  route('/circuits/c/:id/edit', soonOr(3, lazy('./pages/circuits.js', 'renderCircuitForm')), { nav: 'circuits' });
  route('/reports', soonOr(3, lazy('./pages/reports.js', 'renderReports')), { nav: 'reports' });
  route('/reports/dossier', soonOr(3, lazy('./pages/dossier.js', 'renderDossier')), { nav: 'reports' });
  route('/reports/run/:code', soonOr(3, lazy('./pages/reports.js', 'renderReportRun')), { nav: 'reports' });
  route('/reports/saved/:id', soonOr(3, lazy('./pages/reports.js', 'renderSavedReport')), { nav: 'reports' });
  route('/reports/templates', soonOr(3, lazy('./pages/reports.js', 'renderTemplates')), { nav: 'reports' });
  route('/reports/templates/:id', soonOr(3, lazy('./pages/reports.js', 'renderTemplateForm')), { nav: 'reports' });
  route('/alerts', lazy('./pages/alerts.js', 'renderAlerts'), { nav: 'alerts' });
  route('/alerts/month', lazy('./pages/alerts.js', 'renderMonth'), { nav: 'alerts' });
  route('/account', lazy('./pages/account.js', 'renderAccount'), { nav: 'account' });
  route('/account/drafts', lazy('./pages/drafts.js', 'renderDrafts'), { nav: 'account' });
  route('/account/conflict/:op', lazy('./pages/drafts.js', 'renderConflict'), { nav: 'account' });
  route('/poc', testOnly(lazy('./pages/misc.js', 'renderPocPage')), { nav: 'account' });
  route('/equipment', lazy('./pages/equipment.js', 'renderEquipmentList'), { nav: 'equipment' });
  route('/equipment/new', lazy('./pages/equipment.js', 'renderEquipmentForm'), { nav: 'equipment' });
  route('/equipment/bulk', lazy('./pages/eqbulk.js', 'renderEquipmentBulk'), { nav: 'equipment' });
  route('/equipment/:id', lazy('./pages/equipment.js', 'renderEquipment'), { nav: 'equipment' });
  route('/equipment/:id/edit', lazy('./pages/equipment.js', 'renderEquipmentForm'), { nav: 'equipment' });
  route('/materials', lazy('./pages/materials.js', 'renderMaterialList'), { nav: 'warehouse' });
  route('/materials/new', lazy('./pages/materials.js', 'renderMaterialForm'), { nav: 'warehouse' });
  route('/materials/:id', lazy('./pages/materials.js', 'renderMaterial'), { nav: 'warehouse' });
  route('/materials/:id/edit', lazy('./pages/materials.js', 'renderMaterialForm'), { nav: 'warehouse' });
  route('/inspections', lazy('./pages/inspections.js', 'renderInspectionList'), { nav: 'inspections' });
  route('/inspections/types', lazy('./pages/inspections.js', 'renderTypes'), { nav: 'inspections' });
  route('/inspections/new', lazy('./pages/inspections.js', 'renderRequirementForm'), { nav: 'inspections' });
  route('/inspections/record/:id', lazy('./pages/inspections.js', 'renderInspectionRecord'), { nav: 'inspections' });
  route('/inspections/:id', lazy('./pages/inspections.js', 'renderRequirement'), { nav: 'inspections' });
  route('/inspections/:id/edit', lazy('./pages/inspections.js', 'renderRequirementForm'), { nav: 'inspections' });
  route('/inspections/:id/submit', lazy('./pages/inspections.js', 'renderSubmitForm'), { nav: 'inspections' });
  route('/contracts', lazy('./pages/contracts.js', 'renderContractList'), { nav: 'contracts' });
  route('/contracts/new', lazy('./pages/contracts.js', 'renderContractForm'), { nav: 'contracts' });
  route('/contracts/:id', lazy('./pages/contracts.js', 'renderContract'), { nav: 'contracts' });
  route('/contracts/:id/edit', lazy('./pages/contracts.js', 'renderContractForm'), { nav: 'contracts' });
  route('/contracts/:id/renew', lazy('./pages/contracts.js', 'renderContractForm'), { nav: 'contracts' });
  route('/admin/gmail', lazy('./pages/gmail.js', 'renderGmail'), { nav: 'account' });
  route('/admin/users', lazy('./pages/admin.js', 'renderUsers'), { nav: 'account' });
  route('/admin/permissions', lazy('./pages/admin.js', 'renderPermissions'), { nav: 'account' });
  route('/admin/backup', lazy('./pages/admin.js', 'renderBackup'), { nav: 'account' });
  route('/admin/audit', lazy('./pages/admin.js', 'renderAudit'), { nav: 'account' });
  route('/admin/status', lazy('./pages/admin.js', 'renderStatus'), { nav: 'account' });
  route('/admin/report-logo', soonOr(3, lazy('./pages/admin.js', 'renderReportLogo')), { nav: 'account' });
  route('/admin/archive', soonOr(4, lazy('./pages/archive.js', 'renderArchive')), { nav: 'account' });
  route('/admin/form-codes', soonOr(3, lazy('./pages/admin.js', 'renderFormCodes')), { nav: 'account' });
  // d4.35: Kết nối app ISO — bảng mã biểu ISO → nguồn ngày có hồ sơ (feed.isoEvidence)
  route('/admin/iso-map', lazy('./pages/isomap.js', 'renderIsoMap'), { nav: 'account' });
  route('/admin/backgrounds', lazy('./pages/bg.js', 'renderBackgrounds'), { nav: 'account' });
  route('/admin/catalog', lazy('./pages/catalog.js', 'renderCatalog'), { nav: 'account' });
  // Đợt 4: Dữ liệu hệ thống — Xóa sạch (chỉ owner; trước route chung /admin/:page)
  route('/admin/system-data', soonOr(4, lazy('./pages/sysreset.js', 'renderSystemData')), { nav: 'account' });
  route('/admin/system-data/reset', soonOr(4, lazy('./pages/sysreset.js', 'renderResetConfirm')), { nav: 'account' });
  route('/admin/:page', lazy('./pages/misc.js', 'renderAdminInterim'), { nav: 'account' });
  route('/qr/:type/:id', lazy('./pages/misc.js', 'renderQrView'), { nav: '' });
  route('/print', lazy('./pages/misc.js', 'renderPrintLabels'), { nav: '' });
  route('/excel/:key', lazy('./pages/excel.js', 'renderExcel'), { nav: '' });
  route('/labels', testOnly(async (view, ctx) => { ctx.shell.setScreen({ title: 'screen.labels', back: '/poc' }); const m = await import('./poc.js'); return m.renderLabels(view); }), { nav: 'account' });
  for (const m of MODULES) if (m.dot > 3) route(m.path, lazy('./pages/misc.js', 'renderComingSoon'), { nav: m.key });
  route('/r/:key', async (view, ctx) => {
    const r = await resolveScan({ kind: 'qr', key: ctx.params.key });
    if (r.qr_state === 'OK' && ENTITY_PATHS[r.entity_type]) { navigate(entityPath(r.entity_type, r.entity_id), { replace: true }); return; }
    navigate('/', { replace: true });
    await openResolved(r);
  }, { nav: '' });
}

let routesReady = false;

/** Vào app (sau đăng nhập hoặc mở khóa ngoại tuyến) */
export async function enterApp(root, { offline = false, maintenance = false } = {}) {
  app.offline = offline || maintenance;
  app.maintenance = maintenance;
  invalidate();
  const b = await bootData();
  setReleasedDot(b);
  if (!routesReady) { registerRoutes(); routesReady = true; }
  app.shell = mountShell(root, { env: b.env, onScan: scanAndOpen });
  app.shell.setSessionWarn(session.expires_at, () => app.onRelogin && app.onRelogin());
  await updateSyncStatus();
  lastWide = isWide();
  startRouter(renderRoute);
  await renderRoute();
  // Vào app khi có mạng (mở app, đăng nhập lại, đổi người dùng): gửi nháp của người này ở nền (4.7)
  if (!offline) { sendMineInBackground(); syncBg(); }
}

async function hasMineQueued() {
  const uid = session.user && session.user.user_id;
  return !!uid && (await queueItems().catch(() => [])).some((o) => o.user_id === uid && o.dataset_epoch === session.epoch && o.state !== 'REJECTED' && o.state !== 'CONFLICT');
}

/** Còn mục chờ (vừa lưu vào hàng chờ lúc đang có mạng): gửi ngay ở nền */
export function sendSoon() { return sendMineInBackground(); }

async function sendMineInBackground() {
  if (!navigator.onLine || !app.shell || !(await hasMineQueued())) return;
  refreshAfterSend(await syncNow({ quiet: true }));
}

// Đổi giữa bố cục iPhone và web khi xoay/kéo cửa sổ: vẽ lại màn hiện tại
window.addEventListener('resize', () => {
  if (!app.shell) return;
  const w = isWide();
  if (w !== lastWide) { lastWide = w; refresh(); }
});
// Trang Nháp/Tài khoản vẽ lại theo trạng thái mạng (nút Đồng bộ ngay bật/tắt, mục vừa gửi)
function refreshIfAccount() { if (app.shell && currentPath().startsWith('/account')) refresh(); }

// Màn xem (danh sách, chi tiết phiếu) có nhãn "Đã lưu trên máy": tự gửi nháp xong thì vẽ lại theo bản máy chủ.
// Không vẽ lại màn nhập (…/new, …/bulk, …/plans/group, …/edit, Excel), khi đang mở hộp thoại hoặc đang gõ trong ô nhập (mất chữ chưa lưu).
const VIEW_PAGE = /^\/(work|maintenance|repairs|materials|circuits|maintenance\/(wo|plans)\/[^/]+|repairs\/[^/]+|equipment\/[^/]+|contracts\/[^/]+|inspections\/[^/]+)?$/;
function refreshAfterSend(r) {
  if (!app.shell) return;
  const path = currentPath();
  if (path.startsWith('/account')) { refresh(); return; }
  if (!r || !r.committed || !VIEW_PAGE.test(path) || /\/(new|bulk|group)$/.test(path) || document.querySelector('.modal')) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('.view')) return;
  refresh();
}

window.addEventListener('online', async () => {
  app.offline = false;
  await updateSyncStatus();
  // Có mạng lại: tự gửi nháp của người đang đăng nhập (4.7)
  const r = app.shell && await hasMineQueued() ? await syncNow({ quiet: true }) : null;
  refreshAfterSend(r);
});
window.addEventListener('offline', () => { updateSyncStatus(); refreshIfAccount(); });

// Quay lại app/tab (máy tính để mở cả ngày, iPhone mở lại từ nền): lần đồng bộ cuối quá 1 phút thì lấy thay đổi của người khác,
// có thay đổi thì vẽ lại màn xem đang mở (không vẽ lại màn nhập, hộp thoại, ô đang gõ)
let lastReturnSync = 0;
async function syncOnReturn() {
  if (app.maintenance) return recheckMaintenance();
  // Mở bằng PIN lúc máy chủ chậm (app.offline) mà điện thoại vẫn có mạng: cứ hỏi lại máy chủ, trước d4.56 không bao giờ tự nối lại
  if (!app.shell || !navigator.onLine || document.visibilityState !== 'visible') return;
  const last = Date.parse((await getMeta('last_sync')) || '') || 0;
  if (Date.now() - Math.max(last, lastReturnSync) < 60000) return;
  lastReturnSync = Date.now();
  const r = await syncNow({ quiet: true });
  if (r && r.ok && (r.applied || r.committed)) refreshAfterSend({ ...r, committed: (r.committed || 0) + (r.applied || 0) });
}
document.addEventListener('visibilitychange', syncOnReturn);
window.addEventListener('focus', syncOnReturn);

/**
 * Còn mục chờ gửi mà app vẫn đang mở (sóng chập chờn, máy chủ bận): tự gửi lại mỗi phút, lỗi tiếp thì giãn dần tới 15 phút (d4.56;
 * trước đây phải thoát ra vào lại hoặc bấm Đồng bộ). Không chạy khi đang gõ.
 */
let retryWait = 1, retryLeft = 1;
export async function retryQueued() {
  if (!app.shell || app.maintenance || syncing || !navigator.onLine || document.visibilityState !== 'visible') return;
  if (!(await hasMineQueued())) { retryWait = retryLeft = 1; return; }
  if (--retryLeft > 0) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { retryLeft = 1; return; }
  refreshAfterSend(await syncNow({ quiet: true }));
  retryWait = (await hasMineQueued()) ? Math.min(15, retryWait * 2) : 1;
  retryLeft = retryWait;
}
setInterval(retryQueued, 60000);
