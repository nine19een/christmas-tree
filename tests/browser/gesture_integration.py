"""Stage 3.1 · gesture integration tests (engineering logic, headless Chromium).

What runs for real: the built page, scene.js logic, ui.js, dev.js, the gesture bundle, the module Worker,
the frame pump (requestVideoFrameCallback on Chromium's fake camera), all lifecycle code.
What is substituted (TEST ONLY): three.js → null-render stand-in (no pixels), MediaPipe runtime → fake that
returns scripted synthetic landmarks. Nothing here measures recognition accuracy or real performance.

Usage: python gesture_integration.py <dist dir>   (starts serve_test.py itself)"""
import asyncio, json, math, subprocess, sys, time, os
from playwright.async_api import async_playwright

DIST = sys.argv[1] if len(sys.argv) > 1 else '../../dist'
PORT = 8791
BASE = f'http://127.0.0.1:{PORT}'
PAGE = f'{BASE}/index.html'
R = []
def ok(name, cond, info=''):
    R.append({'name': name, 'pass': bool(cond), 'info': str(info)}); print(('PASS' if cond else 'FAIL'), name, '—', info, flush=True)

POSE = {'fist': [0, 0, 0, 0], 'open': [1, 1, 1, 1], 'one': [1, 0, 0, 0], 'two': [1, 1, 0, 0], 'three': [1, 1, 1, 0]}
MODE = {'fist': 'tree', 'open': 'galaxy', 'one': 'g1', 'two': 'g2', 'three': 'g3'}

INIT = r"""
window.__T={mp:[],modes:[],status:[],rot:{calls:0,refused:0,sum:[0,0]},fl:[],errors:[]};
(()=>{const bc=new BroadcastChannel('fake-mp');bc.onmessage=e=>{const d=e.data;if(d.ev!=='detect')__T.mp.push(d);else __T.det=(__T.det||0)+1;};
  __T.script=(segs,cost=6)=>{let t=Date.now();const out=segs.map(s=>{const d=Object.assign({},s,{t0:t,t1:t+s.d});t+=s.d;return d;});bc.postMessage({script:{cost,segs:out}});return out;};
  addEventListener('xmas:mode',e=>__T.modes.push(e.detail.mode));
  addEventListener('DOMContentLoaded',()=>{const st=document.getElementById('status');if(st)new MutationObserver(()=>{const x=st.innerText.replace(/\s+/g,' ').trim();if(x&&__T.status[__T.status.length-1]!==x)__T.status.push(x);}).observe(st,{subtree:true,childList:true,characterData:true});});
  const wrap=()=>{const XG=window.XmasGesture;if(!XG||XG.__wrapped)return;XG.__wrapped=1;const r=XG.rotate,f=XG.fling;
    XG.rotate=(a,b)=>{const o=r.call(XG,a,b);__T.rot.calls++;if(!o)__T.rot.refused++;else{__T.rot.sum[0]+=a;__T.rot.sum[1]+=b;}return o;};
    XG.fling=(a,b)=>{const o=f.call(XG,a,b);__T.fl.push([a,o]);return o;};};
  addEventListener('load',()=>setTimeout(wrap,0));})();
"""

def hold(g, d, **k): return {'d': d, 'ext': POSE[g], **k}
def morph(a, b, d, move=230, stagger=50, **k): return {'d': d, 'ext0': POSE[a], 'ext1': POSE[b], 'move': move, 'stagger': stagger, **k}
def euler_circuit():
    """Eulerian circuit over all 20 directed pairs of the 5 gestures (each pair exactly once)."""
    G = list(POSE); adj = {a: [b for b in G if b != a] for a in G}; stack, path = ['fist'], []
    while stack:
        v = stack[-1]
        if adj[v]: stack.append(adj[v].pop(0))
        else: path.append(stack.pop())
    return path[::-1]

class P:
    def __init__(s, pg): s.pg = pg
    async def E(s, js): return await s.pg.evaluate(js)
    async def open(s, dev=True, q=''):
        await s.pg.goto(PAGE + ('?dev=1' if dev else '?x=1') + q)
        await s.pg.wait_for_function('!!window.XmasScene', timeout=30000); await s.pg.wait_for_timeout(400)
        if dev: await s.E("document.querySelector('.devp')&&document.querySelector('.devp').classList.remove('on')")
    async def cam_on(s, wait_ready=True):
        await s.pg.keyboard.press('c')
        if wait_ready: await s.pg.wait_for_function("window.XmasGesture.state.ready", timeout=15000)
    async def script(s, segs, cost=6): return await s.E(f'__T.script({json.dumps(segs)},{cost})')
    async def wait(s, ms): await s.pg.wait_for_timeout(ms)
    async def S(s): return await s.E('({yaw:__cap.S.yaw,pitch:__cap.S.pitch,vy:__cap.S.vy,mode:__cap.S.mode,front:__cap.S.front,rc:__cap.S.rc,tr:__cap.S.transitions,last:__cap.S.last,t:__cap.S.t})')
    async def stats(s): return await s.E('__xmasGesture.stats()')
    async def reset_counters(s): await s.E("__T.modes=[];__T.rot={calls:0,refused:0,sum:[0,0]};__T.fl=[];__T.status=[]")

async def main():
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(__file__), 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE)
    srv.stdout.readline(); errs = []
    try:
        async with async_playwright() as pw:
            args = ['--use-fake-device-for-media-stream=fps=30', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']
            CH = os.environ.get('XT_CHROME'); GL = ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] if CH else []   # XT_CHROME: real Chrome + SwiftShader GL
            # Allow a second run on the host GPU. Keep the same wall-clock assertions.
            if CH and os.environ.get('XT_NATIVE_GL') == '1': GL = ['--enable-gpu']
            b = await pw.chromium.launch(executable_path=CH, args=args + GL)
            async def fresh(perm=True):
                VW, VH = map(int, os.environ.get('XT_VIEW', '1280x800').split('x'))
                ctx = await b.new_context(viewport={'width': VW, 'height': VH}, permissions=['camera'] if perm else [], accept_downloads=True)
                await ctx.add_init_script(INIT); pg = await ctx.new_page()
                pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
                pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)   # fault tests 404 on purpose
                return ctx, P(pg)
            async def ctl(q=''): await asyncio.to_thread(lambda: __import__('urllib.request').request.urlopen(f'{BASE}/__ctl?{q}').read())

            # ================= lifecycle & scheduling =================
            await ctl(); ctx, p = await fresh(); await p.open()
            await p.cam_on()
            st = await p.stats(); ev = await p.E('__xmasGesture.diag.events.map(e=>e.type)')
            ok('camera on → loading status → ready', any('正在准备手势识别' in x for x in await p.E('__T.status')) and 'ready' in ev, (await p.E('__T.status'))[:3])
            created = await p.E("__T.mp.find(e=>e.ev==='create')")
            ok('inference runs in a module Worker, CPU, VIDEO mode, 1 hand', st['where'] == 'worker' and created and created['worker'] and created['delegate'] == 'CPU' and created['mode'] == 'VIDEO' and created['numHands'] == 1, created)
            fs = await p.E("__T.mp.find(e=>e.ev==='fileset')")
            ok('runtime + WASM + model come from the self-hosted vendor/ paths', fs and fs['base'].endswith('/vendor/mediapipe/tasks-vision/1.3.0/wasm') and fs['useModule'] is True and created['bytes'] == 4096, fs)
            await p.wait(2500); s0 = await p.stats()
            ok('no hand → idle inference rate (≈10 Hz)', s0['done'] / 2.9 < 13, f"{s0['done']} results in ~2.9 s")
            await p.script([hold('open', 60000)]); await p.wait(400); a = await p.stats(); await p.wait(3000); b2 = await p.stats()
            rate = (b2['done'] - a['done']) / 3
            ok('hand in view → ≈30 Hz target, newest frame only', 24 <= rate <= 32 and b2['hz'] == 30, f'{rate:.1f} Hz')
            ok('no camera frame is inferred twice; one frame in flight', b2['dupFrames'] == 0 and b2['sent'] <= b2['newFrames'] and b2['sent'] - b2['done'] <= 1, {k: b2[k] for k in ('newFrames', 'sent', 'done', 'dupFrames', 'skippedBusy')})
            ok('VIDEO timestamps strictly increasing (fake runtime would throw)', not any('timestamps' in e for e in errs))
            ok('open palm → galaxy', await p.E('XmasScene.mode') == 'galaxy')

            # ================= all 20 directed transitions =================
            path = euler_circuit(); segs = [hold(path[0], 900)]
            for x, y in zip(path, path[1:]): segs.append(morph(x, y, 1150))
            await p.script([hold('open', 300)]); await p.wait(400); await p.E("XmasScene.setMode('galaxy')")
            await p.script(segs); await p.reset_counters()
            await p.wait(sum(s['d'] for s in segs) + 600)
            got = await p.E('__T.modes'); exp = [MODE[g] for g in path]
            if got and exp and got[0] != exp[0] and exp[0] == 'tree': exp = exp[1:] if got[0] != 'tree' else exp
            # the first hold may equal the current mode (no event); compare the rest
            exp_tail = [MODE[g] for g in path[1:]]
            ok('all 20 directed transitions via real pipeline, no intermediate mode', got[-20:] == exp_tail and len([m for m in got if m]) in (20, 21), f'{len(got)} mode events; mismatch at {next((i for i, (u, v) in enumerate(zip(got[-20:], exp_tail)) if u != v), None)}')

            # ================= hold, interrupt, dropout, re-acquire =================
            await p.script([hold('two', 60000)]); await p.wait(900); await p.reset_counters(); tr0 = (await p.S())['tr']
            await p.wait(5000)
            ok('holding a gesture 5 s → no repeated trigger', await p.E('__T.modes') == [] and (await p.S())['tr'] == tr0, await p.E('__T.modes'))
            await p.reset_counters(); tr0 = (await p.S())['tr']
            await p.script([morph('two', 'fist', 600, move=200, stagger=30), morph('fist', 'open', 60000, move=200, stagger=30)])
            await p.wait(2200); S1 = await p.S()
            ok('interrupt: new gesture while the previous transition is still animating', await p.E('__T.modes') == ['tree', 'galaxy'] and S1['tr'] - tr0 == 2 and S1['mode'] == 'galaxy', await p.E('__T.modes'))
            await p.reset_counters()
            await p.script([hold('open', 200, cx=0.5), {'d': 200, 'absent': True}, hold('open', 60000, cx=0.5)]); await p.wait(1500)
            ok('200 ms detection dropout is invisible (no hand-lost message)', not any('离开' in x for x in await p.E('__T.status')) and await p.E('XmasUI.state.hand'), await p.E('__T.status'))
            await p.script([{'d': 1600, 'absent': True}, hold('open', 60000)]); await p.wait(1300)
            ok('hand leaves → "手已离开画面", scene keeps its form', any('离开' in x for x in await p.E('__T.status')) and await p.E('XmasScene.mode') == 'galaxy', await p.E('__T.status'))
            await p.wait(1200)
            ok('hand returns → tracked again', await p.E('XmasUI.state.hand'))

            # ================= rotation =================
            await p.E("XmasScene.setMode('tree')"); await p.script([hold('fist', 60000, cx=0.5)]); await p.wait(1800); await p.reset_counters()
            await p.wait(2000)
            ok('still hand → zero rotate calls (no drift)', await p.E('__T.rot.calls') == 0, await p.E('__T.rot'))
            await p.script([morph('fist', 'open', 1400, move=220, stagger=50, cx=0.5), morph('open', 'fist', 60000, move=220, stagger=50, cx=0.5)]); await p.wait(2600)
            rs = await p.E('__T.rot.sum')
            ok('changing the hand shape in place → |rotation| < 1°', abs(rs[0]) < 0.0175 and abs(rs[1]) < 0.0175, [f'{math.degrees(v):.2f}°' for v in rs])
            await p.E("XmasScene.setMode('tree')"); await p.script([hold('fist', 2000, cx=0.62)]); await p.wait(1800); await p.reset_counters(); y0 = (await p.S())['yaw']
            await p.script([{'d': 1200, 'ext': POSE['fist'], 'cx0': 0.62, 'cx1': 0.40}, hold('fist', 60000, cx=0.40)]); await p.wait(1700)
            S2 = await p.S()
            ok("hand moves to the user's right → yaw increases (mirror = mouse drag)", S2['yaw'] - y0 > 0.25, f"Δyaw {math.degrees(S2['yaw'] - y0):.1f}°")
            ok('horizontal move hardly tilts', abs((await p.E('__T.rot.sum'))[1]) < 0.02, f"Σpitch {math.degrees((await p.E('__T.rot.sum'))[1]):.2f}°")
            await p.reset_counters()
            await p.script([{'d': 2000, 'absent': True}, {'d': 450, 'ext': POSE['open'], 'cy0': 1.02, 'cy1': 0.6}, hold('open', 1200, cy=0.6),
                            {'d': 330, 'ext': POSE['open'], 'cy0': 0.6, 'cy1': 1.1}, {'d': 60000, 'absent': True}]); await p.wait(4600)
            rs = await p.E('__T.rot.sum')
            ok('raising the hand into frame and dropping it out → |pitch| < 4°', abs(rs[1]) < 0.07, f'Σpitch {math.degrees(rs[1]):.2f}°, Σyaw {math.degrees(rs[0]):.2f}°')
            await p.E("XmasScene.setMode('tree')"); await p.script([hold('fist', 3000, cx=0.62)]); await p.wait(3000); await p.reset_counters()
            await p.script([{'d': 180, 'ext': POSE['fist'], 'cx0': 0.62, 'cx1': 0.32}, hold('fist', 250, cx=0.32), {'d': 1100, 'ext': POSE['fist'], 'cx0': 0.32, 'cx1': 0.62}, hold('fist', 60000, cx=0.62)])
            await p.wait(330); vy = (await p.S())['vy']; await p.wait(1900)
            fl = await p.E('__T.fl'); rs = await p.E('__T.rot.sum')
            ok('swipe → inertia handed to the scene and not cancelled by the hand', len(fl) >= 1 and fl[0][1] and fl[0][0] > 0 and vy > 0.5, f'fling {fl}, scene vy right after {vy:.2f}')
            ok('slow return stroke after a swipe barely rotates back', rs[0] > 0.5, f'net drag {math.degrees(rs[0]):.0f}°')
            # mouse priority
            await p.script([hold('open', 1200, cx=0.6)]); await p.wait(400); await p.E("XmasScene.setMode('galaxy')"); await p.wait(2500)
            await p.script([hold('open', 600, cx=0.6), {'d': 1500, 'ext': POSE['open'], 'cx0': 0.6, 'cx1': 0.35}, hold('open', 60000, cx=0.35)]); await p.wait(500)
            await p.reset_counters(); vs = p.pg.viewport_size; await p.pg.mouse.move(vs['width'] // 2, vs['height'] // 2); await p.pg.mouse.down(); await p.wait(1400)
            rot_during = await p.E('__T.rot'); await p.pg.mouse.up()
            ok('mouse/touch drag has priority: gesture rotation refused while the pointer is down', rot_during['refused'] > 0 and abs(rot_during['sum'][0]) < 1e-6, rot_during)
            # mode change protection: galaxy must reach its tilted view although the hand keeps moving
            await p.E("XmasScene.setMode('tree')"); await p.script([hold('fist', 1500, cx=0.6)]); await p.wait(2600); await p.reset_counters()
            await p.script([morph('fist', 'open', 2600, move=200, stagger=40, cx0=0.6, cx1=0.4), hold('open', 60000, cx=0.4)]); await p.wait(2700)
            S3 = await p.S()
            rs3 = await p.E('__T.rot.sum')
            # Stage 3.2: in tree/galaxy the hand may already turn the yaw during the transition; the pitch still completes
            ok('mode change: galaxy tilt still reached while the hand keeps turning the yaw', S3['mode'] == 'galaxy' and S3['pitch'] > 0.5 and abs(rs3[0]) > 0.05, f"pitch {S3['pitch']:.2f} (target 0.60), yaw from hand {math.degrees(rs3[0]):.0f}°, refused {await p.E('__T.rot.refused')}")
            # recenter protection
            await p.script([{'d': 3000, 'ext': POSE['open'], 'cx0': 0.4, 'cx1': 0.6}, hold('open', 60000, cx=0.6)]); await p.wait(600)
            await p.reset_counters(); await p.pg.keyboard.press('r'); await p.wait(250)
            ref = await p.E('__T.rot.refused'); await p.wait(1500); S4 = await p.S()
            ok('recenter (R): gesture rotation waits until the view has settled', ref > 0 and abs(S4['pitch'] - 0.6) < 0.05, f"refused {ref}, pitch {S4['pitch']:.2f}")
            # greeting limits
            await p.script([hold('two', 1200, cx=0.6)]); await p.wait(2600); await p.reset_counters()
            await p.script([{'d': 1500, 'ext': POSE['two'], 'cx0': 0.6, 'cx1': 0.15}, hold('two', 60000, cx=0.15)]); await p.wait(1300)
            S5 = await p.S(); dev_yaw = abs(S5['yaw'] - S5['front'])
            ok('greeting: gesture rotation stays within the existing limit (≈±20°, soft to 25°)', S5['mode'] == 'g2' and 0.05 < dev_yaw <= 0.35 * 1.25 + 0.02, f'{math.degrees(dev_yaw):.1f}° from front')
            await p.reset_counters(); await p.wait(3500); S6 = await p.S()
            ok('greeting: hand still → view returns to the front', abs(S6['yaw'] - S6['front']) < 0.03, f"{math.degrees(abs(S6['yaw'] - S6['front'])):.1f}° · rotate calls meanwhile {await p.E('__T.rot.calls')}")
            ok('greeting: swipes never fling', await p.E("XmasScene.fling(3,0)") is False)
            # hand switch
            await p.E("XmasScene.setMode('tree')"); await p.script([hold('fist', 1500, cx=0.75)]); await p.wait(2600); await p.reset_counters()
            await p.script([hold('fist', 300, cx=0.75), hold('fist', 60000, cx=0.25)]); await p.wait(1200)
            ok('tracking jumps to another hand → no rotation spike', abs((await p.E('__T.rot.sum'))[0]) < 0.02, f"{math.degrees((await p.E('__T.rot.sum'))[0]):.2f}°")

            # ================= hints =================
            await p.script([hold('fist', 600), {'d': 60000, 'ext': [0, 1, 0, 0]}]); await p.wait(3000)
            ok('unsupported pose held → one gentle hint', '试试指南里的五种手势' in await p.E("document.getElementById('whisper').textContent"), await p.E("document.getElementById('whisper').textContent"))

            # ================= preview, visibility, camera off/on =================
            await p.script([hold('open', 60000)]); await p.wait(600)
            await p.pg.keyboard.press('v'); a = await p.stats(); await p.wait(1500); b3 = await p.stats()
            ok('preview hidden → recognition keeps running', await p.E('XmasUI.state.preview') is False and b3['done'] - a['done'] > 25 and await p.E('XmasUI.state.camera') == 'on', f"{b3['done'] - a['done']} results / 1.5 s")
            await p.pg.keyboard.press('v')
            await p.E("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'))")
            await p.wait(300); a = await p.stats(); await p.wait(1200); b4 = await p.stats()
            ok('tab hidden → inference paused', b4['done'] == a['done'], f"{b4['done'] - a['done']} results while hidden")
            await p.E("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'))")
            await p.wait(1200); b5 = await p.stats()
            ok('tab visible again → inference resumes', b5['done'] - b4['done'] > 20)
            tracks = "(document.getElementById('video').srcObject?document.getElementById('video').srcObject.getTracks().map(t=>t.readyState):[])"
            await p.E(f"window.__tr=()=>{tracks}; window.__keep=document.getElementById('video').srcObject")
            await p.pg.keyboard.press('c'); await p.wait(400); a = await p.stats(); await p.wait(1000); b6 = await p.stats()
            ok('camera off → every video track ended, recognizer stopped, no more inference', await p.E("__keep.getTracks().every(t=>t.readyState==='ended')") and await p.E('!__xmasGesture.active') and b6['done'] == a['done'] and await p.E("document.getElementById('video').srcObject===null"))
            for i in range(3):
                await p.cam_on(); await p.wait(500); await p.pg.keyboard.press('c'); await p.wait(300)
            ok('camera on/off ×3 → engine initialised only once, no leaks of state', await p.E('__xmasGesture.eng.inits') == 1 and await p.E("XmasUI.state.camera") == 'off', f"inits {await p.E('__xmasGesture.eng.inits')}")
            await p.E("XmasUI._dev.autoStep()") if False else None
            # quality re-upgrade once after the camera stops
            await p.cam_on(); await p.E("XmasUI._dev.autoStep()"); t1 = await p.E('XmasUI.state.tier'); await p.pg.keyboard.press('c'); await p.wait(300)
            ok('quality step taken while the camera ran is retried once after it stops', t1 != 'fine' and await p.E('XmasUI.state.tier') == 'fine', f'{t1} → {await p.E("XmasUI.state.tier")}')
            # track ended (camera unplugged)
            await p.cam_on(); await p.wait(300)
            await p.E("document.getElementById('video').srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended'))"); await p.wait(400)
            ok('camera disconnected → "没有可用的摄像头", recognizer stopped', '没有可用的摄像头' in await p.E("document.getElementById('status').innerText") and await p.E('!__xmasGesture.active'), await p.E("document.getElementById('status').innerText"))
            # diagnostics export
            await p.wait(8500)
            await p.cam_on(); await p.script([hold('open', 60000)]); await p.wait(800)
            await p.pg.keyboard.press('d'); await p.wait(300)
            vis = await p.E("getComputedStyle(document.getElementById('gdiag')).display")
            async with p.pg.expect_download() as dl: await p.pg.click('#gdExp')
            d = await dl.value; data = json.load(open(await d.path()))
            ok('dev: diagnostics HUD (D) and JSON export with frames, events, params, stats', vis == 'block' and len(data['frames']) > 10 and 'gesture' in data['params'] and data['stats']['where'] == 'worker' and any(e['type'] == 'ready' for e in data['events']),
               f"{len(data['frames'])} frames, {len(data['events'])} events, keys {sorted(data['frames'][-1].keys())[:8]}…")
            # live parameter edit
            await p.E("__xmasGesture.params.inference.hz=15"); await p.wait(2500); a = await p.stats(); await p.wait(2000); b7 = await p.stats()
            ok('dev: parameters are live (inference.hz 30 → 15)', 12 <= (b7['done'] - a['done']) / 2 <= 17, f"{(b7['done'] - a['done']) / 2:.1f} Hz")
            await p.E("__xmasGesture.params.inference.hz=30")
            await ctx.close()

            # ================= failure paths (fresh pages) =================
            await ctl('worker=broken'); ctx, p = await fresh(); await p.open(); await p.cam_on(); await p.script([hold('open', 60000)]); await p.wait(1500)
            st = await p.stats()
            ok('Worker fails → automatic main-thread fallback (capped at 15 Hz), gestures still work', st['where'] == 'main' and st['fallback'] and st['hz'] == 15 and await p.E('XmasScene.mode') == 'galaxy', {k: st[k] for k in ('where', 'hz', 'fallback')})
            await ctx.close()
            await ctl('model=404'); ctx, p = await fresh(); await p.open(); await p.cam_on(False); await p.wait(2500)
            ok('model missing → "手势识别暂时无法启动", camera released, rest of the work usable', '手势识别暂时无法启动' in await p.E("document.getElementById('status').innerText") and await p.E('XmasUI.state.camera') == 'off',
               await p.E("document.getElementById('status').innerText"))
            await p.pg.keyboard.press('g'); await p.wait(300); ok('…keyboard still switches forms after the failure', await p.E('XmasScene.mode') == 'galaxy')
            await ctx.close()
            await ctl('delay=2500'); ctx, p = await fresh(); await p.open(); await p.cam_on(False); await p.wait(600); await p.pg.keyboard.press('c'); await p.wait(3200)
            ev = await p.E('__xmasGesture.diag.events.map(e=>e.type)')
            ok('camera switched off while the model is still loading → nothing starts afterwards', 'ready' not in ev and await p.E('XmasUI.state.camera') == 'off' and await p.E('!__xmasGesture.active'), ev)
            await ctl(); await p.cam_on(); await p.wait(400)
            ok('…and the next camera start works immediately (engine already loaded)', await p.E('XmasGesture.state.ready') and await p.E('__xmasGesture.eng.inits') == 1, json.dumps({'ready': await p.E('XmasGesture.state.ready'), 'inits': await p.E('__xmasGesture.eng.inits'), 'ev': await p.E('__xmasGesture.diag.events.map(e=>e.type)')}))
            await ctx.close()
            # race: camera switched off while video playback is still starting (slow device)
            ctx, p = await fresh(); await ctx.add_init_script("const _pl=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){return new Promise(r=>setTimeout(r,1500)).then(()=>_pl.call(this))}")
            await p.open(); await p.E("window.__gum=[];const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>g(c).then(s=>{__gum.push(s);return s});0")
            await p.pg.keyboard.press('c'); await p.wait(600); await p.pg.keyboard.press('c'); await p.wait(2600)
            ok('camera switched off while playback is still starting → stays off, tracks released, recognizer idle',
               await p.E("XmasUI.state.camera") == 'off' and await p.E("__gum.every(s=>s.getTracks().every(t=>t.readyState==='ended'))") and await p.E('!__xmasGesture.active') and 'start' not in await p.E('__xmasGesture.diag.events.map(e=>e.type)'),
               {'camera': await p.E("XmasUI.state.camera"), 'events': await p.E('__xmasGesture.diag.events.map(e=>e.type)')})
            await p.pg.keyboard.press('c'); await p.wait(4000)
            evs = await p.E('__xmasGesture.diag.events.map(e=>e.type)')
            ok('…reopening afterwards starts the recognizer exactly once (the abandoned start does not resume)', evs.count('start') == 1 and await p.E("XmasUI.state.camera") == 'on', evs)
            await ctx.close()
            # production isolation (+ saved dev overrides must be ignored)
            await ctl(); ctx, p = await fresh(); await p.open(dev=False)
            await p.E("localStorage.setItem('xmas-tree.v2.gesture-params',JSON.stringify({inference:{hz:5}}))"); await p.open(dev=False)
            ok('production: no dev panel, no diagnostics HUD, no __xmasGesture / __cap', await p.E("!document.querySelector('.devp')&&!document.getElementById('gdiag')&&!window.__xmasGesture&&!window.__cap"))
            await p.cam_on(); await p.script([hold('open', 60000)]); await p.wait(2600)
            n0 = await p.E('__T.det||0'); await p.wait(2000); n1 = await p.E('__T.det||0')
            ok('production ignores saved dev parameter overrides', (n1 - n0) / 2 > 20, f'{(n1 - n0) / 2:.1f} Hz (override asked for 5)')
            ok('production: gestures drive the scene', await p.E('XmasScene.mode') == 'galaxy')
            await ctx.close()
            await b.close()
            # permission denied (no auto-accept flag)
            # headless Chromium cannot show a real permission prompt, so the browser's refusal is reproduced exactly as it reaches the page
            b = await pw.chromium.launch(executable_path=CH, args=['--use-fake-device-for-media-stream'] + GL)
            ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); await ctx.add_init_script(INIT)
            await ctx.add_init_script("navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Permission denied','NotAllowedError'))")
            pg = await ctx.new_page(); p = P(pg)
            pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
            await p.open(); await p.cam_on(False); await p.wait(1500)
            ok('camera permission denied → message, recognizer never started', '权限' in await p.E("document.getElementById('status').innerText") and 'start' not in await p.E('__xmasGesture.diag.events.map(e=>e.type)'),
               await p.E("document.getElementById('status').innerText"))
            await b.close()
        ok('no page errors in any of the runs', not errs, errs[:5])
    finally:
        srv.terminate()
    json.dump(R, open('gesture_integration_results.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n{sum(r['pass'] for r in R)} / {len(R)} passed")

if __name__ == '__main__':
    asyncio.run(main())
