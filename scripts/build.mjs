#!/usr/bin/env node
// Gesture 3D Christmas Tree · production build (Node.js standard library only, no npm dependencies).
//
//   node scripts/build.mjs [--out dist] [--local-music] [--three-full] [--quiet]
//
// Output (a static site, ready for any static host):
//   <out>/index.html          the page: styles, markup, text masks, scene, interface and gesture code inlined
//   <out>/gesture-worker.js   hand-landmark inference worker (also the main-thread fallback)
//   <out>/vendor/…            self-hosted three.js, MediaPipe Tasks Vision runtime + hand model (from public/vendor)
//   <out>/music/…             the background-music tracks included in this build
//   <out>/icons/…             favicon (SVG + 32 px PNG) and the 180 px home-screen icon
//   <out>/share/…             social preview of the released scene
//
// --local-music-dir <dir>  like --local-music, reading the local tracks from <dir>
// --local-music  also include the non-public tracks found in music-local/ (see src/audio/tracks.json, CREDITS.md).
//                Never use it for a public deployment.
// --three-full   reference the unminified three.js build (debugging; the default is the minified build)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
export const THREE_VERSION = '0.182.0';

// ordered fragments of one script scope each (see docs/ARCHITECTURE.md)
export const SCENE_PARTS = ['00-renderer', '01-palettes', '02-tree', '03-layouts', '04-shader-lib', '05-body', '06-ornaments',
  '07-lights', '08-environment', '09-star', '10-greetings', '11-state-loop'].map(n => `scene/${n}.js`);
export const UI_PARTS = ['00-core', '01-prefs', '02-rail', '03-camera', '04-music', '05-palette', '06-quality', '07-panels',
  '08-boot', '09-api'].map(n => `ui/${n}.js`);
export const GESTURE_MODULES = ['params', 'core', 'recognizer', 'diag', 'main'];

const text = f => readFileSync(join(SRC, f), 'utf8').replace(/\r\n/g, '\n');
// a fragment's first line "//@ …" describes the file and is not part of the page
// Dev-only blocks are ordinary JS in the source. Strip them before resolving
// imports so the public bundle doesn't even contain the simulator or HUD.
function fragment(f, development) {
  const source = text(f).replace(/^\/\/@[^\n]*\n/, '');
  const body = source.replace(/\/\*@dev\*\/([\s\S]*?)\/\*@enddev\*\//g, (_, code) => development ? code : '');
  if (/\/\*@(?:end)?dev\*\//.test(body)) throw new Error(`Unbalanced development block in ${f}`);
  return body;
}

/** Tiny ES-module bundler for our own relative imports: each module becomes an IIFE on __g. */
export function bundleGesture(development = false) {
  const mods = GESTURE_MODULES.filter(m => development || m !== 'diag');
  const parts = ['const __g = {};'];
  mods.forEach((m, idx) => {
    let code = fragment(`gesture/${m}.js`, development);
    const exports = [...code.matchAll(/^export (?:const|function|class|async function) (\w+)/gm)].map(x => x[1]);
    code = code.replace(/^import \{([^}]*)\} from '\.\/(\w+)\.js';[ \t]*$/gm, (_, names, mod) => {
      if (!mods.slice(0, idx).includes(mod)) throw new Error(`${m} imports ${mod} before it is bundled`);
      return `const {${names}} = __g.${mod};`;
    });
    if (/^\s*import\s/m.test(code)) throw new Error(`unbundled import in ${m}`);
    code = code.replace(/^export (?=const |function |class |async function )/gm, '');
    parts.push(`__g.${m} = (() => {\n${code}\nreturn { ${exports.join(', ')} };\n})();`);
  });
  return parts.join('\n');
}

/** The track catalogue: public tracks always, private ones only with --local-music and when the file exists. */
export function selectTracks(localMusic, localMusicDir = join(ROOT, 'music-local')) {
  const cat = JSON.parse(text('audio/tracks.json')).tracks;
  const out = [];
  for (const t of cat) {
    const file = t.public ? join(ROOT, 'public', 'music', t.file) : join(localMusicDir, t.file);
    if (!t.public && !localMusic) continue;
    if (!existsSync(file)) {
      if (t.public) throw new Error(`missing public track ${relative(ROOT, file)}`);
      continue;                                   // a local build without the private file: the track is left out
    }
    out.push({ ...t, path: file });
  }
  if (!out.length) throw new Error('no music tracks');
  return out;
}
// same literal style as the hand-written Stage 4.x catalogue
const tracksLiteral = ts => '[' + ts.map(t => `{id:'${t.id}',title:'${t.title.replace(/'/g, "\\'")}',src:'music/${t.file}'}`).join(',\n  ') + ']';

export function assemble({ localMusic = false, localMusicDir, threeFull = false, development = false } = {}) {
  const tracks = selectTracks(localMusic, localMusicDir);
  const ids = new Set(tracks.map(t => t.id));
  const three = `./vendor/three/${THREE_VERSION}/`;
  const importmap = JSON.stringify({ imports: { three: `${three}build/three.module${threeFull ? '' : '.min'}.js`, 'three/addons/': `${three}examples/jsm/` } });
  const joinParts = files => files.map(f => fragment(f, development)).join('');
  let ui = joinParts(UI_PARTS);
  if (!ui.includes('/*@tracks*/[]')) throw new Error('track placeholder missing in src/ui');
  ui = ui.replace('/*@tracks*/[]', tracksLiteral(tracks));
  // credits for a track appear only when that track ships with the build
  const markup = text('ui/markup.html').replaceAll('{{version}}', 'V' + PKG.version)
    .replace(/<!--@track:([\w-]+)-->([\s\S]*?)<!--\/@track-->/g, (_, id, body) => ids.has(id) ? body : '');
  const poster = 'data:image/jpeg;base64,' + readFileSync(join(SRC, 'assets', 'poster.jpg')).toString('base64');
  const slots = {
    version: `V${PKG.version}`, importmap, poster, ui,
    homepage: PKG.homepage,
    description: '用手势、触屏或鼠标转动圣诞树，看一颗星穿过银河、花环、冬夜祝福与雪花纹章。',
    scene: joinParts(SCENE_PARTS),
    gesture: bundleGesture(development),
    devPanel: development ? '<script>\n' + text('ui/dev.js') + '</script>' : '',
    'ui/markup.html': markup,
  };
  const html = text('index.html').replace(/\{\{([\w./-]+)\}\}/g, (_, k) => {
    if (k in slots) return slots[k];
    if (existsSync(join(SRC, k))) return text(k);
    throw new Error(`unknown slot {{${k}}}`);
  });
  return { html, tracks, threeFull };
}

function copyTree(from, to, skip) {
  for (const e of readdirSync(from)) {
    const a = join(from, e), b = join(to, e);
    if (skip(a)) continue;
    if (statSync(a).isDirectory()) copyTree(a, b, skip);
    else { mkdirSync(dirname(b), { recursive: true }); copyFileSync(a, b); }
  }
}

export function build({ out = join(ROOT, 'dist'), localMusic = false, localMusicDir, threeFull = false, development = false, quiet = false } = {}) {
  const { html, tracks } = assemble({ localMusic, localMusicDir, threeFull, development });
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), html);
  copyFileSync(join(SRC, 'gesture', 'worker.js'), join(out, 'gesture-worker.js'));
  // self-hosted runtime: only the three.js flavour this page references; the manifest stays in the repository
  const unwanted = threeFull ? /three\.(module|core)\.min\.js$/ : /three\.(module|core)\.js$/;
  copyTree(join(ROOT, 'public', 'vendor'), join(out, 'vendor'), p => unwanted.test(p) || p.endsWith(`${sep}manifest.json`));
  copyTree(join(ROOT, 'public', 'icons'), join(out, 'icons'), () => false);
  mkdirSync(join(out, 'share'), { recursive: true });
  copyFileSync(join(ROOT, 'public', 'share', 'tree-v2.1.jpg'), join(out, 'share', 'tree-v2.1.jpg'));
  mkdirSync(join(out, 'music'), { recursive: true });
  for (const t of tracks) copyFileSync(t.path, join(out, 'music', t.file));
  if (!quiet) {
    console.log(`built ${relative(ROOT, out) || '.'}/index.html (${(html.length / 1024).toFixed(0)} KB) · tracks: ${tracks.map(t => t.id + (t.public ? '' : ' [local]')).join(', ')} · three.js ${threeFull ? 'full' : 'min'}`);
  }
  return { out, tracks };
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  const opt = k => a.includes(k);
  const val = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  try {
    build({ out: val('--out') ? resolve(val('--out')) : undefined, localMusic: opt('--local-music') || !!val('--local-music-dir'), localMusicDir: val('--local-music-dir') ? resolve(val('--local-music-dir')) : undefined, threeFull: opt('--three-full'), quiet: opt('--quiet') });
  } catch (e) { console.error('build failed:', e.message); process.exit(1); }
}
