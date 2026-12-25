/* Faro Royale: reglas, controles y pantallas. */
(function () {
  "use strict";
  const $ = i => document.getElementById(i), T = THREE;
  const FASES = [ // espera (s), cierre (s), radio final (m), dano por segundo
    [80, 75, 1150, 1], [60, 60, 620, 2], [50, 50, 330, 3], [40, 40, 160, 5], [30, 35, 70, 8], [20, 30, 22, 12], [18, 30, 0, 16]];
  const R0 = 2450, C0 = [400, 1000], quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tactil = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window && navigator.maxTouchPoints > 0;
  const guarda = { lee(k, d) { try { const v = localStorage.getItem("farofinal." + k); return v === null ? d : v; } catch (e) { return d; } }, pon(k, v) { try { localStorage.setItem("farofinal." + k, v); } catch (e) { /* sin almacenamiento */ } } };

  const gris = new T.Color(0xd3d7ec), claro = new T.Color(0xcdeef5), nf = new T.Color(); let com = null, agua = null, mapa, mundo, B, ren, escena, cam, per, muro, rayo, dp = 1, marcha = false;
  const E = { modo: "portada", conZona: true, x: 60, y: 0, z: 40, vy: 0, yaw: 0, pit: .16, cara: 0, vel: 0, plan: false, aire: false, vida: 100, t: 0, meta: null, sector: "", dist: 5.4, vx: 0, vz: 0 };
  let zona = null;
  const tec = {}, palo = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, mira = { id: null, x: 0, y: 0 }; let salto = false, saltoT = 0;

  // ---------- carga ----------
  async function cargar() {
    const r = await fetch("mapa.json"); if (!r.ok) throw new Error("mapa " + r.status);
    if (!r.body || !r.body.getReader) return r.json();
    const l = r.body.getReader(), p = []; let n = 0;
    for (;;) { const q = await l.read(); if (q.done) break; p.push(q.value); n += q.value.length; $("carga").textContent = "Cargando el mapa: " + Math.round(n / 1024) + " KB"; }
    const u = new Uint8Array(n); let o = 0; p.forEach(c => { u.set(c, o); o += c.length; }); return JSON.parse(new TextDecoder().decode(u));
  }
  const cuadro = () => new Promise(r => { let ya = false; const f = () => { if (!ya) { ya = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); });

  async function iniciar(previo) {
    try {
      mapa = await cargar(); $("carga").textContent = "Levantando la ciudad"; try { await Promise.race([document.fonts.load("20px 'Lilita One'"), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* sigue con la letra de respaldo */ }
      T.ColorManagement.enabled = false; Real.G.fino = !tactil; Real.G.on = guarda.lee("estilo", "caricatura") === "realista"; if (Real.G.on) await Real.cargar(q => { $("carga").textContent = "Cargando materiales: " + Math.round(q * 100) + "%"; }); $("carga").textContent = "Levantando la ciudad"; await cuadro();
      ren = new T.WebGLRenderer({ canvas: $("escena"), antialias: true, stencil: true, powerPreference: "high-performance" }); ren.outputColorSpace = T.LinearSRGBColorSpace;
      levantar();
    } catch (e) { console.error(e); $("carga").textContent = /WebGL/i.test(String(e)) ? "Este navegador no pudo abrir la vista 3D. Prueba con Chrome actualizado." : "No se pudo cargar el juego. Revisa la conexión y vuelve a abrir la página."; return; }
    alistar(previo); }
  const lona = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function levantar() { // arma la ciudad, los personajes y el combate con el estilo elegido
      const real = Real.G.on; claro.set(real ? Real.NIEBLA : 0xcdeef5); gris.set(real ? 0xc4c8cc : 0xd3d7ec);
      mundo = Mundo.crear(mapa, { canvas: lona, textura: c => { const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; } });
      escena = new T.Scene(); escena.add(mundo.grupo); mundo.preparar(ren); escena.fog = new T.Fog(0xcdeef5, 260, 1100);
      cam = new T.PerspectiveCamera(62, 1, .25, 6200); cam.rotation.order = "YXZ";
      per = Mundo.personaje(); escena.add(per.g, per.sombra); muro = Mundo.muro(); muro.visible = false; escena.add(muro);
      rayo = new T.Mesh(new T.CylinderGeometry(.7, .7, 260, 10, 1, true), new T.MeshBasicMaterial({ color: 0xd43f2c, transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide, fog: false })); rayo.position.y = 130; rayo.visible = false; escena.add(rayo);
      B = Carta.base(mapa, lona); const f = mapa.hitos.find(h => h.k === "faro"); B.faro = f; B.calles = Carta.nombres(mapa);
      if (!com) E.x = f.x + 60;
      if (agua) agua.botar(); agua = Agua.crear({ mundo, escena, real, liviano: tactil });
      com = Combate.crear({ agua, mundo, mapa, E, escena, cam, per, sonar, avisar, numero, historia, modo: () => E.modo, pasea: () => !E.conZona, ayuda: () => tactil && $("ayudaP").value !== "0", danoZona: () => zona ? FASES[Math.min(zona.f, FASES.length - 1)][3] : 0,
        alMorir: t => { E.causa = t; E.finEn = 2.2; sonar("pierde"); }, alGanar: () => { E.causa = ""; E.finEn = 2.4; avisar("¡Eres el último en pie!"); sonar("gana"); } });
  }
  // cambia entre caricatura y realista sin perder la partida
  let cambiando = false, rev = null, sinEfectos = false; const efectos = () => { if (sinEfectos) return false; const v = $("calidad").value; return v === "alta" || v === "auto" && !tactil && autoN > 0; };
  async function cambiarEstilo(e) {
    if (cambiando || e !== "caricatura" && e !== "realista" || (e === "realista") === Real.G.on) { verEstilo(); return; } cambiando = true; guarda.pon("estilo", e); const enPausa = E.modo === "pausa", foto = enPausa ? { E: Object.assign({}, E, { escudos: 0 }), zona, C: com.estado() } : null, antes = Real.G.on;
    $("bJugar").hidden = $("bPasear").hidden = true; $("carga").hidden = false; $("carga").textContent = "Cambiando los gráficos"; $("pSeguir").disabled = $("pSalir").disabled = $("estilo").disabled = true; $("pSeguir").textContent = "Cambiando los gráficos"; if (e === "realista") await Real.cargar(q => { $("carga").textContent = $("pSeguir").textContent = "Cargando materiales: " + Math.round(q * 100) + "%"; }); await cuadro(); marcha = false;
    const rehacer = () => { if (rev) { rev.botar(); rev = null; } com.limpiar(); mundo.botarTodo(); Combate.olvidar(); Mundo.olvidar(); Real.G.on = !Real.G.on; levantar(); };
    try { rehacer(); } catch (q) { console.error(q); if (Real.G.on !== antes) { guarda.pon("estilo", antes ? "realista" : "caricatura"); rehacer(); avisar("No se pudo cambiar", "Tu teléfono o navegador no alcanzó a armar esos gráficos."); } }
    aCalidad(); if (foto) { recuperar(foto); pantalla("pausa"); } $("carga").hidden = true; $("bJugar").hidden = $("bPasear").hidden = false; $("pSeguir").disabled = $("pSalir").disabled = $("estilo").disabled = false; $("pSeguir").textContent = "Seguir"; verEstilo(); cambiando = false; marcha = true; ult = performance.now(); requestAnimationFrame(bucle); }
  function verEstilo() { const e = Real.G.on ? "realista" : "caricatura"; $("estilo").value = e; [...$("estilos").children].forEach(b => { if (b.dataset.e) b.setAttribute("aria-pressed", b.dataset.e === e); }); }
  function alistar(previo) {
    $("carga").hidden = true; $("bJugar").hidden = $("bPasear").hidden = $("estilos").hidden = false; verEstilo(); $("estilo").onchange = () => cambiarEstilo($("estilo").value); $("estilos").onclick = q => { const b = q.target.closest("button"); if (b) cambiarEstilo(b.dataset.e); };
    document.body.classList.toggle("sintacto", !tactil);
    $("ayuda").innerHTML = (tactil ? ["Pulgar izquierdo: caminar. Llévalo al borde para correr.", "Pulgar derecho: mirar. El botón rojo dispara y también gira la cámara.", "Pasa por encima de cajas y objetos para tomarlos. Las papayas curan y las chupallas dan escudo.", "Toca el minimapa para ver el mapa y marcar un destino.", "¿Te queda incómodo? En Acomodar botones los mueves y los agrandas."] : ["W A S D o flechas: moverse. Shift: correr.", "Mouse: mirar y disparar, después de hacer clic en la escena. Botón derecho: apuntar de cerca.", "1 a 4 o la rueda: cambiar de arma. R: recargar. Q: curarse. E: cambiar por el arma del suelo.", "Espacio: saltar. M: mapa. P: pausa."]).map(s => "<li>" + s + "</li>").join("");
    $("sens").value = guarda.lee("sens", 100); $("calidad").value = guarda.lee("calidad", "auto"); $("sonido").value = guarda.lee("sonido", "1"); $("dificultad").value = guarda.lee("dificultad", tactil ? "facil" : "normal"); $("ayudaP").value = guarda.lee("ayudaP", "1"); $("lAyuda").hidden = !tactil;
    aCalidad(); medir(); if (previo && previo.modo === "juego") recuperar(previo);
    marcha = true; ult = performance.now(); requestAnimationFrame(bucle);
  }
  function recuperar(p) { Object.assign(E, p.E, { modo: "juego" }); zona = p.zona; document.body.classList.toggle("paseo", !E.conZona); if (E.conZona) com.recuperar(p.C); else com.pasear(); pantalla("juego"); }

  // ---------- pantallas ----------
  function pantalla(m) { E.modo = m; $("portada").hidden = m !== "portada"; $("hud").hidden = m !== "juego" && m !== "acomodar"; $("mapa").hidden = m !== "elegir" && m !== "mapa"; $("pausa").hidden = m !== "pausa"; $("fin").hidden = m !== "fin"; if (m !== "juego") { soltar(); if (document.pointerLockElement) document.exitPointerLock(); } if (m === "elegir" || m === "mapa") { medir(); pintarCarta(); } }
  function soltar() { palo.id = mira.id = null; palo.x = palo.y = 0; fuego = false; gat.id = null; E.apunta = false; for (const k in tec) tec[k] = false; salto = false; verPalo(); }
  let punto = null; const V = { x: 0, z: 0, k: 1 };
  function elegir(conZona) { E.conZona = conZona; punto = { x: B.faro.x + 70, z: B.faro.z + 30 }; $("mTit").innerHTML = "¿Dónde caes?<small>Toca el mapa para elegir. Se mueve y se acerca con los dedos.</small>"; $("mSaltar").hidden = false; $("lDif").hidden = !conZona; $("mCentrar").hidden = true; $("mCerrar").textContent = "Volver"; $("fuente").textContent = creditos(); encuadrar(); sonar("clic"); pantalla("elegir"); }
  const creditos = () => "© colaboradores de OpenStreetMap. " + mapa.meta.edificios_reales + " edificios reales; las casas más claras son de relleno.";
  function verMapa() { if (E.modo !== "juego") return; $("mTit").innerHTML = "La Serena<small>Toca para marcar un destino. Toca la marca para quitarla.</small>"; $("mSaltar").hidden = $("lDif").hidden = true; $("mCentrar").hidden = false; $("mCerrar").textContent = "Cerrar"; $("fuente").textContent = creditos(); encuadrar(true); pantalla("mapa"); }
  function encuadrar(yo) { const c = $("carta"), r = c.getBoundingClientRect(), L = mapa.meta.limites, d = Math.min(devicePixelRatio || 1, 2); c.width = (r.width || innerWidth) * d; c.height = (r.height || innerHeight) * d; V.min = Math.min(c.width / (L[2] - L[0] + 60), c.height / (L[3] - L[1] + 60)); V.k = yo ? Math.max(V.min, .42 * d) : Math.max(V.min, c.width / (L[2] - L[0] + 60) * .98); if (yo) { V.x = E.x; V.z = E.z; } else { V.x = (L[0] + L[2]) / 2 + 60; V.z = Math.max(L[1] + c.height / V.k / 2 - 130 * d / V.k, 0) ; if (c.height / V.k > L[3] - L[1]) V.z = (L[1] + L[3]) / 2; } topeV(); }
  function topeV() { const L = mapa.meta.limites; V.k = Math.max(V.min, Math.min(3.2 * dpc(), V.k)); V.x = Math.max(L[0], Math.min(L[2], V.x)); V.z = Math.max(L[1], Math.min(L[3], V.z)); }
  const dpc = () => Math.min(devicePixelRatio || 1, 2);
  function pintarCarta() { if (!B) return; const el = E.modo === "elegir"; Carta.completa($("carta"), B, mapa, V, el ? null : E, el ? null : zona, el ? punto : E.meta, dpc()); }
  { const c = $("carta"), P = new Map(); let mov = 0, d0 = 0;
    const loc = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * dpc(), (e.clientY - r.top) * dpc()]; };
    c.addEventListener("pointerdown", e => { try { c.setPointerCapture(e.pointerId); } catch (q) { /* puntero sintetico */ } P.set(e.pointerId, loc(e)); if (P.size === 1) mov = 0; d0 = 0; });
    c.addEventListener("pointermove", e => { if (!P.has(e.pointerId)) return; const a = P.get(e.pointerId), b = loc(e); if (P.size === 1) { mov += Math.hypot(b[0] - a[0], b[1] - a[1]); if (mov > 9 * dpc()) { V.x -= (b[0] - a[0]) / V.k; V.z -= (b[1] - a[1]) / V.k; } } P.set(e.pointerId, b); if (P.size === 2) { mov = 99; const q = [...P.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (d0) zoom(d / d0, (q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2); d0 = d; } topeV(); pintarCarta(); });
    const fin = e => { if (!P.has(e.pointerId)) return; const a = P.get(e.pointerId); P.delete(e.pointerId); d0 = 0; if (e.type === "pointerup" && mov < 9 * dpc() && !P.size) tocar(a); };
    c.addEventListener("pointerup", fin); c.addEventListener("pointercancel", fin);
    c.addEventListener("wheel", e => { e.preventDefault(); const a = loc(e); zoom(Math.exp(-e.deltaY * .0014), a[0], a[1]); topeV(); pintarCarta(); }, { passive: false });
    function zoom(f, x, y) { const c2 = $("carta"), ax = V.x + (x - c2.width / 2) / V.k, az = V.z + (y - c2.height / 2) / V.k; V.k = Math.max(V.min, Math.min(3.2 * dpc(), V.k * f)); V.x = ax - (x - c2.width / 2) / V.k; V.z = az - (y - c2.height / 2) / V.k; }
    function tocar(a) { const L = mapa.meta.limites; let x = V.x + (a[0] - c.width / 2) / V.k, z = V.z + (a[1] - c.height / 2) / V.k; z = Math.max(L[1] + 8, Math.min(L[3] - 8, z)); x = Math.max(mundo.costaX(z) + 6, Math.min(L[2] - 8, x)); if (E.modo === "elegir") punto = { x, z }; else E.meta = E.meta && Math.hypot(E.meta.x - x, E.meta.z - z) * V.k < 26 * dpc() ? null : { x, z }; sonar("clic"); pintarCarta(); } }

  // ---------- partida ----------
  function caer() { const a = Math.random() * 6.28; Object.assign(E, { x: punto.x + Math.cos(a) * 8, z: punto.z + Math.sin(a) * 8, y: 230, vy: -14, yaw: 2.6, pit: .5, cara: -2.6, plan: true, aire: true, vida: 100, t: 0, meta: null, sector: "", dist: 9, ataque: 0, finEn: 0 }); limitar(); $("historia").textContent = ""; document.body.classList.toggle("paseo", !E.conZona); if (E.conZona) com.iniciar($("dificultad").value); else com.pasear(); zona = E.conZona ? nuevaZona() : null; pantalla("juego"); medir(); avisar("¡Volantín arriba!", tactil ? "Guía la caída con el pulgar izquierdo. Mantén Saltar para bajar rápido." : "Guía la caída con W A S D. Mantén Espacio para bajar rápido."); sonar("viento"); }
  function nuevaZona() { return prox({ x: C0[0], z: C0[1], r: R0, f: 0, est: "espera", q: FASES[0][0] }); }
  function prox(z) { // elige el circulo siguiente, dentro del actual y sobre tierra
    const L = mapa.meta.limites, r = FASES[z.f][2]; let x = z.x, y = z.z;
    for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (z.r - r) * .96, X = z.x + Math.cos(a) * d, Z = z.z + Math.sin(a) * d, m = Math.min(r * .55, 420); if (X > mundo.costaX(Z) + Math.max(30, m) && X < L[2] - m && Z > L[1] + m && Z < L[3] - m) { x = X; y = Z; break; } }
    z.sx = x; z.sz = y; z.sr = r; return z; }
  function avanzarZona(dt) {
    if (!zona) return; const z = zona; if (z.est !== "fin") z.q -= dt;
    if (z.est === "fin") z.q = 0; else if (z.est === "espera") { if (z.q <= 0) { z.est = "cierra"; z.q = FASES[z.f][1]; z.x0 = z.x; z.z0 = z.z; z.r0 = z.r; avisar("La camanchaca avanza", "Entra al círculo blanco del mapa."); sonar("alarma"); } }
    else { const k = Math.min(1, 1 - z.q / FASES[z.f][1]); z.x = z.x0 + (z.sx - z.x0) * k; z.z = z.z0 + (z.sz - z.z0) * k; z.r = z.r0 + (z.sr - z.r0) * k; if (z.q <= 0) { z.x = z.sx; z.z = z.sz; z.r = z.sr; z.f++; if (z.f >= FASES.length) { z.est = "fin"; z.r = 0; z.sr = undefined; return; } z.est = "espera"; z.q = FASES[z.f][0]; prox(z); } }
    E.fuera = Math.hypot(E.x - z.x, E.z - z.z) > z.r; if (E.fuera && !E.plan && com.activo()) { E.golpe = (E.golpe || 0) + dt; if (E.golpe > 1) { E.golpe = 0; sonar("golpe"); if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) { /* sin vibracion */ } } const e = E.escudo; E.escudo = 0; com.herir(FASES[Math.min(z.f, FASES.length - 1)][3] * dt, "zona", "niebla"); E.escudo = e; } }
  function terminar() { const m = Math.floor(E.t / 60), s = Math.floor(E.t % 60), gano = E.puesto === 1; $("fTit").textContent = gano ? "¡Quedaste en pie!" : "Quedaste en el puesto " + E.puesto; $("fTxt").textContent = (gano ? "Eres el último en " + (E.sector || "La Serena") + "." : E.causa + " Eran " + (Combate.N + 1) + ".") + " Eliminaste a " + E.bajas + " y duraste " + m + " min " + s + " s."; const mj = +guarda.lee("mejor", 0); if (!mj || E.puesto < mj) guarda.pon("mejor", E.puesto); if (mj || !gano) $("fTxt").textContent += " Tu mejor puesto: " + (mj ? Math.min(mj, E.puesto) : E.puesto) + "."; pantalla("fin"); }
  function limitar() { const L = mapa.meta.limites, a = E.x, b = E.z; E.z = Math.max(L[1] + 3, Math.min(L[3] - 3, E.z)); E.x = Math.max(mundo.costaX(E.z) - (E.plan ? 60 : 9), Math.min(L[2] - 3, E.x)); return Math.abs(a - E.x) + Math.abs(b - E.z) > .001; }
  let avT = 0; function avisar(a, b) { const o = $("aviso"); o.textContent = a; if (b) { const s = document.createElement("small"); s.textContent = b; o.append(s); } o.classList.add("ver"); avT = b ? 4.2 : 2.2; }

  function mover(dt) {
    let jx = palo.x, jy = palo.y, m = Math.hypot(jx, jy); if (E.fuera_de_juego) { jx = jy = m = 0; soltar(); } if (tec.KeyA || tec.ArrowLeft) jx -= 1; if (tec.KeyD || tec.ArrowRight) jx += 1; if (tec.KeyW || tec.ArrowUp) jy -= 1; if (tec.KeyS || tec.ArrowDown) jy += 1;
    const l = Math.hypot(jx, jy), te = m < .05 && l > 0; if (l > 1) { jx /= l; jy /= l; } const int = Math.min(1, l), corre = te ? tec.ShiftLeft || tec.ShiftRight : m > .93;
    if (tactil && palo.id !== null && mira.id === null && !E.plan) E.yaw += jx * .75 * dt;
    const s = Math.sin(E.yaw), c = Math.cos(E.yaw), wx = c * jx - s * jy, wz = s * jx + c * jy, meta = E.plan ? 21 * int : (E.curando > 0 ? 3.2 : E.zoom > .5 ? 4.2 : corre ? 11 : 6.6) * int, enMar = mundo.hondo(E.x, E.z) < -.25; const obj = enMar && !E.plan ? meta * .55 : meta;
    E.vx = (E.vx || 0) + (wx / (int || 1) * obj * (int > 0) - (E.vx || 0)) * Math.min(1, dt * (E.aire ? 3 : 12)); E.vz = (E.vz || 0) + (wz / (int || 1) * obj * (int > 0) - (E.vz || 0)) * Math.min(1, dt * (E.aire ? 3 : 12));
    const n = Math.max(1, Math.ceil(Math.hypot(E.vx, E.vz) * dt / .3)); for (let i = 0; i < n; i++) { E.x += E.vx * dt / n; E.z += E.vz * dt / n; mundo.chocar(E, .42, E.y, 1.8); } const tope = limitar(); if (tope && !E.plan && int > 0 && !avT) avisar("Hasta aquí llega el mapa");
    E.vel = Math.hypot(E.vx, E.vz); const pega = !E.plan && (E.apunto > 0 || E.zoom > .3 || fuego); if (int > .1 || pega) { const q = pega ? -E.yaw : Math.atan2(-E.vx, -E.vz); let d = q - E.cara; d = Math.atan2(Math.sin(d), Math.cos(d)); E.cara += d * Math.min(1, dt * (pega ? 20 : 11)); }
    const piso = mundo.piso(E.x, E.z, E.y); const quiere = salto || tec.Space;
    if (E.plan) { E.vy += ((quiere ? -34 : -13) - E.vy) * Math.min(1, dt * 3); E.y += E.vy * dt; if (E.y <= piso + .02) { E.y = piso; E.plan = false; E.aire = false; E.vy = 0; E.saltoSuelto = false; sonar("aterriza"); } }
    else { if (!quiere) E.saltoSuelto = true; if (!E.aire && quiere && E.saltoSuelto) { E.vy = 9.6; E.aire = true; E.saltoSuelto = false; sonar("salto"); } if (E.aire || E.y > piso + .02) { if (!E.aire && E.y - piso < .55) { E.y = piso; } else { E.aire = true; E.vy -= 25 * dt; E.y += E.vy * dt; if (E.vy <= 0 && E.y <= piso) { E.y = piso; if (E.vy < -9) sonar("aterriza"); E.vy = 0; E.aire = false; } } } else E.y = piso; } if (!E.plan) agua.pisar(E, E.vel, E.vx, E.vz, dt, f => sonar("agua", 0, f)); }
  function sectorEn(x, z) { for (const s of mapa.sectores) if (Mundo.dentro(s.p, x, z)) return s.n; return ""; }

  // ---------- camara ----------
  const piv = new T.Vector3();
  function camara(dt) {
    if (E.modo === "portada" || E.modo === "elegir") { const a = (quieto ? 0 : reloj * .05) + 3.55, f = B.faro, por = cam.aspect < 1, d = por ? 88 : 62; cam.position.set(f.x + Math.sin(a) * d, 13 + 4 * Math.sin(a * 1.3), f.z + Math.cos(a) * d); cam.lookAt(f.x, por ? 17 : 12.5, f.z); if (!por) cam.rotateY(.24); return; }
    const alto = E.plan ? 2.2 : 2.2, s = Math.sin(E.yaw), c = Math.cos(E.yaw), cp = Math.cos(E.pit), sp = Math.sin(E.pit), ob = E.plan ? 9.5 : 5.2 - 1.5 * (E.zoom || 0), lado = E.plan ? .45 : .95 + .25 * (E.zoom || 0); let d = ob;
    piv.set(E.x + c * lado, E.y + alto, E.z + s * lado); if (mundo.tapado(piv.x, piv.y, piv.z)) piv.set(E.x, E.y + alto, E.z);
    for (let q = .5; q <= ob; q += .35) if (mundo.tapado(piv.x - s * cp * q, piv.y + sp * q, piv.z + c * cp * q)) { d = Math.max(.6, q - .5); break; }
    E.dist += (d - E.dist) * Math.min(1, d < E.dist ? 1 : dt * 4); const r = E.dist; cam.position.set(piv.x - s * cp * r, Math.max(E.y > 1 ? .4 : .35, piv.y + sp * r), piv.z + c * cp * r); cam.rotation.set(-E.pit, -E.yaw, 0); per.g.visible = r > 1.3 && !E.fuera_de_juego; const f = fovB * (1 - (E.zoom || 0) * (1 - (com && com.arma() && Combate.ARMAS[com.arma().t].zoom || .62))); if (Math.abs(f - cam.fov) > .05) { cam.fov = f; cam.updateProjectionMatrix(); } }

  // ---------- calidad ----------
  const Q = { baja: [1, 480], media: [1.4, 720], alta: [2, 1100] }; let fovB = 60, lejos = 620, prC = 1.4, muestra = 0, cuenta = 0, autoN = 1;
  function aCalidad() { const v = $("calidad").value; const q = v === "auto" ? [[1, 420], [1.25, 620], [1.6, 950]][autoN = tactil ? 1 : 2] : Q[v]; prC = q[0]; lejos = q[1]; medir(); }
  function ajustar(ms) { muestra += ms; if (++cuenta < 90) return; const m = muestra / cuenta; muestra = cuenta = 0; if ($("calidad").value !== "auto" || E.modo !== "juego") return; if (m > 27 && autoN >= 0) { autoN--; if (autoN < 0) { prC = Math.max(.7, prC - .15); lejos = 360; } else { const q = [[1, 420], [1.25, 620], [1.6, 950]][autoN]; prC = q[0]; lejos = q[1]; } medir(); } }
  function medir() { if (!ren) return; const w = innerWidth, h = innerHeight; ren.setPixelRatio(Math.min(devicePixelRatio || 1, prC)); ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = fovB = w < h ? 74 : 60; cam.updateProjectionMatrix(); dp = Math.min(devicePixelRatio || 1, 2); const m = $("mini").firstElementChild, r = $("mini").clientWidth || 140; m.width = m.height = Math.round(r * dp); const b = $("brujula"); b.width = (b.clientWidth || 260) * dp; b.height = 34 * dp; }
  addEventListener("resize", () => { medir(); if (bot) bot.aplicar(); if (E.modo === "elegir" || E.modo === "mapa") { const x = V.x, z = V.z; encuadrar(E.modo === "mapa"); V.x = x; V.z = z; topeV(); pintarCarta(); } });

  // ---------- bucle ----------
  let ult = 0, reloj = 0, hudT = 0; let nb = 0;
  function bucle(ah) {
    if (!marcha) return; requestAnimationFrame(bucle); const ms = ah - ult; ult = ah; const dt = Math.min(.05, Math.max(0, ms / 1000)); if (ms < 200) ajustar(ms); paso(dt); }
  function paso(dt) {
    reloj += dt; const juega = E.modo === "juego", vivo = juega || (E.modo === "mapa" && zona && !E.plan);
    if (juega) combatir(dt);
    if (juega) { E.t += dt; mover(dt); } if (vivo) { if (!juega) { E.t += dt; E.vx = E.vz = E.vel = 0; } avanzarZona(dt); com.paso(dt, zona); if (E.finEn > 0 && (E.finEn -= dt) <= 0) { terminar(); return; } if (E.modo === "mapa" && E.fuera_de_juego) pantalla("juego"); }
    if (E.modo === "mapa" && !juega) { if ((hudT += dt) > .25) { hudT = 0; pintarCarta(); } }
    if (avT > 0) { avT -= dt; if (avT <= 0) { avT = 0; $("aviso").classList.remove("ver"); } }
    if (E.modo === "elegir" || E.modo === "mapa") return;   // la escena esta tapada por el mapa
    camara(dt);
    const enNiebla = juega && zona && Math.hypot(cam.position.x - zona.x, cam.position.z - zona.z) > zona.r && !E.plan; nb += ((enNiebla ? 1 : 0) - nb) * Math.min(1, dt * 2.5); if (nb < .002) nb = 0;
    const alt = Math.max(0, cam.position.y - 4), fa = (lejos + alt * 5) * (1 - nb) + 85 * nb, ne = (lejos * (mundo.real ? .16 : .24) + alt * 3) * (1 - nb) + 2 * nb; nf.copy(claro).lerp(gris, nb); escena.fog.color.copy(nf); escena.fog.near = ne; escena.fog.far = fa;
    const u = mundo.mar.material.uniforms; u.t.value = reloj; u.fc.value.copy(nf); u.fn.value = mundo.real ? ne + (900 - ne) * (1 - nb) : ne; u.ff.value = mundo.real ? fa + (9000 - fa) * (1 - nb) : fa; mundo.cielo.material.uniforms.niebla.value = nb * .96; mundo.lejos.visible = nb < .4; const fm = nb > .3; if (mundo.faroMat.fog !== fm) { mundo.faroMat.fog = fm; mundo.faroMat.needsUpdate = true; } mundo.haz.visible = fm; mundo.haz.rotation.y = reloj * .9;
    mundo.cielo.position.set(cam.position.x, 0, cam.position.z); mundo.lejos.position.set(cam.position.x, 0, cam.position.z); mundo.visibles(cam.position.x, cam.position.z, fa);
    const p = juega || E.modo === "pausa" || E.modo === "acomodar" || E.modo === "fin"; per.g.visible = p && per.g.visible !== false; if (p && com.arma()) { per.g.position.set(E.x, E.y, E.z); per.g.rotation.y = E.cara; const ar = com.arma(); per.animar(reloj, E.vel, E.aire, E.plan, ar.t !== "chala" || E.apunto > 0, E.apunto > 0 || E.zoom > .3 || fuego ? E.pit : .25); const h = mundo.piso(E.x, E.z, E.y); per.sombra.position.set(E.x, Math.max(0, h) + .04, E.z); per.sombra.visible = E.y - h < 40 && !E.fuera_de_juego; per.sombra.scale.setScalar(1 + Math.min(3, (E.y - h) * .12)); } else { per.g.visible = false; per.sombra.visible = false; }
    { const v = mundo.pozas.material.uniforms; v.t.value = reloj; v.fc.value.copy(nf); v.fn.value = ne; v.ff.value = fa; } agua.paso(juega || E.modo === "portada" ? dt : 0, reloj, cam, ren.domElement.height * .5, escena.fog);
    muro.visible = !!zona && p; if (muro.visible) { muro.position.set(zona.x, 85, zona.z); muro.scale.set(zona.r, 170, zona.r); muro.material.uniforms.t.value = reloj; muro.material.uniforms.r.value = zona.r; muro.material.uniforms.a0.value = 1 - nb; }
    rayo.visible = p && !!E.meta; if (E.meta) { rayo.position.set(E.meta.x, 130, E.meta.z); if (Math.hypot(E.meta.x - E.x, E.meta.z - E.z) < 6 && !E.plan) { E.meta = null; avisar("Llegaste a tu marca"); sonar("clic"); } }
    if (juega && (hudT += dt) > .045) { hudT = 0; tablero(); }
    mundo.alumbrar(ren, cam.position.x, cam.position.z, cam.position.y); if (mundo.real && efectos()) { if (!rev) { rev = Real.revelado(ren); rev.limpia(); rev.dibujar(escena, cam, nb, reloj); if (!rev.sirve()) { sinEfectos = true; ren.setRenderTarget(null); ren.render(escena, cam); } } else rev.dibujar(escena, cam, nb, reloj); } else ren.render(escena, cam); if (juega) numeros(dt); marSuena(); }
  let zt = "", vt = -1, mt = "";
  function tablero() {
    Carta.mini($("mini").firstElementChild, B, E, zona, E.meta, E.plan ? 300 : 150, com.cajas());
    const mar = [{ a: Math.atan2(B.faro.x - E.x, -(B.faro.z - E.z)), c: "#fff0c9" }]; if (E.meta) mar.push({ a: Math.atan2(E.meta.x - E.x, -(E.meta.z - E.z)), c: "#d43f2c" }); Carta.brujula($("brujula"), E.yaw, mar);
    const s = sectorEn(E.x, E.z); if (s && s !== E.sector) { E.sector = s; $("sector").textContent = s; if (!E.plan && !avT) avisar(s); }
    let t = ""; if (zona) { const q = Math.max(0, Math.ceil(zona.q)), r = Math.floor(q / 60) + ":" + String(q % 60).padStart(2, "0"); t = zona.est === "fin" ? "Sin refugio" : (zona.est === "espera" ? "Se cierra en " : "Cerrándose ") + r; if (E.fuera) t = "¡Sal de la niebla! " + r; } if (t !== zt) { zt = t; $("zona").textContent = t; $("zona").hidden = !t; $("zona").classList.toggle("alerta", !!E.fuera && !!zona); }
    pelea(); const v = Math.ceil(E.vida); if (v !== vt) { vt = v; const b = $("bVida"); b.style.width = v + "%"; b.style.background = v > 55 ? "#7ccf4a" : v > 25 ? "#ffc93a" : "#d43f2c"; } $("niebla").style.opacity = E.fuera && zona && !E.plan ? 1 : 0; if (!zona) $("zona").hidden = true;
    const m = E.meta ? "Marca a " + Math.round(Math.hypot(E.meta.x - E.x, E.meta.z - E.z)) + " m" : ""; if (m !== mt) { mt = m; $("meta").textContent = m; $("meta").hidden = !m; }
    if (!E.plan && !avT) for (const h of mapa.hitos) if (h.k === "estatua" && !h.visto && Math.hypot(h.x - E.x, h.z - E.z) < 5) { h.visto = true; avisar(h.n, "Escultura de la avenida"); } }

  // ---------- combate: disparo, ayuda y tablero ----------
  let fuego = false, listo = true, sinCand = false; const gat = { id: null, x: 0, y: 0 };
  function combatir(dt) {
    if (E.fuera_de_juego || !com.arma()) return; const quiere = E.apunta && !E.plan ? 1 : 0; E.zoom = (E.zoom || 0) + (quiere - (E.zoom || 0)) * Math.min(1, dt * 11); if (E.zoom < .01) E.zoom = 0; if (!E.conZona || E.plan) return;
    const ay = tactil ? $("ayudaP").value : "0", en = ay !== "0" && com.asistir(dt, true); E.enMira = en; let tira = fuego; const a = com.arma(); if (ay === "1" && en && E.curando <= 0) tira = listo = true; if (tira && (Combate.ARMAS[a.t].auto || listo || tactil)) { com.disparar(); if (!tactil) listo = false; } if (!fuego) listo = true; }
  const SIL = { chala: "M3 15c0-4 6-5 13-5h16c5 0 8 2 8 5s-3 5-8 5H14C7 20 3 19 3 15zM12 10c2-6 12-6 14 0h-4c-2-3-5-3-7 0z", chicharra: "M8 7h28v7H22l-2 3h-3l-2 9H8l3-12H8z", pampilla: "M2 8h30V6h3v2h7v4h-7v2h-9l1 11h-6l-2-11h-4l-2 6H8l1-6H2z", copao: "M2 9h12l3-1h25v3H26v2h16v2H17l-4 1-3 7H2z", ojo: "M1 11h11V6h13v3h18v3H25v2h-9l-2 7h-5l1-6H1z", papayas: "M3 7h27l5-3h6v16h-6l-5-3H18l-2 7h-5l1-7H3z" };
  const cel = [...$("ranuras").children]; let firma = "", fc = "", tj = -1;
  function pelea() {
    let f = E.sel + "|"; E.inv.forEach(a => { f += a ? a.t + a.g + "," + a.b + "," + a.r + ";" : "-"; }); if (f !== firma) { firma = f; cel.forEach((b, i) => { const a = E.inv[i]; b.className = i === E.sel ? "act" : ""; b.setAttribute("aria-label", a ? Combate.nombreArma(a) : "Vacío"); b.style.color = a ? Combate.GRADO[a.g].c : ""; b.innerHTML = a ? '<svg viewBox="0 0 44 26"><path d="' + SIL[a.t] + '"/></svg>' + (Combate.ARMAS[a.t].m ? "<small>" + a.b + "/" + a.r + "</small>" : "") : ""; }); $("mirar").classList.toggle("vacio", !E.sel); $("recargar").classList.toggle("vacio", !E.sel); }
    const c = com.vivos() + "|" + E.bajas; if (c !== fc) { fc = c; $("cuenta").innerHTML = "Quedan <b>" + com.vivos() + "</b> · Bajas <b>" + E.bajas + "</b>"; }
    $("bEsc").style.width = Math.ceil(E.escudo) + "%"; const n = E.cura + E.escudo_n; $("nCurar").textContent = n; $("curar").classList.toggle("vacio", !n); $("punto").classList.toggle("blanco", !!E.enMira);
    const w = E.recarga > 0 ? 1 - E.recarga / Combate.ARMAS[com.arma().t].r : E.curando > 0 ? 1 - E.curando / 1.9 : -1; if (w !== tj) { tj = w; $("trabajo").hidden = w < 0; $("trabajo").firstElementChild.style.width = w * 100 + "%"; }
    const of = com.oferta(), bc = $("cambiar"); if (bc.hidden !== !(of && E.sel)) bc.hidden = !(of && E.sel); if (of && E.sel) bc.textContent = (tactil ? "Cambiar por " : "E: cambiar por ") + of; }
  const nums = []; { for (let i = 0; i < 10; i++) { const s = document.createElement("span"); $("numeros").append(s); nums.push({ s, t: 0 }); } } let iN = 0; const pn = new T.Vector3();
  function numero(x, y, z, n, c) { const q = nums[iN = (iN + 1) % nums.length]; Object.assign(q, { x: x + (Math.random() - .5) * .5, y, z, t: .8 }); q.s.textContent = n; q.s.style.color = c ? "#ffc93a" : "#fff"; q.s.style.fontSize = c ? "32px" : "24px"; }
  function numeros(dt) {
    for (const q of nums) if (q.t > 0) { q.t -= dt; q.y += dt * 1.3; pn.set(q.x, q.y, q.z).project(cam); if (q.t <= 0 || pn.z > 1) { q.s.style.opacity = 0; continue; } q.s.style.opacity = Math.min(1, q.t * 3); q.s.style.transform = "translate(" + ((pn.x + 1) / 2 * innerWidth - 12).toFixed(1) + "px," + ((1 - pn.y) / 2 * innerHeight - 12).toFixed(1) + "px)"; }
    const m = Math.max(0, E.marca || 0); $("acierto").style.opacity = m > 0 ? 1 : 0; if (m > 0) $("acierto").setAttribute("class", E.marcaC ? "cab" : ""); const g = Math.max(0, E.golpeado || 0); $("sangre").style.opacity = Math.min(1, g * 1.6); $("flecha").style.opacity = g > 0 && E.golpeA !== undefined ? 1 : 0; if (g > 0) $("flecha").style.transform = "rotate(" + ((E.golpeA || 0) - E.yaw) + "rad)"; }
  function historia(t, mio) { const o = $("historia"), d = document.createElement("div"); d.textContent = t; if (mio) d.className = "mio"; o.prepend(d); while (o.children.length > 4) o.lastChild.remove(); setTimeout(() => d.remove(), 6500); }

  // ---------- controles ----------
  const sens = () => $("sens").value / 100 * (1 - .55 * (E.zoom || 0)); const zp = $("escena");
  const baseP = { x: 100, y: innerHeight - 104, d: 124, z: false }; let bot = null;
  function verPalo() { const o = $("palo"); if (palo.id === null) { o.style.left = baseP.x + "px"; o.style.top = baseP.y + "px"; o.style.setProperty("--x", "0px"); o.style.setProperty("--y", "0px"); o.style.opacity = E.modo === "acomodar" ? .95 : .55; } else { o.style.left = palo.x0 + "px"; o.style.top = palo.y0 + "px"; o.style.setProperty("--x", palo.x * 46 + "px"); o.style.setProperty("--y", palo.y * 46 + "px"); o.style.opacity = 1; } }
  zp.addEventListener("pointerdown", e => { if (E.modo !== "juego") return; audio(); if (e.pointerType === "mouse") { if (e.button === 2) { E.apunta = true; return; } if (e.button) return; if (document.pointerLockElement === zp || sinCand) fuego = E.conZona && !E.plan; mira.id = e.pointerId; mira.x = e.clientX; mira.y = e.clientY; if (zp.requestPointerLock) try { const r = zp.requestPointerLock(); if (r && r.catch) r.catch(() => { sinCand = true; }); } catch (q) { sinCand = true; } return; } try { zp.setPointerCapture(e.pointerId); } catch (q) { /* puntero sintetico */ } const lado = baseP.z ? e.clientX > innerWidth * .55 : e.clientX < innerWidth * .45; if (palo.id === null && (lado || Math.hypot(e.clientX - baseP.x, e.clientY - baseP.y) < baseP.d * .6)) { palo.id = e.pointerId; palo.x0 = Math.max(66, Math.min(innerWidth - 66, e.clientX)); palo.y0 = Math.min(innerHeight - 66, e.clientY); palo.x = palo.y = 0; verPalo(); } else if (mira.id === null) { mira.id = e.pointerId; mira.x = e.clientX; mira.y = e.clientY; } });
  function girar(dx, dy, f) { E.yaw += dx * f * sens(); E.pit = Math.max(-.5, Math.min(1.15, E.pit + dy * f * .8 * sens())); }
  addEventListener("pointermove", e => { if (E.modo !== "juego") return; if (document.pointerLockElement === zp) { girar(e.movementX || 0, e.movementY || 0, .0024); return; } if (e.pointerId === palo.id) { let x = (e.clientX - palo.x0) / 46, y = (e.clientY - palo.y0) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } palo.x = x; palo.y = y; verPalo(); } else if (e.pointerId === gat.id) { girar(e.clientX - gat.x, e.clientY - gat.y, .0062); gat.x = e.clientX; gat.y = e.clientY; } else if (e.pointerId === mira.id) { girar(e.clientX - mira.x, e.clientY - mira.y, e.pointerType === "mouse" ? .004 : .0062); mira.x = e.clientX; mira.y = e.clientY; } });
  const suelta = e => { if (e.pointerId === palo.id) { palo.id = null; palo.x = palo.y = 0; verPalo(); } if (e.pointerId === gat.id) { gat.id = null; fuego = false; } if (e.pointerType === "mouse") { if (e.button === 2) E.apunta = false; else fuego = false; } if (e.pointerId === mira.id) mira.id = null; }; addEventListener("pointerup", suelta); addEventListener("pointercancel", suelta);
  { const b = $("saltar"); b.addEventListener("pointerdown", e => { e.preventDefault(); if (E.modo === "juego") salto = true; }); const f = () => { salto = false; }; b.addEventListener("pointerup", f); b.addEventListener("pointercancel", f); b.addEventListener("pointerleave", f); }
  $("fuego").addEventListener("pointerdown", e => { e.preventDefault(); if (E.modo !== "juego") return; audio(); gat.id = e.pointerId; gat.x = e.clientX; gat.y = e.clientY; fuego = true; });
  [["recargar", () => com.recargar()], ["curar", () => com.curar()], ["mirar", () => { E.apunta = !E.apunta; }], ["cambiar", () => com.cambiar()]].forEach(q => $(q[0]).addEventListener("pointerdown", e => { e.preventDefault(); if (E.modo === "juego" && !E.fuera_de_juego) q[1](); }));
  cel.forEach((b, i) => b.addEventListener("pointerdown", e => { e.preventDefault(); if (E.modo === "juego" && !E.fuera_de_juego) com.sacar(i); }));
  addEventListener("wheel", e => { if (E.modo === "juego" && Math.abs(e.deltaY) > 3 && reloj - ultR > .12) { ultR = reloj; com.rotar(e.deltaY > 0 ? 1 : -1); } }, { passive: true }); let ultR = 0;
  addEventListener("keydown", e => { if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return; if (E.modo === "juego" && /^(Space|Arrow|Key[WASD])/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (E.modo === "juego") { tec[e.code] = true; if (!E.fuera_de_juego && com) { if (/^Digit[1-4]$/.test(e.code)) com.sacar(e.code[5] - 1); else if (e.code === "KeyR") com.recargar(); else if (e.code === "KeyQ") com.curar(); else if (e.code === "KeyE") com.cambiar(); } } if (e.code === "KeyM") E.modo === "mapa" ? pantalla("juego") : E.fuera_de_juego || verMapa(); else if (e.code === "KeyP" || e.code === "Escape") { if (E.modo === "juego") pantalla("pausa"); else if (E.modo === "pausa" || E.modo === "mapa") pantalla("juego"); } });
  addEventListener("keyup", e => { tec[e.code] = false; }); addEventListener("blur", soltar); document.addEventListener("contextmenu", e => e.preventDefault()); document.addEventListener("visibilitychange", () => { if (document.hidden && E.modo === "juego") pantalla("pausa"); });
  document.addEventListener("click", () => { if (E.modo === "juego" && document.activeElement) document.activeElement.blur(); });
  $("bJugar").onclick = () => { audio(); elegir(true); }; $("bPasear").onclick = () => { audio(); elegir(false); }; $("mSaltar").onclick = caer; $("mCerrar").onclick = () => pantalla(E.modo === "elegir" ? "portada" : "juego"); $("mCentrar").onclick = () => { V.x = E.x; V.z = E.z; topeV(); pintarCarta(); }; $("mini").onclick = verMapa; $("bPausa").onclick = $("pSeguir").onclick = () => pantalla(E.modo === "juego" ? "pausa" : "juego"); $("dificultad").onchange = () => guarda.pon("dificultad", $("dificultad").value); $("ayudaP").onchange = () => guarda.pon("ayudaP", $("ayudaP").value);
  $("pSalir").onclick = $("fSalir").onclick = () => { com.limpiar(); zona = null; E.fuera = false; pantalla("portada"); }; $("fOtra").onclick = () => elegir(E.conZona);
  $("bVista").onclick = () => { const d = document; try { const r = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen({ navigationUI: "hide" }); if (r && r.catch) r.catch(() => { avisar("Aquí no se puede", "Abre la página en Chrome para usar pantalla completa."); }); } catch (e) { avisar("Aquí no se puede", "Abre la página en Chrome para usar pantalla completa."); } };
  $("calidad").onchange = () => { guarda.pon("calidad", $("calidad").value); aCalidad(); }; $("sens").onchange = () => guarda.pon("sens", $("sens").value); $("sonido").onchange = () => { guarda.pon("sonido", $("sonido").value); if (vol) vol.gain.value = $("sonido").value === "1" ? .5 : 0; };

  // ---------- sonido hecho por codigo ----------
  let ac = null, vol = null, olas = null, rui = null;
  function audio() { if (ac) { if (ac.state === "suspended") ac.resume().catch(() => { }); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ac = new A(); vol = ac.createGain(); vol.gain.value = $("sonido").value === "1" ? .5 : 0; vol.connect(ac.destination); const b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 6; } const nb2 = rui = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate), d2 = nb2.getChannelData(0); for (let i = 0; i < d2.length; i++) d2[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; olas = ac.createGain(); olas.gain.value = 0; s.connect(olas); olas.connect(vol); s.start(); } catch (e) { ac = null; } }
  function marSuena() { if (!olas) return; const c = E.modo === "juego" ? Math.max(0, 1 - Math.max(0, E.x - mundo.costaX(E.z)) / 260) : .25; olas.gain.value = E.plan ? .3 : c * (.32 + .16 * Math.sin(reloj * .75)); }
  function nota(f, t, d, v, tipo, f2) { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = tipo || "triangle"; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g); g.connect(vol); o.start(n); o.stop(n + d); }
  function golpeR(f, d, v, f2) { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime; s.buffer = rui; q.type = "lowpass"; q.frequency.setValueAtTime(f, n); q.frequency.exponentialRampToValueAtTime(f2 || f * .2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); s.connect(q); q.connect(g); g.connect(vol); s.start(n, Math.random() * .2, d); }
  function sonar(q, dist, fz) { if (!ac || ac.state !== "running") return; const L = dist ? Math.max(0, 1 - dist / 180) : 1, v = L * L; if (v < .01) return; ({
    chala: () => { golpeR(1800, .1, .25 * v, 500); }, chicharra: () => { golpeR(3800, .13, .5 * v); nota(420, 0, .08, .25 * v, "square", 120); }, pampilla: () => { golpeR(3000, .08, .38 * v); nota(300, 0, .05, .2 * v, "square", 110); }, copao: () => { golpeR(2300, .3, .85 * v); nota(170, 0, .16, .5 * v, "sine", 45); }, ojo: () => { golpeR(5200, .4, .75 * v); nota(700, 0, .22, .3 * v, "sawtooth", 80); }, papayas: () => nota(210, 0, .2, .6 * v, "sine", 70), agua: () => { golpeR(1500, .16 + .2 * (fz || .3), (.10 + .28 * (fz || .3)) * v, 350); }, explota: () => { golpeR(1500, .55, 1 * v, 60); nota(110, 0, .4, .7 * v, "sine", 32); },
    acierto: () => nota(980, 0, .06, .28), cabeza: () => { nota(1250, 0, .07, .32); nota(1700, .06, .09, .3); }, baja: () => [660, 880, 1175].forEach((f, i) => nota(f, i * .07, .16, .32)), herido: () => golpeR(700, .14, .5, 120), silba: () => nota(2400, 0, .09, .07, "sine", 1100), seco: () => nota(180, 0, .05, .3, "square"), recarga: () => { nota(320, 0, .05, .25, "square"); nota(480, .22, .06, .25, "square"); }, toma: () => { nota(520, 0, .07, .25); nota(780, .06, .1, .25); }, caja: () => { golpeR(900, .2, .5, 200); [523, 659, 988].forEach((f, i) => nota(f, .06 + i * .07, .2, .28)); }, cura: () => [440, 554, 659].forEach((f, i) => nota(f, i * .08, .2, .28)), clic: () => nota(660, 0, .09, .25), salto: () => nota(260, 0, .18, .28, "triangle", 560), aterriza: () => nota(170, 0, .16, .5, "sine", 60), golpe: () => nota(150, 0, .14, .3, "sawtooth", 90), viento: () => nota(300, 0, .7, .2, "sine", 900), alarma: () => [0, .28, .56].forEach(t => nota(520, t, .24, .3, "square", 390)), gana: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * .13, .4, .35)), pierde: () => [392, 330, 262].forEach((f, i) => nota(f, i * .18, .4, .35)) }[q] || (() => { }))(); }

  // ---------- arranque; conserva la partida si la pagina se actualiza ----------
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => /juego|mapa|pausa/.test(E.modo) ? E.fuera_de_juego ? {} : { modo: "juego", E: Object.assign({}, E, { escudos: 0 }), zona, C: com.estado() } : {});
  window.FaroFinal = { E, V, paso, ren: () => ren, estilo: cambiarEstilo, camPaso: camara, solo: dt => { E.t += dt; combatir(dt); mover(dt); avanzarZona(dt); com.paso(dt, zona); if (E.finEn > 0 && (E.finEn -= dt) <= 0) terminar(); }, zonaSola: avanzarZona, com: () => com, bot: () => bot, fuego: v => { fuego = v; }, zona: () => zona, ponZona: z => { zona = z; }, mundo: () => mundo, camara: () => cam, escena: () => escena, caer: (x, z) => { punto = { x, z }; caer(); }, FASES };
  bot = Botones.crear({ tactil, lee: () => guarda.lee("botones", ""), pon: v => guarda.pon("botones", v), alPoner: (q, z) => { Object.assign(baseP, q, { z }); verPalo(); } });
  $("pBotones").hidden = !tactil; $("pBotones").onclick = () => { pantalla("acomodar"); bot.editar(true); }; $("eListo").onclick = () => { bot.editar(false); pantalla("pausa"); };
  verPalo();
  if (hot && hot.ready) hot.ready(iniciar); else iniciar(hot && hot.data);
})();
