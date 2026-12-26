#!/usr/bin/env python3
"""Convierte los .osm(.gz) de OpenStreetMap en web/mapa.json para Faro Royale.
Uso: python3 -I importar_osm.py CARPETA_OSM SALIDA.json PLANTAS.csv.gz
Datos (c) colaboradores de OpenStreetMap, licencia ODbL 1.0.
PLANTAS: recorte de Google Open Buildings v3 (CC BY 4.0 u ODbL 1.0), columnas latitud, longitud, area, confianza y poligono."""
import sys, glob, gzip, csv, json, math, random, re, os, xml.etree.ElementTree as E
from collections import defaultdict
LAT0, LON0 = -29.905667, -71.274272            # Faro Monumental
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110860
LIM = [-880, -950, 1690, 2950]                 # oeste, norte, este, sur en metros
random.seed(4)
N, W, R = {}, {}, {}
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.osm*'))):
    fh = gzip.open(f) if f.endswith('.gz') else open(f, 'rb')
    for e in E.parse(fh).getroot():
        t = {x.get('k'): x.get('v') for x in e if x.tag == 'tag'}
        if e.tag == 'node': N[e.get('id')] = ((float(e.get('lon')) - LON0) * KX, -(float(e.get('lat')) - LAT0) * KZ, t)
        elif e.tag == 'way': W[e.get('id')] = ([x.get('ref') for x in e if x.tag == 'nd'], t)
        elif e.tag == 'relation': R[e.get('id')] = ([(x.get('type'), x.get('ref'), x.get('role')) for x in e if x.tag == 'member'], t)
r1 = lambda v: round(v, 1)
def pts(refs): return [(N[n][0], N[n][1]) for n in refs if n in N]
def area(p): return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1]))/2
def cen(p): return sum(q[0] for q in p)/len(p), sum(q[1] for q in p)/len(p)
def dentro(p, x, z):
    r = False; j = len(p)-1
    for i in range(len(p)):
        a, b = p[i], p[j]
        if (a[1] > z) != (b[1] > z) and x < (b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]: r = not r
        j = i
    return r
def dseg(x, z, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]; l = dx*dx+dz*dz
    t = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/l)) if l else 0
    return math.hypot(x-a[0]-dx*t, z-a[1]-dz*t)
def simp(p, tol):                              # Douglas-Peucker
    if len(p) < 3: return p
    k, d = 0, 0
    for i in range(1, len(p)-1):
        q = dseg(p[i][0], p[i][1], p[0], p[-1])
        if q > d: k, d = i, q
    return simp(p[:k+1], tol)[:-1]+simp(p[k:], tol) if d > tol else [p[0], p[-1]]
def anillo(p, tol):
    if p and p[0] == p[-1]: p = p[:-1]
    if len(p) < 5: return p
    k = max(range(len(p)), key=lambda i: math.dist(p[0], p[i]))
    return simp(p[:k+1], tol)[:-1]+simp(p[k:]+p[:1], tol)[:-1]
M = 70
def recorta_pol(p, c=(LIM[0]-M, LIM[1]-M, LIM[2]+M, LIM[3]+M)):   # Sutherland-Hodgman
    for eje, lim, s in ((0, c[0], 1), (0, c[2], -1), (1, c[1], 1), (1, c[3], -1)):
        o = []
        for i in range(len(p)):
            a, b = p[i-1], p[i]; da, db = (a[eje]-lim)*s, (b[eje]-lim)*s
            if (da >= 0) != (db >= 0): t = da/(da-db); o.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
            if db >= 0: o.append(b)
        p = o
        if len(p) < 3: return []
    return p
def en(q, m=0): return LIM[0]-m <= q[0] <= LIM[2]+m and LIM[1]-m <= q[1] <= LIM[3]+m
def recorta_lin(p):
    out, cur = [], []
    for a, b in zip(p, p[1:]):
        if en(a, M) or en(b, M): cur = cur or [a]; cur.append(b)
        elif cur: out.append(cur); cur = []
    if cur: out.append(cur)
    return out
def anillos(mem, papel='outer'):
    segs = [W[r][0][:] for t, r, o in mem if t == 'way' and o in (papel, '' if papel == 'outer' else papel) and r in W]; out = []
    while segs:
        s = segs.pop()
        while s[0] != s[-1]:
            for i, q in enumerate(segs):
                if q[0] == s[-1]: s += q[1:]; break
                if q[-1] == s[-1]: s += q[::-1][1:]; break
            else: break
            segs.pop(i)
        if len(s) > 3: out.append(pts(s))
    return out

# --- costa ---
costa = []
for refs, t in W.values():
    if t.get('natural') == 'coastline': costa += [q for q in pts(refs) if -1250 < q[1] < 3180]
costa.sort(key=lambda q: q[1]); costa = simp(costa, 1.2)
def costaX(z):
    for a, b in zip(costa, costa[1:]):
        if z <= b[1]: return a[0]+(b[0]-a[0])*(z-a[1])/((b[1]-a[1]) or 1)
    return costa[-1][0]

# --- vias ---
vias = []
for i, (refs, t) in W.items():
    h = t.get('highway')
    if not h or h in ('proposed', 'construction') or t.get('area') == 'yes' or t.get('tunnel'): continue
    n = t.get('name', ''); lan = int(re.sub(r'\D.*', '', t.get('lanes', '')) or 0); uno = t.get('oneway') == 'yes' or t.get('junction') == 'roundabout'
    if h in ('trunk', 'trunk_link'): k, w = 'ruta', (lan or (1 if 'link' in h else 2))*3.6+1.6
    elif h in ('primary', 'secondary', 'primary_link', 'secondary_link'): k, w = 'avenida', (lan or (2 if uno else 3))*3.4+.6
    elif h in ('tertiary',) or (n.startswith('Avenida') and h in ('residential', 'unclassified')): k, w = 'avenida', (lan or 2)*3.4+.8
    elif h in ('residential', 'unclassified'): k, w = 'calle', (lan or 2)*3.2+.6 if lan != 1 else 4.6
    elif h == 'living_street': k, w = 'calle', 5.6
    elif h == 'service':
        if t.get('service') in ('parking_aisle', 'drive-through'): continue
        k, w = 'servicio', 3.6
    elif h == 'cycleway': k, w = 'ciclovia', 2.4
    elif h == 'track': k, w = 'paseo', 3
    elif h in ('footway', 'pedestrian', 'path', 'steps'):
        if t.get('footway') in ('sidewalk', 'crossing', 'traffic_island') or n.startswith('Vía de Evac'): continue
        k, w = 'paseo', 4 if n else 2
    else: continue
    for p in recorta_lin(pts(refs)):
        p = simp(p, .35)
        if len(p) > 1: vias.append(dict(n=n, k=k, w=round(w, 1), u=1 if uno else 0, p=[(r1(a), r1(b)) for a, b in p]))

# --- areas ---
MAPA_A = {('landuse', 'residential'): 'urbano', ('landuse', 'retail'): 'urbano', ('landuse', 'commercial'): 'urbano', ('landuse', 'industrial'): 'urbano', ('amenity', 'school'): 'urbano', ('amenity', 'university'): 'urbano',
  ('landuse', 'farmland'): 'cultivo', ('landuse', 'orchard'): 'cultivo', ('landuse', 'grass'): 'pasto', ('landuse', 'recreation_ground'): 'pasto', ('natural', 'grassland'): 'pasto', ('leisure', 'park'): 'parque', ('natural', 'wood'): 'parque', ('leisure', 'playground'): 'plaza',
  ('natural', 'heath'): 'tierra', ('landuse', 'construction'): 'tierra', ('natural', 'wetland'): 'humedal', ('natural', 'beach'): 'arena', ('natural', 'sand'): 'arena', ('natural', 'water'): 'agua', ('leisure', 'swimming_pool'): 'agua', ('leisure', 'pitch'): 'cancha', ('amenity', 'parking'): 'estacionamiento'}
areas = []
def pon_area(t, p):
    if t.get('parking') in ('underground', 'multi-storey', 'street_side'): return
    for (k, v), q in MAPA_A.items():
        if t.get(k) == v:
            p = recorta_pol(anillo(p, .6))
            if len(p) > 2 and abs(area(p)) > 12: areas.append(dict(t=q, p=[(r1(a), r1(b)) for a, b in p]))
            return
for refs, t in W.values():
    if len(refs) > 3 and refs[0] == refs[-1]: pon_area(t, pts(refs))
for mem, t in R.values():
    if t.get('type') == 'multipolygon' and 'building' not in t:
        for p in anillos(mem): pon_area(t, p)
areas.sort(key=lambda a: -abs(area(a['p'])))
franja = [q for q in costa if LIM[1]-M < q[1] < LIM[3]+M]
areas.insert(0, dict(t='arena', p=[(r1(a), r1(b)) for a, b in franja]+[(r1(a+58), r1(b)) for a, b in franja[::-1]]))

# --- edificios reales ---
edif, faro = [], None; est = defaultdict(int)
def pon_edif(t, p, real=1):
    global faro
    b = t.get('building')
    if b in (None, 'no'): return
    p = anillo(p, .25)
    if len(p) < 3 or abs(area(p)) < 6: return
    c, A = cen(p), abs(area(p))
    if not en(c): return
    if 'Faro Monumental' in t.get('name', ''): faro = c; return
    niv = re.match(r'\d+', t.get('building:levels', '')); n = t.get('name', ''); costero = c[0]-costaX(c[1]) < 420
    playa = c[0]-costaX(c[1]) < 66 or (t.get('amenity') in ('restaurant', 'cafe', 'pub', 'fast_food') and costero)
    if b == 'roof': k, niv0 = 'caseta', 1.6
    elif playa and b != 'apartments' and not niv and not n.startswith(('Edificio', 'Hotel')): k, niv0 = 'resto', 1.45      # locales de la costanera: bajos, nunca torres
    elif b in ('apartments',) or n.startswith(('Edificio', 'Playa ', 'Torre ', 'Condominio')): k, niv0 = 'torre', random.choice((5, 6, 7, 8)) if costero else random.choice((4, 5, 6))
    elif b in ('university', 'hospital', 'hotel'): k, niv0 = 'bloque', 4
    elif b in ('commercial', 'industrial', 'hangar', 'service') or A > 900: k, niv0 = 'comercio', 2.2
    elif A < 45: k, niv0 = 'caseta', 1
    elif A < 330: k, niv0 = 'casa', random.choice((1, 2, 2)) if A > 80 else 1
    else: k, niv0 = ('bloque', random.choice((3, 4))) if costero else ('comercio', 1.8)
    nn = float(niv.group()) if niv else niv0
    if niv and nn > 3 and k != 'comercio': k = 'torre'
    est['con_pisos' if niv else 'sin_pisos'] += 1
    m = {'Mall': 'mall', 'Casa de Gabriela': 'casona', 'Biblioteca Reg': 'biblioteca', 'Centro Cultural': 'casona', 'Hotel ': 'hotel'}
    x = next((v for q, v in m.items() if n.startswith(q)), None)
    edif.append(dict(k=k, h=r1(max(2.9, nn*2.9)), r=1, a=0 if niv else 1, **({'x': x} if x else {}), p=[(r1(a), r1(z)) for a, z in p]))
for refs, t in W.values():
    if 'building' in t and len(refs) > 3: pon_edif(t, pts(refs))
for mem, t in R.values():
    if t.get('type') == 'multipolygon' and 'building' in t:
        for p in anillos(mem): pon_edif(t, p)
# Corregidos mirando fotos libres de Wikimedia Commons: pisos y estilo (e) de los edificios que rodean al Faro y de las torres de La Marina
FOTO = [((80, 114), dict(k='torre', h=29.0, e=2)), ((155, 61), dict(k='torre', h=26.1, e=4)), ((133, -53), dict(k='bloque', h=11.6, x='hotelfaro'))]
for (x, z), o in FOTO: min(edif, key=lambda e: math.dist(cen(e['p']), (x, z))).update(o)
for e in edif:
    c = cen(e['p'])
    if e['k'] == 'torre' and c[1] > 2570 and c[0] < -440: e['e'] = 0; e['h'] = max(e['h'], 26.1)
reales = len(edif)

# --- casas de relleno: solo en suelo urbano marcado en OSM que aparece vacio ---
G = defaultdict(list)
def celdas(bb, m=0): return [(i, j) for i in range(int((bb[0]-m)//40), int((bb[2]+m)//40)+1) for j in range(int((bb[1]-m)//40), int((bb[3]+m)//40)+1)]
def bbox(p): return min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p)
for v in vias:
    for a, b in zip(v['p'], v['p'][1:]):
        for c in celdas(bbox([a, b]), 14): G[c].append((v['w']/2, a, b))
GE = defaultdict(list)
def reg(p):
    for c in celdas(bbox(p), 3): GE[c].append(p)
for e in edif: reg(e['p'])
if faro: reg([(faro[0]-45, faro[1]-45), (faro[0]+45, faro[1]-45), (faro[0]+45, faro[1]+45), (faro[0]-45, faro[1]+45)])
bbA = [(a['t'], a['p'], bbox(a['p'])) for a in areas]
def uso(x, z):
    r = None
    for t, p, b in bbA:
        if b[0] <= x <= b[2] and b[1] <= z <= b[3] and dentro(p, x, z):
            if t != 'urbano': return t
            r = t
    return r
def muestra(p, m):
    o = [cen(p)]
    for a, b in zip(p, p[1:]+p[:1]):
        k = max(1, int(math.dist(a, b)//3)); o += [(a[0]+(b[0]-a[0])*i/k, a[1]+(b[1]-a[1])*i/k) for i in range(k)]
    return o
def cabe(p):
    for x, z in muestra(p, 0):
        c = (int(x//40), int(z//40))
        if not en((x, z), -4) or uso(x, z) != 'urbano': return False
        for w, a, b in G[c]:
            if dseg(x, z, a, b) < w+2.6: return False
        for q in GE[c]:
            if dentro(q, x, z) or any(dseg(x, z, a, b) < 1.6 for a, b in zip(q, q[1:]+q[:1])): return False
    c = cen(p)
    for q in GE[(int(c[0]//40), int(c[1]//40))]:
        if any(dentro(p, *s) for s in q): return False
    return True
# Plantas detectadas desde satelite (Google Open Buildings v3, CC BY 4.0 / ODbL 1.0) donde OSM no dibuja edificio.
# La planta es real; el alto y el tipo son una estimacion por tamano, vecinos y distancia al mar.
def dentro_de(p, listas):                      # fraccion de p tapada por otros edificios
    b = bbox(p); n = k = 0
    for i in range(6):
        for j in range(6):
            x, z = b[0]+(b[2]-b[0])*(i+.5)/6, b[1]+(b[3]-b[1])*(j+.5)/6
            if not dentro(p, x, z): continue
            n += 1; k += any(dentro(q, x, z) for q in listas[(int(x//40), int(z//40))])
    return k/n if n else 1
def pisa_calle(p):
    for x, z in muestra(p, 0):
        for w, a, b in G[(int(x//40), int(z//40))]:
            if dseg(x, z, a, b) < w+.5: return True
    return False
sat = []
if len(sys.argv) > 3:
    for r in csv.reader(gzip.open(sys.argv[3], 'rt')):
        if float(r[3]) < .7 or float(r[2]) < 16: continue
        p = [((float(q.split()[0])-LON0)*KX-1.0, -(float(q.split()[1])-LAT0)*KZ-.5) for q in re.search(r'\(\((.*?)\)', r[4]).group(1).split(',')]
        sat.append((float(r[3]), p))
sat.sort(key=lambda q: -q[0]); caen = defaultdict(int); nuevos = []
for conf, p in sat:
    p = anillo(p, .45); c = cen(p)
    if len(p) < 3 or not en(c, -3): continue
    if uso(*c) in ('agua', 'arena', 'cancha', 'humedal') or c[0]-costaX(c[1]) < 45: caen['suelo'] += 1; continue
    if dentro_de(p, GE) > .12 or dentro(p, *c) and any(dentro(p, *cen(q)) for q in GE[(int(c[0]//40), int(c[1]//40))]): caen['ya_esta'] += 1; continue
    for _ in range(5):
        if not pisa_calle(p): break
        p = [(c[0]+(x-c[0])*.9, c[1]+(z-c[1])*.9) for x, z in p]
    else: caen['calle'] += 1; continue
    reg(p); nuevos.append((p, cen(p), abs(area(p))))
# bloques de departamentos: varias plantas casi iguales, juntas
grandes = [e for e in edif if e['k'] in ('torre', 'bloque', 'comercio')]
def parte_L(p):                                # planta en L: dos cuerpos con su propio tejado
    n = len(p); g = 1 if area(p) > 0 else -1
    for i in range(6):
        a, b, c = p[i-1], p[i], p[(i+1) % 6]
        if ((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))*g >= 0: continue
        v = [p[(i+j) % 6] for j in range(6)]; d = (v[0][0]-v[5][0], v[0][1]-v[5][1]); q, r = v[2], v[3]; e = (r[0]-q[0], r[1]-q[1]); den = d[0]*e[1]-d[1]*e[0]
        if abs(den) < 1e-6: return None
        t = (d[1]*(v[0][0]-q[0])-d[0]*(v[0][1]-q[1]))/-den; x = (q[0]+e[0]*t, q[1]+e[1]*t)
        if not .05 < t < .95: return None
        return [[v[0], v[1], v[2], x], [x, v[3], v[4], v[5]]]
def rect_de(p, f):                             # si casi llena su rectangulo, se usa el rectangulo
    m = None
    for a, b in zip(p, p[1:]+p[:1]):
        l = math.dist(a, b)
        if l < .5: continue
        ux, uz = (b[0]-a[0])/l, (b[1]-a[1])/l; u = [x*ux+z*uz for x, z in p]; v = [-x*uz+z*ux for x, z in p]; A = (max(u)-min(u))*(max(v)-min(v))
        if m is None or A < m[0]: m = (A, [(q*ux-w*uz, q*uz+w*ux) for q, w in ((min(u), min(v)), (max(u), min(v)), (max(u), max(v)), (min(u), max(v)))])
    return m[1] if abs(area(p)) > f*m[0] else None
def caja(p):                                   # largo y ancho del menor rectangulo que contiene la planta
    m = None
    for a, b in zip(p, p[1:]+p[:1]):
        l = math.dist(a, b)
        if l < .5: continue
        ux, uz = (b[0]-a[0])/l, (b[1]-a[1])/l; u = [x*ux+z*uz for x, z in p]; v = [-x*uz+z*ux for x, z in p]
        L, H = max(u)-min(u), max(v)-min(v)
        if m is None or L*H < m[0]*m[1]: m = (max(L, H), min(L, H))
    return m
for p, c, A in nuevos:
    L, H = caja(p); junto = any(math.dist(c, q) < 7 for e in grandes for q in muestra(e['p'], 0)[1::3]) or sum(1 for e in grandes if math.dist(c, cen(e['p'])) < 75) >= 1
    if junto and L > 13 and L > 2.1*H and H < 15.5 and A > .8*L*H:      # filas de estacionamiento techado de los condominios
        edif.append(dict(k='caseta', x='cobertizo', h=2.6, r=1, s=1, a=1, p=[(r1(x), r1(z)) for x, z in p])); continue
    d = c[0]-costaX(c[1]); gem = sum(1 for q, e, B in nuevos if q is not p and math.dist(c, e) < 75 and abs(B-A) < A*.13) if 170 < A < 900 else 0
    if A < 42: k, h = 'caseta', 2.7
    elif A > 330 and d < 300: k, h = 'bloque', random.choice((4, 5, 5))*2.9
    elif gem >= 3 and A > 190: k, h = 'bloque', 4*2.9
    elif A > 420: k, h = 'comercio', 5.8 if A < 1200 else 7
    else: k, h = 'casa', 2.95 if A < 70 else random.choice((3.1, 5.7, 5.8) if gem < 3 else (5.7, 5.8))
    ps = [p]
    if k in ('casa', 'caseta') and len(p) != 4:
        q = rect_de(p, .86); ps = [q] if q else (len(p) == 6 and parte_L(p)) or [p]
        if len(ps) == 2: ps.sort(key=lambda q: -abs(area(q)))
    for i, q in enumerate(ps):
        if abs(area(q)) < 5: continue
        o = dict(k=k, h=r1(h if not i or random.random() < .55 else 2.95), r=1, s=1, a=1, p=[(r1(x), r1(z)) for x, z in q])
        if i: o['x'] = 'ala'
        elif k == 'caseta': o['x'] = 'bodega'
        edif.append(o)
print('satelite', len(sat), 'puestos', len(nuevos), dict(caen))

# --- hitos ---
hitos = [dict(k='faro', n='Faro Monumental', x=r1(faro[0]), z=r1(faro[1]))]
for x, z, t in N.values():
    if not en((x, z)): continue
    if (t.get('tourism') == 'artwork' or t.get('historic') == 'memorial') and abs(z) < 40 and x > 600 and t.get('name'): hitos.append(dict(k='estatua', n=t['name'], x=r1(x), z=r1(z)))
    elif t.get('man_made') == 'obelisk': hitos.append(dict(k='obelisco', n=t['name'], x=r1(x), z=r1(z)))
    elif t.get('artwork_type') == 'installation' and 'La Serena' in t.get('name', ''): hitos.append(dict(k='letras', n='La Serena', x=r1(x), z=r1(z)))
    elif 'Umbra' in t.get('name', ''): hitos.append(dict(k='umbra', n=t['name'], x=r1(x), z=r1(z)))
    elif 'Domos' in t.get('name', ''): hitos.append(dict(k='domos', n='Domos', x=r1(x), z=r1(z)))
    elif t.get('leisure') == 'playground': hitos.append(dict(k='juegos', n='Juegos infantiles', x=r1(x), z=r1(z)))
    elif t.get('leisure') == 'fitness_station': hitos.append(dict(k='ejercicio', n='Máquinas de ejercicio', x=r1(x), z=r1(z)))
    elif t.get('natural') == 'beach' and t.get('name'): hitos.append(dict(k='playa', n=t['name'], x=r1(x), z=r1(z)))
arboles = [(r1(x), r1(z), 1 if 'palm' in (t.get('species', '')+t.get('genus', '')+t.get('leaf_type', '')).lower() else 0) for x, z, t in N.values() if t.get('natural') == 'tree' and en((x, z))]

# semaforos, paraderos y pasos de cebra, cada uno donde OSM lo marca
junta = lambda q, m: [a for i, a in enumerate(q) if not any(math.dist(a, b) < m for b in q[:i])]
semaforos = junta([(r1(x), r1(z)) for x, z, t in N.values() if t.get('highway') == 'traffic_signals' and en((x, z))], 9)
paraderos = [(r1(x), r1(z)) for x, z, t in N.values() if t.get('highway') == 'bus_stop' and en((x, z))]
cruces = junta([(r1(x), r1(z)) for x, z, t in N.values() if t.get('highway') == 'crossing' and t.get('crossing') != 'unmarked' and en((x, z))], 4)
muros = [dict(k=t['barrier'], p=[(r1(a), r1(b)) for a, b in simp(pts(refs), .3)]) for refs, t in W.values() if t.get('barrier') in ('wall', 'fence', 'hedge') and len(refs) > 1 and en(cen(pts(refs)))]
print('semaforos', len(semaforos), 'paraderos', len(paraderos), 'cruces', len(cruces), 'muros', len(muros))
for refs, t in W.values():
    if t.get('man_made') == 'breakwater': hitos.append(dict(k='rocas', n='Defensa costera', x=0, z=0, p=[(r1(a), r1(b)) for a, b in pts(refs)]))
    elif t.get('leisure') == 'playground' and en(cen(pts(refs))): c = cen(pts(refs)); hitos.append(dict(k='juegos', n='Juegos infantiles', x=r1(c[0]), z=r1(c[1])))

# --- sectores: agrupacion propia para el juego, con nombres reales de la zona ---
def fr(z0, z1, dx, x0=None):                   # franja costera de ancho dx
    zs = [z0+(z1-z0)*i/6 for i in range(7)]
    return [(r1(costaX(z)-6), r1(z)) for z in zs]+[(r1(costaX(z)+dx) if x0 is None else x0, r1(z)) for z in zs[::-1]]
O, No, Es, S = LIM
def rect(a, b, c, d): return [(a, b), (c, b), (c, d), (a, d)]
este = lambda z0, z1, dx: [(r1(costaX(z0)+dx), z0), (r1(costaX(z1)+dx), z1)]
def interior(z0, z1, dx, x1):
    zs = [z0+(z1-z0)*i/6 for i in range(7)]
    return [(r1(costaX(z)+dx), r1(z)) for z in zs]+[(x1, z1), (x1, z0)]
sect = [('Playa El Faro', '#ffd97a', fr(No, -330, 440, 440)), ('Puerta del Mar', '#ff9f7f', rect(440, No, Es, -140)), ('El Faro', '#ff7d6b', fr(-330, 330, 0, 440)),
  ('Avenida de Aguirre', '#8fd6a0', rect(440, -140, Es, 210)), ('Los Fuertes', '#7cc7e8', fr(330, 800, 520)), ('Los Nísperos', '#f7b267', fr(800, 1180, 520)), ('Playa Blanca', '#9be0d8', fr(1180, 1560, 520)),
  ('La Barca', '#c5a3ff', fr(1560, 2040, 620)), ('Cuatro Esquinas', '#ff8fb1', fr(2040, 2560, 900)), ('La Marina', '#7fb2ff', fr(2560, S, 1000)),
  ('Vegas Sur', '#bfe07a', [(440, 210)]+interior(330, 1560, 520, Es)[0:7]+[(Es, 1560), (Es, 210)]), ('Las Parcelas', '#d8d06b', interior(1560, 2040, 620, Es)[0:7]+interior(2040, 2560, 900, Es)[0:7]+interior(2560, S, 1000, Es)[0:7]+[(Es, S), (Es, 1560)])]
sectores = [dict(n=n, c=c, p=p) for n, c, p in sect]
centros = {'Las Parcelas': (1050, 2050), 'Vegas Sur': (900, 900), 'El Faro': (190, 60), 'Puerta del Mar': (1000, -560)}
for s in sectores: s['c0'] = centros.get(s['n']) or [r1(v) for v in cen(s['p'])]

meta = dict(fuente='© colaboradores de OpenStreetMap', fuente2='Plantas de edificios: Google Open Buildings', licencia='ODbL 1.0', origen=[LAT0, LON0], limites=LIM, edificios_reales=reales, edificios_satelite=len(edif)-reales, con_pisos_en_osm=est['con_pisos'])
lin = lambda a: '[\n'+',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in a)+'\n]'
with open(sys.argv[2], 'w') as f:
    f.write('{"meta":'+json.dumps(meta, ensure_ascii=False)+',\n"costa":'+json.dumps([(r1(a), r1(b)) for a, b in costa], separators=(',', ':'))+',\n"sectores":'+lin(sectores)+',\n"hitos":'+lin(hitos)+',\n"arboles":'+lin(arboles)+',\n"semaforos":'+json.dumps(semaforos)+',\n"paraderos":'+json.dumps(paraderos)+',\n"cruces":'+json.dumps(cruces)+',\n"muros":'+lin(muros)+',\n"areas":'+lin(areas)+',\n"vias":'+lin(vias)+',\n"edificios":'+lin(edif)+'}\n')
from collections import Counter
print(meta, 'vias', len(vias), Counter(v['k'] for v in vias), 'areas', Counter(a['t'] for a in areas), Counter(e['k'] for e in edif), 'faro', faro, 'arboles', len(arboles), 'hitos', len(hitos))
