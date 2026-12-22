// Đồng bộ: bootstrap, changes, hàng chờ offline (phụ lục 1.5 mục 3.15, 1.4 §14)
import { api, session, idb, ls, uuid, settleIds, isoNowVN, todayVN, applyEnvTitle, L } from './core.js';
import { pruneOfflineFiles } from './offline-files.js';
import { dayOffset } from './sync-rules.js';

const STOP_CODES = new Set(['AUTH_REQUIRED', 'SESSION_EXPIRED', 'DATASET_RESET', 'SYSTEM_MAINTENANCE', 'MUST_CHANGE_PIN', 'CLIENT_UPDATE_REQUIRED', 'QUOTA_EXCEEDED']);
/** Không biết thao tác đã ghi hay chưa */
const UNSURE_CODES = new Set(['UNKNOWN_RESULT', 'INTERNAL_ERROR', 'RECOVERY_REQUIRED']);
/** Máy chủ có trả lời nhưng lỗi ở riêng thao tác này: không chặn thao tác của phiếu khác (d4.56) */
const HOLD_CODES = new Set(['INTERNAL_ERROR', 'RECOVERY_REQUIRED']);

export async function getMeta(k) { return idb.get('me_data', 'meta', k).catch(() => null); }
export async function setMeta(k, v) { return idb.put('me_data', 'meta', k, v); }
export async function getRecords(type) { return (await idb.get('me_data', 'records', type).catch(() => null)) || []; }

/** Đọc để SỬA rồi ghi lại cả danh sách: lỗi đọc thì ném lỗi — coi như danh sách trống là ghi đè mất hồ sơ trên máy (d4.56) */
async function readRecords(type) { return (await idb.get('me_data', 'records', type)) || []; }

/** Phản hồi khi bộ nhớ trên máy (IndexedDB) lỗi: đầy, iOS cắt kết nối… */
export function localFail(e) {
  console.warn('IndexedDB', e);
  return { ok: false, code: 'LOCAL_STORAGE', message_vi: L['err.local_storage'][0], message_zh: L['err.local_storage'][1] };
}

/**
 * Các lượt đọc–sửa–ghi hồ sơ trên máy chạy lần lượt (d4.56): vừa lưu vừa tự đồng bộ là hai lượt lấy thay đổi chồng nhau, lượt cũ xong sau
 * thì ghi đè bản mới bằng bản cũ mà mốc đồng bộ đã qua → máy giữ bản cũ mãi.
 */
function serial() {
  let chain = Promise.resolve();
  return (fn) => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };
}
const recLock = serial();
/** Mỗi phiên đăng nhập một hàng: người mới không phải chờ lượt tải dở của người trước */
let pullChain = null, pullTok = null;
function pullLock(fn) {
  if (!pullChain || pullTok !== session.token) { pullChain = serial(); pullTok = session.token; }
  return pullChain(fn);
}
/** Người dùng đổi trong lúc chờ máy chủ: bỏ kết quả của người trước */
const CANCELLED = { ok: false, code: 'CANCELLED', handled: true };

/**
 * Tải dữ liệu ban đầu theo quyền, chia trang. onPage(n) trước mỗi trang (màn chờ hiện tiến độ).
 * page1: trang đầu máy chủ đã gửi kèm phản hồi đăng nhập (auth.login with_bootstrap) → không gọi lại trang đầu.
 */
export function bootstrap(opts = {}) { return pullLock(() => bootstrapInner(opts)); }
async function bootstrapInner({ onPage, page1 = null } = {}) {
  const tok = session.token;
  let pageToken = null, cursor = null, first = null;
  const acc = {};
  // Rà soát d4.42: trước dừng sau 50 trang mà vẫn lưu → dữ liệu lớn (vài năm phiếu bảo trì, > 25 000 bản ghi) thiếu ngầm.
  // Giờ đọc tới hết (giới hạn 1 000 trang chỉ để chặn vòng lặp hỏng); chưa hết thì không xóa dữ liệu đang có trên máy.
  for (let guard = 0; guard < 1000; guard++) {
    if (onPage) { try { onPage(guard + 1); } catch (e) { /* bỏ qua */ } }
    const r = guard === 0 && page1 && page1.records ? { ok: true, data: page1 }
      : await api('sync.bootstrap', pageToken ? { page_token: pageToken, sync_cursor: cursor } : {}, { retry: true });
    if (session.token !== tok) return CANCELLED;
    if (!r.ok) return r;
    if (!first) first = r.data;
    cursor = r.data.sync_cursor;
    for (const [t, list] of Object.entries(r.data.records || {})) (acc[t] = acc[t] || []).push(...list);
    pageToken = r.data.next_page_token;
    if (!pageToken) break;
  }
  if (pageToken) return { ok: false, code: 'SYNC_INCOMPLETE', message_vi: 'Chưa tải hết dữ liệu, hãy thử đồng bộ lại', message_zh: '数据未全部下载，请重新同步' };
  // d4.42: Lưu trữ theo năm chạy giữa hai trang có thể làm máy chủ đọc lại một bảng từ đầu → bỏ bản ghi trùng khóa (giữ bản sau)
  const uniq = (t, list) => (KEY[t] && list.length ? [...new Map(list.map((x) => [keyOf(t, x), x])).values()] : list);
  const settings = first.settings || {};
  settings.__today_offset_days = todayOffset(first.server_today);
  const head = { user: first.user, subroles: first.subroles, settings, settings_hash: first.settings_hash || '', permissions: first.permissions, env: first.env, server_version: first.server_version, released_dot: first.released_dot || 0 };
  // Thay toàn bộ hồ sơ + mốc đồng bộ trong một giao dịch (d4.56): app bị tắt hay máy hết chỗ giữa chừng thì còn nguyên dữ liệu cũ
  try {
    await recLock(() => idb.multi('me_data', ['records', 'meta'], (store) => {
      store('records').clear();
      for (const [t, list] of Object.entries(acc)) store('records').put(uniq(t, list), t);
      for (const [k, v] of [['bootstrap', head], ['cursor', cursor], ['epoch', session.epoch], ['last_sync', isoNowVN()]]) store('meta').put(v, k);
    }));
  } catch (e) { return localFail(e); }
  session.settings = settings;
  ls.set('env', first.env || '');
  applyEnvTitle(first.env);
  // Tệp ngoại tuyến của tài liệu không còn quyền xem / đã gỡ bị xóa (2.6)
  await pruneOfflineFiles(acc.DOCUMENT || []).catch(() => {});
  return { ok: true, data: first, applied: 1 }; // applied: màn đang mở vẽ lại theo dữ liệu, quyền vừa tải
}

/** Khóa chính theo loại hồ sơ (khớp SYNC_ENTITIES_ của máy chủ) */
export const KEY = {
  EQUIPMENT: 'equipment_id', EQUIPMENT_SPEC: 'spec_id', MATERIAL: 'material_id', EQUIPMENT_PART: 'equipment_part_id',
  EQUIPMENT_PART_EVENT: 'event_id', DOCUMENT: 'document_id', INSPECTION: 'inspection_id',
  INSPECTION_REQUIREMENT: 'requirement_id', INSPECTION_TYPE: 'inspection_type_id', LOCATION: 'location_id', VENDOR: 'vendor_id',
  LOOKUP: 'value_id', CONTRACT: 'contract_id', CONTRACT_EQUIPMENT: 'contract_equipment_id', CONTRACT_SERVICE: 'service_id',
  ALERT: 'alert_id', USER_PICK: 'user_id',
  // Đợt 2
  MAINTENANCE_PLAN: 'plan_id', CHECKLIST_ITEM: 'template_item_id', WORK_ORDER: 'work_order_id', WO_RESULT: 'result_id',
  OPERATING_READING: 'operating_reading_id', REPAIR: 'repair_id', REPAIR_TASK: 'repair_task_id', MATERIAL_REQUEST: 'request_id',
  MATERIAL_REQUEST_LINE: 'request_line_id', MATERIAL_USAGE: 'usage_line_id',
  // Đợt 3 (đồng hồ, giai đoạn, chỉ số, sự kiện, biểu giá điện nước đã gỡ ở d4.47 — xem RETIRED_TYPES)
  PANEL: 'panel_id', CIRCUIT: 'circuit_id', CIRCUIT_LOAD: 'load_link_id', REPORT_DEFINITION: 'report_definition_id', REPORT_RUN: 'report_run_id',
  // d4.18
  ANNUAL_PLAN: 'annual_plan_id'
};

function keyOf(type, rec) {
  return rec[KEY[type]];
}

/** Độ lệch ngày "hôm nay" của máy chủ (TEST_TODAY ở THỬ, hoặc đồng hồ máy sai) so với máy này */
function todayOffset(serverToday) {
  const t = isoNowVN();
  return dayOffset(serverToday, todayVN(), Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16)), session.settings && session.settings.__today_offset_days);
}

/**
 * Loại hồ sơ máy chủ không gửi nữa (Tách điện nước – Phiên 3, d4.47: điện nước chuyển sang app Checksheet).
 * Tải lại toàn bộ đã xóa sạch bản ghi trên máy; còn lần lấy thay đổi thì xóa ở đây, để máy đã tải từ bản cũ không giữ mãi.
 */
export const RETIRED_TYPES = ['METER', 'METER_SEGMENT', 'METER_READING', 'METER_EVENT', 'TARIFF'];
export async function dropRetiredTypes() {
  let n = 0;
  for (const t of RETIRED_TYPES) {
    if ((await idb.get('me_data', 'records', t).catch(() => null)) === undefined) continue;
    await idb.del('me_data', 'records', t);
    n++;
  }
  return n;
}

/** Áp một bản ghi máy chủ trả về (sau COMMITTED) vào cache cục bộ */
export function upsertLocal(type, rec) {
  return recLock(async () => {
    const list = await readRecords(type);
    const id = keyOf(type, rec);
    const i = list.findIndex((x) => keyOf(type, x) === id);
    if (i >= 0) {
      if (Number(list[i].record_version || 0) > Number(rec.record_version || 0)) return; // lượt đồng bộ vừa ghi bản mới hơn
      list[i] = rec;
    } else list.push(rec);
    await idb.put('me_data', 'records', type, list);
  });
}

/* Thay đổi máy chủ gửi kèm phản hồi ghi (changes_since): afterCommit dùng thay cho một lượt sync.changes nếu cùng cursor */
let writeChanges = null;
export function noteWriteChanges(since, data) { if (data && Array.isArray(data.changes)) writeChanges = { since: String(since), data }; }
export function takeWriteChanges(cursor) {
  const w = writeChanges;
  writeChanges = null;
  return w && cursor !== null && cursor !== undefined && w.since === String(cursor) ? { ok: true, data: w.data, since: w.since } : null;
}

/**
 * d4.36: mã phiên bản ảnh nền đăng nhập / trang chủ (sync.changes `bg_revs`, máy chủ cũ không gửi) → cài đặt của phiên + bản bootstrap
 * trên máy; js/bg.js (syncBg sau lần đồng bộ) tải ảnh mới khi đổi.
 */
async function noteBgRevs(revs, boot) {
  if (!revs || typeof revs !== 'object' || !session.settings) return;
  const upd = {};
  for (const [slot, rev] of Object.entries(revs)) {
    const k = 'bg_' + String(slot).toLowerCase() + '_rev', v = String(rev || '');
    if (session.settings[k] !== v || (boot && (boot.settings || {})[k] !== v)) upd[k] = v;
  }
  if (!Object.keys(upd).length) return;
  Object.assign(session.settings, upd);
  if (boot) { boot.settings = { ...(boot.settings || {}), ...upd }; await setMeta('bootstrap', boot); }
}

/** Tham số sync.changes: kèm mã băm cấu hình đang giữ (d4.44) để máy chủ gửi cấu hình mới khi Quản trị vừa đổi */
export function changesPayload(cursor, boot, limit = 500) {
  const p = { cursor, limit };
  if (boot) p.settings_hash = boot.settings_hash || '';
  return p;
}

/**
 * Rà soát lượt 6 (d4.44): cấu hình mới từ sync.changes (Trạng thái hệ thống → Cấu hình vừa đổi) → cài đặt của phiên + bản bootstrap trên máy.
 * Trước đây chỉ có khi tải lại toàn bộ (đăng nhập lại, máy chủ lên bản mới).
 */
async function noteSettings(d, boot) {
  if (!d || !d.settings || typeof d.settings !== 'object' || !boot) return;
  const off = (session.settings && session.settings.__today_offset_days) || 0;
  session.settings = { ...d.settings, __today_offset_days: off };
  boot.settings = { ...d.settings, __today_offset_days: off };
  boot.settings_hash = d.settings_hash || '';
  await setMeta('bootstrap', boot);
}

/**
 * Lấy thay đổi theo cursor; perm_version đổi thì bootstrap lại.
 * first: kết quả sync.changes đã gọi sẵn (lần hỏi máy chủ khi mở app, phản hồi ghi) từ mốc first.since → không gọi lại trang đầu;
 * tới lượt mà mốc đang lưu đã khác thì bỏ, hỏi lại.
 */
export function pullChanges(opts = {}) {
  // Bộ nhớ máy lỗi giữa chừng: mốc đồng bộ chưa tiến nên lần sau lấy lại đúng các thay đổi này
  return pullLock(() => pullInner(opts).catch(localFail));
}
async function pullInner({ first = null, onPage } = {}) {
  const tok = session.token;
  const bootstrap = bootstrapInner; // đang giữ khóa rồi
  let cursor = await getMeta('cursor');
  if (cursor === null || cursor === undefined) return bootstrap({ onPage });
  if (first && first.since !== undefined && String(first.since) !== String(cursor)) first = null;
  const boot = await getMeta('bootstrap');
  let applied = 0, docsChanged = false;
  for (let guard = 0; guard < 200; guard++) {
    const r = guard === 0 && first && first.ok ? first : await api('sync.changes', changesPayload(cursor, boot), { retry: true });
    if (session.token !== tok) return CANCELLED;
    if (!r.ok) return r;
    await noteSettings(r.data, boot);
    if (boot && boot.permissions && r.data.perm_version !== boot.permissions.perm_version) return bootstrap({ onPage });
    // Máy chủ lên phiên bản mới: tải lại quyền và cài đặt (action mới có trong danh sách quyền)
    if (boot && r.data.server_version && boot.server_version && r.data.server_version !== boot.server_version) return bootstrap({ onPage });
    // Máy chủ vừa chạy migrateSchema (cùng phiên bản, đợt mới bật): tải lại để có quyền và dữ liệu của đợt mới
    if (boot && r.data.released_dot !== undefined && Number(r.data.released_dot) !== Number(boot.released_dot || 0)) return bootstrap({ onPage });
    const byType = {};
    for (const ch of r.data.changes) (byType[ch.entity_type] = byType[ch.entity_type] || []).push(ch);
    if (byType.DOCUMENT) docsChanged = true;
    await recLock(async () => {
      for (const [type, chs] of Object.entries(byType)) {
        const list = await readRecords(type);
        const map = new Map(list.map((x) => [keyOf(type, x), x]));
        for (const ch of chs) {
          if (ch.op === 'TOMBSTONE') map.delete(ch.entity_id); else map.set(ch.entity_id, ch.data);
          applied++;
        }
        await idb.put('me_data', 'records', type, [...map.values()]);
      }
    });
    cursor = r.data.next_cursor;
    await setMeta('cursor', cursor);
    if (r.data.server_today && session.settings) {
      const off = todayOffset(r.data.server_today);
      if (off !== (session.settings.__today_offset_days || 0)) {
        session.settings.__today_offset_days = off;
        if (boot) { boot.settings = { ...(boot.settings || {}), __today_offset_days: off }; await setMeta('bootstrap', boot); }
      }
    }
    await noteBgRevs(r.data.bg_revs, boot);
    if (!r.data.has_more) break;
  }
  await setMeta('last_sync', isoNowVN());
  if (docsChanged) await pruneOfflineFiles(await getRecords('DOCUMENT')).catch(() => {});
  await dropRetiredTypes().catch(() => {});
  return { ok: true, applied };
}

/* ---------------- Hàng chờ offline ---------------- */

/** Sửa hàng chờ lần lượt (đọc–sửa–ghi): lưu thêm đúng lúc mục trước bắt đầu gửi thì hai bên không đè nhau (d4.56) */
const queueLock = serial();

/**
 * Thêm một thao tác vào hàng chờ (chỉ action có cột Mạng = offline, 4.7).
 * parent_id: hồ sơ cha (vd phiếu của ảnh) — thao tác của một phiếu đi tuần tự; mục trước bị từ chối/xung đột thì mục sau chờ.
 * chain: thao tác sửa nối tiếp trên cùng hồ sơ — expected_version tính tiếp từ mục trước trong hàng chờ (mỗi lần ghi +1)
 *   và được chỉnh lại theo record_version máy chủ trả về khi gửi.
 * merge(oldPayload, newPayload): gộp vào mục cùng action, cùng hồ sơ còn Chờ gửi chưa gửi lần nào (một lần lưu = một mục).
 * sent: mã thao tác vừa gửi trực tuyến mà không rõ kết quả (mất mạng, d4.56) → giữ đúng mã, nội dung, phiên bản; lượt gửi sau hỏi máy chủ trước.
 */
export function enqueue(action, payload, opts = {}) { settleIds(payload); return queueLock(() => enqueueInner(action, payload, opts)); }
async function enqueueInner(action, payload, { entity_type = '', entity_id = '', expected_version = 0, parent_id = '', chain = false, merge = null, sent = null } = {}) {
  const uid = session.user ? session.user.user_id : null;
  const mine = (await queueItems()).filter((o) => o.user_id === uid && o.dataset_epoch === session.epoch);
  if (merge && entity_id && !sent) {
    const same = mine.filter((o) => o.action === action && o.entity_id === entity_id);
    const last = same[same.length - 1];
    const later = last && mine.some((o) => o.seq > last.seq && (o.entity_id === entity_id || o.parent_id === entity_id));
    if (last && last.state === 'QUEUED' && !last.attempts && !later) {
      last.payload = merge(last.payload, payload);
      last.local_updated_at = isoNowVN();
      await idb.put('me_data', 'queue', last.operation_id, last);
      return last;
    }
  }
  if (chain && entity_id && !sent) {
    const prev = mine.filter((o) => o.entity_id === entity_id && o.chain && o.state !== 'REJECTED' && o.state !== 'CONFLICT');
    if (prev.length) expected_version = Number(prev[prev.length - 1].expected_version || 0) + 1;
    else {
      // Mục trước của chính tôi vừa gửi xong trong lúc màn này còn mở bản cũ: nối tiếp phiên bản máy chủ đã trả, không thì tự xung đột với mình
      const gone = (await doneItems().catch(() => [])).filter((o) => o.entity_id === entity_id && o.chain && o.user_id === uid && o.dataset_epoch === session.epoch);
      for (const o of gone) if (Number(o.expected_version || 0) >= expected_version) expected_version = Math.max(expected_version, Number(o.record_version || 0));
    }
  }
  // Luôn xếp sau các mục đang chờ, kể cả khi đồng hồ máy vừa bị chỉnh lùi (ảnh không được đi trước phiếu của nó)
  const lastSeq = mine.reduce((m, o) => Math.max(m, Number(o.seq) || 0), 0);
  const op = {
    operation_id: sent || uuid(), action, entity_type, entity_id, expected_version, payload, local_created_at: isoNowVN(),
    user_id: uid, dataset_epoch: session.epoch, state: sent ? 'UNKNOWN' : 'QUEUED', attempts: sent ? 1 : 0, last_code: sent ? 'UNKNOWN_RESULT' : null,
    seq: Math.max(Date.now(), lastSeq + 0.001), parent_id, chain: !!chain
  };
  await idb.put('me_data', 'queue', op.operation_id, op);
  return op;
}

/** Thao tác của tôi đang chờ gửi cho một hồ sơ (theo entity_id hoặc parent_id) */
export async function queuedFor(id) {
  const uid = session.user ? session.user.user_id : null;
  return (await queueItems()).filter((o) => o.user_id === uid && o.dataset_epoch === session.epoch && (o.entity_id === id || o.parent_id === id));
}

export async function queueItems() {
  return (await idb.all('me_data', 'queue')).map((x) => x.value).sort((a, b) => a.seq - b.seq);
}

export async function doneItems() {
  return (await idb.all('me_data', 'done')).map((x) => x.value).sort((a, b) => a.seq - b.seq);
}

const DONE_KEEP_DAYS = 7;
const DONE_KEEP_MAX = 50;

/** Mục đã lưu máy chủ của người đang đăng nhập (mới nhất trước), để CM-04 hiện nhãn "Đã lưu máy chủ" */
export async function recentDone() {
  const uid = session.user && session.user.user_id;
  return (await doneItems().catch(() => [])).filter((o) => o.user_id === uid && o.dataset_epoch === session.epoch)
    .sort((a, b) => String(b.committed_at).localeCompare(String(a.committed_at)));
}

async function markDone(op, res) {
  const p = op.payload || {};
  op.state = 'COMMITTED';
  op.last_code = res.code;
  op.result = res.data || null;
  if (typeof res.record_version === 'number') op.record_version = res.record_version;
  op.committed_at = isoNowVN();
  // Máy chủ đã giữ nội dung: bỏ ảnh/tệp (base64) khỏi bản lưu trên máy, chỉ giữ cỡ và số ảnh để hiển thị
  op.size_kb = Math.ceil(JSON.stringify(p).length / 1024);
  op.photo_n = (p.mime_type && /^image\//.test(p.mime_type) ? 1 : 0) + (Array.isArray(p.photos) ? p.photos.length : 0);
  op.payload = Object.fromEntries(Object.entries(p).filter(([k]) => !/_b64$/.test(k)));
  await idb.put('me_data', 'done', op.operation_id, op);
  await idb.del('me_data', 'queue', op.operation_id);
  await pruneDone();
}

/** Giữ tối đa DONE_KEEP_MAX mục trong DONE_KEEP_DAYS ngày gần nhất */
async function pruneDone() {
  const all = await doneItems().catch(() => []);
  const cutoff = new Date(Date.now() - DONE_KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  const keep = new Set(all.filter((o) => String(o.committed_at || '').slice(0, 10) >= cutoff)
    .sort((a, b) => String(b.committed_at).localeCompare(String(a.committed_at))).slice(0, DONE_KEEP_MAX).map((o) => o.operation_id));
  for (const o of all) {
    if (!keep.has(o.operation_id)) { await idb.del('me_data', 'done', o.operation_id).catch(() => {}); continue; }
    // Mục gửi từ bản cũ còn giữ ảnh: bỏ ảnh
    const p = o.payload || {};
    if (Object.keys(p).some((k) => /_b64$/.test(k))) {
      await idb.put('me_data', 'done', o.operation_id, { ...o, payload: Object.fromEntries(Object.entries(p).filter(([k]) => !/_b64$/.test(k))) }).catch(() => {});
    }
  }
}

/**
 * Gửi hàng chờ tuần tự, mỗi request một thao tác. Dừng khi gặp lỗi phiên/epoch/bảo trì/mạng.
 * Máy chủ lỗi ở riêng một thao tác (INTERNAL_ERROR…): để lại cho lượt sau, gửi tiếp phiếu khác; lỗi liền 3 thao tác thì dừng (d4.56).
 * Trả {sent, committed, stopped_code}
 */
export async function flushQueue(onProgress) {
  const all = (await queueItems()).filter((o) => o.user_id === (session.user && session.user.user_id) && o.dataset_epoch === session.epoch);
  const items = all.filter((o) => o.state !== 'REJECTED');
  let sent = 0, committed = 0;
  // Hồ sơ có mục bị từ chối/xung đột: các mục sau của cùng hồ sơ chờ người dùng xử lý (5.1.1 mục 2)
  const stuck = new Set();
  for (const o of all) if (o.state === 'REJECTED' || o.state === 'CONFLICT') { if (o.entity_id) stuck.add(o.entity_id); if (o.parent_id) stuck.add(o.parent_id); }
  const lastVer = new Map();
  const uid = session.user && session.user.user_id, epoch = session.epoch;
  const held = new Set(); // hồ sơ có thao tác vừa lỗi máy chủ: các mục sau của cùng hồ sơ chờ lượt sau
  let failRow = 0, failCode = null;
  /** Ghi lại mục đang gửi; người dùng đã xóa mục này trong lúc gửi thì thôi */
  const save = (op) => queueLock(async () => { if (await idb.get('me_data', 'queue', op.operation_id)) await idb.put('me_data', 'queue', op.operation_id, op); });
  const holdOp = (op) => { if (op.entity_id) held.add(op.entity_id); if (op.parent_id) held.add(op.parent_id); };
  const begin = (op) => queueLock(async () => {
    // Đọc lại từ máy: người dùng có thể vừa lưu thêm (gộp vào mục đang chờ) hoặc vừa xóa mục này sau khi lượt gửi đọc danh sách
    const cur = await idb.get('me_data', 'queue', op.operation_id);
    if (!cur) return false;
    Object.assign(op, cur);
    const unsure = op.state === 'UNKNOWN' || op.state === 'SENDING' || op.last_code === 'UNKNOWN_RESULT'; // SENDING: app bị tắt giữa lúc gửi
    op.blocked = false;
    // Sửa nối tiếp: lần trước chưa tới máy chủ thì lấy phiên bản máy chủ vừa trả về cho hồ sơ này
    if (op.chain && !unsure && lastVer.has(op.entity_id)) op.expected_version = lastVer.get(op.entity_id);
    op.state = 'SENDING'; op.attempts++;
    await idb.put('me_data', 'queue', op.operation_id, op);
    return { unsure };
  });
  for (const op of items) {
    if (op.state === 'CONFLICT') continue;
    // Đổi người dùng / đăng xuất giữa lượt gửi: phần còn lại là của người trước, không gửi bằng phiên người sau
    if (!session.user || session.user.user_id !== uid || session.epoch !== epoch) return { sent, committed, stopped_code: 'CANCELLED' };
    const keys = [op.entity_id, op.parent_id].filter(Boolean);
    if (keys.some((k) => held.has(k))) continue;
    if (keys.some((k) => stuck.has(k))) {
      if (!op.blocked) { op.blocked = true; await save(op); }
      continue;
    }
    const b = await begin(op);
    if (!b) continue;
    const wasUnknown = b.unsure;
    if (onProgress) onProgress(op);
    if (wasUnknown) {
      // Chưa rõ lần trước đã ghi chưa: hỏi máy chủ trước, gửi lại cùng mã thao tác nếu chưa COMMITTED
      const st = await api('sync.getOperationStatus', { operation_id: op.operation_id }, { retry: true });
      if (st.ok && st.data.state === 'COMMITTED') {
        if (op.chain && typeof st.data.record_version === 'number') lastVer.set(op.entity_id, st.data.record_version);
        await markDone(op, { code: 'DUPLICATE_OPERATION', data: st.data.result, record_version: st.data.record_version }); committed++; continue;
      }
      if (!st.ok && (st.code === 'NETWORK_ERROR' || st.code === 'SERVER_BUSY')) {
        op.state = 'UNKNOWN';
        await save(op);
        return { sent, committed, stopped_code: st.code };
      }
      if (!session.user || session.user.user_id !== uid) { op.state = 'UNKNOWN'; await save(op); return { sent, committed, stopped_code: 'CANCELLED' }; }
    }
    const res = await api('sync.push', { op: { action: op.action, operation_id: op.operation_id, entity_type: op.entity_type, entity_id: op.entity_id, expected_version: op.expected_version, payload: op.payload, local_created_at: op.local_created_at } }, { timeoutMs: 55000, write: true, operation_id: op.operation_id, expected_version: op.expected_version });
    sent++;
    if (res.ok && res.state === 'COMMITTED') {
      failRow = 0;
      if (op.chain && typeof res.record_version === 'number') lastVer.set(op.entity_id, res.record_version);
      await markDone(op, res); committed++; continue;
    }
    op.last_code = res.code;
    if (UNSURE_CODES.has(res.code) || res.code === 'NETWORK_ERROR' || res.code === 'SERVER_BUSY') {
      // Lỗi máy chủ giữa chừng cũng có thể đã ghi: giữ UNKNOWN, lần sau hỏi trạng thái trước (3.3)
      op.state = res.code === 'NETWORK_ERROR' || res.code === 'SERVER_BUSY' ? (wasUnknown ? 'UNKNOWN' : 'QUEUED') : 'UNKNOWN';
      await save(op);
      if (HOLD_CODES.has(res.code)) {
        failCode = res.code;
        holdOp(op);
        if (++failRow < 3) continue;
      }
      return { sent, committed, stopped_code: res.code };
    }
    if (STOP_CODES.has(res.code) || res.code === 'REAUTH_REQUIRED') {
      op.state = wasUnknown ? 'UNKNOWN' : 'QUEUED';
      await save(op);
      return { sent, committed, stopped_code: res.code, response: res };
    }
    op.state = res.code === 'VERSION_CONFLICT' ? 'CONFLICT' : 'REJECTED';
    if (op.entity_id) stuck.add(op.entity_id);
    if (op.parent_id) stuck.add(op.parent_id);
    op.errors = res.errors || [];
    if (res.code === 'VERSION_CONFLICT') op.conflict = res.data || null; // bản máy chủ để màn Xử lý xung đột so sánh
    op.rejected_at = isoNowVN();
    await save(op);
  }
  return { sent, committed, stopped_code: failCode };
}

/** Xóa một nháp khỏi hàng chờ (người dùng xác nhận hai lần ở CM-04) */
export function deleteQueued(operationId) {
  return queueLock(() => idb.del('me_data', 'queue', operationId));
}

/** Đặt lại một mục Lỗi gửi để gửi lại ở lần đồng bộ tới */
export function requeue(operationId) {
  return queueLock(async () => {
    const op = await idb.get('me_data', 'queue', operationId);
    if (!op) return;
    op.state = UNSURE_CODES.has(op.last_code) ? 'UNKNOWN' : 'QUEUED';
    await idb.put('me_data', 'queue', operationId, op);
  });
}

/**
 * Xung đột của thao tác sửa nối tiếp (phiếu Đợt 2: chỉ gửi các trường đã đổi) → "Sửa tiếp trên bản máy chủ":
 * gửi lại đúng thay đổi của tôi trên phiên bản máy chủ hiện tại; các mục sau của phiếu nối tiếp theo phiên bản mới.
 */
export function rebaseQueued(operationId, serverVersion) {
  return queueLock(async () => {
    const op = await idb.get('me_data', 'queue', operationId);
    if (!op) return null;
    Object.assign(op, { expected_version: Number(serverVersion) || 0, state: 'QUEUED', last_code: null, errors: [], conflict: null, blocked: false, attempts: 0 });
    await idb.put('me_data', 'queue', operationId, op);
    return op;
  });
}

/** Xuất dự phòng: nháp + hàng chờ ra file JSON */
export async function exportBackup() {
  const data = { app: 'M&E', exported_at: isoNowVN(), queue: await queueItems(), done: await doneItems() };
  return new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
}
