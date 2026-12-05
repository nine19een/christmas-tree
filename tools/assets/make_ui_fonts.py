"""Embedded interface font subsets (Stage 2.1 pipeline). Re-run whenever interface text gains new CJK characters
(tests/browser/font.py fails when a string falls back to a system font). Needs fontTools and Noto Serif CJK (.ttc,
default path below; override with NOTO_CJK_DIR). Rewrites src/styles/fonts.css.
Sources: Cormorant Garamond (Latin, from google/fonts) and
Noto Serif CJK SC (= Noto Serif SC) limited to the characters the interface actually uses."""
import re,io,base64,sys
from fontTools.ttLib import TTFont,TTCollection
from fontTools import subset
import glob, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UI = os.path.join(ROOT, 'src', 'ui')
CSS = os.path.join(ROOT, 'src', 'styles', 'fonts.css')
NOTO = os.environ.get('NOTO_CJK_DIR', '/usr/share/fonts/opentype/noto')
src=''.join(open(os.path.join(UI,f),encoding='utf-8').read() for f in sorted(os.listdir(UI)) if f.endswith(('.js','.html')) and f!='dev.js')
chars=sorted({c for c in src if ord(c)>0x2000 or 0x3000<=ord(c)})
chars=[c for c in chars if not (0xE000<=ord(c)<=0xF8FF)]
text=''.join(chars)
def sc_face(path):
    col=TTCollection(path)
    for f in col.fonts:
        if 'Noto Serif CJK SC' in str(f['name'].getDebugName(1)):return f
    raise SystemExit('no SC face')
# Cormorant (Latin) faces are carried over unchanged from the existing fonts.css
css=''.join(l+'\n' for l in open(CSS,encoding='utf-8').read().split('\n') if "'Cormorant'" in l)
sizes={}
for w,fn in [(400,'Regular'),(500,'Medium')]:
    ft=sc_face(os.path.join(NOTO, f'NotoSerifCJK-{fn}.ttc'))
    o=subset.Options();o.flavor='woff';o.layout_features=['kern','vert','vkrn','palt'];o.name_IDs=[1,2];o.notdef_outline=True
    s=subset.Subsetter(o);s.populate(text=text);s.subset(ft)
    cmap=ft.getBestCmap();missing=[c for c in chars if ord(c) not in cmap]
    b=io.BytesIO();ft.flavor='woff';ft.save(b);sizes[w]=len(b.getvalue())
    css+="@font-face{font-family:'XT Serif SC';font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff;base64,%s) format('woff');}\n"%(w,base64.b64encode(b.getvalue()).decode())
open(CSS,'w',encoding='utf-8').write(css)
print('glyphs',len(chars),'woff bytes',sizes,'missing in CJK font (fall back):',''.join(missing))
