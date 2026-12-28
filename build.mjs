// Static site build: node build.mjs  → dist/
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setAssetRoot } from './src/components.mjs';
import { renderSite } from './src/render.mjs';
import { buildAssistant } from './src/assistant.mjs';

const read = (f) => JSON.parse(readFileSync(join('content', f), 'utf8'));
const FILES = ['site', 'programmes', 'impact', 'stories', 'partners', 'team', 'events', 'resources', 'faq', 'gallery', 'photos', 'videos', 'privacy', 'text'];
setAssetRoot('.');
const { ctx, pages } = renderSite(Object.fromEntries(FILES.map((f) => [f, read(`${f}.json`)])));

const OUT = 'dist';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync('assets', join(OUT, 'assets'), { recursive: true });
cpSync('admin', join(OUT, 'admin'), { recursive: true });

for (const p of pages) {
  const file = join(OUT, p.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, p.html);
}

mkdirSync(join(OUT, 'assets/data'), { recursive: true });
writeFileSync(join(OUT, 'assets/data/assistant.json'), JSON.stringify(buildAssistant(ctx)));

const plain = (h) => h.replace(/<nav class="crumbs"[\s\S]*?<\/nav>/g, ' ').replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&[a-z#0-9]+;/g, ' ')
  .replace(/\s+/g, ' ').trim();
const searchIndex = pages.filter((p) => p.path !== '404.html').map((p) => ({
  t: p.title.replace(/\s*[|–-]\s*Rights & Rice Foundation$/, ''),
  u: p.path,
  d: p.description || '',
  x: plain(p.html.slice(p.html.indexOf('<main'), p.html.indexOf('</main>'))).slice(0, 6000),
}));
writeFileSync(join(OUT, 'assets/data/search.json'), JSON.stringify(searchIndex));

// Lets the editor see when a published change is live
writeFileSync(join(OUT, 'assets/data/build.json'), JSON.stringify({ commit: process.env.VERCEL_GIT_COMMIT_SHA || '' }));

const urls = pages.filter((p) => p.path !== '404.html' && !p.noindex).map((p) => `  <url><loc>${ctx.site.url}/${p.path === 'index.html' ? '' : p.path}</loc></url>`);
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nSitemap: ${ctx.site.url}/sitemap.xml\n`);
writeFileSync(join(OUT, '.htaccess'), 'ErrorDocument 404 /404.html\nOptions -Indexes\n');
if (existsSync('CNAME')) cpSync('CNAME', join(OUT, 'CNAME'));
console.log(`Built ${pages.length} pages → ${OUT}/`);
