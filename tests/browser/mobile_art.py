"""Cold touch contexts, not a resized desktop. Browser suite uses the normal test
renderer double. Real suite uses unchanged Three.js, WebGL 2 and DPR 2 at startup.
A fake video source keeps layouts independent of hardware and model inference.
"""
import asyncio
import os
from pathlib import Path
import subprocess
import sys

from playwright.async_api import async_playwright

HERE = Path(__file__).resolve().parent
SITE = Path(sys.argv[1]).resolve()
REAL = os.environ.get("XT_THREE") == "real"
PORT = 8809 if REAL else 8808
BASE = f"http://127.0.0.1:{PORT}/index.html"
CAM = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
SIZES = [(320, 568), (356, 675), (360, 740), (375, 812), (381, 844), (390, 844),
         (430, 932), (768, 1024), (844, 390), (568, 320)]
checks = []


def check(name, success, info=""):
    checks.append(bool(success))
    print("PASS" if success else "FAIL", name, info, flush=True)


async def settle(page):
    # Finish just the finite CSS/WAAPI transitions, not the perpetual light animations.
    await page.evaluate("""async () => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      for (const a of document.getAnimations()) {
        if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
      }
      await new Promise(requestAnimationFrame);
    }""")


async def clearance(page, which="mark"):
    await settle(page)
    return await page.evaluate("""id => {
      const el = document.getElementById(id);
      const test = el.getBoundingClientRect();
      const buttons = [...document.querySelectorAll('#tools .tool')].filter(
        b=>getComputedStyle(b).visibility==='visible' && b.offsetWidth > 0);
      const tools = buttons.map(b=>b.getBoundingClientRect());
      return {
        gap: Math.round(Math.min(...tools.map(b=>b.left)) - test.right),
        on: getComputedStyle(el).opacity>0.01,
        contained: test.left >= 0 && tools.every(b=>b.right<=innerWidth+.5 && b.left>=0),
        buttons: buttons.length
      };
    }""", which)


async def exercise(browser, w, h):
    scale = 2 if REAL else 1
    ctx = await browser.new_context(viewport={"width": w, "height": h},
                                    is_mobile=True, has_touch=True, device_scale_factor=scale)
    pg = await ctx.new_page()
    pg.set_default_timeout(12000)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text[:220]) if m.type == "error" else None)
    name = f"{w}x{h}"
    try:
        # Production path, new origin storage and a viewport set BEFORE any scripts run.
        await pg.goto(BASE)
        await pg.wait_for_function("window.XmasScene && document.querySelector('#veil.gone')", timeout=120000)
        info = await pg.evaluate("""() => [innerWidth,innerHeight,XmasScene.info.lite,
          XmasScene.info.particles,!!window.__cap,XmasScene.canvas.width,document.querySelector('#ui').dataset.l]""")
        layout = "por" if w/h < .85 else "land"
        light = w*h < 600000
        check(name+" initial layout", info == [w,h,light,42000 if light else 90000,False,scale*w,layout], info)
        if layout == "por":
            a = await clearance(pg)
            # Exercise the public camera lifecycle, with browser-supplied synthetic frames.
            await pg.evaluate("XmasGesture.setRecognizer({start(){XmasGesture.status('ready')},stop(){}})")
            await pg.locator("#bCam").tap()
            await pg.wait_for_function("XmasUI.state.camera==='on'", timeout=25000)
            b = await clearance(pg, "orbwrap")
            await pg.locator("#bPrev").tap()
            c = await clearance(pg)
            check(name+" title / orb / hidden preview",
                  all(item["contained"] and item["on"] and item["gap"] >= 3 for item in (a,b,c))
                  and [a["buttons"],b["buttons"],c["buttons"]] == [4,5,5], (a,b,c))
            await pg.locator("#bCam").tap()
        await pg.locator("#bMenu").tap()
        await settle(pg)
        await pg.locator('#swatches [data-k=rose]').tap()
        await settle(pg)
        val = await pg.evaluate("""() => {
          const r = document.querySelector('#sheet .in').getBoundingClientRect();
          const sw = [...document.querySelectorAll('.sw')].map(el=>el.getBoundingClientRect());
          return [XmasScene.palette,document.getElementById('ui').classList.contains('colour-preview'),
            sw.every(s=>s.top>=0 && s.bottom<=innerHeight+1 && s.left>=0 && s.right<=innerWidth+1),
            document.elementFromPoint(innerWidth/2,innerHeight/2)===XmasScene.canvas,
            Math.round(r.width),Math.round(r.height)];
        }""")
        check(name+" palette leaves interactive stage",
              val[:4]==["rose",True,True,True] and (val[-1] <= 150 if layout=="por" else val[-2] <= 180),val)
        if (w,h)==(390,844):
            # Exercise both directions on the existing cold-start lightweight mesh.
            # A settings sheet that expands on rotation would obscure the subject.
            for width,height,kind in [(844,390,"land"),(390,844,"por")]:
                await pg.set_viewport_size({"width":width,"height":height})
                await pg.wait_for_function("k=>document.querySelector('#ui').dataset.l===k",arg=kind)
                await settle(pg)
                check(name+" rotate to "+kind+" with live palette", await pg.evaluate("""() =>
                   XmasScene.info.lite && document.querySelector('#ui.menu-open.colour-preview')!==null &&
                   document.elementFromPoint(innerWidth/2,innerHeight/2)===XmasScene.canvas &&
                   document.querySelector('#expandColours').getBoundingClientRect().top>=-1"""))
            await pg.mouse.move(142,380)
            await pg.mouse.down()
            await pg.mouse.move(236,406,steps=3)
            moving = await pg.evaluate("XmasScene.dragging")
            await pg.mouse.up()
            check(name+" drag preserves palette", moving and
                  await pg.locator('#ui.menu-open.colour-preview').count()==1)
            await pg.touchscreen.tap(162,363)
            await settle(pg)
            check(name+" touch outside dismisses palette",await pg.locator('#ui.menu-open').count()==0)
            await pg.locator("#bMenu").tap()
            await settle(pg)
        await pg.locator('#swatches [data-k=custom]').tap()
        await settle(pg)
        check(name+" custom controls visible", await pg.evaluate("""() =>
          ['bdBody','bdLight','bdAcc'].every(id=>{
            const r = document.getElementById(id).getBoundingClientRect();
            return r.width>0 && r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1;
          })"""))
        await pg.locator("#expandColours").tap()
        await settle(pg)
        check(name+" full settings return", await pg.evaluate("""()=>
           document.querySelector('#ui.menu-open:not(.colour-preview)')!==null && !document.getElementById('sheet').inert"""))
        await pg.locator("#sheetX").tap()
        await settle(pg)
        await pg.locator("#bImm").tap()
        await settle(pg)
        await pg.locator("#immx").tap()
        check(name+" immersive exit, no page errors",
              await pg.evaluate("!XmasUI.state.immersive && !document.getElementById('tools').inert") and not errs, errs[:3])
    except Exception as e:
        check(name+" completed", False, str(e)[:260] + str(errs[:2]))
    finally:
        await ctx.close()


async def main():
    server = subprocess.Popen([sys.executable, str(HERE / 'serve_test.py'), str(SITE), str(PORT)],
                              stdout=subprocess.PIPE)
    try:
        server.stdout.readline()
        async with async_playwright() as pw:
            params = {"executable_path": os.environ.get("XT_CHROME")} if REAL else {}
            browser = await pw.chromium.launch(args=CAM+(GL if REAL else []), **params)
            for width, height in ([(390,844)] if REAL else SIZES):
                await exercise(browser, width, height)
            await browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
    print(f"passed {sum(checks)} / {len(checks)}")
    return int(not all(checks))


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
