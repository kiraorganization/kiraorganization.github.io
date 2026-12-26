/* ================= KIRA Cloud =================
   مدير ملفات محلي بالكامل: IndexedDB + تشفير اختياري بـPIN.
   بدون حسابات، بدون سيرفرات، بدون مكتبات خارجية.
   ============================================== */
'use strict';
(function () {

/* ---------------- utils ---------------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
const BUILD = '2026-12-26 · workload = stored ÷ capacity';
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const sum = (arr, f) => arr.reduce((t, x) => t + (f ? f(x) : x), 0);

function bytes(n) {
  n = Number(n) || 0;
  let out;
  if (n < 1024) out = n + ' B';
  else {
    const u = ['KB', 'MB', 'GB', 'TB'];
    let i = -1;
    do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
    out = (n >= 10 ? Math.round(n) : n.toFixed(1)) + ' ' + u[i];
  }
  // isolate so "452 KB" keeps its order inside Arabic RTL text
  return '\u2066' + out + '\u2069';
}
const nf = new Intl.NumberFormat('en-US');
const dfDate = new Intl.DateTimeFormat('ar-EG', { day: '2-digit', month: 'short', year: 'numeric' });
const dfTime = new Intl.DateTimeFormat('ar-EG', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const dfDay = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' });
function dt(ts, withTime) { try { return (withTime ? dfTime : dfDate).format(new Date(ts)); } catch (e) { return ''; } }
function relTime(ts) {
  const d = Date.now() - ts, m = 60000, h = 3600000, day = 86400000;
  if (d < m) return 'الآن';
  if (d < h) return 'قبل ' + Math.floor(d / m) + ' دقيقة';
  if (d < day) return 'قبل ' + Math.floor(d / h) + ' ساعة';
  if (d < 7 * day) return 'قبل ' + Math.floor(d / day) + ' يوم';
  return dt(ts);
}
const KIND = {
  image: { label: 'صور', color: '#f43f5e', grad: ['#5b1f2c', '#2a1620'] },
  video: { label: 'فيديو', color: '#a855f7', grad: ['#3d1e57', '#241533'] },
  document: { label: 'مستندات', color: '#6366f1', grad: ['#242a5c', '#1a1c38'] },
  audio: { label: 'صوت', color: '#d9a441', grad: ['#4a3a1c', '#2b2416'] },
  other: { label: 'أخرى', color: '#8f8fa3', grad: ['#2b2b36', '#1c1c24'] }
};
const KIND_ORDER = ['image', 'video', 'document', 'audio', 'other'];

function kindOf(mime, name) {
  mime = (mime || '').toLowerCase();
  const ext = (name || '').split('.').pop().toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (/pdf|word|excel|powerpoint|text|sheet|document|opendocument|rtf|json|csv|xml|markdown/.test(mime)) return 'document';
  if (['jpg','jpeg','png','gif','webp','svg','bmp','avif','heic','ico'].includes(ext)) return 'image';
  if (['mp4','webm','mkv','mov','avi','m4v','ogv'].includes(ext)) return 'video';
  if (['mp3','wav','ogg','m4a','aac','flac','opus'].includes(ext)) return 'audio';
  if (['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','md','csv','json','rtf','html','css','js','xml','tsv','log','srt','vtt'].includes(ext)) return 'document';
  return 'other';
}
const TEXTY = /^(text\/|application\/(json|xml|javascript|x-javascript|rtf)|.*\+xml)/i;
const TEXT_EXT = /\.(txt|md|markdown|json|csv|tsv|log|srt|vtt|html|htm|css|js|ts|xml|yml|yaml|ini|conf|env|sql|py|sh)$/i;
function isTexty(f) { return TEXTY.test(f.mime || '') || TEXT_EXT.test(f.name || ''); }

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V21H3z"/>',
  files: '<path d="M3 6h6l2 3h10v11H3z"/>',
  tags: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.4"/>',
  activity: '<path d="M3 13h4l3 7 4-16 3 9h4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
  video: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  document: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 13h6M9 17h4"/>',
  audio: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  other: '<path d="M6 3h8l4 4v14H6z"/><circle cx="12" cy="14" r="1"/><circle cx="12" cy="10" r="1"/>',
  folder: '<path d="M3 7h6l2 3h10v9H3z"/>',
  download: '<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M4 20h16"/>',
  upload: '<path d="M12 17V6M7.5 10 12 5.5 16.5 10M4 20h16"/>',
  trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>',
  pen: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  move: '<path d="M3 7h6l2 3h10v9H3z"/><path d="M12 12v5M9.5 14.5h5"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  cloud: '<path d="M7 18a4 4 0 0 1 .6-8A5.5 5.5 0 0 1 18 11.5a3.5 3.5 0 0 1-.5 6.5z"/>'
};
const svg = (n, cls) => '<svg viewBox="0 0 24 24" class="' + (cls || '') + '">' + (ICONS[n] || ICONS.other) + '</svg>';

function toast(msg, kind) {
  const t = document.createElement('div');
  t.className = 'toast ' + (kind || '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); }, 2600);
}

/* ---------------- IndexedDB ---------------- */
const DB_NAME = 'kira-cloud';
const DB_VER = 1;
let _db = null;
function openDB() {
  return new Promise((res, rej) => {
    if (_db) return res(_db);
    const rq = indexedDB.open(DB_NAME, DB_VER);
    rq.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('spaces')) db.createObjectStore('spaces', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('files')) {
        const s = db.createObjectStore('files', { keyPath: 'id' });
        s.createIndex('spaceId', 'spaceId');
      }
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs', { keyPath: 'fileId' });
      if (!db.objectStoreNames.contains('thumbs')) db.createObjectStore('thumbs', { keyPath: 'fileId' });
      if (!db.objectStoreNames.contains('activity')) {
        const s = db.createObjectStore('activity', { keyPath: 'id', autoIncrement: true });
        s.createIndex('spaceId', 'spaceId');
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' });
    };
    rq.onsuccess = () => { _db = rq.result; res(_db); };
    rq.onerror = () => rej(rq.error || new Error('IndexedDB error'));
    rq.onblocked = () => rej(new Error('قاعدة البيانات مفتوحة في تاب تاني'));
  });
}
function tx(store, mode) { return _db.transaction(store, mode || 'readonly').objectStore(store); }
function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
const dbAll = (s) => req(tx(s).getAll());
const dbGet = (s, k) => req(tx(s).get(k));
const dbPut = (s, v) => req(tx(s, 'readwrite').put(v));
const dbDel = (s, k) => req(tx(s, 'readwrite').delete(k));
const dbClear = (s) => req(tx(s, 'readwrite').clear());

/* ---------------- crypto (PIN) ---------------- */
const crypto_ = window.crypto;
const enc_ = new TextEncoder();
const dec_ = new TextDecoder();
const CHUNK = 3 * 1024 * 1024;
const b64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
const unb64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

async function deriveWrapKey(pin, salt) {
  const base = await crypto_.subtle.importKey('raw', enc_.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto_.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt, iterations: 210000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']
  );
}
async function makePinRecord(pin) {
  const master = await crypto_.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const salt = crypto_.getRandomValues(new Uint8Array(16));
  const iv = crypto_.getRandomValues(new Uint8Array(12));
  const wrapKey = await deriveWrapKey(pin, salt);
  const wrapped = await crypto_.subtle.wrapKey('raw', master, wrapKey, { name: 'AES-GCM', iv });
  return { rec: { salt: b64(salt), iv: b64(iv), wrapped: b64(wrapped) }, master };
}
async function unlockPinRecord(pin, rec) {
  const salt = unb64(rec.salt), iv = unb64(rec.iv), wrapped = unb64(rec.wrapped);
  const wrapKey = await deriveWrapKey(pin, salt);
  return crypto_.subtle.unwrapKey('raw', wrapped, wrapKey, { name: 'AES-GCM', iv }, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
async function encryptChunks(file, key) {
  const chunks = [];
  for (let off = 0; off < file.size; off += CHUNK) {
    const slice = file.slice(off, Math.min(off + CHUNK, file.size));
    const buf = await slice.arrayBuffer();
    const iv = crypto_.getRandomValues(new Uint8Array(12));
    const ct = await crypto_.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf);
    chunks.push({ iv: b64(iv), data: ct });
  }
  if (!chunks.length) {
    const iv = crypto_.getRandomValues(new Uint8Array(12));
    const ct = await crypto_.subtle.encrypt({ name: 'AES-GCM', iv }, key, new ArrayBuffer(0));
    chunks.push({ iv: b64(iv), data: ct });
  }
  return chunks;
}
async function decryptToBlob(rec, mime, key) {
  const parts = [];
  for (const c of rec.chunks) {
    const pt = await crypto_.subtle.decrypt({ name: 'AES-GCM', iv: unb64(c.iv) }, key, c.data);
    parts.push(pt);
  }
  return new Blob(parts, { type: mime || 'application/octet-stream' });
}
function hasCrypto() { return !!(crypto_ && crypto_.subtle && crypto_.getRandomValues); }

/* ---------------- state ---------------- */
const S = {
  spaces: [], spaceId: null, folders: [], files: [], activity: [],
  view: 'home', folderId: null,
  q: '', type: 'all', sort: 'date-desc', tag: 'all', layout: 'grid',
  settings: { pin: null, spaceId: null, sort: 'date-desc', layout: 'grid' },
  key: null,          // master AES key when PIN set + unlocked
  locked: false,
  thumbUrls: new Map(),
  previewUrl: null,
  actOp: 'all'
};
const space = () => S.spaces.find(s => s.id === S.spaceId) || S.spaces[0];
const inSpace = () => S.files.filter(f => f.spaceId === S.spaceId);
const foldersIn = (parentId) => S.folders.filter(f => f.spaceId === S.spaceId && (f.parentId || null) === (parentId || null));

async function saveSettings() {
  S.settings.spaceId = S.spaceId;
  S.settings.sort = S.sort;
  S.settings.layout = S.layout;
  await dbPut('meta', { k: 'settings', v: S.settings });
}

/* ---------------- loading ---------------- */
async function loadAll() {
  S.spaces = await dbAll('spaces');
  S.folders = await dbAll('folders');
  S.files = await dbAll('files');
  S.activity = await dbAll('activity');
  const st = await dbGet('meta', 'settings');
  if (st && st.v) S.settings = Object.assign(S.settings, st.v);
  S.sort = S.settings.sort || 'date-desc';
  S.layout = S.settings.layout || 'grid';
  if (!S.spaces.length) {
    const seed = [
      { id: uid(), name: 'شخصي', quota: 2 * 1024 * 1024 * 1024, color: '#a855f7', createdAt: Date.now() },
      { id: uid(), name: 'عمل', quota: 5 * 1024 * 1024 * 1024, color: '#6366f1', createdAt: Date.now() },
      { id: uid(), name: 'أرشيف', quota: 10 * 1024 * 1024 * 1024, color: '#f43f5e', createdAt: Date.now() }
    ];
    for (const sp of seed) await dbPut('spaces', sp);
    S.spaces = seed;
  }
  S.spaces.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const want = S.settings.spaceId;
  S.spaceId = (S.spaces.find(s => s.id === want) || S.spaces[0]).id;
}
async function reloadData() {
  S.folders = await dbAll('folders');
  S.files = await dbAll('files');
  S.activity = await dbAll('activity');
}
async function logAct(op, name, size, fileId) {
  const rec = { spaceId: S.spaceId, op, name: name || '', bytes: size || 0, fileId: fileId || null, at: Date.now() };
  await dbPut('activity', rec);
  S.activity.push(rec);
}

/* ---------------- thumbnails ---------------- */
async function makeThumb(file) {
  try {
    if (!/^image\//.test(file.type || '')) return null;
    if (file.size > 30 * 1024 * 1024) return null;
    const bmp = await createImageBitmap(file);
    const max = 400;
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    return await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.72));
  } catch (e) { return null; }
}
function thumbUrl(fileId) {
  if (S.thumbUrls.has(fileId)) return S.thumbUrls.get(fileId);
  return null;
}
async function hydrateThumbs(files) {
  for (const f of files) {
    if (!f.hasThumb || S.thumbUrls.has(f.id)) continue;
    const t = await dbGet('thumbs', f.id);
    if (t && t.blob) S.thumbUrls.set(f.id, URL.createObjectURL(t.blob));
  }
}

/* ---------------- rendering ---------------- */
function renderAll() {
  renderRailSpaces();
  renderSpaces();
  renderHome();
  renderFiles();
  renderTags();
  renderActivity();
  renderSettings();
}

/* --- rail space avatars (like the reference's contact circles) --- */
function renderRailSpaces() {
  const el = $('#railSpaces');
  if (!el) return;
  el.innerHTML = S.spaces.map(sp => `<button class="rail-space ${sp.id === S.spaceId ? 'active' : ''}"
      data-act="switch-space" data-id="${sp.id}" title="${esc(sp.name)}"
      style="background:linear-gradient(150deg,${sp.color || '#a855f7'},#4c1d95)">${esc((sp.name || 'K').trim().charAt(0))}</button>`).join('');
}

/* --- space cards row --- */
function renderSpaces() {
  const wrap = $('#spacesRow');
  const cards = S.spaces.map(sp => {
    const used = sum(S.files.filter(f => f.spaceId === sp.id), f => f.size);
    const active = sp.id === S.spaceId;
    return `<div class="space-card ${active ? 'active' : ''}" data-act="switch-space" data-id="${sp.id}" role="button" tabindex="0">
      <button class="sc-menu" data-act="space-menu" data-id="${sp.id}" title="خيارات">⋯</button>
      <span class="sc-top">
        <span class="sc-ico" style="color:${sp.color || '#a855f7'}">${svg('cloud')}</span>
        <span class="sc-name">${esc(sp.name)}</span>
      </span>
      <span class="sc-use">${bytes(used)}<small> / ${bytes(sp.quota)}</small></span>
      <span class="sc-badge">${active ? 'الحالية · محلي' : 'محلي'}</span>
    </div>`;
  }).join('');
  wrap.innerHTML = cards + `<button class="space-add" data-act="new-space"><span>＋</span>مساحة جديدة</button>`;
}

/* --- home --- */
function renderHome() {
  const files = inSpace();
  const used = sum(files, f => f.size);
  const sp = space();
  const quota = (sp && sp.quota) || 1;

  /* category cards */
  $('#catsRow').innerHTML = ['image', 'video', 'document', 'audio'].map(k => {
    const kf = files.filter(f => f.kind === k);
    const sz = sum(kf, f => f.size);
    const pct = clamp(sz / (used || 1) * 100, 0, 100);
    const newest = kf.slice().sort((a, b) => b.createdAt - a.createdAt);
    const faces = newest.slice(0, 3).map(f => {
      const u = thumbUrl(f.id);
      return u ? `<img class="cat-face" src="${u}" alt="">` : `<span class="cat-face">${svg(k)}</span>`;
    }).join('');
    const more = kf.length > 3 ? `<span class="cat-more">+${nf.format(kf.length - 3)}</span>` : '';
    return `<div class="cat" style="--c1:${KIND[k].grad[0]};--c2:${KIND[k].grad[1]}" data-act="filter-kind" data-kind="${k}" role="button" tabindex="0">
      <span class="cat-ico">${svg(k)}</span>
      <div class="cat-name">${KIND[k].label}</div>
      <div class="cat-count">${nf.format(kf.length)} ملف</div>
      <div class="cat-size">${bytes(sz)}</div>
      <div class="cat-bar"><i style="width:${pct}%"></i><span class="cat-pct">${Math.round(pct)}%</span></div>
      <div class="cat-faces">${faces}${more}<button class="cat-plus" data-act="filter-kind" data-kind="${k}" title="عرض">＋</button></div>
    </div>`;
  }).join('');

  /* storage statistic — ring with the four type labels around it */
  const byKind = KIND_ORDER.map(k => ({ k, sz: sum(files.filter(f => f.kind === k), f => f.size), n: files.filter(f => f.kind === k).length }));
  const parts = byKind.filter(x => x.sz > 0);
  let acc = 0;
  const stops = parts.length
    ? parts.map(x => { const a = acc / (used || 1) * 100; acc += x.sz; const b = acc / (used || 1) * 100; return `${KIND[x.k].color} ${a.toFixed(2)}% ${b.toFixed(2)}%`; }).join(',')
    : '#252530 0% 100%';
  const ringLabels = ['image', 'video', 'document', 'audio'].map(k => {
    const it = byKind.find(x => x.k === k);
    return `<span class="ring-label"><i style="background:${KIND[k].color}"></i>${KIND[k].label}<b style="font-weight:700;color:#fff">${Math.round((it.sz / (used || 1)) * 100)}%</b></span>`;
  }).join('');
  const largest = files.slice().sort((a, b) => b.size - a.size).slice(0, 3);
  const largestHtml = largest.length ? largest.map(f => `<div class="largest-row"><span class="nm">${esc(f.name)}</span><span class="sz">${bytes(f.size)}</span></div>`).join('')
    : '<div class="largest-row"><span class="nm muted">مفيش ملفات لسه</span></div>';
  const realNote = S.realQuota ? `<div class="storage-meta"><span>المتاح فعليًا على الجهاز</span><span>${bytes(Math.max(0, S.realQuota.quota - S.realQuota.usage))}</span></div>` : '';
  $('#storageCard').innerHTML = `
    <div class="card-head"><h3>إحصائية التخزين</h3><span class="hint">${dt(Date.now())}</span></div>
    <div class="ring-wrap">
      <div class="donut" style="background:conic-gradient(${stops})">
        <div class="donut-center"><b>${bytes(used)}</b><span>من ${bytes(quota)}</span></div>
      </div>
      ${ringLabels}
    </div>
    <div class="storage-foot">
      <div class="bar-track"><i style="width:${clamp(used / quota * 100, 0, 100)}%"></i></div>
      <div class="storage-meta"><span>المستخدم في «${esc(sp ? sp.name : '')}»</span><span>${Math.round(clamp(used / quota * 100, 0, 100))}%</span></div>
      ${realNote}
      <div class="card-head" style="margin:14px 0 6px"><h3 style="font-size:12.5px;color:var(--muted)">أكبر الملفات</h3></div>
      <div class="largest">${largestHtml}</div>
    </div>`;

  /* cloud workload */
  const days = workloadDays();
  const totalUp = sum(days, d => d.up), totalDown = sum(days, d => d.down);
  const touched = totalUp + totalDown;
  // النسبة = المساحة المخزّنة ÷ السعة اللي التطبيق بيعلنها (مش من عدد الملفات ولا من حركة الرفع)
  const pct = quota ? clamp((used / quota) * 100, 0, 100) : 0;
  const pctTxt = !used ? '0' : pct >= 10 ? String(Math.round(pct)) : pct >= 1 ? pct.toFixed(1) : pct >= 0.01 ? pct.toFixed(2) : 'أقل من 0.01';
  const upShare = touched ? Math.round(totalUp / touched * 100) : 0;
  const acts = S.activity.filter(a => a.spaceId === S.spaceId).slice(-6).reverse();
  const actHtml = acts.length ? acts.map(a => `<div class="wl-row">
      <span class="dot ${a.op === 'download' || a.op === 'export' ? 'down' : a.op === 'delete' ? 'del' : ''}">${svg(a.op === 'download' || a.op === 'export' ? 'download' : a.op === 'delete' ? 'trash' : 'upload')}</span>
      <span class="nm" title="${esc(a.name)}">${esc(a.name || a.op)}</span>
      <span class="dim">${a.op === 'download' || a.op === 'export' ? 'تنزيل' : a.op === 'delete' ? 'حذف' : a.op === 'rename' ? 'تسمية' : 'رفع'}</span>
      <span class="dim">${bytes(a.bytes)}</span>
      <span class="dim hide-sm">${dt(a.at)}</span>
      <span class="dim hide-sm">${esc((space() || {}).name || '')}</span>
    </div>`).join('') : `<div class="wl-row"><span class="nm muted">مفيش نشاط لسه — ارفع ملف وشوف الأرقام بتتحرك</span></div>`;
  $('#workloadCard').innerHTML = `
    <div class="card-head">
      <h3>حِمل السحابة · Cloud workload</h3>
      <div class="wl-head">
        <button class="circle-btn small" data-act="refresh-quota" title="تحديث">${svg('activity')}</button>
        <select class="wl-select" id="wlRange" aria-label="المدة">
          <option value="7" ${S.wlDays === 7 ? 'selected' : ''}>آخر ٧ أيام</option>
          <option value="30" ${S.wlDays === 30 ? 'selected' : ''}>آخر ٣٠ يوم</option>
        </select>
      </div>
    </div>
    <div class="workload-top">
      <span class="workload-pct">${pctTxt}%</span>
      <span class="workload-chip" title="المخزّن من السعة">${bytes(used)} من ${bytes(quota)}</span>
      <span class="workload-chip">▲ ${bytes(totalUp)}</span>
      <span class="workload-chip down">▼ ${bytes(totalDown)}</span>
      <span class="wl-stripes"><i style="width:${clamp(pct, 0, 100)}%;min-width:${used > 0 ? '3px' : '0'}"></i></span>
    </div>
    <div class="wl-list">${actHtml}</div>`;

  /* last uploaded */
  const rec = files.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  const luHtml = rec.length ? rec.map((f, i) => {
    const u = thumbUrl(f.id);
    let prev;
    if (u && (f.kind === 'image' || f.kind === 'video')) {
      prev = `<img class="lu-thumb" src="${u}" alt="">`;
    } else if (f.kind === 'document' || f.kind === 'other') {
      prev = `<div class="lu-docs"><span class="lu-doc">${svg('document')}</span><span class="lu-doc">${svg('document')}</span></div>`;
    } else {
      prev = `<div class="lu-docs"><span class="lu-doc">${svg(f.kind)}</span><span class="lu-doc">${svg('audio')}</span></div>`;
    }
    return `<div class="lu-item">
      <span class="lu-num">#${rec.length - i}</span>
      <div>
        <div class="lu-head">
          <span class="lu-ico">${svg(f.kind)}</span>
          <span class="lu-kind">${KIND[f.kind].label}</span>
          <span class="lu-name">${esc(f.name)}</span>
        </div>
        ${prev}
      </div>
      <button class="lu-dl" data-act="download" data-id="${f.id}" title="تنزيل">${svg('download')}</button>
    </div>`;
  }).join('') : `<div class="empty">${svg('upload')}<span>ارفع أول ملف، هيظهر هنا</span></div>`;
  $('#recentCard').innerHTML = `
    <div class="card-head"><h3>آخر ما رُفع</h3>
      <button class="circle-btn small" data-act="go-files" title="كل الملفات">${svg('files')}</button></div>
    ${luHtml}`;
}

function workloadDays() {
  const n = S.wlDays || 7;
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const start = d.getTime(), end = start + 86400000;
    const acts = S.activity.filter(a => a.spaceId === S.spaceId && a.at >= start && a.at < end);
    out.push({
      label: i === 0 ? 'النهارده' : dfDay.format(d),
      up: sum(acts.filter(a => a.op === 'upload' || a.op === 'import'), a => a.bytes),
      down: sum(acts.filter(a => a.op === 'download' || a.op === 'export'), a => a.bytes)
    });
  }
  return out;
}

/* --- files view --- */
function currentFolder() { return S.folders.find(f => f.id === S.folderId) || null; }
function visibleFiles() {
  let arr = S.files.filter(f => f.spaceId === S.spaceId && (f.folderId || null) === (S.folderId || null));
  if (S.q) {
    const q = S.q.trim().toLowerCase();
    arr = arr.filter(f => f.name.toLowerCase().includes(q) || (f.tags || []).some(t => t.toLowerCase().includes(q)));
  }
  if (S.type !== 'all') arr = arr.filter(f => f.kind === S.type);
  if (S.tag !== 'all') arr = arr.filter(f => (f.tags || []).includes(S.tag));
  const by = S.sort;
  arr.sort((a, b) => {
    if (by === 'date-desc') return b.createdAt - a.createdAt;
    if (by === 'date-asc') return a.createdAt - b.createdAt;
    if (by === 'size-desc') return b.size - a.size;
    if (by === 'size-asc') return a.size - b.size;
    return a.name.localeCompare(b.name, 'ar');
  });
  return arr;
}
function fileCard(f) {
  const u = thumbUrl(f.id);
  const thumb = u ? `<img src="${u}" alt="">` : `<span class="kind-ico ${f.kind}">${svg(f.kind)}</span>`;
  const tags = (f.tags || []).slice(0, 2).map(t => `<span class="tag-mini">${esc(t)}</span>`).join('');
  return `<div class="fcard" data-act="preview" data-id="${f.id}" tabindex="0">
    <button class="fmenu-btn" data-act="file-menu" data-id="${f.id}" title="خيارات">⋯</button>
    <div class="fthumb">${thumb}</div>
    <div class="fmeta">
      <div class="fname" title="${esc(f.name)}">${f.enc ? '🔒 ' : ''}${esc(f.name)}</div>
      <div class="fsub"><span>${bytes(f.size)}</span><span>·</span><span>${dt(f.createdAt)}</span>${tags}</div>
    </div>
  </div>`;
}
function fileRow(f) {
  return `<div class="frow" data-act="preview" data-id="${f.id}">
    <span class="ico">${svg(f.kind)}</span>
    <span class="nm">${f.enc ? '🔒 ' : ''}${esc(f.name)}</span>
    <span class="dim">${KIND[f.kind].label}</span>
    <span class="dim hide-sm">${bytes(f.size)}</span>
    <span class="dim hide-sm">${dt(f.createdAt)}</span>
    <button class="icon-btn" style="width:32px;height:32px" data-act="file-menu" data-id="${f.id}" title="خيارات">⋯</button>
  </div>`;
}
function renderFiles() {
  const chain = [];
  let cur = currentFolder(), guard = 0;
  while (cur && guard++ < 20) { chain.unshift(cur); cur = S.folders.find(f => f.id === cur.parentId); }
  $('#crumbs').innerHTML = `<button class="crumb ${chain.length ? '' : 'current'}" data-act="open-folder" data-id="">${svg('home')} الجذر</button>` +
    chain.map((c, i) => `<span class="muted">/</span><button class="crumb ${i === chain.length - 1 ? 'current' : ''}" data-act="open-folder" data-id="${c.id}">${esc(c.name)}</button>`).join('');

  const folders = foldersIn(S.folderId);
  const files = visibleFiles();
  const foldersHtml = folders.length
    ? `<div class="folders-grid">${folders.map(fo => {
      const n = S.files.filter(f => f.folderId === fo.id).length;
      return `<div class="folder-row">
        <button class="folder-card" data-act="open-folder" data-id="${fo.id}">
          <span class="fi">${svg('folder')}</span>
          <span><span class="fn">${esc(fo.name)}</span><span class="fs">${n} ملف</span></span>
        </button>
        <button class="icon-btn" style="width:34px;height:34px" data-act="folder-menu" data-id="${fo.id}" title="خيارات">⋯</button>
      </div>`;
    }).join('')}</div>` : '';

  let body;
  const filtering = S.q || S.type !== 'all' || S.tag !== 'all';
  if (!files.length) {
    body = `<div class="empty">${svg('upload')}<b>${filtering ? 'مفيش نتائج مطابقة' : 'المساحة فاضية'}</b>
      <span>${filtering ? 'جرّب كلمة تانية أو غيّر الفلتر' : 'اسحب ملفات هنا أو اضغط «رفع»'}</span>
      ${filtering ? '' : '<button class="btn primary" data-act="pick-files" style="margin-top:8px">رفع ملفات</button>'}</div>`;
  } else if (S.layout === 'grid') {
    body = `<div class="file-grid">${files.map(fileCard).join('')}</div>`;
  } else {
    body = `<div class="frow-list"><div class="frow frow-head"><span></span><span class="dim">الاسم</span><span class="dim">النوع</span><span class="dim hide-sm">الحجم</span><span class="dim hide-sm">التاريخ</span><span></span></div>${files.map(fileRow).join('')}</div>`;
  }
  $('#filesArea').innerHTML = foldersHtml + body;

  const sel = $('#tagSelect');
  sel.innerHTML = '<option value="all">كل الوسوم</option>' + allTags().map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  sel.value = S.tag;
  $('#typeSelect').value = S.type;
  $('#sortSelect').value = S.sort;
  if ($('#searchInput').value !== S.q) $('#searchInput').value = S.q;
}

function allTags() {
  const set = new Set();
  S.files.filter(f => f.spaceId === S.spaceId).forEach(f => (f.tags || []).forEach(t => set.add(t)));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
}

/* --- tags view --- */
function renderTags() {
  const files = inSpace();
  const counts = new Map();
  files.forEach(f => (f.tags || []).forEach(t => counts.set(t, (counts.get(t) || 0) + 1)));
  const tags = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const cloud = tags.length ? tags.map(([t, n]) => `<span class="tag-pill"><button class="link-btn" data-act="open-tag" data-tag="${esc(t)}" style="text-decoration:none;color:inherit">${esc(t)}</button><span class="n">${n}</span><button class="x" data-act="del-tag" data-tag="${esc(t)}" title="حذف الوسم">×</button></span>`).join('')
    : `<div class="empty">${svg('tags')}<span>مفيش وسوم لسه — من أي ملف: ⋯ ← الوسوم</span></div>`;
  const untagged = files.filter(f => !(f.tags || []).length).length;
  $('#tagsArea').innerHTML = `<div class="tag-cloud">${cloud}</div>
    <div class="card" style="max-width:560px"><div class="card-head"><h3>ملخص</h3></div>
      <div class="legend">
        <div class="legend-row">ملفات بوسوم<span class="v">${files.length - untagged}</span></div>
        <div class="legend-row">ملفات بدون وسم<span class="v">${untagged}</span></div>
        <div class="legend-row">عدد الوسوم<span class="v">${tags.length}</span></div>
      </div></div>`;
}

/* --- activity --- */
function renderActivity() {
  const rows = S.activity.filter(a => a.spaceId === S.spaceId && (S.actOp === 'all' || a.op === S.actOp)).slice().reverse();
  const opLabel = { upload: 'رفع', download: 'تنزيل', delete: 'حذف', rename: 'إعادة تسمية', import: 'استيراد', export: 'تصدير', folder: 'مجلد', tag: 'وسم' };
  const opIcon = { upload: 'upload', download: 'download', delete: 'trash', rename: 'pen', import: 'upload', export: 'download' };
  $('#activityArea').innerHTML = rows.length ? `<div class="act-list">${rows.slice(0, 400).map(a => `
    <div class="act-row">
      <span class="ai ${a.op === 'download' || a.op === 'export' ? 'download' : a.op === 'delete' ? 'delete' : a.op === 'upload' || a.op === 'import' ? '' : 'other'}">${svg(opIcon[a.op] || 'activity')}</span>
      <span class="an">${esc(a.name || '—')}<span class="dim"> · ${opLabel[a.op] || a.op}</span></span>
      <span class="ad">${a.bytes ? bytes(a.bytes) : '—'}</span>
      <span class="ad hide-sm">${dt(a.at, true)}</span>
    </div>`).join('')}</div>`
    : `<div class="empty">${svg('activity')}<span>مفيش نشاط مسجّل في المساحة دي</span></div>`;
  $$('#actFilter .chip').forEach(c => c.classList.toggle('active', c.dataset.op === S.actOp));
}

/* --- settings --- */
function renderSettings() {
  const sp = space();
  const used = sum(inSpace(), f => f.size);
  const pinOn = !!S.settings.pin;
  const est = S.realQuota;
  const persisted = S.persisted;
  $('#settingsArea').innerHTML = `
  <div class="set-card">
    <h3>التخزين على الجهاز</h3>
    <p class="desc">كل ملفاتك محفوظة في IndexedDB على المتصفح ده. مفيش سيرفر ولا مزامنة.</p>
    <div class="set-row"><div><div class="lbl">المستخدم في «${esc(sp.name)}»</div><div class="sub">${nf.format(inSpace().length)} ملف</div></div><div><b>${bytes(used)}</b> / ${bytes(sp.quota)}</div></div>
    <div class="set-row"><div><div class="lbl">نسخة البناء</div><div class="sub">حِمل السحابة = المخزّن ÷ السعة</div></div><span class="badge">${esc(BUILD)}</span></div>
    <div class="set-row"><div><div class="lbl">المتاح فعليًا للمتصفح</div><div class="sub">${est ? bytes(est.usage) + ' مستخدم من ' + bytes(est.quota) : 'المتصفح مبيقولش'}</div></div><span class="badge ${persisted ? '' : 'off'}">${persisted ? 'تخزين مثبّت' : 'تخزين مؤقت'}</span></div>
    <div class="set-actions">
      <button class="btn" data-act="persist">تثبيت التخزين</button>
      <button class="btn" data-act="refresh-quota">تحديث الأرقام</button>
    </div>
    <p class="desc" style="margin-top:12px">التثبيت بيمنع المتصفح إنه يمسح الملفات لو المساحة على الجهاز قلت.</p>
  </div>

  <div class="set-card">
    <h3>قفل بـPIN</h3>
    <p class="desc">قفل التطبيق برمز، وتشفير الملفات الجديدة بمفتاح AES-256 مشتق من الرمز (PBKDF2).</p>
    <div class="set-row"><div><div class="lbl">حالة القفل</div><div class="sub">${pinOn ? 'مفعّل — الملفات المرفوعة بعد التفعيل مشفّرة' : 'متوقف'}</div></div><span class="badge ${pinOn ? '' : 'off'}">${pinOn ? 'مفعّل' : 'متوقف'}</span></div>
    <div class="set-actions">
      <button class="btn ${pinOn ? '' : 'primary'}" data-act="${pinOn ? 'change-pin' : 'set-pin'}">${pinOn ? 'تغيير الرمز' : 'تفعيل القفل'}</button>
      ${pinOn ? '<button class="btn danger" data-act="remove-pin">إلغاء القفل</button>' : ''}
      ${pinOn ? '<button class="btn" data-act="lock-now">اقفل دلوقتي</button>' : ''}
    </div>
  </div>

  <div class="set-card">
    <h3>الأرشيف (تصدير / استيراد)</h3>
    <p class="desc">صدّر كل المساحات في ملف ZIP واحد (بيانات + ملفات) واستوردها على أي جهاز أو متصفح.</p>
    <div class="set-actions">
      <button class="btn primary" data-act="export-archive">تصدير أرشيف</button>
      <button class="btn" data-act="import-archive">استيراد أرشيف</button>
    </div>
    <p class="desc" style="margin-top:12px">التصدير بيفك تشفير الملفات في الأرشيف، فخزّن الأرشيف في مكان آمن.</p>
  </div>

  <div class="set-card">
    <h3>المساحات</h3>
    <p class="desc">مساحات محلية منفصلة، بتتنقل بينها من الكروت فوق أو من الدواير في الشريط الجانبي.</p>
    ${S.spaces.map(s2 => {
      const u2 = sum(S.files.filter(f => f.spaceId === s2.id), f => f.size);
      return `<div class="set-row"><div><div class="lbl">${esc(s2.name)}</div><div class="sub">${nf.format(S.files.filter(f => f.spaceId === s2.id).length)} ملف · ${bytes(u2)} من ${bytes(s2.quota)}</div></div>
        <div style="display:flex;gap:6px">
          <button class="btn small" data-act="edit-space" data-id="${s2.id}">تعديل</button>
          ${S.spaces.length > 1 ? `<button class="btn small danger" data-act="del-space" data-id="${s2.id}">حذف</button>` : ''}
        </div></div>`;
    }).join('')}
    <div class="set-actions"><button class="btn" data-act="new-space">＋ مساحة جديدة</button></div>
  </div>

  <div class="set-card">
    <h3>منطقة الخطر</h3>
    <p class="desc">مسح كل البيانات من المتصفح: الملفات، المجلدات، الوسوم، النشاط، والـPIN.</p>
    <div class="set-actions"><button class="btn danger" data-act="wipe">مسح كل البيانات</button></div>
  </div>

  <div class="set-card">
    <h3>عن التطبيق</h3>
    <div class="set-row"><div class="lbl">KIRA Cloud</div><span class="badge off">v1.0</span></div>
    <div class="set-row"><div><div class="lbl">مجاني بالكامل</div><div class="sub">بدون حسابات، بدون اشتراكات، بدون تتبع</div></div></div>
    <div class="set-row"><div><div class="lbl">الكود</div><div class="sub">github.com/kiraorganization/cloud</div></div></div>
  </div>`;
}

/* --- view switching --- */
function setView(v) {
  S.view = v;
  $$('.view').forEach(el => { el.hidden = el.id !== 'view-' + v; });
  $$('#railNav .rail-btn').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  if (location.hash !== '#/' + v) history.replaceState(null, '', '#/' + v);
  const m = $('.main'); if (m) m.scrollTop = 0;
}

/* ---------------- modal helpers ---------------- */
let modalEl = null;
function closeModal() { if (modalEl) { modalEl.remove(); modalEl = null; } if (S.previewUrl) { URL.revokeObjectURL(S.previewUrl); S.previewUrl = null; } }
function openModal(opts) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  wrap.innerHTML = `<div class="dialog ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="dialog-head"><h3>${esc(opts.title || '')}</h3>
        <button class="circle-btn small" data-close title="إغلاق">✕</button></div>
      <div class="dialog-body">${opts.body || ''}</div>
      ${opts.foot ? `<div class="dialog-foot">${opts.foot}</div>` : ''}
    </div>`;
  $('#modalRoot').appendChild(wrap);
  modalEl = wrap;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closeModal(); });
  wrap.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModal));
  if (opts.onMount) opts.onMount(wrap);
  const first = wrap.querySelector('input,textarea,select');
  if (first && opts.focus !== false) setTimeout(() => first.focus(), 60);
  return wrap;
}
function confirmDialog(title, text, okLabel, danger) {
  return new Promise((res) => {
    const w = openModal({
      title, body: `<p style="font-size:13.5px;color:var(--txt-2);line-height:1.7">${text}</p>`,
      foot: `<button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okLabel || 'تم')}</button><button class="btn" data-cancel>إلغاء</button>`,
      focus: false
    });
    w.querySelector('[data-ok]').onclick = () => { closeModal(); res(true); };
    w.querySelector('[data-cancel]').onclick = () => { closeModal(); res(false); };
    w.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => res(false)));
  });
}
function promptDialog(title, fields, okLabel) {
  return new Promise((res) => {
    const body = fields.map((f, i) => `<label class="field"><span>${esc(f.label)}</span>
      ${f.type === 'select' ? `<select data-f="${i}">${f.options.map(o => `<option value="${esc(o.v)}" ${o.v === f.value ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`
        : `<input data-f="${i}" type="${f.type || 'text'}" value="${esc(f.value || '')}" placeholder="${esc(f.placeholder || '')}" ${f.inputmode ? `inputmode="${f.inputmode}"` : ''} maxlength="${f.maxlength || 120}">`}
      </label>`).join('');
    const w = openModal({
      title, body,
      foot: `<button class="btn primary" data-ok>${esc(okLabel || 'حفظ')}</button><button class="btn" data-cancel>إلغاء</button>`
    });
    const read = () => fields.map((f, i) => w.querySelector(`[data-f="${i}"]`).value.trim());
    const done = (val) => { closeModal(); res(val); };
    w.querySelector('[data-ok]').onclick = () => done(read());
    w.querySelector('[data-cancel]').onclick = () => done(null);
    w.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); done(read()); } });
  });
}

/* ---------------- menus ---------------- */
let menuEl = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function showMenu(x, y, items) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'menu';
  m.innerHTML = items.map(it => it === '-' ? '<hr>' : it.label
    ? `<div class="menu-label">${esc(it.label)}</div>`
    : `<button data-mi="${it.id}" class="${it.danger ? 'danger' : ''}">${it.icon ? svg(it.icon) : ''}${esc(it.text)}</button>`).join('');
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, window.innerWidth - r.width - 10) + 'px';
  m.style.top = Math.min(y, window.innerHeight - r.height - 10) + 'px';
  menuEl = m;
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mi]');
    if (!b) return;
    const id = b.dataset.mi;
    closeMenu();
    const it = items.find(i => i && i.id === id);
    if (it && it.run) it.run();
  });
}

/* ---------------- file helpers ---------------- */
async function getBlobOf(f) {
  const rec = await dbGet('blobs', f.id);
  if (!rec) throw new Error('بيانات الملف مش موجودة');
  if (rec.enc) {
    if (!S.key) throw new Error('الملف مشفّر — افتح القفل الأول');
    return decryptToBlob(rec, f.mime, S.key);
  }
  return rec.blob;
}

/* ---------------- upload ---------------- */
let uploading = false;
function showProgress(n) {
  let el = $('#upProg');
  if (!el) {
    el = document.createElement('div');
    el.id = 'upProg'; el.className = 'upload-progress';
    el.innerHTML = `<div class="up-t" id="upText">جاري الرفع…</div><div class="bar-track"><i id="upBar" style="width:0%"></i></div>`;
    document.body.appendChild(el);
  }
  $('#upText').textContent = `جاري رفع ${n} ملف…`;
  $('#upBar').style.width = '0%';
}
function updateProgress(done, total) {
  const b = $('#upBar'); if (b) b.style.width = Math.round(done / total * 100) + '%';
  const t = $('#upText'); if (t) t.textContent = `تم ${done} من ${total}`;
}
function hideProgress() { const el = $('#upProg'); if (el) setTimeout(() => el.remove(), 400); }

async function handleFiles(list) {
  const files = Array.from(list || []);
  if (!files.length) return;
  if (uploading) { toast('في رفع شغّال، استنى لحظة'); return; }
  uploading = true;
  showProgress(files.length);
  let ok = 0, fail = 0, lastErr = '';
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const id = uid();
      const kind = kindOf(file.type, file.name);
      const enc = !!S.key;
      if (enc) await dbPut('blobs', { fileId: id, enc: true, chunks: await encryptChunks(file, S.key) });
      else await dbPut('blobs', { fileId: id, enc: false, blob: file });
      let thumb = null;
      if (kind === 'image' && !enc) { thumb = await makeThumb(file); if (thumb) await dbPut('thumbs', { fileId: id, blob: thumb }); }
      const meta = {
        id, spaceId: S.spaceId, folderId: S.folderId || null, name: file.name,
        mime: file.type || '', kind, size: file.size, tags: [],
        createdAt: Date.now(), updatedAt: Date.now(), enc, hasThumb: !!thumb
      };
      await dbPut('files', meta);
      S.files.push(meta);
      if (thumb) S.thumbUrls.set(id, URL.createObjectURL(thumb));
      await logAct('upload', file.name, file.size, id);
      ok++;
    } catch (e) {
      console.error('upload failed', e);
      lastErr = e.message || String(e);
      fail++;
    }
    updateProgress(i + 1, files.length);
  }
  uploading = false;
  hideProgress();
  await reloadData();
  renderAll();
  if (ok && !fail) toast(`تم رفع ${ok} ملف ✓`, 'ok');
  else if (ok && fail) toast(`تم رفع ${ok} وفشل ${fail} — ${lastErr}`, 'err');
  else toast('الرفع فشل: ' + lastErr, 'err');
}

/* ---------------- download ---------------- */
async function downloadFile(id) {
  const f = S.files.find(x => x.id === id);
  if (!f) return;
  try {
    const blob = await getBlobOf(f);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = f.name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    await logAct('download', f.name, f.size, f.id);
    await reloadData();
    renderHome(); renderActivity();
    toast('بدأ التنزيل: ' + f.name, 'ok');
  } catch (e) {
    toast(e.message || 'مش قادر أنزّل الملف', 'err');
  }
}

/* ---------------- preview ---------------- */
async function previewFile(id) {
  const f = S.files.find(x => x.id === id);
  if (!f) return;
  const info = `<div class="pv-info">
      <span>${KIND[f.kind].label}</span><span>${bytes(f.size)}</span>
      <span>${dt(f.createdAt, true)}</span><span>${esc(f.mime || 'نوع غير معروف')}</span>
      ${f.enc ? '<span>🔒 مشفّر</span>' : ''}
      ${(f.tags || []).length ? '<span>وسوم: ' + f.tags.map(esc).join('، ') + '</span>' : ''}
    </div>`;
  const foot = `<button class="btn primary" data-pv-dl>تنزيل</button>
    <button class="btn" data-pv-rename>إعادة تسمية</button>
    <button class="btn" data-pv-tags>الوسوم</button>
    <button class="btn danger" data-pv-del>حذف</button>`;
  const w = openModal({ title: f.name, body: `<div class="pv-stage" id="pvStage"><div class="empty">جاري التحميل…</div></div>${info}`, foot, wide: true, focus: false });
  w.querySelector('[data-pv-dl]').onclick = () => downloadFile(f.id);
  w.querySelector('[data-pv-rename]').onclick = () => { closeModal(); renameFile(f.id); };
  w.querySelector('[data-pv-tags]').onclick = () => { closeModal(); editTags(f.id); };
  w.querySelector('[data-pv-del]').onclick = () => { closeModal(); deleteFile(f.id); };

  const stage = w.querySelector('#pvStage');
  try {
    const blob = await getBlobOf(f);
    const isText = isTexty(f) && f.kind !== 'image';
    if (f.kind === 'image') {
      S.previewUrl = URL.createObjectURL(blob);
      stage.innerHTML = `<img src="${S.previewUrl}" alt="${esc(f.name)}">`;
    } else if (f.kind === 'video') {
      S.previewUrl = URL.createObjectURL(blob);
      stage.innerHTML = `<video src="${S.previewUrl}" controls playsinline></video>`;
    } else if (f.kind === 'audio') {
      S.previewUrl = URL.createObjectURL(blob);
      stage.innerHTML = `<audio src="${S.previewUrl}" controls></audio>`;
    } else if (f.mime === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      S.previewUrl = URL.createObjectURL(blob);
      stage.innerHTML = `<iframe src="${S.previewUrl}" title="PDF"></iframe>`;
    } else if (isText) {
      const text = await blob.slice(0, 300 * 1024).text();
      stage.innerHTML = `<pre>${esc(text)}${blob.size > 300 * 1024 ? '\n\n… (المعاينة أول ٣٠٠ كيلوبايت)' : ''}</pre>`;
    } else {
      stage.innerHTML = `<div class="empty">${svg('other')}<b>معاينة النوع ده مش متاحة</b><span>تقدر تنزّله وتفتحه على جهازك</span></div>`;
    }
  } catch (e) {
    stage.innerHTML = `<div class="empty"><b>مش قادر أفتح الملف</b><span>${esc(e.message || '')}</span></div>`;
  }
}

/* ---------------- rename / delete / tags / move ---------------- */
async function renameFile(id) {
  const f = S.files.find(x => x.id === id);
  if (!f) return;
  const vals = await promptDialog('إعادة تسمية', [{ label: 'الاسم الجديد', value: f.name }], 'حفظ');
  if (!vals || !vals[0]) return;
  f.name = vals[0];
  f.updatedAt = Date.now();
  f.kind = kindOf(f.mime, f.name);
  await dbPut('files', f);
  await logAct('rename', f.name, 0, f.id);
  await reloadData();
  renderAll();
  toast('تم تغيير الاسم', 'ok');
}

async function deleteFile(id) {
  const f = S.files.find(x => x.id === id);
  if (!f) return;
  const ok = await confirmDialog('حذف ملف', `هيتحذف «${esc(f.name)}» نهائيًا من الجهاز. مش هينفع نرجّعه.`, 'احذف', true);
  if (!ok) return;
  await dbDel('blobs', id);
  await dbDel('thumbs', id);
  await dbDel('files', id);
  const u = S.thumbUrls.get(id);
  if (u) { URL.revokeObjectURL(u); S.thumbUrls.delete(id); }
  await logAct('delete', f.name, f.size, id);
  await reloadData();
  renderAll();
  toast('تم الحذف', 'ok');
}

async function editTags(id) {
  const f = S.files.find(x => x.id === id);
  if (!f) return;
  const all = allTags();
  const body = `<div class="field"><span>الوسوم الحالية</span>
      <div class="chips" id="tagPick">${all.length ? all.map(t => `<button class="chip ${(f.tags || []).includes(t) ? 'active' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('') : '<span class="muted" style="font-size:12.5px">مفيش وسوم موجودة — اكتب واحد جديد</span>'}</div>
    </div>
    <label class="field"><span>وسم جديد</span><input id="newTag" type="text" placeholder="مثال: عقود، صور سفر…" maxlength="30"></label>`;
  const w = openModal({
    title: 'وسوم الملف', body,
    foot: `<button class="btn primary" data-ok>حفظ</button><button class="btn" data-cancel>إلغاء</button>`
  });
  const picked = new Set(f.tags || []);
  w.querySelectorAll('#tagPick .chip').forEach(b => b.onclick = () => {
    const t = b.dataset.t;
    if (picked.has(t)) { picked.delete(t); b.classList.remove('active'); }
    else { picked.add(t); b.classList.add('active'); }
  });
  w.querySelector('[data-cancel]').onclick = closeModal;
  w.querySelector('[data-ok]').onclick = async () => {
    const nt = w.querySelector('#newTag').value.trim();
    if (nt) picked.add(nt);
    f.tags = Array.from(picked).filter(Boolean);
    f.updatedAt = Date.now();
    await dbPut('files', f);
    await logAct('tag', f.name, 0, f.id);
    closeModal();
    await reloadData();
    renderAll();
    toast('تم حفظ الوسوم', 'ok');
  };
}

async function moveFile(id) {
  const f = S.files.find(x => x.id === id);
  if (!f) return;
  const folders = S.folders.filter(x => x.spaceId === S.spaceId);
  const body = `<div class="field"><span>انقل الملف إلى</span>
    <select id="moveTo"><option value="">الجذر (بدون مجلد)</option>
      ${folders.map(fo => `<option value="${fo.id}" ${f.folderId === fo.id ? 'selected' : ''}>${esc(fo.name)}</option>`).join('')}
    </select></div>`;
  const w = openModal({
    title: 'نقل «' + f.name + '»', body,
    foot: `<button class="btn primary" data-ok>نقل</button><button class="btn" data-cancel>إلغاء</button>`
  });
  w.querySelector('[data-cancel]').onclick = closeModal;
  w.querySelector('[data-ok]').onclick = async () => {
    f.folderId = w.querySelector('#moveTo').value || null;
    f.updatedAt = Date.now();
    await dbPut('files', f);
    closeModal();
    await reloadData();
    renderAll();
    toast('تم النقل', 'ok');
  };
}

/* ---------------- folders ---------------- */
async function newFolder() {
  const vals = await promptDialog('مجلد جديد', [{ label: 'اسم المجلد', placeholder: 'مثال: صور 2026' }], 'إنشاء');
  if (!vals || !vals[0]) return;
  const fo = { id: uid(), spaceId: S.spaceId, name: vals[0], parentId: S.folderId || null, createdAt: Date.now() };
  await dbPut('folders', fo);
  await logAct('folder', fo.name, 0, fo.id);
  await reloadData();
  renderAll();
  toast('تم إنشاء المجلد', 'ok');
}
async function renameFolder(id) {
  const fo = S.folders.find(x => x.id === id);
  if (!fo) return;
  const vals = await promptDialog('إعادة تسمية المجلد', [{ label: 'الاسم الجديد', value: fo.name }], 'حفظ');
  if (!vals || !vals[0]) return;
  fo.name = vals[0];
  await dbPut('folders', fo);
  await reloadData();
  renderAll();
  toast('تم التغيير', 'ok');
}
async function deleteFolder(id) {
  const fo = S.folders.find(x => x.id === id);
  if (!fo) return;
  const inside = S.files.filter(f => f.folderId === id);
  const ok = await confirmDialog('حذف مجلد', `هيتحذف المجلد «${esc(fo.name)}»${inside.length ? ' و' + inside.length + ' ملف جواه' : ''}. الملفات جواه بتتحذف نهائيًا.`, 'احذف', true);
  if (!ok) return;
  for (const f of inside) {
    await dbDel('blobs', f.id); await dbDel('thumbs', f.id); await dbDel('files', f.id);
    const u = S.thumbUrls.get(f.id); if (u) { URL.revokeObjectURL(u); S.thumbUrls.delete(f.id); }
  }
  await dbDel('folders', id);
  if (S.folderId === id) S.folderId = null;
  await logAct('folder', fo.name, 0, id);
  await reloadData();
  renderAll();
  toast('تم حذف المجلد', 'ok');
}

/* ---------------- spaces ---------------- */
async function switchSpace(id) {
  if (!S.spaces.some(s => s.id === id)) return;
  S.spaceId = id;
  S.folderId = null;
  S.tag = 'all';
  await saveSettings();
  await reloadData();
  renderAll();
  await hydrateThumbs(inSpace());
  renderHome(); renderFiles();
}
async function newSpace() {
  const vals = await promptDialog('مساحة جديدة', [
    { label: 'اسم المساحة', placeholder: 'مثال: صور، أرشيف، دراسه' },
    { label: 'السعة (جيجابايت)', value: '2', type: 'number' }
  ], 'إنشاء');
  if (!vals || !vals[0]) return;
  const gb = Math.max(0.1, parseFloat(vals[1]) || 2);
  const colors = ['#a855f7', '#6366f1', '#f43f5e', '#d9a441', '#22c55e', '#38bdf8'];
  const sp = { id: uid(), name: vals[0], quota: Math.round(gb * 1024 * 1024 * 1024), color: colors[S.spaces.length % colors.length], createdAt: Date.now() };
  await dbPut('spaces', sp);
  S.spaces.push(sp);
  await switchSpace(sp.id);
  toast('تم إنشاء مساحة «' + sp.name + '»', 'ok');
}
async function editSpace(id) {
  const sp = S.spaces.find(x => x.id === id);
  if (!sp) return;
  const vals = await promptDialog('تعديل المساحة', [
    { label: 'الاسم', value: sp.name },
    { label: 'السعة (جيجابايت)', value: (sp.quota / 1073741824).toFixed(sp.quota % 1073741824 ? 1 : 0), type: 'number' }
  ], 'حفظ');
  if (!vals || !vals[0]) return;
  sp.name = vals[0];
  sp.quota = Math.max(0.1, parseFloat(vals[1]) || 2) * 1073741824;
  await dbPut('spaces', sp);
  await reloadData();
  renderAll();
  toast('تم الحفظ', 'ok');
}
async function deleteSpace(id) {
  const sp = S.spaces.find(x => x.id === id);
  if (!sp || S.spaces.length < 2) return;
  const n = S.files.filter(f => f.spaceId === id).length;
  const ok = await confirmDialog('حذف مساحة', `هتتحذف مساحة «${esc(sp.name)}»${n ? ' و' + n + ' ملف جواها' : ''} نهائيًا.`, 'احذف', true);
  if (!ok) return;
  for (const f of S.files.filter(f => f.spaceId === id)) {
    await dbDel('blobs', f.id); await dbDel('thumbs', f.id); await dbDel('files', f.id);
    const u = S.thumbUrls.get(f.id); if (u) { URL.revokeObjectURL(u); S.thumbUrls.delete(f.id); }
  }
  for (const fo of S.folders.filter(x => x.spaceId === id)) await dbDel('folders', fo.id);
  await dbDel('spaces', id);
  S.spaces = S.spaces.filter(x => x.id !== id);
  if (S.spaceId === id) await switchSpace(S.spaces[0].id);
  else { await reloadData(); renderAll(); }
  toast('تم حذف المساحة', 'ok');
}

/* ---------------- activity CSV ---------------- */
function exportCsv() {
  const rows = [['العملية', 'الملف', 'الحجم (بايت)', 'التاريخ']];
  S.activity.filter(a => a.spaceId === S.spaceId).forEach(a => {
    rows.push([a.op, (a.name || '').replace(/"/g, '""'), a.bytes || 0, new Date(a.at).toISOString()]);
  });
  const csv = '\uFEFF' + rows.map(r => r.map(c => `"${c}"`).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'kira-cloud-activity.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast('تم تصدير السجل', 'ok');
}

/* ---------------- ZIP (store) ---------------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function makeZip(entries) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

  for (const e of entries) {
    const nameBytes = enc.encode(e.name);
    const data = e.data instanceof Uint8Array ? e.data : new Uint8Array(e.data);
    const crc = crc32(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);          // version needed
    dv.setUint16(6, 0x0800, true);      // utf8 flag
    dv.setUint16(8, 0, true);           // method: store
    dv.setUint16(10, dosTime, true);
    dv.setUint16(12, dosDate, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, data.length, true);
    dv.setUint32(22, data.length, true);
    dv.setUint16(26, nameBytes.length, true);
    dv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);
    chunks.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    central.push(ch);

    offset += lh.length + data.length;
  }
  const cdSize = sum(central, c => c.length);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const total = offset + cdSize + 22;
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  for (const c of central) { out.set(c, p); p += c.length; }
  out.set(eocd, p);
  return out;
}

async function readZip(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('الملف مش ZIP صالح');
  const count = dv.getUint16(eocd + 10, true);
  const cdOffset = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const compSize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const cmtLen = dv.getUint16(p + 32, true);
    const localOff = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    const lNameLen = dv.getUint16(localOff + 26, true);
    const lExtraLen = dv.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    let data = u8.subarray(dataStart, dataStart + compSize);
    if (method === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([data]).stream().pipeThrough(ds);
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    } else if (method !== 0) {
      throw new Error('طريقة ضغط غير مدعومة في الأرشيف');
    }
    out.push({ name, data });
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return out;
}

/* ---------------- export / import ---------------- */
async function exportArchive() {
  try {
    toast('بنجهّز الأرشيف…');
    const manifest = {
      app: 'kira-cloud', version: 1, exportedAt: new Date().toISOString(),
      spaces: S.spaces, folders: S.folders,
      files: S.files.map(f => Object.assign({}, f)),
      activity: S.activity
    };
    const entries = [{ name: 'manifest.json', data: enc_.encode(JSON.stringify(manifest, null, 1)) }];
    for (const f of S.files) {
      try {
        const blob = await getBlobOf(f);
        entries.push({ name: 'data/' + f.id, data: new Uint8Array(await blob.arrayBuffer()) });
      } catch (e) { console.warn('skip', f.name, e); }
    }
    const zip = makeZip(entries);
    const blob = new Blob([zip], { type: 'application/zip' });
    const d = new Date();
    const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'kira-cloud-' + stamp + '.zip'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    await logAct('export', 'أرشيف كامل', blob.size, null);
    await reloadData();
    renderHome(); renderActivity();
    toast('تم تصدير الأرشيف (' + bytes(blob.size) + ')', 'ok');
  } catch (e) {
    console.error(e);
    toast('التصدير فشل: ' + (e.message || e), 'err');
  }
}

async function importArchive(file) {
  try {
    toast('بنقرا الأرشيف…');
    const entries = await readZip(await file.arrayBuffer());
    const manEntry = entries.find(e => e.name === 'manifest.json');
    if (!manEntry) throw new Error('مفيش manifest.json — ده مش أرشيف KIRA Cloud');
    const man = JSON.parse(new TextDecoder().decode(manEntry.data));
    if (man.app !== 'kira-cloud') throw new Error('الأرشيف مش من KIRA Cloud');

    const spaceMap = new Map();
    for (const s of man.spaces || []) {
      const existing = S.spaces.find(x => x.name === s.name);
      if (existing) { spaceMap.set(s.id, existing.id); continue; }
      const ns = Object.assign({}, s, { id: uid() });
      await dbPut('spaces', ns);
      S.spaces.push(ns);
      spaceMap.set(s.id, ns.id);
    }
    const folderMap = new Map();
    for (const fo of (man.folders || []).slice().sort((a, b) => (a.parentId ? 1 : 0) - (b.parentId ? 1 : 0))) {
      const nf = { id: uid(), spaceId: spaceMap.get(fo.spaceId) || S.spaceId, name: fo.name, parentId: null, createdAt: fo.createdAt || Date.now() };
      await dbPut('folders', nf);
      folderMap.set(fo.id, nf.id);
    }
    for (const fo of (man.folders || [])) {
      if (!fo.parentId) continue;
      const id = folderMap.get(fo.id);
      const rec = await dbGet('folders', id);
      if (rec && folderMap.has(fo.parentId)) { rec.parentId = folderMap.get(fo.parentId); await dbPut('folders', rec); }
    }

    let count = 0, missing = 0;
    for (const f of (man.files || [])) {
      const data = entries.find(e => e.name === 'data/' + f.id);
      if (!data) { missing++; continue; }
      const nid = uid();
      const spaceId = spaceMap.get(f.spaceId) || S.spaceId;
      const blob = new Blob([data.data], { type: f.mime || 'application/octet-stream' });
      await dbPut('blobs', { fileId: nid, enc: false, blob });
      let thumb = null;
      if ((f.kind === 'image') && blob.size < 30 * 1024 * 1024) {
        const file2 = new File([blob], f.name, { type: f.mime || '' });
        thumb = await makeThumb(file2);
        if (thumb) await dbPut('thumbs', { fileId: nid, blob: thumb });
      }
      await dbPut('files', {
        id: nid, spaceId, folderId: folderMap.get(f.folderId) || null, name: f.name,
        mime: f.mime || '', kind: f.kind || kindOf(f.mime, f.name), size: blob.size,
        tags: f.tags || [], createdAt: f.createdAt || Date.now(), updatedAt: Date.now(),
        enc: false, hasThumb: !!thumb
      });
      S.activity.push({ spaceId, op: 'import', name: f.name, bytes: blob.size, at: Date.now() });
      await dbPut('activity', S.activity[S.activity.length - 1]);
      count++;
    }
    await reloadData();
    await hydrateThumbs(inSpace());
    renderAll();
    toast(`تم استيراد ${count} ملف` + (missing ? ` (${missing} بدون بيانات)` : ''), 'ok');
  } catch (e) {
    console.error(e);
    toast('الاستيراد فشل: ' + (e.message || e), 'err');
  }
}

/* ---------------- PIN ---------------- */
function pinDots(n) {
  const wrap = $('#pinDots');
  if (!wrap) return;
  const count = Math.max(4, n);
  if (wrap.children.length !== count) {
    wrap.innerHTML = Array.from({ length: count }, () => '<i></i>').join('');
  }
  Array.from(wrap.children).forEach((d, i) => d.classList.toggle('on', i < n));
}
let pinBuf = '';
async function wrapWithPin(pin) {
  const salt = crypto_.getRandomValues(new Uint8Array(16));
  const iv = crypto_.getRandomValues(new Uint8Array(12));
  const wrapKey = await deriveWrapKey(pin, salt);
  const wrapped = await crypto_.subtle.wrapKey('raw', S.key, wrapKey, { name: 'AES-GCM', iv });
  return { salt: b64(salt), iv: b64(iv), wrapped: b64(wrapped) };
}
async function setPin() {
  const vals = await promptDialog('تفعيل القفل', [
    { label: 'رمز PIN (٤ أرقام على الأقل)', type: 'password', inputmode: 'numeric', maxlength: 8 },
    { label: 'أكّد الرمز', type: 'password', inputmode: 'numeric', maxlength: 8 }
  ], 'تفعيل');
  if (!vals) return;
  if (!/^\d{4,8}$/.test(vals[0])) return toast('الرمز لازم ٤-٨ أرقام', 'err');
  if (vals[0] !== vals[1]) return toast('الرمزين مش زي بعض', 'err');
  try {
    const { rec, master } = await makePinRecord(vals[0]);
    S.settings.pin = rec;
    S.key = master;
    await saveSettings();
    renderSettings();
    toast('تم تفعيل القفل — الملفات الجديدة هتتشفّر', 'ok');
  } catch (e) { toast('مش قادر أفعّل القفل: ' + (e.message || e), 'err'); }
}
async function changePin() {
  const vals = await promptDialog('تغيير رمز القفل', [
    { label: 'الرمز الجديد (٤-٨ أرقام)', type: 'password', inputmode: 'numeric', maxlength: 8 },
    { label: 'أكّد الرمز', type: 'password', inputmode: 'numeric', maxlength: 8 }
  ], 'حفظ');
  if (!vals) return;
  if (!/^\d{4,8}$/.test(vals[0])) return toast('الرمز لازم ٤-٨ أرقام', 'err');
  if (vals[0] !== vals[1]) return toast('الرمزين مش زي بعض', 'err');
  try {
    if (!S.key) throw new Error('الملفات مقفولة، افتح الأول');
    S.settings.pin = await wrapWithPin(vals[0]);
    await saveSettings();
    renderSettings();
    toast('تم تغيير الرمز', 'ok');
  } catch (e) { toast(e.message || 'فشل', 'err'); }
}
async function removePin() {
  const ok = await confirmDialog('إلغاء القفل', 'هيتفك تشفير كل الملفات المشفّرة على الجهاز، والقفل هيتشال.', 'إلغاء القفل', true);
  if (!ok) return;
  try {
    const encFiles = S.files.filter(f => f.enc);
    for (const f of encFiles) {
      const rec = await dbGet('blobs', f.id);
      if (!rec || !rec.enc) continue;
      const blob = await decryptToBlob(rec, f.mime, S.key);
      await dbPut('blobs', { fileId: f.id, enc: false, blob });
      f.enc = false;
      if (f.kind === 'image' && blob.size < 30 * 1024 * 1024) {
        const t = await makeThumb(new File([blob], f.name, { type: f.mime }));
        if (t) { await dbPut('thumbs', { fileId: f.id, blob: t }); f.hasThumb = true; }
      }
      await dbPut('files', f);
    }
    S.settings.pin = null;
    S.key = null;
    await saveSettings();
    await reloadData();
    renderAll();
    toast('تم إلغاء القفل', 'ok');
  } catch (e) { toast('فشل: ' + (e.message || e), 'err'); }
}
function lockNow() {
  if (!S.settings.pin) return toast('مفيش PIN متفعل', 'err');
  S.key = null;
  pinBuf = ''; pinDots(0);
  $('#app').hidden = true;
  $('#lockScreen').hidden = false;
  $('#lockMsg').textContent = '';
}
async function tryUnlock() {
  const msg = $('#lockMsg');
  if (!S.settings.pin) { startApp(); return; }
  if (pinBuf.length < 4) { msg.textContent = 'الرمز ٤ أرقام على الأقل'; return; }
  try {
    const key = await unlockPinRecord(pinBuf, S.settings.pin);
    S.key = key;
    pinBuf = ''; pinDots(0);
    $('#lockScreen').hidden = true;
    $('#app').hidden = false;
    startApp();
    toast('أهلاً بيك تاني', 'ok');
  } catch (e) {
    msg.textContent = 'الرمز غلط';
    pinBuf = ''; pinDots(0);
  }
}

/* ---------------- wipe ---------------- */
async function wipeAll() {
  const ok = await confirmDialog('مسح كل البيانات', 'هتتمسح كل الملفات والمساحات والوسوم والنشاط والـPIN من المتصفح. الخطوة دي مش بترجع.', 'امسح كل حاجة', true);
  if (!ok) return;
  for (const s of ['files', 'blobs', 'thumbs', 'folders', 'activity', 'spaces', 'meta']) await dbClear(s);
  S.thumbUrls.forEach(u => URL.revokeObjectURL(u));
  S.thumbUrls.clear();
  toast('تم المسح — بجاري إعادة التحميل', 'ok');
  setTimeout(() => location.reload(), 700);
}

/* ---------------- storage estimate ---------------- */
async function updateRealQuota() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      S.realQuota = { usage: e.usage || 0, quota: e.quota || 0 };
    }
    if (navigator.storage && navigator.storage.persisted) S.persisted = await navigator.storage.persisted();
  } catch (e) { /* ignore */ }
}

/* ---------------- action dispatch ---------------- */
function handleAct(act, d, ev, el) {
  switch (act) {
    case 'switch-space': return switchSpace(d.id);
    case 'space-menu': {
      ev.stopPropagation();
      const r = el.getBoundingClientRect();
      return showMenu(r.left - 190, r.bottom + 6, [
        { id: 'e', text: 'تعديل المساحة', icon: 'pen', run: () => editSpace(d.id) },
        { id: 'n', text: 'مساحة جديدة', icon: 'folder', run: newSpace },
        '-',
        { id: 'd', text: 'حذف المساحة', icon: 'trash', danger: true, run: () => deleteSpace(d.id) }
      ]);
    }
    case 'new-space': return newSpace();
    case 'edit-space': return editSpace(d.id);
    case 'del-space': return deleteSpace(d.id);
    case 'filter-kind': S.type = d.kind; S.q = ''; S.tag = 'all'; setView('files'); return renderFiles();
    case 'open-folder': S.folderId = d.id || null; return renderFiles();
    case 'open-tag': S.tag = d.tag; S.type = 'all'; setView('files'); return renderFiles();
    case 'del-tag': return delTag(d.tag);
    case 'go-files': setView('files'); return renderFiles();
    case 'pick-files': $('#fileInput').click(); return;
    case 'preview': return previewFile(d.id);
    case 'download': ev.stopPropagation(); return downloadFile(d.id);
    case 'file-menu': {
      ev.stopPropagation();
      const r = el.getBoundingClientRect();
      return showMenu(r.left - 190, r.bottom + 6, [
        { id: 'v', text: 'معاينة', icon: 'eye', run: () => previewFile(d.id) },
        { id: 'd', text: 'تنزيل', icon: 'download', run: () => downloadFile(d.id) },
        { id: 'r', text: 'إعادة تسمية', icon: 'pen', run: () => renameFile(d.id) },
        { id: 't', text: 'الوسوم', icon: 'tags', run: () => editTags(d.id) },
        { id: 'm', text: 'نقل إلى مجلد', icon: 'move', run: () => moveFile(d.id) },
        '-',
        { id: 'x', text: 'حذف', icon: 'trash', danger: true, run: () => deleteFile(d.id) }
      ]);
    }
    case 'folder-menu': {
      ev.stopPropagation();
      const r = el.getBoundingClientRect();
      return showMenu(r.left - 190, r.bottom + 6, [
        { id: 'o', text: 'فتح', icon: 'folder', run: () => { S.folderId = d.id; renderFiles(); } },
        { id: 'r', text: 'إعادة تسمية', icon: 'pen', run: () => renameFolder(d.id) },
        '-',
        { id: 'x', text: 'حذف', icon: 'trash', danger: true, run: () => deleteFolder(d.id) }
      ]);
    }
    case 'new-folder': return newFolder();
    case 'set-pin': return setPin();
    case 'change-pin': return changePin();
    case 'remove-pin': return removePin();
    case 'lock-now': return lockNow();
    case 'export-archive': return exportArchive();
    case 'import-archive': return $('#importInput').click();
    case 'persist': return persistStorage();
    case 'refresh-quota': return refreshAll();
    case 'wipe': return wipeAll();
  }
}
async function persistStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const ok = await navigator.storage.persist();
      S.persisted = ok;
      await updateRealQuota();
      renderSettings();
      toast(ok ? 'تم تثبيت التخزين ✓' : 'المتصفح رفض التثبيت — جرّب تضيف الموقع للشاشة الرئيسية', ok ? 'ok' : 'err');
    } else toast('المتصفح مش بيدعم التثبيت', 'err');
  } catch (e) { toast('فشل التثبيت', 'err'); }
}
async function delTag(tag) {
  const n = S.files.filter(f => (f.tags || []).includes(tag)).length;
  const ok = await confirmDialog('حذف وسم', `هيتشال الوسم «${esc(tag)}» من ${n} ملف (الملفات نفسها مش بتتحذف).`, 'احذف الوسم', true);
  if (!ok) return;
  for (const f of S.files) {
    if ((f.tags || []).includes(tag)) {
      f.tags = f.tags.filter(t => t !== tag);
      await dbPut('files', f);
    }
  }
  if (S.tag === tag) S.tag = 'all';
  await reloadData();
  renderAll();
  toast('تم حذف الوسم', 'ok');
}
async function refreshAll() {
  await reloadData();
  await updateRealQuota();
  await hydrateThumbs(inSpace());
  renderAll();
  toast('تم التحديث', 'ok');
}

/* ---------------- wiring ---------------- */
function wire() {
  document.addEventListener('click', (e) => {
    if (menuEl && !menuEl.contains(e.target)) closeMenu();
    const nav = e.target.closest('[data-view]');
    if (nav) { setView(nav.dataset.view); if (nav.dataset.view === 'files') renderFiles(); return; }
    const el = e.target.closest('[data-act]');
    if (el) {
      handleAct(el.dataset.act, el.dataset, e, el);
    }
  });

  $('#btnRefresh').onclick = refreshAll;
  $('#railAdd').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    showMenu(r.right + 8, r.top - 60, [
      { id: 'u', text: 'رفع ملفات', icon: 'upload', run: () => $('#fileInput').click() },
      { id: 'f', text: 'مجلد جديد', icon: 'folder', run: newFolder },
      '-',
      { id: 's', text: 'مساحة جديدة', icon: 'cloud', run: newSpace }
    ]);
  };
  $('#btnUploadFiles').onclick = () => $('#fileInput').click();
  $('#btnNewFolder').onclick = newFolder;
  $('#btnActCsv').onclick = exportCsv;
  $('#btnLayout').onclick = () => { S.layout = S.layout === 'grid' ? 'list' : 'grid'; saveSettings(); renderFiles(); };

  $('#fileInput').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await handleFiles(files);
  });
  $('#importInput').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) await importArchive(f);
  });

  $('#searchInput').addEventListener('input', debounce((e) => { S.q = e.target.value; renderFiles(); }, 160));
  $('#typeSelect').addEventListener('change', (e) => { S.type = e.target.value; renderFiles(); });
  $('#sortSelect').addEventListener('change', (e) => { S.sort = e.target.value; saveSettings(); renderFiles(); });
  $('#tagSelect').addEventListener('change', (e) => { S.tag = e.target.value; renderFiles(); });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'wlRange') { S.wlDays = parseInt(e.target.value, 10) || 7; renderHome(); }
  });
  $('#actFilter').addEventListener('click', (e) => {
    const c = e.target.closest('[data-op]');
    if (!c) return;
    S.actOp = c.dataset.op;
    renderActivity();
  });

  // lock pad
  $('#pinPad').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const k = b.dataset.d;
    if (k === 'del') { pinBuf = pinBuf.slice(0, -1); pinDots(pinBuf.length); }
    else if (k === 'ok') { tryUnlock(); }
    else if (pinBuf.length < 8) { pinBuf += k; pinDots(pinBuf.length); if (pinBuf.length >= 4) setTimeout(() => { if (pinBuf.length >= 4) tryUnlock(); }, 220); }
  });
  document.addEventListener('keydown', (e) => {
    if (!$('#lockScreen').hidden) {
      if (/^[0-9]$/.test(e.key)) { if (pinBuf.length < 8) { pinBuf += e.key; pinDots(pinBuf.length); if (pinBuf.length >= 4) setTimeout(tryUnlock, 220); } }
      else if (e.key === 'Backspace') { pinBuf = pinBuf.slice(0, -1); pinDots(pinBuf.length); }
      else if (e.key === 'Enter') tryUnlock();
      return;
    }
    if (e.key === 'Escape') { closeModal(); closeMenu(); }
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault(); setView('files'); renderFiles(); $('#searchInput').focus();
    }
  });

  // drag & drop
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    dragDepth++; $('#dropOverlay').hidden = false;
  });
  window.addEventListener('dragover', (e) => { e.preventDefault(); });
  window.addEventListener('dragleave', (e) => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#dropOverlay').hidden = true; });
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0; $('#dropOverlay').hidden = true;
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (files.length) await handleFiles(files);
  });

  window.addEventListener('hashchange', () => {
    const v = (location.hash || '').replace('#/', '') || 'home';
    if (['home', 'files', 'tags', 'activity', 'settings'].includes(v)) setView(v);
  });
}

function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }

/* ---------------- boot ---------------- */
function startApp(view) {
  $('#app').hidden = false;
  $('#lockScreen').hidden = true;
  setView(view || 'home');
  renderAll();
  hydrateThumbs(inSpace()).then(() => { renderHome(); renderFiles(); });
  updateRealQuota().then(() => { renderHome(); renderSettings(); });
}

async function init() {
  S.wlDays = 7;
  try {
    await openDB();
  } catch (e) {
    document.body.innerHTML = '<div style="padding:40px;color:#fff;font-family:sans-serif"><h2>مش قادر أفتح التخزين المحلي</h2><p style="color:#aaa">' +
      esc(e.message || String(e)) + ' — جرّب تفتح الموقع في تاب عادي (مش وضع التصفح الخاص).</p></div>';
    return;
  }
  await loadAll();
  wire();
  await updateRealQuota();
  const view = (location.hash || '').replace('#/', '') || 'home';
  if (S.settings.pin) {
    $('#lockScreen').hidden = false;
    $('#app').hidden = true;
    pinDots(0);
  } else {
    startApp(view);
  }
}
let booted = false;
function boot() { if (booted) return; booted = true; init(); }
document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();

})();
