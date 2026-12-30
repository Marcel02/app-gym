import { el } from './util.js';

// ---------- Cuerpo en 3D ----------
// Visor propio en WebGL, sin librerías. El modelo (datos/cuerpo3d.bin) sale de Z-Anatomy, simplificado:
// cada punto lleva su posición, su dirección, su sombra y el número de músculo al que pertenece.
export const ZONAS = ['', 'Pecho', 'Espalda', 'Cuádriceps', 'Femoral', 'Glúteo', 'Hombro lateral', 'Hombro anterior', 'Hombro posterior', 'Bíceps', 'Tríceps', 'Gemelo', 'Abdomen', 'Lumbar', 'Trapecio', 'Antebrazo', 'Aductor'];
const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in float m; layout(location=2) in float a; layout(location=3) in vec3 n;
uniform mat3 giro; uniform vec2 lente; uniform float esc; uniform vec3 color[17]; uniform float elegido;
out vec3 vN; out vec3 vC; out float vA; out float vE; flat out float vM;
void main(){ vec3 q = giro * (p * esc); float d = 4.2 - q.z;
  gl_Position = vec4(q.xy * lente * 4.2, (d - 4.2) * .9 * d, d); // perspectiva suave
  vN = giro * n; vC = color[int(m)]; vA = a; vM = m; vE = m > .5 && abs(m - elegido) < .5 ? 1. : 0.; }`;
const FRAG = `#version 300 es
precision highp float; in vec3 vN; in vec3 vC; in float vA; in float vE; flat in float vM; uniform bool leer; out vec4 o;
void main(){ if (leer) { o = vec4(vM / 255., 0., 0., 1.); return; }
  vec3 n = normalize(vN); float f = 1. - max(n.z, 0.);
  float luz = .5 + .5 * dot(n, normalize(vec3(-.45, .75, .55))), sombra = mix(.38, 1., smoothstep(0., .85, vA));
  vec3 c = vC * mix(.5, 1.16, luz) * sombra;
  c += vec3(.16) * pow(max(dot(n, normalize(vec3(-.3, .55, .9))), 0.), 22.) * vA;  // brillo
  c += vec3(.14) * pow(f, 3.) * luz;                                              // borde claro
  c = mix(c, vec3(.05), vE * smoothstep(.45, .85, f) * .85);                      // contorno del músculo elegido
  o = vec4(min(c, 1.), 1.); }`;

let unico = null;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

async function crear() {
  const lienzo = el('canvas', { className: 'cuerpo3d', tabIndex: 0, 'aria-label': 'Cuerpo en 3D. Desliza para girarlo y toca un músculo' });
  lienzo.setAttribute('role', 'img');
  const g = lienzo.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!g) throw new Error('sin WebGL');
  const r = await fetch('datos/cuerpo3d.bin'); if (!r.ok) throw new Error('sin modelo');
  const b = await r.arrayBuffer(), v = new DataView(b), puntos = v.getUint32(4, true), caras = v.getUint32(8, true), esc = v.getFloat32(12, true);
  const prog = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); g.attachShader(prog, h); }
  g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog) || 'visor');
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(b, 16, puntos * 12), g.STATIC_DRAW);
  g.vertexAttribPointer(0, 3, g.SHORT, false, 12, 0); g.vertexAttribPointer(1, 1, g.UNSIGNED_BYTE, false, 12, 6); g.vertexAttribPointer(2, 1, g.UNSIGNED_BYTE, true, 12, 7); g.vertexAttribPointer(3, 3, g.BYTE, true, 12, 8);
  for (let i = 0; i < 4; i++) g.enableVertexAttribArray(i);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 16 + puntos * 12, caras * 6), g.STATIC_DRAW);
  g.enable(g.DEPTH_TEST);
  const u = n => g.getUniformLocation(prog, n), uG = u('giro'), uL = u('lente'), uC = u('color'), uE = u('elegido'), uR = u('leer');
  g.uniform1f(u('esc'), esc);

  let yaw = -.5, alto = 0, meta = null, vel = 0, pedido = 0, elegido = 0, alTocar = () => {}, vista = () => {};
  const lente = () => { const w = lienzo.width, h = lienzo.height, z = Math.min(1.1, w / h * 2.55); return [z * h / w, z]; };
  function dibujar(leer) {
    const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(alto), b = Math.sin(alto);
    g.viewport(0, 0, lienzo.width, lienzo.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.uniformMatrix3fv(uG, false, [c, b * s, -a * s, 0, a, b, s, -b * c, a * c]);
    g.uniform2fv(uL, lente()); g.uniform1f(uE, elegido); g.uniform1i(uR, leer ? 1 : 0);
    g.drawElements(g.TRIANGLES, caras * 3, g.UNSIGNED_SHORT, 0);
  }
  function paso() {
    pedido = 0;
    const d = Math.min(2, devicePixelRatio || 1), W = Math.round(lienzo.clientWidth * d), H = Math.round(lienzo.clientHeight * d);
    if (!W || !lienzo.isConnected) return;
    if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
    if (meta !== null) { const f = meta - yaw; yaw += f * .16; alto *= .84; if (Math.abs(f) < .004) { yaw = meta; meta = null; } }
    else if (!dedo && Math.abs(vel) > .0006) { yaw += vel; vel *= .94; }
    dibujar(false); vista(Math.cos(yaw) >= 0);
    if (meta !== null || (!dedo && Math.abs(vel) > .0006)) pedir();
  }
  const pedir = () => { pedido ||= requestAnimationFrame(paso); };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  function girarA(a) { vel = 0; meta = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); if (quieto.matches) { yaw = meta; alto = 0; meta = null; } pedir(); }

  // Girar con el dedo; el gesto vertical sigue moviendo la página
  let dedo = null;
  lienzo.onpointerdown = ev => { dedo = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t: ev.timeStamp }; vel = 0; meta = null; lienzo.setPointerCapture(ev.pointerId); };
  lienzo.onpointermove = ev => {
    if (!dedo) return;
    vel = (ev.clientX - dedo.x) * .011; yaw += vel; alto = Math.max(-.45, Math.min(.45, alto + (ev.clientY - dedo.y) * .006));
    dedo.x = ev.clientX; dedo.y = ev.clientY; dedo.t = ev.timeStamp; pedir();
  };
  lienzo.onpointercancel = () => { dedo = null; pedir(); };
  lienzo.onpointerup = ev => {
    if (!dedo) return;
    const toque = Math.hypot(ev.clientX - dedo.x0, ev.clientY - dedo.y0) < 8; if (ev.timeStamp - dedo.t > 80 || quieto.matches) vel = 0;
    dedo = null;
    if (toque) { vel = 0; const k = mirar(ev); if (k) alTocar(ZONAS[k]); }
    pedir();
  };
  lienzo.onkeydown = ev => { const d = { ArrowLeft: -.3, ArrowRight: .3 }[ev.key]; if (d) { ev.preventDefault(); girarA(yaw + d); } };
  // Qué músculo hay bajo el dedo: se dibuja una vez con el número de músculo como color y se busca el más cercano
  function mirar(ev) {
    const c = lienzo.getBoundingClientRect(), d = lienzo.width / c.width, R = Math.round(12 * d), x = Math.round((ev.clientX - c.x) * d), y = Math.round(lienzo.height - (ev.clientY - c.y) * d), n = 2 * R + 1, px = new Uint8Array(n * n * 4);
    dibujar(true); g.readPixels(x - R, y - R, n, n, g.RGBA, g.UNSIGNED_BYTE, px); dibujar(false);
    let mejor = 0, dist = 1e9;
    // en los bordes el suavizado mezcla dos números y saldría un músculo que no es: solo valen los puntos iguales a sus vecinos
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const o = (j * n + i) * 4, q = (i - R) ** 2 + (j - R) ** 2, z = px[o]; if (px[o + 3] === 255 && ZONAS[z] && [o - 4, o + 4, o - n * 4, o + n * 4].every(v => px[v] === z && px[v + 3] === 255) && q < dist && q <= R * R) { dist = q; mejor = px[o]; } }
    return mejor;
  }
  new ResizeObserver(pedir).observe(lienzo);
  lienzo.addEventListener('webglcontextlost', () => { unico = null; lienzo.dispatchEvent(new Event('perdido')); });
  // Foto suelta para las imágenes de compartir: dibuja, copia y deja todo como estaba
  let puestos = null;
  function foto(colores, giro, w, h) {
    const antes = [lienzo.width, lienzo.height, yaw, alto, elegido], c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    lienzo.width = w * 2; lienzo.height = h * 2; yaw = giro; alto = 0; elegido = 0; g.uniform3fv(uC, colores.flatMap(rgb));
    dibujar(false); const k = c.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(lienzo, 0, 0, w, h);
    [lienzo.width, lienzo.height, yaw, alto, elegido] = antes; if (puestos) g.uniform3fv(uC, puestos); pedir();
    return c;
  }
  return {
    lienzo, girarA, foto,
    actualizar(colores, k, tocar, cambiaVista) { puestos = colores.flatMap(rgb); g.uniform3fv(uC, puestos); elegido = Math.max(0, ZONAS.indexOf(k)); alTocar = tocar; vista = cambiaVista; pedir(); },
    elegir(k) { elegido = Math.max(0, ZONAS.indexOf(k)); pedir(); },
  };
}
export const cuerpo3d = () => unico ||= crear().catch(e => { unico = null; throw e; });
