# Quien es cada persona, con que se viste y como se arma su imagen de 1024
TEX = MH + '/proxies/'; PIEL = MH + '/skins/'
def tex(n, suf='diffuse'): return abre(glob.glob(f'{TEX}{n}/textures/*{suf}*.png')[0])
def ropa(n):  # color con sombra de pliegues incluida, y relieve
    n = 'clothes/' + n
    c = tex(n); o = glob.glob(f'{TEX}{n}/textures/*_ao.png'); a = abre(o[0], 'L')[..., None] if o else 1; r = glob.glob(f'{TEX}{n}/textures/*_normal.png'); return c * (.35 + .65 * a), abre(r[0]) if r else np.full((512, 512, 3), [.5, .5, 1.], np.float32)
def zona(a, m, b): return a * (1 - m) + b * m
def rect(x0, y0, x1, y1): m = np.zeros((512, 512, 1), np.float32); m[y0:y1, x0:x1] = 1; return m
def polera(n, color, arriba):  # cambia el color de la polera y borra estampado y ribetes naranjos
    c, r = ropa(n); base = c.copy(); m = np.zeros((512, 512, 1), np.float32)
    for q in arriba: m = np.maximum(m, rect(*q))
    l = lum(c); azul = (c[..., 2:3] > c[..., 0:1] * 1.35).astype(np.float32) * m; med = l[(azul > 0)].mean(); sombra = np.asarray(Image.fromarray((np.where(azul > 0, l, med)[..., 0] / med * 110).clip(0, 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)))[..., None] / 110.
    fino = np.clip(l / med, .75, 1.25) * azul + (1 - azul); q = sombra * .55 + fino * .45; q = np.where(azul > 0, q, sombra); return zona(c, m, np.clip(q * np.array(color), 0, 1)), r
ELENCO = [
    dict(sexo='male', raza=(.62, .30, .08), cuerpo=[('universal-male-young-averagemuscle-averageweight', .8), ('universal-male-young-maxmuscle-averageweight', .2)], ropa='male_casualsuit05', zapato='shoes04', pelo='short02', piel='young_caucasian_male/textures/young_lightskinned_male_diffuse2.png', tono=(.80, .70, .62), cabello=(.10, .07, .05), mochila=(.24, .15, .11), zonaj=(0, 280, 310, 512), jeans=(0.25, 0.32, 0.43, 0.6), alto=1.86),
    dict(sexo='male', raza=(.30, .60, .10), cuerpo=[('universal-male-young-averagemuscle-averageweight', 1)], ropa='male_casualsuit01', zapato='shoes03', pelo='short04', piel='young_caucasian_male/textures/young_lightskinned_male_diffuse.png', tono=(.74, .62, .53), cabello=(.045, .035, .03), mochila=(.16, .20, .15), alto=1.84),
    dict(sexo='female', raza=(.55, .35, .10), cuerpo=[('universal-female-young-averagemuscle-averageweight', 1)], ropa='female_casualsuit01', zapato='shoes06', pelo='ponytail01', piel='young_caucasian_female/textures/young_lightskinned_female_diffuse.png', tono=(.82, .72, .64), cabello=(.13, .075, .045), mochila=(.38, .13, .10), zonaj=(0, 205, 385, 512), jeans=(0.2, 0.27, 0.38, 0.9), alto=1.76, polera=(.62, .58, .50)),
    dict(sexo='male', raza=(.40, .10, .50), cuerpo=[('universal-male-young-maxmuscle-averageweight', .5), ('universal-male-young-averagemuscle-averageweight', .5)], ropa='male_casualsuit03', zapato='shoes01', pelo='afro01', piel='young_african_male/textures/young_darkskinned_male_diffuse.png', tono=(1.15, 1.05, .98), cabello=(.035, .028, .025), mochila=(.20, .20, .21), zonaj=(0, 0, 512, 512), jeans=(0.33, 0.3, 0.24, 0.55), alto=1.88),
    dict(sexo='male', raza=(.55, .40, .05), cuerpo=[('universal-male-young-averagemuscle-averageweight', .7), ('universal-male-young-averagemuscle-maxweight', .3)], edad=.30, ropa='male_casualsuit02', zapato='shoes06', pelo='short01', piel='middleage_caucasian_male/textures/middleage_lightskinned_male_diffuse.png', tono=(.78, .67, .58), cabello=(.09, .075, .065), mochila=(.13, .17, .24), zonaj=(0, 205, 385, 512), jeans=(0.22, 0.22, 0.23, 0.6), alto=1.83, polera=(.34, .15, .13)),
    dict(sexo='female', raza=(.75, .20, .05), cuerpo=[('universal-female-young-averagemuscle-averageweight', .8), ('universal-female-young-maxmuscle-averageweight', .2)], ropa='female_casualsuit01', zapato='shoes04', pelo='bob01', piel='young_caucasian_female/textures/young_lightskinned_female_diffuse2.png', tono=(.90, .81, .74), cabello=(.15, .095, .06), mochila=(.17, .23, .20), zonaj=(0, 205, 385, 512), jeans=(0.17, 0.20, 0.27, 0.6), alto=1.78, polera=(.12, .20, .22)),
]
def caja_redonda(cx, cy, cz, ex, ey, ez, r, n=5):  # cubo con cantos suaves: puntos, normales, uv por cara
    P, N, U, T3 = [], [], [], []
    for ax in range(3):
        for s in (-1, 1):
            b = len(P); a1, a2 = [(1, 2), (0, 2), (0, 1)][ax]
            for i in range(n + 1):
                for j in range(n + 1):
                    p = np.zeros(3); p[ax] = s; q = lambda t: np.sign(t) * abs(t) ** .7; p[a1] = q(i / n * 2 - 1); p[a2] = q(j / n * 2 - 1); e = np.array([ex, ey, ez]) / 2; c = np.clip(p * e, -(e - r), e - r); d = p * e - c; l = np.linalg.norm(d); m = d / l if l > 1e-9 else np.eye(3)[ax] * s; P.append(c + m * r + [cx, cy, cz]); N.append(m)
                    U.append((p[0] * .5 + .5, p[1] * .5 + .5) if ax == 2 else (p[a1 if ax else 2] * .5 * .5 + .5, p[1] * .5 + .5) if ax == 0 else (p[0] * .5 + .5, p[2] * .15 + .5 + s * .4))
            for i in range(n):
                for j in range(n):
                    a, c, d, e2 = b + i * (n + 1) + j, b + (i + 1) * (n + 1) + j, b + (i + 1) * (n + 1) + j + 1, b + i * (n + 1) + j + 1; w = [[a, c, d], [a, d, e2]]; T3 += w
    P, N, T3 = np.array(P), np.array(N), np.array(T3); g = np.cross(P[T3[:, 1]] - P[T3[:, 0]], P[T3[:, 2]] - P[T3[:, 0]]); mal = (g * N[T3[:, 0]]).sum(1) < 0; T3[mal] = T3[mal][:, [0, 2, 1]]; return P, N, np.array(U), T3
def tela_mochila(col):
    im = Image.new('RGB', (256, 256), tuple(int(255 * c) for c in col)); d = ImageDraw.Draw(im); os_ = tuple(int(150 * c) for c in col); cl = tuple(int(min(255, 330 * c)) for c in col)
    d.rounded_rectangle((34, 118, 222, 236), 16, outline=os_, width=4); d.rounded_rectangle((40, 124, 216, 230), 14, outline=cl, width=1); d.line((44, 140, 212, 140), fill=(25, 25, 26), width=5); d.line((44, 138, 212, 138), fill=(120, 118, 112), width=1); d.arc((20, 14, 236, 170), 180, 360, fill=(22, 22, 24), width=5); d.arc((14, 8, 242, 176), 180, 360, fill=os_, width=2); d.rectangle((112, 60, 144, 74), fill=cl); d.rectangle((200, 140, 208, 156), fill=(140, 138, 130))
    a = np.asarray(im).astype(np.float32) / 255; g = np.kron(np.tile([[1, .86], [.86, 1]], (64, 64)), np.ones((2, 2)))[..., None]; return np.clip(a * (.90 + .14 * g + rng.normal(0, .025, (256, 256, 1))), 0, 1)

todo = []
for ix, E in enumerate(ELENCO):
    P = V.copy(); s = E['sexo']; ed = E.get('edad', 0)
    for w, r in zip(E['raza'], ('caucasian', 'asian', 'african')): P += w * ((1 - ed) * forma(f'macrodetails/{r}-{s}-young') + ed * forma(f'macrodetails/{r}-{s}-old'))
    for n, w in E['cuerpo']: P += w * forma('macrodetails/' + n)
    M, cab = pose(P); PR = {}; ropas = [pieza('clothes/' + E['ropa']), pieza('clothes/' + E['zapato'])]
    dele = ropas[0]['dele'] | ropas[1]['dele']; f = CUERPO[~dele[CUERPO[..., 0]].any(1)]
    # solo la piel que se ve: cabeza, cuello con brazos, y manos (cada una vive en su propia zona de la imagen)
    ce_ = VT[f[..., 1]].mean(1); cx_, cy_ = ce_[:, 0], 1 - ce_[:, 1]; altura = P[f[..., 0]].mean(1)[:, 1]
    PR['cara'] = dict(v=P, W=W0, uv=VT, f=f[(cx_ > .635) & (cy_ > .17) & (cy_ < .86)]); PR['cuello'] = dict(v=P, W=W0, uv=VT, f=f[(cx_ < .76) & (cy_ < .30) & ~((cx_ > .635) & (cy_ > .17))]); PR['manos'] = dict(v=P, W=W0, uv=VT, f=f[(cx_ > .34) & (cx_ < .76) & (cy_ > .79) & (abs(P[f[..., 0]].mean(1)[:, 0]) > 3)])
    def ajusta(q): v = (P[q['ref']] * q['w'][..., None]).sum(1) + q['of']; w = np.maximum((W0[q['ref']] * q['w'][..., None]).sum(1), 0); return dict(v=v, W=w / w.sum(1, keepdims=True), uv=q['uv'], f=q['f'])
    PR['ropa'] = ajusta(ropas[0]); PR['zapato'] = ajusta(ropas[1]); PR['pelo'] = ajusta(pieza('hair/' + E['pelo'])); PR['ceja'] = ajusta(pieza('eyebrows/eyebrow001')); PR['ojo'] = ajusta(pieza('eyes/Low-Poly'))
    for k, p in PR.items():
        us, inv = np.unique(p['f'][..., 0], return_inverse=True); v, w = p['v'][us], p['W'][us]
        if k in ('pelo', 'ceja', 'ojo'): w = np.zeros_like(w); w[:, HI['head']] = 1
        q = dobla(v, w, M); p['v'] = q; p['B'] = w @ MM; p['i'] = inv.reshape(-1, 3); p['t'] = p['f'][..., 1]
    J = {h: M[h][0] @ cab[h] + M[h][1] for h in HU}; piso = PR['zapato']['v'][:, 1].min(); alto = PR['cara']['v'][:, 1].max() - piso; e = E['alto'] / alto
    conv = lambda v: (v - [0, piso, 0]) * e * [-1, 1, -1]
    for p in PR.values(): p['v'] = conv(p['v'])
    j = lambda h: conv(J[h]).tolist(); hu = dict(torso=[0, j('spine_02')[1], j('spine_02')[2]], cabeza=j('head'), bi=j('upperarm_l'), bic=j('lowerarm_l'), bd=j('upperarm_r'), bdc=j('lowerarm_r'), pi=j('thigh_l'), pic=j('calf_l'), pd=j('thigh_r'), pdc=j('calf_r'), pii=j('foot_l'), pid=j('foot_r'), mano=((np.array(j('hand_r')) + np.array(j('middle_02_r'))) / 2).tolist())
    z = PR['zapato']; b_ = PR['ropa']['v'][:, 1].min() + .03; k = z['v'][z['i'], 1].min(1) < b_; z['i'], z['t'] = z['i'][k], z['t'][k]  # el calcetin bajo el pantalon no se ve
    # normales suaves por punto real (no por costura de textura)
    for k, p in PR.items():
        a, b, c = (p['v'][p['i'][:, q]] for q in range(3)); g = np.cross(b - a, c - a); n = np.zeros_like(p['v']); [np.add.at(n, p['i'][:, q], g) for q in range(3)]; p['n'] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        # separa los puntos donde la textura se corta
        par = p['i'].reshape(-1) * 100000 + p['t'].reshape(-1); un, inv = np.unique(par, return_inverse=True); iv, it = un // 100000, un % 100000; p.update(V=p['v'][iv], N=p['n'][iv], U=p['uv'][it], B=p['B'][iv], I=inv.reshape(-1, 3))
    # mochila sobre la espalda y tirantes pegados a la ropa
    R = PR['ropa']['v']; yh = hu['bi'][1]; esp = R[(abs(R[:, 0]) < .10) & (R[:, 1] > yh - .32) & (R[:, 1] < yh - .02)][:, 2].max(); T_ = []
    for q in [(0, yh - .235, esp + .085, .29, .43, .17, .05), (0, yh - .325, esp + .185, .225, .19, .06, .024)]: T_.append(caja_redonda(*q) + (1,))
    def frente(x, y, s): c = R[(abs(R[:, 0] - x) < .035) & (abs(R[:, 1] - y) < .035)]; return (c[:, 2].min() if s < 0 else c[:, 2].max()) if len(c) else 0
    def cima(x): c = R[(abs(R[:, 0] - x) < .03)]; return c[:, 1].max()
    for s in (-1, 1):
        cam = [np.array([s * .095, yh - .06, esp + .03])]; x = s * .115; y = cima(x) + .012; cam += [np.array([x, y - .012, .055]), np.array([x, y, .0]), np.array([x, y - .022, -.055])]
        for d in (.09, .16, .23, .30): cam.append(np.array([x + s * d * .06, yh - d + .02, frente(x + s * d * .06, yh - d + .02, -1) - .014]))
        cam += [np.array([s * .175, yh - .36, 0.0]), np.array([s * .13, yh - .40, esp + .05])]; cam = np.array(cam); L, NN, UU, II = [], [], [], []
        for i, c in enumerate(cam):
            t = cam[min(i + 1, len(cam) - 1)] - cam[max(i - 1, 0)]; t /= np.linalg.norm(t); no = c - np.array([s * .05, min(c[1], yh - .10), .0]); no[0] *= .35 if abs(c[2]) > .05 else 1; no -= t * (no @ t); no /= np.linalg.norm(no); la = np.cross(t, no)
            for k_, (dx, dn) in enumerate([(-.024, 0), (-.018, .010), (.018, .010), (.024, 0)]): L.append(c + la * dx + no * dn); NN.append((no + la * np.sign(dx) * (.8 if dn == 0 else .2)) / np.linalg.norm(no + la * np.sign(dx) * (.8 if dn == 0 else .2))); UU.append((.06 + .05 * k_ / 3, .1 + .8 * i / (len(cam) - 1)))
            if i:
                for k_ in range(3): b = i * 4 + k_; II += [[b, b + 1, b - 3], [b, b - 3, b - 4]]
        L, NN, II = np.array(L), np.array(NN), np.array(II); g = np.cross(L[II[:, 1]] - L[II[:, 0]], L[II[:, 2]] - L[II[:, 0]]); mal = (g * NN[II[:, 0]]).sum(1) < 0; II[mal] = II[mal][:, [0, 2, 1]]; T_.append((L, NN, np.array(UU), II, 1))
    o = 0; A = [[], [], [], []]
    for v, n, u, i, _ in T_: A[0].append(v); A[1].append(n); A[2].append(u); A[3].append(i + o); o += len(v)
    B = np.zeros((o, len(BJ))); B[:, 1] = 1; PR['mochila'] = dict(V=np.concatenate(A[0]), N=np.concatenate(A[1]), U=np.concatenate(A[2]), I=np.concatenate(A[3]), B=B)

    # ---------- imagen: cada parte recortada a lo que usa ----------
    piel = abre(PIEL + E['piel']); m = piel.mean((0, 1)); piel = np.clip((.25 * lum(piel) + .75 * piel) * np.array(E['tono']) * 1.02, 0, 1)
    if E.get('polera'): cr = polera(E['ropa'], E['polera'], [(0, 0, 512, 210), (365, 0, 512, 512)])
    else: cr = ropa(E['ropa'])
    if E.get('jeans'):
        c = cr[0]; m = rect(*E['zonaj']) * (c[..., 2:3] > c[..., 0:1] * 1.08); l = lum(c); me = l[m > 0].mean(); cr = (zona(c, m, np.clip(((l / me - 1) * E['jeans'][3] + 1) * np.array(E['jeans'][:3]), 0, 1)), cr[1])
    liso = np.full((512, 512, 3), [.5, .5, 1.], np.float32); pe = abre(glob.glob(TEX + 'hair/' + E['pelo'] + '/textures/*diffuse*.png')[0], 'RGBA'); lp = lum(pe); k = (pe[..., 3:] > .3); lp = lp / max(lp[k].mean(), .01); pel = np.clip(np.array(E['cabello']) * (.35 + .65 * np.clip(lp, 0, 2.6)) * 1.5, 0, 1); ce = abre(TEX + 'eyebrows/eyebrow001/textures/eyebrow001.png', 'RGBA'); oj = abre(TEX + 'eyes/Low-Poly/textures/' + ('brown_eye.png' if ix not in (5,) else 'brownlight_eye.png'), 'RGBA'); zr = glob.glob(f"{TEX}clothes/{E['zapato']}/textures/*_normal.png")
    IMG = dict(cara=(piel, liso, None), manos=(piel, liso, None), cuello=(piel, liso, None), ropa=cr + (None,), zapato=(tex('clothes/' + E['zapato']), abre(zr[0]) if zr else liso, None), pelo=(pel, liso, pe[..., 3]), ceja=(np.broadcast_to(np.array(E['cabello']) * .8, ce[..., :3].shape), liso, ce[..., 3]), ojo=(oj[..., :3], liso, None), mochila=(tela_mochila(E['mochila']), np.full((256, 256, 3), [.5, .5, 1.], np.float32), None))
    CEL = dict(ropa=(0, 0, 560, 560), cara=(564, 0, 460, 460), pelo=(564, 464, 300, 300), manos=(0, 564, 300, 150), cuello=(0, 718, 300, 146), zapato=(304, 564, 256, 300), mochila=(564, 768, 256, 256), ojo=(868, 464, 128, 128), ceja=(868, 600, 128, 64))
    col = np.zeros((1024, 1024, 3), np.float32) + .3; nor = np.zeros((1024, 1024, 3), np.float32) + [.5, .5, 1.]; alf = np.ones((1024, 1024), np.float32)
    for k, (x, y, w, h) in CEL.items():
        p = PR[k]; u = p['U'] % 1.0001; a, b = u.min(0), u.max(0); d = np.maximum(b - a, 1e-3); c, n, al = IMG[k]; H_, W_ = c.shape[:2]; mg = 4
        gx = a[0] + (np.arange(w) - mg + .5) / (w - 2 * mg) * d[0]; gy = b[1] - (np.arange(h) - mg + .5) / (h - 2 * mg) * d[1]; X = np.clip(gx * W_ - .5, 0, W_ - 1.001); Y = np.clip((1 - gy) * H_ - .5, 0, H_ - 1.001); x0, y0 = X.astype(int), Y.astype(int); fx, fy = (X - x0)[None, :, None], (Y - y0)[:, None, None]
        def lee(t): t = t if t.ndim == 3 else t[..., None]; return (t[y0][:, x0] * (1 - fx) + t[y0][:, x0 + 1] * fx) * (1 - fy) + (t[y0 + 1][:, x0] * (1 - fx) + t[y0 + 1][:, x0 + 1] * fx) * fy
        col[y:y + h, x:x + w] = lee(np.ascontiguousarray(c)); nor[y:y + h, x:x + w] = lee(n); alf[y:y + h, x:x + w] = 1 if al is None else lee(al)[..., 0]
        p['U'] = np.stack([(x + mg + (u[:, 0] - a[0]) / d[0] * (w - 2 * mg)) / 1024, 1 - (y + mg + (b[1] - u[:, 1]) / d[1] * (h - 2 * mg)) / 1024], 1)
    # el cuero cabelludo toma el color del pelo donde el pelo lo tapa
    from scipy.spatial import cKDTree
    c = PR['cara']; d_, _ = cKDTree(PR['pelo']['V']).query(c['V']); hj = c['V'][:, 1] - hu['cabeza'][1]; cu = np.clip((.030 - d_) / .012, 0, 1) * np.clip((hj - .02) / .03, 0, 1); x, y, w, h = CEL['cara']; m = Image.new('L', (w, h), 0); dd = ImageDraw.Draw(m); q = np.stack([c['U'][:, 0] * 1024 - x, (1 - c['U'][:, 1]) * 1024 - y], 1)
    for t in c['I']:
        if cu[t].min() > .3: dd.polygon([tuple(q[i]) for i in t], fill=255, outline=255)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(3)))[..., None] / 255. * .9; z = col[y:y + h, x:x + w]; col[y:y + h, x:x + w] = z * (1 - m) + m * np.array(E['cabello']) * (.7 + .6 * lum(z) / lum(z).mean())
    # lo que ninguna cara usa se rellena con el color medio de su zona
    for k, (x, y, w, h) in CEL.items():
        p = PR[k]; m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m); q = np.stack([p['U'][:, 0] * 1024 - x, (1 - p['U'][:, 1]) * 1024 - y], 1)
        for t in p['I']: d.polygon([tuple(q[i]) for i in t], fill=255, outline=255)
        m = np.asarray(m.filter(ImageFilter.MaxFilter(7))) > 0; z = col[y:y + h, x:x + w]; z[~m] = z[m].mean(0); n = nor[y:y + h, x:x + w]; n[~m] = [.5, .5, 1.]
    Image.fromarray((col.clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/g{ix}.png'); Image.fromarray((nor.clip(0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{OUT}/g{ix}_n.png'); Image.fromarray((alf.clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/g{ix}_a.png')
    BR = dict(cara=.05, cuello=.04, manos=.04, ropa=0, zapato=.16, pelo=.10, ceja=0, ojo=.55, mochila=.03); par = []
    for k, p in PR.items():
        b = p['B']; o4 = np.argsort(-b, 1)[:, :4]; w4 = np.take_along_axis(b, o4, 1); w4 /= w4.sum(1, keepdims=True); par.append(dict(n=k, br=BR[k], nv=len(p['V']), nt=len(p['I']))); [np.asarray(t, d).tofile(f'{OUT}/g{ix}_{k}.{x_}') for t, d, x_ in ((p['V'], '<f4', 'v'), (p['N'], '<f4', 'n'), (p['U'], '<f4', 'u'), (o4, 'u1', 'bi'), (w4, '<f4', 'bw'), (p['I'], '<u4', 'i'))]
    todo.append(dict(partes=par, huesos=hu)); print(ix, E['ropa'], {q['n']: q['nt'] for q in par}, {k: [round(c, 3) for c in v] for k, v in hu.items() if k in ('bi', 'bic', 'mano', 'pi', 'cabeza')})
json.dump(dict(orden=BJ, gente=todo), open(OUT + '/gente.json', 'w'))
