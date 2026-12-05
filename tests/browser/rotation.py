"""Stage 3.2 · rotation continuity — browser tests on the built page.
Real scene.js logic, ui.js, gesture bundle and Worker; three.js = TEST-ONLY null-render stand-in (or real with XT_THREE=real),
MediaPipe = fake runtime returning scripted synthetic landmarks. Measures mechanisms (speed continuity, gates), not feel.
Usage: python rotation_32.py <dist>"""
import asyncio, json, math, os, subprocess, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gesture_integration as G

DIST = sys.argv[1] if len(sys.argv) > 1 else '../dist'
PORT = 8805; G.PAGE = f'http://127.0.0.1:{PORT}/index.html'
R = []
def ok(name, cond, info=''):
    R.append({'name': name, 'pass': bool(cond), 'info': str(info)}); print(('PASS' if cond else 'FAIL'), name, '—', info, flush=True)
REC = "window.__rec=[];(function f(){__rec.push([performance.now(),__cap.S.yaw,__cap.S.pitch,__cap.S.vy,__cap.S.spin,__cap.S.coast,__cap.S.adir,__cap.S.t*1000]);if(__rec.length>4000)__rec.shift();requestAnimationFrame(f)})();0"
def speeds(rec, t0, t1, win=100, clock=0):
    """yaw speed (rad/s) over sliding windows of `win` ms between t0 and t1 (ms, page clock).
    clock=7 measures against the scene's own clock instead (headless frame stalls are clamped there, so the wall clock
    shows false dips and rises); t0/t1 are still page-clock bounds."""
    pts = [(r[clock], r[1]) + tuple(r[2:]) for r in rec if t0 <= r[0] <= t1]; out = []
    j = 0
    for i in range(len(pts)):
        while pts[i][0] - pts[j][0] > win: j += 1
        if pts[i][0] - pts[j][0] >= win * 0.6: out.append(((pts[i][0] + pts[j][0]) / 2, (pts[i][1] - pts[j][1]) / ((pts[i][0] - pts[j][0]) / 1000)))
    return out

async def main():
    env = dict(os.environ)
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE, env=env)
    srv.stdout.readline(); errs = []
    try:
        async with async_playwright() as pw:
            CH = os.environ.get('XT_CHROME'); GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] if CH else []
            b = await pw.chromium.launch(executable_path=CH, args=['--use-fake-device-for-media-stream=fps=30', '--use-fake-ui-for-media-stream'] + GL)
            ctx = await b.new_context(viewport={'width': 960, 'height': 600}, permissions=['camera'])
            await ctx.add_init_script(G.INIT); pg = await ctx.new_page(); p = G.P(pg)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
            await p.open(); await p.E(REC)
            now = lambda: p.E('performance.now()')

            # ---------- scene: coast → idle spin ----------
            for sign in (1, -1):
                await p.E("XmasScene.setMode('tree')"); await p.wait(2600)
                t0 = await now(); await p.E(f"XmasScene.fling({3 * sign},0)"); await p.wait(6500); rec = await p.E('__rec')
                sp = [v * sign for _, v in speeds(rec, t0 + 50, t0 + 6400, 150)]
                tail = sum(sp[-10:]) / 10
                ok(f'coast {"+" if sign > 0 else "−"}3 rad/s → slows smoothly into the idle spin, same direction, never stops',
                   min(sp) > 0.08 and abs(tail - 0.12) < 0.02, f'slowest {min(sp):.3f} rad/s, after 6 s {tail * sign:+.3f} rad/s')
            await p.pg.keyboard.press('r'); await p.wait(2600)
            t0 = await now(); await p.wait(3500); rec = await p.E('__rec'); sp = [v for _, v in speeds(rec, t0, t0 + 3400, 150)]
            ok('R (full recenter) → the idle spin fades in again in the default direction (no reversal)', min(sp) > -0.02 and sp[-1] > 0.1, f'{min(sp):+.3f} … {sp[-1]:+.3f} rad/s')
            # drag stop → spin fades in
            await p.E("XmasScene.rotateBy(0.3,0,'gesture')"); t0 = await now(); await p.wait(5200); rec = await p.E('__rec')
            sp = speeds(rec, t0, t0 + 5200, 150); late = [v for t, v in sp if t > t0 + 2600]
            jumps = max(abs(b2[1] - a[1]) for a, b2 in zip(sp, sp[1:]))
            ok('after a drag stops, the idle spin fades in (no switch-on jump)', max(v for t, v in sp if t < t0 + 2400) < 0.01 and late[-1] > 0.1 and jumps < 0.03, f'largest step between 150 ms windows {jumps:.3f} rad/s, final {late[-1]:.3f}')
            # mouse fling negative → spin keeps that direction
            await p.E("XmasScene.setMode('tree')"); await p.wait(2600)
            await pg.mouse.move(600, 300); await pg.mouse.down(); await pg.mouse.move(380, 300, steps=6); await pg.mouse.up(); t0 = await now()
            await p.wait(6000); rec = await p.E('__rec'); sp = [v for _, v in speeds(rec, t0 + 100, t0 + 6000, 150)]
            ok('mouse flick to the left → coasts and then idles to the left (no reversal)', all(v < 0 for v in sp), f'{sp[0]:+.2f} → {sp[-1]:+.3f} rad/s')

            # ---------- gesture end to end (fake runtime) ----------
            await p.cam_on(); await p.E("XmasScene.setMode('tree')"); await p.script([G.hold('fist', 3000, cx=0.6)]); await p.wait(3200)
            # a) relaxed / unsupported shapes rotate exactly like a fist
            res = {}
            for name, ext in [('fist', G.POSE['fist']), ('relaxed', [0.5, 0.55, 0.5, 0.45]), ('unsupported', [0.1, 0.95, 0.1, 0.1])]:
                await p.script([{'d': 1500, 'ext': ext, 'cx': 0.62}, {'d': 1200, 'ext': ext, 'cx0': 0.62, 'cx1': 0.40}, {'d': 60000, 'ext': ext, 'cx': 0.40}])
                await p.wait(1400); await p.reset_counters(); await p.wait(1700); res[name] = (await p.E('__T.rot.sum'))[0]
                await p.script([{'d': 60000, 'ext': ext, 'cx': 0.40}]); await p.wait(300)
            v = list(res.values())
            ok('end to end: relaxed and unsupported hand shapes rotate like a fist (±15 %)', min(v) > 0.2 and (max(v) - min(v)) / max(v) < 0.15, {k: f'{math.degrees(x):.0f}°' for k, x in res.items()})
            ok('…and none of them switched the form (still the tree)', await p.E('XmasScene.mode') == 'tree')
            # b) leave through the right edge while turning → keeps turning
            await p.script([G.hold('open', 2500, cx=0.62)]); await p.wait(2700)
            await p.script([{'d': 2500, 'ext': G.POSE['open'], 'cx': 0.62}, {'d': 650, 'ext': G.POSE['open'], 'cx0': 0.62, 'cx1': -0.08}, {'d': 60000, 'absent': True}])
            await p.wait(6000)
            rec = await p.E('__rec'); ev = await p.E('__xmasGesture.diag.events')
            ex = [e for e in ev if e['type'] == 'fling' and e.get('kind') == 'exit']
            ok('end to end: hand leaves sideways while turning → exit hand-over accepted', bool(ex) and ex[-1]['accepted'], ex[-1] if ex else [e for e in ev if e['type'] in ('exit', 'fling')][-3:])
            if ex:
                te = ex[-1]['t']; sp = speeds(rec, te - 400, te + 2500, 100)
                before = [v for t, v in sp if te - 200 < t < te - 50]; after = [v for t, v in sp if t > te + 60]; settle = [v for t, v in sp if t > te + 120]
                print('  exit trace', [round(v, 2) for v in before[::4]], '|', [round(v, 2) for v in after[::6]])
                vb = sum(before) / len(before)
                # the coast decays as e^-2t, so the first window after the exit (centred ≈110 ms later) is already ≈20 % slower by design:
                # compare the hand-over speed itself and the coast extrapolated back to the exit moment
                t1 = [t for t, v in sp if t > te + 60][0]; back = after[0] * math.exp(2 * (t1 - te) / 1000); vf = ex[-1]['v']
                ok('…no stop or jump at the hand-over: hand-over speed and coast (at the exit moment) ≈ speed just before (±20 %)', abs(vf - vb) < 0.2 * vb and abs(back - vb) < 0.2 * vb,
                   f'before {vb:.2f} rad/s · handed over {vf:.2f} · coast at exit {back:.2f} (measured {after[0]:.2f} at +{t1 - te:.0f} ms)')
                settle = [v for _, v in speeds(rec, te + 120, te + 2500, 100, clock=7)]
                mono = [(round(a, 3), round(b2, 3)) for a, b2 in zip(settle, settle[1:]) if b2 > a * 1.03 + 0.02]
                # the open hand switched to the galaxy, whose idle spin is 0.05 rad/s: the coast must settle onto it, not stop
                ok('…then it slows smoothly onto the idle spin (no re-acceleration, no stop)', not mono and after[-1] > 0.04, f'{after[0]:.2f} → {after[-1]:.3f} rad/s, mode {await p.E("XmasScene.mode")}, rises {mono[:3]}')
            # c) still hand then leaves → nothing
            await p.script([{'d': 2500, 'absent': True}, G.hold('open', 2600, cx=0.62), {'d': 900, 'ext': G.POSE['open'], 'cx0': 0.62, 'cx1': 0.88}, G.hold('open', 900, cx=0.88), {'d': 60000, 'absent': True}])
            await p.wait(8000)
            ev = await p.E('__xmasGesture.diag.events'); last_exit = [e for e in ev if e['type'] == 'exit'][-1:]
            ok('end to end: hand stopped, then leaves → no hand-over', not [e for e in ev[-6:] if e['type'] == 'fling'] and last_exit and last_exit[0]['why'] != 'exit-fling', last_exit)
            # d) arm dropped out of the bottom while the scene is idle
            await p.script([G.hold('open', 2600, cx=0.5, cy=0.6), {'d': 330, 'ext': G.POSE['open'], 'cx0': 0.5, 'cx1': 0.44, 'cy0': 0.6, 'cy1': 1.12}, {'d': 60000, 'absent': True}])
            await p.wait(2400); await p.reset_counters(); await p.wait(1300)
            ev = await p.E('__xmasGesture.diag.events')
            ok('end to end: arm dropped out of the bottom → no hand-over', not [e for e in ev[-4:] if e['type'] == 'fling'], [e for e in ev if e['type'] == 'exit'][-1:])
            # e) mode change: yaw drag works immediately in tree/galaxy
            await p.script([G.hold('fist', 2500, cx=0.6)]); await p.wait(2700); await p.reset_counters()
            await p.script([{'d': 1000, 'ext0': G.POSE['fist'], 'ext1': G.POSE['open'], 'move': 200, 'stagger': 40, 'cx': 0.6}, {'d': 900, 'ext': G.POSE['open'], 'cx0': 0.6, 'cx1': 0.45}, G.hold('open', 60000, cx=0.45)])
            await p.wait(1350); rot1 = await p.E('__T.rot'); await p.wait(1600); S = await p.S()
            ok('end to end: right after switching to the galaxy, moving the hand already turns it; the tilt still completes', S['mode'] == 'galaxy' and rot1['sum'][0] > 0.05 and S['pitch'] > 0.5, f"yaw within 1.35 s {math.degrees(rot1['sum'][0]):.0f}°, refused {rot1['refused']}, pitch {S['pitch']:.2f}")
            # f) diagnostics carry the new fields
            fr = await p.E('__xmasGesture.diag.frames.slice(-1)[0]')
            ok('dev diagnostics: rotation reason, hand / output / scene speed, coast state per frame', all(k in fr for k in ('rwhy', 'w', 'out', 'sv', 'coast', 'push')), {k: fr.get(k) for k in ('rwhy', 'w', 'out', 'sv', 'coast')})
            await b.close()
        ok('no page errors', not errs, errs[:5])
    finally:
        srv.terminate()
    json.dump(R, open('rotation_32_results.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n{sum(r['pass'] for r in R)} / {len(R)} passed")

asyncio.run(main())
