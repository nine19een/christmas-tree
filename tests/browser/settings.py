"""Stage 4.0 · settings layout on desktop, phone portrait, phone landscape, small phone and tablet.
Interface only (three.js = TEST-ONLY null-render stand-in). For every size: the star menu opens, scrolls, nothing
overflows sideways, every control can be scrolled into view inside the sheet, rows do not overflow, touch targets
are large enough on touch layouts; saves one contact sheet of the open menu (top and bottom) per size.
Usage: python settings_40.py <dist>"""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
from PIL import Image
DIST = sys.argv[1] if len(sys.argv) > 1 else '../dist'; PORT = 8819
SIZES = [('desktop', 1280, 800, False, 'desk'), ('phone-portrait', 390, 844, True, 'por'), ('phone-landscape', 844, 390, True, 'land'),
         ('small-360', 360, 640, True, 'por'), ('tablet-portrait', 820, 1180, True, 'por')]
CHECK = r"""(()=>{const inn=document.querySelector('.sheet .in');const ir=inn.getBoundingClientRect();const out={over:inn.scrollWidth-inn.clientWidth,scroll:[inn.scrollHeight,inn.clientHeight],bad:[],small:[],rows:[]};
  const coarse=document.getElementById('ui').dataset.l!=='desk';
  const ctl=[...inn.querySelectorAll('button,input,a')].filter(e=>getComputedStyle(e).display!=='none'&&e.offsetParent);
  for(const e of ctl){e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();
    const id=e.id||e.dataset.v||e.dataset.id||e.dataset.q||e.dataset.k||e.textContent.trim().slice(0,8);
    if(r.top<ir.top-1||r.bottom>ir.bottom+1||r.left<ir.left-1||r.right>ir.right+1||r.bottom>innerHeight+1||r.right>innerWidth+1)out.bad.push([id,Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]);
    if(coarse&&e.tagName==='BUTTON'){const b=e.matches('.sw2')?{w:r.width+14,h:r.height+26}:{w:r.width,h:r.height};if(e.matches('.rcb')){b.w+=12;b.h+=12;}if(b.h<36||b.w<30)out.small.push([id,Math.round(b.w),Math.round(b.h)]);}}
  for(const row of inn.querySelectorAll('.row,.tracks button')){const rr=row.getBoundingClientRect();for(const c of row.querySelectorAll('*')){const cr=c.getBoundingClientRect();if(cr.width&&cr.right>rr.right+1.5&&getComputedStyle(c).overflow!=='hidden'){out.rows.push([row.id||row.textContent.trim().slice(0,6),c.tagName,Math.round(cr.right-rr.right)]);break;}}}
  inn.scrollTop=0;return out;})()"""
async def main():
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE); srv.stdout.readline()
    res = []; tiles = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, w, h, touch, L in SIZES:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1); pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://127.0.0.1:{PORT}/index.html'); await pg.wait_for_function('!!window.XmasScene'); await pg.wait_for_timeout(1500)
            lay = await pg.evaluate("document.getElementById('ui').dataset.l")
            await (pg.tap('#bMenu') if touch else pg.click('#bMenu')); await pg.wait_for_timeout(900)
            opened = await pg.evaluate("document.getElementById('ui').classList.contains('menu-open')")
            c = await pg.evaluate(CHECK); await pg.wait_for_timeout(300)
            f1 = f'/tmp/set40_{name}_a.png'; await pg.screenshot(path=f1)
            await pg.evaluate("document.querySelector('.sheet .in').scrollTop=1e5"); await pg.wait_for_timeout(300)
            f2 = f'/tmp/set40_{name}_b.png'; await pg.screenshot(path=f2); tiles.append((name, f1, f2))
            # a real touch/click on a song row and a speed button inside the sheet works
            await pg.evaluate("document.querySelector('#spinSeg [data-v=slow]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
            await (pg.tap('#spinSeg [data-v=slow]') if touch else pg.click('#spinSeg [data-v=slow]'))
            await pg.evaluate("document.querySelector('#tracks [data-id=original]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
            await (pg.tap('#tracks [data-id=original]') if touch else pg.click('#tracks [data-id=original]')); await pg.wait_for_timeout(300)
            hit = await pg.evaluate("XmasUI.state.prefs.spin==='slow'&&XmasUI.state.prefs.track==='original'")
            okk = lay == L and opened and c['over'] <= 1 and not c['bad'] and not c['small'] and not c['rows'] and hit and not errs
            res.append({'size': name, 'layout': lay, 'opened': opened, **c, 'tapWorks': hit, 'errors': errs, 'pass': okk})
            print('PASS' if okk else 'FAIL', name, lay, json.dumps(c, ensure_ascii=False)[:400], 'tap ok' if hit else 'TAP FAILED', errs[:2], flush=True)
            await ctx.close()
        await b.close()
    srv.terminate()
    # contact sheet (top + bottom of the open menu per size), scaled to a common height
    H = 520; ims = []
    for n, a, b2 in tiles:
        for f in (a, b2):
            im = Image.open(f).convert('RGB'); ims.append(im.resize((round(im.width * H / im.height), H)))
    W = sum(i.width for i in ims) + 8 * (len(ims) - 1); sheet = Image.new('RGB', (W, H), (40, 40, 40)); x = 0
    for i in ims: sheet.paste(i, (x, 0)); x += i.width + 8
    os.makedirs('results', exist_ok=True); sheet.save('results/settings_40_layouts.jpg', quality=82)
    json.dump(res, open('settings_40_results.json', 'w'), ensure_ascii=False, indent=1)
    print(f"\n{sum(r['pass'] for r in res)} / {len(res)} passed")
asyncio.run(main())
