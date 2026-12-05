#!/usr/bin/env node
// Static file server for local preview (Node.js standard library only).
//
//   node scripts/serve.mjs [dir=dist] [--port 4173] [--host 127.0.0.1] [--open] [--no-cache]
//
// - correct MIME types for module scripts, the module worker and WebAssembly
// - byte ranges (Safari needs them for audio; every browser uses them to loop and seek the music)
// - applies the response headers declared in vercel.json, so a local preview behaves like the deployment
// Camera access needs a secure context: http://localhost / 127.0.0.1 works; another device on the LAN needs HTTPS
// (use a Preview Deployment for real-device tests, see docs/DEVELOPMENT.md).
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm', '.task': 'application/octet-stream',
  '.mp3': 'audio/mpeg', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

/** vercel.json "headers" → [{re, headers}] ("(.*)" groups only, which is all this project uses) */
function deployHeaders() {
  try {
    const v = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
    return (v.headers || []).map(h => ({ re: new RegExp('^' + h.source.split('(.*)').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*)') + '$'), headers: h.headers }));
  } catch { return []; }
}

export function serve({ dir = join(ROOT, 'dist'), port = 4173, host = '127.0.0.1', noCache = false, quiet = false } = {}) {
  const base = resolve(dir);
  const rules = deployHeaders();
  const server = createServer((req, res) => {
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(base, '.' + path);
    if (file !== base && !file.startsWith(base + sep)) { res.writeHead(403).end(); return; }
    if (!existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
      if (!quiet) console.log(`  404 ${path}`);
      return;
    }
    const size = statSync(file).size;
    const h = { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    for (const r of rules) if (r.re.test(path)) for (const { key, value } of r.headers) h[key] = value;
    if (noCache) h['Cache-Control'] = 'no-store';
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      let start = m[1] ? +m[1] : Math.max(0, size - +m[2]);
      let end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
      if (start >= size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...h, 'Content-Length': size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(port, host, () => ok(server)));
}

export function openBrowser(url) {
  const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).unref(); } catch { /* no browser available */ }
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  const val = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const dir = a.find((x, i) => !x.startsWith('--') && !['--port', '--host'].includes(a[i - 1])) || 'dist';
  if (!existsSync(join(resolve(dir), 'index.html'))) { console.error(`${dir}/index.html not found — run "npm run build" first`); process.exit(1); }
  const port = +(val('--port') || 4173), host = val('--host') || '127.0.0.1';
  serve({ dir, port, host, noCache: a.includes('--no-cache') }).then(() => {
    const url = `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`;
    console.log(`serving ${dir} at ${url}  (Ctrl+C to stop)`);
    if (a.includes('--open')) openBrowser(url);
  });
}
