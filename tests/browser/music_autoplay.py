"""Stage 4.4 · music start-up in a real, headful Chromium (run under Xvfb) with the browser's autoplay policy enforced.
Playwright normally adds --autoplay-policy=no-user-gesture-required and runs evaluate() as a user gesture, which both
hide autoplay blocking; here the flag is removed and the state is read only from console logs of an init script.
Usage: xvfb-run -a python music_autoplay_44.py <dist>"""
import asyncio, os, sys, functools, http.server, threading, json, random
from playwright.async_api import async_playwright
ROOT = sys.argv[1]; PAGE = 'index.html'; R = []
def ok(m, c, d=''): R.append(bool(c)); print('PASS' if c else 'FAIL', m, '' if c else json.dumps(d, ensure_ascii=False)[:600])
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *a): pass
INIT = """(()=>{%s
setInterval(()=>{try{const m=window.XmasUI&&XmasUI.music;if(!m)return;const b=document.getElementById('bMus');
 console.log('MUS '+JSON.stringify({s:m.state,pref:m.pref,paused:m.paused,vol:m.volume,el:m.el,track:m.track,src:m.src,
   pressed:b&&b.getAttribute('aria-pressed'),stored:localStorage.getItem('xmas-tree.v2.prefs')}));}catch(e){}},500);})();"""
async def session(pw, port, blocked, pref=None, steps=()):
    args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
            '--autoplay-policy=' + ('document-user-activation-required' if blocked else 'no-user-gesture-required')]
    # On a workstation the full Chromium binary can run these policy checks off-screen.
    offscreen = os.environ.get('XT_HEADLESS') == '1'
    b = await pw.chromium.launch(headless=offscreen, channel='chromium' if offscreen else None, ignore_default_args=['--autoplay-policy=no-user-gesture-required'], args=args)
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); out = []
    seed = f"if(!sessionStorage.getItem('seeded')){{sessionStorage.setItem('seeded','1');localStorage.setItem('xmas-tree.v2.prefs',{json.dumps(json.dumps(pref))});}}" if pref else ''
    await ctx.add_init_script(INIT % seed); pg = await ctx.new_page()
    pg.on('console', lambda m: out.append(json.loads(m.text[4:])) if m.text.startswith('MUS ') else None)
    await pg.goto(f'http://127.0.0.1:{port}/{PAGE}'); await pg.wait_for_timeout(12000); snaps = [out[-1] if out else None]
    for kind, arg in steps:
        if kind == 'click': await pg.mouse.click(*arg)
        elif kind == 'key': await pg.keyboard.press(arg)
        elif kind == 'reload': await pg.reload()
        await pg.wait_for_timeout(5000 if kind == 'reload' else 3000); snaps.append(out[-1] if out else None)
    await b.close(); return snaps
async def main():
    port = random.randint(9400, 9800)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as pw:
        s = await session(pw, port, blocked=True, steps=[('click', (900, 420))])
        a, c = s
        ok('clean storage, autoplay blocked: preference on, waiting, nothing claims to play', a and a['pref'] and a['s'] == 'wait' and a['paused'] and a['pressed'] == 'false', a)
        ok('clean storage: default track We Wish You…, volume 30 %', a and a['track'] == 'we-wish-you' and abs(a['vol'] - 0.3) < 1e-6, a)
        ok('first click on the scene starts it (state play, audible volume 30 %)', c and c['s'] == 'play' and not c['paused'] and abs(c['el'] - 0.3) < 0.02 and c['pressed'] == 'true', c)
        ok('nothing was stored as "off" on the way', c and json.loads(c['stored'])['music'] is True, c)
        # (the 'autoplay allowed' case is covered by music_40.py in headless Chromium, where it plays at once; this headful
        #  Xvfb Chromium refuses unmuted autoplay even with --autoplay-policy=no-user-gesture-required, so it is not used here)
        v2 = {'v': 2, 'palette': 'emerald', 'custom': None, 'snow': True, 'snowSpeed': 'normal', 'spin': 'normal', 'quality': 'auto', 'volume': 0.3, 'music': False, 'track': 'we-wish-you', 'preview': True, 'taught': True}
        s = await session(pw, port, blocked=True, pref=v2, steps=[('click', (900, 420))])
        ok('stored Stage 4.0–4.3 (v2) "off": migrated on once, waits, then the first click plays', s[0]['pref'] and s[0]['s'] == 'wait' and s[1]['s'] == 'play' and json.loads(s[1]['stored'])['v'] == 3, s)
        v3 = {**v2, 'v': 3}
        s = await session(pw, port, blocked=True, pref=v3, steps=[('click', (900, 420)), ('key', 'g')])
        ok('stored v3 "off" (a user\'s own pause): stays off through clicks and keys, nothing downloads', all(x['s'] == 'off' and x['paused'] and not x['pref'] and not x['src'] for x in s), s)
        s = await session(pw, port, blocked=True, steps=[('click', (900, 420)), ('key', 'm'), ('click', (900, 420)), ('key', 'g'), ('reload', None), ('click', (900, 420))])
        ok('playing after the first click; M pauses it; later clicks and keys never resume it', s[1]['s'] == 'play' and s[2]['s'] == 'off' and s[3]['s'] == 'off' and s[4]['s'] == 'off' and s[4]['paused'], s[:5])
        ok('…and after a reload it stays off, also after a click (preference saved)', s[5]['s'] == 'off' and not s[5]['pref'] and s[6]['s'] == 'off', s[5:])
    print(f'{sum(R)} / {len(R)} passed')
asyncio.run(main())
