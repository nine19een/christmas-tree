"""Stage 4.4 · lettering masks (Stage 4.2 generator; the crest ring sits a little further in, the year a little higher and
smaller, so that both clear the band of gold ticks and the inner ring of lights; see RING_R / YEAR_*).
Stage 4.2 · lettering masks for the particle text.
Keeps the Stage 4.0 winter-night masks (line, two) untouched and writes two new ones:
  wreath : 'Merry' / 'Christmas', two lines of equal size, TeX Gyre Chorus (GUST Font License)
  ring   : the crest ring (MERRY CHRISTMAS on the upper arc, two four-point stars, 2026) in Cardo Bold (SIL OFL 1.1)
Only 1-bit PNG masks go into the page; no font file is shipped.
The wreath mask is cropped to its bounding box (+24 px), as in the Stage 4.1 lab: the lettering block is centred on its
bounding box (centring it on its smallest enclosing circle would push 'Merry' far above the centre of the wreath).
Usage: python tools/assets/make_text_masks.py [preview dir]
  rewrites the 'wreath' and 'ring' masks in src/scene/text-masks.html in place; every other mask is kept as it is."""
import base64, io, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
MASKS = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'src', 'scene', 'text-masks.html')
PREV = sys.argv[1] if len(sys.argv) > 1 else None
CHORUS = f'{HERE}/fonts/texgyrechorus-mediumitalic.otf'
CARDO = f'{HERE}/fonts/Cardo-Bold.ttf'

def b64(im):
    im = im.point(lambda v: 255 if v > 110 else 0).convert('1'); bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode()

def text(img, xy, s, ft, stroke, anchor):
    ImageDraw.Draw(img).text(xy, s, font=ft, fill=255, anchor=anchor, stroke_width=stroke, stroke_fill=255)

def enclosing_centre(a):
    """centre of the smallest circle around the lit pixels (max distance is convex: nested ternary search)"""
    ys, xs = np.nonzero(a); pts = np.stack([xs, ys], 1).astype(float)
    hull = pts[::max(1, len(pts) // 20000)]
    f = lambda cx, cy: np.max((hull[:, 0] - cx) ** 2 + (hull[:, 1] - cy) ** 2)
    def best_y(cx):
        lo, hi = ys.min(), ys.max()
        for _ in range(60):
            m1, m2 = lo + (hi - lo) / 3, hi - (hi - lo) / 3
            if f(cx, m1) < f(cx, m2): hi = m2
            else: lo = m1
        return (lo + hi) / 2
    lo, hi = xs.min(), xs.max()
    for _ in range(60):
        m1, m2 = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        if f(m1, best_y(m1)) < f(m2, best_y(m2)): hi = m2
        else: lo = m1
    cx = (lo + hi) / 2; cy = best_y(cx); return cx, cy, math.sqrt(f(cx, cy))

# ---------------- wreath: two lines of equal size ----------------
WS, WSTROKE = 330, 3            # the Stage 4.1 lab size and stroke (the scale in the scene is fixed separately)
WLEAD = 1.0                     # baseline-to-baseline / size; 4.1 lab used 0.98, a hair more air between y and h
WMERRY = 1.0                    # optical correction of 'Merry' (1.0 = exactly the same size as 'Christmas')
def wreath_mask():
    ft = ImageFont.truetype(CHORUS, WS); ftm = ImageFont.truetype(CHORUS, int(round(WS * WMERRY)))
    im = Image.new('L', (2600, 2000), 0); cx = 1300
    text(im, (cx, 800), 'Merry', ftm, WSTROKE, 'ms'); text(im, (cx, 800 + WS * WLEAD), 'Christmas', ft, WSTROKE, 'ms')
    bb = im.getbbox(); out = im.crop((bb[0] - 24, bb[1] - 24, bb[2] + 24, bb[3] + 24))
    a = np.array(out) > 110; ys, xs = np.nonzero(a); w, h = out.size
    ex, ey, er = enclosing_centre(a)
    meta = {'reach_px_from_centre': math.sqrt(np.max((xs - w / 2) ** 2 + (ys - h / 2) ** 2)), 'enclosing_circle_px': [ex - w / 2, ey - h / 2, er], 'size': [w, h]}
    return out, meta

def lab_scale():
    """units per mask pixel of the Stage 4.1 lab layout L2 (Chorus two lines, equal size) at '留白' 1.10:
    the lab scaled the mask so that its farthest lit pixel from the bbox centre sat at 1.78 × 1.10 (landscape)"""
    ft = ImageFont.truetype(CHORUS, 330); im = Image.new('L', (2600, 1900), 0); cx = 1300
    text(im, (cx, 800), 'Merry', ft, 3, 'ms'); text(im, (cx, 800 + 330 * 0.98), 'Christmas', ft, 3, 'ms')
    bb = im.getbbox(); im = im.crop((bb[0] - 24, bb[1] - 24, bb[2] + 24, bb[3] + 24))
    a = np.array(im) > 127; ys, xs = np.nonzero(a); w, h = im.size
    reach = math.sqrt(np.max((xs - w / 2) ** 2 + (ys - h / 2) ** 2))
    return 1.78 * 1.10 / reach, 1.72 * 1.10 / reach

# ---------------- crest ring in Cardo ----------------
RING_R, YEAR_SIZE, YEAR_BASE = 436, 94, 1076   # Stage 4.2: 452, 100, 1094
RR, RSIZE, RTRACK = RING_R, 84, 0.065       # baseline radius, size and tracking: matched to the Stage 4.0 ring's arc and weight
def ring_mask():
    ft = ImageFont.truetype(CARDO, RSIZE); im = Image.new('L', (1200, 1200), 0); c = 600
    s = 'MERRY CHRISTMAS'; track = RTRACK * RSIZE
    widths = [ft.getlength(ch) for ch in s]; total = sum(widths) + track * (len(s) - 1)
    ang0 = math.pi / 2 + (total / 2) / RR; acc = 0.0
    for ch, w in zip(s, widths):
        mid = acc + w / 2; a = ang0 - mid / RR; acc += w + track
        if ch == ' ': continue
        g = Image.new('L', (RSIZE * 2, RSIZE * 2), 0)
        ImageDraw.Draw(g).text((RSIZE, RSIZE), ch, font=ft, fill=255, anchor="ms", stroke_width=0)
        g = g.rotate(math.degrees(a - math.pi / 2), resample=Image.BICUBIC, center=(RSIZE, RSIZE))
        x = c + math.cos(a) * RR; y = c - math.sin(a) * RR
        im.paste(255, (int(round(x - RSIZE)), int(round(y - RSIZE))), g)
    for sx in (-1, 1):                     # the two four-point stars, same place and size as Stage 4.0
        x, y, k = c + sx * 442, 760, 18
        pts = [(x, y - k), (x + k * 0.22, y - k * 0.22), (x + k, y), (x + k * 0.22, y + k * 0.22), (x, y + k), (x - k * 0.22, y + k * 0.22), (x - k, y), (x - k * 0.22, y - k * 0.22)]
        ImageDraw.Draw(im).polygon(pts, fill=255)
    ft2 = ImageFont.truetype(CARDO, YEAR_SIZE); d = ImageDraw.Draw(im)
    yr = '2026'; tr2 = 0.36 * YEAR_SIZE; ws = [ft2.getlength(ch) for ch in yr]; tot = sum(ws) + tr2 * 3; x = c - tot / 2
    for ch, w in zip(yr, ws): d.text((x, YEAR_BASE), ch, font=ft2, fill=255, anchor='ls'); x += w + tr2
    return im

if __name__ == '__main__':
    src = open(MASKS, encoding='utf-8').read()
    masks = json.loads(src[src.index('const MASKS=') + 12:src.index(';\n')])
    wm, meta = wreath_mask(); rm = ring_mask(); sl, sp = lab_scale()
    masks['wreath'] = b64(wm); masks['ring'] = b64(rm)
    meta.update({'lab_units_per_px_land': sl, 'lab_units_per_px_por': sp})
    out = '<script>const MASKS=' + json.dumps(masks) + ';\n// Stage 4.2 wreath mask: ' + json.dumps(meta) + '\n</script>\n'
    open(MASKS, 'w', encoding='utf-8').write(out)
    print(json.dumps(meta, indent=1)); print(os.path.relpath(MASKS), len(out))
    if PREV:
        os.makedirs(PREV, exist_ok=True); wm.save(f'{PREV}/wreath.png'); rm.save(f'{PREV}/ring_cardo42.png')
