# Arma las seis personas del modo realista con la malla, ropa, zapatos, pelo y pieles que MakeHuman libera como CC0.
# Uso: python3 preparar.py carpeta_makehuman carpeta_mpfb2 trabajo   (despues: node achicar.js trabajo web/real)
import sys, json, gzip, os, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
MH, MP, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(4)

# ---------- malla base ----------
V, VT, F, grupo = [], [], {}, None
for l in open(MP + '/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': grupo = p[1]
    elif p[0] == 'f': F.setdefault(grupo, []).append([[int(y) - 1 for y in q.split('/')[:2]] for q in p[1:]])
V = np.array(V); VT = np.array(VT); CUB = {g: sorted({q[0] for f in fs for q in f}) for g, fs in F.items() if g.startswith('joint')}
def tri(fs):
    r = []
    for f in fs:
        for i in range(1, len(f) - 1): r.append([f[0], f[i], f[i + 1]])
    return np.array(r)
CUERPO = tri(F['body'])
def forma(n):
    d = np.zeros_like(V); f = glob.glob(MP + '/targets/' + n + '.target.gz'); assert f, n
    for l in gzip.open(f[0], 'rt'):
        p = l.split()
        if len(p) == 4 and p[0][0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
    return d
RIG = json.load(open(MP + '/rigs/standard/rig.game_engine.json')); RIG = RIG.get('bones', RIG); WJ = json.load(open(MP + '/rigs/standard/weights.game_engine.json'))['weights']
HU = list(RIG); HI = {h: i for i, h in enumerate(HU)}; W0 = np.zeros((len(V), len(HU)))
for h, l in WJ.items():
    for i, w in l: W0[i, HI[h]] = w
W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-9)

# ---------- piezas ajustables ----------
def pieza(n):
    f = [q for q in glob.glob(MH + '/proxies/' + n + '/*.json')][0]; d = json.load(open(f)); a = d['faces']; r = []; i = 0
    while i < len(a):
        t = a[i]; q = 4 if t & 1 else 3; vs = a[i + 1:i + 1 + q]; i += 1 + q + (1 if t & 2 else 0); u = [0] * q
        if t & 8: u = a[i:i + q]; i += q
        if t & 16: i += 1
        if t & 32: i += q
        r.append(list(zip(vs, u)))
    return dict(ref=np.array(d['ref_vIdxs']), w=np.array(d['weights']), of=np.array(d['offsets']), uv=np.array(d['uvs'][0]).reshape(-1, 2), f=tri(r), dele=np.array(d['metadata'].get('deleteVerts') or np.zeros(len(V)), bool), dir=os.path.dirname(f))
def rot(a, b):  # giro minimo que lleva a hacia b
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + c)
def eje(a, t): a = a / np.linalg.norm(a); k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * k + (1 - np.cos(t)) * k @ k
def pose(P):
    cab = {h: P[CUB[RIG[h]['head']['cube_name']]].mean(0) if RIG[h]['head'].get('cube_name') in CUB else np.zeros(3) for h in HU}; M = {}; R = {}
    def pone(h, r=None):  # r: giro en el mundo ya aplicado al hueso
        pa = RIG[h].get('parent'); Rp, tp = M[pa] if pa else (np.eye(3), np.zeros(3)); Q = Rp if r is None else r @ Rp; c = Rp @ cab[h] + tp; M[h] = (Q, c - Q @ cab[h])
    orden = []; 
    def baja(h): orden.append(h); [baja(k) for k in HU if RIG[k].get('parent') == h]
    [baja(h) for h in HU if not RIG[h].get('parent')]
    nor = {}
    for s in 'lr':
        d = cab['middle_02_' + s] - cab['hand_' + s]; n = np.cross(d, cab['index_01_' + s] - cab['pinky_01_' + s]); nor[s] = n / np.linalg.norm(n) * (-1 if n[1] > 0 else 1)
    for h in orden:
        pa = RIG[h].get('parent'); r = None
        if h[:-2] in ('upperarm', 'lowerarm', 'hand'):
            s = h[-1]; sg = 1 if s == 'l' else -1; sig = {'upperarm': 'lowerarm_', 'lowerarm': 'hand_', 'hand': 'middle_01_'}[h[:-2]] + s; d = M[pa][0] @ (cab[sig] - cab[h]); r = rot(d, np.array({'upperarm': [.115 * sg, -1, -.02], 'lowerarm': [.02 * sg, -1, .10], 'hand': [-.03 * sg, -1, .10]}[h[:-2]]))
        elif h.split('_')[0] in ('index', 'middle', 'ring', 'pinky'):
            n, k, s = h.split('_'); g = {'l': (18, 26, 18), 'r': (48, 62, 40)}[s][int(k) - 1]; sig = f'{n}_{int(k)+1:02d}_{s}'; d = cab[sig if sig in cab else h] - cab[h if sig in cab else f'{n}_02_{s}']; a = M[pa][0] @ np.cross(d, nor[s]); r = eje(a, np.radians(g * (1 + .10 * ('index', 'middle', 'ring', 'pinky').index(n))))
        elif h.startswith('thumb') and h[-1] == 'r':
            d = cab['thumb_02_r'] - cab['thumb_01_r']; r = eje(M[pa][0] @ np.cross(d, nor['r']), np.radians(20))
        pone(h, r)
    return M, cab
def dobla(P, W, M):
    r = np.zeros_like(P)
    for i, h in enumerate(HU):
        w = W[:, i:i + 1]
        if w.any(): r += w * (P @ M[h][0].T + M[h][1])
    return r

# ---------- huesos del juego ----------
BJ = ['cuerpo', 'torso', 'cabeza', 'bi', 'bic', 'bd', 'bdc', 'pi', 'pic', 'pd', 'pdc', 'pii', 'pid']
MAPA = {'Root': {0: 1}, 'pelvis': {0: 1}, 'spine_01': {0: .5, 1: .5}, 'spine_02': {1: 1}, 'spine_03': {1: 1}, 'clavicle_l': {1: 1}, 'clavicle_r': {1: 1}, 'neck_01': {1: .5, 2: .5}, 'head': {2: 1}, 'upperarm_l': {3: 1}, 'upperarm_r': {5: 1}, 'thigh_l': {7: 1}, 'thigh_r': {9: 1}, 'calf_l': {8: 1}, 'calf_r': {10: 1}, 'foot_l': {11: 1}, 'ball_l': {11: 1}, 'foot_r': {12: 1}, 'ball_r': {12: 1}}
MM = np.zeros((len(HU), len(BJ)))
for h in HU:
    for j, w in (MAPA.get(h) or {4 if h.endswith('_l') else 6: 1}).items(): MM[HI[h], j] = w

# ---------- imagenes ----------
def abre(f, m='RGB'): return np.asarray(Image.open(f).convert(m)).astype(np.float32) / 255
lum = lambda a: (a[..., :3] * [.3, .59, .11]).sum(-1, keepdims=True)
def tine(a, color, sat=1., con=1.):  # cambia el color de una tela y conserva pliegues y costuras
    l = lum(a); l = np.clip((l / l.mean() - 1) * con + 1, 0, 3); return np.clip(l * np.array(color) * sat + (1 - sat) * a, 0, 1)
def quita(a, caja, desde):  # tapa un estampado copiando tela lisa de otro lugar, con borde suave
    x0, y0, x1, y1 = caja; w, h = x1 - x0, y1 - y0; X, Y = desde; m = np.zeros((h, w), np.float32); m[8:-8, 8:-8] = 1; m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))) / 255.; b = a.copy(); s = a[Y:Y + h, X:X + w]; s = s - s.mean((0, 1)) + a[y0:y1, x0:x1].reshape(-1, 3).mean(0) * 0 + np.median(np.concatenate([a[y0:y1, x0:x0 + 5].reshape(-1, 3), a[y0:y1, x1 - 5:x1].reshape(-1, 3)]), 0); b[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m[..., None]) + s * m[..., None]; return np.clip(b, 0, 1)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'elenco.py')).read())
