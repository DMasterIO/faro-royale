/* Faro Royale: salas para jugar con amigos. El canal en tiempo real es de Supabase y no guarda nada: ni cuentas ni partidas.
   Quien crea la sala es el anfitrion: su aparato mueve los bots y la zona, y reparte lo que pasa. Si se va, sigue la persona que entro despues. */
var Red = (function () {
  "use strict";
  const DIR = "wss://oghxgcziysintflmlybc.supabase.co/realtime/v1", CLAVE = "sb_publishable_bG9yw_EfuapUsOzBsu-e0A_juXHHNAg"; // clave publica, hecha para ir en la pagina
  let cli = null, listo = null;
  const cargar = () => listo = listo || new Promise((si, no) => { if (window.RealtimeClient) return si(); const s = document.createElement("script"); s.src = "realtime.min.js"; s.onload = () => si(); s.onerror = () => { listo = null; no(new Error("realtime")); }; document.head.append(s); });
  async function canal(nombre, o) { // o: {yo, recibe(d), gente(lista), estado(s)}
    await cargar(); if (!cli) cli = new window.RealtimeClient(DIR, { params: { apikey: CLAVE } });
    const c = cli.channel(nombre, { config: { broadcast: { self: false, ack: false }, presence: { key: o.yo }, private: false } }); let abierto = false;
    c.on("broadcast", { event: "m" }, m => { try { o.recibe(m.payload); } catch (e) { console.error(e); } });
    if (o.gente) c.on("presence", { event: "sync" }, () => { const q = c.presenceState(); o.gente(Object.keys(q).map(k => Object.assign({}, q[k][q[k].length - 1], { id: k }))); });
    c.subscribe(s => { abierto = s === "SUBSCRIBED"; if (o.estado) o.estado(s); });
    return { manda(d) { if (abierto) c.send({ type: "broadcast", event: "m", payload: d }); }, marca(m) { return c.track(m); }, cierra() { abierto = false; cli.removeChannel(c); } }; }
  return { canal };
})();

var Sala = (function () {
  "use strict";
  const LET = "BCDFGHJKMNPQRSTVWXYZ23456789", MAX = 8, PUBLICA = "https://dmasterio.github.io/faro-royale/web/", num = v => typeof v === "number" && isFinite(v);
  const azar = n => { let s = ""; for (let i = 0; i < n; i++) s += LET[Math.floor(Math.random() * LET.length)]; return s; };
  // o: {red, alCambiar(), alElegir(seg), alCaer(datos), alZona(z), com(), estado(), zona(), alSalir(txt)}
  function crear(o) {
    const S = { cod: "", yo: "j" + azar(7), nom: "", va: 0, orden: 0, gente: [], fase: "fuera", dif: "normal", listos: new Set(), anf: "", jug: [], error: "", g: "", d: "" }; // g: graficos que ya tengo; d: los que pide el anfitrion
    let prin = null, sub = null; const subs = new Map(); let ev = [], tEnv = 0, tZona = 0, tLento = 0, tCuenta = 0, tHer = 0, creando = false, vence = 0, ultAnf = 0, reloj = 0, ultS = "", tQuieto = 0;
    const soyAnf = () => S.fase !== "fuera" && S.anf === S.yo, enPartida = () => S.fase === "juego", cambia = () => o.alCambiar(S);
    const limpio = t => String(t || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 14);
    async function entrar(cod, nom, crea) {
      if (S.fase !== "fuera") return; cod = String(cod || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!crea && cod.length !== 5) { S.error = "El código tiene 5 letras o números."; cambia(); return; }
      Object.assign(S, { cod: crea ? azar(5) : cod, nom: limpio(nom) || "Turista", fase: "entrando", error: "", gente: [], anf: "", orden: crea ? 1 : 0 }); creando = crea; vence = 12; cambia();
      try { prin = await o.red.canal("faro-royale:" + S.cod, { yo: S.yo, recibe: d => recibir(d), gente: l => presencia(l), estado: s => { if (s === "SUBSCRIBED") { if (S.orden) marcar(); } else if ((s === "CHANNEL_ERROR" || s === "TIMED_OUT") && S.fase === "entrando") falla(); } }); }
      catch (e) { falla(); } }
    const falla = () => salir("No se pudo conectar. " + (/github\.io$|localhost/.test(location.hostname) ? "Revisa tu conexión y prueba de nuevo." : "Las salas funcionan en la página pública del juego.")), marcar = () => prin.marca({ n: S.nom, o: S.orden, v: S.va, g: S.g, d: S.d, f: enPartida() || S.fase === "elige" ? 1 : 0 });
    const pide = () => S.gente[0] ? S.gente[0].d : "", faltan = () => S.gente.filter((p, i) => i && p.g && pide() && p.g !== pide()); function grafico(g) { if (g === S.g && g === S.d) return; S.g = S.d = g; if (prin && S.orden && S.fase !== "fuera") { marcar(); const p = S.gente.find(q => q.id === S.yo); if (p) p.g = p.d = g; } cambia(); }
    let vista = false; function presencia(l) {
      l = l.filter(p => num(p.o) && p.o > 0).sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1)); if (S.fase === "fuera") return;
      if (S.fase === "entrando" && !S.orden) { // recien llegado: la sala tiene que existir
        if (!l.length) { vista = true; return; } if (l.length >= MAX) return salir("Esa sala ya está llena: caben " + MAX + " personas."); S.orden = l[l.length - 1].o + 1; const u = new Set(l.map(p => p.v)); for (let i = 0; i < 6 && u.has(S.va); i++) S.va = (S.va + 1) % 6; marcar(); return; }
      S.gente = l.slice(0, MAX).map(p => ({ id: p.id, n: limpio(p.n) || "Turista", v: Math.abs(p.v | 0) % 6, o: p.o, f: p.f, g: String(p.g || ""), d: String(p.d || "") })); if (S.fase === "entrando" && S.gente.some(p => p.id === S.yo)) { S.fase = "sala"; if (!sub) abrirSubida(); }
      const a = S.gente[0]; if (a && a.id !== S.anf) { if (!S.anf || !enPartida()) mandar(a.id); else ultAnf = Math.max(ultAnf, .001); } else ultAnf = 0;
      if (enPartida()) for (const id of S.jug) if (id !== S.yo && !S.idos.has(id) && !S.gente.some(p => p.id === id) && !S.faltan[id]) S.faltan[id] = reloj; cambia(); }
    function mandar(id) { const era = soyAnf(); S.anf = id; ultAnf = 0; tOido = 0; if (soyAnf()) { oir(); if (enPartida() && !era) o.com().ascender(); } else if (era) { subs.forEach(c => c.then(q => q.cierra())); subs.clear(); if (enPartida()) o.com().descender(); } cambia(); }
    async function abrirSubida() { sub = { manda() {}, cierra() {} }; const c = await o.red.canal("faro-royale:" + S.cod + ":" + S.yo, { yo: S.yo, recibe() {} }); if (S.fase === "fuera") c.cierra(); else sub = c; }
    function oir() { for (const p of S.gente) if (p.id !== S.yo && !subs.has(p.id)) subs.set(p.id, o.red.canal("faro-royale:" + S.cod + ":" + p.id, { yo: S.yo, recibe: d => { if (soyAnf() && d && d.k === "e") deInvitado(p.id, d); } })); subs.forEach((c, id) => { if (!S.gente.some(p => p.id === id)) { subs.delete(id); c.then(q => q.cierra()); } }); }
    function salir(txt) { if (S.fase === "fuera") return; const jug = S.fase === "juego" || S.fase === "elige"; S.fase = "fuera"; if (prin) prin.cierra(); if (sub) sub.cierra(); subs.forEach(c => c.then(q => q.cierra())); subs.clear(); prin = sub = null; S.gente = []; S.anf = ""; S.error = txt || ""; vista = false; o.alSalir(jug, txt); cambia(); }

    // ---------- partida ----------
    function partir(dif) { if (!soyAnf() || S.fase !== "sala" || faltan().length) return; S.jug = S.gente.map(p => p.id); prin.manda({ k: "parte", j: S.jug, d: dif }); elegir(S.jug, dif); }
    function elegir(j, dif) { S.jug = j; S.dif = dif; S.faltan = {}; S.idos = new Set(); tOido = 0; porPrin = false; S.fase = "elige"; S.listos.clear(); tCuenta = 25; ev = []; if (soyAnf()) marcar(); o.alElegir(25); cambia(); }
    function estoyListo() { if (S.fase !== "elige") return; S.listos.add(S.yo); if (!soyAnf()) prin.manda({ k: "listo", i: S.yo }); cambia(); }
    function todosCaen() { if (S.fase !== "elige") return; S.fase = "juego"; const d = o.alCaer({ anf: true, idx: S.jug.indexOf(S.yo), n: S.jug.length }); ev = []; prin.manda({ k: "cae", d }); gentePartida(); cambia(); }
    const gentePartida = () => S.jug.forEach(id => { const p = S.gente.find(q => q.id === id); if (id !== S.yo && p) o.com().otro(id, p.n, p.v); });
    function recibir(d) {
      if (!d || S.fase === "fuera") return;
      if (d.k === "parte" && S.fase === "sala" && Array.isArray(d.j)) { if (d.j.includes(S.yo)) elegir(d.j.slice(0, MAX), String(d.d)); }
      else if (d.k === "listo" && S.fase === "elige") { S.listos.add(d.i); cambia(); }
      else if (d.k === "cae" && S.fase === "elige" && d.d) { S.fase = "juego"; ev = []; o.alCaer({ anf: false, idx: S.jug.indexOf(S.yo), n: S.jug.length, datos: d.d }); gentePartida(); cambia(); }
      else if (d.k === "e" && enPartida() && soyAnf() && d.i !== S.yo && S.jug.includes(d.i)) deInvitado(d.i, d);
      else if (d.k === "f" && enPartida() && !soyAnf()) { const C = o.com(); if (Array.isArray(d.p)) d.p.forEach(p => { if (!Array.isArray(p)) return; if (p[0] === S.yo) tOido = 0; else { S.idos.delete(p[0]); C.verOtro(p[0], p.slice(1)); } }); if (Array.isArray(d.b)) C.verBots(d.b, d.todo); if (Array.isArray(d.z)) o.alZona(d.z); if (Array.isArray(d.e)) d.e.forEach(q => { if (q.por !== S.yo) C.evento(q, q.por); }); }
      else if (d.k === "fin" && enPartida()) volver(); }
    function deInvitado(id, d) { if (!enPartida()) return; const C = o.com(); if (Array.isArray(d.s)) { S.idos.delete(id); C.verOtro(id, d.s); est.set(id, d.s); oi[id] = reloj; } if (Array.isArray(d.e)) d.e.slice(0, 60).forEach(q => { if (!q || typeof q !== "object") return; q.por = id; ev.push(q); C.evento(q, id); }); }
    let tOido = 0, porPrin = false; // si el anfitrion no me escucha por mi canal, le hablo por el de todos
    const est = new Map(), oi = {}; function evento(q) { if (!enPartida()) return; q.por = S.yo; if (ev.length < 90 || !/^[tp]$/.test(q.k)) ev.push(q); }
    function volver() { if (S.fase !== "juego" && S.fase !== "elige") return; if (soyAnf() && S.fase === "juego") prin.manda({ k: "fin" }); S.fase = "sala"; est.clear(); if (soyAnf()) marcar(); cambia(); }
    // cuantas veces por segundo se manda: con mas gente, menos, para no pasar el limite del canal
    const ritmo = () => 1 / Math.min(5, 60 / Math.max(1, 3 * S.gente.length - 2));
    function paso(dt) {
      reloj += dt; if (S.fase === "entrando" && (vence -= dt) <= 0) { salir(vista && !creando ? "No hay ninguna sala con el código " + S.cod + "." : "La conexión no respondió. Prueba de nuevo."); return; } if (S.fase === "entrando" && vista && !creando && vence < 8) { salir("No hay ninguna sala con el código " + S.cod + "."); return; }
      if (S.fase === "sala" && soyAnf() && (tLento += dt) > 1) { tLento = 0; oir(); }
      if (S.fase === "elige") { const a = Math.ceil(tCuenta); tCuenta -= dt; if (Math.ceil(tCuenta) !== a) cambia(); if (soyAnf() && (tCuenta <= 0 || S.jug.every(id => S.listos.has(id) || !S.gente.some(p => p.id === id)))) todosCaen(); else if (tCuenta < -8) salir("La partida no alcanzó a partir."); return; }
      if (!enPartida()) return;
      if (ultAnf && (ultAnf += dt) > 4 && S.gente[0]) mandar(S.gente[0].id); for (const id in S.faltan) { if (S.gente.some(p => p.id === id)) delete S.faltan[id]; else if (reloj - S.faltan[id] > 7) { delete S.faltan[id]; S.idos.add(id); est.delete(id); o.com().quitaOtro(id); } }
      if ((tEnv += dt) < ritmo()) return; tEnv = 0; const C = o.com(), yo = o.estado();
      if (soyAnf()) { oir(); const m = { k: "f", p: [[S.yo].concat(yo)], b: C.fotoBots((tHer = (tHer + 1) % 5) === 0) }; if (tHer === 0) m.todo = 1; est.forEach((s, id) => { if (S.jug.includes(id) && reloj - (oi[id] || 0) < 2.2) m.p.push([id].concat(s)); }); if (++tZona % 4 === 0 && o.zona()) m.z = o.zona(); if (ev.length) { m.e = ev; ev = []; } prin.manda(m); }
      else { if ((tOido += ritmo()) > 2.5) porPrin = true; const s = yo.join(); if (s === ultS && !ev.length && (tQuieto += ritmo()) < 1) return; ultS = s; tQuieto = 0; const m = { k: "e", s: yo }; if (ev.length) { m.e = ev; ev = []; } if (porPrin) { m.i = S.yo; prin.manda(m); } else sub.manda(m); } }
    const enlace = () => (/github\.io$/.test(location.hostname) ? location.origin + location.pathname : PUBLICA) + "?sala=" + S.cod;
    return { S, grafico, pide, faltan, entrar, salir, partir, estoyListo, volver, paso, evento, soyAnf, enPartida, enlace, cuenta: () => Math.max(0, Math.ceil(tCuenta)), nombre: id => id === S.yo ? S.nom : (S.gente.find(p => p.id === id) || {}).n || "" }; }
  return { crear, MAX };
})();
if (typeof module !== "undefined") module.exports = Sala;
