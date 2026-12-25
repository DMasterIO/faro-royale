/* Faro Royale: donde va cada control tactil, y la pantalla para acomodarlos.
   Cada control se guarda como distancia de su centro al borde derecho y al inferior, y su diametro, en pixeles. */
var Botones = (function () {
  "use strict";
  const IDS = ["fuego", "saltar", "mirar", "recargar", "curar", "palo", "abajo"];
  const NOM = { fuego: "Disparar", saltar: "Saltar", mirar: "Apuntar de cerca", recargar: "Recargar", curar: "Curarse", palo: "Palanca", abajo: "Armas y vida" };
  // centro medido desde abajo a la derecha: [derecha, abajo, diametro]. En arco alrededor del pulgar.
  const H = { fuego: [142, 116, 92], saltar: [52, 56, 74], mirar: [48, 146, 60], recargar: [232, 128, 60], curar: [222, 48, 60] };
  const VV = { fuego: [132, 132, 94], saltar: [52, 66, 76], mirar: [48, 160, 60], recargar: [116, 326, 58], curar: [46, 326, 58] };
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  // devuelve {id: {x, y, d}} con el centro en pixeles de pantalla
  function lugar(w, h, g) {
    g = g || {}; const P = h > w, D = P ? VV : H, s = (P ? g.v : g.h) || {}, r = {};
    for (const id of IDS) {
      const q = s[id]; let x, y, d;
      if (q) { x = w - q[0]; y = h - q[1]; d = q[2]; }
      else if (id === "palo") { d = 124; x = Math.max(84, w * (P ? .2 : .115)); y = h - 104; if (g.zurdo) x = w - x; }
      else if (id === "abajo") { d = 100; const corto = !P && w <= 779; x = w / 2 - (corto ? 46 : 0) * (g.zurdo ? -1 : 1); y = h - (P ? 246 : 52); }
      else { d = D[id][2]; x = w - D[id][0]; y = h - D[id][1]; if (g.zurdo) x = w - x; }
      const an = id === "abajo" ? 128 * d / 100 : d / 2, al = id === "abajo" ? 42 * d / 100 : d / 2;
      r[id] = { x: lim(x, an + 4, w - an - 4), y: lim(y, al + 4, h - al - 4), d }; }
    return r; }
  const medio = (id, q, w, h) => id === "abajo" ? [(h <= w && w <= 779 ? 103 : 128) * q.d / 100, 42 * q.d / 100] : [q.d / 2, q.d / 2];
  function chocan(r, w, h) { const m = new Set(); for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) { const a = r[IDS[i]], b = r[IDS[j]], ra = IDS[i] !== "abajo", rb = IDS[j] !== "abajo"; let c; if (ra && rb) c = Math.hypot(a.x - b.x, a.y - b.y) < (a.d + b.d) / 2 + 3; else { const A = medio(IDS[i], a, w, h), B = medio(IDS[j], b, w, h); c = Math.abs(a.x - b.x) < A[0] + B[0] - 2 && Math.abs(a.y - b.y) < A[1] + B[1] - 2; } if (c) { m.add(IDS[i]); m.add(IDS[j]); } } return m; }

  function crear(o) { // o: {lee(), pon(v), alPoner(id, x, y), tactil}
    const $ = i => document.getElementById(i); let g = {}, r = {}, sel = "fuego", ed = false, ag = null;
    try { g = JSON.parse(o.lee() || "{}") || {}; } catch (e) { g = {}; }
    const W = () => innerWidth, A = () => innerHeight, cual = () => A() > W() ? "v" : "h";
    function aplicar() {
      if (!o.tactil) return; r = lugar(W(), A(), g); const m = ed ? chocan(r, W(), A()) : new Set();
      for (const id of IDS) { const e = $(id), q = r[id]; if (id === "abajo") { e.style.left = q.x + "px"; e.style.top = q.y + "px"; e.style.bottom = "auto"; e.style.transform = "translate(-50%,-50%) scale(" + q.d / 100 + ")"; } else if (id !== "palo") { e.style.right = e.style.bottom = "auto"; e.style.left = q.x - q.d / 2 + "px"; e.style.top = q.y - q.d / 2 + "px"; e.style.width = e.style.height = q.d + "px"; } else e.style.setProperty("--pd", q.d / 124); e.classList.toggle("elegido", ed && id === sel); e.classList.toggle("choca", m.has(id)); }
      document.documentElement.style.setProperty("--op", (g.op || 90) / 100); o.alPoner(r.palo, !!g.zurdo);
      if (ed) { $("eNom").textContent = NOM[sel]; $("eTam").value = Math.round(sel === "palo" ? r.palo.d / 1.24 : sel === "abajo" ? r.abajo.d : r[sel].d); $("eOp").value = g.op || 90; $("eZur").textContent = g.zurdo ? "Modo diestro" : "Modo zurdo"; $("eAv").textContent = m.size ? "Los marcados en rojo se pisan." : "Arrastra cada botón a donde te acomode."; } }
    function fijar(id, x, y, d) { const k = cual(); g[k] = g[k] || {}; g[k][id] = [Math.round(W() - x), Math.round(A() - y), Math.round(d)]; const q = lugar(W(), A(), g)[id]; g[k][id] = [Math.round(W() - q.x), Math.round(A() - q.y), q.d]; }
    function guardar() { o.pon(JSON.stringify(g)); }
    function editar(v) { ed = v; ag = null; $("editor").hidden = !v; document.body.classList.toggle("acomodando", v); if (!v) guardar(); aplicar(); }
    IDS.forEach(id => $(id).addEventListener("pointerdown", e => { if (!ed) return; e.preventDefault(); e.stopPropagation(); sel = id; ag = { id, p: e.pointerId, dx: r[id].x - e.clientX, dy: r[id].y - e.clientY }; aplicar(); }, true));
    addEventListener("pointermove", e => { if (!ag || e.pointerId !== ag.p) return; fijar(ag.id, e.clientX + ag.dx, e.clientY + ag.dy, r[ag.id].d); aplicar(); });
    const fin = e => { if (ag && e.pointerId === ag.p) { ag = null; guardar(); } }; addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
    $("eTam").addEventListener("input", () => { const v = +$("eTam").value; fijar(sel, r[sel].x, r[sel].y, sel === "palo" ? v * 1.24 : v); guardar(); aplicar(); });
    $("eOp").addEventListener("input", () => { g.op = +$("eOp").value; guardar(); aplicar(); });
    $("eZur").addEventListener("click", () => { for (const k of ["h", "v"]) if (g[k] && k === cual()) for (const id in g[k]) g[k][id][0] = Math.round(W() - g[k][id][0]); else if (g[k]) delete g[k]; g.zurdo = !g.zurdo; guardar(); aplicar(); });
    $("eOrig").addEventListener("click", () => { const z = g.zurdo; g = z ? { zurdo: true } : {}; guardar(); aplicar(); });
    aplicar(); return { aplicar, editar, lugares: () => r, config: () => g }; }
  return { crear, lugar, chocan, IDS };
})();
if (typeof module !== "undefined") module.exports = Botones;
