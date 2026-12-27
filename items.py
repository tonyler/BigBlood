"""Draw the v2 hand items into one 4 by 2 sheet: rock, corn (whole, two bites, cob),
cairn base, basket back and basket front. Deterministic; needs Pillow."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter
import math, random

art = Path(__file__).parent / 'site' / 'v2'
B = 1024
CELL = 256
INK = (46, 30, 26, 255)
r = random.Random(11)

def blob(points, n=12):
    """Closed Catmull-Rom curve through the points."""
    out, k = [], len(points)
    for i in range(k):
        a, b, c, d = (points[(i+j) % k] for j in (-1, 0, 1, 2))
        for s in range(n):
            t = s/n
            out.append(tuple(.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t**3) for q in (0, 1)))
    return out

def sheet():
    return Image.new('RGBA', (B, B))

def mask(points):
    m = Image.new('L', (B, B))
    ImageDraw.Draw(m).polygon(points, fill=255)
    return m

def outline(im, points, width=20):
    d = ImageDraw.Draw(im)
    for i, (a, b) in enumerate(zip(points, points[1:]+points[:1])):
        w = width*(.72+.28*math.sin(i*.21))
        d.line((a, b), fill=INK, width=int(w))
        d.ellipse((a[0]-w/2, a[1]-w/2, a[0]+w/2, a[1]+w/2), fill=INK)

def shade(im, m, box, colour, blur=60):
    """Soft wash inside a mask: everything outside the lit ellipse darkens."""
    lit = Image.new('L', (B, B), 255)
    ImageDraw.Draw(lit).ellipse(box, fill=0)
    lit = ImageChops.multiply(lit.filter(ImageFilter.GaussianBlur(blur)), m)
    im.paste(Image.new('RGBA', (B, B), colour), (0, 0), lit.point(lambda v: int(v*.6)))

def stone(points, crop, light):
    src = Image.open(art / 'cutouts.png').convert('RGBA').crop(crop).resize((B, B), Image.LANCZOS)
    im, m = sheet(), mask(points)
    base = Image.new('RGBA', (B, B), (142, 128, 132, 255))
    base.alpha_composite(src)
    im.paste(base, (0, 0), m)
    shade(im, m, light, (58, 46, 74, 255), 90)
    outline(im, points)
    return im

def rock():
    pts = [(140, 600), (205, 350), (400, 200), (640, 178), (838, 330), (905, 560), (800, 780), (520, 862), (250, 800)]
    # Nearly straight chipped edges with just their corners knocked off.
    chip = []
    for i, q in enumerate(pts):
        a, c = pts[i-1], pts[(i+1) % len(pts)]
        chip += [tuple(q[k]+(a[k]-q[k])*.16 for k in (0, 1)), tuple(q[k]+(c[k]-q[k])*.16 for k in (0, 1))]
    im = stone(chip, (560, 520, 830, 790), (190, 110, 860, 660))
    return im

def base():
    pts = blob([(50, 700), (120, 590), (360, 540), (680, 545), (910, 600), (975, 710), (890, 800), (520, 830), (140, 800)])
    im = stone(pts, (440, 640, 760, 800), (120, 480, 900, 720))
    d = ImageDraw.Draw(im)
    d.line([(90, 690), (330, 650), (640, 665), (940, 690)], fill=INK, width=10, joint='curve')
    return im

def width_at(t):
    """Half-width of the ear along its length, base to tip."""
    return 172*math.sqrt(max(0., 1-((t-.36)/.68)**2)) if t > .36 else 172*(1-.35*((.36-t)/.36)**2)

def corn(bites):
    im = sheet()
    ear = [(512+width_at(t/40)*s, 800-690*t/40) for s in (1, -1) for t in (range(41) if s == 1 else range(40, -1, -1))]
    m = mask(ear)
    body = Image.new('RGBA', (B, B), (226, 152, 24, 255) if bites < 3 else (222, 190, 128, 255))
    d = ImageDraw.Draw(body)
    eaten = [[], [(700, 330, 190)], [(700, 330, 190), (330, 480, 200)], [(512, 480, 900)]][bites]
    for row in range(17):
        t = (row+.5)/17
        y, w = 800-690*t, width_at(t)
        for col in range(-4, 5):
            a = (col+(.5 if row % 2 else 0))/3.7*1.5
            if abs(a) > 1.5:
                continue
            x = 512+w*math.sin(a)
            kw, kh = max(9, w*.26*math.cos(a)), 25
            gone = any((x-u)**2+(y-v)**2 < q*q for u, v, q in eaten)
            if gone:
                d.ellipse((x-kw*.8, y-kh*.7, x+kw*.8, y+kh*.7), fill=(236, 212, 158, 255), outline=(150, 106, 62, 255), width=5)
                d.ellipse((x-kw*.3, y-kh*.25, x+kw*.3, y+kh*.3), fill=(166, 118, 70, 255))
            else:
                g = r.randint(-14, 14)
                d.ellipse((x-kw, y-kh, x+kw, y+kh), fill=(250, 196+g, 52, 255), outline=(150, 84, 20, 255), width=6)
                d.ellipse((x-kw*.6, y-kh*.65, x+kw*.1, y-kh*.05), fill=(255, 236, 150, 255))
    im.paste(body, (0, 0), m)
    shade(im, m, (330, 60, 610, 800), (128, 62, 26, 255), 50)
    outline(im, ear, 18)
    d = ImageDraw.Draw(im)
    for k in range(9):
        a = -1.57+(k-4)*.16
        d.line([(512+(k-4)*5, 125), (512+math.cos(a)*70, 125+math.sin(a)*62), (512+math.cos(a)*100+(k-4)*5, 128+math.sin(a)*92)], fill=(126, 74, 34, 255), width=9, joint='curve')
    # Folded husk: two long side leaves, then a cupped front leaf.
    leaves = [([(500, 930), (330, 860), (235, 690), (190, 470), (140, 400), (285, 480), (370, 680), (500, 810)], (176, 186, 84)),
              ([(524, 930), (700, 860), (800, 700), (840, 520), (905, 440), (740, 520), (650, 700), (524, 810)], (148, 166, 66)),
              ([(512, 960), (400, 890), (345, 760), (372, 610), (470, 720), (540, 770), (640, 650), (682, 760), (620, 890)], (204, 204, 112))]
    for pts, c in leaves:
        p = blob(pts)
        m = mask(p)
        im.paste(Image.new('RGBA', (B, B), c+(255,)), (0, 0), m)
        veins = sheet()
        v = ImageDraw.Draw(veins)
        tip = pts[4] if len(pts) == 8 else pts[3]
        for k in range(-5, 6):
            v.line([(512+k*6, 930), ((512+tip[0])/2+k*26, (930+tip[1])/2+60), (tip[0]+k*7, tip[1])], fill=(96, 106, 40, 255) if k % 2 else (232, 226, 150, 255), width=7, joint='curve')
        im.paste(veins, (0, 0), ImageChops.multiply(m, veins.getchannel('A')))
        outline(im, p, 16)
    d = ImageDraw.Draw(im)
    d.polygon([(470, 925), (554, 925), (546, 1000), (480, 1000)], fill=(160, 170, 84, 255), outline=INK, width=13)
    return im

def basket(front):
    im = sheet()
    if not front:
        rim = blob([(90, 330), (300, 255), (512, 236), (724, 255), (934, 330), (724, 410), (512, 428), (300, 410)])
        im.paste(Image.new('RGBA', (B, B), (92, 56, 36, 255)), (0, 0), mask(rim))
        d = ImageDraw.Draw(im)
        for x in range(130, 920, 52):
            d.line((x, 250, x+8, 420), fill=(132, 84, 48, 255), width=16)
        im.putalpha(ImageChops.multiply(im.getchannel('A'), mask(rim)))
        outline(im, rim, 34)
        d = ImageDraw.Draw(im)
        d.line(rim[:len(rim)//2+1], fill=(196, 138, 76, 255), width=16, joint='curve')
        return im
    side = [(88, 330)]+[(88+848*t/20, 330+math.sin(t/20*math.pi)*98) for t in range(21)]+[(512+math.copysign(abs(math.cos(a))**.32, math.cos(a))*(424-105*math.sin(a)), 330+(500+90*math.sin(a))*math.sin(a)) for a in (math.pi*t/40 for t in range(1, 40))]
    m = mask(side)
    body = Image.new('RGBA', (B, B), (120, 72, 40, 255))
    d = ImageDraw.Draw(body)
    for row in range(11):
        t = row/10
        half = 424-110*t
        for col in range(14):
            u = (col+.5)/14*2-1
            x = 512+half*math.sin(u*1.5)/math.sin(1.5)
            y = 370+t*520+math.cos(u*1.5)*74
            w = half/14*1.25*math.cos(u*1.25)+10
            over = (row+col) % 2
            c = r.choice([(214, 156, 86), (200, 140, 74), (226, 172, 100)]) if over else r.choice([(164, 106, 58), (150, 96, 52)])
            d.rounded_rectangle((x-w, y-25, x+w, y+25), 16, fill=c+(255,), outline=INK, width=8)
            if over:
                d.line((x-w*.6, y-9, x+w*.5, y-11), fill=(246, 208, 140, 255), width=6)
    im.paste(body, (0, 0), m)
    shade(im, m, (100, 210, 760, 900), (70, 36, 44, 255), 80)
    outline(im, side, 20)
    d = ImageDraw.Draw(im)
    lip = [(88+848*t/30, 330+math.sin(t/30*math.pi)*98) for t in range(31)]
    d.line(lip, fill=INK, width=66, joint='curve')
    for q, c in ((33, INK), (20, (206, 146, 80, 255))):
        for x, y in (lip[0], lip[-1]):
            d.ellipse((x-q, y-q, x+q, y+q), fill=c)
        if q == 33:
            d.line(lip, fill=(206, 146, 80, 255), width=40, joint='curve')
    for k in range(0, 30, 2):
        x, y = lip[k]
        d.line((x+4, y-20, x+26, y+22), fill=(120, 72, 40, 255), width=9)
    return im

out = Image.new('RGBA', (CELL*4, CELL*2))
for i, im in enumerate([rock(), corn(0), corn(1), corn(2), corn(3), base(), basket(False), basket(True)]):
    # Bleed colour under transparent pixels so filtering leaves no dark fringe.
    small = im.resize((CELL, CELL), Image.LANCZOS)
    out.paste(small, (i % 4*CELL, i//4*CELL))
out.save(art / 'items.png', optimize=True)
bg = Image.new('RGB', out.size, (120, 160, 80))
bg.paste(out, (0, 0), out)
bg.save('/tmp/items.png')
