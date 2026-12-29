import { CUERPO } from '../datos/cuerpo.js';
import { el, plural, abrirPanel, cerrarPanel } from './util.js';
import { buscarEjercicio } from './ejercicios.js';
import { bonito } from './regla.js';

// ---------- Mapa muscular de los últimos 7 días ----------
// Escalas de un solo tono, de claro (poco) a oscuro (mucho). El primer color es "sin entrenar"
const ESCALAS = {
  Fuego: ['#c4c4c4', '#f7c6a6', '#ef8f56', '#cf4f1c', '#7a2208'],
  Hielo: ['#c4c4c4', '#b5d7f2', '#6aaee3', '#2272b8', '#0b3a68'],
  Bosque: ['#c4c4c4', '#bfe3c0', '#74c07c', '#2b8a42', '#0d4a20'],
  Grises: ['#d2d2d2', '#a8a8a8', '#7a7a7a', '#474747', '#111111'],
};
const TRAMOS = ['0', '1–4', '5–9', '10–14', '15+'];
const nivel = n => n <= 0 ? 0 : n < 5 ? 1 : n < 10 ? 2 : n < 15 ? 3 : 4;
const GRANDES = ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Femoral', 'Glúteo', 'Gemelo', 'Abdomen'];
let escala = 'Fuego'; try { if (ESCALAS[localStorage.getItem('escala')]) escala = localStorage.getItem('escala'); } catch {}

const NS = 'http://www.w3.org/2000/svg';
const s = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };

// Series de la última semana: el músculo principal cuenta 1 y los que ayudan, media
function contar(entrenos) {
  const m = new Map(), ultima = new Map(), desde = Date.now() - 7 * 864e5;
  for (const e of entrenos) for (const x of e.ejercicios || []) {
    const ej = buscarEjercicio(x.id), n = (Array.isArray(x.series) ? x.series : []).filter(s => s.tipo !== 'C').length;
    if (!ej || !n) continue;
    const nombre = v => v === 'Abductor' ? 'Glúteo' : v;
    ultima.set(nombre(ej.musculo), e.id);
    if (e.id < desde) continue;
    for (const [k, v] of [[ej.musculo, n], ...ej.otros.map(o => [o, n / 2])]) m.set(nombre(k), (m.get(nombre(k)) || 0) + v);
  }
  return { m, ultima };
}
const hace = t => { const n = new Date(), d = new Date(t), dias = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`; };

export function mapaMuscular(entrenos, repintar) {
  const { m, ultima } = contar(entrenos), lectura = el('p', { className: 'lectura', role: 'status' }), caja = el('div', { className: 'mapa' });
  ESCALAS[escala].forEach((c, i) => caja.style.setProperty(`--n${i}`, c));
  const series = v => `${bonito(v)} ${v === 1 ? 'serie' : 'series'}`;
  const elegir = k => {
    caja.querySelectorAll('[data-m]').forEach(z => z.classList.toggle('elegida', z.dataset.m === k));
    lectura.replaceChildren(el('b', {}, k), `${series(m.get(k) || 0)}${ultima.has(k) ? `, ${hace(ultima.get(k))}` : ''}`);
  };
  for (const [lado, vista, titulo] of [['frente', '50 90 624 1250', 'De frente'], ['espalda', '774 90 624 1250', 'De espaldas']]) {
    const g = s('svg', { viewBox: vista, role: 'img', 'aria-label': titulo });
    for (const [k, d] of CUERPO[lado]) {
      const z = s('path', { d });
      if (k) { z.dataset.m = k; z.style.fill = `var(--n${nivel(m.get(k) || 0)})`; }
      g.append(z);
    }
    g.onclick = ev => { // si tocas entre dos zonas, elige la más cercana
      for (const r of [0, 4, 8, 12, 16]) for (let a = 0; a < (r ? 8 : 1); a++) {
        const z = document.elementFromPoint(ev.clientX + r * Math.cos(a * Math.PI / 4), ev.clientY + r * Math.sin(a * Math.PI / 4)), k = z?.closest('.mapa') === caja && z.dataset.m;
        if (k) { elegir(k); return; }
      }
    };
    caja.append(g);
  }
  const orden = [...m].sort((a, b) => b[1] - a[1]), faltan = GRANDES.filter(k => !m.get(k));
  if (orden.length) elegir(orden[0][0]); else lectura.textContent = 'Nada entrenado en los últimos 7 días.';
  return [
    el('div', { className: 'fila' }, el('h2', {}, 'Músculos'), el('button', { className: 'suave', onclick: () => elegirEscala(repintar) }, 'Colores')),
    el('p', {}, 'Series de los últimos 7 días'), lectura, caja,
    el('div', { className: 'leyenda' }, ...TRAMOS.map((t, i) => { const c = el('i', {}); c.style.background = ESCALAS[escala][i]; return el('span', {}, c, t); })),
    el('p', { className: 'faltan' }, faltan.length ? `Sin entrenar: ${faltan.join(', ').toLowerCase()}` : 'Has tocado todos los músculos grandes'),
  ];
}
function elegirEscala(repintar) {
  abrirPanel(el('h2', {}, 'Colores del mapa'), el('div', { className: 'escalas' }, ...Object.entries(ESCALAS).map(([k, cs]) => el('button', { ariaPressed: String(k === escala), onclick: () => {
    escala = k; try { localStorage.setItem('escala', k); } catch {} cerrarPanel(); repintar();
  } }, el('b', {}, k), el('span', {}, ...cs.map(c => { const i = el('i', {}); i.style.background = c; return i; }))))));
}
