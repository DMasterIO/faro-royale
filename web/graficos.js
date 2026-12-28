/* Faro Royale: graficos del estilo caricatura. Ruido, relieve, aspereza, oclusion, emision, sombras suaves, luz bajo la piel,
   reflejo plano, causticas, luz de borde, bruma con haces, resplandor y curva ACES. Todo generado por codigo, sin imagenes.
   Los colores pintados siguen mandando: esto les agrega luz encima. El modo realista tiene lo suyo en realista.js. */
var Graf = (function () {
  "use strict";
  const T = THREE, SOL = Real.G.sol, DISCO = new T.Vector3(-0.52, 0.52, -0.46).normalize(); // de donde cae la luz, y donde se ve el sol
  const v = x => ({ value: x });
  // un solo juego de valores, compartido por todos los materiales
  const U = {
    uSol: v(SOL), uDisco: v(DISCO), uOjo: v(new T.Vector3()), uRu: v(null), uT: v(0), uNb: v(0), uFu: v(new T.Vector4(0, -99, 0, 0)),
    uSm: v(null), uSmM: v(new T.Matrix4()), uSmR: v(new T.Vector4(0, 0, 1, 0)), uPx: v(1 / 1024), // sombras: centro, radio, encendidas
    uDet: v(0), uBr: v(0), uDir: v(1), uFc: v(new T.Color(0xe4f0f4)), uFn: v(260), uFf: v(1100),
    uRe: v(null), uReM: v(new T.Matrix4()), uReOn: v(0), uCorta: v(0)
  };
  // nivel 0 liviano, 1 medio, 2 telefono bueno, 3 computador. n: lado del mapa de sombras, r: metros que cubre
  const NIV = [
    { det: 0, bruma: 0, som: 0, brillo: 0, aire: 0, espejo: 0, pasto: 0 },
    { det: 1, bruma: 1, som: 1, brillo: 1, aire: 0, espejo: 0, pasto: .5 },
    { det: 1, bruma: 1, som: 1, brillo: 1, aire: 1, espejo: 1, pasto: 1 },
    { det: 1, bruma: 1, som: 1, brillo: 1, aire: 1, espejo: 1, pasto: 1 }];
  const S = { on: false, gl2: false, fino: true, nivel: 1, plana: false, falla: false };

  // ======================= 2. ruido procedural =======================
  function azar(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const N = 256;
  function capas(sem, c0) { // suma de capas de ruido que se repite sin costura
    const o = new Float32Array(N * N), r = azar(sem); let am = 1; for (let c = c0; c <= 64; c *= 2) { const g = new Float32Array(c * c), k = c / N; for (let i = 0; i < c * c; i++) g[i] = r(); for (let y = 0; y < N; y++) { const Y = y * k, y0 = Y | 0; let b = Y - y0; b = b * b * (3 - 2 * b); const p = y0 * c, q = (y0 + 1) % c * c; for (let x = 0; x < N; x++) { const X = x * k, x0 = X | 0, x1 = (x0 + 1) % c; let a = X - x0; a = a * a * (3 - 2 * a); o[y * N + x] += am * ((g[p + x0] * (1 - a) + g[p + x1] * a) * (1 - b) + (g[q + x0] * (1 - a) + g[q + x1] * a) * b); } } am *= .55; }
    let mi = 1e9, ma = -1e9; for (const q of o) { if (q < mi) mi = q; if (q > ma) ma = q; } for (let i = 0; i < o.length; i++) o[i] = (o[i] - mi) / (ma - mi); return o; }
  function dato(w, h, d, fijo) { const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; t.fijo = fijo; return t; }
  let RU = null, crudo = null;
  function ruido() { if (RU) return RU; const A = crudo = capas(91, 4), B = capas(37, 8), d = new Uint8Array(N * N * 4), q = x => Math.max(0, Math.min(255, x)); // r y a: dos ruidos; g y b: pendiente del primero
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; d[i * 4] = A[i] * 255; d[i * 4 + 1] = q(128 + (A[y * N + (x + 1) % N] - A[y * N + (x + N - 1) % N]) * 1000); d[i * 4 + 2] = q(128 + (A[(y + 1) % N * N + x] - A[(y + N - 1) % N * N + x]) * 1000); d[i * 4 + 3] = B[i] * 255; } U.uRu.value = RU = dato(N, N, d, true); return RU; }

  // ======================= 3, 4 y 6. relieve, aspereza y emision de cada textura pintada =======================
  // Lee el dibujo y saca un mapa: rg = relieve, b = que tan pulido, a = que puede encenderse (vidrios o letras).
  function mapa(c, o) {
    o = o || {}; const W0 = c.width, H0 = c.height, k = o.paso || 1, w = W0 / k, h = H0 / k, D = c.getContext("2d").getImageData(0, 0, W0, H0).data, L = new Float32Array(w * h), G = new Uint8Array(w * h), E = new Uint8Array(w * h);
    const en = (a, b, q) => Math.max(0, Math.min(1, (q - a) / (b - a)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * k * W0 + x * k) * 4, r = D[i], g = D[i + 1], b = D[i + 2], j = (h - 1 - y) * w + x, vi = o.vidrio ? en(8, 44, b - r) * en(-22, 2, b - g) : 0, l = (r * .3 + g * .59 + b * .11) / 255; L[j] = l + (.42 - l) * vi; G[j] = 235 * vi + (o.pulido || 0) * 255 * (o.pule ? l : 1) * (1 - vi); E[j] = o.letras ? (r > 215 && g > 200 ? 255 : 90) : vi * 255; }
    { const M = L.slice(); for (let y = 0; y < h; y++) { const a = (y + h - 1) % h * w, b = y * w, c2 = (y + 1) % h * w; for (let x = 0; x < w; x++) { const p = (x + w - 1) % w, q = (x + 1) % w; L[b + x] = (M[b + x] * 4 + (M[a + x] + M[c2 + x] + M[b + p] + M[b + q]) * 2 + M[a + p] + M[a + q] + M[c2 + p] + M[c2 + q]) / 16; } } } // sin granos del dibujo
    const d = new Uint8Array(w * h * 4), f = (o.f || 2) * (k > 1 ? 1.8 : 1.3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = y * w + x, dx = L[y * w + (x + w - 1) % w] - L[y * w + (x + 1) % w], dy = L[(y + h - 1) % h * w + x] - L[(y + 1) % h * w + x], nx = dx * f, ny = dy * f, l = Math.hypot(nx, ny, 1); d[j * 4] = (nx / l * .5 + .5) * 255; d[j * 4 + 1] = (ny / l * .5 + .5) * 255; d[j * 4 + 2] = G[j]; d[j * 4 + 3] = E[j]; }
    return dato(w, h, d); }
  // colores que brillan solos o que son pulidos: van en el cuarto canal del color de cada vertice (hasta 0,5 pulido; desde 0,5 emite)
  const MARCA = { "#2f4a78": .45, "#46608c": .45, "#3f8fae": .45, "#3d5f86": .45, "#2f5f92": .45, "#9fe3ee": .45, "#a9bcc0": .42, "#a8cfd6": .42, "#1c2c4a": .44, "#d7dde2": .36, "#e6ebef": .34, "#d9a441": .36,
    "#fff1ae": .86, "#ffeaa0": .92, "#ffe27a": 1, "#a9f0f2": .74, "#fff6b8": .74, "#ff4b3a": .74, "#d23a2c": .9 };

  // ======================= trozos de codigo para la tarjeta de video =======================
  const COM = `
  uniform vec3 uSol,uDisco,uOjo; uniform float uT,uNb,uDir,uBr; uniform sampler2D uRu;
  vec3 cieloG(vec3 d){ float h=max(d.y,0.0); vec3 k=mix(vec3(0.90,0.945,0.955),vec3(0.52,0.79,0.96),smoothstep(0.0,0.20,h)); k=mix(k,vec3(0.15,0.45,0.86),smoothstep(0.2,0.9,h)); k+=vec3(0.24,0.19,0.09)*smoothstep(0.80,1.0,dot(d,uDisco)); return mix(k,vec3(0.80,0.83,0.88),uNb*0.96); }
  // 14. ACES con margen: los blancos pintados se abren antes de la curva para que el sol y los brillos no se quemen
  vec3 acesG(vec3 c){ c=max(c,vec3(0.0)); float m=min(min(c.r,min(c.g,c.b)),1.0); vec3 x=pow(c,vec3(2.2))*0.84*(1.0+0.9*m*m*m*m); x=(x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14); x=pow(clamp(x,0.0,1.0),vec3(0.4545)); return clamp(mix(vec3(dot(x,vec3(0.3,0.59,0.11))),x,1.16),0.0,1.0); }
  vec3 salidaG(vec3 c){ return uDir>0.5?acesG(c):c; }
  // 10. causticas: dos ruidos que se cruzan dejan hilos de luz
  float cauG(vec2 p){ float a=texture2D(uRu,p*0.060+vec2(uT*0.011,uT*0.004)).r, b=texture2D(uRu,p.yx*0.053-vec2(uT*0.007,uT*0.012)).a; float c=1.0-min(1.0,abs(a-b)*5.0); c*=c; return c*c; }
  `;
  const SOM = `
  #ifdef GRAF2
  uniform highp sampler2DShadow uSm; uniform mat4 uSmM; uniform vec4 uSmR; uniform float uPx;
  // 7. sombra del sol con borde suave; 1 es a pleno sol
  float somG(vec3 p){ if(uSmR.w<0.5) return 1.0; vec3 q=(uSmM*vec4(p,1.0)).xyz; vec2 d=abs(q.xy-0.5)*2.0; float b=max(d.x,d.y); if(b>0.99||q.z>1.0) return 1.0; q.z-=0.0009; vec2 e=vec2(uPx);
    float s=texture(uSm,vec3(q.xy+vec2(-0.5,-1.4)*e,q.z))+texture(uSm,vec3(q.xy+vec2(1.4,-0.5)*e,q.z))+texture(uSm,vec3(q.xy+vec2(0.5,1.4)*e,q.z))+texture(uSm,vec3(q.xy+vec2(-1.4,0.5)*e,q.z)); s*=0.25;
    #ifdef FINO
    s=s*0.5+0.125*(texture(uSm,vec3(q.xy+vec2(-2.2,-2.0)*e,q.z))+texture(uSm,vec3(q.xy+vec2(2.0,-2.2)*e,q.z))+texture(uSm,vec3(q.xy+vec2(2.2,2.0)*e,q.z))+texture(uSm,vec3(q.xy+vec2(-2.0,2.2)*e,q.z)));
    #endif
    return mix(s,1.0,smoothstep(0.88,0.98,b)); }
  float somU(vec3 p){ vec3 q=(uSmM*vec4(p,1.0)).xyz; vec2 d=abs(q.xy-0.5); if(max(d.x,d.y)>0.495) return 1.0; return texture(uSm,vec3(q.xy,q.z-0.001)); }
  #else
  float somG(vec3 p){ return 1.0; }
  #endif
  `;
  const defs = () => (S.gl2 ? "#define GRAF2\n" : "") + (S.fino ? "#define FINO\n" : "");

  // o: pie, hojas, gente, objeto, suelo, brizna, faro, tex (mapa de relieve), letras
  function pintar(m, o) {
    o = o || {}; ruido(); const tx = o.tex ? v(o.tex) : null, liso = o.gente || o.objeto; m.fog = false; m.extensions = { derivatives: true };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); if (tx) s.uniforms.uTx = tx;
      let vs = "\n#define GRAF\nvarying vec3 vR; uniform vec3 uOjo; uniform float uT;\n" + (liso ? "attribute vec4 nn; varying vec4 vNn;\n" : "");
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>" + vs)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (o.brizna ? "#ifdef USE_INSTANCING\n { vec3 b0=instanceMatrix[3].xyz; float vv=position.y*position.y; transformed.x+=(sin(uT*1.9+b0.x*0.35+b0.z*0.21)*0.30+sin(uT*4.3+b0.z)*0.08)*vv; transformed.z+=cos(uT*1.5+b0.z*0.4)*0.2*vv; }\n#endif\n" : o.hojas ? "{ float vv=max(position.y-1.2,0.0)*0.013; transformed.x+=sin(uT*1.7+position.x*0.35+position.z*0.21)*vv; transformed.z+=cos(uT*1.3+position.z*0.4)*vv; }\n" : ""))
        .replace("#include <fog_vertex>", "{ vec4 q=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n q=modelMatrix*q; vR=q.xyz-uOjo; }" + (liso ? " vNn=vec4(normalize(mat3(modelMatrix)*nn.xyz),nn.w);" : ""));
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + defs() + "varying vec3 vR; uniform vec4 uFu; uniform float uDet,uFn,uFf,uReOn,uCorta; uniform vec3 uFc; uniform mat4 uReM;\n" + (liso ? "varying vec4 vNn;\n" : "") + (tx ? "uniform sampler2D uTx;\n" : "") + (o.suelo ? "uniform sampler2D uRe;\n" : "") + COM + SOM)
        .replace("#include <fog_fragment>", luz(o, !!tx, liso)); };
    const k = "graf" + [S.gl2, S.fino, !!o.pie, !!o.hojas, !!o.gente, !!o.objeto, !!o.suelo, !!o.brizna, !!o.faro, !!tx, !!o.letras].map(q => q ? 1 : 0).join("") + (o.celdas || ""); m.customProgramCacheKey = () => k; return m; }

  function luz(o, tx, liso) { return `{
    vec3 c=gl_FragColor.rgb, P=vR+uOjo; float z=length(vR); vec3 V=-vR/max(z,0.001);
    ${o.gente ? "if(uCorta>0.5&&P.y<0.02) discard;" : ""}
    ${liso ? "vec3 N=normalize(vNn.xyz); if(!gl_FrontFacing) N=-N;" : o.brizna ? "vec3 N=vec3(0.0,1.0,0.0);" : o.suelo ? "vec3 N=vec3(0.0,1.0,0.0);" : "vec3 N=cross(dFdx(vR),dFdy(vR)); { float l=length(N); N=l>0.0?N/l:V; } if(dot(N,V)<0.0) N=-N;"}
    #ifdef USE_COLOR_ALPHA
    float am=vColor.a;
    #else
    float am=0.0;
    #endif
    float gl=am<0.505?am*2.0:0.0, em=max(am-0.505,0.0)*2.02; vec3 Q=N, ec=c;
    float g=dot(N,uSol), pul=1.0;
    ${o.pie ? "c*=mix(vec3(0.80,0.74,0.90),vec3(1.0),smoothstep(-0.3,2.6,P.y));" /* 5. oclusion al pie de los muros */ : ""}
    { float l=dot(c,vec3(0.3,0.59,0.11)); c=max(mix(vec3(l),c,1.07),0.0); }
    ${tx ? `{ vec4 d=texture2D(uTx,vMapUv); float cer=smoothstep(110.0,30.0,z)*uDet; vec2 n=(d.xy*2.0-1.0)*cer*${o.suelo ? "0.9" : "1.0"};
      vec3 a=dFdx(vR), b=dFdy(vR); vec2 ua=dFdx(vMapUv), ub=dFdy(vMapUv); vec3 bp=cross(b,N), ap=cross(N,a), t=bp*ua.x+ap*ub.x, w=bp*ua.y+ap*ub.y; float k=max(dot(t,t),dot(w,w)); if(k>0.0) Q=normalize(N+(t*n.x+w*n.y)*inversesqrt(k));
      gl=max(gl,d.b); ${o.letras ? "em=d.a*0.55;" : o.suelo ? "" : `float cu=fract(sin(dot(vec3(floor(vMapUv*vec2(${o.celdas || "2.0,2.0"})),floor(N.x*4.0+N.z*9.0)),vec3(12.99,78.23,37.72)))*43758.55); em=max(em,d.a*step(0.62,cu)*0.55*smoothstep(0.0,0.5,uNb+0.10)); ec=mix(ec,vec3(1.0,0.74,0.40),step(0.001,d.a)*0.8);`} }` : ""}
    ${liso || o.brizna ? "" : `if(uDet>0.5){ // 2. ruido: rompe la repeticion del suelo, mancha los muros y pasa sombras de nubes
      vec3 a=abs(N); vec2 q=a.y>0.6?P.xz:a.x>a.z?P.zy:P.xy; vec4 r=texture2D(uRu,q*${o.suelo ? "0.021" : "0.047"}); c*=1.0+(r.r-0.5)*${o.suelo ? "0.26" : "0.13"}; ${o.suelo ? "c*=1.0+(texture2D(uRu,q*0.0043).a-0.5)*0.22;" : ""}
      ${tx || o.hojas ? "" : "vec2 n=(texture2D(uRu,q*0.31).gb-0.5)*0.55*smoothstep(45.0,12.0,z)*(1.0-gl); Q=normalize(N+(a.y>0.6?vec3(n.x,0.0,n.y):a.x>a.z?vec3(0.0,n.y,n.x):vec3(n.x,n.y,0.0)));"}
      ${o.suelo ? "gl=max(gl,smoothstep(0.55,0.95,r.a)*0.22);" : ""} }`}
    float nu=uDet>0.5?1.0-0.55*smoothstep(0.56,0.74,texture2D(uRu,P.xz*0.00105+vec2(uT*0.0011,uT*0.0004)).a)*(1.0-uNb):1.0;
    float sh=min(somG(P+N*0.12),nu)*mix(1.0,0.35,uNb);
    ${liso ? `// personas y objetos: luz propia, porque giran
      float gq=dot(Q,uSol), lz=smoothstep(-0.22,0.42,gq)*sh; vec3 base=c; c*=mix(mix(vec3(0.60,0.56,0.78),vec3(0.72,0.72,0.90),N.y*0.5+0.5),vec3(1.10,1.07,1.0),lz);
      ${o.gente ? `{ float pi=vNn.w; // 8. luz bajo la piel: el rojo asoma donde la luz termina y en los bordes a contraluz
        float te=smoothstep(-0.50,0.05,gq)*(1.0-smoothstep(0.05,0.55,gq)), co=max(dot(-V,uDisco),0.0); c+=base*vec3(0.42,0.08,0.02)*te*pi*(0.35+0.65*sh); c+=vec3(1.0,0.34,0.16)*pow(1.0-max(dot(N,V),0.0),2.0)*co*co*0.7*pi*sh; }` : ""}`
      : `{ float lf=${o.hojas ? "1.0" : "smoothstep(-0.02,0.22,g)"}; c*=mix(vec3(1.0),mix(vec3(0.75,0.70,0.86),vec3(0.58,0.60,0.80),max(N.y,0.0)),(1.0-sh)*lf); c*=1.0+(max(dot(Q,uSol),0.0)-max(g,0.0))*1.05*sh*lf+(Q.y-N.y)*0.28; }`}
    ${o.hojas ? "{ float co=max(dot(-V,uDisco),0.0); c+=c*vec3(0.95,1.0,0.22)*(co*co*co*0.85+0.10)*sh; } // 8. las hojas dejan pasar el sol" : ""}
    ${o.objeto ? "{ float sa=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); gl=max(gl,0.62); float me=smoothstep(0.34,0.12,sa); vec3 r=cieloG(reflect(-V,Q)); r=mix(vec3(0.50,0.46,0.44),r,smoothstep(-0.15,0.10,reflect(-V,Q).y)); c=mix(c,c*0.55+r*(0.30+c*0.8),me*0.55); } // metal: refleja cielo y suelo" : ""}
    ${o.gente ? "gl=max(gl,0.16);" : ""}
    float nv=max(dot(Q,V),0.0), fr=pow(1.0-nv,5.0);
    if(gl>0.02&&uDet>0.5){ // 4. aspereza: lo pulido refleja nitido, lo aspero apenas
      vec3 R=reflect(-V,Q); float pw=mix(6.0,260.0,gl*gl); vec3 H=normalize(uDisco+V); float es=pow(max(dot(Q,H),0.0),pw)*gl*mix(0.35,3.2,gl)*sh*(1.0-uNb);
      vec3 r=cieloG(R); r=mix(vec3(0.62,0.58,0.55),r,smoothstep(-0.10,0.12,R.y)); ${o.objeto || o.gente ? "" : "c=mix(c,r,gl*(0.10+0.80*fr)*(gl>0.6?1.0:0.45));"}
      ${o.suelo ? `if(gl>0.55&&uReOn>0.5){ vec4 w=uReM*vec4(P.x,0.0,P.z,1.0); vec4 e=texture2D(uRe,w.xy/w.w+Q.xz*0.02); c=mix(c,e.rgb,e.a*(0.18+0.75*fr)); } // arena mojada` : ""}
      c+=vec3(1.0,0.90,0.70)*es; }
    ${liso ? `{ // 11. luz de borde: sol, camanchaca o fuego, y crece a contraluz
      float b=pow(1.0-max(dot(N,V),0.0),3.0), co=max(dot(-V,uDisco),0.0); vec3 k=mix(vec3(1.0,0.84,0.55)*(0.30+1.5*co*co)*(0.45+0.55*sh),vec3(0.62,0.74,1.0)*0.55,uNb); c+=k*b*${o.objeto ? "0.8" : "1.0"}; }` : ""}
    if(uFu.w>0.01){ vec3 d=uFu.xyz-P; float q=dot(d,d); vec3 l=d*inversesqrt(q+0.01); float a=uFu.w/(1.0+q*0.045); c+=(c*vec3(1.05,0.46,0.12)*max(dot(Q,l),0.12)${liso ? "+vec3(0.9,0.38,0.08)*pow(1.0-max(dot(N,V),0.0),2.0)*(0.4+0.6*max(dot(N,l),0.0))" : ""})*a; }
    ${o.gente ? "if(P.y<0.02){ c=mix(c,vec3(0.16,0.55,0.66),0.30)+vec3(0.55,0.75,0.60)*cauG(P.xz+N.xz)*0.8; }" : ""}
    if(em>0.01) c=mix(c,ec*mix(1.05,2.7,uNb),min(1.0,em))+ec*em*mix(${o.letras ? "0.18" : "0.34"},1.3,uNb); // 6. emision: de dia apenas; en la camanchaca se encienden faroles, letreros y ventanas
    // 12. bruma baja que toma el color del sol, y la niebla de lejos
    float fo=smoothstep(uFn,uFf,z)${o.faro ? "*uNb" : ""}; vec3 fc=uFc;
    if(uBr>0.0){ float y0=max(uOjo.y,0.0)/6.0, y1=max(P.y,0.0)/6.0, dy=y1-y0, ta=abs(dy)>0.01?(exp(-y0)-exp(-y1))/dy:exp(-y0); float n=texture2D(uRu,P.xz*0.0031+vec2(uT*0.004,uT*0.0017)).r; float br=1.0-exp(-z*0.0013*ta*uBr*(0.35+1.3*n)); float so=pow(max(dot(-V,uDisco),0.0),5.0); fc=mix(fc,vec3(1.0,0.90,0.74),so*0.75*(1.0-uNb)); fo=1.0-(1.0-fo)*(1.0-br*0.62); }
    c=mix(c,fc,fo*(1.0-0.45*min(1.0,em)*uNb)); gl_FragColor.rgb=salidaG(c); }`; }

  // normales suaves por angulo, y cuanto hay de piel en cada vertice (piel: color rgb o nada)
  function normales(g, piel) {
    const p = g.attributes.position.array, k = g.attributes.color, n = p.length / 3, F = new Float32Array(n * 3), o = new Float32Array(n * 4), M = new Map(), q = i => Math.round(p[i * 3] * 500) + "," + Math.round(p[i * 3 + 1] * 500) + "," + Math.round(p[i * 3 + 2] * 500);
    const c = [0, 0, 0]; for (let i = 0; i < n * 3; i++) c[i % 3] += p[i] / n;
    for (let i = 0; i < n; i += 3) { const a = i * 3, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let j = 0; j < 3; j++) { F[a + j * 3] = x; F[a + j * 3 + 1] = y; F[a + j * 3 + 2] = z; const e = q(i + j); let l = M.get(e); if (!l) M.set(e, l = []); l.push(i + j); } }
    for (const l of M.values()) for (const i of l) { const x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2], L = Math.hypot(x, y, z) || 1; let sx = 0, sy = 0, sz = 0; for (const j of l) { const a = F[j * 3], b = F[j * 3 + 1], d = F[j * 3 + 2], m = Math.hypot(a, b, d) || 1; if ((a * x + b * y + d * z) / m / L > .55) { sx += a; sy += b; sz += d; } } const m = Math.hypot(sx, sy, sz) || 1; o[i * 4] = sx / m; o[i * 4 + 1] = sy / m; o[i * 4 + 2] = sz / m;
      if (piel) { const r = k.getX(i), v2 = k.getY(i), b = k.getZ(i), s = (r + v2 + b) / (piel[0] + piel[1] + piel[2]); o[i * 4 + 3] = s > .45 && Math.abs(r - piel[0] * s) + Math.abs(v2 - piel[1] * s) + Math.abs(b - piel[2] * s) < .05 ? 1 : 0; } }
    g.setAttribute("nn", new T.BufferAttribute(o, 4)); return g; }

  // ======================= 7. sombras direccionales =======================
  const CAPA = { sombra: 1, espejo: 2 }; let sm = null;
  const proyecta = (m, espejo) => { m.layers.enable(CAPA.sombra); if (espejo !== false) m.layers.enable(CAPA.espejo); return m; };
  function sombras(ren) {
    const n = S.fino ? 2048 : 1024, R = S.fino ? 92 : 62, rt = new T.WebGLRenderTarget(n, n, { generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), d = rt.depthTexture = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter;
    const cam = new T.OrthographicCamera(-R, R, R, -R, 1, 420), mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: "void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: "void main(){ gl_FragColor=vec4(1.0); }", polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }), B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); cam.layers.set(CAPA.sombra); ren.setRenderTarget(rt); ren.clear(); ren.setRenderTarget(null);
    let px = 1e9, pz = 0, f0 = "", t0 = 0; U.uSm.value = d; U.uPx.value = 1 / n;
    return { R, mover(ren, esc, x, z, firma) {
        const l = Math.hypot(x - px, z - pz), ah = Date.now(); if (l < R * .09 && firma === f0 || l < R * .4 && ah - t0 < 260) return; t0 = ah; px = x; pz = z; f0 = firma;
        const p = 2 * R / n * 4; x = Math.round(x / p) * p; z = Math.round(z / p) * p; cam.position.set(x + SOL.x * 230, SOL.y * 230, z + SOL.z * 230); cam.lookAt(x, 0, z); cam.updateMatrixWorld(); U.uSmM.value.copy(B).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); U.uSmR.value.set(x, z, R, 1);
        const a = esc.overrideMaterial, b = ren.getRenderTarget(); esc.overrideMaterial = mat; ren.setRenderTarget(rt); ren.clear(); ren.render(esc, cam); esc.overrideMaterial = a; ren.setRenderTarget(b); },
      olvidar() { f0 = "-"; px = 1e9; }, botar() { d.dispose(); rt.dispose(); mat.dispose(); } }; }
  // sombras pintadas de siempre: solo mas alla de donde llega el mapa
  const matPintada = () => new T.ShaderMaterial({ side: T.DoubleSide, depthWrite: false, transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp, uniforms: { uSmR: U.uSmR, uNb: U.uNb, uFn: U.uFn, uFf: U.uFf }, vertexShader: "varying vec3 w; varying float z; void main(){ w=position; vec4 q=modelViewMatrix*vec4(position,1.0); z=length(q.xyz); gl_Position=projectionMatrix*q; }",
    fragmentShader: "varying vec3 w; varying float z; uniform vec4 uSmR; uniform float uNb,uFn,uFf; void main(){ float k=1.0-smoothstep(uFn,uFf,z); if(uSmR.w>0.5){ vec2 d=abs(w.xz-uSmR.xy); k*=smoothstep(uSmR.z*0.62,uSmR.z*0.80,max(d.x,d.y)); if(k<0.02) discard; } gl_FragColor=vec4(mix(vec3(1.0),vec3(0.56,0.585,0.77),k*(1.0-0.6*uNb)),1.0); }" });
  // 5. oclusion en el suelo: se oscurece hacia el muro, el tronco o el auto. El color del vertice dice cuanto
  const matContacto = () => new T.ShaderMaterial({ side: T.DoubleSide, depthWrite: false, transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, uniforms: { uFn: U.uFn, uFf: U.uFf }, vertexShader: "attribute vec4 color; varying float k,z; void main(){ k=color.r; vec4 q=modelViewMatrix*vec4(position,1.0); z=length(q.xyz); gl_Position=projectionMatrix*q; }", fragmentShader: "varying float k,z; uniform float uFn,uFf; void main(){ float a=k*k*smoothstep(190.0,70.0,z)*(1.0-smoothstep(uFn,uFf,z)); if(a<0.01) discard; gl_FragColor=vec4(mix(vec3(1.0),vec3(0.60,0.57,0.72),a),1.0); }" });
  // sombra de cada persona, echada sobre el piso segun el sol
  let mPer = null; const matPersona = () => mPer = mPer || new T.ShaderMaterial({ transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: Object.assign({ uS: v(0) }, U),
    vertexShader: "uniform float uS; uniform vec3 uSol; varying vec3 w; varying float h; void main(){ vec4 q=modelMatrix*vec4(position,1.0); h=max(q.y-uS,0.0); q.xz-=uSol.xz/uSol.y*h; q.y=uS+0.035; w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }",
    fragmentShader: defs() + COM + SOM + "varying vec3 w; varying float h; void main(){ gl_FragColor=vec4(0.12,0.13,0.30,0.38*smoothstep(9.0,1.5,h)*somG(w+vec3(0.0,0.1,0.0))*(1.0-0.7*uNb)); }" });

  // ======================= 9. reflejo plano =======================
  function espejo() {
    const w = S.fino ? 768 : 352, h = S.fino ? 432 : 198, rt = new T.WebGLRenderTarget(w, h, { generateMipmaps: false, type: S.media ? T.HalfFloatType : T.UnsignedByteType }), c = new T.PerspectiveCamera(), d = new T.Vector3(), B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), k0 = new T.Color(); c.layers.set(CAPA.espejo); U.uRe.value = rt.texture; let n = 0;
    return { pasar(ren, esc, cam, cerca) {
        if (!cerca) { U.uReOn.value = 0; n = 0; return; } if (!S.fino && n++ % 2) return; // en el telefono, un cuadro por medio
        cam.getWorldDirection(d); c.fov = cam.fov; c.aspect = cam.aspect; c.near = .3; c.far = S.fino ? 420 : 240; c.updateProjectionMatrix(); c.position.copy(cam.position); c.position.y = -cam.position.y; c.up.set(0, 1, 0); c.lookAt(c.position.x + d.x, c.position.y - d.y, c.position.z + d.z); c.updateMatrixWorld(); U.uReM.value.copy(B).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
        const ojo = U.uOjo.value.clone(), de = U.uDet.value, di = U.uDir.value, a = ren.getClearAlpha(), b = ren.getRenderTarget(); ren.getClearColor(k0); U.uOjo.value.copy(c.position); U.uDet.value = 0; U.uDir.value = 0; U.uCorta.value = 1; U.uRe.value = null; ren.setRenderTarget(rt); ren.setClearColor(0, 0); ren.clear(); ren.render(esc, c); ren.setRenderTarget(b); ren.setClearColor(k0, a); U.uOjo.value.copy(ojo); U.uDet.value = de; U.uDir.value = di; U.uCorta.value = 0; U.uRe.value = rt.texture; U.uReOn.value = 1; },
      botar() { rt.dispose(); } }; }

  // ======================= 1. pasto en 3D: matas de hojas, solo cerca de la camara =======================
  function pasto(grupo, es) {
    const P = [], K = [], r = azar(77), H = 6; for (let i = 0; i < H; i++) { const a = i / H * 6.283 + r() * .7, q = .12 + r() * .30, x = Math.cos(a) * q, z = Math.sin(a) * q, w = .055 + r() * .03, px = -Math.sin(a) * w, pz = Math.cos(a) * w, h = .62 + r() * .38, ix = Math.cos(a) * (.14 + r() * .25), iz = Math.sin(a) * (.14 + r() * .25); P.push(x - px, 0, z - pz, x + px, 0, z + pz, x + ix, h, z + iz); K.push(.62, .66, .60, .62, .66, .60, 1.16, 1.14, 1.0); }
    const ge = new T.BufferGeometry(); ge.setAttribute("position", new T.Float32BufferAttribute(P, 3)); ge.setAttribute("color", new T.Float32BufferAttribute(K, 3));
    const LADO = 4, R = S.fino ? 36 : 20, den = S.fino ? 46 : 26, MAX = S.fino ? 9000 : 1700, m = new T.InstancedMesh(ge, pintar(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), { hojas: 1, brizna: 1 }), MAX), M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Vector3(0, 1, 0), S3 = new T.Vector3(), V = new T.Vector3(), C = new T.Color(), celdas = new Map(); m.frustumCulled = false; m.count = 0; m.setColorAt(0, C); grupo.add(m); let ux = 1e9, uz = 0, nu = -1;
    const celda = (i, j) => { const k = i + "," + j; let l = celdas.get(k); if (l) return l; l = []; const q = azar(i * 7919 + j * 104729 + 5); for (let n = 0; n < den; n++) { const x = (i + q()) * LADO, z = (j + q()) * LADO, t = es(x, z), al = q(), gi = q() * 3.14, to = q(); if (!t || t.s && q() < t.s) continue; const b = .90 + to * .22; l.push([x, z, (.15 + al * .20) * t.h, gi, t.c[0] * b, t.c[1] * b, t.c[2] * b]); } if (celdas.size > 900) celdas.clear(); celdas.set(k, l); return l; };
    return { mover(x, z, y, cuanto) { m.visible = cuanto > 0 && y < 25; if (!m.visible || cuanto === nu && Math.hypot(x - ux, z - uz) < 2) return; ux = x; uz = z; nu = cuanto; let n = 0; const tope = MAX * cuanto, L = []; for (let i = Math.floor((x - R) / LADO); i <= Math.floor((x + R) / LADO); i++) for (let j = Math.floor((z - R) / LADO); j <= Math.floor((z + R) / LADO); j++) { const e = Math.hypot((i + .5) * LADO - x, (j + .5) * LADO - z); if (e < R) L.push([e, i, j]); } L.sort((p, q) => p[0] - q[0]);
      for (const [e, i, j] of L) { const f = Math.max(0, Math.min(1, (R - e) / (R * .4))); for (const p of celda(i, j)) { if (n >= tope) break; const s = p[2] * (.3 + .7 * f); M4.compose(V.set(p[0], -.01, p[1]), Q.setFromAxisAngle(E, p[3]), S3.set(.62, s, .62)); m.setMatrixAt(n, M4); m.setColorAt(n, C.setRGB(p[4], p[5], p[6])); n++; } } m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }; }

  // ======================= 5, 12, 13 y 14. terminacion: oclusion, haces de luz, resplandor y ACES =======================
  function revelado(ren) {
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), esc = new T.Scene(), tri = new T.Mesh(new T.PlaneGeometry(2, 2)); tri.frustumCulled = false; esc.add(tri); let W = 0, H = 0, niv = -1, A = null, R1 = null, B0 = null, B1 = null, B2 = null, C1 = null, C2 = null;
    const VS = "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.0,1.0); }", sh = (un, fs, de) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, defines: de || {}, uniforms: un, vertexShader: VS, fragmentShader: defs() + "varying vec2 u;\n" + fs });
    const cu = { tz: v(null), n: v(.25), f: v(6200), ta: v(1), as: v(1), ex: v(new T.Vector3()), ey: v(new T.Vector3()), ez: v(new T.Vector3()) };
    // oclusion (r) y haces de luz (g) a baja resolucion; el punteado de 4 x 4 se promedia al final
    const mAire = sh(Object.assign({}, U, cu), COM + SOM + `uniform sampler2D tz; uniform float n,f,ta,as; uniform vec3 ex,ey,ez;
      float Z(vec2 p){ float d=texture2D(tz,p).x; return n*f/(f-d*(f-n)); } vec3 P(vec2 p,float z){ return vec3((p*2.0-1.0)*vec2(as,1.0)*ta*z,-z); }
      void main(){ float z=Z(u); vec2 px=1.0/vec2(textureSize(tz,0)); vec3 o=P(u,z); ivec2 ip=ivec2(gl_FragCoord.xy)&3; int xy=ip.x^ip.y; float gr=(float(((xy&1)<<3)|((ip.y&1)<<2)|(xy&2)|((ip.y>>1)&1))+0.5)/16.0; float ao=0.0;
        if(z<70.0){ vec2 q=u+vec2(px.x*2.0,0.0), r=u-vec2(px.x*2.0,0.0); vec3 a=P(q,Z(q))-o, a2=o-P(r,Z(r)); q=u+vec2(0.0,px.y*2.0); r=u-vec2(0.0,px.y*2.0); vec3 b=P(q,Z(q))-o, b2=o-P(r,Z(r)); a=abs(a.z)<abs(a2.z)?a:a2; b=abs(b.z)<abs(b2.z)?b:b2; vec3 N=normalize(cross(a,b)); float R=clamp(0.75/(z*ta),0.006,0.13);
          for(int i=0;i<NAO;i++){ float k=(float(i)+0.5)/float(NAO), t=gr*6.2832+float(i)*2.39996; vec2 s=u+vec2(cos(t)/as,sin(t))*sqrt(k)*R*0.5; vec3 d=P(s,Z(s))-o; float l=length(d); ao+=max(0.0,dot(N,d)/(l+0.001)-0.14)*smoothstep(1.5,0.2,l); } ao=clamp(ao/float(NAO)*2.6,0.0,1.0)*smoothstep(70.0,35.0,z); }
        vec3 rd=ex*(u.x*2.0-1.0)*as*ta+ey*(u.y*2.0-1.0)*ta-ez; float L=length(rd); rd/=L; float m=min(z*L,uSmR.z*1.05), pa=m/float(NHA), ha=0.0; if(uSmR.w>0.5) for(int i=0;i<NHA;i++){ vec3 p=uOjo+rd*pa*(float(i)+gr); if(p.y>26.0&&rd.y>0.0) break; ha+=somU(p)*exp(-max(p.y,0.0)/9.0)*(0.45+1.1*texture2D(uRu,p.xz*0.013+vec2(uT*0.006,p.y*0.02)).r); }
        ha*=pa*0.011*(0.03+0.42*pow(max(dot(rd,uDisco),0.0),4.0)); gl_FragColor=vec4(1.0-ao,min(ha,1.0),0.0,1.0); }`, { NAO: S.fino ? 10 : 6, NHA: S.fino ? 16 : 9 });
    // 13. solo pasa lo que supera 1: emisivos, sol y brillos. El blanco pintado de dia no entra
    const mBri = sh({ t: v(null), d: v(new T.Vector2()) }, "uniform sampler2D t; uniform vec2 d; vec3 g(vec2 p){ vec3 c=min(texture2D(t,p).rgb,vec3(6.0)); float m=max(c.r,max(c.g,c.b)); c*=max(m-1.04,0.0)/max(m,0.001); return c/(1.0+dot(c,vec3(0.3))); } void main(){ gl_FragColor=vec4((g(u+d)+g(u-d)+g(u+vec2(d.x,-d.y))+g(u+vec2(-d.x,d.y)))*0.25,1.0); }");
    const mBl = sh({ t: v(null), d: v(new T.Vector2()) }, "uniform sampler2D t; uniform vec2 d; void main(){ vec4 s=texture2D(t,u)*0.2270; s+=(texture2D(t,u+d*1.385)+texture2D(t,u-d*1.385))*0.3162; s+=(texture2D(t,u+d*3.231)+texture2D(t,u-d*3.231))*0.0703; gl_FragColor=s; }");
    const mFin = sh(Object.assign({}, U, { tc: v(null), t1: v(null), t2: v(null), ta1: v(null), pa: v(new T.Vector2()), kb: v(0), ka: v(0) }), COM + `uniform sampler2D tc,t1,t2,ta1; uniform vec2 pa; uniform float kb,ka;
      void main(){ vec3 c=texture2D(tc,u).rgb; if(ka>0.5){ vec2 q=floor(u/pa+0.5)*pa, a=(texture2D(ta1,q+pa*vec2(-1.0,-1.0)).rg+texture2D(ta1,q+pa*vec2(1.0,-1.0)).rg+texture2D(ta1,q+pa*vec2(-1.0,1.0)).rg+texture2D(ta1,q+pa).rg)*0.25; c*=mix(vec3(1.0),vec3(0.56,0.52,0.70),(1.0-a.r)*(1.0-uNb)); c+=vec3(1.0,0.86,0.62)*a.g*(1.0-uNb)*(1.15-min(1.0,dot(c,vec3(0.33)))); }
        if(kb>0.5) c+=texture2D(t1,u).rgb*0.95+texture2D(t2,u).rgb*0.75; c=acesG(c); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)*0.006; gl_FragColor=vec4(c,1.0); }`);
    const rt = (w, h, o) => new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, type: S.media ? T.HalfFloatType : T.UnsignedByteType }, o)), vaciar = () => { [A, R1, B0, B1, B2, C1, C2].forEach(q => { if (q) { if (q.depthTexture) q.depthTexture.dispose(); q.dispose(); } }); A = R1 = B0 = B1 = B2 = C1 = C2 = null; };
    const pasa = (m, a) => { tri.material = m; ren.setRenderTarget(a); ren.render(esc, cam); }, tam = new T.Vector2(), mz = new T.Matrix4();
    const borra = (a, b, c) => { mBl.uniforms.t.value = a.texture; mBl.uniforms.d.value.set(1 / b.width, 0); pasa(mBl, b); mBl.uniforms.t.value = b.texture; mBl.uniforms.d.value.set(0, 1 / c.height); pasa(mBl, c); };
    return { dibujar(e, c) { ren.getDrawingBufferSize(tam); const q = NIV[S.nivel], con = q.aire && S.media;
        if (tam.x !== W || tam.y !== H || niv !== S.nivel) { vaciar(); W = tam.x; H = tam.y; niv = S.nivel; const o = { depthBuffer: true, stencilBuffer: true, samples: S.muestras }; if (con) { o.depthTexture = new T.DepthTexture(W, H, T.UnsignedInt248Type); o.depthTexture.format = T.DepthStencilFormat; } A = rt(W, H, o); if (con) { const k = S.fino ? 2 : 3; R1 = rt(W / k, H / k, { type: T.UnsignedByteType }); } if (q.brillo && S.media) { const k = S.fino ? 4 : 5; B0 = rt(W / k, H / k); B1 = rt(W / k, H / k); B2 = rt(W / k, H / k); C1 = rt(W / k / 3, H / k / 3); C2 = rt(W / k / 3, H / k / 3); } }
        ren.setRenderTarget(A); ren.render(e, c); const f = mFin.uniforms; f.ka.value = con ? 1 : 0; f.kb.value = B0 ? 1 : 0;
        if (con) { cu.tz.value = A.depthTexture; cu.n.value = c.near; cu.f.value = c.far; cu.ta.value = Math.tan(c.fov * Math.PI / 360); cu.as.value = c.aspect; mz.copy(c.matrixWorld); mz.extractBasis(cu.ex.value, cu.ey.value, cu.ez.value); pasa(mAire, R1); f.ta1.value = R1.texture; f.pa.value.set(1 / R1.width, 1 / R1.height); }
        if (B0) { mBri.uniforms.t.value = A.texture; mBri.uniforms.d.value.set(.25 / B0.width, .25 / B0.height); pasa(mBri, B0); borra(B0, B1, B2); borra(B2, C1, C2); f.t1.value = B2.texture; f.t2.value = C2.texture; }
        f.tc.value = A.texture; pasa(mFin, null); },
      sirve() { const g = ren.getContext(), p = new Uint8Array(4); let n = 0; for (const a of [.2, .5, .8]) for (const b of [.3, .6, .9]) { g.readPixels(W * a | 0, H * b | 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); if (p[0] + p[1] + p[2] > 12) n++; } return n > 2 && !g.getError(); },
      botar() { vaciar(); [mAire, mBri, mBl, mFin].forEach(m => m.dispose()); tri.geometry.dispose(); } }; }

  // ======================= en cada cuadro =======================
  let rev = null, esp = null;
  function preparar(ren) { // que puede esta tarjeta
    const g = ren.getContext(); S.on = !Real.G.on; S.gl2 = !!ren.capabilities.isWebGL2; S.fino = Real.G.fino; S.media = false; S.muestras = 0; if (!S.gl2) return; S.media = !!(g.getExtension("EXT_color_buffer_float") || g.getExtension("EXT_color_buffer_half_float")); g.getExtension("OES_texture_float_linear");
    try { const l = g.getInternalformatParameter(g.RENDERBUFFER, S.media ? g.RGBA16F : g.RGBA8, g.SAMPLES); S.muestras = Math.min(4, l && l.length ? l[0] : 4); } catch (e) { S.muestras = S.media ? 0 : 4; } if (process0()) S.muestras = 0; }
  const process0 = () => typeof window === "undefined" && typeof process !== "undefined" && process.env.MUESTRAS === "0";
  function nivel(n) { S.nivel = Math.max(0, Math.min(3, n)); const q = NIV[S.nivel]; U.uDet.value = q.det; U.uBr.value = q.bruma; if (!q.som) U.uSmR.value.w = 0; else if (sm) sm.olvidar(); }
  // agua cerca: la orilla o una piscina
  function hayAgua(mundo, x, z, y) { if (y > 45) return false; const d = x - mundo.costaX(z); if (d < 130) return true; for (const b of mundo.charcos || []) { const a = Math.max(b[0] - x, x - b[2], 0), c = Math.max(b[1] - z, z - b[3], 0); if (Math.hypot(a, c) < 75) return true; } return false; }
  function dibujar(ren, esc, cam, o) { // o: {mundo, nb, t, firma, fuego}
    cam.updateMatrixWorld(); const q = NIV[S.nivel], p = cam.position; U.uOjo.value.copy(p); U.uT.value = o.t % 3600; U.uNb.value = o.nb; if (esc.fog) { U.uFc.value.copy(esc.fog.color); U.uFn.value = esc.fog.near; U.uFf.value = esc.fog.far; }
    const post = S.gl2 && !S.falla; U.uDir.value = post ? 0 : 1;
    if (S.gl2 && !sm) sm = sombras(ren); if (S.gl2 && q.som) { const d = p.y > 60 ? 0 : sm.R * .35, e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; sm.mover(ren, esc, p.x - e[8] / l * d, p.z - e[10] / l * d, o.firma || ""); } // el mapa se corre hacia donde uno mira
    if (S.gl2 && q.espejo) { esp = esp || espejo(); esp.pasar(ren, esc, cam, hayAgua(o.mundo, p.x, p.z, p.y)); } else U.uReOn.value = 0;
    if (!post) { ren.setRenderTarget(null); ren.render(esc, cam); return; }
    const uno = !rev; if (uno) { rev = revelado(ren); const g = ren.getContext(); for (let i = 0; i < 9 && g.getError(); i++); } rev.dibujar(esc, cam); if (uno && !rev.sirve()) { S.falla = true; U.uDir.value = 1; ren.setRenderTarget(null); ren.render(esc, cam); } }
  let fu = 0; function fuego(x, y, z, f) { if (f < fu) return; fu = f; U.uFu.value.set(x, y, z, f); }
  function paso(dt) { if (fu > 0) { fu = Math.max(0, fu - dt * (fu > 1 ? 7 : 9)); U.uFu.value.w = fu; } }
  function botar() { [rev, sm, esp].forEach(q => { if (q) q.botar(); }); rev = sm = esp = null; U.uSmR.value.w = 0; U.uReOn.value = 0; if (mPer) { mPer.dispose(); mPer = null; } }
  return { S, U, NIV, MARCA, GL: { COM, SOM, defs }, ruido, crudo: () => (ruido(), crudo), mapa, pintar, normales, proyecta, matPintada, matContacto, matPersona, pasto, preparar, nivel, dibujar, fuego, paso, botar, estado: () => ({ nivel: S.nivel, gl2: S.gl2, media: S.media, falla: S.falla, muestras: S.muestras, reflejo: U.uReOn.value, sombras: U.uSmR.value.w }) };
})();
if (typeof module !== "undefined") module.exports = Graf;
