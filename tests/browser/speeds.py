"""Stage 4.0 · idle-spin speed and snowfall speed — browser tests on the built page.
Real scene.js motion logic (stepped deterministically through the dev hook), real ui.js controls and preferences;
three.js = TEST-ONLY null-render stand-in (the snow shader is not executed here: its clock uniform is checked instead,
and the visual identity of the default look is checked with real rendering in visual_check.py).
Usage: python speeds_40.py <dist>"""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright

DIST = sys.argv[1] if len(sys.argv) > 1 else '../dist'; PORT = 8817
URL = f'http://127.0.0.1:{PORT}/index.html?dev=1'
R = []
def ok(name, cond, info=''):
    R.append({'name': name, 'pass': bool(cond), 'info': str(info)}); print(('PASS' if cond else 'FAIL'), name, '—', info, flush=True)
DT = 1 / 60

async def main():
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE)
    srv.stdout.readline(); errs = []
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(); ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            E = pg.evaluate
            await pg.goto(URL); await pg.wait_for_function('!!window.XmasScene&&!!window.__cap', timeout=120000); await pg.wait_for_timeout(1500)
            await E("XmasUI.setMusic(false)")
            await E("__cap.manual(true)")
            adv = lambda s: E(f"__cap.adv({round(s / DT)},{DT})")
            yaw = lambda: E("__cap.S.yaw")
            async def idle(mode='tree'):
                await E(f"XmasScene.setMode('{mode}');__cap.S.rc=false;__cap.S.vy=0;__cap.S.last=__cap.S.t-100"); await adv(8)
            async def rate(sec=2.0):
                y0 = await yaw(); await adv(sec); return (await yaw() - y0) / sec
            async def seg(sel, v):
                await E("XmasUI.sheet(true)"); await pg.click(f'{sel} [data-v={v}]'); await E("XmasUI.sheet(false)")

            ok('defaults: idle spin 1×, snowfall 1×', await E('XmasScene.spinSpeed') == 1 and await E('XmasScene.snowSpeed') == 1)
            await adv(1.0)
            ok('default snowfall clock is the scene clock itself (identical frames to Stage 3.2)', await E('__cap.U.uSnT.value===__cap.U.uT.value'), await E('[__cap.U.uSnT.value,__cap.U.uT.value]'))

            # ---------- idle spin speed ----------
            got = {}
            for v, k in [('stop', 0), ('slow', .5), ('normal', 1), ('fast', 1.8)]:
                await seg('#spinSeg', v); await idle('tree'); got[v] = await rate()
            ok('tree idle spin: stop / slow / normal / fast = 0 / 0.06 / 0.12 / 0.216 rad/s', all(abs(got[v] - e) < 0.004 for v, e in [('stop', 0), ('slow', .06), ('normal', .12), ('fast', .216)]), {k: round(v, 4) for k, v in got.items()})
            await seg('#spinSeg', 'fast'); await idle('galaxy'); g = await rate()
            ok('galaxy keeps its own slower spin, scaled the same way (0.09 rad/s at fast)', abs(g - .09) < .004, round(g, 4))
            ok('fastest setting stays gentle: ≥ 29 s per turn of the tree', 2 * 3.14159 / .216 > 29)
            # live change eases (no jump)
            await seg('#spinSeg', 'normal'); await idle('tree'); await seg('#spinSeg', 'fast')
            sp = []
            for _ in range(25): y0 = await yaw(); await adv(0.1); sp.append((await yaw() - y0) / 0.1)
            jumps = max(abs(b2 - a) for a, b2 in zip(sp, sp[1:]))
            ok('changing the speed eases into it (no jump)', abs(sp[0] - .12) < .02 and abs(sp[-1] - .216) < .01 and jumps < .012 and all(b2 >= a - 1e-6 for a, b2 in zip(sp, sp[1:])), f'{sp[0]:.3f} → {sp[-1]:.3f}, largest step {jumps:.4f}')
            await seg('#spinSeg', 'stop'); sp = []
            for _ in range(40): y0 = await yaw(); await adv(0.1); sp.append((await yaw() - y0) / 0.1)
            ok('stop eases down to standing still', sp[-1] == 0 and all(v >= -1e-6 for v in sp) and max(abs(b2 - a) for a, b2 in zip(sp, sp[1:])) < .03, f'{sp[0]:.3f} → {sp[-1]:.4f}')

            # ---------- only the idle spin changes: drag, fling and greeting are the same at every setting ----------
            traces = {}
            for v in ['stop', 'slow', 'normal', 'fast']:
                await seg('#spinSeg', v); await idle('tree')
                await E("__cap.S.yaw=0;__cap.S.spin=0;__cap.S.spinUp=false;__cap.S.coast=false")
                await E("XmasScene.rotateBy(0.3,0,'gesture')"); tr = []
                for _ in range(60): await E(f"__cap.adv(2,{DT})"); tr.append(await E("[__cap.S.yaw,__cap.S.vy]"))
                ok_f = await E("XmasScene.fling(2.0,0)"); vy = []
                for _ in range(90): await E(f"__cap.adv(2,{DT})"); vy.append(await E("__cap.S.vy"))
                traces[v] = (tr, vy, ok_f)
            same_drag = all(traces[v][0] == traces['normal'][0] for v in traces)
            same_fling = all(traces[v][1] == traces['normal'][1] and traces[v][2] for v in traces)
            ok('gesture rotation result is identical at every speed setting (2 s after the drag)', same_drag, f"yaw after 2 s {traces['normal'][0][-1][0]:.4f}")
            ok('fling inertia is identical at every speed setting (3 s of velocity, bit for bit)', same_fling, f"vy 2.0 → {traces['normal'][1][-1]:.4f}")
            for v, k in [('stop', 0), ('fast', 1.8)]:
                await seg('#spinSeg', v); await idle('tree'); await E("XmasScene.fling(3,0)"); sp = []
                for _ in range(70): y0 = await yaw(); await adv(0.1); sp.append((await yaw() - y0) / 0.1)
                if k == 0: ok('stop + fling → coasts down to rest, never reverses', min(sp) >= -1e-6 and sp[-1] < .005, f'{sp[0]:.2f} → {sp[-1]:.4f} rad/s')
                else: ok('fast + fling → coasts down and hands over to the faster spin without a stop (3.2 continuity)', min(sp) > .15 and abs(sp[-1] - .216) < .01, f'slowest {min(sp):.3f}, final {sp[-1]:.3f} rad/s')
            # greeting: no idle spin, same springy front at any setting
            gy = {}
            for v in ['stop', 'fast']:
                await seg('#spinSeg', v); await idle('tree'); await E("__cap.S.yaw=0;__cap.S.spin=0"); await E("XmasScene.setMode('g1')"); await adv(3); await E("__cap.S.vy=0.8;__cap.S.last=__cap.S.t"); ys = []
                for _ in range(40): await adv(0.1); ys.append(await yaw())
                gy[v] = ys
            ok('greeting forms: same small springy range and return to the front at every setting', gy['stop'] == gy['fast'], f"yaw after 4 s {gy['fast'][-1]:.4f}")
            # R full recenter still works with the spin stopped
            await seg('#spinSeg', 'stop'); await idle('tree'); await E("__cap.S.yaw=1.3;__cap.S.pitch=0.3"); await E("XmasScene.recenter(true)"); await adv(4)
            ok('R recenter still returns to the front with the spin stopped', abs(await E('__cap.S.yaw-__cap.S.ty')) < .01 and abs(await rate(1)) < 1e-3)

            # ---------- snowfall speed ----------
            for v, k in [('slow', .55), ('fast', 1.6), ('normal', 1.0)]:
                await seg('#snowSeg', v); s0 = await E('__cap.U.uSnT.value'); await adv(1.0); r = (await E('__cap.U.uSnT.value') - s0) / 1.0
                ok(f'snowfall {v}: its clock runs at {k}×', abs(r - k) < 1e-6, round(r, 6))
            # continuity: the clock never jumps when the speed changes
            await seg('#snowSeg', 'slow'); await adv(0.5); a = await E('[__cap.U.uSnT.value,__cap.S.t]')
            await E("XmasUI.setSnowSpeed('fast')"); await E(f"__cap.adv(1,{DT})"); b2 = await E('[__cap.U.uSnT.value,__cap.S.t]')
            ok('changing snowfall speed: the flake clock continues from where it was (no position jump)', abs((b2[0] - a[0]) - (b2[1] - a[1]) * 1.6) < 1e-9, f'Δclock {b2[0] - a[0]:.6f} over one frame')
            # off: not drawn; speed remembered; back on with that speed
            await E("XmasUI.setSnow(false)"); await adv(4)
            ok('snow off → fades out, then is not drawn at all', await E('__cap.objs.snow.visible') is False and await E('__cap.U.uSnow.value') < 1e-3)
            ok('…its speed row is dimmed but still usable', await E("document.getElementById('rowSnowV').classList.contains('dim')"))
            await seg('#snowSeg', 'slow')
            ok('choosing a speed while the snow is off is remembered', await E('XmasScene.snowSpeed') == .55 and await E('XmasUI.state.prefs.snowSpeed') == 'slow')
            await pg.keyboard.press('s'); await E(f"__cap.adv(1,{DT})")
            ok('S turns it back on: drawn again at the chosen speed', await E('__cap.objs.snow.visible') is True and await E('XmasScene.snowSpeed') == .55 and not await E("document.getElementById('rowSnowV').classList.contains('dim')"))

            # ---------- persistence ----------
            await seg('#spinSeg', 'slow'); await seg('#snowSeg', 'fast'); await E("XmasUI.setSnow(false)"); await pg.wait_for_timeout(400)
            await pg.reload(); await pg.wait_for_function('!!window.XmasScene&&!!window.__cap'); await pg.wait_for_timeout(1500)
            st = await E('XmasUI.state.prefs')
            ok('after reload: spin and snowfall speeds and snow off are restored in the scene and the controls',
               await E('XmasScene.spinSpeed') == .5 and await E('XmasScene.snowSpeed') == 1.6 and await E('XmasScene.snow') is False and st['spin'] == 'slow' and st['snowSpeed'] == 'fast'
               and await E("document.querySelector('#spinSeg [aria-checked=true]').dataset.v") == 'slow' and await E("document.querySelector('#snowSeg [aria-checked=true]').dataset.v") == 'fast', st)
            await pg.wait_for_timeout(3500)
            ok('snow stored off → not drawn after load', await E('__cap.objs.snow.visible') is False)
            await b.close()
        ok('no page errors', not errs, errs[:5])
    finally:
        srv.terminate()
    json.dump(R, open('speeds_40_results.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n{sum(r['pass'] for r in R)} / {len(R)} passed")

asyncio.run(main())
