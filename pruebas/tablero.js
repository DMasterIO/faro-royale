// Comprueba que los controles no se pisan entre ellos ni con el resto del tablero en pantallas de telefono. Uso: node tablero.js
const B = require("../web/botones.js"); let mal = 0;
for (const [w, h] of [[844, 390], [780, 360], [915, 412], [915, 340], [740, 330], [667, 375], [640, 360], [412, 915], [360, 640], [390, 700], [412, 780], [360, 740]]) for (const zurdo of [false, true]) {
  const r = B.lugar(w, h, { zurdo }), P = h > w, mm = Math.max(112, Math.min(.27 * Math.min(w, h), 184)), out = [...B.chocan(r, w, h)], fijo = { mini: [w - 10 - mm, 10, w - 10, 10 + mm], pausa: [10, 10, 114, 58] };
  if (P) { fijo.datos = [w - 200, mm + 20, w - 10, mm + 156]; } else fijo.datos = [w - mm - 210, 10, w - mm - 20, 154];
  for (const id of B.IDS) { const q = r[id], a = id === "abajo" ? (!P && w <= 779 ? 103 : 128) : q.d / 2, b = id === "abajo" ? 42 : q.d / 2; if (q.x - a < 0 || q.x + a > w || q.y - b < 0 || q.y + b > h) out.push(id + " fuera"); for (const k in fijo) { const f = fijo[k]; if (q.x - a < f[2] && q.x + a > f[0] && q.y - b < f[3] && q.y + b > f[1]) out.push(id + "/" + k); } }
  if (out.length) mal++; console.log(w, h, zurdo ? "zurdo" : "", out.length ? "CHOCAN " + out.join(", ") : "bien"); }
process.exit(mal ? 1 : 0);
