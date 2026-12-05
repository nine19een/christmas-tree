"""Font check (Stage 2.1; strings updated for V2.0): every CJK node of the interface renders with the embedded subset.
Runs on tests/serve_test.py (interface only; the scene is the null-render stand-in). Usage: python font.py <dist>"""
import asyncio,json,subprocess,sys,os
from playwright.async_api import async_playwright
DIST=sys.argv[1] if len(sys.argv)>1 else '../../dist';PORT=8794
async def main():
    srv=subprocess.Popen([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'serve_test.py'),DIST,str(PORT)],stdout=subprocess.PIPE);srv.stdout.readline()
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={'width':1280,'height':800})
        await pg.goto(f'http://127.0.0.1:{PORT}/index.html?dev=1&shot=1&skip=1&fresh=1');await pg.wait_for_function('!!window.XmasScene',timeout=60000)
        await pg.evaluate("XmasUI.sheet(true);XmasUI.openOv('guide')");await pg.wait_for_timeout(800)
        cdp=await pg.context.new_cdp_session(pg);await cdp.send('DOM.enable');await cdp.send('CSS.enable')
        doc=await cdp.send('DOM.getDocument',{'depth':-1})
        out={}
        for sel in ['.sec h3','.row>b','.sw span','.qnote .cjk','.links button','.how p span','.priv','.gtip','.gest b','.gest small','.form .lab b','.mark b','#vm']:
            n=await cdp.send('DOM.querySelector',{'nodeId':doc['root']['nodeId'],'selector':sel})
            if not n['nodeId']:continue
            f=await cdp.send('CSS.getPlatformFontsForNode',{'nodeId':n['nodeId']})
            out[sel]=[(x['familyName'],x.get('isCustomFont'),x['glyphCount']) for x in f['fonts']]
        # the new gesture status / hint strings, rendered in their real elements
        for txt in ['正在准备手势识别','首次开启需要几秒 · 画面只在本地处理','手势识别暂时无法启动','仍可用鼠标、触屏或键盘体验','手部超出画面了','手再靠近摄像头一点','手先停稳，再做手势','手指再伸直或握紧一些','试试指南里的五种手势','光线有点暗 · 手势可能识别不到','请用 npm run preview 打开作品','手势识别没能载入 · 镜面仅作预览']:
            await pg.evaluate(f"XmasUI.whisper({json.dumps(txt)},0)");await pg.wait_for_timeout(60)
            n=await cdp.send('DOM.querySelector',{'nodeId':(await cdp.send('DOM.getDocument',{'depth':-1}))['root']['nodeId'],'selector':'#whisper'})
            f=await cdp.send('CSS.getPlatformFontsForNode',{'nodeId':n['nodeId']});out['whisper:'+txt]=[(x['familyName'],x.get('isCustomFont'),x['glyphCount']) for x in f['fonts']]
        bad={k:v for k,v in out.items() if any(not custom for _,custom,_ in v)}   # every glyph must come from an embedded (custom) font
        print(json.dumps(out,ensure_ascii=False,indent=0)[:1500]);print('nodes',len(out),'fallback',bad)
        print(('PASS' if not bad and len(out)>=20 else 'FAIL'),'every CJK interface string renders from the embedded subset',len(out),'nodes')
        json.dump({'nodes':out,'fallback':bad},open('font_results.json','w'),ensure_ascii=False,indent=1)
        await b.close()
    srv.terminate()
asyncio.run(main())
