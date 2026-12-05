"""REAL dependency tests (Stage 3.1; V2.0: production loads the minified three.js): real three.js rendering (SwiftShader) + real MediaPipe runtime, WASM and model.
Camera input is Chrome's fake camera playing tests/real/make_hand_assets.py's video (emoji hand drawings, not real
hands). Proves the real chain end to end; says nothing about recognition accuracy on real hands or device performance
(this machine renders in software on 2 CPU cores).
Usage: python real_mediapipe.py <dist> <real vendor dir> <assets dir>"""
import asyncio, json, os, subprocess, sys, urllib.request
from collections import Counter
from playwright.async_api import async_playwright

DIST, VENDOR, ASSETS = sys.argv[1], sys.argv[2], sys.argv[3]
PORT = 8802; BASE = f'http://127.0.0.1:{PORT}'; PAGE = f'{BASE}/index.html'
CHROME = os.environ.get('XT_CHROME', '/usr/bin/google-chrome')
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
CAM = ['--use-fake-device-for-media-stream', f'--use-file-for-fake-video-capture={ASSETS}/hands.y4m', '--use-fake-ui-for-media-stream']
R = []
def ok(name, cond, info=''):
    R.append({'name': name, 'pass': bool(cond), 'info': str(info)}); print(('PASS' if cond else 'FAIL'), name, '—', info, flush=True)
def ctl(q=''): urllib.request.urlopen(f'{BASE}/__ctl?{q}').read()
def reqlog(): return json.loads(urllib.request.urlopen(f'{BASE}/__reqlog').read())

async def main():
    env = {**os.environ, 'XT_VENDOR': VENDOR, 'XT_THREE': 'real', 'XT_MP': 'real', 'XT_ASSETS': ASSETS}
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(__file__), '..', 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE, env=env)
    srv.stdout.readline(); errs = []; external = []; http_err = []
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(executable_path=CHROME, args=GL + CAM)
            async def fresh(perm=True, vp=(480, 300)):
                ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, permissions=['camera'] if perm else [])
                if os.environ.get('XT_MUSIC') == 'off': await ctx.add_init_script("localStorage.setItem('xmas-tree.v2.prefs',JSON.stringify({v:2,music:false}))")   # diagnostic switch
                pg = await ctx.new_page()
                pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
                pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text and not m.text.startswith('INFO: Created TensorFlow Lite') else None)   # the runtime prints this info line on stderr
                ctx.on('request', lambda r: external.append(r.url) if r.url.startswith(('http:', 'https:', 'ws')) and not r.url.startswith(BASE) else None)
                ctx.on('response', lambda r: http_err.append((r.status, r.url)) if r.status >= 400 else None)
                return ctx, pg
            E = lambda pg, js: pg.evaluate(js)
            async def open_(pg, q='?dev=1'):
                await pg.goto(PAGE + q); await pg.wait_for_function('!!window.XmasScene', timeout=240000); await pg.wait_for_timeout(800)
                if 'dev' in q: await E(pg, "document.querySelector('.devp')&&document.querySelector('.devp').classList.remove('on');window.__modes=[];addEventListener('xmas:mode',e=>__modes.push(e.detail.mode))")

            # ---------- 1. still images through the shipped gesture-worker.js ----------
            ctx, pg = await fresh(); await pg.goto(f'{BASE}/_tests/real/smoke.html')
            names = ['open_a.png', 'open_b.png', 'open_c.png', 'raised_a.png', 'one_a.png', 'two_a.png', 'neg_blank.png', 'neg_fist_cartoon.png']
            out = await E(pg, f'run({json.dumps(names)})')
            pos = [n for n in names if not n.startswith('neg')]
            ok('real model, main thread: 21 image + 21 world keypoints on every hand drawing', all(out['main'][n]['hands'] == 1 and out['main'][n]['n'] == 21 and out['main'][n]['world'] == 21 for n in pos),
               {n: out['main'][n]['hands'] for n in names})
            ok('real model, module Worker: same detections', all(out['worker'][n]['hands'] == out['main'][n]['hands'] for n in names), {n: out['worker'][n]['hands'] for n in names})
            ok('no false hand on an empty frame', out['main']['neg_blank.png']['hands'] == 0)
            expect = {'open_a.png': 'open', 'open_b.png': 'open', 'open_c.png': 'open', 'raised_a.png': 'open', 'one_a.png': 'one', 'two_a.png': 'two'}
            got = {n: (out['main'][n]['cls'] or {}).get('label') for n in pos}
            ok('geometric classifier on real-model keypoints matches the drawn gesture (informational: drawings, not hands)', got == expect, got)
            await ctx.close()

            # ---------- 2. production page: real render + real gesture chain, local requests only ----------
            reqlog(); ctx, pg = await fresh(); await open_(pg, '?x=1')
            await pg.keyboard.press('c'); await pg.wait_for_function('XmasGesture.state.ready', timeout=180000)
            await E(pg, "window.__modes=[];addEventListener('xmas:mode',e=>__modes.push(e.detail.mode))")
            await pg.wait_for_timeout(15000)
            modes = await E(pg, '__modes')
            ok('production: real camera frames → real MediaPipe → scene forms change', len(modes) >= 2 and set(modes) <= {'galaxy', 'g1', 'g2'}, modes)
            ok('production: no dev surface', await E(pg, "!document.querySelector('.devp')&&!document.getElementById('gdiag')&&!window.__xmasGesture&&!window.__cap"))
            served = reqlog()
            ok('production: every request stays on the local server (no CDN, no Google storage)', not external, external[:5])
            ok('production: all vendor files served locally', any(p.endswith('vision_wasm_module_internal.wasm') for p in served) and any(p.endswith('hand_landmarker.task') for p in served) and any(p.endswith(('three.core.js', 'three.core.min.js')) for p in served),
               [p for p in served if 'vendor' in p][:6])
            await ctx.close()

            # ---------- 3. dev page: worker details, chain behaviour ----------
            ctx, pg = await fresh(); await open_(pg)
            await pg.keyboard.press('c'); await pg.wait_for_function('XmasGesture.state.ready', timeout=180000)
            ready = await E(pg, "__xmasGesture.diag.events.find(e=>e.type==='ready')")
            ok('real runtime initialises in a module Worker on the CPU backend', ready and ready['where'] == 'worker' and ready['delegate'] == 'CPU' and ready['modelBytes'] == 7819105 and not ready['fallback'], ready)
            await pg.wait_for_timeout(20000)
            fr = await E(pg, '__xmasGesture.diag.frames'); ev = await E(pg, '__xmasGesture.diag.events'); st = await E(pg, '__xmasGesture.stats()')
            labs = Counter(f['label'] for f in fr if f['hand'])
            ok('real keypoints arrive continuously and are classified', labs['open'] > 10 and labs['one'] > 3 and labs['two'] > 3, dict(labs))
            seq = [e['g'] for e in ev if e['type'] == 'confirm']
            # the 13 s video loops independently of when the model became ready, so only order is checked, not phase
            ok('confirmed gestures follow the video (one → two, then open), never a gesture that is not shown', any(seq[i:i + 2] == ['one', 'two'] for i in range(len(seq))) and set(seq) <= {'open', 'one', 'two'}
               and all(seq[i + 1] in ('open',) for i, g in enumerate(seq[:-1]) if g == 'two'), seq)
            ok('hand leaving the picture is reported', any(e['type'] == 'hand' and e['present'] is False for e in ev))
            rot = sum(f['rot'][0] for f in fr)
            # the test video cuts from the centre straight to the start of the move (a teleport of the drawing); at low inference
            # rates that one step can look like a fast move. The direction check uses every frame except the single largest one.
            big = max((f['rot'][0] for f in fr), key=abs)
            ok("hand drawing moving to the subject's right rotates the scene positively", rot - big > 0.2, f'Σ accepted yaw {rot - big:.2f} rad without the largest single frame ({big:+.2f}; Σ with it {rot:.2f}), refused while the view settled: {sum(f["refused"] for f in fr)}')
            ok('no camera frame inferred twice', st['dupFrames'] == 0 and st['sent'] <= st['newFrames'], {k: st[k] for k in ('newFrames', 'sent', 'done', 'dupFrames', 'msP50', 'renderFps', 'hz')})
            await pg.keyboard.press('v'); a = (await E(pg, '__xmasGesture.stats()'))['done']; await pg.wait_for_timeout(3000); b2 = (await E(pg, '__xmasGesture.stats()'))['done']
            ok('preview hidden → real inference continues', b2 > a, f'{b2 - a} results / 3 s'); await pg.keyboard.press('v')
            await E(pg, "window.__keep=document.getElementById('video').srcObject")
            await pg.keyboard.press('c'); await pg.wait_for_timeout(500); a = (await E(pg, '__xmasGesture.stats()'))['done']; await pg.wait_for_timeout(1500)
            ok('camera off → tracks ended, inference stopped', await E(pg, "__keep.getTracks().every(t=>t.readyState==='ended')") and (await E(pg, '__xmasGesture.stats()'))['done'] == a and await E(pg, '!__xmasGesture.active'))
            await pg.keyboard.press('c'); await pg.wait_for_function('XmasGesture.state.ready', timeout=60000); await pg.wait_for_timeout(3000)
            ok('camera on again → same engine (initialised once), detections resume', await E(pg, '__xmasGesture.eng.inits') == 1 and (await E(pg, '__xmasGesture.stats()'))['done'] > 0)
            await ctx.close()

            # ---------- 4. failure paths with the real runtime ----------
            ctl('worker=broken'); reqlog(); ctx, pg = await fresh(); await open_(pg)
            await pg.keyboard.press('c'); await pg.wait_for_function('XmasGesture.state.ready', timeout=180000); await pg.wait_for_timeout(9000)
            st = await E(pg, '__xmasGesture.stats()'); fr = await E(pg, '__xmasGesture.diag.frames')
            ok('Worker unavailable → real runtime on the main thread (≤15 Hz) still detects hands', st['where'] == 'main' and st['fallback'] and st['hz'] <= 15 and sum(f['hand'] for f in fr) > 5,
               {k: st[k] for k in ('where', 'hz', 'msP50', 'fallback')} | {'hand frames': sum(f['hand'] for f in fr)})
            served = reqlog()
            ok('…main thread loads the non-module WASM build', any(p.endswith('wasm/vision_wasm_internal.wasm') for p in served))
            await ctx.close()
            ctl('model=404'); reqlog(); ctx, pg = await fresh(); await open_(pg)
            await pg.keyboard.press('c'); await pg.wait_for_function("XmasUI.state.camera==='off'", timeout=120000)
            served = reqlog()
            ok('model missing → message, camera released, runtime not loaded a second time on the main thread', '手势识别暂时无法启动' in await E(pg, "document.getElementById('status').innerText") and not any(p.endswith('wasm/vision_wasm_internal.wasm') for p in served),
               await E(pg, "document.getElementById('status').innerText"))
            await ctx.close()
            ctl('bundle=404'); ctx, pg = await fresh(); await open_(pg)
            await pg.keyboard.press('c'); await pg.wait_for_function("XmasUI.state.camera==='off'", timeout=120000)
            ok('runtime missing → message, camera released', '手势识别暂时无法启动' in await E(pg, "document.getElementById('status').innerText"))
            await ctx.close()
            ctl('delay=4000'); ctx, pg = await fresh(); await open_(pg)
            await pg.keyboard.press('c'); await pg.wait_for_timeout(1000); await pg.keyboard.press('c'); await pg.wait_for_timeout(9000)
            evs = [e['type'] for e in await E(pg, '__xmasGesture.diag.events')]
            ok('real runtime: camera off during loading → nothing starts afterwards', 'ready' not in evs and await E(pg, "XmasUI.state.camera") == 'off', evs)
            ctl(); await pg.keyboard.press('c'); await pg.wait_for_function('XmasGesture.state.ready', timeout=60000)
            ok('…next start is immediate with the already-loaded engine', await E(pg, '__xmasGesture.eng.inits') == 1)
            await ctx.close(); ctl()
            await b.close()
        ok('no page errors in any run', not errs, errs[:5])
        ok('no failed requests except the deliberate fault injections', all(('hand_landmarker' in u or 'vision_bundle' in u or 'gesture-worker' in u) for s, u in http_err), http_err[:5])
    finally:
        srv.terminate()
    json.dump(R, open('real_mediapipe_results.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n{sum(r['pass'] for r in R)} / {len(R)} passed")

asyncio.run(main())
