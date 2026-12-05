"""Stage 3.1 · layout regression for the interface (desktop / phone portrait / phone landscape / tablet).
Interface only — the scene is the TEST-ONLY null-render stand-in. Checks layout mode, that the new guide line
and gesture status fit without overflow, and saves one small contact sheet of the guide.
Usage: python ui_layout.py <dist>"""
import asyncio, json, subprocess, sys, os
from playwright.async_api import async_playwright
from PIL import Image
DIST = sys.argv[1] if len(sys.argv) > 1 else '../../dist'; PORT = 8796
SIZES = [('desktop', 1280, 800, False, 'desk'), ('phone-portrait', 390, 844, True, 'por'), ('phone-landscape', 844, 390, True, 'land'), ('tablet-portrait', 820, 1180, True, 'por'), ('small-360', 360, 740, True, 'por')]
async def main():
    srv = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve_test.py'), DIST, str(PORT)], stdout=subprocess.PIPE); srv.stdout.readline()
    res = []; shots = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, w, h, touch, L in SIZES:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1); pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://127.0.0.1:{PORT}/index.html?x=1'); await pg.wait_for_function('!!window.XmasScene'); await pg.wait_for_timeout(900)
            lay = await pg.evaluate("document.getElementById('ui').dataset.l")
            await pg.evaluate("XmasUI.openOv('guide')"); await pg.wait_for_timeout(700)
            fit = await pg.evaluate("(()=>{const g=document.querySelector('.gtip');const r=g.getBoundingClientRect();return {w:Math.round(r.width),sw:g.scrollWidth,cw:g.clientWidth,inView:r.left>=0&&r.right<=innerWidth}})()")
            f = f'/tmp/layout_{name}.png'; await pg.screenshot(path=f); shots.append((name, f))
            await pg.evaluate("XmasUI.closeOv();XmasUI._dev||0")
            # gesture status chip with the longest new message
            await pg.evaluate("document.getElementById('stB').textContent='手势识别暂时无法启动';document.getElementById('stS').innerHTML='仍可用鼠标、触屏或键盘体验';document.getElementById('status').classList.add('on')")
            st = await pg.evaluate("(()=>{const r=document.getElementById('status').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()")
            okk = lay == L and fit['sw'] <= fit['cw'] + 1 and fit['inView'] and st and not errs
            res.append({'size': name, 'layout': lay, 'guideLine': fit, 'statusInView': st, 'errors': errs, 'pass': okk})
            print('PASS' if okk else 'FAIL', name, lay, fit, 'status in view' if st else 'status OFF-SCREEN', errs[:2])
            await ctx.close()
        await b.close()
    srv.terminate()
    ims = [Image.open(f) for _, f in shots]; H = 420; row = [im.resize((int(im.width * H / im.height), H)) for im in ims]
    sheet = Image.new('RGB', (sum(i.width for i in row) + 10 * (len(row) - 1), H), (20, 20, 20)); x = 0
    for i in row: sheet.paste(i, (x, 0)); x += i.width + 10
    sheet.save('ui_layout_guide.jpg', quality=80)
    json.dump(res, open('ui_layout_results.json', 'w'), ensure_ascii=False, indent=1); print(sum(r['pass'] for r in res), '/', len(res), 'passed')
asyncio.run(main())
