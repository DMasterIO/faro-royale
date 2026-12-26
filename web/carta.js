/* Faro Royale: dibujo del mapa en 2D (mapa completo, minimapa y brujula). */
var Carta = (function () {
  "use strict";
  const ESC = 0.75, MG = 80;
  const C = { mar: "#2aa6ba", mar2: "#1a93ab", tierra: "#dfe0a8", urbano: "#f1e6c4", arena: "#fae6ae", pasto: "#b9dc83", parque: "#9fd06a", humedal: "#a3c97c", agua: "#4cc3d4", estacionamiento: "#cfd2d8", cultivo: "#cbdd8c", tierraA: "#e6d3a0", cancha: "#8fd07c", plaza: "#f0dcb8" };
  function trazo(g, p, cerrar) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (cerrar) g.closePath(); }
  function base(mapa, mk) {
    const L = mapa.meta.limites, w = Math.round((L[2] - L[0] + 2 * MG) * ESC), h = Math.round((L[3] - L[1] + 2 * MG) * ESC), c = mk(w, h), g = c.getContext("2d");
    g.scale(ESC, ESC); g.translate(MG - L[0], MG - L[1]); g.lineJoin = g.lineCap = "round";
    const X = L[2] + MG, Z = L[3] + MG, z0 = L[1] - MG;
    g.fillStyle = C.mar2; g.fillRect(L[0] - MG, z0, X - L[0] + MG, Z - z0);
    const co = mapa.costa.filter(q => q[1] > z0 - 60 && q[1] < Z + 60);
    g.save(); g.strokeStyle = C.mar; g.lineWidth = 260; trazo(g, co); g.stroke(); g.strokeStyle = "#5cc9d2"; g.lineWidth = 70; trazo(g, co); g.stroke(); g.restore();
    g.fillStyle = C.tierra; trazo(g, co.concat([[X + 50, co[co.length - 1][1]], [X + 50, co[0][1]]]), true); g.fill();
    ["urbano", "tierra", "arena", "cultivo", "pasto", "humedal", "parque", "agua", "estacionamiento", "plaza", "cancha"].forEach(t => { g.fillStyle = C[t === "tierra" ? "tierraA" : t]; mapa.areas.forEach(a => { if (a.t === t) { trazo(g, a.p, true); g.fill(); } }); });
    const ord = [["paseo", "#dcb888", 0], ["servicio", "#d3cfc4", 0], ["ciclovia", "#e07a5e", 0], ["calle", "#ffffff", 2.4], ["avenida", "#ffd35c", 3.5], ["ruta", "#ff9d52", 4]];
    ord.forEach(o => { if (o[2]) mapa.vias.forEach(v => { if (v.k === o[0]) { g.strokeStyle = "#8c8266"; g.lineWidth = v.w + o[2]; trazo(g, v.p); g.stroke(); } }); });
    ord.forEach(o => mapa.vias.forEach(v => { if (v.k === o[0]) { g.strokeStyle = o[1]; g.lineWidth = Math.max(v.w, o[2] ? 6 : 2.2); trazo(g, v.p); g.stroke(); } }));
    mapa.edificios.forEach(e => { if (e.x === "cobertizo") return; g.fillStyle = "rgba(60,50,80,.22)"; const s = Math.min(9, e.h * .3); trazo(g, e.p.map(q => [q[0] + s, q[1] + s]), true); g.fill(); });
    mapa.edificios.forEach(e => { if (e.x === "cobertizo") return; g.fillStyle = e.k === "torre" || e.k === "bloque" ? "#f08a6a" : e.k === "comercio" ? "#6fb7d6" : e.r ? "#e2a06f" : "#e8c199"; trazo(g, e.p, true); g.fill(); });
    return { c, x: L[0] - MG, z: L[1] - MG, esc: ESC, w, h };
  }
  function pin(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.arc(0, -15, 9, Math.PI * .85, Math.PI * .15); g.lineTo(0, 0); g.closePath(); g.fillStyle = "#d43f2c"; g.strokeStyle = "#fff4d9"; g.lineWidth = 2.5; g.fill(); g.stroke(); g.beginPath(); g.arc(0, -16, 3.4, 0, 7); g.fillStyle = "#fff4d9"; g.fill(); g.restore(); }
  function flecha(g, x, y, r, s) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4.5); g.lineTo(-8, 9); g.closePath(); g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "#23203a"; g.stroke(); g.fillStyle = "#ffc93a"; g.fill(); g.restore(); }
  function faro(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.lineWidth = 3; g.strokeStyle = "#23203a"; const f = (c, q) => { trazo(g, q, true); g.stroke(); g.fillStyle = c; g.fill(); }; f("#fff0c9", [[-9, 4], [9, 4], [9, -1], [-9, -1]]); f("#fff0c9", [[-4, -1], [4, -1], [3, -18], [-3, -18]]); f("#d43f2c", [[-5, -18], [5, -18], [5, -22], [-5, -22]]); f("#d43f2c", [[-3, -22], [3, -22], [0, -28]]); g.restore(); }
  // e: {b, px(x), pz(z), k: pixeles por metro, w, h}
  function zonas(g, v, z, dp) {
    if (!z) return; const X = x => (x - v.x) * v.k + v.w / 2, Y = y => (y - v.z) * v.k + v.h / 2;
    g.save(); g.beginPath(); g.rect(0, 0, v.w, v.h); g.moveTo(X(z.x) + Math.max(0, z.r * v.k), Y(z.z)); g.arc(X(z.x), Y(z.z), Math.max(0, z.r * v.k), 0, 7, true); g.fillStyle = "rgba(92,90,158,.46)"; g.fill("evenodd"); g.beginPath(); g.arc(X(z.x), Y(z.z), Math.max(0, z.r * v.k), 0, 7); g.strokeStyle = "#5c5a9e"; g.lineWidth = 4 * dp; g.stroke(); g.strokeStyle = "#e6e6ff"; g.lineWidth = 1.6 * dp; g.stroke();
    if (z.sr !== undefined && z.sr < z.r - .5) { g.beginPath(); g.arc(X(z.sx), Y(z.sz), z.sr * v.k, 0, 7); g.strokeStyle = "#ffffff"; g.lineWidth = 3 * dp; g.stroke(); } g.restore(); }
  function mini(cv, B, j, z, meta, radio, cajas) {
    const g = cv.getContext("2d"), w = cv.width, dp = w / 150, k = w / 2 / radio; g.fillStyle = C.mar2; g.fillRect(0, 0, w, w);
    const s = k / B.esc; g.imageSmoothingEnabled = true; g.drawImage(B.c, w / 2 - (j.x - B.x) * k, w / 2 - (j.z - B.z) * k, B.w * s, B.h * s);
    const v = { x: j.x, z: j.z, k, w, h: w }; zonas(g, v, z, dp);
    if (z && z.sr !== undefined) { const dx = z.sx - j.x, dz = z.sz - j.z, d = Math.hypot(dx, dz); if (d > z.sr) { g.setLineDash([6 * dp, 5 * dp]); g.strokeStyle = "#fff"; g.lineWidth = 2.4 * dp; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + dx * (1 - z.sr / d) * k, w / 2 + dz * (1 - z.sr / d) * k); g.stroke(); g.setLineDash([]); } }
    if (cajas && radio < 200) for (const c of cajas) { if (c.ab) continue; const X = (c.x - j.x) * k, Y = (c.z - j.z) * k; if (Math.hypot(c.x - j.x, c.z - j.z) > 75 || Math.abs(X) > w / 2 || Math.abs(Y) > w / 2) continue; const q = 3.6 * dp; g.fillStyle = "#23203a"; g.fillRect(w / 2 + X - q - dp, w / 2 + Y - q * .8 - dp, (q + dp) * 2, q * 1.6 + 2 * dp); g.fillStyle = "#ffc93a"; g.fillRect(w / 2 + X - q, w / 2 + Y - q * .8, q * 2, q * 1.6); }
    const bor = (x, z2) => { let X = (x - j.x) * k, Y = (z2 - j.z) * k; const m = Math.max(Math.abs(X), Math.abs(Y)), t = w / 2 - 12 * dp; if (m > t) { X *= t / m; Y *= t / m; } return [w / 2 + X, w / 2 + Y]; };
    if (B.faro) { const f = bor(B.faro.x, B.faro.z); faro(g, f[0], f[1] + 8 * dp, .62 * dp); } if (meta) { const f = bor(meta.x, meta.z); pin(g, f[0], f[1], .8 * dp); }
    flecha(g, w / 2, w / 2, j.yaw, .85 * dp); g.fillStyle = "#23203a"; g.font = `${13 * dp}px 'Lilita One','Arial Black',sans-serif`; g.textAlign = "center"; g.textBaseline = "top"; g.lineWidth = 3 * dp; g.strokeStyle = "#fff4d9"; g.strokeText("N", w / 2, 4 * dp); g.fillText("N", w / 2, 4 * dp); }
  function texto(g, t, x, y, px, col, bor) { g.font = `${px}px 'Lilita One','Arial Black',sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = px * .26; g.strokeStyle = bor || "#23203a"; g.strokeText(t, x, y); g.fillStyle = col || "#fff4d9"; g.fillText(t, x, y); }
  function completa(cv, B, mapa, v, j, z, meta, dp) {
    const g = cv.getContext("2d"), w = v.w = cv.width, h = v.h = cv.height, X = x => (x - v.x) * v.k + w / 2, Y = y => (y - v.z) * v.k + h / 2, s = v.k / B.esc; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.mar2; g.fillRect(0, 0, w, h); g.drawImage(B.c, X(B.x), Y(B.z), B.w * s, B.h * s);
    g.lineJoin = "round"; mapa.sectores.forEach(q => { trazo(g, q.p.map(a => [X(a[0]), Y(a[1])]), true); g.globalAlpha = v.k > .9 * dp ? .1 : .3; g.fillStyle = q.c; g.fill(); g.globalAlpha = 1; g.strokeStyle = "#ffffffcc"; g.lineWidth = 2 * dp; g.stroke(); });
    zonas(g, v, z, dp);
    if (v.k > .34 * dp) { const px = 11 * dp, ya = []; g.font = `${px}px 'Lilita One','Arial Black',sans-serif`; (B.calles || []).forEach(c => { if (v.k < c.min * dp) return; const x = X(c.x), y = Y(c.z); if (x < -80 || y < -80 || x > w + 80 || y > h + 80) return; const an = g.measureText(c.n).width; if (ya.some(q => Math.abs(q[0] - x) < (q[2] + an) / 2 + 8 * dp && Math.abs(q[1] - y) < 26 * dp)) return; ya.push([x, y, an]); g.save(); g.translate(x, y); g.rotate(c.a); texto(g, c.n, 0, 0, px, "#4a3b2a", "#fff8e6"); g.restore(); }); }
    const cx = w / 2; mapa.sectores.forEach(q => { const px = Math.max(12, Math.min(24, 15 * Math.sqrt(v.k / (.24 * dp)))) * dp; const pal = q.n.split(" "), li = q.n.length > 13 && pal.length > 1 ? [pal.slice(0, Math.ceil(pal.length / 2)).join(" "), pal.slice(Math.ceil(pal.length / 2)).join(" ")] : [q.n]; g.font = `${px}px 'Lilita One','Arial Black',sans-serif`; const an = Math.max(...li.map(t => g.measureText(t).width)) / 2 + 5 * dp; let x = X(q.c0[0]); if (x > 0 && x < w) x = Math.max(an, Math.min(w - an, x)); li.forEach((t, i) => texto(g, t, x, Y(q.c0[1]) + (i - (li.length - 1) / 2) * px * 1.02, px)); });
    if (B.faro) faro(g, X(B.faro.x), Y(B.faro.z), 1.15 * dp);
    if (meta) pin(g, X(meta.x), Y(meta.z), 1.5 * dp); if (j) flecha(g, X(j.x), Y(j.z), j.yaw, 1.25 * dp); }
  function nombres(mapa) { // un rotulo por tramo largo de cada calle
    const r = [], t = {}; mapa.vias.forEach(v => { if (!v.n || !/ruta|avenida|calle/.test(v.k)) return; let l = 0; for (let i = 1; i < v.p.length; i++) l += Math.hypot(v.p[i][0] - v.p[i - 1][0], v.p[i][1] - v.p[i - 1][1]); if (l < 45) return; let ac = 0; for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i], q = Math.hypot(b[0] - a[0], b[1] - a[1]); if (ac + q >= l / 2) { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; let an = Math.atan2(b[1] - a[1], b[0] - a[0]); if (an > Math.PI / 2) an -= Math.PI; if (an < -Math.PI / 2) an += Math.PI; const o = t[v.n] = t[v.n] || []; if (!o.some(k => Math.hypot(k[0] - x, k[1] - z) < 340)) { o.push([x, z]); r.push({ n: v.n, x, z, a: an, min: v.k === "calle" ? .8 : .34, p: v.k === "ruta" ? 0 : v.k === "avenida" ? 1 : 2 }); } break; } ac += q; } }); return r.sort((a, b) => a.p - b.p); }
  function brujula(cv, yaw, marcas) { const g = cv.getContext("2d"), w = cv.width, h = cv.height, dp = h / 34, ab = 1.9; g.clearRect(0, 0, w, h); const R = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"], f = a => { let d = a - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return d; };
    for (let i = 0; i < 24; i++) { const d = f(i * Math.PI / 12); if (Math.abs(d) > ab / 2) continue; const x = w / 2 + d / ab * w, al = 1 - Math.pow(Math.abs(d) / (ab / 2), 3); g.globalAlpha = al; if (i % 3 === 0) texto(g, R[i / 3], x, h * .56, (i % 6 ? 15 : 21) * dp, i ? "#fff4d9" : "#ffc93a"); else { g.fillStyle = "#fff4d9"; g.fillRect(x - dp, h * .42, 2 * dp, 9 * dp); } } g.globalAlpha = 1;
    marcas.forEach(m => { let d = f(m.a); d = Math.max(-ab / 2 + .06, Math.min(ab / 2 - .06, d)); g.fillStyle = m.c; g.beginPath(); const x = w / 2 + d / ab * w; g.moveTo(x, 9 * dp); g.lineTo(x - 6 * dp, 0); g.lineTo(x + 6 * dp, 0); g.fill(); }); }
  return { base, mini, completa, nombres, brujula };
})();
if (typeof module !== "undefined") module.exports = Carta;
