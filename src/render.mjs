// Turns the content files into finished pages. Used by build.mjs (the real site) and by
// api/admin.js (the editor's preview), so the preview always matches what gets published.
import { layout, esc } from './layout.mjs';
import { setPhotos } from './components.mjs';
import home from './pages/home.mjs';
import about from './pages/about.mjs';
import work from './pages/work.mjs';
import media from './pages/media.mjs';
import action from './pages/action.mjs';
import legal from './pages/legal.mjs';

const decode = (s) => s.replace(/&(amp|lt|gt|quot|nbsp|#39|rsquo|lsquo|ldquo|rdquo|middot|copy);/g, (_, n) =>
  ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'", rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·', copy: '©' })[n]);
export const cleanText = (s) => decode(String(s)).replace(/\s+/g, ' ').trim();

// Walk the visible text of a page, leaving tags, scripts, styles and icons alone.
function mapText(html, fn) {
  const start = html.indexOf('<body>');
  if (start < 0) return html;
  return html.slice(0, start) + html.slice(start).split(/(<(?:script|style|svg)\b[\s\S]*?<\/(?:script|style|svg)>|<[^>]+>)/)
    .map((part, i) => (i % 2 || !part.trim() ? part : fn(part))).join('');
}

// Wording changed in the editor for text that is part of a page's design (content/text.json).
function applyText(html, path, items) {
  const own = new Map(items.filter((t) => t.page === '*' || t.page === path).map((t) => [cleanText(t.from), t.to]));
  if (!own.size) return html;
  return mapText(html, (raw) => {
    const to = own.get(cleanText(raw));
    return to === undefined ? raw : `${raw.match(/^\s*/)[0]}${esc(to)}${raw.match(/\s*$/)[0]}`;
  });
}

export function pageTexts(html) {
  const out = [];
  mapText(html, (raw) => { const t = cleanText(raw); if (t) out.push(t); return raw; });
  return [...new Set(out)];
}

export function renderSite(content) {
  const { photos, text, ...rest } = content;
  const ctx = { ...rest, photos: photos.photos };
  setPhotos(ctx.photos);
  ctx.impact = { ...ctx.impact, stats: ctx.impact.stats.map((s) => (s.value === 'years' ? { ...s, value: new Date().getFullYear() - ctx.site.founded } : s)) };
  ctx.hasGallery = ctx.gallery.items.some((id) => ctx.photos[id]) || ctx.videos.items.length > 0;
  const stories = new Set(ctx.stories.map((s) => s.slug));
  const pages = [home, about, work, media, action, legal].flatMap((fn) => fn(ctx)).map((p) => {
    let html = layout({ site: ctx.site, hasGallery: ctx.hasGallery, programmes: ctx.programmes, ...p });
    // Links to a story that was deleted go to the news page instead of a missing page
    html = html.replace(/href="((?:\.\.\/)*)news\/([a-z0-9-]+)\.html"/g, (m, up, slug) => (stories.has(slug) ? m : `href="${up}news.html"`));
    return { ...p, html: applyText(html, p.path, text?.items || []) };
  });
  return { ctx, pages };
}
