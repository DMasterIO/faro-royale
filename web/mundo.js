/* Faro Royale: construye la ciudad 3D a partir de mapa.json.
   x = metros al este del Faro, z = metros al sur del Faro, y = altura. */
var Mundo = (function () {
  "use strict";
  const T = THREE;
  const SOL = new T.Vector3(-0.52, 0.72, -0.46).normalize();

  // ---------- utilidades ----------
  function azar(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const cache = {};
  const vidrios = { "#2f4a78": 1, "#46608c": 1, "#3f8fae": 1, "#3d5f86": 1, "#2f5f92": 1, "#a9f0f2": 1, "#3b2438": 1 }, VI = [.07, .085, .10, .85];
  function rgb(h) { if (Real.G.on && vidrios[h]) return VI; if (cache[h]) return cache[h]; const n = parseInt(h.slice(1), 16); const c = cache[h] = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; if (!Real.G.on && Graf.MARCA[h]) c.push(Graf.MARCA[h]); return c; } // el cuarto numero dice si es pulido o si emite luz
  function luz(c, nx, ny, nz) {            // sombreado pintado: sol calido y sombras violetas, con cambio marcado
    if (Real.G.on || Graf.S.plana) return c; // en modo realista, y en personas y objetos, la luz la calcula el material
    let d = Math.max(0, nx * SOL.x + ny * SOL.y + nz * SOL.z); d = Math.min(1, d * 1.18); d = d * d * (3 - 2 * d) * .55 + d * .45; const u = .5 + .5 * ny;
    return [Math.min(1, c[0] * (.76 + .31 * d + .04 * u)), Math.min(1, c[1] * (.71 + .32 * d + .05 * u)), Math.min(1, c[2] * (.80 + .17 * d + .05 * u)), c[3] || 0];
  }
  function dentro(p, x, z) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; }
  function area(p) { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; }
  function centro(p) { let x = 0, z = 0; p.forEach(q => { x += q[0]; z += q[1]; }); return [x / p.length, z / p.length]; }
  function distSeg(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((x - a[0]) * dx + (z - a[1]) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = a[0] + dx * t, pz = a[1] + dz * t; return [Math.hypot(x - px, z - pz), px, pz]; }

  // ---------- acumulador de triangulos ----------
  class Malla { // arreglos con tipo que crecen de a poco: gastan mucha menos memoria que los comunes
    constructor(uv) { this.v = 0; this.c = Real.G.on ? 3 : 4; this.P = new Float32Array(900); this.K = new Uint8Array(300 * this.c); this.U = uv ? new Float32Array(600) : null; this.N = Real.G.on ? new Int8Array(1200) : null; this.br = 0; }
    mete(a, b, c, ka, kb, kc, ua, ub, uc, na, nb, nc) {
      const i = this.v * 3; if (i + 9 > this.P.length) { const g = (A, T2) => { const n = new T2(Math.ceil(A.length * 1.6 / 18) * 18); n.set(A); return n; }; this.P = g(this.P, Float32Array); this.K = g(this.K, Uint8Array); if (this.U) { const n = new Float32Array(this.P.length / 3 * 2); n.set(this.U); this.U = n; } if (this.K.length < this.P.length / 3 * this.c) { const n = new Uint8Array(this.P.length / 3 * this.c); n.set(this.K); this.K = n; } }
      const p = this.P, k = this.K; p[i] = a[0]; p[i + 1] = a[1]; p[i + 2] = a[2]; p[i + 3] = b[0]; p[i + 4] = b[1]; p[i + 5] = b[2]; p[i + 6] = c[0]; p[i + 7] = c[1]; p[i + 8] = c[2];
      const w = this.c, h = this.v * w; for (let j = 0; j < 3; j++) { k[h + j] = Math.max(0, Math.min(255, ka[j] * 255)); k[h + w + j] = Math.max(0, Math.min(255, kb[j] * 255)); k[h + w * 2 + j] = Math.max(0, Math.min(255, kc[j] * 255)); } if (w > 3) k[h + 3] = k[h + 7] = k[h + 11] = Math.max(0, Math.min(1, ka[3] || this.br)) * 255;
      if (this.U) { const u = this.U, q = this.v * 2; const ce = this.follaje ? LISA : CERO; ua = ua || ce; ub = ub || ce; uc = uc || ce; u[q] = ua[0]; u[q + 1] = ua[1]; u[q + 2] = ub[0]; u[q + 3] = ub[1]; u[q + 4] = uc[0]; u[q + 5] = uc[1]; }
      if (this.N) { const i4 = this.v * 4; if (i4 + 12 > this.N.length) { const n = new Int8Array(this.P.length / 3 * 4 + 12); n.set(this.N); this.N = n; } if (!na) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; na = nb = nc = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; } let j = i4; for (const n of [na, nb, nc]) { const l = 127 / (Math.hypot(n[0], n[1], n[2]) || 1); this.N[j++] = n[0] * l; this.N[j++] = n[1] * l; this.N[j++] = n[2] * l; this.N[j++] = (ka[3] || this.br) * 127; } }
      this.v += 3;
    }
    cara(a, b, c, k, na, nb, nc) { this.mete(a, b, c, k, k, k, null, null, null, na, nb, nc); }
    tri3(a, b, c, ka, kb, kc) { this.mete(a, b, c, ka, kb, kc); }
    tri(a, b, c, k, n, ua, ub, uc) {
      let nx, ny, nz; const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
      if (n) { nx = n[0]; ny = n[1]; nz = n[2]; if (gx * nx + gy * ny + gz * nz < 0) { const t = b; b = c; c = t; const w = ub; ub = uc; uc = w; } } // la cara visible mira hacia su normal
      else { const l = Math.hypot(gx, gy, gz) || 1; nx = gx / l; ny = gy / l; nz = gz / l; }
      const s = n === 0 ? k : luz(k, nx, ny, nz); const m = this.N && n !== 0 ? [nx, ny, nz] : n === 0 && this.N ? ARR : undefined; this.mete(a, b, c, s, s, s, ua, ub, uc, m, m, m);
    }
    quad(a, b, c, d, k, n, u) { this.tri(a, b, c, k, n, u && u[0], u && u[1], u && u[2]); this.tri(a, c, d, k, n, u && u[0], u && u[2], u && u[3]); }
    // caja con cantos biselados: lo que hace ver "blandas" las cosas
    rbox(x, y, z, sx, sy, sz, g, k, b, tapa) {
      const c = Math.cos(g || 0), s = Math.sin(g || 0), hx = sx / 2, hz = sz / 2; b = Math.min(b, hx * .6, hz * .6, sy * .6); const e = [[-hx + b, -hz], [hx - b, -hz], [hx, -hz + b], [hx, hz - b], [hx - b, hz], [-hx + b, hz], [-hx, hz - b], [-hx, -hz + b]], fx = (hx - b) / hx, fz = (hz - b) / hz, w = (q, h, f) => { const i = q[0] * (f ? fx : 1), j = q[1] * (f ? fz : 1); return [x + i * c - j * s, y + h, z + i * s + j * c]; }, t = tapa || k;
      for (let i = 0; i < 8; i++) { const p = e[i], q = e[(i + 1) % 8], mx = (p[0] + q[0]) / 2 / hx, mz = (p[1] + q[1]) / 2 / hz, l = Math.hypot(mx, mz) || 1, N = [(mx * c - mz * s) / l, 0, (mx * s + mz * c) / l]; this.quad(w(p, 0), w(q, 0), w(q, sy - b), w(p, sy - b), k, N); this.quad(w(p, sy - b), w(q, sy - b), w(q, sy, 1), w(p, sy, 1), t, [N[0] * .7, .71, N[2] * .7]); if (i > 0 && i < 7) this.tri(w(e[0], sy, 1), w(p, sy, 1), w(q, sy, 1), t, [0, 1, 0]); if (y > .5 && i > 0 && i < 7) this.tri(w(e[0], 0), w(p, 0), w(q, 0), k, [0, -1, 0]); }
    }
    // bola de sombreado continuo entre dos colores, con bultos opcionales
    suave(x, y, z, rx, ry, rz, ar, ab, det, sem, bu) {
      if (this.follaje) { Real.ramas(this, x, y, z, rx, ry, rz, ar, ab, sem || 0, rx < .3 ? 4 : this.ralo ? 12 : 0); return; } if (this.N) { ar = ab = [0, 1, 2].map(i => ar[i] * .7 + ab[i] * .3); det = Math.max(1, det === undefined ? 1 : det); }
      const g = esfera(det === undefined ? 1 : det); sem = sem || 0; bu = bu === undefined ? .1 : bu;
      const f = v => { const r = 1 + bu * Math.sin(v[0] * 4.1 + sem * 1.7) * Math.cos(v[2] * 3.7 + sem) + bu * .6 * Math.sin(v[1] * 5 + sem); return [x + v[0] * rx * r, y + v[1] * ry * r, z + v[2] * rz * r]; }, q = v => { let t = .42 + .42 * v[1] + .34 * (v[0] * SOL.x + v[2] * SOL.z); t = t < 0 ? 0 : t > 1 ? 1 : t; return [ab[0] + (ar[0] - ab[0]) * t, ab[1] + (ar[1] - ab[1]) * t, ab[2] + (ar[2] - ab[2]) * t]; };
      for (let i = 0; i < g.length; i += 3) this.mete(f(g[i]), f(g[i + 1]), f(g[i + 2]), q(g[i]), q(g[i + 1]), q(g[i + 2]), null, null, null, this.N && bu < .2 ? g[i] : null, g[i + 1], g[i + 2]);
    }
    // disco vertical (ventana redonda)
    cono2(x, y, z, r, o, g, km, kv) { const c = Math.cos(g), s = Math.sin(g), P = (a, q, d) => [x + c * d - s * Math.cos(a) * q, y + Math.sin(a) * q, z + s * d + c * Math.cos(a) * q], N = [c, 0, s]; for (let i = 0; i < 8; i++) { const a = i * .7854, b = a + .7854; this.quad(P(a, r, o), P(b, r, o), P(b, r * .68, o), P(a, r * .68, o), km, N); this.tri(P(0, 0, o * .6), P(a, r * .72, o * .6), P(b, r * .72, o * .6), kv, N); this.quad(P(a, r, 0), P(b, r, 0), P(b, r, o), P(a, r, o), km, [0, 1, 0]); } }
    // caja orientada: centro en planta, base y, medidas, giro
    caja(x, y, z, sx, sy, sz, g, k, tapa) {
      const c = Math.cos(g || 0), s = Math.sin(g || 0), hx = sx / 2, hz = sz / 2;
      const q = (i, j, h) => [x + i * hx * c - j * hz * s, y + h * sy, z + i * hx * s + j * hz * c];
      const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) {
        const a = e[i], b = e[(i + 1) % 4], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        this.quad(q(a[0], a[1], 0), q(b[0], b[1], 0), q(b[0], b[1], 1), q(a[0], a[1], 1), k, [mx * c - mz * s, 0, mx * s + mz * c]);
      }
      this.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1), tapa || k, [0, 1, 0]);
      if (y > 0.6) this.quad(q(-1, -1, 0), q(1, -1, 0), q(1, 1, 0), q(-1, 1, 0), k, [0, -1, 0]);
    }
    // tronco de cono vertical
    cono(x, y, z, r0, r1, h, n, k, tapa, giro) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832 + (giro || 0), b = ((i + 1) / n) * 6.2832 + (giro || 0), m = (a + b) / 2, ny = (r0 - r1) / (h || 1), l = Math.hypot(1, ny);
        const A = [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], B = [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0], C = [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1], D = [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1];
        const nn = [Math.cos(m) / l, ny / l, Math.sin(m) / l];
        if (this.N) { const p = [Math.cos(a), ny, Math.sin(a)], q = [Math.cos(b), ny, Math.sin(b)]; this.cara(A, C, B, k, p, q, q); if (r1 > .001) this.cara(A, D, C, k, p, p, q); }
        else if (r1 > 0.001) this.quad(A, B, C, D, k, nn); else this.tri(A, B, [x, y + h, z], k, nn);
        if (tapa && r1 > 0.001) this.tri([x, y + h, z], D, C, k, [0, 1, 0]);
      }
    }
    bola(x, y, z, rx, ry, rz, k, det) {
      const g = esfera(det === undefined ? 1 : det);
      for (let i = 0; i < g.length; i += 3) {
        const a = g[i], b = g[i + 1], c = g[i + 2], f = v => [x + v[0] * rx, y + v[1] * ry, z + v[2] * rz];
        const n = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], l = Math.hypot(...n);
        if (this.N && k) this.cara(f(a), f(b), f(c), k, a, b, c); else if (k) this.tri(f(a), f(b), f(c), k, [n[0] / l, n[1] / l, n[2] / l]); else { const q = .5 + .5 * n[1] / l; this.tri(f(a), f(b), f(c), [.84 + .16 * q, .91 + .09 * q, .97 + .03 * q], 0); }
      }
    }
    geo(soltar) {
      const g = new T.BufferGeometry(), f = (A, n, q) => { const a = new T.BufferAttribute(A, n, q); if (soltar) a.onUpload(function () { this.array = null; }); return a; };
      g.setAttribute("position", f(this.P.slice(0, this.v * 3), 3)); g.setAttribute("color", f(this.K.slice(0, this.v * this.c), this.c, true)); if (this.U) g.setAttribute("uv", f(this.U.slice(0, this.v * 2), 2));
      if (this.N) g.setAttribute("nb", f(this.N.slice(0, this.v * 4), 4, true)); g.computeBoundingSphere(); this.P = this.K = this.U = this.N = null; return g;
    }
    get n() { return this.v / 3; }
  }
  const CERO = [0, 0], LISA = [.2, .2], ARR = [0, 1, 0];
  const esf = {};
  function esfera(d) { d = d < 0 ? 0 : d;
    if (esf[d]) return esf[d];
    const g = new T.IcosahedronGeometry(1, d), a = g.attributes.position, r = [];
    for (let i = 0; i < a.count; i++) r.push([a.getX(i), a.getY(i), a.getZ(i)]);
    return esf[d] = r;
  }

  // ---------- indice espacial ----------
  class Rejilla {
    constructor(t) { this.t = t; this.m = new Map(); }
    pon(o, x0, z0, x1, z1) { const t = this.t; for (let i = Math.floor(x0 / t); i <= Math.floor(x1 / t); i++) for (let j = Math.floor(z0 / t); j <= Math.floor(z1 / t); j++) { const k = i * 100003 + j; let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(o); } }
    en(x, z) { return this.m.get(Math.floor(x / this.t) * 100003 + Math.floor(z / this.t)) || []; }
    cerca(x, z, r) { const s = new Set(), t = this.t; for (let i = Math.floor((x - r) / t); i <= Math.floor((x + r) / t); i++) for (let j = Math.floor((z - r) / t); j <= Math.floor((z + r) / t); j++) (this.m.get(i * 100003 + j) || []).forEach(o => s.add(o)); return s; }
  }
  function caja2(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); }); return [a, b, c, d]; }

  const COLC = {
    // tonos vivos pero sacados de los reales: arena beige, asfalto gris y pastos secos
    base: "#b6b27a", urbano: "#dccaa8", arena: "#e9dab8", mojada: "#b39c7e", pasto: "#98b65e", parque: "#83aa53", humedal: "#86a263", agua: "#3f9dac", estacionamiento: "#8f9098", cultivo: "#f4f0e4", tierra: "#cbae82", cancha: "#6bb05b", plaza: "#dfcfb4",
    vereda: "#dfd5c2", calle: "#777a84", ruta: "#666973", paseo: "#dfcaa6", ciclovia: "#a3a2a3", linea: "#fbf6e6", amarilla: "#f2c94a"
  };

  function crear(mapa, op) {
    const real = Real.G.on, COL = real ? Real.COL : COLC, R = azar(20261225), txC = Serena.texturas(op.canvas, op.textura, azar, T), RT = real ? Real.texturas(op.canvas, txC) : null, tx = real ? Object.fromEntries(Object.entries(RT).map(([k, v]) => [k, v.map || v])) : txC, grupo = new T.Group(), LIM = mapa.meta.limites;
    const bas = (o) => new T.MeshBasicMaterial(Object.assign({ vertexColors: true }, o));
    const vias = mapa.vias, W = v => v.w / 2;

    // --- indices ---
    const gVias = new Rejilla(40), gCol = new Rejilla(24), gArb = new Rejilla(24);
    vias.forEach((v, vi) => { for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i], m = W(v) + 6; gVias.pon({ v, vi, a, b }, Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m); } });
    const viaCerca = (x, z, menos) => { let d = 1e9, r = null; for (const s of gVias.en(x, z)) { if (s.vi === menos) continue; const q = distSeg(x, z, s.a, s.b), e = q[0] - W(s.v); if (e < d) { d = e; r = s; } } return [d, r]; };
    const edif = mapa.edificios.map((e, i) => { const p = area(e.p) < 0 ? e.p.slice().reverse() : e.p; return { p, h: e.h, k: e.k || "casa", n: e.n, x: e.x, e: e.e, i, tope: e.h, bb: caja2(p) }; });
    edif.forEach(e => e.x === "cobertizo" || gCol.pon(e, e.bb[0] - 1, e.bb[1] - 1, e.bb[2] + 1, e.bb[3] + 1));
    const enEdificio = (x, z, m) => { for (const e of gCol.cerca(x, z, m || 0.1)) { if (dentro(e.p, x, z)) return e; if (m) for (let i = 0; i < e.p.length; i++) if (distSeg(x, z, e.p[i], e.p[(i + 1) % e.p.length])[0] < m) return e; } return null; };
    const areas = mapa.areas.map(a => ({ t: a.t, p: a.p, bb: caja2(a.p) }));
    const areaEn = (x, z) => { let r = null; for (const a of areas) if (x > a.bb[0] && x < a.bb[2] && z > a.bb[1] && z < a.bb[3] && dentro(a.p, x, z)) r = a.t; return r; };
    const costa = mapa.costa;
    const costaX = z => { if (z <= costa[0][1]) return costa[0][0]; for (let i = 1; i < costa.length; i++) if (z <= costa[i][1]) { const a = costa[i - 1], b = costa[i]; return a[0] + (b[0] - a[0]) * (z - a[1]) / ((b[1] - a[1]) || 1); } return costa[costa.length - 1][0]; };

    // --- cielo, cerros, nubes ---
    if (real) Real.uni.uRuido.value = RT.ruido;
    const cielo = real ? Real.cielo() : new T.Mesh(new T.SphereGeometry(4600, 24, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: Object.assign({ niebla: { value: 0 }, cn: { value: new T.Color(0.80, 0.83, 0.88) } }, Graf.U),
      vertexShader: "varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: Graf.GL.COM + "varying vec3 v; uniform float niebla; uniform vec3 cn; void main(){ float h=max(v.y,0.0); vec3 a=vec3(0.90,0.945,0.955), b=vec3(0.52,0.79,0.96), c=vec3(0.15,0.45,0.86); vec3 k=mix(a,b,smoothstep(0.0,0.20,h)); k=mix(k,c,smoothstep(0.2,0.9,h)); float s=dot(normalize(v),normalize(vec3(-0.52,0.52,-0.46))); k=mix(k,vec3(3.6,3.1,2.1),smoothstep(0.9945,0.9955,s)); k+=vec3(0.24,0.19,0.09)*smoothstep(0.80,1.0,s)+vec3(0.5,0.36,0.15)*smoothstep(0.972,0.997,s); if(uBr>0.0) k=mix(k,vec3(1.0,0.90,0.74),pow(max(s,0.0),6.0)*0.42*smoothstep(0.34,0.0,h)); gl_FragColor=vec4(salidaG(mix(k,cn,niebla)),1.0); }" }));
    cielo.renderOrder = -100; cielo.frustumCulled = false; grupo.add(cielo);
    const lejos = new T.Group(); grupo.add(lejos);
    if (!real) { const m = new Malla(), r = azar(5), BR = [0.90, 0.945, 0.955];
      const cerro = (ang, an, alt, d, k0, k1) => { const c = rgb(k0), c2 = rgb(k1), N = 44, f0 = r() * 6, f1 = r() * 6, f2 = r() * 6; let ant = null; for (let i = 0; i <= N; i++) { const t = i / N, a = ang + (t - .5) * an, h = alt * Math.pow(Math.sin(t * Math.PI), .7) * (.80 + .15 * Math.sin(t * 9 + f0) + .07 * Math.sin(t * 21 + f1) + .025 * Math.sin(t * 47 + f2)), q = [Math.sin(a) * d, h, -Math.cos(a) * d]; if (ant) { const b0 = [ant[0], 0, ant[2]], b1 = [q[0], 0, q[2]]; m.tri3([ant[0], -900, ant[2]], [q[0], -900, q[2]], b1, BR, BR, BR); m.tri3([ant[0], -900, ant[2]], b1, b0, BR, BR, BR); const m0 = [ant[0], ant[1] * .5, ant[2]], m1 = [q[0], q[1] * .5, q[2]], cm = Serena.lerp(BR, c2, .72); m.tri3(b0, b1, m1, BR, BR, cm); m.tri3(b0, m1, m0, BR, cm, cm); m.tri3(m0, m1, q, cm, cm, c); m.tri3(m0, q, ant, cm, c, c); } ant = q; } };
      // angulos: 0 norte, pi/2 este, pi sur. Cerros secos y pardos, como los que rodean la bahia
      for (let i = 0; i < 9; i++) cerro(.35 + i * .3, .75, 330 + r() * 190, 4300, "#b3b4c4", "#a9adc0");
      for (let i = 0; i < 8; i++) cerro(.6 + i * .27, .55, 170 + r() * 110, 4100, "#b9a48c", "#ae9a88");
      cerro(3.92, .74, 175, 4200, "#a8988c", "#9f9490");   // peninsula de Coquimbo al otro lado de la bahia
      { const e2 = [[1, .97, .9], [1, .86, .7], [.98, .75, .62], [.8, .9, .95]]; for (let i = 0; i < 170; i++) { const a = 3.92 + (r() - .5) * .5, y = 12 + r() * 120 * Math.cos((a - 3.92) * 5), d = 4170, x = Math.sin(a) * d, z = -Math.cos(a) * d, w = 9 + r() * 10, h = 8 + r() * 9, px = Math.cos(a) * w, pz = Math.sin(a) * w, k = e2[i % 4]; m.tri3([x, y, z], [x + px, y, z + pz], [x + px, y + h, z + pz], k, k, k); m.tri3([x, y, z], [x + px, y + h, z + pz], [x, y + h, z], k, k, k); } } // casas en el cerro
      const a = 3.95, d = 4160, cx = Math.sin(a) * d, cz = -Math.cos(a) * d; // cruz en el cerro
      const e = rgb("#f6f3ee"), px = Math.cos(a), pz = Math.sin(a), Q = (u, y) => [cx + px * u, y, cz + pz * u];
      m.quad(Q(-10, 170), Q(10, 170), Q(10, 340), Q(-10, 340), e, 0); m.quad(Q(-50, 268), Q(50, 268), Q(50, 290), Q(-50, 290), e, 0);
      const me = new T.Mesh(m.geo(), bas({ fog: false, side: T.DoubleSide, depthTest: false, depthWrite: false })); me.renderOrder = -90; me.frustumCulled = false; lejos.add(me);
      const n = new Malla(), b1 = rgb("#ffffff"), b2 = rgb("#d3e2f2"); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + r() * .8, d = 2700 + r() * 900, y = 330 + r() * 260, s = 90 + r() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, M = 7; for (let j = 0; j < M; j++) { const o = (j - 3) * s * .62, q = 1 - Math.abs(j - 3) * .2 + (r() - .5) * .16; n.suave(x - Math.sin(a) * o, y + q * s * .34, z + Math.cos(a) * o, s * q * .95, s * q * .36, s * q * .5, b1, b2, 2, i + j, .04); } }
      const nu = new T.Mesh(n.geo(), bas({ fog: false })); nu.renderOrder = -80; nu.frustumCulled = false; lejos.add(nu); }

    // --- mar ---
    const mar = (() => {
      const off = [-3, 0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 38, 42, 47, 53, 60, 70, 90, 140, 420, 4500], filas = []; for (let z = costa[0][1]; z < costa[costa.length - 1][1]; z += 8) filas.push([costaX(z), z]); filas.push(costa[costa.length - 1]); const pts = [[costa[0][0], costa[0][1] - 4500], ...filas, [costa[costa.length - 1][0] - 400, costa[costa.length - 1][1] + 4500]], p = [], d = [], ix = [];
      pts.forEach((c, i) => off.forEach((o, j) => { p.push(c[0] - o, 0, c[1]); d.push(o); if (i && j) { const n = off.length, a = (i - 1) * n + j - 1; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }));
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("d", new T.Float32BufferAttribute(d, 1)); g.setIndex(ix);
      const m = new T.Mesh(g, real ? Real.matMar() : new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: Object.assign({ t: { value: 0 }, fc: { value: new T.Color() }, fn: { value: 300 }, ff: { value: 1200 }, ondas: Agua.ondas }, Graf.U),
        vertexShader: Agua.vertMar(false),
        fragmentShader: Graf.GL.defs() + Graf.GL.COM + Graf.GL.SOM + Agua.GL.ondas + Agua.GL.ola + Agua.REF + `varying float vd; varying vec3 w; varying float z; uniform float t,fn,ff; uniform vec3 fc; float h(vec2 p){ return sin(p.x*0.11+sin(p.y*0.07)*2.0)*0.5+sin(p.y*0.045+p.x*0.02)*0.5; }
        void main(){ float d=max(vd,0.0), ce=smoothstep(130.0,12.0,z), le=smoothstep(1400.0,120.0,z); vec3 V=normalize(cameraPosition-w); vec2 g=golpes(w.xz,t);
        vec2 ru=(texture2D(uRu,w.xz*0.021+vec2(t*0.010,t*0.004)).gb-0.5)*0.55*le+(texture2D(uRu,w.zx*0.115-vec2(t*0.021,t*0.013)).gb-0.5)*0.45*ce+g*0.45; vec3 N=normalize(vec3(-ru.x*0.6,1.0,-ru.y*0.6)); float sh=somG(w);
        vec3 a=vec3(0.58,0.84,0.78), b=vec3(0.16,0.58,0.68), c=vec3(0.06,0.33,0.60); vec3 k=mix(a,b,smoothstep(0.0,40.0,d)); k=mix(k,c,smoothstep(40.0,420.0,d));
        vec2 fo=w.xz-V.xz/max(V.y,0.25)*min(d*0.11,1.8)+ru*1.2; k+=vec3(0.42,0.44,0.30)*smoothstep(0.10,0.75,cauG(fo*0.8))*smoothstep(34.0,3.0,d)*ce*sh; // causticas en lo bajo
        float n=h(w.xz)*2.4, o=0.0, fa=d+serp(w.xz)+t*2.6, p=mod(fa,24.0), hy=hay(w.xz,floor(fa/24.0)), es=texture2D(uRu,w.xz*0.09+vec2(t*0.02,0.0)).a; o=smoothstep(2.6,0.6,abs(p-11.4)+(es-0.5)*2.2)*smoothstep(80.0,40.0,d)*hy; k+=0.12*hy*smoothstep(9.0,1.0,abs(p-14.0))*smoothstep(80.0,34.0,d);
        float F=0.02+0.98*pow(1.0-max(dot(N,V),0.0),5.0); k=mix(k,espejoG(w,N,V),clamp(F*0.62+0.05,0.0,0.62)); k+=brilloG(N,V)*mix(0.6,1.0,ce); k*=mix(vec3(0.70,0.74,0.88),vec3(1.0),sh);
        o=max(o,smoothstep(0.20,0.45,length(g))*0.7); float borde=2.2+sin(t*0.7+w.z*0.05)*1.6+n*0.5+(es-0.5)*1.6; o=max(o,smoothstep(borde+0.7,borde,vd)); o=max(o,smoothstep(0.62,0.80,es)*smoothstep(borde+9.0,borde,vd)*0.55);
        k=mix(k,vec3(1.0),o*0.92); k=mix(k,fc,smoothstep(fn,ff,z)); gl_FragColor=vec4(salidaG(k),smoothstep(-3.0,-2.4,vd)*0.95); }` }));
      m.renderOrder = -5.5; m.frustumCulled = false; grupo.add(m); return m; })();

    // --- piscinas y lagunas: superficie propia, y uno se hunde al entrar ---
    const charcos = areas.filter(a => a.t === "agua"), pozas = Agua.superficie(charcos, real); grupo.add(pozas);
    const hondo = (x, z) => { const d = costaX(z) - x; if (d > 0) return -Math.min(1.05, d * .11); for (const a of charcos) if (x > a.bb[0] && x < a.bb[2] && z > a.bb[1] && z < a.bb[3] && dentro(a.p, x, z)) return viaCerca(x, z)[0] < .3 ? 0 : -Math.min(.95, Agua.distBorde(a.p, x, z) * .8); return 0; };

    // --- suelo: una sola malla pintada en orden, sin profundidad ---
    const verdes = []; let su = null, esc = 14, trisSuelo = 0; const capas = [], UV = q => [q[0] / esc, q[2] / esc];
    const capa = (tx2, e) => { esc = !real ? e : tx2 === tx.pasto ? 2.6 : tx2 === tx.suelo ? 7 : tx2 === tx.arena ? 9 : tx2 === tx.asfalto ? 5 : tx2 === tx.baldosa ? 2.6 : e; su = new Malla(true); capas.push({ m: su, t: tx2 }); };
    capa(tx.pasto, 8);
    const st = (a, b, c, k) => su.tri(a, b, c, k, 0, UV(a), UV(b), UV(c));
    const poli = (p, k) => { const v = p.map(q => new T.Vector2(q[0], q[1])); if (T.ShapeUtils.isClockWise(v)) v.reverse(); T.ShapeUtils.triangulateShape(v, []).forEach(f => st([v[f[0]].x, 0, v[f[0]].y], [v[f[1]].x, 0, v[f[1]].y], [v[f[2]].x, 0, v[f[2]].y], k)); };
    const disco = (x, z, r, k, n) => { n = n || 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; st([x, 0, z], [x + Math.cos(a) * r, 0, z + Math.sin(a) * r], [x + Math.cos(b) * r, 0, z + Math.sin(b) * r], k); } };
    const tira = (p, w, k, punta) => { for (let i = 0; i < p.length; i++) { if (i) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; const A = [a[0] + nx, 0, a[1] + nz], B = [b[0] + nx, 0, b[1] + nz], C = [b[0] - nx, 0, b[1] - nz], D = [a[0] - nx, 0, a[1] - nz]; st(A, B, C, k); st(A, C, D, k); } if ((i > 0 && i < p.length - 1) || punta) disco(p[i][0], p[i][1], w / 2, k, w > 8 ? 12 : 7); } };
    { const k = rgb(COL.base), E = 5200, pts = [[costa[0][0], costa[0][1] - E], ...costa, [costa[costa.length - 1][0] - 400, costa[costa.length - 1][1] + E]];
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; st([a[0], 0, a[1]], [E, 0, a[1]], [E, 0, b[1]], k); st([a[0], 0, a[1]], [E, 0, b[1]], [b[0], 0, b[1]], k); }
      const arena = rgb(COL.arena); [0, 1].forEach(e => { const c = e ? pts[pts.length - 2] : pts[1], f = e ? pts[pts.length - 1] : pts[0]; st([c[0], 0, c[1]], [c[0] + 90, 0, c[1]], [f[0] + 90, 0, f[1]], arena); st([c[0], 0, c[1]], [f[0] + 90, 0, f[1]], [f[0], 0, f[1]], arena); }); }
    const orden = ["urbano", "tierra", "arena", "cultivo", "pasto", "humedal", "parque", "agua", "estacionamiento", "plaza", "cancha"];
    orden.forEach(t => { const T2 = t === "arena" ? tx.arena : t === "cultivo" ? tx.surcos : /pasto|humedal|parque|cancha/.test(t) ? tx.pasto : t === "plaza" ? tx.baldosa : t === "estacionamiento" ? tx.asfalto : tx.suelo; if (capas[capas.length - 1].t !== T2) capa(T2, T2 === tx.pasto ? 6 : T2 === tx.arena ? 9 : T2 === tx.baldosa ? 2.6 : T2 === tx.surcos ? 8 : 14); if (t === "arena") jardines(); areas.forEach(a => { if (a.t !== t) return; if (t === "agua" || t === "cancha") tira(a.p.concat([a.p[0]]), t === "agua" ? 3 : 2, rgb(t === "agua" ? "#e8d9a6" : "#d8eac0")); poli(a.p, rgb(COL[t])); }); });
    function costera() { // la arena llega hasta la costanera, sin pastos entremedio; explanada de baldosas frente al Faro
      const ar = rgb(COL.arena); vias.forEach(v => { if (!/^Avenida del Mar$/.test(v.n)) return; for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i], A = [costaX(a[1]), 0, a[1]], B = [costaX(b[1]), 0, b[1]]; st(A, [a[0], 0, a[1]], [b[0], 0, b[1]], ar); st(A, [b[0], 0, b[1]], B, ar); } });
      poli([[-46, -48], [60, -48], [44, 3], [-52, 3]], ar); }
    function jardines() { capa(tx.pasto, 6); // cada casa con su pedazo de patio, en vez de un peladero parejo
      const K = real ? ["#76874a", "#6d7d45", "#878a55", "#9a9160"] : ["#97b75e", "#89ad57", "#a9b767", "#c2b577"]; edif.forEach(e => { if (e.k !== "casa" && e.k !== "caseta" && e.k !== "torre" && e.k !== "bloque") return; const r = azar(e.i * 31 + 7), q = r(); if (q > .8) return; const p = Serena.desfasar(e.p, e.k === "casa" ? 3.1 : 4.5); if (p.length <= 8) { poli(p, rgb(q > .68 ? "#d6b48c" : K[Math.floor(r() * 4)])); if (q <= .68) verdes.push({ t: "jardin", p, bb: caja2(p) }); } }); capa(tx.arena, 9); costera(); }
    capa(tx.arena, 9); { const k = rgb(COL.mojada).concat(real ? [] : [.38]); for (let i = 1; i < costa.length; i++) { const a = costa[i - 1], b = costa[i]; st([a[0] - 3, 0, a[1]], [a[0] + 9, 0, a[1]], [b[0] + 9, 0, b[1]], k); st([a[0] - 3, 0, a[1]], [b[0] + 9, 0, b[1]], [b[0] - 3, 0, b[1]], k); } }
    capa(tx.baldosa, 2.6);
    const rod = v => v.k === "ruta" || v.k === "avenida" || v.k === "calle";
    vias.forEach(v => { if (v.k === "avenida" || v.k === "calle") tira(v.p, v.w + 5.4, rgb("#c9b48c"), true); });
    vias.forEach(v => { if (v.k === "avenida" || v.k === "calle") tira(v.p, v.w + 5, rgb(COL.vereda), true); });
    poli([[13.8, -40], [42, -40], [40.5, 14], [13.8, 14]], rgb(real ? "#b8b0a2" : "#e0d3bd"));
    const alMar = /^Avenida del Mar$/, corre = (p, d) => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (nx > 0) { nx = -nx; nz = -nz; } return [q[0] + nx * d, q[1] + nz * d]; });
    vias.forEach(v => { if (alMar.test(v.n)) tira(corre(v.p, W(v) + 7), 12.5, rgb(real ? "#b9b4a9" : "#d9d5cb"), true); }); // paseo de la costanera, con damero de baldosas
    // paseo de adoquin gris con franjas transversales beige y azuladas, como el de la Avenida del Mar
    vias.forEach(v => { if (!alMar.test(v.n)) return; const p = corre(v.p, W(v) + 7); let n = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (let s = 1.5; s < l - 1.5; s += 6, n++) { const x = a[0] + ux * s, z = a[1] + uz * s, an = n % 3 ? .45 : 1.3, A = (e, f) => [x + ux * an * e - uz * 6 * f, 0, z + uz * an * e + ux * 6 * f], k = rgb(real ? (n % 3 ? "#a8a6a0" : n % 2 ? "#c9b896" : "#8b98a3") : (n % 3 ? "#cfccc4" : n % 2 ? "#e0c79c" : "#a4b4c2")); st(A(-1, -1), A(1, -1), A(1, 1), k); st(A(-1, -1), A(1, 1), A(-1, 1), k); } } });
    const paseoP = vias.find(v => /^Paseo de los Poetas/.test(v.n)); // bandejon central de la Aguirre: baldosas crema y rosadas con borde de ladrillo
    if (paseoP) { tira(paseoP.p, 8.2, rgb(real ? "#a89f90" : "#a86550"), true); tira(paseoP.p, 7.4, rgb(real ? "#c4b69d" : "#e4d4b6"), true); let n = 0; for (let i = 1; i < paseoP.p.length; i++) { const a = paseoP.p[i - 1], b = paseoP.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (let s = 2; s < l - 2; s += 5, n++) { const x = a[0] + ux * s, z = a[1] + uz * s, A = (e, f) => [x + ux * 1.25 * e - uz * 2.5 * f, 0, z + uz * 1.25 * e + ux * 2.5 * f], k = rgb(real ? (n % 2 ? "#b58d78" : "#b9a184") : n % 2 ? "#d9ab94" : "#dfc19f"); st(A(-1, -1), A(1, -1), A(1, 1), k); st(A(-1, -1), A(1, 1), A(-1, 1), k); } } }
    vias.forEach(v => { if (v !== paseoP && !rod(v) && v.k !== "ciclovia") tira(v.p, v.w, rgb(v.k === "servicio" ? (real ? "#8d8a84" : "#9298a3") : COL.paseo), true); });
    capa(tx.asfalto, 12); vias.forEach(v => { if (v.k === "ciclovia") tira(v.p, v.w, rgb(COL.ciclovia), true); });
    vias.forEach(v => { if (rod(v)) tira(v.p, v.w, rgb(v.k === "ruta" ? COL.ruta : COL.calle), true); });
    capa(tx.suelo, 14); // lineas segmentadas, ciclovia y pasos de cebra
    vias.forEach(v => { if (v.k !== "ciclovia") return; for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (let s = 1; s < l - 1; s += 4) { const x = a[0] + ux * s, z = a[1] + uz * s, A = (e, f) => [x + ux * .8 * e - uz * .06 * f, 0, z + uz * .8 * e + ux * .06 * f], k = rgb(COL.linea); st(A(-1, -1), A(1, -1), A(1, 1), k); st(A(-1, -1), A(1, 1), A(-1, 1), k); } } });
    (mapa.cruces || []).forEach(q => { let d = 1e9, r = null; for (const s of gVias.en(q[0], q[1])) if (rod(s.v)) { const o = distSeg(q[0], q[1], s.a, s.b); if (o[0] < d) { d = o[0]; r = [s, o]; } } if (!r || d > r[0].v.w / 2 + 1) return; const v = r[0], l = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, ux = (v.b[0] - v.a[0]) / l, uz = (v.b[1] - v.a[1]) / l, w = v.v.w, n = Math.floor(w / 1.05), k = rgb(COL.linea); for (let i = 0; i < n; i++) { const o = (i + .5) / n * w - w / 2, x = r[1][1] - uz * o, z = r[1][2] + ux * o, A = (e, f) => [x + ux * 1.5 * e - uz * .26 * f, 0, z + uz * 1.5 * e + ux * .26 * f]; st(A(-1, -1), A(1, -1), A(1, 1), k); st(A(-1, -1), A(1, 1), A(-1, 1), k); } });
    vias.forEach((v, vi) => {
      if (!rod(v) || v.w < 6) return; let ac = 0;
      for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        for (let s = (8 - ac % 8) % 8; s < l - 3; s += 8) { const x = a[0] + ux * (s + 1.5), z = a[1] + uz * (s + 1.5); if (viaCercaRod(x, z, vi) < 4) continue; const n = v.u ? Math.max(1, Math.round(v.w / 3.4) - 1) : 1; for (let q = 1; q <= n; q++) { const o = v.u ? (q / (n + 1) - .5) * v.w : 0, X = x - uz * o, Z = z + ux * o, h = .14; const A = (e, f) => [X + ux * 1.5 * e - uz * h * f, 0, Z + uz * 1.5 * e + ux * h * f]; const k = rgb(v.u ? COL.linea : COL.amarilla); st(A(-1, -1), A(1, -1), A(1, 1), k); st(A(-1, -1), A(1, 1), A(-1, 1), k); } }
        ac += l; } });
    function viaCercaRod(x, z, menos) { let d = 1e9; for (const s of gVias.en(x, z)) { if (s.vi === menos || !rod(s.v)) continue; d = Math.min(d, distSeg(x, z, s.a, s.b)[0] - W(s.v)); } return d; }
    capas.forEach((c, i) => { if (!c.m.n) return; trisSuelo += c.m.n; const nr = real && Object.values(RT).find(q => q.map === c.t), s = new T.Mesh(c.m.geo(true), real ? Real.mat({ map: c.t, norm: nr.norm, nf: 1.7, suelo: true }) : Serena.pintar(bas({ map: c.t, side: T.DoubleSide, depthTest: false, depthWrite: false }), { suelo: 1, tex: c.t.datos })); s.receiveShadow = real; s.renderOrder = -50 + i; s.frustumCulled = false; grupo.add(s); });

    // --- trozos de ciudad ---
    const CH = 240, trozos = new Map(), hoj = ralo => { const m = new Malla(real); m.follaje = real; m.ralo = ralo; return m; };
    const trozo = (x, z) => { const k = Math.floor(x / CH) + "," + Math.floor(z / CH); let t = trozos.get(k); if (!t) trozos.set(k, t = { x: (Math.floor(x / CH) + .5) * CH, z: (Math.floor(z / CH) + .5) * CH, edif: [], ador: [], liso: new Malla(), casa: new Malla(true), torre: new Malla(true), condo: new Malla(true), comercio: new Malla(true), techo: new Malla(true), bajo: new Malla(), bajoH: hoj(true), hojas: hoj(), som: new Malla(), cont: new Malla() }); return t; };
    const sombra = (t, p, h) => { const L = Math.min(h, 26) * .55, dx = -SOL.x * L, dz = -SOL.z * L, q = envolvente(p.concat(p.map(a => [a[0] + dx, a[1] + dz]))), k = [1, 1, 1]; for (let i = 2; i < q.length; i++) t.som.tri([q[0][0], .02, q[0][1]], [q[i - 1][0], .02, q[i - 1][1]], [q[i][0], .02, q[i][1]], k, 0); };
    const mancha = (t, x, z, r) => { const k = [1, 1, 1]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, b = (i + 1) / 8 * 6.2832; t.som.tri([x, .02, z], [x + Math.cos(a) * r, .02, z + Math.sin(a) * r], [x + Math.cos(b) * r, .02, z + Math.sin(b) * r], k, 0); } };
    function envolvente(p) { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), l = [], u = []; for (const q of p) { while (l.length > 1 && c(l[l.length - 2], l[l.length - 1], q) <= 0) l.pop(); l.push(q); } for (const q of p.reverse()) { while (u.length > 1 && c(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); } l.pop(); u.pop(); return l.concat(u); }

    const contacto = (t, p, an, f) => { if (real) return; const q = Serena.desfasar(p, an), a = [f, 0, 0], b = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, A = [p[i][0], .015, p[i][1]], B = [p[j][0], .015, p[j][1]], D = [q[j][0], .015, q[j][1]], E = [q[i][0], .015, q[i][1]]; t.cont.mete(A, B, D, a, a, b); t.cont.mete(A, D, E, a, b, b); } };
    const contactoR = (t, x, z, r) => { if (real) return; const a = [.8, 0, 0], b = [0, 0, 0]; for (let i = 0; i < 7; i++) { const u = i / 7 * 6.2832, w = (i + 1) / 7 * 6.2832; t.cont.mete([x, .015, z], [x + Math.cos(u) * r, .015, z + Math.sin(u) * r], [x + Math.cos(w) * r, .015, z + Math.sin(w) * r], a, b, b); } };
    const pon = (p, h) => { const bb = caja2(p); gCol.pon({ p, tope: h, h }, bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1); };
    // Cada cuadra tiene una version simple (siempre lista) y una fina, que se arma de a poco al acercarse y se bota al alejarse.
    const nada = {}; ["mete", "cara", "tri3", "tri", "quad", "rbox", "suave", "cono2", "caja", "cono", "bola"].forEach(k => { nada[k] = () => {}; });
    let rr = R, obra = null; const mudo = { pon() {} }, no = () => {}, vista = f => { const w = new WeakMap(); return (x, z) => { const t = trozo(x, z); let v = w.get(t); if (!v) w.set(t, v = f(t)); return v; }; };
    const C = { T, contacto, contactoR, rgb, luz, azar, SOL, R: () => rr(), centro, area, dentro, distSeg, caja2, sombra, mancha, gCol, gArb, viaCerca, costaX, pon }, tN = { det: nada, letras: nada };
    const Ce = Object.assign({}, C, { trozo: vista(t => ({ liso: t.liso, casa: t.casa, torre: t.torre, condo: t.condo, comercio: t.comercio, techo: t.techo, som: t.som, hojas: nada, det: nada, letras: nada })) });
    const Ca = Object.assign({}, C, { trozo: vista(t => ({ liso: t.bajo, det: nada, hojas: t.bajoH, letras: nada, techo: t.techo, som: t.som, cont: t.cont })) });
    const Ch = Object.assign({}, C, { trozo: vista(t => ({ liso: t.liso, det: t.liso, hojas: t.hojas, letras: nada, techo: t.techo, som: t.som, cont: t.cont })) });
    const quieto = { sombra: no, mancha: no, contacto: no, contactoR: no, gCol: mudo, gArb: mudo, pon: no }, Fe = Object.assign({}, C, quieto, { fino: true, trozo: () => obra.e }), Fa = Object.assign({}, C, quieto, { cerca: true, trozo: () => obra.a });
    edif.forEach(e => { const c = centro(e.p); trozo(c[0], c[1]).edif.push(e); Serena.edificio(Ce, e); if (e.x !== "cobertizo") contacto(trozo(c[0], c[1]), e.p, 1.5, .95); });

    // --- adornos ---
    const A0 = Lugares.adornos(Ca), A1 = Lugares.adornos(Fa), adornosC = {}; let sem = 1;
    for (const k in A0) adornosC[k] = (x, z, ...o) => { const q = sem++ * 7717; rr = azar(q); A0[k](x, z, ...o); rr = R; trozo(x, z).ador.push([k, x, z, o, q]); };
    const { solar, semaforo, paradero, canaria, washi, palma, arbol, viejo, araucaria, mata, docas, farol, farolDoble, farolColonial, banco, basurero, quitasol, bandera, auto, poste, macetero, kiosco, salvavidas } = adornosC;
    const libre = (x, z, m, s) => x > LIM[0] && x < LIM[2] && z > LIM[1] && z < LIM[3] && x > costaX(z) + 3 && !enEdificio(x, z, m) && (s === undefined || viaCerca(x, z)[0] > s);
    const porVia = (v, paso, f) => { let ac = paso * .5; for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; while (ac < l) { f(a[0] + (b[0] - a[0]) * ac / l, a[1] + (b[1] - a[1]) * ac / l, (b[0] - a[0]) / l, (b[1] - a[1]) / l); ac += paso; } ac -= l; } };
    const cerca = new Rejilla(10), puesto = (x, z, r) => { for (const q of cerca.cerca(x, z, r)) if (Math.hypot(q[0] - x, q[1] - z) < r) return true; cerca.pon([x, z], x, z, x, z); return false; };
    C.libre = Ch.libre = libre; C.puesto = Ch.puesto = puesto;
    // --- el Faro Monumental va primero, para que nada le caiga encima ---
    const faro = (mapa.hitos || []).find(h => h.k === "faro"), gFaro = new T.Group(); let faroMat = null, haz = null;
    if (faro) { const L = new Malla(); Lugares.faro(Ch, faro, L); faroMat = real ? Real.mat({ fog: false }) : Serena.pintar(bas({ fog: false, side: T.DoubleSide }), { faro: 1 }); const mf = new T.Mesh(L.geo(true), faroMat); mf.castShadow = mf.receiveShadow = real; Graf.proyecta(mf); gFaro.add(mf);
      const X = faro.x, Z = faro.z, b = new T.ConeGeometry(9, 130, 16, 1, true); b.translate(0, -65, 0); b.rotateZ(Math.PI / 2); haz = new T.Group(); [0, Math.PI].forEach(g => { const m = new T.Mesh(b, new T.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide, fog: false })); m.rotation.y = g; haz.add(m); }); haz.position.set(X, 24.2, Z); haz.visible = false; gFaro.add(haz); grupo.add(gFaro);
      for (const q of [[20.5, -24], [20.5, 1], [20.5, -19.5]]) bandera(q[0], q[1], 9.5, 3.6); }
    const reservar = (x, z, r) => { for (let i = -r; i <= r; i += 3) for (let j = -r; j <= r; j += 3) if (i * i + j * j <= r * r) cerca.pon([x + i, z + j], x + i, z + j, x + i, z + j); };
    (mapa.hitos || []).forEach(h => { const r = { letras: 13, obelisco: 6, umbra: 4, juegos: 7, ejercicio: 4, estatua: 2 }[h.k]; if (r) reservar(h.x, h.z, r); });
    Lugares.hitos(Ch, adornosC, mapa.hitos || []);
    // --- autos bajo los estacionamientos techados ---
    edif.forEach(e => { if (e.x !== "cobertizo") return; const i = Math.hypot(e.p[1][0] - e.p[0][0], e.p[1][1] - e.p[0][1]) >= Math.hypot(e.p[2][0] - e.p[1][0], e.p[2][1] - e.p[1][1]) ? 0 : 1, a = e.p[i], b = e.p[i + 1], d = e.p[(i + 2) % e.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.hypot(d[0] - b[0], d[1] - b[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, vx = (d[0] - b[0]) / w, vz = (d[1] - b[1]) / w, fi = w > 9 ? [.27, .73] : [.5]; for (const f of fi) for (let s = 1.6; s < l - 1.2; s += 2.7) { const x = a[0] + ux * s + vx * w * f, z = a[1] + uz * s + vz * w * f; cerca.pon([x, z], x, z, x, z); if (R() < .42 && dentro(e.p, x, z)) auto(x, z, Math.atan2(vz, vx) + (R() < .5 ? Math.PI : 0)); } });
    // --- bandejon de la Avenida de Aguirre ---
    if (paseoP) { [1, -1].forEach(l => { porVia(paseoP, 9, (x, z, ux, uz) => { const o = 6.2 + R() * 1.2, X = x - uz * o * l, Z = z + ux * o * l; if (!libre(X, Z, .6, .9) || puesto(X, Z, 7)) return; if (x < 620) (Math.floor(x / 9) % 4 ? canaria : araucaria)(X, Z, .9 + R() * .2); else if (R() < .24) viejo(X, Z, .95 + R() * .3); else canaria(X, Z, .9 + R() * .25); }); porVia(paseoP, 26, (x, z, ux, uz) => { const X = x - uz * 4.5 * l, Z = z + ux * 4.5 * l; if (libre(X, Z, .5, .4) && !puesto(X, Z, 2.4)) farolColonial(X, Z); }); porVia(paseoP, 23, (x, z, ux, uz) => { const X = x + ux * 6 - uz * 3.2 * l, Z = z + uz * 6 + ux * 3.2 * l; if (!puesto(X, Z, 2)) { banco(X, Z, Math.atan2(uz, ux)); if (R() < .4) basurero(X + ux * 1.8, Z + uz * 1.8); } }); porVia(paseoP, 7, (x, z, ux, uz) => { const o = 4.9 + R() * 3.4, X = x - uz * o * l, Z = z + ux * o * l; if (libre(X, Z, .4, .5) && R() < .6) mata(X, Z, .6 + R() * .5); }); }); }
    // --- costanera: luminarias dobles, banderas, maceteros, autos estacionados y kioscos ---
    vias.forEach(v => { if (!alMar.test(v.n)) return; const lado = d => (f, paso) => porVia(v, paso, (x, z, ux, uz) => { let nx = -uz, nz = ux; if (nx > 0) { nx = -nx; nz = -nz; } f(x + nx * d, z + nz * d, ux, uz, nx, nz); }), w = W(v);
      lado(w + 12.4)((x, z, ux, uz, nx, nz) => { if (libre(x, z, .5) && !puesto(x, z, 4)) farolDoble(x, z, nx, nz); }, 34);
      lado(w + 3.2)((x, z, ux, uz) => { if (libre(x, z, 1) && !puesto(x, z, 5)) R() < .6 ? macetero(x, z, Math.atan2(uz, ux)) : palma(x, z, .85); }, 21);
      lado(w + 11)((x, z, ux, uz) => { if (libre(x, z, .5) && !puesto(x, z, 4)) banco(x, z, Math.atan2(uz, ux)); }, 27);
      lado(w + 12)((x, z) => { if (libre(x, z, .5) && !puesto(x, z, 4)) bandera(x, z, 9, 3.3); }, 63);
      lado(w + 14.6)((x, z, ux, uz) => { if (libre(x, z, .6) && !puesto(x, z, 2.2) && Math.sin(z * .045) > -.25) docas(x, z); }, 2.9);
      lado(w + 21)((x, z, ux, uz) => { if (libre(x, z, 4, 2.5) && !puesto(x, z, 9)) kiosco(x, z, Math.atan2(uz, ux), ["#ffc933", "#1fa7b8", "#e8705a", "#7cc64e"][Math.floor(R() * 4)], [0, 1, 2, 3, 4, 9, 10, 12][Math.floor(R() * 8)]); }, 140);
      lado(w + 1.5)((x, z, ux, uz) => { if (R() < .45 && !puesto(x, z, 4.6) && !enEdificio(x, z, 2.4) && viaCercaRod(x, z, -1) > 1) auto(x, z, Math.atan2(uz, ux) + .85); }, 7.5); });
    for (let z = LIM[1] + 120; z < LIM[3]; z += 235) { const x = costaX(z) + 30; if (Math.abs(z + 12) > 60 && libre(x, z, 3)) { puesto(x, z, 6); salvavidas(x, z); bandera(x + 2.6, z + 2, 6.4, 1.8); } }
    // semaforos, paraderos y luminarias solares de la rotonda del Faro
    (mapa.semaforos || []).forEach(q => { const v = viaCerca(q[0], q[1])[1]; if (!v) return; const l = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, ux = (v.b[0] - v.a[0]) / l, uz = (v.b[1] - v.a[1]) / l; for (const [s, d] of [[1, -5], [-1, 5]]) { const o = W(v.v) + .9, X = q[0] - uz * o * s + ux * d, Z = q[1] + ux * o * s + uz * d; if (libre(X, Z, .4, .3) && !puesto(X, Z, 1.6)) semaforo(X, Z, uz * s, -ux * s); } });
    (mapa.paraderos || []).forEach(q => { const v = viaCerca(q[0], q[1])[1]; if (!v) return; const l = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, ux = (v.b[0] - v.a[0]) / l, uz = (v.b[1] - v.a[1]) / l, d = distSeg(q[0], q[1], v.a, v.b), nx = -uz, nz = ux, s = (q[0] - d[1]) * nx + (q[1] - d[2]) * nz >= 0 ? 1 : -1, o = W(v.v) + 1.9, X = d[1] + nx * o * s, Z = d[2] + nz * o * s; if (libre(X, Z, 1.1, .7) && !puesto(X, Z, 3.4)) paradero(X, Z, Math.atan2(nz * s, nx * s) - Math.PI / 2); });
    if (faro) for (const q of [[33, -31], [33, 14], [58, -9], [92, -9]]) if (libre(q[0], q[1], .6, .3) && !puesto(q[0], q[1], 3)) solar(q[0], q[1], -.6);
    // arboles reales de OSM; el tipo se elige segun el lugar
    (mapa.arboles || []).forEach(a => { if (!libre(a[0], a[1], .6, .2) || puesto(a[0], a[1], 2.6)) return; const ag = Math.abs(a[1] - 5) < 18 && a[0] > 500; if (a[2]) palma(a[0], a[1], 1); else if (ag && R() < .6) viejo(a[0], a[1], .8 + R() * .25); else if (R() < .12) araucaria(a[0], a[1], .8 + R() * .3); else arbol(a[0], a[1], .9 + R() * .5); });
    vias.forEach((v, vi) => {
      const lin = /Aguirre|del Mar|Pac[ií]fico/.test(v.n || "") && (v.k === "avenida" || v.k === "ruta");
      if (lin) [1, -1].forEach(l => porVia(v, alMar.test(v.n) ? 27 : 24, (x, z, ux, uz) => { const o = W(v) + 1.6, X = x - uz * o * l, Z = z + ux * o * l; if (libre(X, Z, 1, 1.1) && !puesto(X, Z, 9)) (R() < .6 ? washi : palma)(X, Z); }));
      if ((v.k === "avenida" && !alMar.test(v.n)) || v.k === "ruta") porVia(v, 46, (x, z, ux, uz) => { const o = W(v) + 1, l = vi % 2 ? 1 : -1, X = x - uz * o * l, Z = z + ux * o * l; if (libre(X, Z, .5, .6) && !puesto(X, Z, 4)) farol(X, Z, uz * l, -ux * l); });
      if (v.k === "calle" || v.k === "avenida" && !alMar.test(v.n) && v !== paseoP) { let ant = null; const pp = []; porVia(v, 32, (x, z, ux, uz) => { const o = W(v) + 2.1, X = x + uz * o, Z = z - ux * o; if (libre(X, Z, .5, .8) && !puesto(X, Z, 3)) pp.push([X, Z]); }); pp.forEach((q, i) => { const b = pp[i + 1]; poste(q[0], q[1], b && Math.hypot(b[0] - q[0], b[1] - q[1]) < 42 ? b : null); }); } // postes con cables
      if (v.k === "calle") { [1, -1].forEach(l => porVia(v, 24, (x, z, ux, uz) => { if (R() > .5) return; const o = W(v) + 1.7, X = x - uz * o * l, Z = z + ux * o * l; if (libre(X, Z, 1.3, 1.2) && !puesto(X, Z, 6)) arbol(X, Z, .8 + R() * .5); })); porVia(v, 34, (x, z, ux, uz) => { if (R() > .45 || v.w < 5.5) return; const l = R() < .5 ? 1 : -1, o = W(v) - 1.1, X = x - uz * o * l, Z = z + ux * o * l; if (viaCercaRod(X, Z, vi) > 3 && !enEdificio(X, Z, 1.5)) auto(X, Z, Math.atan2(uz * l, ux * l)); }); }
    });
    areas.forEach(a => {
      const A = Math.abs(area(a.p)), den = { parque: 1 / 170, pasto: 1 / 700, humedal: 1 / 130, cultivo: 1 / 900, arena: 1 / 900, estacionamiento: 1 / 130, tierra: 1 / 900, urbano: 1 / 1500 }[a.t]; if (!den) return;
      const N = Math.min(900, Math.floor(A * den));
      for (let i = 0; i < N; i++) { const x = a.bb[0] + R() * (a.bb[2] - a.bb[0]), z = a.bb[1] + R() * (a.bb[3] - a.bb[1]); if (!dentro(a.p, x, z) || !libre(x, z, 1.6, 1.5)) continue;
        if (a.t === "arena") { const d = x - costaX(z); if (d < 16 || puesto(x, z, 5)) continue; if (d < 62 && R() < .8) quitasol(x, z); else if (d > 30) docas(x, z); }
        else if (a.t === "humedal") { if (areaEn(x, z) === "agua") continue; const H = trozo(x, z).hojas, c0 = rgb("#3f8a4c"), c1 = rgb("#d9dc6a"); for (let j = 0; j < 6; j++) { const q = R() * 6.28, w = R() * .8, X = x + Math.cos(q) * w, Z = z + Math.sin(q) * w, h = 1.3 + R() * 1.2, g = R() * 3, u = Math.cos(g) * .16, s = Math.sin(g) * .16; H.tri3([X - u, 0, Z - s], [X + u, 0, Z + s], [X + (R() - .5) * .7, h, Z + (R() - .5) * .7], c0, c0, c1); } }
        else if (a.t === "estacionamiento") { if (!puesto(x, z, 5.5)) auto(x, z, Math.round(R()) * Math.PI); }
        else if (a.t === "tierra") mata(x, z, .6 + R() * .8, "#c9cf6e");
        else if (!puesto(x, z, 4)) R() < .6 ? arbol(x, z, .8 + R() * .8) : mata(x, z, .8 + R()); } });

    // --- letreros de calle en las esquinas: se dibujan al acercarse ---
    const letreros = (mapa.letreros || esquinas());
    function esquinas() { const r = [], v2 = vias.filter(v => v.n && rod(v)); for (let i = 0; i < v2.length; i++) for (let j = i + 1; j < v2.length; j++) { const A = v2[i], B = v2[j]; if (A.n === B.n) continue; let hit = null; for (const q of B.p) for (let k = 1; k < A.p.length && !hit; k++) if (distSeg(q[0], q[1], A.p[k - 1], A.p[k])[0] < 1.5) hit = q; if (!hit) for (const q of A.p) for (let k = 1; k < B.p.length && !hit; k++) if (distSeg(q[0], q[1], B.p[k - 1], B.p[k])[0] < 1.5) hit = q; if (!hit) continue;
        const cl = [A.n, B.n].sort().join("|"); if (r.some(o => o.cl === cl && Math.hypot(o.x - hit[0], o.z - hit[1]) < 60)) continue;
        for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { let ok = false; for (let d = 4; d < 26; d += 2) { const x = hit[0] + sx * d, z = hit[1] + sz * d; if (libre(x, z, 1, .8)) { r.push({ n: [A.n, B.n], x, z, cl }); ok = true; break; } } if (ok) break; } }
      return r; }

    // --- a la grafica ---
    const pie = (o, t, celdas) => Serena.pintar(bas(o), { pie: 1, tex: t && t.datos, celdas }), mats = { liso: pie({ side: T.DoubleSide }), casa: pie({ map: tx.casa }, tx.casa), torre: pie({ map: tx.torre }, tx.torre), condo: pie({ map: tx.condo }, tx.condo, "4.0,4.0"), comercio: pie({ map: tx.comercio }, tx.comercio, "2.0,1.0"), techo: Serena.pintar(bas({ map: tx.techo, side: T.DoubleSide }), { tex: tx.techo.datos }), letras: Serena.pintar(bas({ map: tx.letras }), { tex: tx.letras.datos, letras: 1 }), hojas: Serena.pintar(bas({ side: T.DoubleSide }), { hojas: 1 }) }; mats.det = mats.liso;
    if (real) { const M2 = (k, o) => Real.mat(Object.assign({ map: RT[k].map, norm: RT[k].norm }, o)); Object.assign(mats, { liso: Real.mat({ pie: 1 }), casa: M2("casa", { pie: 1 }), torre: M2("torre", { pie: 1 }), condo: M2("condo", { pie: 1 }), comercio: M2("comercio", { pie: 1 }), techo: M2("techo"), letras: M2("letras", { letras: 1 }), hojas: M2("hojas", { hojas: 1 }) }); mats.det = mats.liso; }
    const luces = real ? Real.luces(grupo) : null, somb = m => { m.castShadow = m.receiveShadow = real; return Graf.proyecta(m); };
    const mSom = real ? Real.matSombra() : Graf.matPintada(), mCon = real ? null : Graf.matContacto();
    let tris = trisSuelo; const lista = [], CAPAS = ["liso", "casa", "torre", "condo", "comercio", "techo", "hojas", "bajo", "bajoH"]; mats.bajo = mats.liso; mats.bajoH = mats.hojas;
    trozos.forEach(t => { const g = new T.Group(); g.userData = { x: t.x, z: t.z, edif: t.edif, ador: t.ador, bajos: [], fino: null }; CAPAS.forEach(k => { const n = t[k].n; if (!n) return; tris += n; const m = somb(new T.Mesh(t[k].geo(true), mats[k])); if (k[0] === "b") g.userData.bajos.push(m); g.add(m); t[k] = null; }); if (t.som.n) { const m = new T.Mesh(t.som.geo(true), mSom); m.renderOrder = -10; g.add(m); } if (mCon && t.cont.n) { const m = new T.Mesh(t.cont.geo(true), mCon); m.renderOrder = -11; g.add(m); } grupo.add(g); lista.push(g); }); trozos.clear();

    // arma la version fina de una cuadra, unas pocas piezas por cuadro para que no se note
    function empezar(g) { const D = new Malla(), H = hoj(), L = new Malla(true), S = nada; obra = { g, i: 0, j: 0, D, H, L, e: { liso: S, casa: S, torre: S, condo: S, comercio: S, techo: S, som: S, det: D, hojas: H, letras: L }, a: { liso: D, det: D, hojas: H, letras: L, techo: S, som: S } }; }
    function avanzar(cuantas) { const u = obra.g.userData; while (cuantas-- > 0) { if (obra.i < u.edif.length) Serena.edificio(Fe, u.edif[obra.i++]); else if (obra.j < u.ador.length) { const a = u.ador[obra.j++]; rr = azar(a[4]); A1[a[0]](a[1], a[2], ...a[3]); rr = R; } else { const f = new T.Group(); f.userData.n = obra.D.n + obra.H.n + obra.L.n; [[obra.D, mats.liso], [obra.H, mats.hojas], [obra.L, mats.letras]].forEach(q => { if (q[0].n) f.add(somb(new T.Mesh(q[0].geo(true), q[1]))); }); u.fino = f; obra.g.add(f); u.bajos.forEach(m => { m.visible = false; }); obra = null; return; } } }
    function botar(g) { const u = g.userData; u.fino.children.forEach(m => m.geometry.dispose()); g.remove(u.fino); u.fino = null; u.bajos.forEach(m => { m.visible = true; }); }
    function visibles(cx, cz, lejosM, todo) { let n = 0; Serena.viento.value = (Date.now() % 1e6) / 1000; Real.uni.uViento.value = Serena.viento.value; const dc = Math.min(85, lejosM * .085); let mejor = null, md = dc;
      for (const g of lista) { const u = g.userData, d = Math.max(Math.abs(u.x - cx), Math.abs(u.z - cz)) - CH / 2; g.visible = d < lejosM; if (g.visible) n++; if (u.fino) { if (d > dc + 45) botar(g); } else if (d < md && !(obra && obra.g === g)) { md = d; mejor = g; } }
      if (!obra && mejor) empezar(mejor); if (obra) { if (todo) avanzar(1e6); else { const h = performance.now(); let k = 0; do avanzar(1); while (obra && ++k < 14 && performance.now() - h < 4); } } // de a poco, para que no se note
      for (const l of letreros) { const d = Math.hypot(l.x - cx, l.z - cz); if (d < 95 && !l.g) { l.g = letrero(l.n, op); l.g.position.set(l.x, 0, l.z); grupo.add(l.g); } else if (d > 140 && l.g) { grupo.remove(l.g); l.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); l.g = null; } } return n; }
    const completar = (x, z, m) => { for (let i = 0; i < 40; i++) { visibles(x, z, m, true); if (!obra && !lista.some(g => !g.userData.fino && Math.max(Math.abs(g.userData.x - x), Math.abs(g.userData.z - z)) - CH / 2 < Math.min(85, m * .085))) break; } };
    // pasto en 3D: donde hay cesped o terreno natural, lejos de calles, casas y arena
    const gAre = new Rejilla(60); areas.concat(verdes).forEach(a => gAre.pon(a, a.bb[0], a.bb[1], a.bb[2], a.bb[3])); const verdeP = !real ? { pasto: [rgb(COL.pasto), 1, 0], parque: [rgb(COL.parque), 1, 0], humedal: [rgb(COL.humedal), 1.8, 0], cancha: [rgb(COL.cancha), .5, 0], jardin: [rgb("#93b25c"), .9, 0] } : { pasto: [[.50, .56, .30], 1, 0], parque: [[.46, .55, .28], 1, 0], humedal: [[.47, .52, .30], 1.7, 0], cancha: [[.42, .58, .30], .5, 0], jardin: [[.50, .55, .31], .9, 0] };
    const rango = t => t === "jardin" ? 1.5 : orden.indexOf(t);
    const cesped = (x, z) => { let t = "", o = -1; for (const a of gAre.en(x, z)) if (x > a.bb[0] && x < a.bb[2] && z > a.bb[1] && z < a.bb[3] && rango(a.t) > o && dentro(a.p, x, z)) { t = a.t; o = rango(t); } let v = verdeP[t]; if (!v) { if (t || x - costaX(z) < 170) return null; v = real ? [[.46, .46, .28], 1.15, .7] : [rgb("#aeb06f"), 1.1, .62]; } const vc = viaCerca(x, z); if (vc[1] && vc[0] < (vc[1].v === paseoP ? 4.75 - W(paseoP) : rod(vc[1].v) ? 3.05 : .4) || enEdificio(x, z, .35)) return null; return { c: v[0], h: v[1], s: v[2] }; };
    const hierba = real ? Real.pasto(op.canvas, grupo, cesped) : Graf.pasto(grupo, cesped); if (real) Real.G.fotos = null; // ya estan en la tarjeta de video
    // modo realista: el cielo se dibuja una vez y despues se consulta; las sombras se rehacen al avanzar
    let horneado = false; function preparar(ren) { ren.shadowMap.enabled = real; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; if (real && !horneado) { horneado = true; cielo.userData.hornear(ren); } }
    const firma = () => { let f = ""; for (const g of lista) if (g.userData.fino) f += g.id + ","; return f; };
    function alumbrar(ren, x, z, y) { if (!real) { hierba.mover(x, z, y, Graf.NIV[Graf.S.nivel].pasto); return; } if (!horneado) preparar(ren); let f = ""; for (const g of lista) if (g.userData.fino) f += g.id + ","; luces.mover(ren, x, z, y, f); hierba.mover(x, z, y); }
    function botarTodo() { if (luces) luces.botar(); if (cielo.userData.botar) cielo.userData.botar(); const ms = new Set(); grupo.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => ms.add(m)); } }); ms.forEach(m => { for (const k of ["map", "normalMap"]) if (m[k]) m[k].dispose(); m.dispose(); }); Object.values(txC).forEach(t => { if (t.datos) t.datos.dispose(); t.dispose(); }); if (RT) Object.values(RT).forEach(q => { [q, q.map, q.norm].forEach(t => { if (t && t.dispose) t.dispose(); }); }); }
    // colisiones
    function chocar(p, r, y, alto) { // empuja p fuera de paredes; y = altura de los pies
      let toco = false;
      for (let v = 0; v < 2; v++) for (const e of gCol.cerca(p.x, p.z, r)) { if (y >= e.tope - .45) continue; let d = 1e9, qx = 0, qz = 0; for (let i = 0; i < e.p.length; i++) { const s = distSeg(p.x, p.z, e.p[i], e.p[(i + 1) % e.p.length]); if (s[0] < d) { d = s[0]; qx = s[1]; qz = s[2]; } } const en = dentro(e.p, p.x, p.z); if (!en && d >= r) continue; toco = true; const l = d || 1e-4; let nx = (p.x - qx) / l, nz = (p.z - qz) / l; if (en) { nx = -nx; nz = -nz; } p.x = qx + nx * (r + .002); p.z = qz + nz * (r + .002); }
      for (const c of gArb.en(p.x, p.z)) { if (y > c.h) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m) { toco = true; const l = d || 1; p.x = c.x + (d ? dx / l : 1) * m; p.z = c.z + (d ? dz / l : 0) * m; } }
      return toco; }
    function piso(x, z, y) { let h = 0; for (const e of gCol.en(x, z)) if (e.tope > h && e.tope <= y + .5 && dentro(e.p, x, z)) h = e.tope; return h || hondo(x, z); }
    function tapado(x, y, z) { for (const e of gCol.en(x, z)) if (!e.auto && y < e.tope + .3 && dentro(e.p, x, z)) return true; return false; }

    // rayo contra suelo, edificios, autos y troncos; devuelve la distancia al primer choque
    function rayo(ox, oy, oz, dx, dy, dz, max, sinTroncos) {
      let t = max; if (dy < -1e-6) t = Math.min(t, -oy / dy); const vistos = new Set(), dh = Math.hypot(dx, dz);
      const paso = dh > .02 ? 5 / dh : max + 1;
      for (let s = 0; ; s += paso) { const q = Math.min(s, t), cx = ox + dx * q, cz = oz + dz * q;
        for (const e of gCol.en(cx, cz)) { if (vistos.has(e)) continue; vistos.add(e); const p = e.p, tope = e.tope;
          for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ex = p[i][0] - p[j][0], ez = p[i][1] - p[j][1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const ax = p[j][0] - ox, az = p[j][1] - oz, u = (ax * ez - az * ex) / den, v = (ax * dz - az * dx) / den; if (u > 0 && u < t && v >= 0 && v <= 1) { const y = oy + dy * u; if (y >= 0 && y < tope) t = u; } }
          if (dy < -1e-6 && oy > tope) { const u = (tope - oy) / dy; if (u < t && dentro(p, ox + dx * u, oz + dz * u)) t = u; } }
        if (!sinTroncos) for (const c of gArb.en(cx, cz)) { if (vistos.has(c)) continue; vistos.add(c); const fx = ox - c.x, fz = oz - c.z, A = dx * dx + dz * dz, B2 = fx * dx + fz * dz, C = fx * fx + fz * fz - c.r * c.r, D = B2 * B2 - A * C; if (A < 1e-9 || D < 0) continue; const u = (-B2 - Math.sqrt(D)) / A; if (u > 0 && u < t && oy + dy * u < c.h) t = u; }
        if (s >= t) return t; } }

    return { firma, charcos: charcos.map(a => a.bb), hondo, pozas, real, preparar, alumbrar, botarTodo, rayo, grupo, cielo, lejos, mar, haz, faroMat, mats, visibles, chocar, piso, tapado, costaX, areaEn, viaCerca, enEdificio, libre, edif, tris, trisSuelo, completar, finos: () => lista.filter(g => g.userData.fino).map(g => g.userData.fino.userData.n), trozos: lista, letreros, lim: LIM, vias };
  }

  function letrero(n, op) {
    n = [].concat(n); const g = new T.Group(), L = new Malla(); L.cono(0, 0, 0, .07, .07, 3.3, 6, rgb("#50606f")); g.add(new T.Mesh(L.geo(), new T.MeshBasicMaterial({ vertexColors: true })));
    n.slice(0, 2).forEach((s, i) => { const c = op.canvas(512, 96), k = c.getContext("2d"); k.fillStyle = "#fff8e6"; k.fillRect(0, 0, 512, 96); k.fillStyle = i ? "#b93527" : "#12657d"; k.fillRect(7, 7, 498, 82); k.fillStyle = "#fff8e6"; let f = 50; k.textAlign = "center"; k.textBaseline = "middle"; do { k.font = f + "px 'Lilita One','Arial Black',sans-serif"; f -= 3; } while (k.measureText(s).width > 460 && f > 18); k.fillText(s, 256, 51); const m = new T.Mesh(new T.PlaneGeometry(3, .56), new T.MeshBasicMaterial({ map: op.textura(c), side: T.FrontSide })), b = m.clone(); m.position.y = b.position.y = 3 - i * .62; m.rotation.y = i * Math.PI / 2; b.rotation.y = m.rotation.y + Math.PI; const of = .02; m.translateZ(of); b.translateZ(of); g.add(m, b); });
    return g; }

  // ---------- personaje original: cabra o cabro serenense con gorro y mochila ----------
  const ROPA = [ // gorro, poleron, pantalon, mochila, piel, pelo
    ["#d8402f", "#ffb32e", "#1f8fa3", "#d8402f", "#e9ad7c", "#4b2c20"], ["#2f6fb5", "#e85d75", "#39436b", "#ffc93a", "#c98a5c", "#2b1d18"], ["#43a35a", "#f3f0e4", "#7a4b2c", "#2f6fb5", "#f0c096", "#7a4a24"],
    ["#8b5fbf", "#7fd0c4", "#2b3140", "#e2574c", "#a86c45", "#1f1614"], ["#ffc93a", "#3f7fb5", "#8f2f4a", "#43a35a", "#e2a274", "#c98a3a"], ["#23203a", "#ff8a50", "#4b6b3c", "#8b5fbf", "#d59a6d", "#3a2620"]];
  let partes = {}, matP = null, matC = null;
  function olvidar() { Object.values(partes).forEach(c => Object.values(c).forEach(g => g.dispose())); partes = {}; [matP, matC].forEach(m => { if (m) m.dispose(); }); matP = matC = null; Real.olvidar(); }
  function personaje(vr) {
    if (Real.G.on) return Real.personaje(vr, { Malla, rgb }, volantin());
    vr = (vr || 0) % ROPA.length; const RP = ROPA[vr], cg = partes[vr] = partes[vr] || {}; let np = 0; matP = matP || Graf.pintar(new T.MeshBasicMaterial({ vertexColors: true }), { gente: 1 }); Graf.S.plana = true;
    const g = new T.Group(), mk = (f) => { const c = np++; if (!cg[c]) { const L = new Malla(); f(L); cg[c] = Graf.normales(L.geo(), rgb(RP[4])); } const o = new T.Group(); o.add(new T.Mesh(cg[c], matP)); return o; }, osc = (h, k) => "#" + rgb(h).map(v => Math.round(v * k * 255).toString(16).padStart(2, "0")).join("");
    const piel = rgb(RP[4]), pol = rgb(RP[1]), pol2 = rgb(osc(RP[1], .86)), pan = rgb(RP[2]), zap = rgb("#fff4dc"), rojo = rgb(RP[0]), moc = rgb(RP[3]), moc2 = rgb(osc(RP[3], .76)), neg = rgb("#2a2438"), pelo = rgb(RP[5]), bl = rgb("#ffffff");
    // mira hacia -z
    const cla = (h, q) => rgb(h).map(v => Math.min(1, v * q)), bo = (L, x, y, z, a, b, c, h, d, bu) => L.suave(x, y, z, a, b, c, cla(h, 1.12), cla(h, .62), d === undefined ? 1 : d, 0, bu || 0);
    // proporciones de caricatura: cabeza, manos y zapatillas grandes, cintura angosta
    const torso = mk(L => { L.rbox(0, -.06, 0, .56, .3, .4, 0, pan, .1); L.cono(0, .16, 0, .3, .43, .42, 10, pol); L.cono(0, .58, 0, .43, .27, .22, 10, pol); L.cono(0, .12, 0, .33, .32, .1, 10, pol2, true); bo(L, 0, .5, -.02, .43, .3, .31, RP[1], 1); L.rbox(0, .24, -.33, .36, .2, .1, 0, pol2, .04); L.cono(0, .74, 0, .3, .22, .16, 10, pol2, true); for (const s of [-1, 1]) L.caja(s * .1, .5, -.335, .035, .22, .03, 0, rgb("#fff4dc")); L.rbox(0, .16, .4, .58, .62, .34, 0, moc, .12); L.rbox(0, .22, .6, .4, .28, .12, 0, moc2, .05); L.rbox(0, .76, .36, .62, .17, .24, 0, moc2, .07); for (const s of [-1, 1]) L.rbox(s * .27, .28, -.2, .1, .46, .22, 0, moc2, .04); });
    const cabeza = mk(L => { bo(L, 0, .36, 0, .42, .4, .39, RP[4], 2); bo(L, 0, .45, .07, .45, .4, .4, RP[5], 2, .05); const go = [0, 1, 2, 3, 1, 0][vr]; // gorro de lana, jockey, chupalla o moño
      if (go === 0) { bo(L, 0, .57, .03, .46, .37, .43, RP[0], 2); L.cono(0, .46, .02, .475, .47, .17, 14, rgb("#fff0c9"), true); bo(L, 0, 1, .03, .13, .13, .13, "#fff0c9", 1, .1); }
      else if (go === 1) { bo(L, 0, .56, .03, .455, .32, .43, RP[0], 2); L.rbox(0, .52, -.5, .56, .07, .42, 0, rojo, .03); L.caja(0, .62, -.4, .2, .14, .06, 0, rgb("#fff0c9")); }
      else if (go === 2) { L.cono(0, .52, .02, .86, .84, .07, 16, rgb("#f0d08a"), true); L.cono(0, .58, .02, .45, .42, .1, 14, rojo); L.cono(0, .66, .02, .43, .38, .24, 14, rgb("#e6be70"), true); }
      else { bo(L, 0, .52, .05, .47, .37, .45, RP[5], 2, .1); bo(L, 0, .86, .22, .2, .2, .2, RP[5], 1, .12); L.cono(0, .5, .03, .478, .476, .1, 14, rojo); }
      if (vr === 2 || vr === 4) { bo(L, 0, .1, -.12, .33, .2, .29, RP[5], 1, .12); } [-1, 1].forEach(s => { L.bola(s * .16, .33, -.34, .08, .085, .055, bl, 1); L.bola(s * .145, .325, -.385, .046, .062, .03, neg, 1); L.bola(s * .13, .35, -.412, .016, .02, .01, bl, 0); bo(L, s * .42, .33, .01, .08, .11, .08, RP[4], 1); L.caja(s * .16, .435, -.375, .17, .045, .05, s * .2, pelo); }); bo(L, 0, .27, -.41, .07, .055, .065, RP[4], 1); L.rbox(0, .125, -.385, .2, .06, .05, 0, rgb("#6e2a2c"), .02); L.caja(0, .15, -.395, .16, .03, .05, 0, bl); });
    const brazo = () => mk(L => { bo(L, 0, -.02, 0, .17, .17, .17, RP[1], 1); L.cono(0, -.4, 0, .1, .14, .4, 8, pol); L.cono(0, -.46, 0, .14, .14, .09, 8, pol2, true); bo(L, 0, -.56, 0, .155, .15, .155, RP[4], 1); });
    const pierna = () => mk(L => { L.cono(0, -.36, 0, .16, .17, .38, 8, pan); L.cono(0, -.4, 0, .18, .18, .08, 8, rgb(osc(RP[2], .8)), true); L.cono(0, -.62, 0, .09, .11, .24, 7, piel); L.cono(0, -.64, 0, .125, .125, .13, 7, bl, true); L.rbox(0, -.8, -.06, .29, .1, .54, 0, bl, .03); L.rbox(0, -.71, -.05, .27, .19, .48, 0, rojo, .09); L.rbox(0, -.62, -.12, .14, .1, .2, 0, zap, .04); });
    const P = { g, torso, cabeza, bi: brazo(), bd: brazo(), pi: pierna(), pd: pierna(), cuerpo: new T.Group() };
    P.cuerpo.add(torso, cabeza, P.bi, P.bd, P.pi, P.pd); g.add(P.cuerpo);
    torso.position.y = 1.0; cabeza.position.y = 1.78; cabeza.scale.setScalar(.72); P.bi.position.set(-.47, 1.66, 0); P.bd.position.set(.47, 1.66, 0); P.pi.position.set(-.17, 1.02, 0); P.pd.position.set(.17, 1.02, 0); P.pi.scale.set(.96, 1.26, 1); P.pd.scale.set(.96, 1.26, 1);
    // contorno de caricatura: la misma malla inflada, por detras
    const mo = matC = matC || new T.ShaderMaterial({ side: T.BackSide, vertexShader: "attribute vec3 suave; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position+suave*0.028,1.0); }", fragmentShader: "void main(){ gl_FragColor=vec4(0.13,0.11,0.2,1.0); }" });
    [torso, cabeza, P.bi, P.bd, P.pi, P.pd].forEach(o => { const m = o.children[0]; if (m.geometry.attributes.suave) { o.add(new T.Mesh(m.geometry, mo)); return; } const a = m.geometry.attributes.position, s = new Float32Array(a.count * 3), bb = new T.Box3().setFromBufferAttribute(a), c = bb.getCenter(new T.Vector3()); for (let i = 0; i < a.count; i++) { const v = new T.Vector3().fromBufferAttribute(a, i).sub(c).normalize(); s[i * 3] = v.x; s[i * 3 + 1] = v.y; s[i * 3 + 2] = v.z; } m.geometry.setAttribute("suave", new T.BufferAttribute(s, 3)); o.add(new T.Mesh(m.geometry, mo)); });
    Graf.S.plana = false; P.echadas = [torso, cabeza, P.bi, P.bd, P.pi, P.pd].map(o => { const a = o.children[0], m = new T.Mesh(a.geometry, Graf.matPersona()); a.layers.enable(2); m.renderOrder = -5; m.frustumCulled = false; m.onBeforeRender = () => { m.material.uniforms.uS.value = P.suelo; m.material.uniformsNeedUpdate = true; }; o.add(m); return m; });
    const so = new T.Mesh(new T.CircleGeometry(.55, 16), new T.MeshBasicMaterial({ color: 0x3a4468, transparent: true, opacity: .38, depthWrite: false, fog: false })); so.rotation.x = -Math.PI / 2; P.sombra = so;
    const v = volantin(); v.position.y = 3.25; g.add(v); P.volantin = v; v.visible = false;
    P.mano = new T.Group(); P.mano.position.set(.13, -.55, -.04); P.mano.scale.setScalar(1.3); P.bd.add(P.mano);
    P.animar = (t, vel, aire, plan, arma, mira) => { P.suelo = P.sombra.position.y - .04; { const o = Graf.U.uOjo.value, q = P.g.position, e = Graf.U.uSmR.value.w > .5 && P.sombra.visible && Math.hypot(q.x - o.x, q.z - o.z) < (Graf.S.fino ? 60 : 32); for (const m of P.echadas) m.visible = e; P.sombra.material.opacity = e ? .22 : .38; } const w = t * 11.5, a = Math.min(1, vel / 8), s = Math.sin(w) * a, sube = plan || aire; P.volantin.visible = plan; if (plan) { P.bi.rotation.set(Math.PI - .1, 0, .12); P.bd.rotation.set(Math.PI - .1, 0, -.12); P.pi.rotation.x = .35 + Math.sin(t * 3) * .12; P.pd.rotation.x = .2 - Math.sin(t * 3) * .12; P.cuerpo.rotation.x = -.18; P.volantin.rotation.z = Math.sin(t * 1.7) * .07; } else { P.pi.rotation.x = aire ? .7 : s * 1.05; P.pd.rotation.x = aire ? -.35 : -s * 1.05; P.bi.rotation.set(aire ? -2.2 : -s * 1.1, 0, -.1); P.bd.rotation.set(aire ? -2.2 : s * 1.1, 0, .1); P.cuerpo.rotation.x = -.13 * a; } P.cuerpo.position.y = sube ? 0 : Math.abs(Math.cos(w)) * .09 * a + (1 - a) * Math.sin(t * 2.4) * .012; P.cabeza.rotation.x = .08 * a; if (arma && !plan) { const m = Math.max(-.7, Math.min(.9, mira || 0)); P.bd.rotation.set(1.5 - m, 0, -.12); P.bi.rotation.set(1.35 - m, 0, .55); P.cabeza.rotation.x = -m * .5; } };
    return P;
  }

  // volantin: el planeador de esta isla de barrio
  function volantin() {
    const v = new T.Group(), L = new Malla(), A = [0, .5, -2.5], B = [2.9, .15, 0], C = [0, .3, 2.5], D = [-2.9, .15, 0], O = [0, 1, 0]; L.tri(A, B, O, rgb("#e2574c"), [.2, .9, -.2]); L.tri(B, C, O, rgb("#fff4dc"), [.2, .9, .2]); L.tri(C, D, O, rgb("#2aa8b8"), [-.2, .9, .2]); L.tri(D, A, O, rgb("#ffc93a"), [-.2, .9, -.2]);
    const pal = rgb("#8a5c3a"); L.caja(0, .55, 0, 5.4, .07, .07, 0, pal); L.caja(0, .5, 0, .07, .07, 4.8, 0, pal); for (let i = 0; i < 6; i++) L.caja((i % 2 ? .12 : -.12), .1 - i * .16, 2.8 + i * .42, .42, .06, .3, i, rgb(i % 2 ? "#e2574c" : "#fff4dc"));
    [[-.46, -1], [.46, 1]].forEach(q => { L.caja(q[0], -1.5, 0, .035, 2, .035, 0, rgb("#fff8e6")); }); v.add(new T.Mesh(L.geo(), Real.G.on ? Real.mat({ gente: true }) : Graf.pintar(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), { hojas: 0 }))); return v;
  }

  // muro de camanchaca
  function muro() {
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 96, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, r: { value: 100 }, a0: { value: 1 } },
      vertexShader: "varying vec2 u; varying float z; void main(){ u=uv; vec4 q=modelViewMatrix*vec4(position,1.0); z=-q.z; gl_Position=projectionMatrix*q; }",
      fragmentShader: "varying vec2 u; varying float z; uniform float t,r; uniform float a0; void main(){ float a=abs(u.x-0.5)*6.2832*max(r,8.0), y=u.y*170.0; float n=sin(a*0.045+t*0.35+sin(y*0.05-t*0.5)*1.4)*0.5+sin(a*0.11-t*0.22+y*0.07)*0.3+sin(y*0.16+t*0.9+sin(a*0.03)*2.0)*0.2; n*=smoothstep(1600.0,250.0,z); float alfa=mix(mix(0.96,0.5,smoothstep(300.0,1800.0,z)),0.0,smoothstep(0.12,1.0,u.y+n*0.10)); alfa*=0.88+0.2*n; alfa+=0.5*smoothstep(0.03,0.0,u.y); vec3 c=mix(" + (Real.G.on ? "vec3(0.60,0.63,0.67),vec3(0.90,0.91,0.92)" : "vec3(0.52,0.53,0.84),vec3(0.95,0.95,1.0)") + ",clamp(n*0.5+0.5,0.0,1.0)); alfa*=smoothstep(0.5,7.0,z); gl_FragColor=vec4(c,clamp(alfa,0.0,0.94)*a0); }" }));
    m.frustumCulled = false; m.renderOrder = 50; return m; }

  return { crear, personaje, olvidar, muro, azar, dentro, distSeg, area, centro, Malla, rgb, esfera, COL: COLC };
})();
if (typeof module !== "undefined") module.exports = Mundo;
