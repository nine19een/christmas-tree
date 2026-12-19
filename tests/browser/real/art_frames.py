"""Stage 5.1: exercise the live shader programs, independent of wall-clock timing.
Reads particle snapshots and real framebuffers. Uses no camera, network or saved images.
Usage: python art_frames.py <dist> with XT_CHROME and optional XT_NATIVE_GL=1.
"""
import asyncio
import os
from pathlib import Path
import subprocess
import sys
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:8811'
SITE = Path(sys.argv[1]).resolve()
CHROME = os.environ.get('XT_CHROME', '/usr/bin/google-chrome')
GL = (['--enable-gpu'] if os.environ.get('XT_NATIVE_GL') == '1' else
      ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
CHECKS = []


def check(name, passed, details=''):
    CHECKS.append(bool(passed))
    print('PASS' if passed else 'FAIL', name, details, flush=True)


# Position + luminance are continuous when a live target is replaced. Measure in
# subject space, including all jewels, every 13th lamp, and every 83rd crystal.
PROBE = """() => {
  const c=window.__cap, s=window.XmasScene;
  c.manual(true);
  s.setQuality({pr:1,density:1});
  const gl=c.objs.renderer.getContext();
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const read=()=>{
    const star=c.starInfo();
    return [...c.probe('body',83),...c.probe('lights',13),...c.probe('jewels',1),
            ...star.pos,star.scale,...star.star];
  };
  const steps=n=>c.adv(n,1/60);
  steps(290);
  const edges=new Map(s.MODES.map(m=>[m,s.MODES.filter(x=>x!==m)]));
  const stack=['tree'], order=[];
  while(stack.length){
    const out=edges.get(stack.at(-1));
    if(out.length)stack.push(out.pop());
    else order.unshift(stack.pop());
  }
  let errors=0, max=0, peakBreak=0, range=0, peakSamples=0;
  const cross=(m,n,interrupted)=>{
    const before=read();
    c.mode(m);
    c.adv(1,0);
    const after=read();
    peakSamples=after.length;
    for(let i=0;i<before.length;i++){
      if(!Number.isFinite(before[i]+after[i]))errors++;
      const delta=Math.abs(before[i]-after[i]);
      if(interrupted)peakBreak=Math.max(peakBreak,delta);
      else max=Math.max(max,delta);
      range=Math.max(Math.abs(after[i]),range);
    }
    steps(n);
  };
  const pairs=new Set();
  for(const m of order.slice(1)){
    pairs.add(s.mode+'_'+m);
    cross(m,272,false);
  }
  for(const [m,n] of [['galaxy',17],['g2',39],['g1',76],['tree',5],['g3',15],['tree',290]])
    cross(m,n,true);
  c.step(1,0);
  const glError=gl.getError();
  return {pairs:pairs.size,max,peakBreak,range,errors,peakSamples,glError,gpu,...c.counts};
}"""

FRAMES = """() => {
  const c=window.__cap,s=window.XmasScene;
  const gl=c.objs.renderer.getContext();
  const pixels=()=>{
    c.draw();
    const a=new Uint8Array(s.canvas.width*s.canvas.height*4);
    gl.readPixels(0,0,s.canvas.width,s.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);
    let hot=0, sum=0;
    for(let i=0;i<a.length;i+=4){if(Math.max(a[i],a[i+1],a[i+2])>132)hot++;sum+=a[i]+a[i+1]+a[i+2];}
    return {hot,sum,data:a};
  };
  const hot=[],distinct=[];
  let changed=0, outside=0, maxDelta=0;
  for(const m of s.MODES){
    c.mode(m);
    c.adv(340,1/60);
    c.view(.05,m==='galaxy'?.95:m==='tree'?.04:0);
    c.adv(1,0);
    c.setFinish('a');
    const a=pixels();
    c.setFinish('ab');
    const b=pixels();
    let affected=0;
    for(let i=0;i<a.data.length;i+=4){
      const d=Math.abs(b.data[i]-a.data[i])+Math.abs(b.data[i+1]-a.data[i+1])+Math.abs(b.data[i+2]-a.data[i+2]);
      if(d>6)affected++;
      if(m==='tree')maxDelta=Math.max(maxDelta,d);
    }
    if(m==='tree')changed+=affected;
    else outside+=affected;
    const values=new Set();
    for(const color of ['emerald','frost','rose','midnight']){
      c.pal(color);
      const r=pixels();
      hot.push(r.hot);
      values.add(r.sum);
    }
    distinct.push(values.size);
    c.pal('emerald');
  }
  return {changed,outside,maxDelta,distinct,minHot:Math.min(...hot),glError:gl.getError()};
}"""


async def verify(browser, w, h):
    mobile = w < h
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, has_touch=mobile,
                                    is_mobile=mobile, device_scale_factor=1)
    pg = await ctx.new_page()
    errors = []
    pg.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' or
          'uninitialized variable' in m.text or 'Shader Error' in m.text else None)
    pg.on('pageerror', lambda e: errors.append(str(e)[:200]))
    await pg.goto(BASE + '/?dev=1&shot=1&skip=1&fresh=1&orn=ab')
    await pg.wait_for_function('!!window.__cap && !!window.XmasUI',timeout=120000)
    p = await pg.evaluate(PROBE)
    label = f'{w}x{h}'
    print(label, p['gpu'], flush=True)
    check(label+' real geometry counts', (p['body'],p['jewels'])==((42000,30) if mobile else (90000,44)),
          [p['body'],p['lights'],p['jewels']])
    check(label+' 20 directed edges: no snap at retarget', p['pairs']==20 and p['max'] < .001,
          {'peak':p['max'],'scalars':p['peakSamples']})
    check(label+' interrupted flights stay finite', p['peakBreak'] < .001 and p['errors']==0 and
          .5 < p['range'] < 100 and p['glError']==0, [p['peakBreak'],p['errors'],p['glError']])
    r = await pg.evaluate(FRAMES)
    check(label+' A / A+B changes tree pixels, identical after landing elsewhere',
          r['changed'] > 50 and r['maxDelta'] > 50 and r['outside']==0, r)
    check(label+' 5 forms × 4 palettes have distinct, lit framebuffers',
          min(r['distinct']) == 4 and r['minHot'] > 100 and not r['glError'], r['minHot'])
    check(label+' no page or shader errors', not errors, errors[:2])
    await ctx.close()


async def main():
    root = Path(__file__).resolve().parents[3]
    serve = subprocess.Popen(['node', str(root / 'scripts/serve.mjs'), str(SITE), '--port', '8811'],
                             stdout=subprocess.PIPE)
    try:
        serve.stdout.readline()
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME, args=GL)
            for w,h in [(390,844),(1024,720)]:
                await verify(browser,w,h)
            await browser.close()
    finally:
        serve.terminate()
        serve.wait(timeout=10)
    print(f'passed {sum(CHECKS)} / {len(CHECKS)}')
    return int(not all(CHECKS))


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
