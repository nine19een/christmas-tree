#!/usr/bin/env node
// Test runner.  node tests/run.mjs <unit|browser|real|all> [--keep]
//
//   unit     Node.js only: gesture classification, confirmation timing, rotation (no browser)
//   browser  Python 3 + Playwright (Chromium): the page with TEST-ONLY stand-ins for three.js and MediaPipe
//            (fast, deterministic) — interface, settings, music, gestures, rotation, layout, fonts
//   real     Python 3 + Playwright + Google Chrome: real three.js (software GL) and the real MediaPipe runtime,
//            WASM and model, worker and main-thread fallback, camera lifecycle, no third-party requests, and the
//            production artifact served by scripts/serve.mjs with the deployment headers (preview_smoke.py)
//
// Test sites under tests/.tmp/:
//   dist-public   exactly what npm run build produces
//   dist-full     also allows optional local music (all three tracks currently ship)
//   *-probe.html  served only by the test harness for explicit diagnostic requests
//   art-preview   instrumented local site for the frame checks
// Results: tests/results/<suite>.txt and summary.json (git-ignored).
// Environment: PYTHON (default python3 / python), XT_CHROME (Chrome for the real suites, default /usr/bin/google-chrome).
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { assemble, build, ROOT } from '../scripts/build.mjs';

const T = join(ROOT, 'tests');
const TMP = join(T, '.tmp');
const RES = join(T, 'results');
const what = process.argv[2] || 'unit';
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const summary = [];

function record(name, out, code) {
  writeFileSync(join(RES, `${name}.txt`), out);
  const fails = out.split('\n').filter(l => /^FAIL\b/.test(l));
  const passes = out.split('\n').filter(l => /^PASS\b/.test(l)).length;
  const tail = (out.match(/(\d+) passed, (\d+) failed/) || out.match(/passed (\d+) \/ (\d+)/) || [''])[0];
  const ok = code === 0 && fails.length === 0;
  summary.push({ suite: name, ok, passes, fails: fails.length, tail, exit: code });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(30)} ${tail || `${passes} passed, ${fails.length} failed`}`);
  for (const f of fails) console.log('       ' + f.slice(0, 200));
}
function run(name, cmd, args, opt = {}) {
  const r = spawnSync(cmd, args, { cwd: opt.cwd || ROOT, env: { ...process.env, ...(opt.env || {}) }, encoding: 'utf8', timeout: opt.timeout || 1800000, maxBuffer: 64 << 20 });
  record(name, (r.stdout || '') + (r.stderr ? '\n' + r.stderr : '') + (r.error ? '\n' + r.error.message : ''), r.status ?? 1);
}

function sites() {
  const pub = build({ out: join(TMP, 'dist-public'), quiet: true });
  // Only create the stand-in if the catalogue actually marks original.mp3 local.
  let musicDir = join(ROOT, 'music-local');
  const catalogue = JSON.parse(readFileSync(join(ROOT, 'src', 'audio', 'tracks.json'), 'utf8'));
  if (catalogue.tracks.some(t => t.file === 'original.mp3' && !t.public)
      && !existsSync(join(musicDir, 'original.mp3'))) {
    musicDir = join(TMP, 'music-local-standin'); mkdirSync(musicDir, { recursive: true });
    copyFileSync(join(ROOT, 'public', 'music', 'silent-night.mp3'), join(musicDir, 'original.mp3'));
  }
  const full = build({ out: join(TMP, 'dist-full'), localMusic: true, localMusicDir: musicDir, quiet: true });
  // The test server alone can route opt-in diagnostics to these separate pages.
  for (const [dir, localMusic] of [['dist-public', false], ['dist-full', true]]) {
    const { html } = assemble({ development: true, localMusic, localMusicDir: musicDir });
    writeFileSync(join(TMP, dir + '-probe.html'), html);
  }
  process.env.XT_PROBES = TMP;
  build({ out: join(TMP, 'art-preview'), development: true, quiet: true });
  console.log(`test sites: dist-public [${pub.tracks.map(t => t.id)}] · dist-full [${full.tracks.map(t => t.id)}]${musicDir.includes('standin') && full.tracks.some(t => !t.public) ? ' (stand-in local track)' : ''}`);
}

mkdirSync(RES, { recursive: true });
if (what === 'unit' || what === 'all') {
  for (const f of readdirSync(join(T, 'unit')).filter(f => f.endsWith('.mjs')).sort()) run(`unit-${f.replace(/\.mjs$/, '')}`, process.execPath, [join(T, 'unit', f)]);
}
if (what === 'browser' || what === 'all' || what === 'real') sites();
const B = join(T, 'browser');
const pub = join(TMP, 'dist-public'), full = join(TMP, 'dist-full');
if (what === 'browser' || what === 'all') {
  const py = (name, file, dist, env, timeout) => run(name, PY, [join(B, file), dist], { cwd: RES, env, timeout });
  py('browser-func-public', 'func.py', pub);
  py('browser-func', 'func.py', full);
  py('browser-gesture-integration', 'gesture_integration.py', full);
  py('browser-rotation', 'rotation.py', full);
  py('browser-music', 'music.py', full);
  py('browser-speeds', 'speeds.py', full);
  py('browser-settings', 'settings.py', full);
  py('browser-ui-layout', 'ui_layout.py', pub);
  py('browser-mobile-art', 'mobile_art.py', pub);
  py('browser-font', 'font.py', pub);
  // the autoplay suite needs a headed browser: on Linux without a display it runs under xvfb-run
  const headless = process.platform === 'linux' && !process.env.DISPLAY;
  if (headless) run('browser-music-autoplay', 'xvfb-run', ['-a', PY, join(B, 'music_autoplay.py'), full], { cwd: RES });
  else py('browser-music-autoplay', 'music_autoplay.py', full);
}
if (what === 'real' || what === 'all') {
  const chrome = process.env.XT_CHROME || '/usr/bin/google-chrome';
  const assets = join(TMP, 'hand-assets');
  const fixtures = spawnSync(PY, [join(B, 'real', 'make_hand_assets.py'), assets], { cwd: B, stdio: 'inherit' });
  if (fixtures.status !== 0) throw fixtures.error || new Error('Could not generate the test hand samples. Check XT_EMOJI_FONT and the Python test dependencies.');
  const env = { XT_CHROME: chrome };
  run('real-mediapipe', PY, [join(B, 'real', 'real_mediapipe.py'), pub, join(pub, 'vendor'), assets], { cwd: RES, env });
  run('real-preview-smoke', PY, [join(B, 'real', 'preview_smoke.py'), pub, assets], { cwd: RES, env });
  run('real-art-frames', PY, [join(B, 'real', 'art_frames.py'), join(TMP, 'art-preview')], { cwd: RES, env });
  run('real-mobile-art', PY, [join(B, 'mobile_art.py'), pub], { cwd: RES, env: { ...env, XT_VENDOR: join(pub, 'vendor'), XT_THREE: 'real' } });
  run('real-func-three', PY, [join(B, 'func.py'), pub], { cwd: RES, env: { ...env, XT_VENDOR: join(pub, 'vendor'), XT_THREE: 'real' } });
  // Timing-sensitive suite under software rendering. See docs/DEVELOPMENT.md.
  run('real-gesture-integration-small', PY, [join(B, 'gesture_integration.py'), full], { cwd: RES, env: { ...env, XT_VENDOR: join(full, 'vendor'), XT_THREE: 'real', XT_VIEW: '480x300' } });
}
writeFileSync(join(RES, 'summary.json'), JSON.stringify({ when: new Date().toISOString(), suites: summary }, null, 2));
if (!process.argv.includes('--keep') && what !== 'unit') rmSync(TMP, { recursive: true, force: true });
const bad = summary.filter(s => !s.ok);
console.log(bad.length ? `\n${bad.length} suite(s) with failures` : `\nall ${summary.length} suites passed`);
process.exitCode = bad.length ? 1 : 0;
