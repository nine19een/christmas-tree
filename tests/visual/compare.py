"""Rendered comparison of two builds (real three.js, Chromium + SwiftShader, deterministic manual clock).

Both inputs must support developer mode. For v2.1 use .compare/current, not production dist/.
Every shot starts from the same settled scene with a fixed clock, fixed view and the scene's fixed random seeds;
the developer hook window.__cap (?dev=1) steps the simulation frame by frame.

  shots: 5 states x 5 palettes (4 presets + a custom palette), mid-transition frames, an interrupted transition,
         continuous motion later in time (tree lights, winter night, crest wave), turned views, portrait layout

Usage: python tests/visual/compare.py <dir A> <page A> <dir B> <page B> [out dir]
       (each dir is a complete site: page, gesture-worker.js, vendor/; served from a local HTTP server)
Prints one line per shot (share of pixels that differ by > 0 and > 16 levels, max difference) and a PASS/FAIL line."""
import asyncio, contextlib, functools, http.server, json, pathlib, sys, threading
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

DA, PA, DB, PB = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2], pathlib.Path(sys.argv[3]).resolve(), sys.argv[4]
OUT = pathlib.Path(sys.argv[5] if len(sys.argv) > 5 else 'visual-compare'); OUT.mkdir(parents=True, exist_ok=True)
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
CUSTOM = {'body': '#1f6b5a', 'light': '#ffd9a0', 'accent': '#c8324a'}
STATES = ['tree', 'galaxy', 'g1', 'g2', 'g3']

def plan():
    s = []
    for pal in ['emerald', 'frost', 'rose', 'midnight', 'custom']:
        for st in STATES: s.append(dict(name=f'{pal}-{st}', pal=pal, seq=[(st, 90)]))
    s += [dict(name='tree-galaxy@0.6s', seq=[('tree', 90), ('galaxy', 18)]),
          dict(name='galaxy-g2@0.9s', seq=[('galaxy', 90), ('g2', 27)]),
          dict(name='g2-tree@1.2s', seq=[('g2', 90), ('tree', 36)]),
          dict(name='g1-g3@0.5s', seq=[('g1', 90), ('g3', 15)]),
          dict(name='interrupt tree-galaxy-g3', seq=[('tree', 90), ('galaxy', 15), ('g3', 20)]),
          dict(name='interrupt g3-tree-g1', seq=[('g3', 90), ('tree', 12), ('g1', 30)]),
          dict(name='tree@+12s', seq=[('tree', 450)]),
          dict(name='g2 winter night@+20s', seq=[('g2', 690)]),
          dict(name='g3 crest wave@+20s', seq=[('g3', 690)]),
          dict(name='g1 wreath@+15s', seq=[('g1', 540)]),
          dict(name='tree turned', view=(0.6, 0.15), seq=[('tree', 90)]),
          dict(name='galaxy turned', view=(-0.9, 0.3), seq=[('galaxy', 90)]),
          dict(name='g3 crest turned', view=(0.3, -0.12), seq=[('g3', 90)]),
          dict(name='g2 turned', view=(-0.25, 0.1), seq=[('g2', 90)])]
    return s

async def shoot(pw, url, tag, vp, shots):
    b = await pw.chromium.launch(args=GL)
    pg = await b.new_page(viewport={'width': vp[0], 'height': vp[1]})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    # Waiting for navigation before pausing allowed a variable number of live frames
    # to affect the first captures. Claim the clock before the first animation frame.
    await pg.add_init_script("""addEventListener('xmas:ready', () =>
        queueMicrotask(() => window.__cap.manual(true)), {once: true})""")
    await pg.goto(url + '?dev=1&shot=1&skip=1&fresh=1')
    await pg.wait_for_function('!!window.__cap', timeout=300000)
    if await pg.evaluate('__cap.S.t') != 0:
        raise RuntimeError('The comparison clock was not paused on scene readiness')
    await pg.evaluate("for(const e of document.querySelectorAll('#ui,.devp,#gdiag'))e.style.display='none'")
    files = []
    for sh in shots:
        pal = sh.get('pal', 'emerald')
        if pal == 'custom': await pg.evaluate(f"XmasUI._dev.custom({json.dumps(CUSTOM)})")
        else: await pg.evaluate(f"__cap.pal('{pal}')")
        # same settled tree, same clock and view before every shot
        await pg.evaluate("__cap.manual(true);__cap.mode('galaxy');__cap.adv(240,1/30);__cap.mode('tree');__cap.adv(300,1/30)")
        await pg.evaluate("__cap.set({t:0,yaw:0,pitch:0.04,vy:0,vp:0,last:-9,rc:false,sT0:-100});__cap.U.uT0.value=-100")
        for i, (mode, steps) in enumerate(sh['seq']):
            await pg.evaluate(f"__cap.mode('{mode}')")
            if i == 0 and 'view' in sh:
                await pg.evaluate("__cap.adv(1,1/30)"); y, p = sh['view']; await pg.evaluate(f"__cap.set({{yaw:{y},pitch:{p},vy:0,vp:0,last:-9}})")
            await pg.evaluate(f"__cap.step({steps},1/30)")
        f = OUT / f"{tag}_{sh['name'].replace(' ', '_').replace('@', '_')}.png"; await pg.screenshot(path=str(f)); files.append(f)
    await b.close(); return files, errs

def L(f): return np.asarray(Image.open(f).convert('RGB'), dtype=np.int16)

@contextlib.contextmanager
def site(root, page):
    # Separate loopback servers avoid privileged directory symlinks on Windows.
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(type('Q', (http.server.SimpleHTTPRequestHandler,), {
        'extensions_map': {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm'},
        'log_message': lambda *a: None}), directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        yield f'http://127.0.0.1:{srv.server_port}/{page}'
    finally:
        srv.shutdown()
        srv.server_close()

async def main(url_a, url_b):
    rows = []; identical = 0; total = 0; allerr = []
    async with async_playwright() as pw:
        for vp, shots in [((1280, 800), plan()), ((430, 900), [dict(name=f'portrait-{s}', seq=[(s, 90)]) for s in STATES])]:
            fa, ea = await shoot(pw, url_a, f'A{vp[0]}', vp, shots)
            fb, eb = await shoot(pw, url_b, f'B{vp[0]}', vp, shots)
            allerr += ea + eb
            for sh, x, y in zip(shots, fa, fb):
                d = np.abs(L(x) - L(y)).max(2); total += 1
                same = int(d.max()) == 0; identical += same
                rows.append((sh['name'], vp, (d > 0).mean() * 100, (d > 16).mean() * 100, int(d.max())))
                if not same: Image.fromarray(np.clip(d * 8, 0, 255).astype(np.uint8)).save(OUT / f"diff_{vp[0]}_{sh['name'].replace(' ', '_')}.png")
                else: x.unlink(); y.unlink()          # keep only what differs
    print(f"{'shot':34} {'viewport':10} {'>0 %':>8} {'>16 %':>8} {'max':>4}")
    for n, vp, a, b, m in rows: print(f"{n:34} {vp[0]}x{vp[1]:<5} {a:8.4f} {b:8.4f} {m:4d}")
    print('page errors:', allerr or 'none')
    print(('PASS' if identical == total and not allerr else 'FAIL'), f'{identical}/{total} shots pixel-identical between A ({PA}) and B ({PB})')

    return identical == total and not allerr

with site(DA, PA) as a, site(DB, PB) as b:
    sys.exit(0 if asyncio.run(main(a, b)) else 1)
