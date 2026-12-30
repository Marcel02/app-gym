import { CUERPO } from '../datos/cuerpo.js';
import { el, icono, ICONOS, abrirPanel, cerrarPanel } from './util.js';
import { contarSeries, fatiga, leerMetas, guardarMetas, GRANDES, MUSCULOS_META } from './musculos.js';
import { verEstudios } from './ciencia.js';
import { bonito } from './regla.js';
import { cuerpo3d, ZONAS } from './cuerpo3d.js';

// ---------- Mapa muscular de los últimos 7 días ----------
// Escalas de un solo tono, de claro (poco) a oscuro (mucho). El primer color es "sin entrenar"
const ESCALAS = {
  Fuego: ['#c4c4c4', '#f7c6a6', '#ef8f56', '#cf4f1c', '#7a2208'],
  Hielo: ['#c4c4c4', '#b5d7f2', '#6aaee3', '#2272b8', '#0b3a68'],
  Bosque: ['#c4c4c4', '#bfe3c0', '#74c07c', '#2b8a42', '#0d4a20'],
  Grises: ['#d2d2d2', '#a8a8a8', '#7a7a7a', '#474747', '#111111'],
};
const TRAMOS = ['Nada', 'Poco', 'A medias', 'Casi', 'Meta'];
// El color dice cuánto llevas de la meta de ese músculo
const nivel = (n, meta) => n <= 0 ? 0 : n >= meta ? 4 : n < meta / 3 ? 1 : n < meta * 2 / 3 ? 2 : 3;
let escala = 'Fuego'; try { if (ESCALAS[localStorage.getItem('escala')]) escala = localStorage.getItem('escala'); } catch {}

// Segunda vista: cómo de cansado está cada músculo ahora
let vista = 'semana';
const CANSANCIO = ['Fresco', 'Casi listo', 'A medias', 'Cansado', 'Agotado'];
const grado = c => c <= .1 ? 0 : c <= .35 ? 1 : c <= .6 ? 2 : c <= .8 ? 3 : 4;
const falta = h => h < 2 ? 'en 1 hora' : h < 36 ? `en unas ${h} horas` : `en unos ${Math.round(h / 24)} días`;

let cortes = 0;
const NS = 'http://www.w3.org/2000/svg';
const s = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };

const hace = t => { const n = new Date(), d = new Date(t), dias = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`; };

// Colores del cuerpo: de un entreno suelto (según el músculo más trabajado) o de la semana (según tus metas)
const pintar = nivelDe => ZONAS.map(k => k ? ESCALAS[escala][nivelDe(k)] : '#e9e9e9');
export function coloresEntreno(e) { const m = contarSeries([e]), max = Math.max(1, ...[...m.values()].map(c => c.total)); return pintar(k => Math.ceil((m.get(k)?.total || 0) / max * 4)); }
export function coloresSemana(l) { const m = contarSeries(l), metas = leerMetas(); return pintar(k => nivel(m.get(k)?.total || 0, metas[k])); }

export function mapaMuscular(entrenos, repintar, alCompartir) {
  const m = contarSeries(entrenos.filter(e => e.id >= Date.now() - 7 * 864e5)), siempre = contarSeries(entrenos), metas = leerMetas(), total = k => m.get(k)?.total || 0, lectura = el('p', { className: 'lectura', role: 'status' }), caja = el('div', { className: 'mapa' });
  const cansa = vista === 'fatiga' && fatiga(entrenos), nivelDe = k => cansa ? grado(cansa.get(k)?.cansado || 0) : nivel(total(k), metas[k]);
  ESCALAS[escala].forEach((c, i) => caja.style.setProperty(`--n${i}`, c));
  let en3d = null;
  const elegir = k => {
    en3d?.elegir(k);
    caja.querySelectorAll('[data-m]').forEach(z => z.classList.toggle('elegida', z.dataset.m === k));
    const c = m.get(k), u = siempre.get(k)?.ultima;
    if (cansa) {
      const f = cansa.get(k), listo = !f || f.cansado <= .1;
      lectura.replaceChildren(el('b', {}, k), listo ? 'Recuperado' : `Recuperado al ${Math.round((1 - f.cansado) * 20) * 5} %`, el('small', {}, listo ? u ? `Última vez, ${hace(u)}` : 'Aún sin entrenar' : `Estará fresco ${falta(f.horas)} · ${hace(u)}`));
      return;
    }
    lectura.replaceChildren(el('b', {}, k), `${bonito(total(k))} de ${metas[k]} series`,
      el('small', {}, c ? [c.directas && `${bonito(c.directas)} directas`, c.ayuda && `${bonito(c.ayuda)} de ayuda en otros ejercicios`].filter(Boolean).join(' + ') + ` · ${hace(u)}` : u ? `Nada esta semana · ${hace(u)}` : 'Aún sin entrenar'));
  };
  for (const [lado, vista, titulo] of [['frente', '50 90 624 1250', 'De frente'], ['espalda', '774 90 624 1250', 'De espaldas']]) {
    const g = s('svg', { viewBox: vista, role: 'img', 'aria-label': titulo });
    for (const [k, d, corte] of CUERPO[lado]) {
      const z = s('path', { d });
      if (corte) { // el hombro es un solo trazo: cada parte enseña su trozo
        const c = s('clipPath', { id: `corte${++cortes}` }), [x, y, width, height] = corte;
        c.append(s('rect', { x, y, width, height })); g.append(c); z.setAttribute('clip-path', `url(#corte${cortes})`);
      }
      if (k) { z.dataset.m = k; z.style.fill = `var(--n${nivelDe(k)})`; }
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
  // El dibujo plano se ve mientras carga el 3D, y se queda si el móvil no puede con él
  const vistas = el('div', { className: 'vistas' }, ...['De frente', 'De espaldas'].map((t, i) => el('button', { ariaPressed: String(!i), onclick: () => en3d?.girarA(i * Math.PI) }, t)));
  vistas.hidden = true;
  cuerpo3d().then(c => {
    en3d = c;
    c.actualizar(ZONAS.map(k => k ? ESCALAS[escala][nivelDe(k)] : '#e9e9e9'), caja.querySelector('.elegida')?.dataset.m || '', elegir, frente => [...vistas.children].forEach((b, i) => { b.ariaPressed = String(frente === !i); }));
    c.lienzo.addEventListener('perdido', repintar, { once: true });
    caja.replaceChildren(c.lienzo); caja.classList.add('tres'); vistas.hidden = false;
  }).catch(() => {});
  const orden = [...m].sort((a, b) => b[1].total - a[1].total), faltan = GRANDES.filter(k => !m.get(k));
  const cansados = cansa ? [...cansa].filter(([, f]) => f.cansado > .1).sort((a, b) => b[1].cansado - a[1].cansado) : [], frescos = cansa ? GRANDES.filter(k => !cansados.some(([c]) => c === k)) : [];
  if (cansa) { if (cansados.length) elegir(cansados[0][0]); else lectura.textContent = 'Todo recuperado. Puedes entrenar lo que quieras.'; }
  else if (orden.length) elegir(orden[0][0]); else lectura.textContent = 'Nada entrenado en los últimos 7 días.';
  return [
    el('div', { className: 'fila' }, el('h2', {}, 'Músculos'), el('div', { className: 'fila' }, !cansa && el('button', { className: 'suave', onclick: () => editarMetas(repintar) }, 'Metas'), el('button', { className: 'suave', onclick: () => elegirEscala(repintar) }, 'Colores'))),
    el('div', { className: 'chips' }, ...[['semana', 'Series de la semana'], ['fatiga', 'Fatiga ahora']].map(([v, t]) => el('button', { ariaPressed: String(v === vista), onclick: () => { vista = v; repintar(); } }, t))),
    lectura, caja, vistas,
    el('div', { className: 'leyenda' }, ...(cansa ? CANSANCIO : TRAMOS).map((t, i) => { const c = el('i', {}); c.style.background = ESCALAS[escala][i]; return el('span', {}, c, t); })),
    cansa && el('p', { className: 'faltan' }, frescos.length ? `Listos para entrenar: ${frescos.join(', ').toLowerCase()}` : 'Hoy no queda ningún músculo grande fresco'),
    cansa && el('button', { className: 'suave', onclick: () => verEstudios(['descanso', 'tarda', 'casi'], 'Es una estimación, no una medida de tu cuerpo. Cuenta las series, el RPE y las horas que han pasado. Cada persona se recupera a su ritmo: si te encuentras bien, manda lo que notes.') }, '¿Cómo se calcula?'),
    !cansa && el('p', { className: 'faltan' }, faltan.length ? `Sin entrenar: ${faltan.join(', ').toLowerCase()}` : 'Has tocado todos los músculos grandes'),
    !cansa && orden.length > 0 && el('button', { className: 'crear ancho', onclick: () => alCompartir(entrenos) }, icono(ICONOS.compartir), 'Compartir mi semana'),
  ];
}
function editarMetas(repintar) {
  const metas = leerMetas();
  abrirPanel(el('h2', {}, 'Metas por músculo'), el('p', {}, 'Series por semana que quieres hacer. Cuentan 1 las directas y media las de ayuda.'),
    el('div', { className: 'metas' }, ...MUSCULOS_META.map(k => {
      const n = el('b', {}, String(metas[k])), poner = d => { metas[k] = Math.min(40, Math.max(1, metas[k] + d)); n.textContent = metas[k]; guardarMetas(metas); };
      const b = (i, d, t) => el('button', { className: 'mini', 'aria-label': `${t} meta de ${k}`, onclick: () => poner(d) }, icono(ICONOS[i]));
      return el('div', { className: 'fila' }, el('span', {}, k), b('menos', -1, 'Bajar'), n, b('mas', 1, 'Subir'));
    })));
  document.getElementById('panel').addEventListener('close', repintar, { once: true });
}
function elegirEscala(repintar) {
  abrirPanel(el('h2', {}, 'Colores del mapa'), el('div', { className: 'escalas' }, ...Object.entries(ESCALAS).map(([k, cs]) => el('button', { ariaPressed: String(k === escala), onclick: () => {
    escala = k; try { localStorage.setItem('escala', k); } catch {} cerrarPanel(); repintar();
  } }, el('b', {}, k), el('span', {}, ...cs.map(c => { const i = el('i', {}); i.style.background = c; return i; }))))),
    el('p', { className: 'extremos creditos' }, 'Cuerpo en 3D adaptado de Z-Anatomy y BodyParts3D, licencia CC BY-SA 4.0.'));
}
