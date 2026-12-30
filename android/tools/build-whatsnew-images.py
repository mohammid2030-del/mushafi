"""Builds the small pictures of «الجديد في مصحفي» (assets/whats-new.js) from the portraits already in the app:
assets/images/new/wall-1..4.webp (the drifting rows of the cover) and readers.webp (one row of reciter thumbnails, in the
order of WN_READERS). One strip per row keeps the cover light: about thirty full portraits need not be decoded.
Usage: build-whatsnew-images.py"""
import re
from pathlib import Path
from PIL import Image, ImageDraw
A = Path(__file__).resolve().parents[1] / 'assets'
OUT = A / 'images/new'; OUT.mkdir(exist_ok=True)
muezzins = re.search(r"const MUEZZIN_PHOTOS = \{(.*?)\}", (A / 'muezzin-pick.js').read_text('utf8'))[1]
faces = {k: v for k, v in re.findall(r"(\w+): '([^']+)'", muezzins)}
faces.update({p.stem: 'muezzin/' + p.name for p in (A / 'images/muezzin').glob('*.webp')})
order = re.search(r"const prayerVoices=\{(.*?)\}", (A / 'prayer-times.js').read_text('utf8'))[1]
muezzin = [faces[k] for k in re.findall(r"(\w+):'", order) if k in faces]
portraits = dict(re.findall(r"(\d+):'([\w-]+)'", re.search(r"surahReaderPortraits=\{(.*?)\}", (A / 'surah-player.js').read_text('utf8'))[1]))
ids = re.search(r"const WN_READERS = \[(.*?)\]", (A / 'whats-new.js').read_text('utf8'))[1].replace(' ', '').split(',')
readers = [portraits[i] + '.png' for i in ids]

def tile(name, w, h, zoom, top):
    """The head of a cut-out portrait on the app's gold ground."""
    im = Image.open(A / 'images' / name).convert('RGBA'); im = im.crop(im.getbbox())
    s = max(w / im.width, h / im.height) * zoom; im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    g = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(g)
    for y in range(h): d.line([(0, y), (w, y)], fill=tuple(round(a + (b - a) * y / h) for a, b in zip(*top)) + (255,))
    g.alpha_composite(im, ((w - im.width) // 2, 0) if im.width <= w else (0, 0), ((im.width - w) // 2 if im.width > w else 0, 0)) if im.width > w else g.alpha_composite(im, ((w - im.width) // 2, 0))
    return g.crop((0, 0, w, h))

def arch(im):
    w, h = im.size; k = 4; m = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(m)
    d.rounded_rectangle((0, h * k // 2, w * k, h * k), 32 * k // 2, fill=255); d.rectangle((0, w * k // 2, w * k, h * k - 20 * k), fill=255); d.ellipse((0, 0, w * k, w * k), fill=255)
    im.putalpha(m.resize((w, h), Image.LANCZOS)); return im

def strip(tiles, gap, name):
    w, h = tiles[0].size; s = Image.new('RGBA', (len(tiles) * (w + gap), h))
    for i, t in enumerate(tiles): s.paste(t, (i * (w + gap), 0))
    s.save(OUT / name, quality=80, method=6); print(name, s.size, (OUT / name).stat().st_size // 1024, 'KB')

DARK, LIGHT = ((91, 71, 38), (42, 33, 25)), ((239, 227, 200), (211, 189, 144))
shown = [r for r in readers if 'placeholder' not in r]
for n, row in enumerate([muezzin[:9], shown[:8], muezzin[9:18], shown[6:]], 1):
    strip([arch(tile(f, 182, 214, 1.0, DARK)) for f in row], 24, f'wall-{n}.webp')
strip([tile(f, 116, 116, 1.0, LIGHT).convert('RGB').convert('RGBA') for f in readers], 0, 'readers.webp')
