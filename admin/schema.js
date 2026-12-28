// What can be edited, and the rules each field must follow.
// Shared by the editor page (browser) and api/admin.js (server), so both apply the same rules.

export const FILES = ['site', 'programmes', 'impact', 'stories', 'partners', 'team', 'events', 'resources', 'faq', 'gallery', 'photos', 'videos', 'privacy', 'text'];

const text = (label, o = {}) => ({ type: 'text', label, max: 200, ...o });
const long = (label, o = {}) => ({ type: 'text', label, max: 3000, long: true, ...o });
const list = (label, of, o = {}) => ({ type: 'list', label, of, max: 200, ...o });
const obj = (label, fields, o = {}) => ({ type: 'object', label, fields, ...o });
const select = (label, options, o = {}) => ({ type: 'select', label, options, ...o });
const locked = (label = '') => ({ type: 'locked', label });
const req = { required: true };

const person = (label) => obj(label, {
  name: text('Name', req), role: text('Job title or role', req),
  bio: long('Short bio (optional)', { optional: true, max: 800 }),
  photo: { type: 'image', kind: 'portrait', label: 'Photo', optional: true },
});
const ICONS = ['land', 'tree', 'rice', 'women', 'scale', 'people', 'fist', 'hands', 'megaphone', 'briefcase', 'handshake', 'building', 'book', 'globe', 'shield'];

export const SCHEMA = {
  team: obj('Team & Board', {
    leadership: list('Leadership', person('Leader'), { min: 1 }),
    staff: list('Staff', person('Staff member')),
    board: list('Board of Directors', person('Board member')),
  }, { page: 'team.html' }),
  stories: list('News & stories', obj('Story', {
    title: text('Title', req), category: text('Category', { ...req, hint: 'For example: Land governance, Policy' }),
    date: { type: 'date', label: 'Date', optional: true }, excerpt: long('Short summary', { ...req, max: 400 }),
    body: list('Paragraphs', long('Paragraph', req), { min: 1 }), photo: { type: 'photo', label: 'Photo', optional: true }, slug: { type: 'slug', from: 'title' },
  }), { page: 'news.html', min: 1 }),
  events: obj('Events', {
    items: list('Upcoming events and regular forums', obj('Event', {
      title: text('Title', req), date: { type: 'date', label: 'Date', optional: true, hint: 'Leave empty for a regular forum. Past dates are hidden.' },
      place: text('Place'), text: long('Description', { ...req, max: 600 }),
    })),
    recent: list('Recent events', obj('Recent event', {
      title: text('Title', req), date: { type: 'month', label: 'When', hint: 'A year (2026) or year and month (2026-02)', optional: true },
      place: text('Place'), photo: { type: 'photo', label: 'Photo', required: true }, text: long('Description', { ...req, max: 600 }),
    })),
  }, { page: 'events.html' }),
  gallery: obj('Gallery photos', { items: list('Photos shown in the Gallery', { type: 'photo', label: 'Photo', required: true }) }, { page: 'gallery.html' }),
  videos: obj('Videos', {
    items: list('Videos', obj('Video', {
      title: text('Title', req), text: long('Description', { max: 400, optional: true }),
      url: { type: 'url', label: 'YouTube or Facebook link', optional: true, hint: 'Best for long videos' },
      file: { type: 'video', label: 'Or an uploaded video file', optional: true },
    }, { oneOf: ['url', 'file'] })),
  }, { page: 'gallery.html' }),
  resources: obj('Reports & documents', {
    items: list('Documents', obj('Document', {
      title: text('Title', req), type: text('Type', { ...req, hint: 'For example: Annual report, Policy brief' }), year: text('Year', { max: 9 }),
      text: long('Description', { ...req, max: 400 }), file: { type: 'doc', label: 'File', optional: true, hint: 'Without a file, visitors see “Request a copy”.' },
    })),
  }, { page: 'resources.html' }),
  programmes: list('Programmes', obj('Programme', {
    title: text('Title', req), summary: long('Summary', { ...req, max: 400 }), body: long('Full text', req),
    points: list('Key points', text('Point', { ...req, max: 300 })), photo: { type: 'photo', label: 'Photo', optional: true }, menu: text('Short line in the menu', { max: 60 }),
    kind: select('Group', [['programme', 'Programme'], ['cross', 'Cross-cutting']]), icon: select('Icon', ICONS.map((i) => [i, i])), slug: { type: 'slug', from: 'title' },
  }), { page: 'programmes.html', min: 1 }),
  impact: obj('Impact', {
    stats: list('Impact figures', obj('Figure', {
      value: text('Number', { ...req, max: 12, pattern: /^(years|\d[\d,.]*)$/, hint: 'A number. The word “years” counts from 2007 automatically.' }),
      suffix: text('After the number', { max: 4, hint: 'For example + or %' }), label: text('What it counts', req),
    }), { min: 1 }),
    policies: list('Laws and policies', obj('Law or policy', { title: text('Title', req), text: long('Description', { ...req, max: 600 }) })),
    areas: list('Where RRF works', obj('Area', { name: text('Name', req), text: text('What RRF does there', { ...req, max: 300 }) })),
  }, { page: 'impact.html' }),
  partners: list('Sponsors & partners', obj('Organisation', {
    name: text('Full name', req), short: text('Short name', { ...req, max: 40 }), type: select('Group', [['Sponsor', 'Sponsor'], ['Partner', 'Partner (government)']]),
    logo: { type: 'image', kind: 'logo', label: 'Logo', optional: true },
    logoShape: select('Logo shape', [['wide', 'Wide'], ['block', 'Block'], ['square', 'Square'], ['gov', 'Government seal'], ['flag', 'Flag']]),
  }), { page: 'partners.html' }),
  faq: list('Questions & answers', obj('Question', { q: text('Question', req), a: long('Answer', req) }), { page: 'faq.html' }),
  site: obj('Contact, donations & mission', {
    phone: text('Phone', { ...req, max: 30, pattern: /^\+?[\d ()-]+$/ }), whatsapp: text('WhatsApp number', { ...req, max: 15, pattern: /^\d{8,15}$/, hint: 'Digits only, with 231 first' }),
    email: text('Email shown on the site', { ...req, pattern: /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/, hint: 'Form messages keep going to rightsrice@gmail.com' }),
    address: list('Office address', text('Line', req), { min: 1 }), mapQuery: text('Address for the map'),
    facebook: { type: 'url', label: 'Facebook page', optional: true },
    donate: obj('Donations', {
      orange: obj('Orange Money', { number: text('Number', req), name: text('Registered name', req), label: locked() }),
      mtn: obj('MTN Mobile Money', { number: text('Number', req), name: text('Registered name', req), label: locked() }),
      cardLink: { type: 'url', label: 'Card / PayPal payment link', optional: true }, bank: long('Bank details text', { ...req, max: 600 }),
    }),
    tagline: text('Tagline', { max: 300 }), vision: long('Vision', req), mission: long('Mission', req), objective: long('Overall objective', req),
    values: list('Core values', obj('Value', { name: text('Name', req), text: long('Meaning', { ...req, max: 400 }) }), { min: 1 }),
    name: locked(), legalName: locked(), short: locked(), founded: locked(), foundedLabel: locked(), url: locked(), phoneRaw: locked(), formEndpoint: locked(), director: locked(),
  }, { page: 'contact.html' }),
  photos: obj('Photo library', {
    photos: { type: 'map', label: 'Photos', of: obj('Photo', {
      caption: text('Caption', { ...req, hint: 'What is happening, where and when' }), alt: text('Description for blind visitors', { ...req, max: 300 }),
      pos: text('Focus point', { max: 12, pattern: /^\d{1,3}% \d{1,3}%$/, hint: 'Which part stays visible when cropped. 50% 50% is the centre, 50% 20% nearer the top.' }),
      file: locked(), w: locked(), h: locked(), small: locked(),
    }) },
  }, { page: 'gallery.html' }),
  privacy: obj('Privacy notice', {
    status: select('Status', [['draft', 'Draft: waiting for approval'], ['approved', 'Approved by RRF']]),
    updated: { type: 'date', label: 'Last updated', required: true }, intro: long('Introduction', req),
    sections: list('Sections', obj('Section', { title: text('Heading', req), body: list('Paragraphs', long('Paragraph', req), { min: 1 }) }), { min: 1 }),
  }, { page: 'privacy.html' }),
  text: obj('Other page wording', {
    items: list('Changed wording', obj('Wording', { page: text('Page', req), from: long('Original', req), to: long('New wording', req) }), { max: 500 }),
  }),
};

const FILE_RULES = {
  image: /^assets\/img\/(team|partners|photos|uploads)\/[a-z0-9][a-z0-9.-]*\.(jpg|jpeg|png|webp|svg)$/,
  doc: /^assets\/docs\/[a-z0-9][a-z0-9.-]*\.(pdf|docx?|xlsx?|pptx?)$/,
  video: /^assets\/video\/[a-z0-9][a-z0-9.-]*\.(mp4|webm)$/,
};
// Files the editor may add. SVG is left out: it can carry scripts.
export const UPLOAD_PATH = /^assets\/(img\/(team|partners|photos)\/[a-z0-9][a-z0-9-]*\.(jpg|png|webp)|docs\/[a-z0-9][a-z0-9-]*\.(pdf|docx?|xlsx?|pptx?)|video\/[a-z0-9][a-z0-9-]*\.(mp4|webm))$/;
export const MAX_UPLOAD = 25 * 1024 * 1024;

export const slugify = (s) => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'item';
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export const clone = (v) => JSON.parse(JSON.stringify(v));
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Fill in what the editor derives by itself. Changes `content` in place. */
export function normalise(content) {
  const s = content.site;
  s.phoneRaw = '+' + String(s.phone).replace(/\D/g, '');
  const lead = content.team.leadership?.[0];
  if (lead) s.director = { name: lead.name, role: lead.role };
  for (const f of ['stories', 'programmes']) {
    const used = new Set();
    for (const it of content[f]) {
      if (!isObj(it)) continue;
      let slug = it.slug || slugify(it.title), n = 2;
      while (used.has(slug)) slug = `${slugify(it.title)}-${n++}`;
      it.slug = slug; used.add(slug);
    }
  }
  return content;
}

function check(def, v, where, c, errs) {
  const bad = (m) => errs.push(`${where}: ${m}`);
  if (def.type === 'locked') return;
  if (def.type === 'object') {
    if (!isObj(v)) return bad('is not filled in correctly');
    for (const k of Object.keys(v)) if (!has(def.fields, k) && k !== 'note' && k !== 'placeholder' && k !== 'plain') bad(`has an unknown field “${k}”`);
    for (const [k, d] of Object.entries(def.fields)) {
      if (v[k] === undefined && !d.required && !['object', 'list', 'map'].includes(d.type)) continue;
      check(d, v[k], `${where} › ${d.label || k}`, c, errs);
    }
    if (def.oneOf && !def.oneOf.some((k) => v[k])) bad('needs a link or a file');
    return;
  }
  if (def.type === 'list') {
    if (!Array.isArray(v)) return bad('must be a list');
    if (v.length < (def.min || 0)) bad(`needs at least ${def.min}`);
    if (v.length > def.max) bad(`can have at most ${def.max}`);
    v.forEach((x, i) => check(def.of, x, `${where} › ${itemTitle(x, c) || i + 1}`, c, errs));
    return;
  }
  if (def.type === 'map') {
    if (!isObj(v)) return bad('must be a set of photos');
    for (const [k, x] of Object.entries(v)) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(k)) bad('has a wrong photo name');
      check(def.of, x, `${where} › ${k}`, c, errs);
      if (isObj(x) && (!/^[a-z0-9][a-z0-9-]*$/.test(x.file || '') || !(x.w > 0) || !(x.h > 0))) errs.push(`${where} › ${k}: photo file is missing`);
    }
    return;
  }
  if (typeof v !== 'string') return bad(def.required ? 'is empty' : 'must be text');
  if (!v.trim()) { if (def.required) bad('is empty'); return; }
  if (/[<>]/.test(v)) return bad('cannot contain < or >');
  if (def.max && v.length > def.max) bad(`is too long (${v.length} letters, at most ${def.max})`);
  if (def.pattern && !def.pattern.test(v)) bad(`“${v}” is not in the right format${def.hint ? `. ${def.hint}` : ''}`);
  if (def.type === 'select' && !def.options.some(([o]) => o === v)) bad(`“${v}” is not one of the choices`);
  if (def.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v + 'T00:00:00')))) bad('needs a full date like 2026-05-30');
  if (def.type === 'month' && !/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(v)) bad('needs a year (2026) or year and month (2026-02)');
  if (def.type === 'slug' && !/^[a-z0-9-]+$/.test(v)) bad('has a wrong page address');
  if (def.type === 'url') { let ok = false; try { ok = new URL(v).protocol === 'https:' && !/["'\s\\`]/.test(v); } catch {} if (!ok) bad('needs a full link starting with https://'); }
  if (def.type === 'photo' && !(c.photos?.photos && has(c.photos.photos, v))) bad(`the photo “${v}” is not in the photo library`);
  if (FILE_RULES[def.type] && !FILE_RULES[def.type].test(v)) bad('the file is not one the website can use');
}

export function validate(content) {
  const errs = [];
  for (const f of FILES) check(SCHEMA[f], content[f], SCHEMA[f].label, content, errs);
  return errs;
}

export function itemTitle(x, content) {
  if (typeof x === 'string') return content?.photos?.photos?.[x]?.caption || (x.length > 50 ? x.slice(0, 50) + '…' : x);
  return x?.name || x?.title || x?.q || x?.label || x?.to || '';
}

export function blank(def) {
  if (def.type === 'object') return Object.fromEntries(Object.entries(def.fields).filter(([, d]) => d.type !== 'locked' && d.type !== 'slug').map(([k, d]) => [k, blank(d)]));
  if (def.type === 'list') return def.min ? [blank(def.of)] : [];
  if (def.type === 'select') return def.options[0][0];
  return '';
}

/** Walk a path such as "team/staff/0/role". Returns the holder, key, value and field rule. */
export function locate(content, at) {
  const keys = String(at).split('/').filter(Boolean);
  if (!keys.length || !has(SCHEMA, keys[0])) return null;
  let def = SCHEMA[keys[0]], holder = content, key = keys[0], label = [def.label];
  for (const k of keys.slice(1)) {
    holder = holder[key];
    if (Array.isArray(holder)) {
      if (def.type !== 'list' || !/^\d+$/.test(k) || +k >= holder.length) return null;
      key = +k; def = def.of; label.push(itemTitle(holder[key], content) || `${+k + 1}`);
    } else if (isObj(holder) && def.type === 'map' && has(holder, k)) { key = k; def = def.of; label.push(holder[k].caption || k); }
    else if (isObj(holder) && def.type === 'object' && has(def.fields, k)) { key = k; def = def.fields[k]; label.push(def.label || k); }
    else return null;
  }
  return { holder, key, value: holder[key], def, label: label.join(' › ') };
}

const hasLocked = (def) => def.type === 'locked' || def.type === 'slug' || (def.type === 'object' && Object.values(def.fields).some((d) => d.type === 'locked'));

/** Apply the chatbot's changes to a copy of the content. Refused steps are reported, never half-applied. */
export function applyOps(content, ops) {
  const next = clone(content), problems = [];
  let done = 0;
  for (const op of (Array.isArray(ops) ? ops : []).slice(0, 60)) {
    const before = clone(next);
    try {
      const at = String(op?.at || '');
      if (op.do === 'text') {
        const from = String(op.from || '').replace(/\s+/g, ' ').trim(), to = String(op.to || '').trim(), page = String(op.page || '');
        if (!from || !to || !page) throw 'the wording change was incomplete';
        const items = next.text.items, old = items.find((t) => t.page === page && (t.to === from || t.from === from));
        if (old) old.to = to; else items.push({ page, from, to });
      } else if (op.do === 'replacePhoto') {
        const lib = next.photos.photos;
        if (!has(lib, at) || !has(lib, String(op.to))) throw 'that photo was not found';
        const n = lib[op.to];
        lib[at] = { ...lib[at], file: n.file, w: n.w, h: n.h, small: n.small, pos: n.pos, caption: n.caption, alt: n.alt };
      } else {
        const t = locate(next, at);
        if (!t) throw `“${at}” was not found`;
        if (op.do === 'set') {
          if (hasLocked(t.def) || t.def.type === 'map' || !String(at).includes('/')) throw `${t.label} cannot be replaced here`;
          let v = op.to;
          if (typeof v === 'number') v = String(v);
          if (t.def.type === 'object' && isObj(v)) v = { ...t.value, ...v };
          t.holder[t.key] = v;
        } else if (op.do === 'add') {
          if (t.def.type !== 'list') throw `${t.label} is not a list`;
          const v = isObj(op.to) ? { ...blank(t.def.of), ...op.to } : op.to;
          if (isObj(v)) delete v.slug;
          if (op.position === 'start') t.value.unshift(v); else t.value.push(v);
        } else if (op.do === 'remove') {
          if (!Array.isArray(t.holder)) throw `${t.label} cannot be removed`;
          t.holder.splice(t.key, 1);
        } else if (op.do === 'move') {
          const to = Number(op.to);
          if (!Array.isArray(t.holder) || !Number.isInteger(to) || to < 0 || to >= t.holder.length) throw `${t.label} could not be moved`;
          t.holder.splice(to, 0, t.holder.splice(t.key, 1)[0]);
        } else throw 'unknown kind of change';
      }
      normalise(next);
      const errs = validate(next), old = new Set(validate(before));
      const fresh = errs.filter((e) => !old.has(e));
      if (fresh.length) throw fresh[0];
      done++;
    } catch (e) {
      problems.push(typeof e === 'string' ? e : 'one change could not be understood');
      for (const f of FILES) next[f] = before[f];
    }
  }
  return { content: next, done, problems };
}

/** Plain-language list of differences: [{label, kind, before, after}] */
export function diff(a, b) {
  const out = [];
  const show = (v) => (v === undefined || v === '' ? '(empty)' : typeof v === 'string' ? (b.photos.photos[v] || a.photos.photos[v])?.caption || v : itemTitle(v, b) || itemTitle(v, a) || JSON.stringify(v).slice(0, 120));
  const id = (x) => (isObj(x) ? x.slug || x.name || x.title || x.q || (x.from ? `${x.page}|${x.from}` : '') : x);
  const walk = (def, x, y, label) => {
    if (same(x ?? '', y ?? '') || def.type === 'locked' || def.type === 'slug') return;
    if (def.type === 'object' && isObj(x) && isObj(y)) {
      for (const [k, d] of Object.entries(def.fields)) walk(d, x[k], y[k], `${label} › ${d.label || k}`);
      if (def.fields.file?.type === 'locked' && x.file !== y.file) out.push({ kind: 'changed', label: `${label} › Photo`, before: x.caption, after: y.caption });
      return;
    }
    if (def.type === 'map') {
      for (const k of Object.keys(y)) if (!x[k]) out.push({ kind: 'added', label, after: y[k].caption }); else walk(def.of, x[k], y[k], `${label} › ${x[k].caption}`);
      for (const k of Object.keys(x)) if (!y[k]) out.push({ kind: 'removed', label, before: x[k].caption });
      return;
    }
    if (def.type === 'list' && Array.isArray(x) && Array.isArray(y)) {
      const xi = x.map(id), yi = y.map(id);
      const gone = x.filter((_, i) => !yi.includes(xi[i])), fresh = y.filter((_, i) => !xi.includes(yi[i]));
      // The same number of new and missing entries: they were renamed or edited in place
      const alike = (g, f) => !isObj(g) || Object.entries(def.of.fields).some(([k, d]) => !['select', 'locked', 'slug'].includes(d.type) && g[k]?.length && same(g[k], f[k]));
      if (gone.length && x.length === y.length && gone.length === fresh.length && x.every((_, i) => yi.includes(xi[i]) === xi.includes(yi[i])) && gone.every((g, i) => alike(g, fresh[i]))) {
        gone.forEach((g, i) => (isObj(g) ? walk(def.of, g, fresh[i], `${label} › ${show(g)}`) : out.push({ kind: 'changed', label, before: show(g), after: show(fresh[i]) })));
      } else {
        fresh.forEach((v) => out.push({ kind: 'added', label, after: show(v) }));
        gone.forEach((v) => out.push({ kind: 'removed', label, before: show(v) }));
      }
      y.forEach((v, i) => { const j = xi.indexOf(yi[i]); if (j >= 0 && isObj(v)) walk(def.of, x[j], v, `${label} › ${show(v)}`); });
      const common = (l, m) => l.filter((k) => m.includes(k)).join('\u0001');
      if (common(xi, yi) !== common(yi, xi)) out.push({ kind: 'changed', label, before: 'old order', after: 'new order' });
      return;
    }
    out.push({ kind: 'changed', label, before: show(x), after: show(y) });
  };
  for (const f of FILES) if (f !== 'text') walk(SCHEMA[f], a[f], b[f], SCHEMA[f].label);
  const key = (t) => `${t.page}|${t.from}`, old = new Map(a.text.items.map((t) => [key(t), t.to])), now = new Map(b.text.items.map((t) => [key(t), t.to]));
  for (const t of b.text.items) if (old.get(key(t)) !== t.to) out.push({ kind: 'changed', label: `Wording › ${t.page === '*' ? 'every page' : t.page}`, before: old.get(key(t)) ?? t.from, after: t.to });
  for (const t of a.text.items) if (!now.has(key(t))) out.push({ kind: 'changed', label: `Wording › ${t.page === '*' ? 'every page' : t.page}`, before: t.to, after: t.from });
  return out;
}

/** Photo ids used anywhere (Gallery, stories, events, programmes, or inside a page's design). */
export function photoUses(content, id) {
  const uses = [];
  const walk = (def, v, label) => {
    if (def.type === 'photo' && v === id) uses.push(label);
    else if (def.type === 'object' && isObj(v)) for (const [k, d] of Object.entries(def.fields)) walk(d, v[k], label);
    else if (def.type === 'list' && Array.isArray(v)) v.forEach((x) => walk(def.of, x, isObj(x) ? `${label} › ${itemTitle(x, content)}` : label));
  };
  for (const f of FILES) if (f !== 'photos') walk(SCHEMA[f], content[f], SCHEMA[f].label);
  return uses;
}
