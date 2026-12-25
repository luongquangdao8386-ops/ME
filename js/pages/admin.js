// Quản trị (5.2): Người dùng và PIN tạm, Phân quyền, Sao lưu, Nhật ký thao tác, Trạng thái hệ thống — cần mạng
import { api, bi, biText, esc, badge, fmtDateTime, fmtNumber, session, uuid, resMsg, APP_BASE_URL } from '../core.js';
import { $, $$, h, ICON, dialog, toast } from '../ui.js';
import { isWide, RELEASED_DOT } from '../shell.js';
import { roleLevel, isOwner, mapOf, CODE, recs } from '../data.js';
import { textInput, selectInput, dateInput, wireForm, readField, showErrors, writeWithPin, busy, evBtn } from '../form.js';
import { callWithPin } from './account.js';
import { handleWriteError } from './equipment.js';
import { rememberReportLogo } from '../report-logo.js';

// d4.47 (Tách điện nước – Phiên 3): bỏ vai trò Đọc điện nước và module Điện nước (điện nước chuyển sang app Checksheet)
const SUBROLES = ['KY_THUAT', 'HD_KD', 'THU_KHO', 'BAO_SU_CO'];
const MODULES = ['equipment', 'maintenance', 'repairs', 'warehouse', 'reports', 'circuits', 'contracts', 'inspections', 'catalog', 'users', 'notifications', 'audit', 'backup', 'system'];
const FLAGS = ['V', 'C', 'E', 'A', 'I', 'X', '$', 'R'];
const SUBROLE_MODULES = { KY_THUAT: ['equipment', 'warehouse', 'maintenance', 'repairs', 'circuits'], HD_KD: ['contracts', 'inspections'], THU_KHO: ['warehouse'], BAO_SU_CO: ['repairs'] };

const moduleLabel = (m) => bi((['catalog', 'users', 'notifications', 'audit', 'backup', 'system'].includes(m) ? 'perm_module.' : 'module.') + m);
const errBox = (r) => `<div class="card">${esc(resMsg(r))}</div>`;
const spinner = '<div class="spinner" role="status"></div>';

/** Offline: màn quản trị chỉ hiện "Cần kết nối mạng" */
function offline(view) {
  if (navigator.onLine) return false;
  view.innerHTML = `<div class="card empty-state">${ICON.sync}<p class="muted">${bi('sync.need_network')}</p></div>`;
  return true;
}

async function confirmBox(titleKey, textKey, okKey = 'btn.confirm', kind = 'primary') {
  return dialog({ title: bi(titleKey), body: `<p>${bi(textKey)}</p>`, actions: [{ label: bi('btn.cancel'), value: false }, { label: bi(okKey), kind, value: true }] });
}

/** Hỏi một ô chữ (lý do…). Trả chuỗi hoặc null */
async function askText(titleKey, labelKey, { required = true } = {}) {
  const v = await dialog({
    title: bi(titleKey),
    body: `<label class="lbl">${bi(labelKey)}</label><input class="inp" id="ask-text" maxlength="300" autocomplete="off">`,
    actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('btn.confirm'), kind: 'primary', read: (w) => $('#ask-text', w).value.trim() }]
  });
  if (v === null) return null;
  if (required && !v) { toast(bi('field.reason_required'), 'err'); return null; }
  return v;
}

/* ====================== Người dùng và PIN tạm ====================== */

function userStatus(u) {
  if (!u.active) return badge('user_status.DISABLED');
  const parts = [];
  if (u.pin_locked) parts.push(badge('adm.user.pin_locked'));
  parts.push(badge(u.must_change_pin ? 'user_status.MUST_CHANGE_PIN' : 'user_status.ACTIVE'));
  return parts.join(' ');
}
const levelText = (u) => bi('level.' + u.role_level) + (u.is_system_owner ? ` <span class="badge t-navy">${bi('level.owner')}</span>` : '');
/** Vai trò cấp 2 + vai trò đã gỡ còn trên tài khoản (máy chủ ≥ d4.47 gửi retired_subroles) */
const subText = (u) => [(u.subroles || []).map((s) => bi('subrole.' + s)).join(', '),
  ...(u.retired_subroles || []).map((s) => `<span class="badge t-amber sub-retired">${bi('subrole_retired.' + s)}</span>`)].filter(Boolean).join(' ');
const hasRetired = (u) => !!(u.retired_subroles && u.retired_subroles.length);

/** PIN tạm: hiện một lần (3.6) */
/** PIN tạm chỉ có trong phản hồi đầu: mất phản hồi (gửi lại, máy chủ báo đã ghi) thì nói rõ phải cấp lại (d4.61) */
async function showTempPin(code, res) {
  const { temp_pin: pin, temp_pin_expires_at: expires } = res.data || {};
  if (!pin) {
    await dialog({ title: `${bi('adm.user.temp_pin_title')} · ${esc(code)}`, body: `<p class="banner warn">${bi('adm.user.temp_pin_lost')}</p>`, actions: [{ label: bi('btn.close'), kind: 'primary', value: true }] });
    return;
  }
  // Số giờ theo hạn máy chủ trả (Cấu hình → temp_pin_hours không gửi xuống app)
  const left = Math.round((Date.parse(expires) - Date.parse(res.server_time)) / 3600000);
  const hours = left > 0 ? left : 72;
  await dialog({
    title: `${bi('adm.user.temp_pin_title')} · ${esc(code)}`,
    body: `<p class="temp-pin" aria-label="PIN">${esc(pin)}</p>
      <p class="banner warn">${bi('adm.user.temp_pin_once', { H: hours })}</p>
      ${expires ? `<p class="muted small">${bi('adm.user.temp_pin_until')}: ${esc(fmtDateTime(expires))}</p>` : ''}`,
    actions: [{ label: bi('btn.close'), kind: 'primary', value: true }]
  });
}

function roleFields(rec) {
  const lv = String(rec.role_level || 1);
  return `${selectInput('role_level', 'account.level', [1, 2, 3, 4].map((n) => [String(n), bi('level.' + n)]), lv, { empty: '' })}
    <div class="fld" data-field="subroles" id="sub-wrap"${lv === '2' ? '' : ' hidden'}><label>${bi('account.subroles')}</label>
      ${SUBROLES.map((s) => `<label class="check"><input type="checkbox" data-sub="${s}"${(rec.subroles || []).includes(s) ? ' checked' : ''}><span>${bi('subrole.' + s)}</span></label>`).join('')}
      <div class="ferr" role="alert"></div></div>`;
}
function wireRole(wrap) {
  $('#f-role_level', wrap).addEventListener('change', (e) => { $('#sub-wrap', wrap).hidden = e.target.value !== '2'; });
}
function readRole(wrap) {
  const lvl = Number(readField(wrap, 'role_level'));
  return { role_level: lvl, subroles: lvl === 2 ? $$('[data-sub]', wrap).filter((i) => i.checked).map((i) => i.dataset.sub) : [] };
}

/** Thêm người dùng (C4, PIN) */
async function addUserDialog() {
  const wrap = h(`<div class="modal" role="dialog" aria-modal="true"><div class="modal-card form-card">
    <h2>${bi('adm.user.add')}</h2>
    ${textInput('employee_code', 'adm.user.code', '', { required: true, maxlength: 40, upper: true })}
    ${textInput('display_name', 'account.display_name', '', { required: true, maxlength: 80 })}
    ${textInput('email', 'adm.user.email', '', { maxlength: 120, inputmode: 'email' })}
    ${roleFields({ role_level: 1 })}
    <p class="form-err err"></p>
    <div class="modal-actions"><button type="button" class="btn" data-x="cancel">${bi('btn.cancel')}</button><button type="button" class="btn primary" data-x="save">${bi('btn.save')}</button></div></div></div>`);
  document.body.appendChild(wrap);
  wireForm(wrap);
  wireRole(wrap);
  return new Promise((resolve) => {
    $('[data-x="cancel"]', wrap).addEventListener('click', () => { wrap.remove(); resolve(false); });
    $('[data-x="save"]', wrap).addEventListener('click', async (ev) => {
      const p = { user_id: uuid(), employee_code: readField(wrap, 'employee_code'), display_name: readField(wrap, 'display_name'), email: readField(wrap, 'email'), ...readRole(wrap) };
      const errs = [];
      if (!p.employee_code) errs.push({ field: 'employee_code', key: 'field.required' });
      if (!p.display_name) errs.push({ field: 'display_name', key: 'field.required' });
      if (errs.length) { showErrors(wrap, errs); return; }
      busy(evBtn(ev), true);
      const res = await writeWithPin('user.create', p);
      busy(evBtn(ev), false);
      if (res.ok) {
        wrap.remove();
        await showTempPin((res.data && res.data.employee_code) || p.employee_code, res);
        resolve(true); return;
      }
      if (res.code === 'VALIDATION_ERROR') { showErrors(wrap, res.errors); return; }
      wrap.remove();
      if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
      resolve(false);
    });
  });
}

/** Đổi cấp/vai trò (C4, PIN) */
async function setRoleDialog(u) {
  const wrap = h(`<div class="modal" role="dialog" aria-modal="true"><div class="modal-card form-card">
    <h2>${bi('btn.set_role')} · ${esc(u.employee_code)}</h2>
    ${textInput('display_name', 'account.display_name', u.display_name, { required: true, maxlength: 80 })}
    ${textInput('email', 'adm.user.email', u.email || '', { maxlength: 120, inputmode: 'email' })}
    ${roleFields(u)}
    ${hasRetired(u) ? `<p class="banner warn small" id="role-retired">${bi('adm.user.retired_note')}</p>` : ''}
    <p class="muted small">${bi('adm.user.role_note')}</p>
    <p class="form-err err"></p>
    <div class="modal-actions"><button type="button" class="btn" data-x="cancel">${bi('btn.cancel')}</button><button type="button" class="btn primary" data-x="save">${bi('btn.save')}</button></div></div></div>`);
  document.body.appendChild(wrap);
  wireForm(wrap);
  wireRole(wrap);
  return new Promise((resolve) => {
    $('[data-x="cancel"]', wrap).addEventListener('click', () => { wrap.remove(); resolve(false); });
    $('[data-x="save"]', wrap).addEventListener('click', async (ev) => {
      const p = { user_id: u.user_id, display_name: readField(wrap, 'display_name'), email: readField(wrap, 'email'), ...readRole(wrap) };
      busy(evBtn(ev), true);
      const res = await writeWithPin('user.setRole', p, { expected_version: u.record_version });
      busy(evBtn(ev), false);
      if (res.ok) { wrap.remove(); toast(bi('form.saved'), 'ok'); resolve(true); return; }
      if (res.code === 'VALIDATION_ERROR') { showErrors(wrap, res.errors); return; }
      wrap.remove();
      if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
      resolve(false);
    });
  });
}

async function userAction(u, kind) {
  let payload = { user_id: u.user_id };
  if (kind === 'lock') {
    const reason = await askText('btn.lock', 'field.reason');
    if (!reason) return false;
    payload.reason = reason;
  } else if (kind === 'reset' && !await confirmBox('btn.reset_pin', 'adm.user.confirm_reset')) return false;
  else if (kind === 'revoke' && !await confirmBox('btn.revoke_sessions', 'adm.user.confirm_revoke')) return false;
  const action = { lock: 'user.lock', unlock: 'user.unlock', reset: 'user.resetPin', revoke: 'user.revokeSessions' }[kind];
  const res = await writeWithPin(action, payload, { expected_version: u.record_version });
  if (res.ok) {
    if (kind === 'reset') await showTempPin(u.employee_code, res);
    else toast(bi('form.saved'), 'ok');
    return true;
  }
  if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  return false;
}

/** Xóa hẳn tài khoản đã khóa (d4.72) — một người hoặc cả danh sách, một lượt gọi. Máy chủ giữ tên cho phiếu và nhật ký cũ */
async function deleteUsers(list) {
  const names = list.map((u) => `<li><strong>${esc(u.employee_code)}</strong> · ${esc(u.display_name)}</li>`).join('');
  const sure = await dialog({
    title: bi('adm.user.delete_title', { N: list.length }),
    body: `<ul class="del-users">${names}</ul><p>${bi('adm.user.delete_note')}</p>`,
    actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('btn.delete'), kind: 'primary danger', value: true }]
  });
  if (!sure) return false;
  const res = await writeWithPin('user.delete', { user_ids: list.map((u) => u.user_id) });
  if (res.ok) { toast(bi('adm.user.deleted', { N: list.length }), 'ok'); return true; }
  if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  return false;
}

// Tài khoản đã khóa (nghỉ việc, không dùng nữa) ẩn mặc định; bấm nút để hiện lại khi cần mở khóa hoặc xóa hẳn
let showLocked = false;
const DELETE_MAX = 100; // giới hạn một lượt của máy chủ

export async function renderUsers(view, { shell }) {
  shell.setScreen({ title: 'admin.users', back: '/account' });
  if (offline(view)) return;
  view.innerHTML = spinner;
  const r = await api('user.view', {}, { retry: true });
  if (!r.ok) { view.innerHTML = errBox(r); return; }
  const c4 = roleLevel() >= 4;
  const me = r.data.me;
  const all = r.data.items;
  const lockedN = all.filter((u) => !u.active).length;
  if (!lockedN) showLocked = false;
  // Máy chủ từ d4.72 mới xóa được; chủ hệ thống không xóa được
  const canDel = r.data.can_delete === true;
  const deletable = canDel ? all.filter((u) => !u.active && !u.is_system_owner && u.user_id !== me).slice(0, DELETE_MAX) : [];
  const items = showLocked ? all : all.filter((u) => u.active);
  const repaint = () => renderUsers(view, { shell });
  const canAct = (u) => c4 && u.user_id !== me && (!u.is_system_owner || isOwner());
  const note = (u) => (u.user_id === me ? `<span class="muted small">${bi('adm.user.self_note')}</span>` : (u.is_system_owner && !isOwner() ? `<span class="muted small">${bi('adm.user.owner_note')}</span>` : ''));
  const actions = (u) => (canAct(u) ? `<div class="row">
      <button type="button" class="btn small" data-act="role" data-id="${esc(u.user_id)}">${ICON.edit}${bi('btn.set_role')}</button>
      <button type="button" class="btn small" data-act="reset" data-id="${esc(u.user_id)}">${bi('btn.reset_pin')}</button>
      ${u.active ? `<button type="button" class="btn small" data-act="lock" data-id="${esc(u.user_id)}">${bi('btn.lock')}</button>` : ''}
      ${!u.active || u.pin_locked ? `<button type="button" class="btn small" data-act="unlock" data-id="${esc(u.user_id)}">${bi('btn.unlock')}</button>` : ''}
      ${u.active ? `<button type="button" class="btn small" data-act="revoke" data-id="${esc(u.user_id)}">${bi('btn.revoke_sessions')}</button>` : ''}
      ${deletable.includes(u) ? `<button type="button" class="btn small danger" data-act="delete" data-id="${esc(u.user_id)}">${ICON.trash}<span>${bi('btn.delete')}</span></button>` : ''}</div>` : note(u));
  const body = isWide()
    ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>${bi('adm.user.code')}</th><th>${bi('account.display_name')}</th><th>${bi('account.level')}</th><th>${bi('account.subroles')}</th><th>${bi('col.status')}</th>${c4 ? `<th>${bi('adm.user.last_login')}</th><th>${bi('adm.user.sessions')}</th>` : ''}<th>${bi('col.actions')}</th></tr></thead>
      <tbody>${items.map((u) => `<tr><td class="code">${esc(u.employee_code)}</td><td>${esc(u.display_name)}${u.email ? `<div class="muted small">${esc(u.email)}</div>` : ''}</td><td>${levelText(u)}</td><td>${subText(u)}</td><td>${userStatus(u)}</td>
        ${c4 ? `<td>${esc(fmtDateTime(u.last_login_at) || '—')}</td><td>${u.active_sessions || 0}</td>` : ''}<td>${actions(u)}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="cards">${items.map((u) => `<div class="card rec-card"><div class="rec-top"><span class="code">${esc(u.employee_code)}</span><span>${levelText(u)}</span></div>
        <div class="rec-name">${esc(u.display_name)}</div>${u.subroles.length || hasRetired(u) ? `<div class="muted small">${subText(u)}</div>` : ''}
        <div class="rec-badges">${userStatus(u)}</div>
        ${c4 ? `<div class="muted small">${bi('adm.user.last_login')}: ${esc(fmtDateTime(u.last_login_at) || '—')} · ${bi('adm.user.sessions')}: ${u.active_sessions || 0}</div>` : ''}
        <div class="rec-actions">${actions(u)}</div></div>`).join('')}</div>`;
  view.innerHTML = `<div class="toolbar"><div class="row"><span class="muted">${bi('adm.user.total', { N: items.length })}</span>
    ${c4 ? `<button type="button" class="btn small primary" id="u-add">${ICON.plus}${bi('adm.user.add')}</button>` : ''}
    ${lockedN ? `<button type="button" class="btn small" id="u-locked">${bi(showLocked ? 'adm.user.hide_locked' : 'adm.user.show_locked', { N: lockedN })}</button>` : ''}
    ${showLocked && deletable.length > 1 ? `<button type="button" class="btn small danger" id="u-del-all">${ICON.trash}<span>${bi('adm.user.delete_all', { N: deletable.length })}</span></button>` : ''}</div></div>
    ${c4 && showLocked && !canDel ? `<p class="banner warn small" id="u-del-old">${bi('adm.user.delete_old')}</p>` : ''}${body}`;
  if (c4) $('#u-add', view).addEventListener('click', async () => { if (await addUserDialog()) repaint(); });
  if (lockedN) $('#u-locked', view).addEventListener('click', () => { showLocked = !showLocked; repaint(); });
  const delAll = $('#u-del-all', view);
  if (delAll) delAll.addEventListener('click', async () => { if (await deleteUsers(deletable)) repaint(); });
  $$('[data-act]', view).forEach((b) => b.addEventListener('click', async () => {
    const u = all.find((x) => x.user_id === b.dataset.id);
    if (!u) return;
    const act = b.dataset.act;
    const done = act === 'role' ? await setRoleDialog(u) : act === 'delete' ? await deleteUsers([u]) : await userAction(u, act);
    if (done) repaint();
  }));
}

/* ====================== Phân quyền ====================== */

export async function renderPermissions(view, { shell }) {
  shell.setScreen({ title: 'admin.permissions', back: '/account' });
  if (offline(view)) return;
  view.innerHTML = spinner;
  const r = await callWithPin('permission.view', {});
  if (!r.ok) { view.innerHTML = errBox(r); return; }
  const rows = r.data.rows;
  const cell = (lvl, m) => rows.find((x) => x.role_level === lvl && x.module === m);
  const want = new Map(rows.map((x) => [x.role_level + '|' + x.module, x.flags]));
  const changed = () => rows.filter((x) => want.get(x.role_level + '|' + x.module) !== x.flags);
  const chip = (x, f) => {
    const on = want.get(x.role_level + '|' + x.module).includes(f);
    const locked = x.locked.includes(f);
    const allowed = x.ceiling.includes(f) && !locked;
    if (!on && !allowed) return '';
    return `<button type="button" class="pf${on ? ' on' : ''}${allowed ? '' : ' lock'}" data-cell="${x.role_level}|${x.module}" data-f="${esc(f)}" aria-pressed="${on}" title="${esc(biText(locked ? 'adm.perm.locked' : allowed ? 'perm_flag.' + f : 'adm.perm.ceiling'))}">${esc(f)}</button>`;
  };
  view.innerHTML = `<p class="banner warn">${bi('adm.perm.review_note')}</p>
    <p class="muted small">${bi('adm.perm.legend')}</p>
    <div class="table-wrap"><table class="tbl perm"><thead><tr><th>${bi('adm.perm.module')}</th>${[1, 2, 3, 4].map((l) => `<th>C${l} · ${bi('level.' + l)}</th>`).join('')}</tr></thead>
      <tbody>${MODULES.map((m) => `<tr><th scope="row">${moduleLabel(m)}</th>${[1, 2, 3, 4].map((l) => { const x = cell(l, m); return `<td>${x ? FLAGS.map((f) => chip(x, f)).join('') : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="row"><span class="muted" id="p-unsaved"></span><button type="button" class="btn primary" id="p-save" disabled>${bi('btn.save')}</button></div>
    <section class="card"><h2>${bi('adm.perm.subrole_map')}</h2>${SUBROLES.map((s) => `<div class="kv"><span>${bi('subrole.' + s)}</span><strong>${SUBROLE_MODULES[s].map(moduleLabel).join(', ')}</strong></div>`).join('')}</section>`;
  const upd = () => {
    const n = changed().length;
    $('#p-unsaved', view).innerHTML = n ? bi('adm.perm.unsaved', { N: n }) : '';
    $('#p-save', view).disabled = !n;
  };
  $$('.pf', view).forEach((b) => b.addEventListener('click', () => {
    if (b.classList.contains('lock')) { toast(b.title, ''); return; }
    const k = b.dataset.cell, f = b.dataset.f;
    let cur = want.get(k);
    cur = cur.includes(f) ? cur.replace(f, '') : FLAGS.filter((x) => cur.includes(x) || x === f).join('');
    want.set(k, cur);
    b.classList.toggle('on', cur.includes(f));
    b.setAttribute('aria-pressed', String(cur.includes(f)));
    upd();
  }));
  $('#p-save', view).addEventListener('click', async (ev) => {
    const reason = await askText('btn.save', 'field.reason');
    if (!reason) return;
    const changes = changed().map((x) => ({ role_level: x.role_level, module: x.module, flags: want.get(x.role_level + '|' + x.module) }));
    busy(evBtn(ev), true);
    const res = await writeWithPin('permission.edit', { changes, reason });
    busy(evBtn(ev), false);
    if (res.ok) { toast(bi('adm.perm.saved'), 'ok'); renderPermissions(view, { shell }); } else if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  });
}

/* ====================== Sao lưu ====================== */

const WEEKDAY = { MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6, SUNDAY: 7 };
const bkErr = (e) => (e === 'NO_MANIFEST' ? bi('adm.backup.no_manifest') : esc(e));

export async function renderBackup(view, { shell }) {
  shell.setScreen({ title: 'admin.backup', back: '/account' });
  if (offline(view)) return;
  if (!view.querySelector('.bk')) view.innerHTML = spinner;
  const r = await api('backup.view', {}, { retry: true });
  if (!r.ok) { view.innerHTML = errBox(r); return; }
  const d = r.data;
  const restored = d.last_restore_at ? `<p class="banner info">${bi('adm.backup.restored', { T: fmtDateTime(d.last_restore_at), R: d.restored_from_ref })}</p>` : '';
  const list = d.items.length ? (isWide()
    ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>${bi('adm.backup.time')}</th><th>${bi('col.status')}</th><th>${bi('adm.backup.rows')}</th><th>${bi('adm.backup.docs')}</th><th></th></tr></thead>
      <tbody>${d.items.map((b) => `<tr><td>${esc(fmtDateTime(b.created_at) || b.ref)}</td><td>${badge('backup_status.' + b.status)}</td><td>${esc(fmtNumber(b.rows))}</td><td>${esc(fmtNumber(b.documents))}</td>
        <td class="muted small">${b.retry ? bi('adm.backup.retry') : ''}${b.error ? ' ' + bkErr(b.error) : ''}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="cards">${d.items.map((b) => `<div class="card rec-card"><div class="rec-top"><span>${esc(fmtDateTime(b.created_at) || b.ref)}</span>${badge('backup_status.' + b.status)}</div>
        <div class="muted small">${bi('adm.backup.rows')}: ${esc(fmtNumber(b.rows))} · ${bi('adm.backup.docs')}: ${esc(fmtNumber(b.documents))}${b.retry ? ' · ' + bi('adm.backup.retry') : ''}${b.error ? ' · ' + bkErr(b.error) : ''}</div></div>`).join('')}</div>`)
    : `<p class="muted">${bi('adm.backup.none')}</p>`;
  view.innerHTML = `<div class="bk">${restored}
    <section class="card"><h2>${bi('adm.backup.last')}</h2>
      <p>${d.last_backup_at ? `${esc(fmtDateTime(d.last_backup_at))} ${badge('backup_status.' + (d.last_backup_status || 'FAILED'))}` : bi('adm.backup.none')}</p>
      <p class="muted small">${bi('adm.backup.note', { D: biText('weekday.' + (WEEKDAY[d.backup_weekday] || 7)), H: String(d.backup_hour).padStart(2, '0'), N: d.keep_count })}</p>
      ${d.queued || d.running ? `<p class="banner info" id="bk-queued">${bi(d.queued ? 'adm.backup.queued' : 'adm.backup.running')}</p>` : `<button type="button" class="btn primary" id="bk-run">${bi('btn.backup_now')}</button>`}
    </section>${list}</div>`;
  const run = $('#bk-run', view);
  if (run) run.addEventListener('click', async (ev) => {
    busy(evBtn(ev), true);
    const res = await writeWithPin('backup.run', {});
    busy(evBtn(ev), false);
    if (res.ok) renderBackup(view, { shell }); else if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  });
  // Hỏi lại mỗi 5 giây tới khi xong (3.15); dừng khi rời màn
  if (d.queued || d.running) setTimeout(() => { if (view.isConnected && $('#bk-queued', view)) renderBackup(view, { shell }); }, 5000);
}

/* ====================== Nhật ký thao tác ====================== */

const auditFilt = { tab: 'ops', module: '', from: '', to: '' };

function jsonLines(o) {
  if (!o || typeof o !== 'object') return '';
  return Object.keys(o).map((k) => `<div><span class="muted">${esc(k)}:</span> ${esc(typeof o[k] === 'object' ? JSON.stringify(o[k]) : String(o[k]))}</div>`).join('');
}

async function codeLookup() {
  const out = new Map();
  for (const t of ['EQUIPMENT', 'MATERIAL', 'CONTRACT', 'INSPECTION_REQUIREMENT', 'INSPECTION', 'LOCATION', 'VENDOR']) {
    for (const [id, rec] of await mapOf(t)) out.set(id, rec[CODE[t]]);
  }
  return out;
}

export async function renderAudit(view, { shell }) {
  shell.setScreen({ title: 'admin.audit', back: '/account' });
  if (offline(view)) return;
  const c4 = roleLevel() >= 4;
  if (!c4) auditFilt.tab = 'ops';
  const tabs = `<div class="tabs-bar" role="tablist">${['ops', ...(c4 ? ['auth'] : [])].map((t) => `<button type="button" role="tab" class="tab${auditFilt.tab === t ? ' on' : ''}" data-tab="${t}" aria-selected="${auditFilt.tab === t}">${bi('adm.audit.tab_' + t)}</button>`).join('')}</div>`;
  view.innerHTML = tabs + spinner;
  const wireTabs = () => $$('[data-tab]', view).forEach((b) => b.addEventListener('click', () => { auditFilt.tab = b.dataset.tab; renderAudit(view, { shell }); }));
  if (auditFilt.tab === 'auth') {
    const r = await callWithPin('audit.auth', {});
    if (!r.ok) { view.innerHTML = tabs + errBox(r); wireTabs(); return; }
    const d = r.data;
    view.innerHTML = `${tabs}<section class="card tab-body"><h2>${bi('adm.audit.sessions')}</h2>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>${bi('adm.audit.user')}</th><th>${bi('account.this_device')}</th><th>${bi('account.issued')}</th><th>${bi('account.last_seen')}</th><th>${bi('account.expires')}</th></tr></thead>
      <tbody>${d.sessions.map((s) => `<tr><td>${esc(s.user)}</td><td>${esc(s.device_label || '—')}</td><td>${esc(fmtDateTime(s.issued_at))}</td><td>${esc(fmtDateTime(s.last_seen_at))}</td><td>${esc(fmtDateTime(s.expires_at))}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="card"><h2>${bi('adm.audit.attempts')}</h2>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>${bi('adm.audit.time')}</th><th>${bi('adm.audit.action')}</th><th>${bi('col.status')}</th><th>${bi('adm.audit.user')}</th></tr></thead>
      <tbody>${d.attempts.map((a) => `<tr><td>${esc(fmtDateTime(a.occurred_at, true))}</td><td>${bi('auth_kind.' + a.attempt_kind)}</td><td>${badge('auth_outcome.' + a.outcome)}</td><td>${esc(a.user || '—')}</td></tr>`).join('')}</tbody></table></div></section>`;
    wireTabs();
    return;
  }
  const payload = {};
  if (auditFilt.module) payload.module = auditFilt.module;
  if (auditFilt.from) payload.from = auditFilt.from;
  if (auditFilt.to) payload.to = auditFilt.to;
  const r = await api('audit.view', payload, { retry: true });
  if (!r.ok) { view.innerHTML = tabs + errBox(r); wireTabs(); return; }
  const codes = await codeLookup();
  const mods = MODULES.filter((m) => c4 || !['users', 'system', 'backup'].includes(m));
  const ent = (a) => esc(codes.get(a.entity_id) || (a.entity_id ? a.entity_type : ''));
  const items = r.data.items;
  view.innerHTML = `${tabs}<div class="filters tab-body"><div class="row">
      <select class="sel" id="a-mod"><option value="">${bi('adm.audit.module_all')}</option>${mods.map((m) => `<option value="${m}"${auditFilt.module === m ? ' selected' : ''}>${moduleLabel(m)}</option>`).join('')}</select>
      </div><div class="form-grid">${dateInput('a_from', 'adm.audit.from', auditFilt.from)}${dateInput('a_to', 'adm.audit.to', auditFilt.to)}</div>
      <div class="row"><button type="button" class="btn small" id="a-apply">${ICON.search}${bi('btn.filter')}</button></div></div>
    <div class="cards audit">${items.map((a) => `<details class="card rec-card"><summary><div class="rec-top"><span>${esc(fmtDateTime(a.occurred_at, true))}</span><span class="code">${ent(a)}</span></div>
        <div class="rec-name"><span class="muted small">${moduleLabel(a.module)}</span> <code>${esc(a.action)}</code></div>
        <div class="muted small">${bi('adm.audit.user')}: ${esc(a.user_name)}${a.reason ? ` · ${bi('field.reason')}: ${esc(a.reason)}` : ''}</div></summary>
        <div class="kv-grid small"><div><strong>${bi('adm.audit.before')}</strong>${jsonLines(a.before_json) || '—'}</div><div><strong>${bi('adm.audit.after')}</strong>${jsonLines(a.after_json) || '—'}</div></div></details>`).join('') || `<p class="muted">${bi('home.none')}</p>`}</div>
    ${r.data.more ? `<p class="muted small">${bi('adm.audit.more')}</p>` : ''}`;
  wireTabs();
  const re = () => renderAudit(view, { shell });
  $('#a-mod', view).addEventListener('change', (e) => { auditFilt.module = e.target.value; re(); });
  wireForm(view);
  $('#a-apply', view).addEventListener('click', () => {
    const f = readField(view, 'a_from'), t = readField(view, 'a_to');
    if (f === null || t === null) { toast(bi('field.invalid_date'), 'err'); return; }
    auditFilt.from = f || ''; auditFilt.to = t || ''; re();
  });
}

/* ====================== Trạng thái hệ thống ====================== */

function settingValue(s) {
  if (s.type === 'BOOL') return s.value ? '✓' : '✗';
  if (s.type === 'JSON') return esc(JSON.stringify(s.value));
  if (s.type === 'INT' || s.type === 'NUMBER') return esc(fmtNumber(s.value));
  return esc(String(s.value ?? ''));
}

async function editSetting(s) {
  let input;
  if (s.type === 'BOOL') input = `<label class="check"><input type="checkbox" id="f-v"${s.value ? ' checked' : ''}><span>${esc(s.key)}</span></label>`;
  else if (s.options) input = `<select class="inp sel" id="f-v">${s.options.map((o) => `<option${o === s.value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (s.type === 'JSON') input = `<textarea class="inp" id="f-v" rows="3" maxlength="20000">${esc(JSON.stringify(s.value))}</textarea>`;
  else input = `<input class="inp" id="f-v" value="${esc(String(s.value ?? ''))}" ${s.type === 'INT' || s.type === 'NUMBER' ? 'inputmode="decimal"' : ''} autocomplete="off">`;
  const v = await dialog({
    title: bi('adm.status.edit_setting'),
    body: `<p><strong>${esc(s.description_vi)} · ${esc(s.description_zh)}</strong></p><p class="muted small"><code>${esc(s.key)}</code>${s.bounds ? ` · ${esc(s.bounds[0])}–${esc(s.bounds[1])}` : ''} · ${bi('adm.status.default')}: ${esc(JSON.stringify(s.default_value))}</p>
      ${input}<label class="lbl">${bi('field.reason')}</label><input class="inp" id="f-r" maxlength="300">`,
    actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('btn.save'), kind: 'primary', read: (w) => {
      const el = $('#f-v', w);
      let val = el.type === 'checkbox' ? el.checked : el.value.trim();
      if (s.type === 'INT' || s.type === 'NUMBER') val = Number(String(val).replace(/[\s  ]/g, '').replace(',', '.'));
      if (s.type === 'JSON') { try { val = JSON.parse(val); } catch (e) { val = '__bad__'; } }
      return { val, reason: $('#f-r', w).value.trim() };
    } }]
  });
  if (!v) return false;
  const res = await writeWithPin('settings.edit', { changes: { [s.key]: v.val }, reason: v.reason });
  if (res.ok) { toast(bi('form.saved'), 'ok'); return true; }
  if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  return false;
}

export async function renderStatus(view, { shell }) {
  shell.setScreen({ title: 'admin.status', back: '/account' });
  if (offline(view)) return;
  view.innerHTML = spinner;
  const r = await api('system.status', {}, { retry: true });
  if (!r.ok) { view.innerHTML = errBox(r); return; }
  const d = r.data;
  const checks = d.checks.map((c) => {
    let ok = c.status === 'OK', note = c.note ? esc(c.note) : '';
    if (c.key === 'app_base_url' && c.value && c.value !== APP_BASE_URL) { ok = false; note = bi('adm.status.base_mismatch', { U: APP_BASE_URL }); }
    let val = c.value;
    if (c.key === 'spreadsheet_cells' || c.key === 'mail_quota') val = fmtNumber(Number(c.value));
    if (/paused_until$/.test(c.key)) val = c.value ? fmtDateTime(c.value) : '—';
    return `<tr><td>${bi('health.' + c.key)}</td><td>${badge(ok ? 'adm.status.ok' : 'adm.status.warn')}</td><td>${esc(String(val === '' ? '—' : val))}${note ? `<div class="muted small">${note}</div>` : ''}</td></tr>`;
  }).join('');
  view.innerHTML = `<section class="card"><p class="muted small">${bi('adm.status.checked_at', { T: fmtDateTime(d.checked_at) })} · ${bi('adm.status.maint_note')}</p>
      <div class="table-wrap"><table class="tbl"><tbody>${checks}</tbody></table></div></section>
    <section class="card"><h2>${bi('adm.status.settings')}</h2>
      <div class="table-wrap"><table class="tbl settings"><tbody>${d.settings.map((s) => `<tr><td>${esc(s.description_vi)} · ${esc(s.description_zh)}<div class="muted small"><code>${esc(s.key)}</code></div></td>
        <td>${settingValue(s)}</td><td>${s.key === 'pdf_form_codes' || s.key === 'iso_form_map' ? `<a class="btn small" href="#/admin/${s.key === 'iso_form_map' ? 'iso-map' : 'form-codes'}">${ICON.edit}${bi('btn.edit')}</a>`
          : s.readonly ? badge('adm.status.readonly') : `<button type="button" class="btn small" data-set="${esc(s.key)}">${ICON.edit}${bi('btn.edit')}</button>`}</td></tr>`).join('')}</tbody></table></div></section>`;
  $$('[data-set]', view).forEach((b) => b.addEventListener('click', async () => {
    const s = d.settings.find((x) => x.key === b.dataset.set);
    if (s && await editSetting(s)) renderStatus(view, { shell });
  }));
}

/* ====================== Logo trên báo cáo (d4.11) ====================== */

const LOGO_MAX_EDGE = 800;
const LOGO_MAX_BYTES = 1048576;

const blobB64 = (blob) => new Promise((ok, fail) => {
  const fr = new FileReader();
  fr.onload = () => ok(String(fr.result).split(',')[1]);
  fr.onerror = () => fail(fr.error);
  fr.readAsDataURL(blob);
});

/** Ảnh người dùng chọn → PNG/JPEG cạnh dài ≤ 800 px, ≤ 1 MB (PNG giữ nền trong suốt; quá lớn thì JPEG nền trắng) */
async function shrinkLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    if (!w0 || !h0) throw new Error('size');
    const k = Math.min(1, LOGO_MAX_EDGE / Math.max(w0, h0));
    if (k === 1 && file.size <= LOGO_MAX_BYTES) return { b64: await blobB64(file), mime: file.type };
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w0 * k)); cv.height = Math.max(1, Math.round(h0 * k));
    const g = cv.getContext('2d');
    const toBlob = (type, q) => new Promise((ok) => cv.toBlob(ok, type, q));
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, cv.width, cv.height);
    let blob = file.type === 'image/png' ? await toBlob('image/png') : await toBlob('image/jpeg', 0.92);
    if (blob && blob.size > LOGO_MAX_BYTES) {
      g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      blob = await toBlob('image/jpeg', 0.88);
    }
    if (!blob) throw new Error('encode');
    return { b64: await blobB64(blob), mime: blob.type };
  } finally { URL.revokeObjectURL(url); }
}

/** Mẫu đầu trang PDF: logo cao 56 px trên nền trang giấy */
const logoPageHtml = (url) => `<div class="logo-page"><img class="paper-logo" src="${esc(url)}" alt=""><div class="logo-page-lines"><i></i><i></i><i></i></div></div>`;

export async function renderReportLogo(view, { shell }) {
  shell.setScreen({ title: 'admin.report_logo', back: '/account' });
  if (offline(view)) return;
  view.innerHTML = spinner;
  const r = await api('report.logo.get', {}, { retry: true });
  if (!r.ok) { view.innerHTML = errBox(r); return; }
  const cur = await rememberReportLogo(r.data.rev ? { rev: r.data.rev, mime: r.data.mime_type, b64: r.data.content_b64 } : null);
  view.innerHTML = `<section class="card"><h2>${bi('admin.report_logo')}</h2>
      <p class="muted small">${bi('logo.where')}</p>
      ${cur ? `<p class="lbl">${bi('logo.current')}</p><img class="logo-big" id="lg-cur" src="${esc(cur.url)}" alt="">
        <p class="muted small">${bi('logo.preview_note')}</p>${logoPageHtml(cur.url)}` : `<p class="banner" id="lg-none">${bi('logo.none')}</p>`}
      <p class="muted small">${bi('logo.hint')}</p>
      <div class="row"><label class="btn file${cur ? '' : ' primary'}">${ICON.upload}<span>${bi(cur ? 'logo.replace' : 'logo.upload')}</span><input type="file" id="lg-file" accept="image/png,image/jpeg" hidden></label>
        ${cur ? `<button type="button" class="btn danger" id="lg-remove">${ICON.trash}<span>${bi('logo.remove')}</span></button>` : ''}</div></section>`;
  const again = () => renderReportLogo(view, { shell });
  $('#lg-file', view).addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.type !== 'image/png' && f.type !== 'image/jpeg') { toast(bi('logo.bad_type'), 'err'); return; }
    let out;
    try { out = await shrinkLogo(f); } catch (err) { toast(bi('logo.bad_type'), 'err'); return; }
    const yes = await dialog({
      title: bi('admin.report_logo'),
      body: `<p class="muted small">${bi('logo.preview_note')}</p>${logoPageHtml(`data:${out.mime};base64,${out.b64}`)}`,
      actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('btn.save'), kind: 'primary', value: true }]
    });
    if (!yes) return;
    const res = await writeWithPin('report.logo.set', { content_b64: out.b64, mime_type: out.mime });
    if (res.ok) { await rememberReportLogo({ rev: res.data.rev, mime: out.mime, b64: out.b64 }); toast(bi('logo.saved'), 'ok'); again(); return; }
    if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  });
  const rm = $('#lg-remove', view);
  if (rm) rm.addEventListener('click', async () => {
    const yes = await dialog({ title: bi('logo.remove'), body: `<p>${bi('logo.remove_confirm')}</p>`,
      actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('logo.remove'), kind: 'danger', value: true }] });
    if (!yes) return;
    const res = await writeWithPin('report.logo.set', { remove: true });
    if (res.ok) { await rememberReportLogo(null); toast(bi('logo.removed'), 'ok'); again(); return; }
    if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  });
}

/* ====================== Mã biểu mẫu trên PDF (d4.21) ====================== */

/** Loại PDF cố định: [khóa trong pdf_form_codes, nhãn, đợt]; '__annual' = Settings annual_plan_form_code (có từ d4.18) */
const FORM_KINDS = [
  ['__annual', 'fc.annual_plan', 5], ['ANNUAL_MONTH', 'fc.annual_month', 5], ['WORK_ORDER', 'fc.work_order', 3],
  ['REPAIR', 'fc.repair', 3], ['EQUIPMENT', 'fc.equipment', 3], ['EQUIPMENT_YEAR', 'fc.equipment_year', 3],
  ['DOSSIER', 'fc.dossier', 3], ['DOSSIER_INSPECTIONS', 'fc.dossier_insp', 3], ['DOSSIER_SERVICES', 'fc.dossier_svc', 3]
];

/** Ghi lại cài đặt gửi xuống app sau khi sửa (bộ nhớ + bản bootstrap trên máy) */
async function applyClientSettings(list) {
  const map = {};
  (list || []).filter((x) => x.client).forEach((x) => { map[x.key] = x.value; });
  session.settings = { ...(session.settings || {}), ...map };
  const { getMeta, setMeta } = await import('../sync.js');
  const b = await getMeta('bootstrap');
  if (b) { b.settings = { ...(b.settings || {}), ...map }; await setMeta('bootstrap', b); }
}

export async function renderFormCodes(view, { shell }) {
  shell.setScreen({ title: 'admin.form_codes', back: '/account' });
  if (offline(view)) return;
  const st = session.settings || {};
  const codes = st.pdf_form_codes && typeof st.pdf_form_codes === 'object' ? st.pdf_form_codes : null;
  const defs = RELEASED_DOT >= 3 ? (await recs('REPORT_DEFINITION')).filter((d) => !d.archived_at)
    .sort((a, b) => (a.builtin === b.builtin ? 0 : a.builtin ? -1 : 1) || String(a.code).localeCompare(String(b.code))) : [];
  const rows = [
    ...FORM_KINDS.filter((k) => RELEASED_DOT >= k[2]).map(([key, lab]) => [key, bi(lab), key === '__annual' ? st.annual_plan_form_code || '' : (codes || {})[key] || '']),
    ...defs.map((d) => [d.code, `${esc(d.title_vi || d.code)}${d.title_zh && d.title_zh !== d.title_vi ? ` · <span lang="zh">${esc(d.title_zh)}</span>` : ''} <span class="muted small code">${esc(d.code)}</span>`, (codes || {})[d.code] || ''])
  ];
  view.innerHTML = `<section class="card"><h2>${bi('admin.form_codes')}</h2>
      <p class="muted small">${bi('fc.help')}</p>
      ${codes ? '' : `<p class="banner" id="fc-old">${bi('fc.server_old')}</p>`}
      <div class="table-wrap"><table class="tbl fc-table"><thead><tr><th>${bi('fc.col.kind')}</th><th>${bi('ap.form_code')}</th></tr></thead>
      <tbody>${rows.map(([key, label, val]) => `<tr><td>${label}</td><td><input class="inp" data-fc="${esc(key)}" value="${esc(val)}" maxlength="40" autocomplete="off" aria-label="${esc(biText('ap.form_code'))}" ${codes ? '' : 'disabled'}></td></tr>`).join('')}</tbody></table></div>
      <label class="lbl" for="fc-reason">${bi('field.reason')}</label><input class="inp" id="fc-reason" maxlength="300">
      <div class="row"><button type="button" class="btn primary" id="fc-save" ${codes ? '' : 'disabled'}>${ICON.check}<span>${bi('btn.save')}</span></button></div></section>`;
  const btn = $('#fc-save', view);
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const map = {};
    let annual = null;
    $$('[data-fc]', view).forEach((el) => {
      const v = el.value.trim().replace(/\s+/g, ' ');
      if (el.dataset.fc === '__annual') annual = v;
      else if (v) map[el.dataset.fc] = v;
    });
    const changes = { pdf_form_codes: map };
    if (annual !== null) changes.annual_plan_form_code = annual;
    busy(btn, true);
    const res = await writeWithPin('settings.edit', { changes, reason: $('#fc-reason', view).value.trim() });
    busy(btn, false);
    if (res.ok) { await applyClientSettings(res.data.settings); toast(bi('form.saved'), 'ok'); renderFormCodes(view, { shell }); return; }
    if (res.code !== 'REAUTH_REQUIRED') await handleWriteError(res);
  });
}
