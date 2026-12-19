"""Stage 2.1 functional regression, re-run for Stage 3.1–4.0 (4.0: the music check follows the new default-on music).
Runs against tests/serve_test.py: real page, scene.js logic, ui.js, dev.js, gesture bundle; three.js is the
TEST-ONLY null-render stand-in (no pixels), so visual checks live elsewhere. One Stage 2.1 check needs real
rendering cost (auto quality stepping down on a slow GPU); it is reproduced by burning frame time in rAF.
Usage: python func.py <dist dir>"""
import asyncio,json,subprocess,sys,os
from playwright.async_api import async_playwright
DIST=sys.argv[1] if len(sys.argv)>1 else '../../dist';PORT=8792;URL=f'http://127.0.0.1:{PORT}/index.html'
R=[]
def ok(name,cond,info=''):R.append((name,bool(cond),str(info)));print(('PASS' if cond else 'FAIL'),name,info)
async def main():
    srv=subprocess.Popen([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'serve_test.py'),DIST,str(PORT)],stdout=subprocess.PIPE)
    try:
        srv.stdout.readline()
        await exercise()
    finally:
        srv.terminate()
        srv.wait(timeout=10)


async def exercise():
    async with async_playwright() as p:
        ch = os.environ.get('XT_CHROME')
        gl = ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
        if os.environ.get('XT_NATIVE_GL') == '1': gl = ['--enable-gpu']
        b = await p.chromium.launch(executable_path=ch, args=gl) if ch else await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1280,'height':800});pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        E=pg.evaluate
        # ---------- production (no dev) ----------
        await pg.goto(URL);await pg.wait_for_function('!!window.XmasScene',timeout=180000);await pg.wait_for_timeout(3500)
        ok('veil lifted',await E("document.getElementById('veil').classList.contains('gone')"))
        ok('first hint shown',await E("document.getElementById('whisper').classList.contains('on')"),await E("document.getElementById('whisper').textContent"))
        ok('no dev surface in production',await E("!window.__cap&&!window.__dev&&!document.querySelector('.devp')&&!XmasUI._dev"))
        ok('no prototype DOM from 1.7',await E("!document.querySelector('.note,.pal,.strip,#reset,#snowBtn')"))
        ok('camera not started',await E("XmasUI.state.camera")=='off')
        for k,m in [('g','galaxy'),('1','g1'),('2','g2'),('3','g3'),('t','tree')]:
            await pg.keyboard.press(k);await pg.wait_for_timeout(250)
            ok(f'key {k.upper()} → {m}',await E('XmasScene.mode')==m and await E("document.querySelector('.form[aria-checked=true]').dataset.m")==m)
        await pg.click('.form[data-m=g2]');await pg.wait_for_timeout(300);ok('rail click → g2',await E('XmasScene.mode')=='g2')
        await pg.keyboard.press('t');await pg.wait_for_timeout(300)
        await pg.mouse.move(640,400);await pg.mouse.down();await pg.mouse.move(820,430,steps=8);await pg.mouse.up();await pg.wait_for_timeout(400)
        ok('drag shows recenter',await E("document.getElementById('ui').classList.contains('off-axis')"))
        await pg.keyboard.press('r');await pg.wait_for_timeout(300);ok('R recenters & hides chip',not await E("document.getElementById('ui').classList.contains('off-axis')"))
        s0=await E('XmasScene.snow');await pg.keyboard.press('s');await pg.wait_for_timeout(400)
        ok('S toggles snow',await E('XmasScene.snow')!=s0)
        # A headless machine with no camera can report either NotFound or NotAllowed.
        # Inject each failure via the public source seam instead of ever opening a real device.
        for err, kind, label in [('NotFoundError','none','没有可用的摄像头'),('NotAllowedError','denied','未获得摄像头权限')]:
            await pg.evaluate("e=>XmasGesture.setSource(()=>Promise.reject(new DOMException('test',e)))", err)
            await pg.keyboard.press('c')
            await pg.wait_for_function("k=>XmasUI.state.camera===k", arg=kind, timeout=12000)
            message=await E("document.getElementById('status').innerText")
            ok(f'C with {err} → {kind} state, message',await E("document.getElementById('ui').dataset.cam")==kind and label in message,message)
        await E("XmasGesture.setSource(null)")
        await pg.keyboard.press('v');ok('V ignored when camera off',await E("XmasUI.state.preview")==True)
        # Stage 4.0: music is on by default; M acts on what is heard (playing/loading → pause, otherwise play). Details: music_40.py
        m0=await E("XmasUI.music.state");await pg.keyboard.press('m');await pg.wait_for_timeout(900);m1=await E("XmasUI.music.state")
        ok('M toggles the music',(m0 in('play','load') and m1=='off') or (m0 in('off','wait','err') and m1 in('load','play')),f'{m0} → {m1}')
        await pg.keyboard.press('i');await pg.wait_for_timeout(1300);ok('I enters immersive',await E("XmasUI.state.immersive"))
        await pg.wait_for_function("getComputedStyle(document.getElementById('rail')).opacity==='0'",timeout=12000)
        ok('immersive hides chrome',await E("getComputedStyle(document.getElementById('rail')).opacity")=='0')
        await pg.keyboard.press('2');await pg.wait_for_timeout(300);ok('shortcuts work in immersive',await E('XmasScene.mode')=='g2')
        await pg.keyboard.press('Escape');await pg.wait_for_timeout(300);ok('Esc exits immersive',not await E("XmasUI.state.immersive"))
        await pg.keyboard.press('h');await pg.wait_for_timeout(400);ok('H opens guide',await E("document.getElementById('guide').classList.contains('on')"))
        await pg.keyboard.press('Escape');await pg.wait_for_timeout(300);ok('Esc closes guide',not await E("document.getElementById('guide').classList.contains('on')"))
        await pg.click('#bMenu');await pg.wait_for_timeout(600);ok('menu opens',await E("document.getElementById('ui').classList.contains('menu-open')"))
        await pg.click('.sw[data-k=frost]');await pg.wait_for_timeout(300)
        ok('preset frost applied to scene',await E('XmasScene.palette')=='frost')
        await pg.click('.sw[data-k=custom]');await pg.wait_for_timeout(300)
        ok('custom applied + three colours shown',await E('XmasScene.palette')=='custom' and await E("document.getElementById('mix').classList.contains('on')"))
        await E("const i=document.getElementById('cLight');i.value='#ff8899';i.dispatchEvent(new Event('input'))");await pg.wait_for_timeout(300)
        ok('custom light colour drives scene+ink',await E("getComputedStyle(document.getElementById('ui')).getPropertyValue('--amber').trim()")=='255,136,153')
        # A compact desktop, like a phone, frees the picture after a choice.
        if await pg.locator('#expandColours[aria-expanded=false]').is_visible():
            await pg.click('#expandColours')
            await pg.wait_for_selector('#qSeg [data-q=smooth]', state='visible')
        nav0=await E("(window.__mark=Math.random())")
        await pg.click('#qSeg [data-q=smooth]');await pg.wait_for_timeout(600)
        ok('quality smooth live (no reload)',await E('window.__mark')==nav0 and await E('XmasScene.pixelRatio')==1,f"pr={await E('XmasScene.pixelRatio')}")
        await pg.click('#qSeg [data-q=fine]');await pg.wait_for_timeout(400)
        ok('quality fine live',await E('XmasScene.pixelRatio')==await E('Math.min(devicePixelRatio,2)'))
        await E("document.getElementById('volIn2').value=42;document.getElementById('volIn2').dispatchEvent(new Event('input'))")
        await pg.keyboard.press('Escape');await pg.wait_for_timeout(300);ok('Esc closes menu',not await E("document.getElementById('ui').classList.contains('menu-open')"))
        await pg.click('#bMenu');await pg.wait_for_timeout(400);await pg.mouse.click(640,400);await pg.wait_for_timeout(400)
        ok('tap on scene closes menu',not await E("document.getElementById('ui').classList.contains('menu-open')"))
        await pg.wait_for_timeout(400)
        prefs=await E("JSON.parse(localStorage.getItem('xmas-tree.v2.prefs'))")
        ok('prefs saved',prefs['palette']=='custom' and prefs['quality']=='fine' and abs(prefs['volume']-.42)<1e-6 and prefs['custom']['light']=='#ff8899',json.dumps(prefs,ensure_ascii=False))
        ok('camera state not in prefs','camera' not in json.dumps(prefs))
        await pg.reload();await pg.wait_for_function('!!window.XmasScene',timeout=180000);await pg.wait_for_timeout(1500)
        st=await E('XmasUI.state')
        ok('prefs restored after reload',st['palette']=='custom' and st['quality']=='fine' and await E('XmasScene.snow')==prefs['snow'] and await E("document.getElementById('volIn').value")=='42',json.dumps(st,ensure_ascii=False)[:200])
        ok('camera not restored',st['camera']=='off')
        # auto quality under a slow renderer (SwiftShader): should step down by itself
        await pg.click('#bMenu');await pg.wait_for_timeout(300);await pg.click('#qSeg [data-q=auto]');await pg.keyboard.press('Escape')
        await E("(function burn(){const e=performance.now()+32;while(performance.now()<e);requestAnimationFrame(burn)})()")  # stand-in for a slow GPU
        await pg.wait_for_timeout(16000)
        st=await E('XmasUI.state');ok('auto quality steps down on low fps',st['tier']!='fine' or await E('devicePixelRatio')<=1,f"tier={st['tier']} pr={await E('XmasScene.pixelRatio')} whisper={await E('document.getElementById(\"whisper\").textContent')}")
        ok('no page errors (production)',not errs,errs[:5])
        # ---------- dev mode: gesture interface ----------
        errs.clear();await pg.goto(URL+'?dev=1');await pg.wait_for_function('!!window.XmasScene&&!!window.__dev',timeout=180000);await pg.wait_for_timeout(1500)
        ok('dev panel only with ?dev=1',await E("!!document.querySelector('.devp.on')&&!!window.__cap"))
        await E("""window.__log=[];XmasGesture.setSource(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');(function f(){g.fillStyle='#333';g.fillRect(0,0,64,64);requestAnimationFrame(f)})();window.__st=c.captureStream(15);return Promise.resolve(window.__st);});
          XmasGesture.setRecognizer({start(v){__log.push('start:'+(v&&v.tagName));},stop(){__log.push('stop');}});""")
        await pg.click('#bCam');await pg.wait_for_timeout(1500)
        ok('camera on via injected source; recognizer.start(video)',await E("XmasUI.state.camera")=='on' and await E("__log[0]")=='start:VIDEO')
        await E("XmasGesture.hand(true);XmasGesture.candidate('three',0.5)");await pg.wait_for_timeout(300)
        ok('candidate → status pending + rail progress',await E("document.getElementById('status').classList.contains('pending')") and float(await E("getComputedStyle(document.querySelector('.form[data-m=g3] .ring circle')).opacity"))>0.5)
        await E("XmasGesture.confirm('three')");await pg.wait_for_timeout(400);ok('confirm → scene g3',await E('XmasScene.mode')=='g3')
        await E("XmasGesture.confirm('three')");await pg.wait_for_timeout(200);ok('repeat confirm keeps g3',await E('XmasScene.mode')=='g3')
        # rAF steps are capped. Under software GL 2.6 wall seconds can be much less than
        # 2.6 scene seconds. Exercise the actual view-settling gate before applying rotation.
        await pg.wait_for_function("!XmasScene.viewSettling",timeout=45000)
        y0=await E('__cap.S.yaw');await E("for(let i=0;i<5;i++)XmasGesture.rotate(0.02,0)");y1=await E('__cap.S.yaw');ok('rotate → scene rotateBy (greeting-limited)',y1!=y0,f'{y0:.3f}→{y1:.3f}')
        await pg.keyboard.press('v');await pg.wait_for_timeout(400)
        ok('preview off keeps camera running',await E("XmasUI.state.preview")==False and await E("window.__st.getTracks()[0].readyState")=='live' and await E("XmasUI.state.camera")=='on')
        await pg.keyboard.press('v');await pg.keyboard.press('c');await pg.wait_for_timeout(400)
        ok('camera off releases tracks + recognizer.stop',await E("window.__st.getTracks()[0].readyState")=='ended' and 'stop' in await E('__log'))
        await E("XmasUI._dev.camFail('denied')");await pg.wait_for_timeout(300);ok('denied state message',"权限" in await E("document.getElementById('status').innerText"))
        await E("XmasUI._dev.veilState('nogl')");await pg.wait_for_timeout(300);ok('WebGL fallback renders poster',await E("document.getElementById('veil').classList.contains('nogl')&&getComputedStyle(document.getElementById('poster')).backgroundImage.startsWith('url(\"data:image/jpeg')"))
        ok('no page errors (dev)',not errs,errs[:5])
        await b.close()
    json.dump(R,open('func_results.json','w'),ensure_ascii=False,indent=1)
    print('passed',sum(1 for r in R if r[1]),'/',len(R))
asyncio.run(main())
