# Prepara los materiales escaneados de Poly Haven (CC0) para el modo realista. Uso: python3 preparar.py carpeta_descargas web/real
# Deja cada color neutro (lo tine el juego), saca manchas grandes que delatan la repeticion y arma las hojas con plantas escaneadas.
import sys, numpy as np
from PIL import Image
D, S = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(7)
lin = lambda a: (np.asarray(a, np.float32) / 255) ** 2.2
srgb = lambda a: (np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
def suave(a, s):
    H, W = a.shape[:2]; f = np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(H)[:, None] ** 2 + np.fft.fftfreq(W)[None] ** 2)); return np.stack([np.fft.ifft2(np.fft.fft2(a[..., i]) * f).real for i in range(a.shape[2])], 2).astype(np.float32)
def material(n, o, media=.62, plano=.8, croma=1., px=1024, marca=1.):
    a = lin(Image.open(f"{D}/pre/{n}.jpg").convert("RGB").resize((px, px), Image.LANCZOS)); b = suave(a, px / 7); a = a / np.maximum(b, .01) ** plano; a /= a.mean((0, 1)); l = a.mean(2, keepdims=True); a = l + (a - l) * croma; a = np.maximum(a, .02) ** marca; a /= a.mean(); Image.fromarray(srgb(a * media)).save(f"{S}/{o}.jpg", quality=80, optimize=True, subsampling=2)
    Image.open(f"{D}/pre/{n}.n.jpg").convert("RGB").resize((512, 512), Image.LANCZOS).save(f"{S}/{o}_n.jpg", quality=82, optimize=True, subsampling=0)
material("asphalt_04", "asfalto", .60); material("aerial_beach_01", "arena", .72, 1.); material("leafy_grass", "pasto", .50, .9, .38); material("coast_sand_01", "suelo", .62, .85); material("concrete_pavement", "baldosa", .66, .6, 1., 1024, 1.8); material("clay_roof_tiles_02", "techo", .50, .5, .42); material("plastered_wall", "estuco", .74, .7); material("palm_tree_bark", "corteza", .55, .7, .7, 512); material("rock_face_03", "roca", .60, .7, .7, 512)
def recorte(n, caja):
    c = Image.open(f"{D}/hoj/{n}.d.jpg").convert("RGB"); m = Image.open(f"{D}/hoj/{n}.a.png"); m = Image.fromarray((np.asarray(m, np.float32) / 257).astype(np.uint8)) if m.mode.startswith("I") else m.convert("L"); r = c.copy(); r.putalpha(m); r = r.crop([int(q * 1024) for q in caja]); return r.crop(r.getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox())
def pega(L, r, x, y, ang, esc, luz=1., pie=(.5, 1.)):  # gira en torno al pie de la hoja
    w, h = max(2, int(r.width * esc)), max(2, int(r.height * esc)); q = r.resize((w, h), Image.LANCZOS); R = int(np.hypot(w, h)) + 2; t = Image.new("RGBA", (2 * R, 2 * R)); t.paste(q, (int(R - pie[0] * w), int(R - pie[1] * h))); t = t.rotate(ang, Image.BICUBIC)
    if luz != 1: a = np.asarray(t).astype(np.float32); a[..., :3] *= luz; t = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
    L.alpha_composite(t, (max(0, int(x - R)), max(0, int(y - R))), (max(0, -int(x - R)), max(0, -int(y - R))))
def neutro(L, media):  # reparte el color bajo lo transparente y deja gris con matices
    a = np.asarray(L).astype(np.float32); m = a[..., 3:] / 255; c = (a[..., :3] / 255) ** 2.2; k = (c * m).sum((0, 1)) / m.sum(); c = c / k; l = c.mean(2, keepdims=True); c = np.where(m > .1, l + (c - l) * .7, 1.); return np.clip(c * media, 0, 1), m[..., 0]
isla = [recorte("island_tree_01_leaves", c) for c in [(0, 0, .15, .52), (.16, 0, .34, .42), (.35, 0, .49, .4), (.5, 0, .66, .4), (.67, 0, .83, .45), (0, .6, .19, 1), (.2, .55, .36, 1), (.4, .58, .58, 1)]]
jac = [recorte("jacaranda_tree_leaves", (.15, 0, 1, .5)), recorte("jacaranda_tree_leaves", (.22, .58, 1, 1))]
brz = [recorte("grass_medium_02", c) for c in [(0, 0, .19, 1), (.33, .2, .42, .75), (.88, .0, 1, 1)]]
abeto = [recorte("fir_tree_01_twig", c) for c in [(.18, 0, .44, .33), (.64, 0, .96, .38), (.3, .39, .66, .79), (.62, .44, .98, .84)]]
T = 512; hoja = Image.new("RGBA", (T, T)); 
for i in range(300): an = rng.random() * 360; d = rng.random() ** .55 * 190 - 26; r = isla[rng.integers(8)]; pega(hoja, r, 256 + np.cos(np.radians(an)) * d, 256 - np.sin(np.radians(an)) * d, an - 90 + rng.normal(0, 38), 66 / r.height * rng.uniform(.75, 1.2), .50 + .55 * i / 300)
palma = Image.new("RGBA", (T, T))
for i in range(46):
    u = i / 46; l = 235 * np.sin(min(1, u * .95 + .14) * np.pi) ** .5 + 12; x = 8 + u * 440
    for s in (-1, 1): r = brz[(i + s) % 3]; pega(palma, r.resize((max(10, r.width // 2), r.height)), x, 256, -s * (58 - 34 * u) - (0 if s > 0 else 180) + (0 if s > 0 else 0) + rng.normal(0, 4) if s > 0 else 180 + (58 - 34 * u) * 1 + rng.normal(0, 4) - 0, l / r.height, rng.uniform(.75, 1.1))
q = np.asarray(palma).copy(); q[251:261, 6:470] = (170, 160, 110, 255); palma = Image.fromarray(q, "RGBA")
pino = Image.new("RGBA", (T, T))
for i in range(13):
    u = i / 13; x = 14 + u * 400; e = (1 - u * .62)
    for s in (-1, 1): r = abeto[rng.integers(4)]; pega(pino, r, x, 256, -s * 48 if s > 0 else 180 + 48 - 0, 225 * e / r.height, rng.uniform(.8, 1.1))
pega(pino, abeto[2], 380, 256, -90, 130 / abeto[2].height); q = np.asarray(pino).copy(); q[253:259, 4:430] = (110, 88, 62, 255); pino = Image.fromarray(q, "RGBA")
C = np.ones((1024, 1024, 3), np.float32); M = np.ones((1024, 1024), np.float32)
for L, (y, x), me in [(hoja, (0, 0), .56), (pino, (0, 512), .52), (palma, (512, 512), .56)]: c, m = neutro(L, me); C[y:y + 512, x:x + 512] = c; M[y:y + 512, x:x + 512] = m
Image.fromarray(srgb(C)).save(f"{S}/hojas.jpg", quality=82, subsampling=0); Image.fromarray((M * 255).astype(np.uint8)).save(f"{S}/hojas_a.png", optimize=True)
mata = Image.new("RGBA", (512, 512)); cl = [recorte("grass_medium_01", (.2, .74, .52, .9)), recorte("grass_medium_01", (.22, .88, .55, 1)), recorte("grass_medium_01", (.55, .87, .82, 1))]
for i in range(46): r = brz[rng.integers(3)]; pega(mata, r, rng.uniform(70, 442), 511, rng.normal(0, 17), rng.uniform(230, 470) / r.height * .95, .6 + .5 * i / 46)
c, m = neutro(mata, .55); y = np.linspace(1.12, .45, 512)[:, None, None]; Image.fromarray(srgb(c * y)).resize((256, 256), Image.LANCZOS).save(f"{S}/mata.jpg", quality=82, subsampling=0); Image.fromarray((m * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(f"{S}/mata_a.png", optimize=True)
# cielo: mitad de arriba del panorama, revelado con la misma curva que usa el juego
import os
sys.path.insert(0, D); from hdr import lee
a = lee(f"{D}/kloofendal_48d_partly_cloudy_puresky.hdr")[:1024]; m = a[985:1012].mean((0, 1)); x = a * 1.12; q = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); print("horizonte", (q[985:1012].mean((0, 1)) * 255).round()); Image.fromarray((q * 255 + .5).astype(np.uint8)).save(f"{S}/cielo.jpg", quality=84, optimize=True)
