import { PROGRAMAS, SEMANAS } from '../datos/programas.js';
import { leer, guardar } from './datos.js';
import { el, plural, nuevoId, confirmar, abrirPanel } from './util.js';
import { buscarEjercicio, foto } from './ejercicios.js';
import { panelCambiar, verEstudios } from './ciencia.js';

// ---------- Programas de varias semanas ----------
// Un programa son rutinas normales con una marca: r.programa = { id, nombre, desde, vueltas }.
// La semana avanza con los entrenos que haces, no con el calendario: si faltas unos días, no pierdes nada.
let historial = () => [], alCambiar = async () => {};
export const configurarProgramas = o => { historial = o.historial; alCambiar = o.alCambiar; };
const rpeDe = semana => semana <= 2 ? 7 : semana <= 4 ? 8 : 9;
const semanaDe = r => Math.floor(historial().filter(e => e.rutina === r.id && e.id >= r.programa.desde).length / r.programa.vueltas) + 1;

export function programaActivo(rutinas) {
  const l = rutinas.filter(r => r.programa);
  if (!l.length) return null;
  const hechos = l.reduce((t, r) => t + Math.min(SEMANAS * r.programa.vueltas, historial().filter(e => e.rutina === r.id && e.id >= r.programa.desde).length), 0), total = l.reduce((t, r) => t + SEMANAS * r.programa.vueltas, 0);
  const semana = Math.min(SEMANAS, ...l.map(semanaDe));
  return { ...l[0].programa, rutinas: l, semana, rpe: rpeDe(semana), hechos, total, acabado: hechos >= total };
}
export function faseDe(r) {
  if (!r?.programa) return {};
  const semana = semanaDe(r);
  return semana > SEMANAS ? {} : { semana, rpe: rpeDe(semana) };
}
async function dejar(rutinas) { for (const r of rutinas.filter(r => r.programa)) { const { programa, ...resto } = r; await guardar('rutinas', resto); } }

export function tarjetaPrograma(rutinas) {
  const p = programaActivo(rutinas);
  if (!p) return null;
  const barra = el('i', {}); barra.style.transform = `scaleX(${p.hechos / p.total})`;
  return el('div', { className: 'programa' }, el('p', {}, 'Tu programa'), el('h2', {}, p.nombre),
    el('div', { className: 'avance' }, barra),
    el('p', {}, p.acabado ? 'Terminado. Puedes repetirlo o empezar otro.' : `Semana ${p.semana} de ${SEMANAS}. Esfuerzo: RPE ${p.rpe}.`),
    confirmar(el('button', { className: 'suave' }, 'Dejar el programa'), 'Tus rutinas se quedan. ¿Seguro?', async () => { await dejar(rutinas); await alCambiar(); }));
}

export function elegirPrograma() {
  abrirPanel(el('h2', {}, 'Programas'), el('p', {}, `De ${SEMANAS} semanas, pensados para ganar músculo. Elige según los días que puedas ir.`),
    el('div', { className: 'opciones programas' }, ...PROGRAMAS.map(p => el('button', { onclick: () => verPrograma(p) }, el('span', { className: 'textos' }, el('b', {}, p.nombre), el('small', {}, p.para)), el('strong', {}, plural(p.dias, 'día', 'días'))))));
}
// cambios: ejercicios que has cambiado antes de empezar. id original → id nuevo
function verPrograma(p, cambios = {}) {
  const aviso = el('p', { className: 'error', role: 'alert' }), hechos = new Set(historial().flatMap(h => (h.ejercicios || []).map(y => y.id)));
  const series = n => Math.max(2, n - (p.menos || 0)), claveDe = (i, id) => `${i} ${id}`;
  const cambiar = (i, id) => panelCambiar(buscarEjercicio(cambios[claveDe(i, id)] || id), { hechos, aviso: 'Si en tu gimnasio no lo hay, elige otro. Primero salen las mejores para ganar músculo.', alElegir: n => verPrograma(p, { ...cambios, [claveDe(i, id)]: n }),
    abajo: [el('button', { className: 'crear ancho', onclick: () => verPrograma(p, cambios) }, 'Dejarlo como está')] });
  abrirPanel(el('p', {}, `${p.dias} días por semana`), el('h2', {}, p.nombre),
    el('p', {}, 'Las dos primeras semanas acabas cada serie en RPE 7, con 3 repeticiones de sobra. Las dos siguientes en RPE 8 y las dos últimas en RPE 9.'),
    el('button', { className: 'suave', onclick: () => verEstudios(['fallo', 'casi', 'triceps', 'femoral', 'gemelo', 'inclinado', 'libre'], 'De aquí salen el esfuerzo de cada semana y por qué están estos ejercicios. El reparto de series y días es criterio general, no viene de un solo estudio.', () => verPrograma(p, cambios)) }, '¿De dónde sale esto?'),
    ...p.rutinas.map(([nombre, l], i) => el('details', { className: 'ayuda dia-programa', open: i === 0 }, el('summary', {}, nombre), ...l.map(([id, n, a, b]) => {
      const e = buscarEjercicio(cambios[claveDe(i, id)] || id);
      return el('div', { className: 'ejercicio' }, foto(e), el('span', { className: 'textos' }, el('b', {}, e.nombre), el('small', {}, `${plural(series(n), 'serie', 'series')} de ${a} a ${b}`)),
        el('button', { className: 'suave', 'aria-label': `Cambiar ${e.nombre}`, onclick: () => cambiar(i, id) }, 'Cambiar'));
    }))), aviso,
    el('button', { className: 'principal ancha', onclick: async ev => {
      ev.currentTarget.disabled = true;
      try {
        const ahora = Date.now(), programa = { id: p.id, nombre: p.nombre, desde: ahora, vueltas: p.vueltas };
        await dejar(await leer('rutinas'));
        for (const [i, [nombre, l]] of p.rutinas.entries()) await guardar('rutinas', { id: nuevoId(), creada: ahora + i, nombre, programa, ejercicios: l.map(([id, n, min, max]) => ({ id: cambios[claveDe(i, id)] || id, series: series(n), min, max })) });
        await alCambiar();
        abrirPanel(el('h2', {}, 'Programa listo'), el('p', {}, `Tus ${p.rutinas.length} rutinas ya están en Ejercicios. En Inicio verás siempre cuál te toca.`));
      } catch { aviso.textContent = 'No se ha podido guardar. Prueba otra vez.'; ev.target.disabled = false; }
    } }, 'Empezar este programa'),
    el('button', { className: 'suave', onclick: elegirPrograma }, 'Ver los otros'));
}
