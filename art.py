"""Draw the v2 ground, path, wood and water by hand-like strokes (seamless tiles),
and clean the illustrated cutout sheet. Deterministic; needs Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import random, math

art = Path(__file__).parent / 'site' / 'v2'
S = 1024

def jitter(c, k, r):
    d = r.randint(-k, k)
    return tuple(max(0, min(255, v + d)) for v in c)

def canvas(base, r, washes):
    im = Image.new('RGB', (S, S), base)
    over = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(over)
    for _ in range(150):
        x, y, a = r.randrange(S), r.randrange(S), r.randint(30, 110)
        c = r.choice(washes) + (110,)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                d.ellipse((x-a+ox, y-a*.6+oy, x+a+ox, y+a*.6+oy), fill=c)
    over = over.filter(ImageFilter.GaussianBlur(14))
    im.paste(over, (0, 0), over)
    return im

class Pen:
    """Draws in tile units on a double-size sheet, for smooth downsampled linework."""
    def __init__(self, im):
        self.big = im.resize((S*2, S*2), Image.BICUBIC)
        self.d = ImageDraw.Draw(self.big)
    def line(self, pts, fill=None, width=1, joint=None):
        self.d.line([(x*2, y*2) for x, y in pts], fill=fill, width=width*2, joint=joint)
    def ellipse(self, box, fill=None, outline=None):
        self.d.ellipse([v*2 for v in box], fill=fill, outline=outline, width=2)
    def polygon(self, pts, fill=None, outline=None):
        self.d.polygon([(x*2, y*2) for x, y in pts], fill=fill, outline=outline, width=2)
    def arc(self, box, start, end, fill=None, width=1):
        self.d.arc([v*2 for v in box], start, end, fill=fill, width=width*2)
    def save(self, path):
        self.big.resize((S, S), Image.LANCZOS).save(path, optimize=True)

def wrap(d, pts, fill, width):
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            d.line([(x+ox, y+oy) for x, y in pts], fill=fill, width=width, joint='curve')

def curve(x, y, ang, length, bend, n=6):
    pts = [(x, y)]
    for i in range(n):
        ang += bend / n
        x += math.cos(ang) * length / n
        y += math.sin(ang) * length / n
        pts.append((x, y))
    return pts

def meadow():
    r = random.Random(1)
    im = canvas((150, 160, 62), r, [(176, 178, 66), (116, 142, 56), (200, 176, 74), (132, 156, 70)])
    d = Pen(im)
    for _ in range(1500):
        x, y = r.randrange(S), r.randrange(S)
        light = jitter(r.choice([(196, 194, 84), (172, 182, 70), (214, 188, 90)]), 12, r)
        for k in range(r.randint(3, 6)):
            pts = curve(x + k*5 - 10, y, -1.57 + r.uniform(-.7, .7), r.uniform(14, 34), r.uniform(-.8, .8))
            wrap(d, pts, (66, 82, 34), 4)
            wrap(d, [(a+2, b) for a, b in pts], light, 2)
    for _ in range(260):
        x, y = r.randrange(S), r.randrange(S)
        c = r.choice([(250, 240, 214), (244, 202, 70), (214, 92, 70)])
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                d.ellipse((x+ox-4, y+oy-3, x+ox+4, y+oy+3), fill=c, outline=(62, 52, 30))
    d.save(art / 'meadow.png')

def dirt():
    r = random.Random(2)
    im = canvas((203, 162, 106), r, [(220, 184, 126), (180, 134, 88), (232, 200, 142)])
    d = Pen(im)
    for _ in range(900):
        x, y = r.randrange(S), r.randrange(S)
        wrap(d, curve(x, y, r.uniform(-.3, .3), r.uniform(8, 40), r.uniform(-.5, .5)), jitter((140, 100, 68), 16, r), r.choice([1, 2, 3]))
    for _ in range(230):
        x, y, a = r.randrange(S), r.randrange(S), r.uniform(5, 20)
        ring = [(a*math.cos(t/9*6.283)*r.uniform(.8, 1.2), a*.65*math.sin(t/9*6.283)*r.uniform(.8, 1.2)) for t in range(9)]
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                p = [(x+ox+u, y+oy+v) for u, v in ring]
                d.polygon(p, fill=jitter((192, 170, 140), 5, r), outline=(92, 66, 50))
                d.line(p[0:5], fill=(84, 58, 44), width=3)
                d.arc((x+ox-a*.55, y+oy-a*.4, x+ox+a*.55, y+oy+a*.4), 195, 300, fill=(240, 226, 196), width=2)
    d.save(art / 'dirt.png')

def wood():
    r = random.Random(3)
    im = canvas((138, 88, 52), r, [(168, 112, 66), (104, 66, 46), (184, 132, 80)])
    d = Pen(im)
    for _ in range(420):
        x, y = r.randrange(S), r.randrange(S)
        pts = curve(x, y, 1.571 + r.uniform(-.12, .12), r.uniform(70, 260), r.uniform(-.35, .35), 12)
        wrap(d, pts, (52, 32, 30), r.randint(4, 11))
        wrap(d, [(a+9, b) for a, b in pts], (208, 156, 100), 3)
    d.save(art / 'wood.png')

def water():
    r = random.Random(4)
    im = canvas((55, 142, 148), r, [(38, 112, 134), (86, 174, 164), (48, 126, 150)])
    d = Pen(im)
    for _ in range(210):
        x, y, a = r.randrange(S), r.randrange(S), r.uniform(30, 90)
        pts = [(x + a*(t/8-.5), y - math.sin(t/8*math.pi)*a*.13) for t in range(9)]
        wrap(d, [(u, v+7) for u, v in pts], (26, 82, 104), 4)
        wrap(d, pts, jitter((184, 232, 218), 10, r), r.choice([3, 4, 6]))
    d.save(art / 'water.png')

def cutouts():
    im = Image.open(art / 'ink.png').convert('RGBA')
    a = im.getchannel('A').point(lambda v: 0 if v < 150 else 255)
    im.putalpha(a)
    clean = Image.new('RGBA', im.size)
    clean.paste(im, (0, 0), a)
    clean.save(art / 'cutouts.png', optimize=True)

meadow(); dirt(); wood(); water(); cutouts()
