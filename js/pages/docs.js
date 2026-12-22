// Tab Tài liệu (EQ-04, MAT-02): ảnh LINK_VIEW hiện bằng URL lh3, tài liệu riêng tư tải qua máy chủ (2.6, 3.10)
import { bi, biText, esc, fmtDate, fmtNumber, badge, biName, nameText, session, uuid, resMsg } from '../core.js';
import { ICON, toast, dialog, h, $, $$ } from '../ui.js';
import { recs, can, canSync, boot } from '../data.js';
import { afterCommit, sendSoon } from '../app.js';
import { enqueue } from '../sync.js';
import { photoOrNull, uploadDoc, queueLostUpload, downloadDoc, shareFileNow, isTouchMobile } from '../media.js';
import { writeOnline, busy } from '../form.js';
import { hasPending } from '../work.js';
import { offlineFiles, offlineFilesAllowed, saveOfflineFile, removeOfflineFile, fileOf } from '../offline-files.js';

const FILE_KINDS = {
  EQUIPMENT: ['MANUAL', 'DRAWING', 'CERTIFICATE', 'OTHER'], MATERIAL: ['MANUAL', 'DRAWING', 'OTHER'],
  INSPECTION: ['CERTIFICATE', 'OTHER', 'INVOICE'], INSPECTION_REQUIREMENT: ['CERTIFICATE', 'OTHER'], CONTRACT: ['CONTRACT', 'INVOICE', 'OTHER'],
  WORK_ORDER: ['OTHER', 'MANUAL'], REPAIR: ['OTHER', 'MANUAL', 'INVOICE']
};
const PHOTO_KIND = { EQUIPMENT: 'PHOTO_EQUIPMENT', MATERIAL: 'PHOTO_MATERIAL', INSPECTION: 'PHOTO_EQUIPMENT', INSPECTION_REQUIREMENT: 'PHOTO_EQUIPMENT', CONTRACT: 'PHOTO_SITE', WORK_ORDER: 'PHOTO_SITE', REPAIR: 'PHOTO_SITE' };
const MODULE_OF = { EQUIPMENT: 'equipment', MATERIAL: 'warehouse', INSPECTION: 'inspections', INSPECTION_REQUIREMENT: 'inspections', CONTRACT: 'contracts', WORK_ORDER: 'maintenance', REPAIR: 'repairs' };
const KEY_OF = { EQUIPMENT: 'equipment_id', MATERIAL: 'material_id', INSPECTION: 'inspection_id', INSPECTION_REQUIREMENT: 'requirement_id', CONTRACT: 'contract_id', WORK_ORDER: 'work_order_id', REPAIR: 'repair_id' };
/** Ảnh/tệp của phiếu đi tuần tự sau thao tác của phiếu trong hàng chờ (5.1.1 mục 2) */
const WORK_TYPES = { WORK_ORDER: 1, REPAIR: 1 };

function keyOf(type) { return KEY_OF[type]; }

/** URL ảnh nhỏ: lh3 đọc được bằng CORS (quyết định sau PoC) */
export function photoSrc(d, w = 400) {
  const id = d.thumb_drive_file_id && w <= 400 ? d.thumb_drive_file_id : d.drive_file_id;
  return id ? `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${w}` : '';
}

/**
 * opts.canUpload: quyết định nút tải lên thay cho quyền theo vai trò (phiếu: chỉ người được giao, người báo);
 * opts.photoButtons: [{key, title_vi, title_zh}] — nút ảnh có sẵn tên (vd ảnh trước/sau của phiếu bảo trì, MT-03);
 * opts.photoOnly: chỉ nút chụp ảnh (người báo sự cố thêm ảnh hiện trường)
 */
export async function docsTabHtml(type, rec, opts = {}) {
  const id = rec[keyOf(type)];
  const docs = (await recs('DOCUMENT')).filter((d) => d.entity_type === type && d.entity_id === id && d.active !== false)
    .sort((a, b) => String(b.document_date || '').localeCompare(String(a.document_date || '')));
  const photos = docs.filter((d) => d.access_scope === 'LINK_VIEW');
  const files = docs.filter((d) => d.access_scope !== 'LINK_VIEW');
  const canUp = opts.canUpload !== undefined ? !!opts.canUpload : ((await can('doc.upload')) && !rec.archived_at);
  const online = navigator.onLine;
  const uid = session.user && session.user.user_id;
  const b = await boot();
  const canPriv = canSync(b, 'doc.setPrivate');
  const canArch = canSync(b, 'doc.archive');
  const lvl = Number(session.user && session.user.role_level) || 0;
  const mineOk = (d) => lvl >= 3 || d.created_by === uid;
  // Tài liệu đã lưu để xem ngoại tuyến (2.6); máy dùng chung không có nút lưu
  const offOk = offlineFilesAllowed();
  const off = new Map((await offlineFiles()).map((v) => [v.document_id, v]));
  const offBtns = (d) => {
    if (!offOk || d.storage_kind === 'LINK') return '';
    const v = off.get(d.document_id);
    if (!v) return `<button type="button" class="btn tiny" data-offsave="${esc(d.document_id)}" ${online ? '' : 'disabled'}>${ICON.download}<span>${bi('btn.download_offline')}</span></button>`;
    return `<button type="button" class="btn tiny primary" data-offopen="${esc(d.document_id)}">${ICON.file}<span>${bi('btn.open')}</span></button>
      ${v.stale && online ? `<button type="button" class="btn tiny" data-offsave="${esc(d.document_id)}">${ICON.download}<span>${bi('btn.download_offline')}</span></button>` : ''}
      <button type="button" class="btn tiny" data-offdel="${esc(d.document_id)}">${bi('btn.remove_offline')}</button>`;
  };
  const offBadge = (d) => {
    const v = off.get(d.document_id);
    return v ? ` · <span class="badge t-green">${bi('doc.offline_saved')}</span>${v.stale ? ` <span class="badge t-amber">${bi('doc.offline_stale')}</span>` : ''}` : '';
  };
  return `
    ${photos.length ? `<div class="photos">${photos.map((d) => `<figure class="photo" data-doc="${esc(d.document_id)}">
      ${d.drive_sharing_state === 'LINK_SHARED' && d.drive_file_id ? `<a href="${esc(photoSrc(d, 1600))}" target="_blank" rel="noopener noreferrer"><img src="${esc(photoSrc(d))}" alt="${esc(nameText(d, 'title'))}" loading="lazy" referrerpolicy="no-referrer"></a>`
        : `<div class="photo-private">${ICON.lock}<span>${bi('doc_scope.MODULE_VIEW')}</span></div>`}
      <figcaption>${biName(d, 'title')} · ${esc(fmtDate(d.document_date))} ${d.drive_sharing_state !== 'LINK_SHARED' ? badge('sharing.' + d.drive_sharing_state) : ''}
        <span class="doc-act">
        ${d.drive_sharing_state !== 'LINK_SHARED' && d.drive_sharing_state !== 'NOT_SHARED' ? `<button type="button" class="btn tiny" data-dl="${esc(d.document_id)}" ${online ? '' : 'disabled'}>${bi('btn.download')}</button>` : ''}
        ${canPriv && mineOk(d) && d.drive_sharing_state === 'LINK_SHARED' ? `<button type="button" class="btn tiny" data-priv="${esc(d.document_id)}" ${online ? '' : 'disabled'}>${ICON.lock}<span>${bi('btn.set_private')}</span></button>` : ''}
        ${canArch && mineOk(d) ? `<button type="button" class="btn tiny" data-arch="${esc(d.document_id)}" ${online ? '' : 'disabled'} aria-label="${esc(biText('btn.remove'))}">${ICON.trash}</button>` : ''}
        </span></figcaption></figure>`).join('')}</div>` : ''}
    ${files.length ? `<ul class="list docs">${files.map((d) => `<li data-doc="${esc(d.document_id)}">
      <div class="doc-line">${ICON[d.storage_kind === 'LINK' ? 'link' : 'file']}<div class="doc-main"><strong>${biName(d, 'title')}</strong>
        <div class="muted small">${bi('doc_kind.' + d.kind)} · ${esc(fmtDate(d.document_date))}${d.size_bytes ? ' · ' + fmtNumber(Math.ceil(d.size_bytes / 1024)) + ' KB' : ''} · ${badge('doc_scope.' + d.access_scope)}${offBadge(d)}</div></div></div>
      <div class="row doc-act">
        ${d.storage_kind === 'LINK' ? `<a class="btn tiny" href="${esc(d.external_url)}" target="_blank" rel="noopener noreferrer">${bi('doc.link_open')}</a>`
          : `<button type="button" class="btn tiny" data-dl="${esc(d.document_id)}" ${online ? '' : 'disabled'}>${ICON.download}<span>${bi('btn.download')}</span></button>
             <button type="button" class="btn tiny primary" data-open="${esc(d.document_id)}" hidden>${bi('btn.open_save')}</button>
             ${offBtns(d)}`}
        ${canArch && mineOk(d) ? `<button type="button" class="btn tiny" data-arch="${esc(d.document_id)}" ${online ? '' : 'disabled'} aria-label="${esc(biText('btn.remove'))}">${ICON.trash}</button>` : ''}
      </div></li>`).join('')}</ul>` : ''}
    ${!docs.length ? `<p class="muted">${bi('doc.none')}</p>` : ''}
    ${canUp ? `<div class="row upload-row">
      ${(opts.photoButtons || [{ key: 'eq.upload_photo' }]).map((pb) => `<label class="btn small file">${ICON.camera}<span>${bi(pb.key)}</span><input type="file" accept="image/*" data-up="photo"${pb.title_vi ? ` data-tvi="${esc(pb.title_vi)}" data-tzh="${esc(pb.title_zh || '')}"` : ''} hidden></label>`).join('')}
      ${opts.photoOnly ? '' : `<label class="btn small file">${ICON.upload}<span>${bi('eq.upload_file')}</span><input type="file" accept="application/pdf,image/jpeg,image/png" data-up="file" hidden></label>
      <button type="button" class="btn small" data-link="1" ${online ? '' : 'disabled'}>${ICON.link}<span>${bi('btn.add_link')}</span></button>`}</div>
      <p class="muted small">${bi('doc.photo_warning')}</p>` : ''}
    <div class="up-status muted small" aria-live="polite"></div>`;
}

/** Hỏi tên và loại tài liệu trước khi tải lên */
async function askMeta({ link = false, type = 'EQUIPMENT' } = {}) {
  const kinds = FILE_KINDS[type] || FILE_KINDS.EQUIPMENT;
  const kindDefault = kinds[0];
  return dialog({
    title: bi(link ? 'btn.add_link' : 'btn.upload'),
    body: `<label for="dm-kind">${bi('field.document_kind')}</label><select id="dm-kind" class="inp sel">${kinds.map((k) => `<option value="${k}"${k === kindDefault ? ' selected' : ''}>${bi('doc_kind.' + k)}</option>`).join('')}</select>
      <label for="dm-title">${bi('field.document_title')}</label><input id="dm-title" type="text" maxlength="200">
      <p class="muted small">${bi('field.one_lang')}</p>
      ${link ? `<label for="dm-url">${bi('field.external_url')}</label><input id="dm-url" type="url" inputmode="url" placeholder="https://…">` : ''}`,
    actions: [{ label: bi('btn.cancel'), value: null }, { label: bi('btn.save'), kind: 'primary', read: (w) => ({ kind: $('#dm-kind', w).value, title: $('#dm-title', w).value.trim(), url: link ? $('#dm-url', w).value.trim() : '' }) }]
  });
}

/** Tiêu đề nhập một thứ tiếng: có chữ Hán → title_zh, không thì title_vi */
function titlePayload(t) {
  return /[㐀-鿿]/.test(t) ? { title_vi: '', title_zh: t } : { title_vi: t, title_zh: '' };
}

export function wireDocsTab(tb, type, rec, repaint) {
  const id = rec[keyOf(type)];
  const status = $('.up-status', tb);
  const files = {};
  $$('[data-up]', tb).forEach((inp) => inp.addEventListener('change', async () => {
    const f = inp.files[0];
    inp.value = '';
    if (!f) return;
    let payload;
    if (inp.dataset.up === 'photo') {
      const ph = await photoOrNull(f);
      if (!ph) { toast(bi('bg.bad_image'), 'err'); return; }
      const named = inp.dataset.tvi ? { title_vi: inp.dataset.tvi, title_zh: inp.dataset.tzh || '' } : titlePayload(f.name.replace(/\.[^.]+$/, ''));
      payload = { entity_type: type, entity_id: id, kind: PHOTO_KIND[type], blob: ph.main, mime: 'image/jpeg', thumb: ph.thumb, ...named };
    } else {
      const meta = await askMeta({ type });
      if (!meta) return;
      if (!meta.title) { toast(bi('field.one_lang'), 'err'); return; }
      const mime = f.type === 'image/jpg' ? 'image/jpeg' : f.type;
      payload = { entity_type: type, entity_id: id, kind: meta.kind, blob: f, mime, ...titlePayload(meta.title) };
    }
    // Phiếu còn mục chờ gửi (vd phiếu vừa báo lúc mất sóng, máy chủ chưa có): ảnh đi sau, cũng vào hàng chờ
    if (!navigator.onLine || (WORK_TYPES[type] && (rec._local || await hasPending(id)))) {
      // doc.upload được xếp hàng khi offline (4.7); gửi khi có mạng
      const { blobToB64 } = await import('../core.js');
      const p2 = { document_id: uuid(), entity_type: type, entity_id: id, kind: payload.kind, mime_type: payload.mime, content_b64: await blobToB64(payload.blob), title_vi: payload.title_vi, title_zh: payload.title_zh };
      if (payload.thumb) p2.thumb_b64 = await blobToB64(payload.thumb);
      await enqueue('doc.upload', p2, { entity_type: 'DOCUMENT', entity_id: p2.document_id, parent_id: WORK_TYPES[type] ? id : '' });
      toast(bi('doc.queued_offline'), 'ok');
      if (navigator.onLine) sendSoon();
      if (WORK_TYPES[type]) repaint();
      return;
    }
    status.innerHTML = bi('doc.uploading');
    const r = await uploadDoc(payload);
    status.innerHTML = '';
    if (r.ok) { await afterCommit(); toast(bi('form.saved'), 'ok'); repaint(); return; }
    if (await queueLostUpload(r, WORK_TYPES[type] ? id : '')) { toast(bi('doc.queued_offline'), 'ok'); if (WORK_TYPES[type]) repaint(); return; }
    toast(r.message ? esc(r.message) : esc(resMsg(r) + ((r.errors || [])[0] ? ' — ' + (r.errors[0].message_vi || r.errors[0].code) : '')), 'err');
  }));
  const lk = $('[data-link]', tb);
  if (lk) lk.addEventListener('click', async () => {
    const meta = await askMeta({ link: true, type });
    if (!meta) return;
    if (!meta.title || !/^https:\/\//.test(meta.url)) { toast(bi(!meta.title ? 'field.one_lang' : 'field.invalid'), 'err'); return; }
    const r = await writeOnline('doc.upload', { document_id: uuid(), entity_type: type, entity_id: id, kind: meta.kind, external_url: meta.url, ...titlePayload(meta.title) });
    if (r.ok) { await afterCommit(); toast(bi('form.saved'), 'ok'); repaint(); } else toast(esc(resMsg(r)), 'err');
  });
  $$('[data-dl]', tb).forEach((b) => b.addEventListener('click', async () => {
    busy(b, true);
    const d = await downloadDoc(b.dataset.dl);
    busy(b, false);
    if (!d.ok) { toast(d.res && d.res.errors && d.res.errors[0] && d.res.errors[0].code === 'FILE_TOO_LARGE' ? bi('doc.too_large') : esc(resMsg(d.res)), 'err'); return; }
    files[b.dataset.dl] = d.file;
    const open = $(`[data-open="${CSS.escape(b.dataset.dl)}"]`, tb);
    // iPhone: bước 2 "Mở / Lưu" gọi share ngay trong lần chạm (2.6); máy tính tải thẳng
    if (open && isTouchMobile()) { open.hidden = false; open.focus(); } else shareFileNow(d.file);
  }));
  $$('[data-open]', tb).forEach((b) => b.addEventListener('click', () => { const f = files[b.dataset.open]; if (f) shareFileNow(f); }));
  // Ngoại tuyến: nạp sẵn tệp đã lưu để nút Mở gọi share ngay trong lần chạm (iPhone, 2.6)
  const offFiles = {};
  offlineFiles().then((list) => list.forEach((v) => { offFiles[v.document_id] = fileOf(v); })).catch(() => {});
  $$('[data-offopen]', tb).forEach((b) => b.addEventListener('click', () => { const f = offFiles[b.dataset.offopen]; if (f) shareFileNow(f); }));
  $$('[data-offsave]', tb).forEach((b) => b.addEventListener('click', async () => {
    busy(b, true);
    const doc = (await recs('DOCUMENT')).find((x) => x.document_id === b.dataset.offsave);
    const d = await downloadDoc(b.dataset.offsave);
    if (!d.ok) { busy(b, false); toast(d.res && d.res.errors && d.res.errors[0] && d.res.errors[0].code === 'FILE_TOO_LARGE' ? bi('doc.too_large') : esc(resMsg(d.res)), 'err'); return; }
    const sv = await saveOfflineFile(doc || { document_id: b.dataset.offsave }, d.file, d.file_version);
    busy(b, false);
    if (!sv.ok) { toast(bi(sv.code === 'OFFLINE_FULL' ? 'doc.offline_full' : 'sync.need_network', { N: session.settings.offline_files_max_mb || 100 }), 'err'); return; }
    toast(bi('doc.offline_saved'), 'ok');
    repaint();
  }));
  $$('[data-offdel]', tb).forEach((b) => b.addEventListener('click', async () => { await removeOfflineFile(b.dataset.offdel); repaint(); }));
  $$('[data-priv]', tb).forEach((b) => b.addEventListener('click', async () => {
    const ok = await dialog({ title: bi('btn.set_private'), body: `<p>${bi('doc.set_private_confirm')}</p>`, actions: [{ label: bi('btn.cancel'), value: false }, { label: bi('btn.set_private'), kind: 'primary', value: true }] });
    if (!ok) return;
    const d = (await recs('DOCUMENT')).find((x) => x.document_id === b.dataset.priv);
    const r = await writeOnline('doc.setPrivate', { document_id: b.dataset.priv }, { expected_version: d ? d.record_version : 0 });
    if (r.ok) { await afterCommit(); repaint(); } else toast(esc(resMsg(r)), 'err');
  }));
  $$('[data-arch]', tb).forEach((b) => b.addEventListener('click', async () => {
    const ok = await dialog({ title: bi('btn.remove'), body: `<p>${bi('doc.archive_confirm')}</p>`, actions: [{ label: bi('btn.cancel'), value: false }, { label: bi('btn.remove'), kind: 'danger', value: true }] });
    if (!ok) return;
    const d = (await recs('DOCUMENT')).find((x) => x.document_id === b.dataset.arch);
    const r = await writeOnline('doc.archive', { document_id: b.dataset.arch }, { expected_version: d ? d.record_version : 0 });
    if (r.ok) { await afterCommit(); repaint(); } else toast(esc(resMsg(r)), 'err');
  }));
}

export { h, MODULE_OF };
