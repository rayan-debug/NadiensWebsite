// Writes a static, read-only snapshot of the public site for GitHub Pages.
//
//   npm run export:pages            (builds, starts a temporary server, crawls it)
//
// Or, against a server already running with the same base path:
//   node scripts/export-static.mjs http://localhost:3100 /NadiensWebsite out
//
// The snapshot has no CMS, contact form or analytics — those need the Node server.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [origin = 'http://localhost:3100', base = '/NadiensWebsite', outDir = 'out'] = process.argv.slice(2);
const OUT = path.resolve(outDir);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Plain (non-Next) URLs in the app don't get the base path automatically; add it.
const PREFIX_RE = new RegExp(`(?<!${esc})(["'(\\s=,])/(media|decks|pdfjs|og)(?=[/?])`, 'g');
const fixPrefixes = (s) => s.replace(PREFIX_RE, `$1${base}/$2`);

const seen = new Set();
const queue = [];
const add = (u) => {
  const clean = u.replace(/&amp;/g, '&');
  if (/\/(admin|api)(\/|$|\?)/.test(clean) || clean.includes('/_next/')) return;
  if (!seen.has(clean)) { seen.add(clean); queue.push(clean); }
};

const pages = ['/', '/about', '/lectures', '/articles', '/questions', '/research', '/contact', '/disclaimer', '/privacy', '/sitemap.xml', '/robots.txt', '/icon.svg'];
pages.forEach((p) => add(base + (p === '/' ? '' : p)));

// Every lecture/article/question listed in the sitemap, plus presentation pages.
const sitemap = await (await fetch(origin + base + '/sitemap.xml')).text();
for (const m of sitemap.matchAll(/<loc>[^<]*?(\/(?:lectures|articles|questions)\/[^<]+)<\/loc>/g)) {
  add(base + m[1]);
  const lec = /^\/lectures\/(.+)$/.exec(m[1]);
  if (lec) { add(`${base}/present/${lec[1]}`); add(`${base}/present/${lec[1]}/deck`); }
}

function fileFor(urlPath, contentType, query) {
  let p = decodeURIComponent(urlPath.slice(base.length)) || '/';
  if (p.startsWith('/og')) return `/og/${createHash('sha1').update(query).digest('hex').slice(0, 16)}.png`;
  if (contentType.includes('text/html') && !path.extname(p)) return p === '/' ? '/index.html' : `${p.replace(/\/$/, '')}.html`;
  return p;
}

let count = 0;
const ogMap = new Map();
while (queue.length) {
  const u = queue.shift();
  const url = new URL(u, origin);
  const res = await fetch(url, { redirect: 'manual' });
  if (res.status !== 200) { console.warn(`skip ${res.status} ${u}`); continue; }
  const type = res.headers.get('content-type') || '';
  const target = fileFor(url.pathname, type, url.search);
  if (url.pathname.startsWith(base + '/og')) ogMap.set(u, base + target);
  const file = path.join(OUT, target);
  mkdirSync(path.dirname(file), { recursive: true });

  if (/text\/html|javascript|text\/css|xml|text\/plain/.test(type)) {
    let text = fixPrefixes(await res.text());
    for (const m of text.matchAll(new RegExp(`${esc}/[^"'\\s<>)\\\\,]+`, 'g'))) add(m[0]);
    writeFileSync(file, text);
  } else {
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  count++;
}

// Point Open Graph image URLs at the saved files.
const { readFileSync, readdirSync, statSync } = await import('node:fs');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(OUT).filter((f) => f.endsWith('.html'))) {
  let s = readFileSync(f, 'utf8');
  for (const [from, to] of ogMap) { s = s.split(from).join(to).split(from.replace(/&/g, '&amp;')).join(to); }
  writeFileSync(f, s);
}

// Files in public/ (interactive decks with their CSS/JS, the pdf.js worker), Next's static assets, the 404 page, and the marker that stops Jekyll hiding _next/.
for (const f of readdirSync('public')) cpSync(path.join('public', f), path.join(OUT, f), { recursive: true, force: false, errorOnExist: false });
cpSync('.next/static', path.join(OUT, '_next/static'), { recursive: true });
for (const f of walk(path.join(OUT, '_next/static')).filter((f) => /\.(js|css)$/.test(f))) writeFileSync(f, fixPrefixes(readFileSync(f, 'utf8')));
const nf = await fetch(origin + base + '/this-page-does-not-exist');
writeFileSync(path.join(OUT, '404.html'), fixPrefixes(await nf.text()));
writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`Static snapshot: ${count} files written to ${OUT}`);
