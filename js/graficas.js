import { el } from './util.js';
import { bonito } from './regla.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (t, a, ...h) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); e.append(...h); return e; };
export const fechaCorta = t => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const fechaLarga = t => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

// Divide el eje en pasos redondos: 1, 2, 5, 10, 20...
function escala(min, max) {
  if (min === max) { const m = Math.max(1, Math.abs(min) * .05); min -= m; max += m; }
  const bruto = (max - min) / 3, p = 10 ** Math.floor(Math.log10(bruto)), paso = [1, 2, 5, 10].map(n => n * p).find(n => n >= bruto);
  const a = Math.max(0, Math.floor(min / paso) * paso), b = Math.ceil(max / paso) * paso, marcas = [];
  for (let v = a; v <= b + paso / 2; v += paso) marcas.push(Math.round(v * 1000) / 1000);
  return { a, b: marcas.at(-1), marcas };
}

// Gráfica de línea. puntos: [{ t: fecha en ms, v: valor }] ordenados. Al tocar se ve cada valor.
export function linea(puntos, unidad, nombre) {
  const lectura = el('p', { className: 'lectura' }), dibujo = s('svg', { role: 'img', 'aria-label': `${nombre}: de ${bonito(puntos[0].v)} a ${bonito(puntos.at(-1).v)} ${unidad}` });
  const caja = el('div', { className: 'grafica' }, lectura, dibujo), ALTO = 190;
  const leer = p => lectura.replaceChildren(el('b', {}, `${bonito(p.v)} ${unidad}`), ` ${fechaLarga(p.t)}`);
  leer(puntos.at(-1));
  let ancho = 0;
  function pintar() {
    const W = dibujo.clientWidth;
    if (!W || W === ancho) return;
    ancho = W;
    const { a, b, marcas } = escala(Math.min(...puntos.map(p => p.v)), Math.max(...puntos.map(p => p.v)));
    const izq = 12 + Math.max(...marcas.map(m => bonito(m).length)) * 8, der = W - 12, arr = 12, aba = ALTO - 28, t0 = puntos[0].t, t1 = puntos.at(-1).t;
    const x = t => t1 === t0 ? (izq + der) / 2 : izq + 8 + (t - t0) / (t1 - t0) * (der - izq - 8), y = v => aba - (v - a) / (b - a) * (aba - arr);
    const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
    const guia = s('line', { class: 'guia', y1: arr, y2: aba, visibility: 'hidden' }), marca = s('circle', { class: 'punto', r: 6, cx: x(t1), cy: y(puntos.at(-1).v) });
    const trazo = s('path', { class: 'linea', d, pathLength: 1 });
    dibujo.setAttribute('viewBox', `0 0 ${W} ${ALTO}`);
    dibujo.replaceChildren(
      ...marcas.flatMap(m => [s('line', { class: 'reja', x1: izq, x2: der, y1: y(m), y2: y(m) }), s('text', { x: izq - 6, y: y(m) + 5, 'text-anchor': 'end' }, bonito(m))]),
      s('text', { x: puntos.length > 1 ? izq : (izq + der) / 2, y: ALTO - 6, 'text-anchor': puntos.length > 1 ? 'start' : 'middle' }, fechaCorta(t0)),
      ...(fechaCorta(t0) !== fechaCorta(t1) ? [s('text', { x: der, y: ALTO - 6, 'text-anchor': 'end' }, fechaCorta(t1))] : []),
      s('path', { class: 'area', d: `${d}L${x(t1)} ${aba}L${x(t0)} ${aba}Z` }), trazo,
      ...(puntos.length <= 20 ? puntos.map(p => s('circle', { class: 'punto chico', r: 4, cx: x(p.t), cy: y(p.v) })) : []), guia, marca);
    const mirar = ev => {
      const px = ev.clientX - dibujo.getBoundingClientRect().left;
      const p = puntos.reduce((m, q) => Math.abs(x(q.t) - px) < Math.abs(x(m.t) - px) ? q : m);
      guia.setAttribute('x1', x(p.t)); guia.setAttribute('x2', x(p.t)); guia.setAttribute('visibility', 'visible');
      marca.setAttribute('cx', x(p.t)); marca.setAttribute('cy', y(p.v)); leer(p);
    };
    dibujo.onpointerdown = dibujo.onpointermove = mirar;
  }
  new ResizeObserver(pintar).observe(dibujo);
  return caja;
}

// Línea en miniatura para las listas: solo la forma, sin ejes
export function lineaMini(valores) {
  const W = 72, H = 32, min = Math.min(...valores), max = Math.max(...valores), x = i => 4 + i / Math.max(1, valores.length - 1) * (W - 8), y = v => max === min ? H / 2 : H - 5 - (v - min) / (max - min) * (H - 10);
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mini-linea', 'aria-hidden': 'true' });
  if (valores.length > 1) g.append(s('path', { d: valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('') }));
  g.append(s('circle', { cx: valores.length > 1 ? x(valores.length - 1) : W / 2, cy: y(valores.at(-1)), r: 3.5 }));
  return g;
}

// Columnas. datos: [{ etiqueta, v, texto }]; texto es lo que se lee al tocar cada una
export function columnas(datos) {
  const lectura = el('p', { className: 'lectura' }), max = Math.max(1, ...datos.map(d => d.v)), salto = Math.ceil(datos.length / 5);
  const barras = datos.map((d, i) => {
    const palo = el('i', {});
    palo.style.height = `${d.v / max * 100}%`; palo.style.animationDelay = `${i * 18}ms`;
    return el('button', { 'aria-label': `${d.texto[1]}: ${d.texto[0]}`, onclick: () => elegir(i) }, el('span', {}, palo), el('small', {}, (datos.length - 1 - i) % salto ? '' : d.etiqueta));
  });
  const elegir = i => { barras.forEach((b, j) => b.classList.toggle('elegida', i === j)); lectura.replaceChildren(el('b', {}, datos[i].texto[0]), ' ' + datos[i].texto[1]); };
  elegir(datos.length - 1);
  return el('div', { className: 'grafica' }, lectura, el('div', { className: 'columnas' }, ...barras));
}

// Barras horizontales. datos: [[nombre, valor]]
export const filas = datos => el('div', { className: 'filas' }, ...datos.map(([n, v]) => {
  const palo = el('i', {}); palo.style.width = `${v / datos[0][1] * 100}%`;
  return el('div', {}, el('span', {}, n), el('div', {}, palo), el('b', {}, bonito(v)));
}));
