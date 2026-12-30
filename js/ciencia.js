import { ESTUDIOS, TIPO, CAMBIOS, OTRO_MUSCULO } from '../datos/estudios.js';
import { el, simple, abrirPanel } from './util.js';
import { foto, todos } from './ejercicios.js';

// ---------- ¿Es mejor o peor para que crezca el músculo? ----------
// Cada cambio lleva su estudio. Si no lo hay, se dice: es una comparación del movimiento.
const ORDEN = { mejor: 0, igual: 1, otro: 2, peor: 3 };
export const NIVELES = { mejor: 'Mejor', igual: 'Igual', otro: 'Distinta', peor: 'Algo peor' };
const FIJO = ['Máquina', 'Polea', 'Multipower'], LIBRE = ['Barra', 'Barra Z', 'Mancuernas', 'Kettlebell'];
const regla = (a, b) => { const m = t => t.split('.')[0] + '.*'; return CAMBIOS[`${a}>${b}`] || CAMBIOS[`${m(a)}>${b}`] || CAMBIOS[`${a}>${m(b)}`] || CAMBIOS[`${m(a)}>${m(b)}`]; };

export function comparar(e, o) {
  const a = TIPO.get(e.id), b = TIPO.get(o.id);
  if (!a || !b) return null;
  const sinCarga = o.material === 'Peso corporal' && e.material !== 'Peso corporal';
  if (sinCarga && a === b && a.startsWith('Pecho')) return ['igual', 'Si acabas cerca del fallo', 'flexiones'];
  if (sinCarga && /^(Cuádriceps|Glúteo|Gemelo|Femoral)/.test(b)) return ['peor', 'Con tan poco peso cuesta llegar cerca del fallo'];
  if (a !== b) return regla(a, b) || ['otro', 'Mismo músculo, otro movimiento'];
  if (a === 'Hombro.lateral' && [e, o].some(x => x.material === 'Polea') && [e, o].some(x => x.material === 'Mancuernas')) return ['igual', 'Mismo movimiento', 'lateral'];
  if (a === 'Espalda.jalon' && e.material === 'Polea' && o.material === 'Polea') return ['igual', 'Solo cambia el agarre', 'agarre'];
  if ((FIJO.includes(e.material) && LIBRE.includes(o.material)) || (LIBRE.includes(e.material) && FIJO.includes(o.material))) return ['igual', 'Mismo movimiento con otro material', 'libre'];
  return ['igual', 'Mismo movimiento'];
}

function alternativas(e, hechos) {
  const palabra = t => simple(t).split(' ')[0], extra = OTRO_MUSCULO[TIPO.get(e.id)] || [];
  return todos().filter(o => o.id !== e.id && (o.musculo === e.musculo || extra.includes(o.id))).map(o => {
    const v = comparar(e, o);
    return { o, v, p: (v ? (3 - ORDEN[v[0]]) * 10 : 5) + (hechos.has(o.id) ? 4 : 0) + (o.material !== e.material ? 2 : 0) + (palabra(o.nombre) === palabra(e.nombre) ? 3 : 0) + (v?.[2] ? 1 : 0) + (TIPO.get(o.id) === TIPO.get(e.id) ? 6 : 0) };
  }).sort((a, b) => b.p - a.p);
}

// ---------- Panel para cambiar un ejercicio ----------
const GRUPOS = [['Todo', null], ['Mancuernas', ['Mancuernas', 'Kettlebell']], ['Barra', ['Barra', 'Barra Z']], ['Polea', ['Polea']], ['Máquina', ['Máquina', 'Multipower']], ['Sin máquinas', ['Peso corporal', 'Gomas', 'Otro', 'Mancuernas', 'Kettlebell', 'Barra', 'Barra Z']]];
export function panelCambiar(e, { hechos, aviso, alElegir, abajo = [] }) {
  const lista = el('div', { className: 'lista' }), l = alternativas(e, hechos);
  const chips = el('div', { className: 'chips' }, ...GRUPOS.filter(([, m]) => !m || l.some(x => m.includes(x.o.material))).map(([t, m], i) => el('button', { ariaPressed: String(!i), onclick: ev => { [...chips.children].forEach(c => { c.ariaPressed = String(c === ev.currentTarget); }); pintar(m); } }, t)));
  const pintar = m => lista.replaceChildren(...l.filter(x => !m || m.includes(x.o.material)).slice(0, 14).map(({ o, v }) => el('button', { className: 'ejercicio alternativa', onclick: () => alElegir(o.id) }, foto(o),
    el('span', { className: 'textos' }, el('b', {}, o.nombre), v && el('small', {}, el('mark', { className: 'nivel-' + v[0] }, NIVELES[v[0]]), v[2] ? ESTUDIOS[v[2]][0] : 'Sin estudio directo'),
      el('small', {}, [v ? v[1] : o.material, hechos.has(o.id) && 'Ya lo has hecho'].filter(Boolean).join(' · '))))));
  pintar(null);
  abrirPanel(el('p', {}, e.nombre), el('h2', {}, 'Cambiar por otro'), el('p', {}, aviso), chips, lista,
    el('button', { className: 'suave', onclick: () => verEstudios(['libre', 'inclinado', 'flexiones', 'triceps', 'femoral', 'gemelo', 'gluteo', 'lateral', 'biceps', 'cuadriceps', 'agarre', 'remo'], 'Se compara cuánto hace crecer el músculo. Donde no hay un estudio directo se compara solo el movimiento.', () => panelCambiar(e, { hechos, aviso, alElegir, abajo })) }, '¿De dónde sale esto?'), ...abajo);
}
export function verEstudios(claves, nota, volver) {
  abrirPanel(el('h2', {}, 'Estudios'), el('p', {}, nota),
    el('div', { className: 'estudios' }, ...claves.map(k => { const [a, t, u] = ESTUDIOS[k]; return el('a', { href: u, target: '_blank', rel: 'noopener' }, el('b', {}, a), el('span', {}, t)); })),
    volver && el('button', { className: 'crear ancho', onclick: volver }, 'Volver'));
}

// ---------- Qué peso toca hoy ----------
// veces: tus últimas sesiones de este ejercicio, de la más reciente a la más antigua: [{ t, series }]
// meta: { min, max } repeticiones si la rutina las marca. Devuelve { peso, reps, texto } o null
const n = v => String(Math.round(v * 100) / 100).replace('.', ',');
const TOPES = [5, 8, 10, 12, 15, 20, 25, 30];
const paso = (e, w) => ['Barra', 'Barra Z', 'Multipower'].includes(e.material) ? 2.5 : e.material === 'Mancuernas' ? (w < 10 ? 1 : 2) : ['Máquina', 'Polea'].includes(e.material) ? (w < 40 ? 2.5 : 5) : 2.5;
const redondo = (v, p) => Math.max(p, Math.floor(v / p + 1e-6) * p);
export function sugerir(e, veces, meta, ahora = Date.now()) {
  const l = veces.map(v => ({ t: v.t, s: v.series.filter(s => s.tipo !== 'C' && s.tipo !== 'D' && s.reps > 0) })).filter(v => v.s.length);
  if (!e || e.musculo === 'Cardio' || !l.length) return null;
  const u = l[0], w = Math.max(...u.s.map(s => s.peso || 0));
  if (!w) { // sin peso: una repetición más
    const r = Math.max(...u.s.map(s => s.reps));
    return { peso: null, reps: r + 1, texto: `La última vez llegaste a ${r}. Busca una más.` };
  }
  const buenas = u.s.filter(s => s.peso === w), mejor = Math.max(...buenas.map(s => s.reps)), peor = Math.min(...buenas.map(s => s.reps)), esfuerzo = Math.max(0, ...buenas.map(s => s.tipo === 'F' ? 10 : s.rpe || 0));
  const p = paso(e, w), tope = meta?.max || TOPES.find(t => t >= mejor) || mejor, suelo = meta?.min || Math.max(1, Math.round(tope * .6)), dias = (ahora - u.t) / 864e5;
  if (dias > 21) { const b = redondo(w * .9, p); return { peso: b, reps: Math.min(tope, mejor), texto: `Llevas ${Math.round(dias / 7)} semanas sin hacerlo. Empieza un poco por debajo de ${n(w)} kg.` }; }
  const anterior = l[1]?.s.filter(s => s.peso === w);
  if (mejor < suelo && anterior?.length && Math.max(...anterior.map(s => s.reps)) < suelo) { const b = Math.min(w - p, redondo(w * .95, p)); if (b > 0) return { peso: b, reps: suelo, texto: `Dos días sin llegar a ${suelo} con ${n(w)}. Baja un poco y vuelve a subir.` }; }
  const salto = p / w > .1 && !meta ? tope + 2 : tope; // si el salto es muy grande para ese peso, pide dos repeticiones más antes
  if (peor >= salto && esfuerzo < 10) return { peso: w + p, reps: meta?.min || Math.max(suelo, tope - 2), sube: true, texto: `Hiciste ${peor}${mejor > peor ? ' o más' : ''} en todas con ${n(w)} kg.` };
  if (peor >= tope - 1 && esfuerzo > 0 && esfuerzo <= 7 && salto === tope) return { peso: w + p, reps: meta?.min || Math.max(suelo, tope - 2), sube: true, texto: `Con ${n(w)} kg te sobraron repeticiones.` };
  if (peor >= salto) return { peso: w, reps: mejor, texto: `Lo sacaste todo, pero al límite. Repite ${n(w)} kg y sube cuando te sobre una.` };
  return { peso: w, reps: Math.min(salto, peor + 1), texto: `Cuando hagas ${salto} en todas, sube a ${n(w + p)} kg.` };
}
