"""Opt-in acceptance test for npm run preview or the project's HTTPS origin.
Use --production only after deployment. No diagnostics, request overrides or real camera.
The three colour input events are synthetic (native picker dialogs are OS-specific).
"""
import argparse
import asyncio
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[3]
PKG = json.loads((ROOT / 'package.json').read_text('utf-8'))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--production', action='store_true')
parser.add_argument('--video', type=Path, default=ROOT / 'tests/.tmp/hand-assets/hands.y4m')
args = parser.parse_args()
BASE = 'https://christmas-tree.nine19een.com/' if args.production else 'http://127.0.0.1:4173/'
OUT = ROOT / 'tests/results' / ('live' if args.production else 'preview')
OUT.mkdir(parents=True, exist_ok=True)
errors, requests, cancelled = [], set(), set()
checks = []


def check(name, passed, detail=''):
    print('PASS' if passed else 'FAIL', name, detail, flush=True)
    checks.append(bool(passed))


async def visit(browser, name, width, height, *, mobile=False, deny=False, fallback=False):
    ctx = await browser.new_context(viewport={'width': width, 'height': height},
                                    device_scale_factor=2 if mobile else 1,
                                    is_mobile=mobile, has_touch=mobile,
                                    permissions=[] if deny or mobile or fallback else ['camera'])
    page = await ctx.new_page()
    page.set_default_timeout(90000)

    def request(req):
        if req.url.startswith(('http:', 'https:', 'ws:', 'wss:')):
            requests.add(req.url)
            if not req.url.startswith(BASE):
                errors.append(('external', req.url))

    def failure(req):
        # A media element can cancel a previous range when selecting a new track.
        if req.failure == 'net::ERR_ABORTED' and req.resource_type == 'media':
            cancelled.add(urlsplit(req.url).path)
        else:
            errors.append((req.failure, req.url))

    ctx.on('request', request)
    ctx.on('requestfailed', failure)
    ctx.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on('pageerror', lambda e: errors.append((name, str(e))))
    page.on('console', lambda m: errors.append((name, m.text[:250])) if m.type == 'error'
            and not m.text.startswith('INFO: Created TensorFlow Lite') else None)
    res = await page.goto(BASE)
    check(name + ' direct navigation', res.status == 200 and page.url == BASE)
    if fallback:
        await page.wait_for_selector('#veil.nogl')
        check('WebGL 2 fallback poster', await page.evaluate("""!window.XmasScene &&
            getComputedStyle(document.getElementById('poster')).backgroundImage.includes('data:image/jpeg')"""))
    else:
        await page.wait_for_function("!!window.XmasScene && !!document.querySelector('#veil.gone')")
        info = await page.evaluate("""[XmasScene.mode, XmasScene.palette, XmasScene.info.particles,
            XmasUI.state.camera, document.getElementById('ui').dataset.l, Boolean(window.__cap || window.__dev)]""")
        layout = ('por' if height > width else 'land') if mobile else 'desk'
        check(name + ' fresh start', info == ['tree', 'emerald', 42000 if mobile else 90000, 'off', layout, False], info)
    return page


async def capture(page, name):
    await page.screenshot(path=OUT / (name + '.jpg'), type='jpeg', quality=93)


async def desktop(browser):
    page = await visit(browser, 'desktop', 1280, 800)
    version = await page.locator('meta[name=application-version]').get_attribute('content')
    check('version and title', version == 'V' + PKG['version'] and await page.title() == 'Christmas Tree · Gesture 3D', version)
    await capture(page, 'opening')
    await page.wait_for_timeout(8500)
    await capture(page, 'tree')
    check('no early inference requests', not any('mediapipe' in u or 'gesture-worker' in u for u in requests))
    await page.mouse.move(590, 410)
    await page.mouse.down()
    await page.mouse.move(750, 450, steps=10)
    check('drag rotates the scene', await page.evaluate('XmasScene.dragging'))
    await page.mouse.up()
    await page.keyboard.press('r')
    await page.wait_for_function("XmasUI.music.state==='play' && XmasUI.music.time > 0")
    check('default audio playing', await page.evaluate("XmasUI.music.src.endsWith('we-wish-you.mp3') && !XmasUI.music.paused"))
    for key, mode in [('g', 'galaxy'), ('1', 'g1'), ('2', 'g2'), ('3', 'g3'), ('t', 'tree')]:
        if mode == 'galaxy':
            await page.locator('.form[data-m=galaxy]').click()
        else:
            await page.keyboard.press(key)
        await page.wait_for_function('m => XmasScene.mode === m', arg=mode)
        await page.wait_for_timeout(3700)
        check('shape ' + mode, await page.locator('.form[aria-checked=true]').get_attribute('data-m') == mode)
        await capture(page, 'form-' + mode)
    await page.locator('#bMenu').click()
    for pal in ['midnight', 'rose', 'frost', 'emerald', 'custom']:
        await page.locator('#swatches [data-k=' + pal + ']').click()
        check('palette ' + pal, await page.evaluate('XmasScene.palette') == pal)
    colours = {'body': '#1f6b5a', 'light': '#ffd9a0', 'accent': '#c8324a'}
    for selector, value in zip(['#cBody', '#cLight', '#cAcc'], colours.values()):
        await page.locator(selector).evaluate("""(el, colour) => {
            el.value = colour; el.dispatchEvent(new Event('input', {bubbles: true}));
        }""", value)
    check('three custom colours', await page.evaluate('XmasUI.state.prefs.custom') == colours)
    await capture(page, 'custom')
    if await page.locator('#expandColours').get_attribute('aria-expanded') == 'false':
        await page.locator('#expandColours').click()
    for track in ['silent-night', 'original', 'we-wish-you']:
        await page.locator('#tracks [data-id=' + track + ']').click()
        await page.wait_for_function("""id => XmasUI.music.src.endsWith(id + '.mp3')
            && XmasUI.music.state==='play' && XmasUI.music.time > .2""", arg=track)
        check('playing ' + track, await page.evaluate('!XmasUI.music.paused'))
    await page.locator('#sheetX').click()
    await page.keyboard.press('c')
    await page.wait_for_function('XmasGesture.state.ready', timeout=180000)
    await page.wait_for_function("XmasScene.mode!=='tree'", timeout=60000)
    check('fake camera + real hand model change the shape',
          await page.evaluate("XmasUI.state.camera==='on'"), await page.evaluate('[XmasGesture.state.where,XmasScene.mode]'))
    await page.keyboard.press('v')
    check('hide preview while tracking', await page.evaluate("!XmasUI.state.preview && XmasUI.state.camera==='on'"))
    await page.keyboard.press('c')
    await page.wait_for_function("XmasUI.state.camera==='off' && !document.getElementById('video').srcObject")
    check('inference assets on origin', all(any(u.endswith(f) for u in requests)
          for f in ('gesture-worker.js', 'vision_bundle.mjs', '.wasm', 'hand_landmarker.task')))
    await page.reload()
    await page.wait_for_function("!!window.XmasScene && !!document.querySelector('#veil.gone')")
    check('reload keeps colours and releases camera', await page.evaluate(
          "XmasUI.state.camera==='off' && XmasScene.palette==='custom'") and
          await page.evaluate('XmasUI.state.prefs.custom') == colours)
    await page.context.close()


async def phone(browser, width, height):
    name = f'touch-{width}'
    page = await visit(browser, name, width, height, mobile=True)
    await page.wait_for_timeout(7500)
    await capture(page, name)
    check(name + ' toolbar clearance', await page.evaluate("""() => {
        const title = document.querySelector('#mark').getBoundingClientRect();
        return [...document.querySelectorAll('#tools .tool')].filter(b => b.offsetWidth &&
            getComputedStyle(b).visibility === 'visible').every(b => {
            const r = b.getBoundingClientRect();
            return r.right <= innerWidth+0.5 && (r.left >= title.right || title.bottom <= r.top || !title.width);
        });
    }"""))
    await page.locator('#bMenu').tap()
    await page.locator('#swatches [data-k=midnight]').tap()
    await page.wait_for_timeout(1200)
    await capture(page, name + '-palette')
    check(name + ' palette keeps canvas accessible', await page.evaluate("""XmasScene.palette==='midnight'
        && document.getElementById('ui').classList.contains('colour-preview')
        && document.elementFromPoint(innerWidth/2,innerHeight/2)===XmasScene.canvas"""))
    await page.context.close()


async def main():
    if not args.video.is_file():
        parser.error('Run npm run test:real -- --keep to generate the camera fixture.')
    chrome = os.environ.get('XT_CHROME')
    fake = ['--use-fake-device-for-media-stream', f'--use-file-for-fake-video-capture={args.video.resolve()}']
    gl = [] if os.environ.get('XT_NATIVE_GL') == '1' else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=chrome, args=fake + gl)
        await desktop(browser)
        await phone(browser, 390, 844)
        await phone(browser, 844, 390)
        page = await visit(browser, 'denied', 1120, 720, deny=True)
        await page.locator('#bCam').click()
        await page.wait_for_function("XmasUI.state.camera==='denied'")
        await page.keyboard.press('g')
        check('permission denied, keyboard works', await page.evaluate("XmasScene.mode==='galaxy'"))
        await browser.close()
        browser = await pw.chromium.launch(executable_path=chrome, args=fake + ['--disable-webgl'])
        page = await visit(browser, 'fallback', 1120, 720, fallback=True)
        await capture(page, 'fallback')
        await browser.close()
    print('Cancelled media ranges:', sorted(cancelled))
    check('no console, page, HTTP, origin or network errors', not errors, errors[:10])
    print(f'{sum(checks)} / {len(checks)} passed, {len(requests)} distinct requests')
    return all(checks)


if __name__ == '__main__':
    raise SystemExit(0 if asyncio.run(main()) else 1)
