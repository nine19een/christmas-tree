"""TEST ONLY · inputs for the real-MediaPipe smoke tests, generated locally (no download, no photos of people):
hand emoji from the system's Noto Color Emoji font (SIL OFL 1.1), drawn large on a plain background.
These are drawings, not real hands — they only prove the real runtime and model produce keypoints end to end.
Writes PNG stills and a looping 640×480 y4m 'camera' video for Chrome's --use-file-for-fake-video-capture.
Usage: python make_hand_assets.py <out dir>"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, features
OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets'; os.makedirs(OUT, exist_ok=True)
FONT = os.environ.get('XT_EMOJI_FONT', '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf')
BG = (160, 160, 155)
# emoji + skin tone + height: the combinations the real model detected in Stage 3.1 (others are cartoon-like and are not found)
STILLS = {'open_a': ('\U0001F590\U0001F3FD', 200), 'open_b': ('\U0001F590\U0001F3FE', 330), 'open_c': ('\U0001F590\U0001F3FF', 200), 'raised_a': ('✋\U0001F3FC', 200),
          'one_a': ('☝\U0001F3FC', 200), 'two_a': ('✌\U0001F3FC', 200),
          'neg_fist_cartoon': ('✊\U0001F3FC', 200)}
# Some Windows Pillow distributions cannot compose a hand + skin-tone modifier.
# Pin the same glyphs in an in-memory cmap for Pillow builds without libraqm.
codes = {}
source = FONT
if not features.check('raqm'):
    from io import BytesIO
    from fontTools.ttLib import TTFont
    font = TTFont(FONT)
    cmap = font.getBestCmap()
    pairs = {(base, *lig.Component): lig.LigGlyph for lookup in font['GSUB'].table.LookupList.Lookup
             for sub in lookup.SubTable for base, ligs in getattr(sub, 'ligatures', {}).items() for lig in ligs}

    # Resolve the skin-tone pair to a single glyph ID. Still use Pillow and
    # FreeType for premultiplication, bitmap origin and edge rounding.
    names = {ch: pairs[tuple(cmap[ord(c)] for c in ch)] for ch, _ in STILLS.values()}
    codes = {ch: 0xE000+i for i, ch in enumerate(names)}
    cmap.update({codes[ch]: name for ch, name in names.items()})
    source = BytesIO()
    font.save(source)
    source.seek(0)

f = ImageFont.truetype(source, 109)


def glyph(ch):
    im = Image.new('RGBA', (136, 128), (0, 0, 0, 0))
    label = chr(codes[ch]) if codes else ch
    ImageDraw.Draw(im).text((0, 0), label, font=f, embedded_color=True)
    return im


def draw(ch, hs, dx=0):
    im = glyph(ch)
    im = im.crop(im.getbbox())
    c = Image.new('RGB', (640, 480), BG); w = int(im.width * hs / im.height); e = im.resize((w, hs), Image.LANCZOS); c.paste(e, ((640 - w) // 2 + dx, (480 - hs) // 2 + 20), e); return c
for k, (ch, hs) in STILLS.items(): draw(ch, hs).save(f'{OUT}/{k}.png')
Image.new('RGB', (640, 480), BG).save(f'{OUT}/neg_blank.png')
# camera video, 13 s loop: open 2 s → one 2 s → two 2 s → open 2 s → open moving to the subject's right 2.5 s → empty 2 s
def yuv(im):
    a = np.asarray(im.convert('YCbCr')); u = a[:, :, 1].reshape(240, 2, 320, 2).mean((1, 3)).astype(np.uint8); v = a[:, :, 2].reshape(240, 2, 320, 2).mean((1, 3)).astype(np.uint8)
    return b'FRAME\n' + a[:, :, 0].tobytes() + u.tobytes() + v.tobytes()
seq = [('open_a', 0)] * 60 + [('one_a', 0)] * 60 + [('two_a', 0)] * 60 + [('open_a', 0)] * 60 + [('open_a', int(150 - 300 * i / 75)) for i in range(75)] + [('open_a', -150)] * 15 + [(None, 0)] * 60
cache = {}
with open(f'{OUT}/hands.y4m', 'wb') as fo:
    fo.write(b'YUV4MPEG2 W640 H480 F30:1 Ip A1:1 C420jpeg\n')
    for k, dx in seq:
        if (k, dx) not in cache: cache[(k, dx)] = yuv(draw(*STILLS[k], dx) if k else Image.new('RGB', (640, 480), BG))
        fo.write(cache[(k, dx)])
print('assets in', OUT)
