"""Stage 4.0 · background music — browser tests on the built page with the real prepared MP3 files.
Real ui.js music logic, real <audio> decoding/playback in headless Chromium (no speakers: the audio clock still runs).
three.js = TEST-ONLY null-render stand-in. Headless Chromium always allows autoplay, so the "browser blocks autoplay"
cases use a TEST-ONLY stand-in of Chrome's rule: HTMLMediaElement.play() rejects with NotAllowedError until the page
has received a trusted pointerup / touchend / click / keydown (sticky user activation). Real browsers' autoplay and
the sound itself are for the human check.
Usage: python music_40.py <dist>"""
import asyncio, json, os, subprocess, sys, urllib.request
from playwright.async_api import async_playwright

DIST = sys.argv[1] if len(sys.argv) > 1 else '../dist'; PORT = 8815
URL = f'http://127.0.0.1:{PORT}/index.html'
R = []
def ok(name, cond, info=''):
    R.append({'name': name, 'pass': bool(cond), 'info': str(info)}); print(('PASS' if cond else 'FAIL'), name, '—', info, flush=True)
def ctl(q=''): urllib.request.urlopen(f'http://127.0.0.1:{PORT}/__ctl?{q}').read()
def reqlog(): return json.loads(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/__reqlog').read())
BLOCK = """(()=>{let act=false;const on=e=>{if(e.isTrusted&&(e.type!=='keydown'||!/^(escape|shift|control|alt|meta|tab)$/i.test(e.key)))act=true;};
  for(const t of ['pointerup','touchend','click','keydown'])addEventListener(t,on,true);
  const play=HTMLMediaElement.prototype.play;window.__blockedPlays=0;
  HTMLMediaElement.prototype.play=function(){if(!act){window.__blockedPlays++;return Promise.reject(new DOMException('play() needs a user gesture','NotAllowedError'));}return play.call(this);};})();"""

class Page:
    def __init__(s, pg): s.pg = pg; s.E = pg.evaluate
    async def open(s, wait=2200):
        await s.pg.goto(URL); await s.pg.wait_for_function('!!window.XmasScene', timeout=120000); await s.pg.wait_for_timeout(wait)
    async def M(s): return await s.E('XmasUI.music')
    async def until(s, js, ms=6000):
        try: await s.pg.wait_for_function(js, timeout=ms); return True
        except Exception: return False
    async def cls(s, c): return await s.E(f"document.getElementById('ui').classList.contains('{c}')")
    async def prefs(s):
        await s.pg.wait_for_timeout(350); return await s.E("JSON.parse(localStorage.getItem('xmas-tree.v2.prefs')||'null')")

async def main():
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE)
    srv.stdout.readline(); errs = []
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch()
            async def new(block=False, storage=None, vp=(1280, 800), touch=False):
                ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=touch)
                if storage is not None: await ctx.add_init_script(f"if(!sessionStorage.__seeded){{localStorage.setItem('xmas-tree.v2.prefs',{json.dumps(json.dumps(storage))});sessionStorage.__seeded=1;}}")
                if block: await ctx.add_init_script(BLOCK)
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
                return ctx, Page(pg)

            # ================= A · autoplay allowed, first visit =================
            ctl(); reqlog(); ctx, p = await new()
            await p.pg.goto(URL); await p.pg.wait_for_function('!!window.XmasScene', timeout=120000)
            early = [r for r in reqlog() if r.startswith('/music/')]
            await p.pg.wait_for_timeout(2500); m = await p.M()
            ok('no music is downloaded before the scene is up', not early, early)
            ok('first visit: music on, We Wish You a Merry Christmas, volume 30 %, looping', m['pref'] and m['track'] == 'we-wish-you' and abs(m['volume'] - .3) < 1e-6 and m['loop'], m)
            ok('autoplay allowed → it actually plays, faded in to the volume', m['state'] == 'play' and not m['paused'] and abs(m['el'] - .3) < .01 and m['time'] > 0.3, m)
            ok('the quick button shows playing only now (bars, aria-pressed)', await p.cls('playing') and await p.E("document.getElementById('bMus').getAttribute('aria-pressed')") == 'true')
            got = sorted(set(r for r in reqlog() if r.startswith('/music/')))
            ok('only the current track was downloaded', got == ['/music/we-wish-you.mp3'], got)
            # pause, then nothing may resume it
            await p.pg.click('#bMus'); await p.pg.wait_for_timeout(700); m = await p.M()
            ok('quick button pauses: preference off, faded out, element paused, bars gone', m['state'] == 'off' and not m['pref'] and m['paused'] and not await p.cls('playing'), m)
            await p.pg.mouse.click(640, 420); await p.pg.keyboard.press('g'); await p.pg.wait_for_timeout(300); await p.pg.keyboard.press('2')
            await p.pg.click('.form[data-m=tree]'); await p.pg.click('#bCam'); await p.pg.wait_for_timeout(1500)
            await p.pg.mouse.move(600, 400); await p.pg.mouse.down(); await p.pg.mouse.move(760, 410, steps=5); await p.pg.mouse.up()
            await p.pg.click('#bMenu'); await p.pg.wait_for_timeout(400); await p.pg.keyboard.press('Escape'); await p.pg.wait_for_timeout(800); m = await p.M()
            ok('after a pause: clicks, form changes, camera button, drag, menu → still paused', m['state'] == 'off' and m['paused'] and not m['pref'], m)
            ok('pause is remembered', (await p.prefs())['music'] is False)
            # choose another song while paused → remembered, not played, not downloaded
            reqlog(); await p.E("XmasUI.sheet(true)"); await p.pg.wait_for_timeout(500)
            await p.pg.click('#tracks [data-id=silent-night]'); await p.pg.wait_for_timeout(900); m = await p.M()
            ok('choosing a song while paused does not start it (and does not download it)', m['state'] == 'off' and m['paused'] and m['track'] == 'silent-night' and not [r for r in reqlog() if 'silent' in r], m)
            ok('settings show the chosen song and the switch off', await p.E("document.querySelector('#tracks [data-id=silent-night]').getAttribute('aria-checked')") == 'true' and await p.E("document.getElementById('sMus').getAttribute('aria-checked')") == 'false')
            # play from the settings switch
            await p.pg.click('#sMus'); await p.until("XmasUI.music.state==='play'"); await p.pg.wait_for_timeout(1300); m = await p.M()
            ok('settings switch plays the chosen song', m['state'] == 'play' and m['src'].endswith('silent-night.mp3') and m['pref'] and abs(m['el'] - .3) < .01, m)
            ok('the playing song is marked in the list', await p.E("document.querySelector('#tracks [data-id=silent-night]').classList.contains('live')"))
            # switch while playing: fade out → change → fade in
            await p.E("window.__vs=[];window.__vt=setInterval(()=>__vs.push([XmasUI.music.el,XmasUI.music.src]),20)")
            await p.pg.click('#tracks [data-id=original]'); await p.until("XmasUI.music.state==='play'&&XmasUI.music.src.endsWith('original.mp3')"); await p.pg.wait_for_timeout(1500)
            vs = await p.E("clearInterval(__vt),__vs"); m = await p.M()
            low = min(v[0] for v in vs); before = [v[0] for v in vs if 'silent' in v[1]]; after = [v[0] for v in vs if 'original' in v[1]]
            ok('switching while playing fades out, changes, fades back in', m['state'] == 'play' and m['src'].endswith('original.mp3') and low < .03 and before and after and after[0] < .05 and abs(m['el'] - .3) < .01,
               f'min volume {low:.3f}, first volume on new song {after[0] if after else None}, final {m["el"]:.3f}')
            # volume
            await p.E("const i=document.getElementById('volIn2');i.value=50;i.dispatchEvent(new Event('input'))"); await p.pg.wait_for_timeout(200)
            m = await p.M(); ok('volume slider sets the level live and both sliders follow', abs(m['el'] - .5) < .01 and await p.E("document.getElementById('volIn').value") == '50', m['el'])
            await ctx.close()

            # ---- loop and rapid actions on a page where the element is reachable (TEST-ONLY capture of new Audio) ----
            ctl(); ctx, p = await new()
            await p.pg.add_init_script("(()=>{const A=window.Audio;window.Audio=function(...a){const e=new A(...a);window.__au=e;return e;};window.Audio.prototype=A.prototype;})()")
            await p.open(2800)
            await p.until("__au&&__au.duration>0"); await p.E("__au.currentTime=__au.duration-0.6"); await p.pg.wait_for_timeout(1800); m = await p.M()
            ok('single-track loop: at the end it starts again (no stop)', m['state'] == 'play' and not m['paused'] and m['time'] < 3, f"t={m['time']:.2f}s")
            # rapid switching, then a pause in the middle of a switch
            await p.E("XmasUI.sheet(true)"); await p.pg.wait_for_timeout(400)
            for tid in ['silent-night', 'original', 'we-wish-you', 'silent-night']:
                await p.pg.click(f'#tracks [data-id={tid}]'); await p.pg.wait_for_timeout(60)
            await p.until("XmasUI.music.state==='play'"); await p.pg.wait_for_timeout(1500); m = await p.M()
            ok('four quick switches → plays the last one, nothing stuck', m['state'] == 'play' and m['src'].endswith('silent-night.mp3') and not m['paused'] and abs(m['el'] - .3) < .01, m)
            await p.pg.click('#tracks [data-id=original]'); await p.pg.wait_for_timeout(120); await p.pg.click('#sMus'); await p.pg.wait_for_timeout(1500); m = await p.M()
            ok('pause during a switch wins: silent, paused, preference off', m['state'] == 'off' and m['paused'] and not m['pref'], m)
            await p.pg.click('#sMus'); await p.pg.wait_for_timeout(80); await p.pg.click('#sMus'); await p.pg.wait_for_timeout(80); await p.pg.click('#sMus')
            await p.until("XmasUI.music.state==='play'"); await p.pg.wait_for_timeout(1500); m = await p.M()
            ok('play / pause / play in 160 ms → ends playing the chosen song at full level', m['state'] == 'play' and m['src'].endswith('original.mp3') and abs(m['el'] - .3) < .01 and not m['paused'], m)
            # slow network: switch while the next song is still loading, then pause
            ctl('musicdelay=1500'); await p.pg.click('#tracks [data-id=we-wish-you]'); await p.pg.wait_for_timeout(500)
            mid = await p.M(); ok('while the next song loads: shows loading, not playing', mid['state'] == 'load' and not await p.cls('playing') and await p.cls('mus-load'), mid['state'])
            await p.pg.click('#sMus'); await p.pg.wait_for_timeout(2500); m = await p.M(); ctl()
            ok('pause while loading → stays paused when the data arrives', m['state'] == 'off' and m['paused'], m)
            # error
            await p.E("XmasUI.sheet(false)"); await p.pg.wait_for_timeout(500)
            await p.E("XmasUI.pickTrack('silent-night')"); ctl('music=404'); await p.pg.click('#bMus'); await p.until("XmasUI.music.state==='err'", 6000); m = await p.M()
            wh = await p.E("document.getElementById('whisper').textContent")
            ok('missing file → error state, a short message, nothing shown as playing', m['state'] == 'err' and not await p.cls('playing') and '没能载入' in wh, f"{m['state']} · {wh}")
            ok('…and the settings say so', await p.E("document.getElementById('musSt').textContent") == '没能载入')
            ctl(); await p.pg.click('#bMus'); ok('after the file is back, the button plays again', await p.until("XmasUI.music.state==='play'"))
            await ctx.close()

            # ================= B · autoplay blocked (TEST-ONLY stand-in) =================
            ctl(); reqlog(); ctx, p = await new(block=True); await p.open(2500); m = await p.M()
            ok('blocked: preference on, waiting for a gesture — not shown as playing', m['state'] == 'wait' and m['pref'] and not await p.cls('playing') and await p.cls('mus-wait'), m)
            ok('blocked: quick button says it will play on first tap', await p.E("document.getElementById('bMus').getAttribute('aria-pressed')") == 'false' and '等待' in await p.E("document.getElementById('bMus').getAttribute('aria-label')"))
            await p.E("XmasUI.sheet(true)"); await p.pg.wait_for_timeout(300)
            ok('blocked: settings show switch on + “轻点任意处开始”', await p.E("document.getElementById('sMus').getAttribute('aria-checked')") == 'true' and await p.E("document.getElementById('musSt').textContent") == '轻点任意处开始')
            await p.E("XmasUI.sheet(false)"); await p.pg.wait_for_timeout(500)
            await p.pg.mouse.click(700, 420); ok('first click on the scene starts the music', await p.until("XmasUI.music.state==='play'"))
            await ctx.close()
            for how, act in [('M key', "await p.pg.keyboard.press('m')"), ('quick button', "await p.pg.click('#bMus')"), ('camera button', "await p.pg.click('#bCam')"), ('touch tap', None)]:
                touch = how == 'touch tap'; ctx, p = await new(block=True, touch=touch, vp=(390, 844) if touch else (1280, 800)); await p.open(2500)
                if touch: await p.pg.touchscreen.tap(195, 420)
                else: exec(compile('async def _f(p):\n    ' + act, '<a>', 'exec'), globals()); await globals()['_f'](p)
                okp = await p.until("XmasUI.music.state==='play'"); m = await p.M()
                ok(f'blocked → {how} starts it (and does not toggle it straight off)', okp and m['pref'], m['state']); await ctx.close()
            # choosing a song while waiting starts that song, not the default first
            ctx, p = await new(block=True); reqlog(); await p.open(2500); await p.E("XmasUI.sheet(true)"); await p.pg.wait_for_timeout(500)
            await p.pg.click('#tracks [data-id=silent-night]'); await p.until("XmasUI.music.state==='play'"); m = await p.M()
            ok('blocked → tapping a song in the settings starts that song directly', m['state'] == 'play' and m['src'].endswith('silent-night.mp3') and not [r for r in reqlog() if 'we-wish' in r], m['src'])
            await ctx.close()
            # turning the switch off while waiting → later taps do nothing
            ctx, p = await new(block=True); await p.open(2500); await p.E("XmasUI.sheet(true)"); await p.pg.wait_for_timeout(400)
            await p.pg.click('#sMus'); await p.pg.wait_for_timeout(300); await p.E("XmasUI.sheet(false)"); await p.pg.wait_for_timeout(400)
            await p.pg.mouse.click(700, 420); await p.pg.keyboard.press('g'); await p.pg.wait_for_timeout(1200); m = await p.M()
            ok('blocked, switched off before any tap → later taps never start it', m['state'] == 'off' and m['paused'] and not m['pref'], m); await ctx.close()

            # ================= C · stored preferences =================
            ctx, p = await new(storage={'v': 3, 'palette': 'frost', 'custom': None, 'snow': True, 'snowSpeed': 'normal', 'spin': 'normal', 'quality': 'auto', 'volume': .45, 'music': False, 'track': 'original', 'preview': True, 'taught': True})
            reqlog(); await p.open(2500); m = await p.M()
            ok('stored v3 “music off” (the user\'s own pause) is respected: nothing plays, nothing downloads', m['state'] == 'off' and m['paused'] and not [r for r in reqlog() if r.startswith('/music/')], m)
            ok('stored song and volume are restored', m['track'] == 'original' and abs(m['volume'] - .45) < 1e-6 and await p.E("document.getElementById('volIn').value") == '45')
            await p.pg.click('#bMus'); await p.until("XmasUI.music.state==='play'"); await p.pg.wait_for_timeout(1400); m = await p.M()
            ok('…and play uses them', m['src'].endswith('original.mp3') and abs(m['el'] - .45) < .02, m)
            await p.pg.reload(); await p.pg.wait_for_function('!!window.XmasScene'); await p.pg.wait_for_timeout(2600); m = await p.M()
            ok('after turning it on and reloading, it plays again (preference saved)', m['state'] == 'play' and m['pref'] and m['track'] == 'original', m); await ctx.close()
            # Stage 4.4 · migration v2 → v3: a v2 'music off' (in practice a pause pressed while testing Stage 4.0–4.3) is switched back on once
            v2 = {'v': 2, 'palette': 'frost', 'custom': None, 'snow': True, 'snowSpeed': 'slow', 'spin': 'fast', 'quality': 'fine', 'volume': .45, 'music': False, 'track': 'silent-night', 'preview': True, 'taught': True}
            ctx, p = await new(storage=v2); await p.open(2500); st = await p.E('XmasUI.state.prefs'); m = await p.M()
            saved = json.loads(await p.E("localStorage.getItem('xmas-tree.v2.prefs')"))
            ok('v2 data: music back on once, every other setting kept, v3 written at once', st['music'] is True and st['v'] == 3 and st['palette'] == 'frost' and st['spin'] == 'fast' and st['snowSpeed'] == 'slow' and st['quality'] == 'fine' and abs(st['volume'] - .45) < 1e-6 and st['track'] == 'silent-night' and saved['v'] == 3 and saved['music'] is True, (st, saved))
            ok('v2 data: then plays (or waits for a tap)', m['state'] in ('play', 'load', 'wait'), m['state'])
            await p.pg.click('#bMus'); await p.until("XmasUI.music.state==='off'"); await p.pg.reload(); await p.pg.wait_for_function('!!window.XmasScene'); await p.pg.wait_for_timeout(2600); m = await p.M()
            ok('after the migration, pausing and reloading stays off (the migration never repeats)', m['state'] == 'off' and not m['pref'], m); await ctx.close()
            # migration from Stage 2.x–3.2 data
            v1 = {'v': 1, 'palette': 'rose', 'custom': None, 'snow': False, 'quality': 'smooth', 'volume': .55, 'preview': False, 'taught': True}
            ctx, p = await new(storage=v1); await p.open(2500); st = await p.E('XmasUI.state.prefs'); m = await p.M()
            ok('v1 data: settings kept, music on by default, old 55 % default → 30 %', st['palette'] == 'rose' and st['snow'] is False and st['quality'] == 'smooth' and st['preview'] is False and st['music'] is True and abs(st['volume'] - .3) < 1e-6 and st['track'] == 'we-wish-you' and st['spin'] == 'normal' and st['snowSpeed'] == 'normal' and st['v'] == 3, st)
            ok('v1 data: plays by default', m['state'] in ('play', 'load'), m['state']); await ctx.close()
            ctx, p = await new(storage={**v1, 'volume': .7}); await p.open(1800)
            ok('v1 data with a volume the user chose (70 %) keeps it', abs((await p.E('XmasUI.state.prefs'))['volume'] - .7) < 1e-6); await ctx.close()
            ctx, p = await new(storage={'v': 3, 'spin': 'warp', 'snowSpeed': 9, 'track': 'nope', 'volume': 'loud', 'music': 'yes'}); await p.open(1800); st = await p.E('XmasUI.state.prefs')
            ok('damaged v3 values fall back to defaults', st['spin'] == 'normal' and st['snowSpeed'] == 'normal' and st['track'] == 'we-wish-you' and abs(st['volume'] - .3) < 1e-6 and st['music'] is True, st); await ctx.close()
            ctx, p = await new(storage='garbage'); await p.open(1800); st = await p.E('XmasUI.state.prefs')
            ok('unreadable data → defaults', st['v'] == 3 and st['music'] is True); await ctx.close()
            ok('camera state is never stored', all(k not in json.dumps(st) for k in ('camera', 'cam')))
            await b.close()
        ok('no page errors', not errs, errs[:5])
    finally:
        srv.terminate()
    json.dump(R, open('music_40_results.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n{sum(r['pass'] for r in R)} / {len(R)} passed")

asyncio.run(main())
