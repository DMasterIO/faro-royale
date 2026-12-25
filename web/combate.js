/* Faro Royale: armas, objetos y rivales. Los rivales los maneja el juego; no hay otras personas conectadas. */
var Combate = (function () {
  "use strict";
  const T = THREE, M = Mundo;
  // dano, tiros por segundo, cargador, recarga (s), dispersion, alcance (m)
  const ARMAS = {
    chala: { n: "Chala", d: 20, c: 1.7, m: 0, r: 0, e: .01, a: 15, tipo: "chala" },
    chicharra: { n: "Chicharra", d: 17, c: 4.2, m: 14, r: 1.2, e: .013, a: 95 },
    pampilla: { n: "Metralla Pampilla", d: 11, c: 9, m: 30, r: 1.9, e: .027, a: 85, auto: true },
    copao: { n: "Trueno Copao", d: 10, c: 1.1, m: 5, r: 2.3, e: .075, a: 30, p: 8 },
    ojo: { n: "Ojo del Faro", d: 78, c: .8, m: 4, r: 2.5, e: .03, ea: .0015, a: 320, zoom: .34 },
    papayas: { n: "Lanzapapayas", d: 72, c: .8, m: 3, r: 2.7, e: .012, a: 120, tipo: "papaya" }
  };
  const GRADO = [{ n: "", k: 1, c: "#9fc4d0" }, { n: "buena", k: 1.15, c: "#f2a93b" }, { n: "maestra", k: 1.3, c: "#e2574c" }];
  const DIF = { facil: { p: .26, d: .5, re: 1.1, j: 1 }, normal: { p: .42, d: .68, re: .75, j: 2 }, dificil: { p: .58, d: .95, re: .45, j: 4 } };
  const NOMBRES = "Chungungo,Papayero,La Vaguada,Tío Mote,Camanchaco,Doña Paltita,El Copao,Rucio Playero,Pisco Suelto,Ñato Veloz,Lola Marea,Cochayuyo,El Totorero,Reina del Tongoy,Pelao Surfista,Gaviotín,Machas Alaparme,Kike Churrasca,La Merluza,Don Empanada,Volantinera,Chicha Fresca,El Alfajor,Paya Loca,Lobo de Mar,Tía Humita,Zorro Culpeo,Mote con Huesillo,La Pampillera".split(",");
  const N = 29, CURVA = [30, 25, 18, 12, 8, 5, 3, 1];
  const rgb = M.rgb;

  // ---------- modelos ----------
  let geos = {}, mat = null; const matG = () => mat = mat || (Real.G.on ? Real.mat({ gente: true }) : new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  function olvidar() { Object.values(geos).forEach(g => g.dispose()); geos = {}; if (mat) mat.dispose(); mat = null; }
  function modelo(t) {
    if (!geos[t]) { const L = new M.Malla(), k = h => rgb(h), osc = k("#2f3550"), c = (x, y, z, a, b, d, q) => L.caja(x, y, z, a, b, d, 0, k(q)); // apunta hacia -y (el brazo levantado la deja mirando al frente)
      const f = { // se arman mirando a -z y luego se giran
        chala: () => { c(0, 0, -.2, .2, .07, .52, "#c98a4a"); c(0, .06, -.3, .22, .05, .1, "#d43f2c"); c(0, .06, -.12, .22, .05, .07, "#d43f2c"); },
        chicharra: () => { c(0, 0, -.22, .13, .17, .5, "#2aa8b8"); c(0, .16, -.2, .07, .05, .34, "#fff4dc"); c(0, -.2, .0, .11, .24, .14, "#2f3550"); c(0, .02, -.52, .08, .09, .14, "#2f3550"); },
        pampilla: () => { c(0, 0, -.3, .15, .2, .72, "#d43f2c"); c(0, .19, -.3, .08, .06, .5, "#fff4dc"); c(0, -.26, -.28, .1, .3, .16, "#ffc93a"); c(0, -.2, .02, .1, .24, .13, "#2f3550"); c(0, .03, -.82, .08, .1, .34, "#2f3550"); c(0, -.02, .22, .1, .16, .28, "#2f3550"); },
        copao: () => { c(0, 0, -.2, .16, .18, .5, "#8a5c3a"); c(-.05, .06, -.72, .09, .1, .62, "#5cb04a"); c(.05, .06, -.72, .09, .1, .62, "#4a9e57"); c(0, -.06, .2, .12, .2, .34, "#8a5c3a"); },
        ojo: () => { c(0, 0, -.25, .13, .16, .66, "#fff0c9"); c(0, .04, -.95, .07, .08, .8, "#d43f2c"); c(0, .2, -.25, .11, .12, .38, "#2f3550"); c(0, -.06, .24, .11, .2, .36, "#8a5c3a"); c(0, -.18, .0, .09, .2, .12, "#2f3550"); },
        papayas: () => { L.caja(0, -.04, -.4, .3, .3, .95, 0, k("#5b8def")); L.caja(0, -.07, -.9, .36, .36, .16, 0, k("#ffc93a")); L.bola(0, .1, -.98, .13, .13, .13, k("#ff8a3a"), 1); c(0, -.24, -.1, .1, .24, .13, "#2f3550"); }
      }; (f[t] || f.chicharra)(); void osc; geos[t] = L.geo(); }
    return new T.Mesh(geos[t], matG()); }
  function objeto(t) {
    if (ARMAS[t]) { const m = modelo(t); m.scale.setScalar(1.5); return m; }
    if (!geos[t]) { const L = new M.Malla(), k = rgb;
      if (t === "cura") { L.cono(0, 0, 0, .2, .22, .42, 10, k("#ff9a3c"), true); L.cono(0, .42, 0, .23, .23, .1, 10, k("#fff4dc"), true); L.caja(0, .12, -.2, .2, .18, .06, 0, k("#fff4dc")); }
      else if (t === "escudo") { L.cono(0, 0, 0, .3, .3, .1, 12, k("#8fb04a"), true); L.cono(0, .1, 0, .24, .12, .3, 12, k("#c9d36a"), true); L.cono(0, .4, 0, .1, .02, .16, 8, k("#2aa8b8")); }
      else if (t === "balas") { L.caja(0, 0, 0, .46, .26, .3, 0, k("#4b6b3c"), k("#6f9455")); L.caja(0, .26, 0, .3, .06, .16, 0, k("#ffc93a")); }
      else { L.caja(0, 0, 0, 1.25, .62, .8, 0, k("#2aa8b8"), k("#1d7f8c")); L.caja(0, .62, 0, 1.33, .26, .88, 0, k("#fff0c9"), k("#ffe3a3")); [-.45, .45].forEach(x => L.caja(x, 0, 0, .13, .9, .92, 0, k("#d43f2c"))); L.caja(0, .5, -.44, .24, .26, .1, 0, k("#ffc93a")); }
      geos[t] = L.geo(); }
    return new T.Mesh(geos[t], matG()); }
  const nuevaArma = (t, g) => ({ t, g: g || 0, b: ARMAS[t].m, r: ARMAS[t].m * 2 });
  const nombreArma = a => ARMAS[a.t].n + (GRADO[a.g].n ? " " + GRADO[a.g].n : "");

  function crear(o) { // o: {mundo, mapa, E, escena, sonar(q, d), avisar, numero(x,y,z,n,c), historia(t), alMorir(txt), alGanar()}
    const { mundo, mapa, E } = o, R = Math.random, g = new T.Group(); o.escena.add(g);
    let act = false, dif = DIF.normal, bots = [], cajas = [], items = [], tiros = [], papas = [], zona = null, tCaza = 0, tRit = 0, tLoot = 0, reloj = 0, gracia = 0, id = 1, pelea = 0;
    const cuerpos = new Map(), vItems = new Map();
    const elegir = a => a[Math.floor(R() * a.length)];

    // ---------- efectos ----------
    const pt = new T.BoxGeometry(1, 1, 1), trazas = [], motas = []; pt.translate(0, 0, .5);
    for (let i = 0; i < 36; i++) { const m = new T.Mesh(pt, new T.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, depthWrite: false, fog: false })); m.visible = false; g.add(m); trazas.push({ m, t: 0 }); }
    const bol = new T.IcosahedronGeometry(1, 1); for (let i = 0; i < 90; i++) { const m = new T.Mesh(bol, new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; g.add(m); motas.push({ m, t: 0 }); }
    let iT = 0, iM = 0; const v1 = new T.Vector3();
    function traza(a, b, c, gr) { const q = trazas[iT = (iT + 1) % trazas.length], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < .5) return; q.m.position.set(a[0], a[1], a[2]); q.m.scale.set(gr || .05, gr || .05, l); q.m.lookAt(v1.set(b[0], b[1], b[2])); q.m.material.color.set(c || "#fff2a8"); q.m.visible = true; q.t = q.T = .09; }
    function mota(x, y, z, c, r, vx, vy, vz, vida, gv, cr) { const q = motas[iM = (iM + 1) % motas.length]; q.m.position.set(x, y, z); q.m.material.color.set(c); Object.assign(q, { r, vx, vy, vz, t: vida, T: vida, gv: gv || 0, cr: cr || 0 }); q.m.visible = true; q.m.scale.setScalar(r); }
    const moja = (x, y, z) => y < .35 && y > -.3 && mundo.hondo(x, z) < -.02;
    const polvo = (x, y, z, c, n) => { if (o.agua && moja(x, y, z)) { o.agua.salpicar(x, z, .45); return; } for (let i = 0; i < (n || 3); i++) mota(x, y, z, c, .07 + R() * .08, (R() - .5) * 3, 1 + R() * 2.4, (R() - .5) * 3, .35, 7); };
    const fiesta = (x, y, z) => { for (let i = 0; i < 16; i++) mota(x, y + 1 + R(), z, elegir(["#ffc93a", "#e2574c", "#2aa8b8", "#fff4dc", "#8bc34a"]), .1 + R() * .1, (R() - .5) * 7, 2 + R() * 5, (R() - .5) * 7, .9, 11); mota(x, y + 1.1, z, "#ffffff", .5, 0, .5, 0, .3, 0, 5); };
    const estallar = (x, y, z) => { if (o.agua && moja(x, Math.min(y, .3), z)) { for (let i = 0; i < 3; i++) o.agua.salpicar(x + (R() - .5) * 2, z + (R() - .5) * 2, 2); o.sonar("agua", Math.hypot(x - E.x, z - E.z), 1); } mota(x, y, z, "#ffb03a", .7, 0, 0, 0, .34, 0, 13); mota(x, y, z, "#fff4dc", .4, 0, 0, 0, .22, 0, 11); for (let i = 0; i < 12; i++) mota(x, y + .3, z, i % 2 ? "#ff8a3a" : "#2b2b33", .13, (R() - .5) * 13, 3 + R() * 6, (R() - .5) * 13, .7, 14); };
    function efectos(dt) { for (const q of trazas) if (q.t > 0) { q.t -= dt; q.m.material.opacity = Math.max(0, q.t / q.T) * .9; if (q.t <= 0) q.m.visible = false; } for (const q of motas) if (q.t > 0) { q.t -= dt; q.vy -= q.gv * dt; q.m.position.x += q.vx * dt; q.m.position.y = Math.max(.05, q.m.position.y + q.vy * dt); q.m.position.z += q.vz * dt; q.r += q.cr * dt; q.m.scale.setScalar(q.r); q.m.material.opacity = Math.max(0, q.t / q.T); if (q.t <= 0) q.m.visible = false; } }

    // ---------- objetos en el suelo ----------
    const libre = (x, z, m) => mundo.libre(x, z, m === undefined ? .9 : m) && x > mundo.costaX(z) + 4;
    function buscar(x, z, r0, r1, m) { for (let i = 0; i < 60; i++) { const a = R() * 6.283, d = r0 + R() * (r1 - r0), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (libre(X, Z, m)) return [X, Z]; } return null; }
    function botinArma(mejor) { const t = elegir(["chicharra", "chicharra", "pampilla", "pampilla", "copao", "copao", "ojo", "papayas"]), q = R() + (mejor || 0); return nuevaArma(t, q > .9 ? 2 : q > .6 ? 1 : 0); }
    const soltar = (tipo, x, z, y, a) => { items.push({ id: id++, tipo, x, z, y: y || 0, a, n: 0 }); };
    function repartir() {
      cajas = []; items = []; const pon = (x, z) => { if (cajas.some(c => Math.abs(c.x - x) < 14 && Math.abs(c.z - z) < 14)) return; cajas.push({ id: id++, x, z, g: Math.floor(R() * 4) * Math.PI / 2 }); };
      const ed = mundo.edif; for (let i = 0; i < 900 && cajas.length < 300; i++) { const e = elegir(ed), q = e.p[0], s = buscar(q[0], q[1], 2, 12, .9); if (s) pon(s[0], s[1]); }
      for (const s of mapa.sectores) for (let i = 0; i < 9; i++) { const q = buscar(s.c0[0], s.c0[1], 5, 260, .9); if (q) pon(q[0], q[1]); }
      for (let i = 0; i < 260; i++) { const e = elegir(ed), s = buscar(e.p[0][0], e.p[0][1], 2, 22, .6); if (!s) continue; const k = R(); if (k < .45) soltar(k < .3 ? "arma" : "balas", s[0], s[1], 0, k < .3 ? botinArma() : null); else soltar(k < .75 ? "cura" : "escudo", s[0], s[1]); } }
    function cercaDelJugador() { // siempre hay con que partir donde uno cae
      for (let i = 0; i < 3; i++) { const s = buscar(E.x, E.z, 9 + i * 7, 20 + i * 12, .9); if (s) cajas.push({ id: id++, x: s[0], z: s[1], g: 0 }); }
      const s = buscar(E.x, E.z, 4, 10, .7); if (s) soltar("arma", s[0], s[1], 0, nuevaArma("chicharra")); }
    function abrir(c) { c.ab = true; const y = 0, q = () => buscar(c.x, c.z, 1.1, 2.2, .35) || [c.x, c.z]; let s = q(); soltar("arma", s[0], s[1], y, botinArma(.12)); s = q(); soltar("balas", s[0], s[1], y); s = q(); soltar(R() < .5 ? "cura" : "escudo", s[0], s[1], y); }
    function tomar(it) { // devuelve true si lo recogio
      if (it.tipo === "arma") { const igual = E.inv.findIndex((a, i) => i && a && a.t === it.a.t); if (igual > 0) { const a = E.inv[igual]; if (it.a.g > a.g) { a.g = it.a.g; o.avisar(nombreArma(a)); } a.r = Math.min(ARMAS[a.t].m * 6, a.r + it.a.b + it.a.r); return true; } const h = E.inv.indexOf(null); if (h < 0) return false; E.inv[h] = it.a; if (E.sel === 0) sacar(h); o.avisar(nombreArma(it.a)); return true; }
      if (it.tipo === "balas") { const l = E.inv.filter((a, i) => i && a); if (!l.length || l.every(a => a.r >= ARMAS[a.t].m * 6)) return false; l.forEach(a => { a.r = Math.min(ARMAS[a.t].m * 6, a.r + Math.ceil(ARMAS[a.t].m * 1.3)); }); return true; }
      const k = it.tipo === "escudo" ? "escudo_n" : "cura"; if (E[k] >= 5) return false; E[k]++; return true; }
    function cambiar() { const it = E.oferta && items.find(i => i.id === E.oferta); if (!it || E.sel === 0) return; const v = E.inv[E.sel]; E.inv[E.sel] = it.a; items.splice(items.indexOf(it), 1); soltar("arma", it.x, it.z, it.y, v); items[items.length - 1].n = 1.2; E.recarga = 0; ponerArma(); o.sonar("toma"); }
    function botin(dt) {
      E.oferta = 0; for (const c of cajas) if (!c.ab && Math.abs(c.x - E.x) < 2 && Math.abs(c.z - E.z) < 2 && Math.hypot(c.x - E.x, c.z - E.z) < 1.9 && E.y < 1.6) { abrir(c); o.sonar("caja"); }
      for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; it.n = Math.max(0, it.n - dt); const dx = it.x - E.x, dz = it.z - E.z; if (Math.abs(dx) > 2 || Math.abs(dz) > 2 || Math.hypot(dx, dz) > 1.55 || Math.abs(it.y - E.y) > 2 || it.n > 0) continue; if (tomar(it)) { items.splice(i, 1); o.sonar("toma"); } else if (it.tipo === "arma") E.oferta = it.id; }
      if ((tLoot -= dt) > 0) return; tLoot = .3; const ve = new Set(), D = 85; // dibuja solo lo cercano
      const dib = (it, t, c) => { const d = Math.max(Math.abs(it.x - E.x), Math.abs(it.z - E.z)); if (d > D) return; ve.add(it.id); let q = vItems.get(it.id); if (q && q.ab !== !!it.ab) { g.remove(q.g); q = null; } if (!q) { q = { g: new T.Group(), ab: !!it.ab }; const m = objeto(t); q.g.add(m); if (t === "caja") { q.g.rotation.y = it.g; if (it.ab) m.scale.set(1, .45, 1); } else { q.m = m; m.position.y = .55; const a = new T.Mesh(aro, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, depthWrite: false })); a.rotation.x = -Math.PI / 2; a.position.y = .05; q.g.add(a); q.a = a; } q.g.position.set(it.x, it.y || 0, it.z); g.add(q.g); vItems.set(it.id, q); } };
      cajas.forEach(c => dib(c, "caja")); items.forEach(i => dib(i, i.tipo === "arma" ? i.a.t : i.tipo, i.tipo === "arma" ? GRADO[i.a.g].c : i.tipo === "cura" ? "#8bc34a" : i.tipo === "escudo" ? "#5b8def" : "#fff4dc"));
      vItems.forEach((q, k) => { if (!ve.has(k)) { g.remove(q.g); if (q.a) q.a.material.dispose(); vItems.delete(k); } }); }
    const aro = new T.CircleGeometry(.62, 14);

    // ---------- arma del jugador ----------
    let malla = null; const arma = () => E.inv[E.sel] || E.inv[0];
    function vestir(p, t) { while (p.mano.children.length) p.mano.remove(p.mano.children[0]); if (!t) return; const m = modelo(t); m.rotation.x = -Math.PI / 2; p.mano.add(m); }
    function ponerArma() { malla = arma().t; vestir(o.per, malla); }
    function sacar(i) { if (!E.inv[i] || i === E.sel) return; E.sel = i; E.recarga = 0; E.cad = Math.max(E.cad, .25); E.curando = 0; ponerArma(); o.sonar("clic"); }
    function rotar(d) { for (let k = 1; k < 5; k++) { const i = (E.sel + d * k + 20) % 4; if (E.inv[i]) { sacar(i); return; } } }
    function recargar() { const a = arma(), A = ARMAS[a.t]; if (!A.m || a.b >= A.m || a.r <= 0 || E.recarga > 0) return; E.recarga = A.r; E.curando = 0; o.sonar("recarga"); }
    function curar() { if (E.curando > 0 || E.plan) return; const q = E.cura > 0 && E.vida < 100 && (E.vida < 70 || E.escudo >= 100 || !E.escudos()) ? "cura" : E.escudo_n > 0 && E.escudo < 100 ? "escudo" : E.cura > 0 && E.vida < 100 ? "cura" : ""; if (!q) return; E.quecura = q; E.curando = 1.9; E.recarga = 0; o.sonar("clic"); }

    // rayo contra personajes: cilindros
    function golpea(ox, oy, oz, dx, dy, dz, max, menos, gr) { let t = max, q = null; const A = dx * dx + dz * dz; for (const b of bots) { if (!b.v || b === menos || !b.cerca) continue; const fx = ox - b.x, fz = oz - b.z, B = fx * dx + fz * dz, C = fx * fx + fz * fz - Math.pow(.5 + (gr || 0), 2), D = B * B - A * C; if (D < 0 || A < 1e-9) continue; const u = Math.max(0, (-B - Math.sqrt(D)) / A), y = oy + dy * u; if (u < t && y > b.y - .1 && y < b.y + 2.45 && B < 0) { t = u; q = b; } } return q ? { t, b: q, y: oy + dy * t } : null; }
    function frente() { const cp = Math.cos(E.pit); return [Math.sin(E.yaw) * cp, -Math.sin(E.pit), -Math.cos(E.yaw) * cp]; }
    function puntoMira(max) { const c = o.cam.position, d = frente(), s = E.dist * .95, x = c.x + d[0] * s, y = c.y + d[1] * s, z = c.z + d[2] * s; let t = y > 0 ? mundo.rayo(x, y, z, d[0], d[1], d[2], max) : max; const h = golpea(x, y, z, d[0], d[1], d[2], t, null, o.ayuda() ? .22 : 0); if (h) t = Math.max(.5, h.t + .3); return { p: [x + d[0] * t, y + d[1] * t, z + d[2] * t], h }; }
    const boca = () => { const s = Math.sin(E.yaw), c = Math.cos(E.yaw); return [E.x + s * .75 + c * .42, E.y + 1.5, E.z - c * .75 + s * .42]; };
    function disparar() {
      const a = arma(), A = ARMAS[a.t]; if (E.cad > 0 || E.recarga > 0 || E.curando > 0 || E.plan) return false; if (A.m && a.b <= 0) { if (a.r > 0) recargar(); else if (E.seco <= 0) { E.seco = 1; o.sonar("seco"); o.avisar("Sin balas"); } return false; }
      E.cad = 1 / A.c; E.apunto = 1.4; if (A.m) a.b--; const pm = puntoMira(A.a), b = boca(), mov = Math.min(1, E.vel / 11), ze = E.zoom > .5; let D = [pm.p[0] - b[0], pm.p[1] - b[1], pm.p[2] - b[2]]; const l = Math.hypot(...D) || 1; D = D.map(v => v / l); o.sonar(a.t); ruido(E.x, E.z, 95);
      mota(b[0] + D[0] * .5, b[1] + D[1] * .5, b[2] + D[2] * .5, "#fff2a8", .16, 0, 0, 0, .06, 0, 3); E.pit = Math.max(-.5, E.pit - ({ copao: .035, ojo: .045, papayas: .03, pampilla: .006 }[a.t] || .01));
      const e = (ze ? A.ea || A.e * .55 : A.e) * (1 + mov * .7), k = GRADO[a.g].k;
      if (A.tipo === "papaya") { papas.push({ x: b[0], y: b[1], z: b[2], vx: D[0] * 34, vy: D[1] * 34 + 4.5, vz: D[2] * 34, d: A.d * k, de: 0, t: 4, m: null }); return true; }
      const n = A.p || 1, suma = new Map(); for (let i = 0; i < n; i++) { const q = D.map(v => v + (R() + R() - 1) * e), L = Math.hypot(...q), d = q.map(v => v / L), w = mundo.rayo(b[0], b[1], b[2], d[0], d[1], d[2], A.a), h = golpea(b[0], b[1], b[2], d[0], d[1], d[2], w, null, o.ayuda() ? .16 : .04), t = h ? h.t : w, f = [b[0] + d[0] * t, b[1] + d[1] * t, b[2] + d[2] * t]; if (A.tipo === "chala") chalas(b, f); else traza(b, f, GRADO[a.g].c, a.t === "ojo" ? .09 : .045); if (h) { const cab = h.y > h.b.y + 1.62, lej = Math.max(.45, 1 - Math.max(0, t - A.a * .45) / A.a), v = A.d * k * (cab ? 1.5 : 1) * lej, s = suma.get(h.b) || { d: 0, c: false }; s.d += v; s.c = s.c || cab; suma.set(h.b, s); polvo(f[0], f[1], f[2], "#fff4dc", 2); } else if (w < A.a - .1) polvo(f[0], f[1], f[2], "#d9c79a", n > 1 ? 1 : 3); }
      suma.forEach((s, q) => { danar(q, s.d, "tu", a.t); o.numero(q.x, q.y + 2.6, q.z, Math.round(s.d), s.c); E.marca = .16; E.marcaC = s.c; o.sonar(s.c ? "cabeza" : "acierto"); }); return true; }
    function chalas(a, b) { const m = modelo("chala"); m.scale.setScalar(1.4); g.add(m); tiros.push({ m, a, b, t: 0, T: Math.max(.08, Math.hypot(b[0] - a[0], b[2] - a[2]) / 38) }); }
    function proyectiles(dt) {
      for (let i = tiros.length - 1; i >= 0; i--) { const q = tiros[i]; q.t += dt; const k = Math.min(1, q.t / q.T); q.m.position.set(q.a[0] + (q.b[0] - q.a[0]) * k, q.a[1] + (q.b[1] - q.a[1]) * k + Math.sin(k * 3.14) * .4, q.a[2] + (q.b[2] - q.a[2]) * k); q.m.rotation.set(q.t * 14, q.t * 20, 0); if (k >= 1) { g.remove(q.m); tiros.splice(i, 1); } }
      for (let i = papas.length - 1; i >= 0; i--) { const q = papas[i]; if (!q.m) { q.m = new T.Mesh(bol, new T.MeshBasicMaterial({ color: 0xff8a3a })); q.m.scale.set(.2, .26, .2); g.add(q.m); } const v = Math.hypot(q.vx, q.vy, q.vz), l = v * dt, d = [q.vx / v, q.vy / v, q.vz / v], w = mundo.rayo(q.x, Math.max(.05, q.y), q.z, d[0], d[1], d[2], l), quien = q.de ? bots.find(b => b.id === q.de) : null, h = golpea(q.x, q.y, q.z, d[0], d[1], d[2], w, quien, .15); let ya = h || w < l - 1e-6; if (q.de && !ya && Math.hypot(q.x - E.x, q.y - E.y - 1.2, q.z - E.z) < 1.1) ya = true; const t = h ? h.t : w; q.x += d[0] * t; q.y += d[1] * t; q.z += d[2] * t; q.vy -= 12 * dt; q.t -= dt; q.m.position.set(q.x, q.y, q.z); q.m.rotation.x += dt * 9;
        if (ya || q.t <= 0) { g.remove(q.m); q.m.material.dispose(); papas.splice(i, 1); estallar(q.x, Math.max(.4, q.y), q.z); o.sonar("explota", Math.hypot(q.x - E.x, q.z - E.z)); ruido(q.x, q.z, 90); for (const b of bots) if (b.v && b.cerca) { const s = Math.hypot(b.x - q.x, b.y + 1 - q.y, b.z - q.z); if (s < 5.2) { const n = q.d * (1 - s / 7); danar(b, n, q.de || "tu", "papayas"); if (!q.de) { o.numero(b.x, b.y + 2.6, b.z, Math.round(n), false); E.marca = .16; o.sonar("acierto"); } } } const s = Math.hypot(E.x - q.x, E.y + 1 - q.y, E.z - q.z); if (s < 5.2) herir(q.d * (1 - s / 7) * (q.de ? dif.d : .45), q.de || "tu", "papayas", q.x, q.z); } } }

    // ---------- dano ----------
    function herir(n, de, conQue, x, z) { if (E.fuera_de_juego || !act || o.modo() === "fin") return; const s = Math.min(E.escudo, n); E.escudo -= s; E.vida -= n - s; if (conQue !== "niebla") { pelea = reloj; E.curando = 0; E.golpeado = .5; if (x !== undefined) E.golpeA = Math.atan2(x - E.x, -(z - E.z)); o.sonar("herido"); } if (E.vida <= 0) { E.vida = 0; const b = bots.find(q => q.id === de); if (b) { b.k++; o.historia(b.n + " te eliminó"); } fiesta(E.x, E.y, E.z); morir(b ? "Te eliminó " + b.n + " con " + ARMAS[conQue].n + "." : conQue === "niebla" ? "Te tragó la camanchaca." : "Te alcanzó tu propia papaya."); } }
    function morir(t) { E.puesto = vivos(); act = false; E.fuera_de_juego = true; o.alMorir(t); }
    function danar(b, n, de, conQue) { if (!b.v) return; const s = Math.min(b.es, n); b.es -= s; b.vida -= n - s; b.dol = .25; if (de === "tu") { pelea = reloj; if (!b.bl) { b.bl = "tu"; b.re = .35; } } b.asusta = 2; if (b.vida > 0) return; eliminar(b, de, conQue); }
    function eliminar(b, de, conQue) { b.v = false; b.puesto = vivos() + 1; const m = de === "tu" ? null : bots.find(q => q.id === de); if (m) m.k++; if (de === "tu") { E.bajas++; o.avisar("Eliminaste a " + b.n, vivos() > 1 ? "Quedan " + vivos() : ""); o.sonar("baja"); } o.historia((de === "tu" ? "Tú" : m ? m.n : "La camanchaca") + " › " + b.n, de === "tu"); if (b.cerca) { fiesta(b.x, b.y, b.z); if (b.a.t !== "chala") soltar("arma", b.x, b.z, b.y, Object.assign({}, b.a, { b: ARMAS[b.a.t].m, r: ARMAS[b.a.t].m })); const s = buscar(b.x, b.z, .8, 1.8, .3); if (s) soltar(R() < .5 ? "cura" : "balas", s[0], s[1], b.y); } guardarCuerpo(b); if (vivos() === 1 && !E.fuera_de_juego && act) { act = false; E.puesto = 1; o.alGanar(); } }
    const vivos = () => bots.reduce((n, b) => n + (b.v ? 1 : 0), 0) + (E.fuera_de_juego ? 0 : 1);

    // ---------- rivales ----------
    function poblar() {
      bots = []; const nm = NOMBRES.slice(), sec = mapa.sectores; for (let i = 0; i < N; i++) { let s; if (i < 5) s = buscar(E.x, E.z, 95 + i * 25, 210 + i * 45, .8); else { const q = elegir(sec); s = buscar(q.c0[0], q.c0[1], 0, 380, .8); } s = s || buscar(700, 900, 0, 900, .8) || [60, 40];
        bots.push({ id: id++, n: nm.splice(Math.floor(R() * nm.length), 1)[0], x: s[0], z: s[1], y: 0, vx: 0, vz: 0, cara: R() * 6, vida: 100, es: 0, a: { t: "chala", g: 0, b: 0 }, tA: 5 + R() * 16, cad: 0, rec: 0, v: true, ox: s[0], oz: s[1], bl: null, vis: false, re: 0, tv: R() * .3, st: R() < .5 ? 1 : -1, ts: 1, gi: 0, tg: 0, ta: 0, lx: s[0], lz: s[1], cu: 1 + Math.floor(R() * 2), tc: 0, k: 0, va: 1 + i % 5, vel: 0, dol: 0, asusta: 0, cerca: false }); } }
    const cuerpo = b => { let p = cuerpos.get(b.id); if (!p) { p = libres.find(q => q.va === b.va); if (p) libres.splice(libres.indexOf(p), 1); else { p = M.personaje(b.va); p.va = b.va; } p.arma = ""; g.add(p.g); g.add(p.sombra); cuerpos.set(b.id, p); } return p; }, libres = [];
    function guardarCuerpo(b) { const p = cuerpos.get(b.id); if (!p) return; g.remove(p.g); g.remove(p.sombra); cuerpos.delete(b.id); libres.push(p); }
    function ruido(x, z, r) { for (const b of bots) if (b.v && b.cerca && !b.bl) { const d = Math.hypot(b.x - x, b.z - z); if (d < r && R() < .7) { b.ox = x + (R() - .5) * 26; b.oz = z + (R() - .5) * 26; } } }
    function ve(b, x, y, z) { const ax = b.x, ay = b.y + 1.9, az = b.z, dx = x - ax, dy = y - ay, dz = z - az, l = Math.hypot(dx, dy, dz) || 1; return mundo.rayo(ax, ay, az, dx / l, dy / l, dz / l, l, true) >= l - .25; }
    const blanco = b => b.bl === "tu" ? (E.fuera_de_juego ? null : { x: E.x, y: E.y, z: E.z, vel: E.vel }) : b.bl ? bots.find(q => q.id === b.bl && q.v && q.cerca) : null;
    function pensar(b) { // que ve y a donde quiere ir
      let mejor = 78, q = null; const mira = (x, y, z, idq, ex) => { const d = Math.hypot(x - b.x, z - b.z); if (d >= mejor) return; let an = Math.atan2(-(x - b.x), -(z - b.z)) - b.cara; an = Math.abs(Math.atan2(Math.sin(an), Math.cos(an))); if (an > 1.35 && d > 14 && b.asusta <= 0) return; if (!ve(b, x, y + ex, z)) return; mejor = d; q = idq; };
      if (!E.plan && gracia <= 0 && !E.fuera_de_juego) mira(E.x, E.y, E.z, "tu", 1.5); for (const c of bots) if (c !== b && c.v && c.cerca) mira(c.x, c.y, c.z, c.id, 1.5);
      if (q) { if (b.bl !== q || !b.vis) b.re = Math.max(b.re, dif.re * (.6 + R() * .8)); b.bl = q; b.vis = true; const t = blanco(b); if (t) { b.ux = t.x; b.uz = t.z; } } else { if (b.vis) { b.ox = b.ux; b.oz = b.uz; } b.vis = false; if (R() < .1) b.bl = null; }
      const fuera = zona && Math.hypot(b.x - zona.x, b.z - zona.z) > zona.r - 6, lejos = zona && Math.hypot(b.x - zona.sx, b.z - zona.sz) > zona.sr; b.huye = fuera; if (fuera || !b.vis && (Math.hypot(b.ox - b.x, b.oz - b.z) < 4 || lejos && Math.hypot(b.ox - zona.sx, b.oz - zona.sz) > zona.sr)) destino(b, fuera || lejos); }
    function destino(b, z) { let s = null; if (z && zona) s = buscar(zona.sx, zona.sz, 0, Math.max(6, zona.sr * .8), .7); else s = buscar(b.x, b.z, 25, 90, .7); if (s) { b.ox = s[0]; b.oz = s[1]; } }
    function armar(b) { const f = zona ? zona.f : 0; b.a = botinArma(f * .06); b.a.r = 999; if (b.a.t === "papayas" && R() < .6) b.a = nuevaArma("pampilla", b.a.g); if (R() < .5 + f * .1) b.es = Math.min(100, b.es + 50); }
    const turno = b => { let n = 0; for (const c of bots) { if (c === b) return n < dif.j; if (c.v && c.cerca && c.vis && c.bl === "tu") n++; } return true; }; // no todos le aciertan a la vez
    function pelear(b, dt) {
      const t = blanco(b), A = ARMAS[b.a.t]; if (!t || !b.vis) return; const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz) || 1, q = Math.atan2(-dx, -dz); let an = q - b.cara; an = Math.atan2(Math.sin(an), Math.cos(an)); b.cara += an * Math.min(1, dt * 7); b.inc = Math.atan2(b.y + 1.5 - (t.y + 1.3), d); b.re -= dt; if (b.re > 0 || b.cad > 0 || b.rec > 0 || b.tc > 0 || Math.abs(an) > .45 || d > A.a * 1.05) return;
      b.cad = 1 / A.c * (A.auto ? 1.25 : 1.5 + R() * .7); if (A.auto && R() < .14) b.cad += .7; if (A.m && --b.a.b <= 0) { b.rec = A.r * 1.2; b.a.b = A.m; }
      const tu = b.bl === "tu", ex = [b.x + dx / d * .8, b.y + 1.5, b.z + dz / d * .8], dj = Math.hypot(b.x - E.x, b.z - E.z); o.sonar(b.a.t, dj);
      if (A.tipo === "papaya") { const v = 34, tv = d / v; papas.push({ x: ex[0], y: ex[1], z: ex[2], vx: dx / d * v + (R() - .5) * 3, vy: 6 * tv + (t.y + .6 - ex[1]) / Math.max(.2, tv), vz: dz / d * v + (R() - .5) * 3, d: A.d, de: b.id, t: 4 }); return; }
      const p = (tu ? dif.p * (turno(b) ? 1 : .3) : .42) * Math.max(.12, Math.min(1.15, 1.35 - d / (A.a * .85))) * (t.vel > 8 ? .72 : 1) * (tu && E.aire ? .75 : 1), ac = R() < p, al = ac ? 1.3 : 1 + R() * 1.6, la = ac ? 0 : (R() < .5 ? -1 : 1) * (.7 + R() * 1.3), f = [t.x - dz / d * la, t.y + al, t.z + dx / d * la], D = [f[0] - ex[0], f[1] - ex[1], f[2] - ex[2]], l = Math.hypot(...D) || 1, w = mundo.rayo(ex[0], ex[1], ex[2], D[0] / l, D[1] / l, D[2] / l, l + (ac ? 0 : 12)), da = ac && w >= l - .4; if (A.tipo === "chala") chalas(ex, f); else traza(ex, [ex[0] + D[0] / l * w, ex[1] + D[1] / l * w, ex[2] + D[2] / l * w], "#ffd9a0"); mota(ex[0], ex[1], ex[2], "#fff2a8", .16, 0, 0, 0, .06, 0, 3);
      if (da) { const n = A.d * (A.p ? A.p * Math.max(.2, 1 - d / 34) : 1) * GRADO[b.a.g].k * (tu ? dif.d : .8); if (tu) herir(n, b.id, b.a.t, b.x, b.z); else { const c = bots.find(q2 => q2.id === b.bl); if (c) { danar(c, n, b.id, b.a.t); if (c.v && !c.bl) { c.bl = b.id; c.asusta = 2; } } } } else { if (tu && dj < 60 && R() < .3) o.sonar("silba"); if (o.agua && dj < 90 && w < l + 11.5) { const h = [ex[0] + D[0] / l * w, ex[1] + D[1] / l * w, ex[2] + D[2] / l * w]; if (moja(h[0], h[1], h[2])) o.agua.salpicar(h[0], h[2], .45); } } }
    function moverBot(b, dt) {
      const t = blanco(b), A = ARMAS[b.a.t]; let dx = b.ox - b.x, dz = b.oz - b.z, v = 6.3; if (b.huye) v = 8.4; else if (t && b.vis) { const ex = t.x - b.x, ez = t.z - b.z, d = Math.hypot(ex, ez) || 1, ide = { chala: 5, copao: 9, chicharra: 19, pampilla: 22, ojo: 48, papayas: 26 }[b.a.t], ap = b.vida < 35 ? -1 : d > ide * 1.25 ? 1 : d < ide * .6 ? -.8 : 0; if ((b.ts -= dt) <= 0) { b.ts = .7 + R() * 1.5; b.st = R() < .5 ? 1 : -1; } dx = ex / d * ap - ez / d * b.st * .9; dz = ez / d * ap + ex / d * b.st * .9; v = A.a < 40 && ap > 0 ? 7.4 : 4.4; }
      if (b.tc > 0) v = 1.5; let l = Math.hypot(dx, dz); if (l < .6 && !(t && b.vis)) { dx = dz = 0; v = 0; l = 1; } dx /= l || 1; dz /= l || 1; if (b.tg > 0) { b.tg -= dt; const s = Math.sin(b.gi), c = Math.cos(b.gi), x = dx * c - dz * s; dz = dx * s + dz * c; dx = x; }
      b.vx += (dx * v - b.vx) * Math.min(1, dt * 8); b.vz += (dz * v - b.vz) * Math.min(1, dt * 8); const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / .35)); for (let i = 0; i < n; i++) { b.x += b.vx * dt / n; b.z += b.vz * dt / n; mundo.chocar(b, .42, b.y, 1.8); } const cx = mundo.costaX(b.z); if (b.x < cx - 4) b.x = cx - 4; const L = mapa.meta.limites; b.x = Math.min(L[2] - 3, b.x); b.z = Math.max(L[1] + 3, Math.min(L[3] - 3, b.z)); b.vel = Math.hypot(b.vx, b.vz); if (!(t && b.vis) && b.vel > .5) { let an = Math.atan2(-b.vx, -b.vz) - b.cara; an = Math.atan2(Math.sin(an), Math.cos(an)); b.cara += an * Math.min(1, dt * 8); b.inc = 0; }
      if ((b.ta += dt) > .55) { const av = Math.hypot(b.x - b.lx, b.z - b.lz); b.lx = b.x; b.lz = b.z; b.ta = 0; if (v > 2 && av < v * .55 * .33) { b.at = (b.at || 0) + 1; b.gi = (R() < .5 ? -1 : 1) * (.9 + Math.min(1.4, b.at * .25)); b.tg = .7 + R() * .9 + b.at * .12; if (b.at > 7) { b.at = 0; destino(b, b.huye); } } else if (b.at) b.at = Math.max(0, b.at - .34); } }
    const RAD = 175;
    function cercano(b, dt) {
      b.y = mundo.hondo(b.x, b.z); if (o.agua) o.agua.pisar(b, b.vel || 0, b.vx, b.vz, dt); b.cad -= dt; b.rec -= dt; b.dol -= dt; b.asusta -= dt; if (b.a.t === "chala" && (b.tA -= dt) <= 0) armar(b); if ((b.tv -= dt) <= 0) { b.tv = .24 + R() * .1; pensar(b); if (!b.v) return; }
      if (b.tc > 0) { b.tc -= dt; if (b.tc <= 0) { b.vida = Math.min(100, b.vida + 50); b.cu--; } } else if (b.vida < 55 && b.cu > 0 && !b.vis) b.tc = 2.4;
      pelear(b, dt); if (!b.v) return; moverBot(b, dt); const p = cuerpo(b); if (p.arma !== b.a.t) { p.arma = b.a.t; vestir(p, b.a.t); } p.g.position.set(b.x, b.y, b.z); p.g.rotation.y = b.cara; p.sombra.position.set(b.x, .04, b.z); p.animar(reloj + b.id, b.vel, false, false, b.vis || b.a.t !== "chala" && b.asusta > 0, b.inc || 0); p.g.scale.setScalar(b.dol > 0 ? 1.06 : 1); }
    function lejano(b, dt) { // a la distancia solo avanza hacia donde le conviene
      b.tl = (b.tl || R()) - dt; if (b.tl > 0) return; b.tl += 1; if (b.a.t === "chala" && (b.tA -= 1) <= 0) armar(b); b.bl = null; b.vis = false; const z = zona, fz = z && Math.hypot(b.ox - z.sx, b.oz - z.sz) > z.sr; if (fz || Math.hypot(b.ox - b.x, b.oz - b.z) < 9) destino(b, !!fz); const dx = b.ox - b.x, dz = b.oz - b.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, z && Math.hypot(b.x - z.x, b.z - z.z) > z.r - 40 ? 11 : 6); b.x += dx / l * v; b.z += dz / l * v; if (b.vida < 100 && R() < .05) b.vida = Math.min(100, b.vida + 30); }
    function duelo(max) { // resuelve lejos del jugador las peleas que el no ve
      const l = bots.filter(b => b.v && !b.cerca); let par = null, d = max; for (let k = 0; k < 40 && l.length > 1; k++) { const a = elegir(l), b = elegir(l); if (a === b) continue; const q = Math.hypot(a.x - b.x, a.z - b.z); if (q < d) { d = q; par = [a, b]; } } if (par) { const [a, b] = R() < .5 ? par : [par[1], par[0]]; a.vida = Math.max(25, a.vida - R() * 50); eliminar(b, a.id, a.a.t); } }

    function paso(dt, z) {
      if (!E.inv) return; reloj += dt; zona = z; efectos(dt); proyectiles(dt); vItems.forEach(q => { if (q.m) { q.m.rotation.y = reloj * 1.6; q.m.position.y = .5 + Math.sin(reloj * 2.4) * .08; } });
      E.cad -= dt; E.seco -= dt; E.marca -= dt; E.golpeado -= dt; E.apunto -= dt; if (!act) { if (E.fuera_de_juego) bots.forEach(b => { if (b.v && b.cerca) cercano(b, dt); }); else if (o.pasea()) botin(dt); return; }
      if (!E.plan) { if (!E.toco) { E.toco = true; cercaDelJugador(); gracia = 7; } gracia -= dt; botin(dt); if (E.recarga > 0 && (E.recarga -= dt) <= 0) { const a = arma(), n = Math.min(ARMAS[a.t].m - a.b, a.r); a.b += n; a.r -= n; } if (E.curando > 0 && (E.curando -= dt) <= 0) { if (E.quecura === "cura") { E.cura--; E.vida = Math.min(100, E.vida + 50); } else { E.escudo_n--; E.escudo = Math.min(100, E.escudo + 50); } o.sonar("cura"); } }
      for (const b of bots) { if (!b.v) continue; const d = Math.hypot(b.x - E.x, b.z - E.z), c = d < (b.cerca ? RAD + 25 : RAD); if (c && !b.cerca) { if (!libre(b.x, b.z, .5)) { const s = buscar(b.x, b.z, 1, 25, .5); if (!s) continue; b.x = s[0]; b.z = s[1]; } b.vx = b.vz = 0; b.lx = b.x; b.lz = b.z; b.at = 0; b.cerca = true; } else if (!c && b.cerca) { b.cerca = false; guardarCuerpo(b); } if (z && Math.hypot(b.x - z.x, b.z - z.z) > z.r + 1) { b.vida -= o.danoZona() * dt * (b.cerca ? 1 : .8); if (b.vida <= 0) { eliminar(b, "zona", "niebla"); if (!act) return; continue; } } if (b.cerca) cercano(b, dt); else lejano(b, dt); if (!act) return; }
      if ((tRit -= dt) <= 0) { tRit = 2.5; const f = z ? Math.min(z.f, 7) : 0, me = CURVA[Math.min(f + 1, 7)], v = vivos(); if (v > me + 1 && R() < (v - me) * .055) duelo(v > me + 6 ? 1600 : 700); }
      if ((tCaza -= dt) <= 0) { tCaza = 16; if (gracia <= 0 && !bots.some(b => b.v && b.cerca)) { const l = bots.filter(b => b.v).sort((a, b) => Math.hypot(a.x - E.x, a.z - E.z) - Math.hypot(b.x - E.x, b.z - E.z)).slice(0, 2); l.forEach(b => { const d = Math.hypot(b.x - E.x, b.z - E.z); if (d > 420) { const s = buscar(E.x, E.z, 185, 300, .8); if (s) { b.x = s[0]; b.z = s[1]; } } b.ox = E.x + (R() - .5) * 60; b.oz = E.z + (R() - .5) * 60; }); } else if (reloj - pelea > 38 && gracia <= 0) { const l = bots.filter(b => b.v && b.cerca && !b.vis).sort((a, b) => Math.hypot(a.x - E.x, a.z - E.z) - Math.hypot(b.x - E.x, b.z - E.z))[0]; if (l) { l.ox = E.x + (R() - .5) * 24; l.oz = E.z + (R() - .5) * 24; } } else if (z && z.f >= 2) bots.forEach(b => { if (b.v && b.cerca && !b.vis && R() < .5) { b.ox = E.x + (R() - .5) * 40; b.oz = E.z + (R() - .5) * 40; } }); } }

    // ayuda para el dedo: acerca un poco la mira al rival y dice si conviene disparar
    function asistir(dt, tocando) { if (!act || E.plan) return false; const A = ARMAS[arma().t], c = o.cam.position; let q = null, mejor = .16; for (const b of bots) { if (!b.v || !b.cerca) continue; const dx = b.x - c.x, dy = b.y + 1.35 - c.y, dz = b.z - c.z, d = Math.hypot(dx, dz), dj = Math.hypot(b.x - E.x, b.z - E.z); if (dj > Math.min(A.a, 110)) continue; let an = Math.atan2(dx, -dz) - E.yaw; an = Math.atan2(Math.sin(an), Math.cos(an)); const pi = Math.atan2(-dy, d) - E.pit, s = Math.hypot(an, pi); if (s < mejor && ve(b, E.x, E.y + 1.6, E.z)) { mejor = s; q = { an, pi, d, dj }; } } if (!q) return false; if (tocando) { const k = Math.min(1, dt * 3.2); E.yaw += q.an * k; E.pit += q.pi * k; } const an2 = .75 / Math.max(3, q.dj); return Math.abs(q.an) < an2 && Math.abs(q.pi) < 1.3 / Math.max(3, q.dj); }

    function limpiar() { bots.forEach(guardarCuerpo); vItems.forEach(q => g.remove(q.g)); vItems.clear(); tiros.forEach(q => g.remove(q.m)); papas.forEach(q => q.m && g.remove(q.m)); tiros = []; papas = []; trazas.concat(motas).forEach(q => { q.t = 0; q.m.visible = false; }); bots = []; cajas = []; items = []; act = false; }
    const bolsillo = () => { Object.assign(E, { inv: [nuevaArma("chala"), null, null, null], sel: 0, cad: 0, recarga: 0, curando: 0, cura: 0, escudo_n: 0, escudo: 0, bajas: 0, marca: 0, golpeado: 0, apunto: 0, seco: 0, zoom: 0, toco: false, fuera_de_juego: false, puesto: 0, oferta: 0 }); E.escudos = () => E.escudo_n > 0; };
    function iniciar(d) { limpiar(); bolsillo(); dif = DIF[d] || DIF.normal; repartir(); poblar(); act = true; pelea = reloj; gracia = 7; tCaza = 25; tRit = 14; ponerArma(); }
    function pasear() { limpiar(); bolsillo(); ponerArma(); }
    const estado = () => ({ bots: bots.map(b => Object.assign({}, b, { cerca: false })), cajas, items, act, id, dif: Object.keys(DIF).find(k => DIF[k] === dif) });
    function recuperar(s) { limpiar(); bots = s.bots; cajas = s.cajas; items = s.items; act = s.act; id = s.id; dif = DIF[s.dif] || DIF.normal; E.escudos = () => E.escudo_n > 0; ponerArma(); }
    return { iniciar, pasear, limpiar, paso, disparar, recargar, curar, sacar, rotar, cambiar, asistir, herir, vivos, arma, estado, recuperar, bots: () => bots, cajas: () => cajas, items: () => items, oferta: () => { const i = E.oferta && items.find(q => q.id === E.oferta); return i ? nombreArma(i.a) : ""; }, activo: () => act, soltar };
  }
  return { olvidar, crear, ARMAS, GRADO, nombreArma, N };
})();
if (typeof module !== "undefined") module.exports = Combate;
