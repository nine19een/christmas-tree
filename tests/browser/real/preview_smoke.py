"""Production artifact smoke test: the built site exactly as deployed, served by scripts/serve.mjs (the response headers
of vercel.json, byte ranges), opened in Google Chrome with real three.js (software GL), the real MediaPipe runtime and
model, and Chrome's fake camera. No test stand-ins, no developer mode.
Usage: python preview_smoke.py <dist> <assets dir>   (assets: make_hand_assets.py output; XT_CHROME = Chrome binary)"""
import asyncio, json, os, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright

DIST, ASSETS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PORT = 8806; BASE = f'http://127.0.0.1:{PORT}'
CHROME = os.environ.get('XT_CHROME', '/usr/bin/google-chrome')
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
CAM = ['--use-fake-device-for-media-stream', f'--use-file-for-fake-video-capture={ASSETS}/hands.y4m', '--use-fake-ui-for-media-stream']
R = []
def ok(name, cond, info=''):
    R.append(bool(cond)); print(('PASS' if cond else 'FAIL'), name, '—', str(info)[:300], flush=True)

def head(path, rng=None):
    req = urllib.request.Request(BASE + path, headers={'Range': rng} if rng else {})
    with urllib.request.urlopen(req) as r: return r.status, dict(r.headers)

async def main():
    srv = subprocess.Popen(['node', os.path.join(ROOT, 'scripts', 'serve.mjs'), DIST, '--port', str(PORT)], stdout=subprocess.PIPE)
    srv.stdout.readline()
    try:
        st, h = head('/')
        ok('page served with the deployment headers', st == 200 and h.get('Permissions-Policy', '').startswith('camera=(self)') and h.get('X-Content-Type-Options') == 'nosniff', {k: h.get(k) for k in ('Permissions-Policy', 'X-Content-Type-Options', 'Referrer-Policy')})
        st, h = head('/vendor/mediapipe/tasks-vision/1.3.0/wasm/vision_wasm_module_internal.wasm')
        ok('WASM served as application/wasm with long-lived caching', h.get('Content-Type') == 'application/wasm' and 'immutable' in h.get('Cache-Control', ''), h.get('Cache-Control'))
        tracks = sorted(os.listdir(os.path.join(DIST, 'music')))
        st, h = head('/music/' + tracks[0], 'bytes=0-1023')
        ok('music answers byte-range requests', st == 206 and h.get('Content-Range', '').startswith('bytes 0-1023/'), h.get('Content-Range'))
        async with async_playwright() as pw:
            b = await pw.chromium.launch(executable_path=CHROME, args=GL + CAM)
            ctx = await b.new_context(viewport={'width': 960, 'height': 600}, permissions=['camera'])
            pg = await ctx.new_page(); errs, bad, external, reqs = [], [], [], []
            pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not m.text.startswith('INFO: Created TensorFlow Lite') else None)
            ctx.on('request', lambda r: (reqs.append(r.url), external.append(r.url) if r.url.startswith(('http:', 'https:', 'ws')) and not r.url.startswith(BASE) else None))
            ctx.on('response', lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
            t0 = time.time()
            await pg.goto(BASE + '/'); await pg.wait_for_function('!!window.XmasScene && document.getElementById("veil").classList.contains("gone")', timeout=300000)
            ok('scene up from the production build', True, f'{time.time() - t0:.1f} s (software GL)')
            ok('no developer surface', await pg.evaluate("!document.querySelector('.devp')&&!window.__cap&&!window.__xmasGesture"))
            ok('nothing of the gesture runtime loaded before the camera is turned on', not [u for u in reqs if 'mediapipe' in u or 'gesture-worker' in u], [u for u in reqs if 'mediapipe' in u][:3])
            await pg.mouse.click(480, 300); await pg.wait_for_function("XmasUI.music.state==='play'", timeout=60000)
            m = await pg.evaluate('XmasUI.music')
            ok('music plays after the first click (default track, 30 %)', m['state'] == 'play' and m['src'].endswith('we-wish-you.mp3') and abs(m['volume'] - .3) < 1e-6, m)
            await pg.keyboard.press('c'); await pg.wait_for_function('XmasGesture.state.ready', timeout=240000)
            info = await pg.evaluate('XmasGesture.state')
            ok('real gesture runtime ready in a module Worker with music playing', info.get('ready') and await pg.evaluate("XmasUI.music.state==='play'"), {k: info.get(k) for k in ('ready', 'where', 'delegate', 'hz')})
            modes = []
            await pg.evaluate("window.__m=[];addEventListener('xmas:mode',e=>__m.push(e.detail.mode))")
            await pg.wait_for_timeout(25000); modes = await pg.evaluate('__m')
            ok('camera frames → real MediaPipe → the form changes', len(modes) > 0, modes)
            await pg.keyboard.press('c'); await pg.wait_for_timeout(1500)
            ok('camera off → camera tracks released', await pg.evaluate("XmasUI.state.camera") == 'off' and await pg.evaluate("!document.getElementById('video').srcObject"))
            for k, mode in [('g', 'galaxy'), ('1', 'g1'), ('2', 'g2'), ('3', 'g3'), ('t', 'tree')]:
                await pg.keyboard.press(k); await pg.wait_for_timeout(400)
            ok('keyboard forms still work afterwards', await pg.evaluate('XmasScene.mode') == 'tree')
            await pg.goto(BASE + '/?dev=1&shot=1&skip=1&hud=1&orn=a&pal=frost&fresh=1')
            await pg.wait_for_function('!!window.XmasScene && document.getElementById("veil").classList.contains("gone")', timeout=300000)
            ok('production ignores diagnostic and artwork overrides', await pg.evaluate("""!document.querySelector('.devp,#gdiag')
                && !window.__cap && !window.__xmasGesture && !window.__dev && !XmasUI._dev && XmasScene.palette === 'emerald'"""))
            ok('every request stays on this site', not external, external[:5])
            ok('no failed requests', not bad, bad[:5])
            ok('no console errors', not errs, errs[:5])
            await b.close()
    finally:
        srv.terminate()
    print(f'passed {sum(R)} / {len(R)}')

asyncio.run(main())
