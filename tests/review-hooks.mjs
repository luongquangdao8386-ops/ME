// Móc rà soát cho giả lập Apps Script (tests/gas-mock.mjs) — MẶC ĐỊNH TẮT, chỉ bật bằng biến môi trường khi chạy bộ test máy chủ:
//  ME_SYNC_AUDIT=<tệp.jsonl>  theo dõi quy tắc đồng bộ: dòng bảng đồng bộ thêm/sửa phải có sync_revision mới hơn và table_rev.<sheet> tăng
//                             (ghi "in:<action>" = vi phạm trong request — lỗi thật; "between:" = test tự ghi sheet / migrateSchema thêm cột trống)
//  ME_MUT=<tệp.jsonl>         trước mỗi request thật, gửi thử các bản làm hỏng từng trường (xóa, null, sai kiểu, chuỗi dài…), chụp/khôi phục
//                             toàn bộ dữ liệu giả lập quanh mỗi lượt; ghi lại mọi INTERNAL_ERROR (ngoại lệ chưa bắt) kèm stack
//  ME_MUT_COUNT=<tệp>         (tùy chọn) đếm số lượt làm hỏng
//  ME_MUT_LONG=<số ký tự>     (tùy chọn, cùng ME_MUT) chỉ thử một giá trị: chuỗi dài đúng số ký tự đó (vd 60000 > giới hạn 50 000 ký tự/ô Sheets)
//  ME_SYNC_PARITY=<tệp.jsonl> (rà soát lượt 6) mỗi phiên (token) là một "máy": lần đầu tải bootstrap, sau mỗi request ghi áp sync.changes như app
//                             (perm_version / server_version / released_dot đổi → tải lại), rồi so với một lần bootstrap mới của cùng phiên.
//                             Lệch = bản ghi hiện/ẩn sai trên máy (thiếu TOMBSTONE, thiếu UPSERT, dữ liệu cũ).
//  ME_RESEND=<tệp.jsonl>      (d4.56) mỗi thao tác ghi thành công: gửi lại nguyên văn (mất phản hồi) phải ra DUPLICATE_OPERATION và không đổi bảng nào;
//                             rồi cho Google lỗi ở từng lượt ghi ô (tối đa ME_RESEND_CUTS chỗ, mặc định 6), gửi lại, so bảng với lần ghi không lỗi
// Cách chạy: tools/review/README.md
import fs from 'node:fs';
import crypto from 'node:crypto';

const LONG = 'Ă'.repeat(3000);
const WEIRD = [undefined, null, '', 'abc', -1, 1e15, 2.5, [], {}, true, LONG, '2026-02-30', '25:61', [null], [{}], { x: 1 }, ' ', 'NaN'];
const SKIP_MUT = /^(auth|pin|session|sync|poc|system\.reset|archive|backup\.run)/;

export function reviewHooks(env, st) {
  const AUD = process.env.ME_SYNC_AUDIT, MUT = process.env.ME_MUT, CNT = process.env.ME_MUT_COUNT, PAR = process.env.ME_SYNC_PARITY, RES = process.env.ME_RESEND;
  if (!AUD && !MUT && !PAR && !RES) return null;
  const { g, logs, ssApp, drive, props, cache, mail, lockState } = st;
  const file = (process.argv[1] || '').split('/').pop();

  /* ---------- theo dõi đồng bộ ---------- */
  let snapSync = null, lastAction = '(start)';
  const takeSync = () => {
    try { g.dbReset_(); } catch (e) { return null; }
    let state;
    try { state = g.readState_().map; } catch (e) { return null; }
    const s = { head: Number(state.sync_revision || 0), sheets: {} };
    for (const ent of g.SYNC_ENTITIES_) {
      let rows;
      try { if (!g.book_(g.sheetSchema_(ent.sheet).book).getSheetByName(ent.sheet)) continue; rows = g.readRows_(ent.sheet); } catch (e) { continue; }
      const key = g.sheetSchema_(ent.sheet).key;
      const m = {};
      rows.forEach((r) => { const c = { ...r }; delete c.__row; m[r[key]] = { h: JSON.stringify(c), sr: Number(r.sync_revision || 0) }; });
      s.sheets[ent.sheet] = { rev: Number(state['table_rev.' + ent.sheet] || 0), rows: m };
    }
    try { g.dbReset_(); } catch (e) { /* */ }
    return s;
  };
  const diffCols = (h1, h2) => { const a = JSON.parse(h1), b = JSON.parse(h2); return Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).join(','); };
  const diffSync = (a, b, where) => {
    if (!a || !b) return;
    for (const [sheet, nb] of Object.entries(b.sheets)) {
      const na = a.sheets[sheet];
      if (!na) continue;
      const changed = [];
      for (const [k, r] of Object.entries(nb.rows)) {
        const o = na.rows[k];
        if (!o) { changed.push(r.sr > a.head ? ['new', k] : ['NEW_ROW_OLD_SR', k]); continue; }
        if (o.h !== r.h) changed.push(r.sr > o.sr ? ['chg', k] : ['CHANGED_SAME_SR', k, diffCols(o.h, r.h)]);
      }
      const bad = changed.filter((c) => c[0] === 'NEW_ROW_OLD_SR' || c[0] === 'CHANGED_SAME_SR');
      const tableBad = changed.length && !(nb.rev > na.rev);
      if (bad.length || tableBad) fs.appendFileSync(AUD, JSON.stringify({ file, where, sheet, tableBad, bad: bad.slice(0, 3), n: changed.length }) + '\n');
    }
  };

  /* ---------- làm hỏng từng trường ---------- */
  const snap = () => {
    const books = new Map();
    for (const [id, b] of ssApp._books) books.set(id, { b, sheets: b._sheets.map((sh) => ({ sh, rows: sh._rows.map((r) => (r ? r.slice() : r)), mr: sh._maxRows, mc: sh._maxCols, fmt: JSON.stringify(sh._fmt || {}), name: sh._name })) });
    return {
      books, files: new Map([...drive._files].map(([k, v]) => [k, { ...v }])), folders: new Map([...drive._folders].map(([k, v]) => [k, { ...v }])),
      props: new Map(props._store._map), cache: new Map(cache._cache._map), mail: mail.sent.length
    };
  };
  const restore = (x) => {
    for (const id of [...ssApp._books.keys()]) if (!x.books.has(id)) ssApp._books.delete(id);
    for (const [id, s0] of x.books) {
      ssApp._books.set(id, s0.b);
      s0.b._sheets = s0.sheets.map((o) => { o.sh._rows = o.rows.map((r) => (r ? r.slice() : r)); o.sh._maxRows = o.mr; o.sh._maxCols = o.mc; o.sh._fmt = JSON.parse(o.fmt); o.sh._name = o.name; return o.sh; });
    }
    drive._files.clear(); x.files.forEach((v, k) => drive._files.set(k, { ...v }));
    drive._folders.clear(); x.folders.forEach((v, k) => drive._folders.set(k, { ...v }));
    props._store._map.clear(); x.props.forEach((v, k) => props._store._map.set(k, v));
    cache._cache._map.clear(); x.cache.forEach((v, k) => cache._cache._map.set(k, v));
    mail.sent.length = x.mail;
    lockState.busy = false; lockState.held = 0;
    try { g.dbReset_(); } catch (e) { /* */ }
  };
  const LONGN = Number(process.env.ME_MUT_LONG || 0);
  const pick = () => (LONGN ? 'Ă'.repeat(LONGN) : WEIRD[Math.floor(Math.random() * WEIRD.length)]);
  const mutate = (req) => {
    const p = req.payload;
    if (!p || typeof p !== 'object' || Array.isArray(p) || SKIP_MUT.test(req.action || '')) return;
    const keys = Object.keys(p);
    if (!keys.length) return;
    const tries = [];
    keys.forEach((k) => { tries.push([k, pick()]); if (!LONGN) tries.push([k, pick()]); });
    keys.filter((k) => Array.isArray(p[k]) && p[k].length && typeof p[k][0] === 'object' && p[k][0]).forEach((k) => {
      Object.keys(p[k][0]).forEach((sub) => { const arr = p[k].map((x) => ({ ...x })); arr[0][sub] = pick(); tries.push([k, arr]); });
    });
    const S0 = snap();
    for (const [k, v] of tries.slice(0, 40)) {
      if (CNT) fs.appendFileSync(CNT, req.action + '\n');
      const p2 = { ...p };
      if (v === undefined) delete p2[k]; else p2[k] = v;
      const r2 = { ...req, payload: p2, operation_id: req.operation_id ? crypto.randomUUID() : undefined };
      const before = logs.length;
      let res;
      try { res = JSON.parse(g.doPost({ postData: { contents: JSON.stringify(r2) } }).getContent()); } catch (e) { res = { code: 'THROW', e: String((e && e.stack) || e) }; }
      restore(S0);
      if (res.code === 'INTERNAL_ERROR' || res.code === 'THROW') {
        const log = logs.slice(before).find((l) => /INTERNAL_ERROR/.test(l)) || res.e || '';
        fs.appendFileSync(MUT, JSON.stringify({ file, action: req.action, field: k, value: JSON.stringify(v === undefined ? '<deleted>' : v).slice(0, 120), err: String(log).slice(0, 900) }) + '\n');
      }
    }
  };

  /* ---------- máy giả theo phiên: bootstrap + changes so với bootstrap mới ---------- */
  const devices = new Map(); // token → {epoch, device_id, app_version, cursor, recs: {type: Map}, boot}
  const raw = (dev, action, payload) => {
    try { g.dbReset_(); } catch (e) { /* */ }
    const r = { api_contract_version: '1.0', action, payload, device_id: dev.device_id, app_version: dev.app_version, dataset_epoch: dev.epoch, token: dev.token };
    try { return JSON.parse(g.doPost({ postData: { contents: JSON.stringify(r) } }).getContent()); } catch (e) { return { ok: false, code: 'THROW' }; }
  };
  const KEYS = () => { const k = {}; g.SYNC_ENTITIES_.forEach((e) => { k[e.type] = g.sheetSchema_(e.sheet).key; }); return k; };
  const fullBoot = (dev) => {
    let tok = null, cursor = null, first = null;
    const acc = {};
    for (let i = 0; i < 200; i++) {
      const r = raw(dev, 'sync.bootstrap', tok ? { page_token: tok, sync_cursor: cursor } : {});
      if (!r.ok) return { err: r.code };
      if (!first) first = r.data;
      cursor = r.data.sync_cursor;
      for (const [t, list] of Object.entries(r.data.records || {})) (acc[t] = acc[t] || []).push(...list);
      tok = r.data.next_page_token;
      if (!tok) break;
    }
    const keys = KEYS(), recs = {};
    for (const [t, list] of Object.entries(acc)) recs[t] = new Map(list.map((x) => [x[keys[t]], x]));
    return { cursor, recs, boot: { perm: first.permissions && first.permissions.perm_version, sv: first.server_version, dot: first.released_dot } };
  };
  const pull = (dev) => {
    for (let i = 0; i < 40; i++) {
      const r = raw(dev, 'sync.changes', { cursor: dev.cursor, limit: 500 });
      if (!r.ok) return r.code;
      const d = r.data;
      if (d.perm_version !== dev.boot.perm || (d.server_version && d.server_version !== dev.boot.sv) || Number(d.released_dot) !== Number(dev.boot.dot || 0)) {
        const b = fullBoot(dev); if (b.err) return b.err; Object.assign(dev, b); return null;
      }
      for (const ch of d.changes) {
        const m = dev.recs[ch.entity_type] = dev.recs[ch.entity_type] || new Map();
        if (ch.op === 'TOMBSTONE') m.delete(ch.entity_id); else m.set(ch.entity_id, ch.data);
      }
      dev.cursor = d.next_cursor;
      if (!d.has_more) { prune(dev); return null; }
    }
    prune(dev);
    return null;
  };
  // như js/sync.js dropRetiredTypes (d4.47): loại hồ sơ điện nước đã gỡ không giữ trên máy
  const prune = (dev) => { for (const t of ['METER', 'METER_SEGMENT', 'METER_READING', 'METER_EVENT', 'TARIFF']) delete dev.recs[t]; };
  const parity = (where) => {
    for (const [token, dev] of [...devices]) {
      const e = pull(dev);
      if (e) { devices.delete(token); continue; }
      const fresh = fullBoot(dev);
      if (fresh.err) { devices.delete(token); continue; }
      fs.appendFileSync(PAR + '.n', '1');
      const types = new Set([...Object.keys(dev.recs), ...Object.keys(fresh.recs)]);
      const out = [];
      for (const t of types) {
        const a = dev.recs[t] || new Map(), b = fresh.recs[t] || new Map();
        for (const [id, x] of a) {
          if (!b.has(id)) out.push({ kind: 'extra', t, id });
          else if (JSON.stringify(x) !== JSON.stringify(b.get(id))) {
            const y = b.get(id);
            out.push({ kind: 'stale', t, id, cols: Object.keys(y).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).join(',') });
          }
        }
        for (const id of b.keys()) if (!a.has(id)) out.push({ kind: 'missing', t, id });
      }
      if (out.length) {
        fs.appendFileSync(PAR, JSON.stringify({ file, where, user: dev.user, n: out.length, real: out.length, sample: out.slice(0, 4) }) + '\n');
        // sửa máy theo bản mới để lỗi sau không lặp lại lỗi cũ
        dev.recs = fresh.recs; dev.cursor = fresh.cursor; dev.boot = fresh.boot;
      }
    }
  };
  const track = (req) => {
    if (!PAR || !req || !req.token || devices.has(req.token) || /^(auth\.|pin\.|system\.reset|poc\.)/.test(req.action || '')) return;
    const dev = { token: req.token, epoch: req.dataset_epoch, device_id: req.device_id, app_version: req.app_version };
    const who = raw(dev, 'account.view', {});
    if (!who.ok || who.data.session_kind !== 'FULL') return;
    dev.user = who.data.user.employee_code;
    const b = fullBoot(dev);
    if (b.err) return;
    Object.assign(dev, b);
    devices.set(req.token, dev);
  };

  /* ---------- gửi lại, đứt giữa lượt ghi ---------- */
  const CUTS = Number(process.env.ME_RESEND_CUTS || 6);
  const VOL = { AuthAttempts: 1, Sessions: 1, AuditLogs: 1, Operations: 1, SystemState: 1 };
  const VOLCOL = /^(sync_revision|created_at|updated_at|refreshed_at|i18n_meta|.*_at|qr_key|drive_file_id|thumb_drive_file_id|pin_hash|salt|size_bytes)$/;
  const tables = () => {
    try { g.dbReset_(); } catch (e) { return {}; }
    const out = {};
    for (const name of Object.keys(g.SHEETS)) {
      if (VOL[name]) continue;
      let rows; try { if (!g.book_(g.sheetSchema_(name).book).getSheetByName(name)) continue; rows = g.readRows_(name); } catch (e) { continue; }
      const key = g.sheetSchema_(name).key;
      out[name] = rows.map((r) => { const o = {}; Object.keys(r).forEach((k) => { if (k === '__row' || k === key || VOLCOL.test(k)) return; const v = r[k]; o[k] = typeof v === 'string' && /^[0-9a-f]{8}-/.test(v) ? '#' : v; }); return JSON.stringify(o); }).sort();
    }
    return out;
  };
  const rawRows = () => { const o = {}; for (const [id, b] of ssApp._books) b._sheets.forEach((sh) => { if (!VOL[sh._name]) o[id + sh._name] = JSON.stringify(sh._rows); }); return o; };
  const send = (req) => { try { return JSON.parse(g.doPost({ postData: { contents: JSON.stringify(req) } }).getContent()); } catch (e) { return { code: 'THROW', e: String(e) }; } };
  const diffT = (a, b) => Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => { const x = a[k] || [], y = b[k] || []; return { t: k, want: x.length, got: y.length, miss: x.filter((r) => !y.includes(r)).slice(0, 1), extra: y.filter((r) => !x.includes(r)).slice(0, 1) }; });
  const resend = (req) => {
    const S0 = snap();
    const names = ['insertRows_', 'writeCells_', 'writeRow_', 'writeRowBlock_', 'writeRowsBulk_', 'deleteWhere_'];
    const real = {}; names.forEach((n) => { real[n] = g[n]; });
    let n = 0, cut = 0, armed = false;
    names.forEach((nm) => { if (real[nm]) g[nm] = (...a) => { if (armed) { n++; if (cut && n === cut) { cut = 0; throw new Error('Service Spreadsheets failed'); } } return real[nm](...a); }; });
    const log = (o) => fs.appendFileSync(RES, JSON.stringify({ file, action: req.action, sub: req.payload.op && req.payload.op.action, ...o }) + '\n');
    try {
      armed = true;
      const r1 = send(req); armed = false;
      const total = n;
      if (!(r1.ok && r1.state === 'COMMITTED' && r1.code === 'OK')) return;
      fs.appendFileSync(RES + '.n', '1');
      const want = tables(), w0 = rawRows();
      const r2 = send(req);
      const w1 = rawRows();
      const moved = Object.keys(w1).filter((k) => w1[k] !== w0[k]).map((k) => k.slice(-30));
      if (r2.code !== 'DUPLICATE_OPERATION' || moved.length) log({ kind: 'dup', code: r2.code, err: (r2.errors || []).map((x) => x.field + ':' + x.code).join(), moved });
      else if (r1.record_version !== r2.record_version) log({ kind: 'dup_version', a: r1.record_version, b: r2.record_version });
      const picks = new Set(); for (let i = 0; i < CUTS; i++) picks.add(1 + Math.floor(Math.random() * total));
      for (const k of picks) {
        restore(S0); n = 0; cut = k; armed = true;
        const a = send(req); armed = false; cut = 0;
        const b = a.ok ? a : send(req);
        fs.appendFileSync(RES + '.n', '2');
        if (!b.ok) { log({ kind: 'cut', at: k + '/' + total, first: a.code, code: b.code, err: (b.errors || []).map((x) => x.field + ':' + x.code).join() }); continue; }
        const d = diffT(want, tables());
        if (d.length) log({ kind: 'cut_diff', at: k + '/' + total, first: a.code, code: b.code, d: d.slice(0, 3) });
      }
    } finally { names.forEach((nm) => { g[nm] = real[nm]; }); restore(S0); }
  };

  return {
    before(req) {
      if (!req || typeof req !== 'object') return;
      if (RES && req.operation_id && req.payload && typeof req.payload === 'object' && !/^(system\.reset|import\.|archive|poc)/.test(req.action || '')) resend(req);
      if (MUT) mutate(req);
      if (AUD) { const now = takeSync(); diffSync(snapSync, now, 'between:' + lastAction + '->' + req.action); snapSync = now; }
    },
    after(req) {
      if (PAR && req && typeof req === 'object') {
        if (devices.size > 6) devices.delete(devices.keys().next().value);
        if (req.operation_id || /^(user\.|permission\.|settings\.|catalog\.|report\.definition|annual_plan|admin|archive|backup)/.test(req.action || '')) parity('in:' + req.action);
        track(req);
      }
      if (!AUD || !req || typeof req !== 'object') return;
      const now = takeSync(); lastAction = req.action; diffSync(snapSync, now, 'in:' + lastAction); snapSync = now;
    }
  };
}
