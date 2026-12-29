import { buscarEjercicio } from './ejercicios.js';
import { simple } from './util.js';

// ---------- Cuántas series recibe cada músculo ----------
// El músculo principal cuenta 1 y los que ayudan, media.
// Meta semanal de partida para cada uno; se cambia en Progreso → Metas
const PARTIDA = { Pecho: 12, Espalda: 12, Cuádriceps: 12, Femoral: 10, Glúteo: 10, 'Hombro lateral': 10, 'Hombro anterior': 8, 'Hombro posterior': 8, Bíceps: 8, Tríceps: 8, Gemelo: 8, Abdomen: 8, Lumbar: 6, Trapecio: 6, Antebrazo: 6, Aductor: 6 };
export const MUSCULOS_META = Object.keys(PARTIDA);
export const GRANDES = MUSCULOS_META.slice(0, 12);
export const leerMetas = () => { try { return { ...PARTIDA, ...JSON.parse(localStorage.getItem('metas')) }; } catch { return { ...PARTIDA }; } };
export const guardarMetas = m => { try { localStorage.setItem('metas', JSON.stringify(m)); } catch {} };

// Qué parte del hombro trabaja cada ejercicio: [parte, cuánto]
const A = 'Hombro anterior', L = 'Hombro lateral', P = 'Hombro posterior';
function hombro(e) {
  if (e.musculo !== 'Hombro') return [[{ Espalda: P, Trapecio: L, Femoral: L }[e.musculo] || A, .5]];
  const n = simple(e.nombre);
  if (/pajaro|face pull|posterior|pull apart|rotacion externa/.test(n)) return [[P, 1]];
  if (/frontal|rotacion interna/.test(n)) return [[A, 1]];
  if (/lateral/.test(n)) return [[L, 1]];
  if (/menton|cubano/.test(n)) return [[L, 1], [A, .5]];
  if (/press|cargada|tiempos|pino|turco/.test(n)) return [[A, 1], [L, .5]];
  return [[L, 1]];
}
export function reparto(e) {
  const r = e.musculo === 'Hombro' ? hombro(e) : [[e.musculo, 1]];
  for (const o of e.otros || []) r.push(...(o === 'Hombro' ? hombro(e) : [[o, .5]]));
  return r.map(([k, v]) => [k === 'Abductor' ? 'Glúteo' : k, v]).filter(([k]) => k in PARTIDA);
}
// Map músculo → { directas, ayuda, total, ultima }
export function contarSeries(entrenos) {
  const m = new Map();
  for (const e of entrenos) for (const x of e.ejercicios || []) {
    const ej = buscarEjercicio(x.id), n = (Array.isArray(x.series) ? x.series : []).filter(s => s.tipo !== 'C').length;
    if (!ej || !n) continue;
    for (const [k, v] of reparto(ej)) {
      const c = m.get(k) || { directas: 0, ayuda: 0, total: 0, ultima: 0 };
      if (v === 1) c.directas += n; else c.ayuda += n * v;
      c.total += n * v; c.ultima = Math.max(c.ultima, e.id);
      m.set(k, c);
    }
  }
  return m;
}
