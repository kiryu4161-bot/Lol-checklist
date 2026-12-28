# Baut data/cars.webp aus den Gazebo-Texturen. Alpha: 255 = Lack (färbbar), 170 = normal, 85 = Glas
import sys, numpy as np
from PIL import Image, ImageFilter
G, OUT = sys.argv[1] + '/', sys.argv[2]
A = np.zeros((3072, 2048, 4), np.uint8); A[..., 3] = 170
def put(x, y, s, f, paint=True, win=(), gam=1., dark=0):   # win: Fensterbereiche in 1/500
    im = Image.open(G + f); al = np.asarray(im.convert('RGBA').resize((s, s), Image.LANCZOS)).astype(float); c = al[..., :3].copy()
    lum = c.mean(-1); sat = c.max(-1) - c.min(-1); m = np.full((s, s), 170.); glass = np.zeros((s, s), bool); Y, X = np.mgrid[:s, :s] * 500 / s
    if gam != 1: k = 255 * (lum / 255) ** gam / np.maximum(lum, 1); c = np.where((sat < 30)[..., None], c * k[..., None], c)
    if paint == 'pickup': p = (lum > 64) & (sat < 26) & ((Y < 148) & ~((X < 110) & (Y > 95)) & ~((X > 355) & (X < 445) & (Y > 95)) | (Y > 250) & (Y < 345) & (X > 98) & (X < 455)); glass = (lum < 62) & (sat < 14) & (lum > 14) & ((Y < 90) & (X > 130) | (Y > 250) & (Y < 345) & (X > 190) & (X < 455))
    elif paint: p = (al[..., 3] > 128) & (sat < 40) & (lum > 60)
    if paint: m[p] = 255
    for x0, y0, x1, y1 in win: glass |= (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1) & ((al[..., 3] < 200) | (paint is False))
    if dark: glass |= (al[..., 3] < 128) & (lum < dark) & (sat < 20)
    m[glass] = 85; c[glass] = c[glass] * (.45 if paint == 'pickup' else .12) + np.array([6, 9, 12])
    A[y:y+s, x:x+s, :3] = np.clip(c, 0, 255); A[y:y+s, x:x+s, 3] = m
put(0, 0, 1024, 'hatchback/materials/textures/hatchback.png', True, [(105, 55, 180, 368), (158, 258, 256, 400), (378, 185, 415, 312), (370, 338, 445, 414)], .8)
put(1024, 0, 1024, 'pickup/materials/textures/pickup_diffuse.jpg', 'pickup')
put(0, 1024, 1024, 'suv/materials/textures/suv.png', True, (), 1, 34); put(1024, 1024, 1024, 'fire_truck/materials/textures/fire_truck.png', False)
put(0, 2048, 512, 'ambulance/materials/textures/ambulance.png', False, [(136, 68, 213, 134), (336, 376, 413, 418)], .5); put(512, 2048, 512, 'bus/materials/textures/bus.png', True, [(0, 170, 268, 236), (215, 150, 350, 262), (78, 345, 356, 412), (0, 322, 64, 402)], .5)
def wheel(x, y, f, qx, qy, hub):
    im = Image.open(G + f).convert('RGB'); h = im.width // 2; a = np.asarray(im.crop((qx*h, qy*h, qx*h+h, qy*h+h)).resize((512, 512), Image.LANCZOS)).astype(float)
    Y, X = np.mgrid[:512, :512]; r = np.hypot(X - 255.5, Y - 255.5) / 256
    for i in range(176, 260):                       # Reifenschrift entfernen
        k = (r >= i / 256) & (r < (i + 1) / 256)
        if k.any(): a[k] = np.median(a[k], 0) if i / 256 > .74 else a[k]
    k = r < hub; g = 150 - 90 * (r / hub) ** 6; a[k] = g[k][:, None]   # Markenzeichen entfernen
    a[r > 1] = 14; A[y:y+512, x:x+512, :3] = np.clip(a, 0, 255)
W3, W1 = 'hatchback/materials/textures/wheels3.png', 'suv/materials/textures/wheels_01.png'
wheel(1024, 2048, W3, 0, 0, .1); wheel(1536, 2048, W3, 1, 1, .13); wheel(0, 2560, W1, 0, 0, .0001); wheel(512, 2560, W1, 1, 1, .12)
for i, v in enumerate([255, 170, 85]): A[2560:2816, 1024+i*256:1280+i*256] = [255, 255, 255, v]
from PIL import ImageDraw, ImageFont
T = Image.new('L', (512, 128)); d = ImageDraw.Draw(T); d.text((256, 66), 'POLIZEI', 255, ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 104), 'mm'); A[2816:2944, 1024:1536, :3] = np.asarray(T)[..., None]
im = Image.fromarray(A, 'RGBA'); im.save(OUT + '/cars.webp', quality=84, method=6, exact=True); im.resize((1024, 1536), Image.LANCZOS).save(OUT + '/cars_s.webp', quality=84, method=6, exact=True)
o = Image.new('RGB', (2048, 3072)); o.paste(im.convert('RGB')); o.resize((700, 1050)).save(sys.argv[3] + '/a1.png'); Image.fromarray(A[..., 3]).resize((700, 1050)).save(sys.argv[3] + '/a2.png')
