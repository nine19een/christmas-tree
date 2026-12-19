#!/usr/bin/env node
// Development server: builds into .dev/ (local-only music included when present, unminified three.js),
// serves it at http://127.0.0.1:5173/ without caching and rebuilds whenever src/, public/ or music-local/ change.
// Reload the page after a rebuild. Developer tools: add ?dev=1 (panel: ` key, gesture diagnostics: D key).
//
//   node scripts/dev.mjs [--port 5173] [--host 127.0.0.1] [--open] [--public]   (--public: same tracks as production)
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { build, ROOT } from './build.mjs';
import { serve, openBrowser } from './serve.mjs';

const a = process.argv.slice(2);
const val = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
const port = +(val('--port') || 5173), host = val('--host') || '127.0.0.1';
const OUT = join(ROOT, '.dev');
const WATCH = ['src', 'public', 'music-local'].map(d => join(ROOT, d));

function stamp() {      // newest mtime under the watched folders (polling: works the same on every OS)
  let t = 0;
  const walk = d => { for (const e of readdirSync(d)) { const p = join(d, e); const s = statSync(p); if (s.isDirectory()) walk(p); else t = Math.max(t, s.mtimeMs); } };
  for (const d of WATCH) if (existsSync(d)) walk(d);
  return t;
}
function rebuild() {
  try { build({ out: OUT, localMusic: !a.includes('--public'), threeFull: true, development: true }); }
  catch (e) { console.error('build failed:', e.message); }
}

rebuild();
let last = stamp();
setInterval(() => { const t = stamp(); if (t !== last) { last = t; rebuild(); } }, 800);
serve({ dir: OUT, port, host, noCache: true, quiet: true }).then(() => {
  const url = `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`;
  console.log(`dev server at ${url}  ·  developer tools: ${url}?dev=1  ·  watching src/, public/, music-local/  (Ctrl+C to stop)`);
  if (a.includes('--open')) openBrowser(url);
});
