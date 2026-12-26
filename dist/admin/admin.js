// The website editor: chat, forms and a live preview. Everything is a draft on this device until Publish.
import { FILES, SCHEMA, MAX_UPLOAD, applyOps, blank, clone, diff, itemTitle, locate, normalise, photoUses, same, slugify, validate } from '/admin/schema.js';

const app = document.getElementById('app');
const KEY = 'rrf-editor-draft';
const S = { content: null, live: null, shas: {}, commit: '', assets: {}, undo: [], msgs: [], files: [], pending: [], page: 'index.html', pages: [], tab: 'chat', at: '', html: '', errors: [], picking: true, wide: false, busy: false, ai: true };

/* ---------- Small helpers ---------- */
const PATHS = {
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z', edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6', clip: 'M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7', send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
  bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', plus: 'M12 5v14M5 12h14', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', next: 'M9 5l7 7-7 7', file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5', screen: 'M3 5h18v11H3zM8 20h8M12 16v4', phone: 'M7 3h10v18H7zM11 18h2',
};
function ico(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', PATHS[n]); s.append(p); return s; }
function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) { if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el && k !== 'list') el[k] = v; else if (v !== false && v != null) el.setAttribute(k, v); }
  el.append(...kids.flat(9).filter((c) => c != null && c !== false));
  return el;
}
const iconBtn = (name, label, onclick, cls = '') => h(`button.btn.quiet.icon${cls}`, { type: 'button', title: label, 'aria-label': label, onclick }, ico(name));
let toastTimer;
function toast(text, bad) { document.querySelector('.toast')?.remove(); const t = h(`div.toast${bad ? '.bad' : ''}`, { role: 'status' }, text); (document.querySelector('dialog[open]') || document.body).append(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), bad ? 7000 : 3500); }
async function api(action, body = {}) {
  let r;
  try { r = await fetch(`/api/admin?action=${action}`, action === 'status' ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('No internet connection. Your draft is safe on this device.'); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && action !== 'login') { login(d.error); throw new Error(d.error); }
  if (!r.ok) throw Object.assign(new Error(d.error || (r.status === 404 ? 'The editor only works on the Vercel website.' : 'Something went wrong. Please try again.')), { status: r.status });
  return d;
}
function sheet(title, ...body) {
  const d = h('dialog', { onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } }, h('header', {}, h('h2', {}, title), iconBtn('x', 'Close', () => d.close())), h('div.dbody', {}, body));
  document.body.append(d); d.showModal(); return d;
}

/* ---------- Draft ---------- */
const changes = () => diff(S.live, S.content);
const dirty = () => FILES.some((f) => !same(S.content[f], S.live[f]));
function store() {
  try {
    if (!dirty()) return localStorage.removeItem(KEY);
    localStorage.setItem(KEY, JSON.stringify({ content: S.content, live: S.live, shas: S.shas, assets: Object.fromEntries(Object.entries(S.assets).map(([k, v]) => [k, { sha: v.sha }])) }));
  } catch { toast('This device is out of space, so the draft is not saved. Publish or keep this page open.', true); }
}
function setContent(next, { keepForm } = {}) { S.undo.push(S.content); if (S.undo.length > 60) S.undo.shift(); S.content = normalise(next); changed(keepForm); }
function changed(keepForm) { store(); refreshTop(); if (!keepForm) drawEdit(); drawPreview(); markUndo(); }
function undo() { if (!S.undo.length) return; S.content = S.undo.pop(); changed(); toast('Undone'); }
function run(ops) { const r = applyOps(S.content, ops); if (r.problems.length) { toast(r.problems[0], true); return false; } if (r.done) setContent(r.content); return true; }
const assetUrl = (path) => { const a = S.assets[path]; if (!a) return '/' + path; return a.url || `/api/admin?action=file&sha=${a.sha}&type=${path.split('.').pop()}`; };
const photoUrl = (id, size = 800) => { const p = S.content.photos.photos[id]; return p ? assetUrl(`assets/img/photos/${p.file}-${p.small ? size : 1600}.jpg`) : ''; };

/* ---------- Sign in ---------- */
async function start() {
  let st;
  try { st = await api('status'); } catch (e) { return app.replaceChildren(h('div.login', {}, h('div.card', {}, h('h1', {}, 'The editor could not open'), h('p', {}, e.message)))); }
  if (!st.ready) return app.replaceChildren(h('div.login', {}, h('div.card', {}, h('img', { src: '/assets/img/rrf-logo.jpg', alt: 'Rights & Rice Foundation' }), h('h1', {}, 'One step left to set up'), h('p', {}, 'Add these settings in Vercel (Project → Settings → Environment Variables), then redeploy:'), h('ul', {}, st.missing.map((m) => h('li', {}, h('code', {}, m)))))));
  if (!st.signedIn) return login();
  try {
    const d = await api('load');
    Object.assign(S, { content: d.content, live: clone(d.content), shas: d.shas, commit: d.commit, ai: d.ai });
    restore();
    shell();
  } catch (e) { if (S.content || document.querySelector('.login')) return; app.replaceChildren(h('div.login', {}, h('div.card', {}, h('h1', {}, 'The website content could not be opened'), h('p', {}, e.message), h('button.btn.main', { type: 'button', onclick: () => location.reload() }, 'Try again')))); }
}
function restore() {
  let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!d?.content || !d.live) return;
  // Keep this device's changes; take everything else from the live website
  for (const f of FILES) if (d.content[f] && d.live[f] && !same(d.content[f], d.live[f])) { S.content[f] = d.content[f]; if (d.shas[f]) S.shas[f] = d.shas[f]; }
  S.assets = d.assets || {};
}
function login(note) {
  const err = h('p.err', { role: 'alert', hidden: !note }, note || '');
  const pw = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const go = h('button.btn.main.wide', {}, 'Sign in');
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  app.className = '';
  app.replaceChildren(h('div.login', {}, h('form', { onsubmit: async (e) => { e.preventDefault(); go.disabled = true; err.hidden = true; try { await api('login', { password: pw.value }); S.content ? shell() : start(); } catch (x) { err.textContent = x.message; err.hidden = false; go.disabled = false; pw.select(); } } },
    h('img', { src: '/assets/img/rrf-logo.jpg', alt: 'Rights & Rice Foundation' }), h('h1', {}, 'Website editor'), h('p.muted', {}, 'Sign in to change the website.'),
    h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'rrf-editor', hidden: true, readOnly: true }), h('label.field', {}, h('span', {}, 'Password'), pw), err, go)));
  pw.focus();
}

/* ---------- Frame of the screen ---------- */
const el = {};
function shell() {
  app.className = 'app'; app.dataset.tab = S.tab;
  el.sub = h('span'); el.undo = iconBtn('undo', 'Undo the last change', undo); el.publish = h('button.btn.gold', { type: 'button', onclick: review }, 'Publish');
  el.log = h('div.log', { role: 'log', 'aria-live': 'polite' }); el.chatScroll = h('div.scroll', {}, el.log); el.composer = composer();
  el.edit = h('div.pane.p-edit'); el.history = h('div.pane.p-history'); el.frame = h('iframe', { title: 'Preview of the website' }); el.busy = h('div.busy', { hidden: true }, 'Updating…');
  el.pages = h('select', { 'aria-label': 'Page to preview', onchange: () => openPage(el.pages.value) });
  el.tip = h('div.tip', {}, 'Tap any text or photo in the page to change it.');
  el.pick = h('button.btn.toggle', { type: 'button', 'aria-pressed': 'true', onclick: () => { S.picking = !S.picking; el.pick.setAttribute('aria-pressed', S.picking); el.tip.textContent = S.picking ? 'Tap any text or photo in the page to change it.' : 'Links work as on the website. Turn on Edit to change things.'; armFrame(); } }, ico('edit'), 'Edit');
  el.size = iconBtn('screen', 'Switch between phone and computer view', () => { S.wide = !S.wide; fit(); });
  el.stage = h('div.stage', {}, el.frame, el.busy);
  const tab = (id, name, icon, cls = '') => h(`button${cls}`, { type: 'button', role: 'tab', id: `t-${id}`, 'aria-selected': String(S.tab === id), onclick: () => show(id) }, ico(icon), name);
  el.tabs = h('div.tabs', { role: 'tablist' }, tab('chat', 'Chat', 'chat'), tab('edit', 'Edit', 'edit'), tab('preview', 'Preview', 'eye', '.only-small'), tab('history', 'History', 'clock'));
  app.replaceChildren(
    h('header.top', {}, h('h1', {}, 'Website editor', el.sub), el.undo, iconBtn('out', 'Sign out', async () => { await api('logout').catch(() => {}); location.reload(); }), el.publish),
    h('section.pane.p-chat', { 'aria-label': 'Chat' }, el.chatScroll, el.composer), el.edit, el.history,
    h('section.pane.p-preview', { 'aria-label': 'Preview' }, h('div.bar', {}, el.pages, el.pick, el.size), el.tip, el.stage), el.tabs);
  S.wide = innerWidth >= 960;
  new ResizeObserver(fit).observe(el.stage);
  el.frame.addEventListener('load', armFrame);
  refreshTop(); drawChat(); drawEdit(); drawPreview(0);
}
function show(id) { S.tab = id; app.dataset.tab = id; for (const b of el.tabs.children) b.setAttribute('aria-selected', String(b.id === `t-${id}`)); if (id === 'history') drawHistory(); }
const showPreview = () => { if (innerWidth < 960) show('preview'); };
function refreshTop() { const n = changes().length || (dirty() ? 1 : 0); el.sub.textContent = n ? `${n} change${n > 1 ? 's' : ''} not published yet` : 'Same as the live website'; el.publish.disabled = !n; el.undo.disabled = !S.undo.length; }
addEventListener('beforeunload', (e) => { if (S.uploading) e.preventDefault(); });

/* ---------- Preview ---------- */
let drawTimer, drawNo = 0, scrolls = {};
function drawPreview(wait = 350) { clearTimeout(drawTimer); drawTimer = setTimeout(loadPreview, wait); }
async function loadPreview() {
  const no = ++drawNo; el.busy.hidden = false;
  try {
    const d = await api('preview', { content: S.content, page: S.page });
    if (no !== drawNo) return;
    S.errors = d.errors || [];
    if (!d.html) { el.tip.textContent = S.errors[0]; return; }
    if (d.page !== S.page) S.page = d.page;
    S.pages = d.pages; S.html = d.html;
    el.pages.replaceChildren(...d.pages.map((p) => h('option', { value: p.path, selected: p.path === S.page }, p.title)));
    let html = d.html;
    for (const path of Object.keys(S.assets)) html = html.split('../' + path).join(path).split(path).join(assetUrl(path).replace(/&/g, '&amp;'));
    try { scrolls[S.shown] = el.frame.contentWindow.scrollY; } catch {}
    S.shown = S.page;
    el.frame.srcdoc = html.replace('<head>', `<head><base href="${location.origin}/${S.page.includes('/') ? S.page.replace(/[^/]*$/, '') : ''}">`);
  } catch (e) { if (no === drawNo) toast(e.message, true); } finally { if (no === drawNo) el.busy.hidden = true; }
}
function openPage(path) { S.page = path; scrolls[path] = 0; drawPreview(0); }
function fit() {
  const w = el.stage.clientWidth, t = el.stage.clientHeight, want = S.wide ? Math.max(1280, w) : Math.min(412, w), k = Math.min(1, w / want);
  Object.assign(el.frame.style, { width: `${want}px`, height: `${t / k}px`, transform: k < 1 ? `scale(${k})` : 'none', marginInline: k < 1 ? `${(w - want) / 2}px` : '0' });
}
const tidy = (s) => String(s || '').replace(/\s+/g, ' ').trim();
function armFrame() {
  const doc = el.frame.contentDocument;
  if (!doc?.body || !S.html) return;
  doc.getElementById('ed-style')?.remove();
  const st = doc.createElement('style'); st.id = 'ed-style';
  st.textContent = `.assistant,.search-overlay{display:none!important}[data-reveal]{opacity:1!important;transform:none!important}html{scroll-behavior:auto!important}${S.picking ? 'main *,header *,footer *{cursor:pointer!important}.ed-on{outline:3px solid #E3B505!important;outline-offset:3px!important;border-radius:4px}' : ''}`;
  doc.head.append(st);
  if (!doc.edArmed) {
    doc.edArmed = true;
    el.frame.contentWindow.scrollTo(0, scrolls[S.page] || 0);
    doc.addEventListener('submit', (e) => { e.preventDefault(); e.stopImmediatePropagation(); toast('Forms are switched off in the preview.'); }, true);
    doc.addEventListener('mouseover', (e) => { doc.querySelector('.ed-on')?.classList.remove('ed-on'); if (S.picking && !['HTML', 'BODY', 'MAIN', 'SECTION'].includes(e.target.tagName)) e.target.classList?.add('ed-on'); });
    doc.addEventListener('click', (e) => {
      // Menus, sliders and filters keep working, so everything can be reached
      if (S.picking && !e.target.closest('.nav-toggle,.nav-link[aria-expanded],.sl-btn,.sl-dot,.sl-pause,.ph-dot,.chip,.tab-list,[data-search-open]')) { e.preventDefault(); e.stopImmediatePropagation(); return pick(doc, e); }
      const a = e.target.closest('a[href]'); if (!a) return;
      const href = a.getAttribute('href');
      if (href.startsWith('#')) { e.preventDefault(); doc.getElementById(href.slice(1))?.scrollIntoView(); return; }
      e.preventDefault();
      const u = new URL(a.href), p = u.pathname.slice(1) || 'index.html';
      if (u.origin === location.origin && S.pages.some((x) => x.path === p)) openPage(p); else toast('This link opens another website or app.');
    }, true);
  }
}
function pick(doc, e) {
  const r = doc.caretRangeFromPoint?.(e.clientX, e.clientY), pos = r ? null : doc.caretPositionFromPoint?.(e.clientX, e.clientY);
  let node = r?.startContainer || pos?.offsetNode;
  const inside = (n) => { if (n?.nodeType !== 3 || !tidy(n.data)) return false; const g = doc.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].some((b) => e.clientX >= b.left - 6 && e.clientX <= b.right + 6 && e.clientY >= b.top - 6 && e.clientY <= b.bottom + 6); };
  if (!inside(node)) node = [...e.target.childNodes].find(inside);
  if (node) return editText(node);
  const img = doc.elementsFromPoint(e.clientX, e.clientY).find((x) => x.tagName === 'IMG');
  if (img) return editImage(img);
  const any = e.target.closest('a,button,li,h1,h2,h3,p,label'); const w = any && doc.createTreeWalker(any, 4); let n; while (w && (n = w.nextNode())) if (tidy(n.data)) return editText(n);
  toast('Tap directly on some text or a photo.');
}
// Every place in the content where this exact value is stored
function findValue(value, types = ['text', 'image']) {
  const out = [];
  const walk = (def, v, at) => {
    if (def.type === 'object') for (const [k, d] of Object.entries(def.fields)) v?.[k] !== undefined && walk(d, v[k], `${at}/${k}`);
    else if (def.type === 'list') v?.forEach((x, i) => walk(def.of, x, `${at}/${i}`));
    else if (def.type === 'map') for (const k of Object.keys(v || {})) walk(def.of, v[k], `${at}/${k}`);
    else if (types.includes(def.type) && tidy(v) === value) out.push(at);
  };
  for (const f of FILES) if (f !== 'text') walk(SCHEMA[f], S.content[f], f);
  return out;
}
const parentItem = (at) => { const k = at.split('/'); for (let i = k.length; i > 1; i--) if (/^\d+$/.test(k[i - 1])) { const p = k.slice(0, i).join('/'); if (typeof locate(S.content, p)?.value === 'object') return p; } return ''; };
function nearest(list, node) {
  if (list.length < 2) return list;
  const box = node.closest('li,article,details,.leader') || node.parentElement;
  const near = box ? list.filter((at) => { const p = parentItem(at); return p && tidy(box.textContent).includes(tidy(itemTitle(locate(S.content, p).value))); }) : [];
  const here = (near.length ? near : list).filter((at) => locate(S.content, at.split('/')[0]).def.page === S.page);
  return here.length ? here : near.length ? near : list;
}
function editText(node) {
  const text = tidy(node.data), host = node.parentElement;
  const found = nearest(findValue(text, ['text']), host);
  if (found.length > 1) { const d = sheet('Which one do you want to change?', h('div.ideas', {}, found.slice(0, 12).map((at) => h('button', { type: 'button', onclick: () => { d.close(); textSheet(text, at); } }, locate(S.content, at).label)))); return; }
  if (found.length) return textSheet(text, found[0]);
  const raw = new DOMParser().parseFromString(S.html, 'text/html'), w = raw.createTreeWalker(raw.body, 4); let n, there = false;
  while ((n = w.nextNode())) if (tidy(n.data) === text) { there = true; break; }
  if (!there || /^[\d+%.,]+$/.test(text)) return toast('This part is worked out automatically. Look for it under Edit.');
  textSheet(text, '', host.closest('header.site-header,footer.site-footer') ? '*' : S.page);
}
function textSheet(text, at, page) {
  const t = at ? locate(S.content, at) : null;
  const box = h('textarea', { rows: Math.min(9, 2 + Math.floor(text.length / 45)), value: t ? t.value : text });
  const parent = at && parentItem(at);
  const d = sheet('Change this text', h('label.field', {}, h('span', {}, t ? t.label : page === '*' ? 'Shown on every page' : 'Wording on this page'), box, t?.def.hint && h('small', {}, t.def.hint)),
    h('div.row', {}, h('button.btn.main', { type: 'button', onclick: () => { const v = tidy(box.value); if (v === tidy(text)) return d.close(); if (run([t ? { do: 'set', at, to: box.value.trim() } : { do: 'text', page, from: text, to: v }])) { d.close(); toast('Changed in your draft'); } } }, 'Save to draft'),
      at && h('button.btn', { type: 'button', onclick: () => { d.close(); S.at = parent || at.split('/')[0]; drawEdit(); show('edit'); } }, 'Open the full form')));
  box.focus();
}
function editImage(img) {
  const src = img.getAttribute('src'), mine = Object.keys(S.assets).find((p) => src === assetUrl(p));
  const path = mine || src.replace(/^(\.\.\/)*/, '').replace(/\?.*$/, '');
  const ph = path.match(/^assets\/img\/photos\/(.+)-(1600|800)\.jpg$/);
  if (ph) {
    const lib = S.content.photos.photos, id = Object.keys(lib).find((k) => lib[k].file === ph[1]);
    if (!id) return toast('This photo is part of the page design.');
    // Only this place, when the photo belongs to a story, event or programme; otherwise everywhere it appears
    const spot = nearest(findValue(id, ['photo']), img).filter((at) => { const p = parentItem(at), box = img.closest('li,article'); return p && box && tidy(box.textContent).includes(tidy(itemTitle(locate(S.content, p).value))); })[0];
    const uses = photoUses(S.content, id);
    let only = Boolean(spot);
    const apply = (n, ds) => { if (run([only ? { do: 'set', at: spot, to: n } : { do: 'replacePhoto', at: id, to: n }])) { ds.forEach((x) => x.close()); toast('Photo changed in your draft'); } };
    const d = sheet('Change this photo', h('img', { src: photoUrl(id), alt: lib[id].alt, style: 'width:100%;border-radius:12px' }), h('p.muted', {}, lib[id].caption),
      spot ? h('label.field', {}, h('span', {}, 'Where to change it'), h('select', { onchange: (e) => { only = e.target.value === '1'; } }, h('option', { value: '1' }, `Only in ${locate(S.content, parentItem(spot)).label}`), h('option', { value: '' }, 'Everywhere this photo appears')))
        : h('p.muted', {}, `The new photo will replace this one everywhere it appears${uses.length ? `, including: ${uses.slice(0, 4).join('; ')}` : ''}.`),
      h('div.row', {}, h('button.btn.main', { type: 'button', onclick: async () => { const n = await newPhoto(); if (n) apply(n, [d]); } }, 'Upload a new photo'), h('button.btn', { type: 'button', onclick: () => library((n, l) => apply(n, [l, d])) }, 'Choose from library'),
        h('button.btn', { type: 'button', onclick: () => { d.close(); S.at = `photos/photos/${id}`; drawEdit(); show('edit'); } }, 'Edit caption')));
    return;
  }
  const at = nearest(findValue(path, ['image']), img)[0];
  if (!at) return toast('This picture is part of the page design.');
  changeImage(at);
}
async function changeImage(at) { const t = locate(S.content, at); const p = await newFile(t.def.type === 'image' ? t.def.kind : t.def.type, itemTitle(t.holder)); if (p && run([{ do: 'set', at, to: p }])) toast('Changed in your draft'); }

/* ---------- Uploading ---------- */
const ACCEPT = { photo: 'image/*', portrait: 'image/*', logo: 'image/png,image/jpeg,image/webp', doc: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx', video: 'video/mp4,video/webm,.mp4,.webm' };
const choose = (accept, multiple) => new Promise((ok) => { const i = h('input', { type: 'file', accept, multiple, hidden: true, onchange: () => { ok([...i.files]); i.remove(); }, oncancel: () => { ok([]); i.remove(); } }); document.body.append(i); i.click(); });
const unique = (name) => `${slugify(name.replace(/\.[^.]+$/, '')).slice(0, 44).replace(/-+$/, '')}-${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(blob); });
async function put(path, blob, tick = () => {}) {
  if (blob.size > MAX_UPLOAD) throw new Error(path.startsWith('assets/video') ? 'This video is larger than 25 MB. Put it on YouTube and paste the link instead.' : 'This file is larger than 25 MB.');
  if (!blob.size) throw new Error('This file is empty.');
  const size = 3_000_000, pieces = []; S.uploading = (S.uploading || 0) + 1;
  try {
    for (let i = 0; i < blob.size; i += size) { pieces.push((await api('piece', { data: await b64(blob.slice(i, i + size)) })).sha); tick(Math.min(1, (i + size) / blob.size)); }
    const { sha } = await api('join', { path, pieces });
    S.assets[path] = { sha, url: URL.createObjectURL(blob) }; store();
    return path;
  } finally { S.uploading--; }
}
async function readImage(file) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`“${file.name}” could not be opened. Please use a JPG or PNG photo.`); } }
function drawTo(bmp, w, ht, box = [0, 0, bmp.width, bmp.height], type = 'image/jpeg') {
  const c = h('canvas', { width: Math.round(w), height: Math.round(ht) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(bmp, ...box, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The photo is too large for this device.'))), type, .85));
}
async function putPhoto(file, tick) {
  const bmp = await readImage(file), name = unique(file.name), w = Math.min(1600, bmp.width), ht = Math.round(bmp.height * w / bmp.width);
  await put(`assets/img/photos/${name}-1600.jpg`, await drawTo(bmp, w, ht)); tick?.(.6);
  const sw = Math.min(800, w); await put(`assets/img/photos/${name}-800.jpg`, await drawTo(bmp, sw, ht * sw / w)); tick?.(1);
  return { id: name, entry: { file: name, caption: '', alt: '', pos: '50% 50%', w, h: ht, small: true }, small: w < 1000 };
}
const putPortrait = async (file, box) => { const bmp = await readImage(file), s = Math.min(bmp.width, bmp.height); return put(`assets/img/team/${unique(file.name)}.jpg`, await drawTo(bmp, 600, 600, box || [(bmp.width - s) / 2, 0, s, s])); };
const putLogo = async (file) => { const bmp = await readImage(file), k = Math.min(1, 600 / bmp.width); return put(`assets/img/partners/${unique(file.name)}.png`, await drawTo(bmp, bmp.width * k, bmp.height * k, undefined, 'image/png')); };
const putFile = (file, dir, tick) => put(`assets/${dir}/${unique(file.name)}.${file.name.split('.').pop().toLowerCase()}`, file, tick);
async function working(title, job) {
  const bar = h('progress', { max: 1 }), d = sheet(title, bar, h('p.muted', {}, 'Keep this page open.')); d.addEventListener('cancel', (e) => e.preventDefault()); d.querySelector('header button').hidden = true;
  try { return await job((v) => { bar.value = v; }); } catch (e) { toast(e.message, true); return null; } finally { d.close(); if (document.querySelector('.toast.bad')) document.body.append(document.querySelector('.toast')); }
}
/** Ask for a photo, upload it and its caption, add it to the library. Returns the photo id. */
async function newPhoto(file) {
  file ||= (await choose(ACCEPT.photo))[0]; if (!file) return null;
  const p = await working('Uploading the photo…', (t) => putPhoto(file, t)); if (!p) return null;
  return new Promise((ok) => {
    let done = null;
    const cap = h('input', { maxLength: 200 }), alt = h('textarea', { rows: 2, maxLength: 300 });
    const d = sheet('About this photo', h('img', { src: assetUrl(`assets/img/photos/${p.entry.file}-800.jpg`), alt: '', style: 'width:100%;border-radius:12px' }), p.small && h('p.warn', {}, 'This photo is small and may look blurry in large banners. Use the original from the camera if you have it.'),
      h('form', { onsubmit: (e) => { e.preventDefault(); if (!tidy(cap.value)) { cap.focus(); return toast('Please write a caption.', true); } const next = clone(S.content); next.photos.photos[p.id] = { ...p.entry, caption: tidy(cap.value), alt: tidy(alt.value) || tidy(cap.value) }; const errs = validate(next).filter((x) => x.includes(p.id)); if (errs.length) return toast(errs[0], true); setContent(next); done = p.id; d.close(); } },
        h('label.field', {}, h('span', {}, 'Caption'), cap, h('small', {}, 'What is happening, where and when')), h('label.field', {}, h('span', {}, 'Description for blind visitors (optional)'), alt), h('button.btn.main.wide', {}, 'Use this photo')));
    d.addEventListener('close', () => ok(done)); cap.focus();
  });
}
async function newFile(kind) {
  const file = (await choose(ACCEPT[kind]))[0]; if (!file) return null;
  if (kind === 'portrait') { const box = await cropper(file); return box && working('Uploading the photo…', () => putPortrait(file, box)); }
  if (kind === 'logo') return working('Uploading the logo…', () => putLogo(file));
  return working(kind === 'video' ? 'Uploading the video…' : 'Uploading the document…', (t) => putFile(file, kind === 'video' ? 'video' : 'docs', t));
}
async function cropper(file) {
  let bmp; try { bmp = await readImage(file); } catch (e) { toast(e.message, true); return null; }
  return new Promise((ok) => {
    const base = Math.min(bmp.width, bmp.height); let s = base, x = (bmp.width - s) / 2, y = 0, out = null, from = null;
    const c = h('canvas.crop', { width: 600, height: 600 }), g = c.getContext('2d');
    const draw = () => { x = Math.max(0, Math.min(bmp.width - s, x)); y = Math.max(0, Math.min(bmp.height - s, y)); g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 600); g.drawImage(bmp, x, y, s, s, 0, 0, 600, 600); };
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY, x, y]; });
    c.addEventListener('pointermove', (e) => { if (!from) return; const k = s / c.clientWidth; x = from[2] - (e.clientX - from[0]) * k; y = from[3] - (e.clientY - from[1]) * k; draw(); });
    c.addEventListener('pointerup', () => { from = null; });
    const zoom = h('input', { type: 'range', min: 1, max: 4, step: .02, value: 1, oninput: () => { const n = base / zoom.value; x += (s - n) / 2; y += (s - n) / 3; s = n; draw(); } });
    const d = sheet('Fit the face in the circle', c, h('p.muted', {}, 'Drag the photo to move it.'), h('label.field', {}, h('span', {}, 'Closer'), zoom), h('button.btn.main.wide', { type: 'button', onclick: () => { out = [x, y, s, s]; d.close(); } }, 'Use this photo'));
    d.addEventListener('close', () => ok(out)); draw();
  });
}
function library(use) {
  const d = sheet('Photo library', h('button.btn.wide', { type: 'button', onclick: async () => { const n = await newPhoto(); if (n) use(n, d); } }, ico('plus'), 'Upload a new photo'), h('div.lib', {}, Object.entries(S.content.photos.photos).map(([id, p]) => h('button', { type: 'button', onclick: () => use(id, d) }, h('img', { src: photoUrl(id), alt: '', loading: 'lazy' }), h('span', {}, p.caption)))));
}

/* ---------- Edit forms ---------- */
let typing = null;
function typed(at, value) {
  if (typing !== at) { S.undo.push(clone(S.content)); typing = at; }
  const t = locate(S.content, at); t.holder[t.key] = value; normalise(S.content); changed(true); drawPreview(700);
}
const hiddenDef = (d) => d.type === 'locked' || d.type === 'slug';
function drawEdit() {
  typing = null; if (!el.edit) return;
  const keep = el.edit.querySelector('.scroll')?.scrollTop || 0, sameAt = el.edit.dataset.at === S.at;
  const t = S.at && locate(S.content, S.at);
  if (S.at && !t) { S.at = S.at.split('/').slice(0, -1).join('/'); return drawEdit(); }
  const go = (at) => { S.at = at; drawEdit(); const p = locate(S.content, at.split('/')[0])?.def.page; if (at && p && !at.includes('/') && p !== S.page) openPage(p); };
  const up = () => { let k = S.at.split('/').slice(0, -1); while (k.length > 1 && !['list', 'map'].includes(locate(S.content, k.join('/')).def.type) && !parentItem(k.join('/'))) k = k.slice(0, -1); go(k.length === 1 && locate(S.content, k[0]).def.type !== 'list' ? k[0] : k.join('/')); };
  const body = h('div.scroll');
  if (!t) body.append(h('p.muted', { style: 'margin-bottom:14px' }, 'Choose what to change. You can also tap text and photos in the preview.'), h('ul.list', {}, FILES.filter((f) => f !== 'text' || S.content.text.items.length).map((f) => h('li.item', {}, h('button.go', { type: 'button', onclick: () => go(f) }, h('div', {}, h('strong', {}, SCHEMA[f].label)), h('span', { style: 'margin-left:auto' }, ico('next')))))));
  else body.append(form(t.def, S.at, go, true));
  el.edit.dataset.at = S.at;
  el.edit.replaceChildren(...(t ? [h('div.crumb', {}, iconBtn('back', 'Back', up), h('h2', {}, itemTitle(t.value, S.content) && typeof t.value === 'object' && !Array.isArray(t.value) && S.at.includes('/') ? itemTitle(t.value, S.content) : t.value?.caption || t.def.label))] : []), body);
  if (sameAt) body.scrollTop = keep;
}
function form(def, at, go, top) {
  const v = locate(S.content, at).value;
  if (def.type === 'object') {
    const f = Object.entries(def.fields).filter(([, d]) => !hiddenDef(d));
    const parts = f.map(([k, d]) => { if (v[k] === undefined) v[k] = blank(d); return form(d, `${at}/${k}`, go); });
    if (top) { const p = locate(S.content, at); if (Array.isArray(p.holder)) parts.push(h('button.btn.danger.wide', { type: 'button', onclick: () => remove(at) }, ico('bin'), 'Delete this entry')); if (at.startsWith('photos/photos/')) parts.push(photoTools(at)); return h('div', {}, parts); }
    return h('fieldset.group', {}, h('legend.field', {}, h('span', {}, def.label)), parts);
  }
  if (def.type === 'map') return h('div', {}, h('button.btn.main.wide', { type: 'button', style: 'margin-bottom:14px', onclick: () => newPhoto() }, ico('plus'), 'Upload a photo'), h('ul.list', {}, Object.entries(v).map(([k, p]) => row(photoUrl(k), p.caption || 'No caption yet', '', () => go(`${at}/${k}`)))));
  if (def.type === 'list') {
    const inner = def.of.type, add = async () => {
      if (inner === 'photo') return library((id, d) => { if (S.content.gallery.items.includes(id)) return toast('This photo is already in the Gallery.', true); d.close(); setContent(edited((c) => locate(c, at).value.unshift(id))); });
      const start = /^(stories|events\/recent|videos)/.test(at);
      setContent(edited((c) => locate(c, at).value[start ? 'unshift' : 'push'](blank(def.of))));
      if (inner === 'object') go(`${at}/${start ? 0 : S.content && locate(S.content, at).value.length - 1}`);
    };
    const tools = (i) => [i > 0 && iconBtn('up', 'Move up', () => move(at, i, i - 1)), i < v.length - 1 && iconBtn('down', 'Move down', () => move(at, i, i + 1))];
    const rows = inner === 'text'
      ? v.map((x, i) => h('div.line', {}, h('textarea', { rows: def.of.long ? 5 : 2, value: x, 'aria-label': `${def.of.label} ${i + 1}`, oninput: (e) => typed(`${at}/${i}`, e.target.value) }), h('div', {}, tools(i), iconBtn('bin', 'Delete', () => remove(`${at}/${i}`)))))
      : h('ul.list', {}, v.map((x, i) => { const li = inner === 'photo' ? row(photoUrl(x), itemTitle(x, S.content), '', () => go(`photos/photos/${x}`)) : row(x.photo ? (x.photo.startsWith('assets/') ? assetUrl(x.photo) : photoUrl(x.photo)) : x.logo ? assetUrl(x.logo) : '', itemTitle(x) || 'New entry', x.role || x.category || x.type || x.date || x.page || '', () => go(`${at}/${i}`)); li.append(...tools(i).filter(Boolean)); if (inner === 'photo') li.append(iconBtn('bin', 'Take out of the Gallery', () => remove(`${at}/${i}`))); return li; }));
    return h('fieldset', {}, h('legend.field', {}, h('span', {}, def.label)), rows, at !== 'text/items' && h('button.btn', { type: 'button', onclick: add }, ico('plus'), `Add ${inner === 'photo' ? 'a photo' : (def.of.label || 'entry').toLowerCase()}`));
  }
  const small = def.hint && h('small', {}, def.hint), name = `${def.label}${def.optional || def.required ? '' : ' (optional)'}`;
  if (def.type === 'photo') return h('div.field', {}, h('span', {}, name), h('div.media', {}, v && h('img', { src: photoUrl(v), alt: '' }), h('button.btn', { type: 'button', onclick: () => library((id, d) => { d.close(); run([{ do: 'set', at, to: id }]); }) }, v ? 'Change photo' : 'Choose a photo'), v && def.optional && h('button.btn.quiet.danger', { type: 'button', onclick: () => run([{ do: 'set', at, to: '' }]) }, 'Remove')));
  if (['image', 'doc', 'video'].includes(def.type)) return h('div.field', {}, h('span', {}, name), h('div.media', {}, v && (def.type === 'image' ? h('img', { src: assetUrl(v), alt: '' }) : h('code', {}, v.split('/').pop())), h('button.btn', { type: 'button', onclick: () => changeImage(at) }, v ? 'Replace' : 'Upload'), v && h('button.btn.quiet.danger', { type: 'button', onclick: () => setContent(edited((c) => { const t = locate(c, at); t.holder[t.key] = ''; })) }, 'Remove')), small);
  if (def.type === 'select') return h('label.field', {}, h('span', {}, def.label), h('select', { onchange: (e) => typed(at, e.target.value) }, def.options.map(([o, l]) => h('option', { value: o, selected: o === v }, l))));
  const input = def.long ? h('textarea', { rows: Math.min(10, 3 + Math.floor((v || '').length / 60)), value: v }) : h('input', { type: def.type === 'date' ? 'date' : def.type === 'url' ? 'url' : 'text', value: v });
  input.addEventListener('input', () => typed(at, input.value));
  return h('label.field', {}, h('span', {}, name), input, small);
}
const row = (src, title, sub, onclick) => h('li.item', {}, h('button.go', { type: 'button', onclick }, src && h('img', { src, alt: '', loading: 'lazy' }), h('div', {}, h('strong', {}, title), sub && h('small', {}, sub))));
const edited = (fn) => { const c = clone(S.content); fn(c); return c; };
const move = (at, i, j) => setContent(edited((c) => { const l = locate(c, at).value; l.splice(j, 0, l.splice(i, 1)[0]); }));
function remove(at) { const t = locate(S.content, at), list = locate(S.content, at.split('/').slice(0, -1).join('/')); if (t.holder.length <= (list.def.min || 0)) return toast(`At least ${list.def.min} is needed here.`, true); if (S.at === at) S.at = at.split('/').slice(0, -1).join('/'); setContent(edited((c) => { const x = locate(c, at); x.holder.splice(x.key, 1); })); toast('Deleted from your draft. Use Undo to bring it back.'); }
function photoTools(at) {
  const id = at.split('/')[2], uses = photoUses(S.content, id), shown = S.content.gallery.items.includes(id);
  return h('div', {}, h('img', { src: photoUrl(id), alt: '', style: 'width:100%;border-radius:12px;margin-bottom:12px' }), h('p.muted', { style: 'margin-bottom:12px' }, uses.length ? `Used in: ${uses.join('; ')}` : 'Not used in any story, event or gallery.'),
    h('div.row', {}, h('button.btn', { type: 'button', onclick: async () => { const n = await newPhoto(); if (n) run([{ do: 'replacePhoto', at: id, to: n }]); } }, 'Replace everywhere'), !shown && h('button.btn', { type: 'button', onclick: () => run([{ do: 'add', at: 'gallery/items', to: id, position: 'start' }]) && toast('Added to the Gallery') }, 'Show in the Gallery')));
}

/* ---------- Chat ---------- */
const IDEAS = ['Change our WhatsApp number', 'Add a new staff member with a photo', 'Write a news story about our last meeting', 'Upload a report to the Resources page'];
function composer() {
  const box = h('textarea', { rows: 1, placeholder: 'What would you like to change?', 'aria-label': 'Message', maxLength: 6000, oninput: () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; }, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover: hover)').matches) { e.preventDefault(); send(); } } });
  el.box = box; el.chips = h('div.chips', { hidden: true });
  el.send = h('button.btn.main.icon', { type: 'button', 'aria-label': 'Send', onclick: () => send() }, ico('send'));
  return h('div.composer', {}, el.chips, h('div.row', {}, iconBtn('clip', 'Add photos, documents or videos', async () => { for (const f of await choose('image/*,video/mp4,video/webm,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx', true)) if (S.pending.length < 8) S.pending.push(f); else toast('At most 8 files at a time.', true); drawChips(); }), box, el.send));
}
function drawChips() { el.chips.hidden = !S.pending.length; el.chips.replaceChildren(...S.pending.map((f, i) => h('div.chip', {}, f.type.startsWith('image/') ? h('img', { src: URL.createObjectURL(f), alt: '' }) : ico('file'), h('span', {}, f.name), h('button', { type: 'button', 'aria-label': `Take out ${f.name}`, onclick: () => { S.pending.splice(i, 1); drawChips(); } }, ico('x'))))); }
function changeList(list) { return h('ul', {}, list.slice(0, 40).map((c) => h('li', {}, h('b', {}, c.label), c.kind === 'added' ? h('ins', {}, `Added: ${c.after}`) : c.kind === 'removed' ? h('del', {}, `Removed: ${c.before}`) : [h('del', {}, c.before), h('ins', {}, c.after)])), list.length > 40 && h('li', {}, `and ${list.length - 40} more`)); }
function bubble(m) {
  if (m.role === 'user') return h('div.msg.me', {}, m.content, m.names?.length ? h('div', { style: 'opacity:.8;font-size:.86rem;margin-top:4px' }, m.names.join(', ')) : null);
  const b = h(`div.msg.ai${m.fail ? '.fail' : ''}`, {}, m.content);
  if (m.changes?.length) { m.undoBtn = h('button.btn', { type: 'button', onclick: () => { if (S.content === m.result) undo(); } }, ico('undo'), 'Undo'); b.append(h('div.changes', {}, changeList(m.changes), h('div.row', {}, h('button.btn.main', { type: 'button', onclick: () => { if (m.page && m.page !== S.page) openPage(m.page); showPreview(); } }, ico('eye'), 'See it'), m.undoBtn))); }
  if (m.problems?.length) b.append(h('div.warn', { style: 'margin-top:10px' }, 'Not done:', h('ul', {}, m.problems.map((p) => h('li', {}, p)))));
  return b;
}
function markUndo() { for (const m of S.msgs) if (m.undoBtn) m.undoBtn.disabled = S.content !== m.result; }
function drawChat() {
  el.log.replaceChildren(h('div.msg.ai', {}, S.ai ? 'Hello! Tell me what to change on the website, in your own words. You can attach photos, documents and videos. Nothing goes public until you press Publish.' : 'The AI is not set up yet. You can still use Edit, and tap text or photos in the preview.'),
    ...(S.msgs.length || !S.ai ? [] : [h('div.ideas', {}, IDEAS.map((t) => h('button', { type: 'button', onclick: () => { el.box.value = t; el.box.focus(); } }, t)))]), ...S.msgs.map(bubble), ...(S.busy ? [h('div.think', { role: 'status' }, h('i'), el.think = h('span', {}, S.busy))] : []));
  el.send.disabled = Boolean(S.busy); markUndo(); el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
}
const say = (t) => { S.busy = t; if (el.think?.isConnected) el.think.textContent = t; };
async function send() {
  const text = el.box.value.trim(), files = S.pending; if (S.busy || (!text && !files.length)) return;
  if (!text) return toast('Say what to do with the files.', true);
  S.msgs.push({ role: 'user', content: text, names: files.map((f) => f.name) }); S.pending = []; el.box.value = ''; el.box.style.height = ''; S.busy = 'Thinking…'; drawChips(); drawChat();
  let timers = [];
  try {
    for (const f of files) {
      say(`Uploading ${f.name}…`);
      const got = { name: f.name }, ext = f.name.split('.').pop().toLowerCase(), tick = (v) => say(`Uploading ${f.name}… ${Math.round(v * 100)}%`);
      if (f.type.startsWith('image/')) { const p = await putPhoto(f, tick); got.photo = p.id; got.entry = p.entry; got.portrait = await putPortrait(f); if (/logo|partner|sponsor/i.test(text)) got.logo = await putLogo(f); }
      else if (['mp4', 'webm'].includes(ext)) got.video = await putFile(f, 'video', tick);
      else got.doc = await putFile(f, 'docs', tick);
      S.files.push(got);
    }
    say('Thinking…'); timers = [[6000, 'Reading the website content…'], [14000, 'Preparing the changes…'], [28000, 'Still working, thank you for waiting…']].map(([t, m]) => setTimeout(() => say(m), t));
    // Attached photos join the library only if they end up being used
    const before = S.content, draft = clone(before);
    for (const f of S.files) if (f.photo && !draft.photos.photos[f.photo]) draft.photos.photos[f.photo] = f.entry;
    const r = await api('chat', { content: draft, page: S.page, files: S.files.map(({ entry, ...f }) => f), messages: S.msgs.filter((m) => !m.fail).map((m) => ({ role: m.role, content: m.content + (m.names?.length ? `\n(Attached: ${m.names.join(', ')})` : '') + (m.changes?.length ? `\n(Draft changed: ${m.changes.slice(0, 8).map((c) => c.label).join('; ')})` : '') })) });
    const msg = { role: 'assistant', content: r.reply, problems: r.problems };
    if (r.content) {
      const next = r.content;
      for (const f of S.files) if (f.photo && !before.photos.photos[f.photo] && next.photos.photos[f.photo] && !photoUses(next, f.photo).length && !next.photos.photos[f.photo].caption) delete next.photos.photos[f.photo];
      // The person may have typed in a form meanwhile: do not overwrite that
      if (S.content !== before || typing) { const moved = FILES.filter((k) => !same(S.content[k], before[k])); if (moved.length) for (const k of moved) if (same(next[k], before[k])) next[k] = S.content[k]; }
      msg.changes = diff(S.content, next);
      if (msg.changes.length) { setContent(next); msg.result = S.content; const f = FILES.find((k) => k !== 'photos' && k !== 'text' && !same(next[k], before[k])); msg.page = f ? SCHEMA[f].page : S.page; if (f === 'site' && msg.changes.some((c) => /Donations ›/.test(c.label))) msg.page = 'donate.html'; if (msg.page !== S.page) openPage(msg.page); }
    }
    S.msgs.push(msg);
  } catch (e) { S.msgs.push({ role: 'assistant', content: e.message, fail: true }); if (!el.box.value) el.box.value = text; } finally { timers.forEach(clearTimeout); S.busy = false; if (app.classList.contains('app')) drawChat(); }
}

/* ---------- Publish ---------- */
function review() {
  const list = changes(), errs = validate(S.content);
  const name = h('input', { value: localStorage.getItem('rrf-editor-name') || '', maxLength: 40, autocomplete: 'name' });
  const go = h('button.btn.gold.wide', { type: 'button', disabled: errs.length > 0, onclick: () => publish(d, go, name.value) }, 'Publish to the live website');
  const d = sheet(`${list.length || 1} change${list.length === 1 ? '' : 's'} to publish`, errs.length ? h('div.warn', {}, 'Please fix this first:', h('ul', {}, errs.slice(0, 8).map((e) => h('li', {}, e)))) : null, h('div.changes', {}, changeList(list)),
    h('label.field', {}, h('span', {}, 'Your name (optional)'), name, h('small', {}, 'Shown in the History')), go, h('button.btn.quiet.danger.wide', { type: 'button', onclick: () => { if (confirm('Throw away all changes that are not published?')) { d.close(); setContent(clone(S.live)); toast('Your draft now matches the live website. Undo brings it back.'); } } }, 'Throw away these changes'));
}
async function publish(d, go, by) {
  go.disabled = true; go.textContent = 'Publishing…';
  try { localStorage.setItem('rrf-editor-name', by); } catch {}
  try {
    const r = await api('publish', { content: S.content, changed: FILES.filter((f) => !same(S.content[f], S.live[f])), shas: S.shas, by, assets: Object.entries(S.assets).map(([path, a]) => ({ path, sha: a.sha })) });
    if (r.errors) throw new Error(r.errors[0]);
    if (r.content) { S.live = r.content; S.content = clone(r.content); S.shas = r.shas; }
    S.undo = []; changed(); d.close(); waitLive(r.commit);
  } catch (e) {
    go.disabled = false; go.textContent = 'Publish to the live website'; toast(e.message, true);
    if (e.status === 409 && /someone else/i.test(e.message)) go.replaceWith(h('button.btn.main.wide', { type: 'button', onclick: () => { if (confirm('This throws away your draft and opens the newest version. Continue?')) { localStorage.removeItem(KEY); location.reload(); } } }, 'Open the newest version'));
  }
}
async function waitLive(commit) {
  const line = h('p', { role: 'status' }, 'Saved. The website is being rebuilt, which usually takes one to two minutes.'), bar = h('progress'), d = sheet('Publishing', line, bar, h('p.muted', {}, 'You can close this and keep working.'));
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const b = await fetch(`/assets/data/build.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
    if (b?.commit === commit) { bar.remove(); line.textContent = 'Your changes are live.'; d.querySelector('h2').textContent = 'Published'; d.querySelector('.muted').replaceWith(h('a.btn.main.wide', { href: `/${S.page}`, target: '_blank', rel: 'noopener' }, 'Open the website')); if (!d.isConnected) toast('Your changes are live.'); return; }
  }
  bar.remove(); line.textContent = 'Your changes are saved, but the website is not showing them yet. If they do not appear soon, look at Deployments in Vercel.';
}

/* ---------- History ---------- */
async function drawHistory() {
  const body = h('div.scroll', {}, h('div.think', {}, h('i'), 'Loading…')); el.history.replaceChildren(body);
  try {
    const { versions } = await api('history');
    body.replaceChildren(h('p.muted', { style: 'margin-bottom:14px' }, 'Earlier versions of the website content. Bringing one back puts it in your draft, so you can check it before publishing.'),
      h('ul.list', {}, versions.map((v, i) => h('li.item', {}, h('div', { style: 'flex:1;min-width:0;padding:12px' }, h('strong', { style: 'color:var(--ink);overflow-wrap:anywhere' }, v.title), h('br'), h('small.muted', {}, [new Date(v.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), v.by].filter(Boolean).join(' · '))),
        i === 0 ? h('span.muted', { style: 'padding:12px' }, 'Live') : h('button.btn', { type: 'button', style: 'margin:8px', onclick: async (e) => { e.target.disabled = true; try { const r = await api('version', { sha: v.sha }); setContent(r.content); toast('This version is now in your draft. Check it, then publish.'); showPreview(); } catch (x) { toast(x.message, true); } e.target.disabled = false; } }, 'Bring back')))));
  } catch (e) { body.replaceChildren(h('p.err', {}, e.message)); }
}

start();
