#!/usr/bin/env node
// Repository and build checks (Node.js standard library only).   node scripts/check.mjs
//  1. vendor:   every self-hosted runtime file matches public/vendor/manifest.json (sha256), nothing extra
//  2. music:    public tracks exist; no non-public track can reach public/ or the Git index
//  3. build:    a fresh public build contains only public tracks, references no third-party host, has no
//               leftover Stage file names, and no development controls
//  4. hygiene:  tracked text files contain no credentials or absolute local paths; no tracked file is over 20 MB
import { readFileSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { assemble, build, ROOT } from './build.mjs';

let failed = 0;
const ok = (name, cond, info = '') => { if (!cond) failed++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); };
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const walk = (d, out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };
const rel = p => relative(ROOT, p).split(sep).join('/');

// ---- 1 · vendor ----
const V = join(ROOT, 'public', 'vendor');
const man = JSON.parse(readFileSync(join(V, 'manifest.json'), 'utf8'));
const want = Object.entries(man.files);
const bad = want.filter(([f, m]) => !existsSync(join(V, f)) || sha(join(V, f)) !== m.sha256).map(([f]) => f);
ok('vendor files match manifest.json (sha256)', !bad.length, bad.length ? bad.join(', ') : `${want.length} files`);
const extra = walk(V).map(p => relative(V, p).split(sep).join('/')).filter(f => f !== 'manifest.json' && !(f in man.files));
ok('no unlisted files in public/vendor', !extra.length, extra.join(', '));
ok('hand model is the official float16/1 bundle', man.files[man.model.file]?.sha256 === man.model.sha256, man.model.sha256.slice(0, 16));

// ---- 2 · music ----
const cat = JSON.parse(readFileSync(join(ROOT, 'src', 'audio', 'tracks.json'), 'utf8')).tracks;
const pubFiles = cat.filter(t => t.public).map(t => t.file), privFiles = cat.filter(t => !t.public).map(t => t.file);
ok('public tracks present in public/music', pubFiles.every(f => existsSync(join(ROOT, 'public', 'music', f))), pubFiles.join(', '));
const strayPublic = walk(join(ROOT, 'public')).filter(p => /\.(mp3|ogg|oga|m4a|wav|flac|aac)$/i.test(p) && !pubFiles.includes(p.split(sep).pop()));
ok('no other audio under public/', !strayPublic.length, strayPublic.map(rel).join(', '));
const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const ls = git('ls-files', '-z');
if (ls.status === 0) {
  const tracked = ls.stdout.split('\0').filter(Boolean);
  const audio = tracked.filter(f => /\.(mp3|ogg|oga|m4a|wav|flac|aac)$/i.test(f));
  ok('Git index: only the public tracks are tracked audio', audio.every(f => pubFiles.some(p => f === `public/music/${p}`)), audio.join(', '));
  ok('Git index: nothing under music-local/', !tracked.some(f => f.startsWith('music-local/')));
  const big = tracked.filter(f => existsSync(join(ROOT, f)) && statSync(join(ROOT, f)).size > 20e6);
  ok('Git index: no file over 20 MB', !big.length, big.join(', '));
  // ---- 4 · hygiene (tracked text files) ----
  const textFiles = tracked.filter(f => /\.(js|mjs|cjs|json|md|html|css|py|sh|bat|ps1|txt|yml|yaml|toml)$|^\.git(ignore|attributes)$/.test(f) && !f.startsWith('public/vendor/') && existsSync(join(ROOT, f)));
  const SECRET = /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|xox[abpr]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9]{32,}|AIza[0-9A-Za-z_-]{35})/;
  const LOCALPATH = /([A-Za-z]:\\\\?Users\\\\?[A-Za-z0-9._-]+|\/home\/(?!runner\b)[a-z0-9._-]+\/|\/Users\/[A-Za-z0-9._-]+\/|\/mnt\/user-data|\/sessions\/[a-z0-9-]+)/;
  const hits = [], paths = [];
  for (const f of textFiles) {
    const s = readFileSync(join(ROOT, f), 'utf8');
    if (SECRET.test(s)) hits.push(f);
    if (f !== 'scripts/check.mjs' && LOCALPATH.test(s)) paths.push(`${f}: ${s.match(LOCALPATH)[0]}`);
  }
  ok('no credentials in tracked text files', !hits.length, hits.join(', '));
  ok('no absolute local paths in tracked text files', !paths.length, paths.join('; '));
} else console.log('SKIP Git checks (not a Git checkout)');

// Relative links, image sources and heading links used by the public documentation.
const broken = [];
const galleries = [];
const docs = ['README.md', 'README.zh-CN.md', 'CHANGELOG.md', 'CREDITS.md',
  ...walk(join(ROOT, 'docs')).filter(f => f.endsWith('.md')).map(rel)];
for (const doc of docs) {
  const body = readFileSync(join(ROOT, doc), 'utf8');
  for (const [, link] of body.matchAll(/(?:\]\(|(?:src|href)=")([^")\s]+)/g)) {
    if (/^https?:\/\//.test(link)) continue;
    const [target, anchor] = link.split('#');
    const path = join(ROOT, target ? join(dirname(doc), target) : doc);
    if (!existsSync(path) || (anchor && !readFileSync(path, 'utf8').split('\n').some(line =>
      /^#+ /.test(line) && line.replace(/^#+ /, '').trim().toLowerCase().replace(/\s+/g, '-') === anchor))) {
      broken.push(doc + ' → ' + link);
    }
  }
  if (doc.startsWith('README')) galleries.push([...body.matchAll(/<img src="(docs\/images\/[^"]+)"[^>]+alt="[^"]+"/g)].map(m => m[1]));
}
ok('relative documentation links and images resolve', !broken.length, broken.join(', '));
ok('bilingual galleries contain the same six labelled captures',
  new Set(galleries[0]).size === 6 && JSON.stringify(galleries[0]) === JSON.stringify(galleries[1]));

// ---- 3 · build ----
const out = join(tmpdir(), `xmas-check-${process.pid}`);
const { tracks } = build({ out, quiet: true });
const html = readFileSync(join(out, 'index.html'), 'utf8');
const shipped = walk(out).map(p => relative(out, p).split(sep).join('/'));
ok('public build ships only public tracks', tracks.every(t => t.public) && !shipped.some(f => f.startsWith('music/') && privFiles.includes(f.slice(6))), shipped.filter(f => f.startsWith('music/')).join(', '));
const privTitles = cat.filter(t => !t.public).map(t => t.title);
ok('public build: no credit line for a track it does not ship', privTitles.every(t => !html.includes(`<i>${t}</i>`)), privTitles.join(', ') || 'no local-only tracks');
ok('public build ships every public track', cat.filter(t => t.public).every(t => shipped.includes(`music/${t.file}`)), pubFiles.join(', '));
const hosts = [...new Set([...html.matchAll(/(?:src|href)=["'](https?:)?\/\/([^/"']+)/g)].map(m => m[2]))];
const allowedLinks = ['github.com', 'creativecommons.org'];   // plain links the visitor may click; nothing is loaded from them
ok('page loads nothing from third-party hosts', hosts.every(h => allowedLinks.includes(h)), hosts.join(', '));
ok('no fetch/import of absolute URLs in the page code', !/(?:fetch|import)\(\s*['"`]https?:/.test(html));
ok('runtime paths are relative (deployable under any path)', !/["'(]\/vendor\//.test(html) && /"three":"\.\/vendor\//.test(html));
ok('icons shipped and referenced', ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'].every(f => shipped.includes(`icons/${f}`) && html.includes(`icons/${f}`)));
ok('no Stage file names left in the page', !/christmas-tree-stage|start\.bat|setup\.bat/.test(html));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
const cover = 'share/tree-v2.1.jpg';
const allowed = new Set([
  'index.html', 'gesture-worker.js', cover, 'icons/favicon.svg', 'icons/favicon-32.png', 'icons/apple-touch-icon.png',
  ...want.map(([name]) => 'vendor/' + name).filter(f => !/three\.(module|core)\.js$/.test(f)),
  ...pubFiles.map(p => 'music/' + p),
]);
const diff = [...shipped.filter(f => !allowed.has(f)), ...[...allowed].filter(f => !shipped.includes(f))];
ok('release file inventory matches the public allowlist', !diff.length, diff.join(', '));
ok('package, lockfile, page and share metadata agree',
  [lock.version, lock.packages[''].version].every(v => v === pkg.version)
  && html.includes('name="application-version" content="V' + pkg.version + '"')
  && html.includes('property="og:url" content="' + pkg.homepage + '"')
  && html.split(pkg.homepage + cover).length === 3 && !html.includes('{{version}}'));
ok('public build fixes A+B and has no URL overrides, dev panel, or test hooks',
  html.includes('const finish={value:1};') && html.includes("setPal(Q.get('pal')||'emerald')")
  && !/location\.search|window\.__(cap|dev|xmasGesture|camOv)|mountDiag|synthCam|_dev:|setFinish\(|get\('orn'\)|\.devp|\.gdiag|\/\*@(?:end)?dev\*\//.test(html));
const dev = assemble({ development: true }).html;
ok('diagnostic build retains opt-in controls and both finishes',
  ["get('dev')==='1'", "Q.get('orn')==='a'", 'window.__cap', 'window.__dev', 'mountDiag'].every(s => dev.includes(s)));
const sizes = { page: statSync(join(out, 'index.html')).size, total: shipped.reduce((s, f) => s + statSync(join(out, f)).size, 0) };
ok('build size within budget (page < 1 MB, site < 60 MB)', sizes.page < 1 << 20 && sizes.total < 60e6, `page ${(sizes.page / 1024).toFixed(0)} KB, site ${(sizes.total / 1048576).toFixed(1)} MB, ${shipped.length} files`);
rmSync(out, { recursive: true, force: true });

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exitCode = failed ? 1 : 0;
