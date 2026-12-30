import { leer, guardar, borrar } from './datos.js';
import { $, el, icono, ICONOS, plural, nuevoId, confirmar } from './util.js';
import { compartirRutina } from './compartir.js';
import { tarjetaPrograma, elegirPrograma } from './programas.js';
import { buscarEjercicio, montarCatalogo, abrirFicha, foto } from './ejercicios.js';

export let rutinas = [];
let alEmpezar = () => {};
let borrador = null, original = '';   // rutina que se está editando
const elegidos = new Set();

export const musculosDe = r => [...new Set(r.ejercicios.map(x => buscarEjercicio(x.id)?.musculo).filter(Boolean))].join(', ');

// ---------- Lista de rutinas ----------
export async function cargarRutinas() {
  rutinas = (await leer('rutinas')).sort((a, b) => a.creada - b.creada);
  pintarRutinas();
}
export function pintarRutinas() {
  const orden = [...rutinas].sort((a, b) => !!b.programa - !!a.programa), programa = tarjetaPrograma(rutinas);
  $('lista-rutinas').replaceChildren(...(programa ? [programa] : []), ...(orden.length ? orden.map(r => el('article', { className: 'rutina' },
    el('button', { className: 'abrir', onclick: () => editar(r), 'aria-label': `Editar ${r.nombre}` },
      el('h2', {}, r.nombre), el('p', {}, musculosDe(r)),
      el('span', { className: 'fotos' }, ...r.ejercicios.slice(0, 4).map(x => foto(buscarEjercicio(x.id))),
        r.ejercicios.length > 4 && el('small', {}, `+${r.ejercicios.length - 4}`))),
    el('div', { className: 'pareja' }, el('button', { className: 'principal', onclick: ev => alEmpezar(r, ev.currentTarget) }, 'Empezar'),
      el('button', { className: 'mini', onclick: () => compartirRutina(r), 'aria-label': `Compartir ${r.nombre}` }, icono(ICONOS.compartir))))) :
    [el('div', { className: 'vacio' }, el('h2', {}, 'Crea tu primera rutina'), el('p', {}, 'Ponle el nombre que quieras y elige los ejercicios y las series.'))]));
}

// ---------- Editor ----------
function editar(r) {
  borrador = r ? structuredClone(r) : { id: nuevoId(), creada: Date.now(), nombre: '', ejercicios: [] };
  original = JSON.stringify(borrador);
  $('editor-titulo').textContent = r ? 'Editar rutina' : 'Nueva rutina';
  $('rutina-nombre').value = borrador.nombre;
  $('editor-error').textContent = '';
  $('editor-borrar').hidden = !r;
  pintarEditor();
  $('editor').showModal();
  $('editor').scrollTop = 0;
}
function mover(i, a) {
  const l = borrador.ejercicios, alto = $('editor-lista').children[i].offsetHeight + 10;
  [l[i], l[a]] = [l[a], l[i]];
  pintarEditor();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const o = { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }, s = Math.sign(a - i);
  $('editor-lista').children[a].animate([{ transform: `translateY(${-s * alto}px)` }, {}], o);
  $('editor-lista').children[i].animate([{ transform: `translateY(${s * alto}px)` }, {}], o);
}
function pintarEditor() {
  const l = borrador.ejercicios;
  $('editor-lista').replaceChildren(...l.map((x, i) => {
    const e = buscarEjercicio(x.id), nombre = e?.nombre || 'Ejercicio';
    const b = (ic, t, f, no) => el('button', { className: 'mini', disabled: !!no, onclick: f, 'aria-label': `${t}: ${nombre}` }, icono(ICONOS[ic]));
    const n = el('b', {}, plural(x.series, 'serie', 'series'));
    const poner = d => { x.series = Math.min(20, Math.max(1, x.series + d)); n.textContent = plural(x.series, 'serie', 'series'); };
    return el('div', { className: 'linea' },
      el('button', { className: 'ejercicio', onclick: () => e && abrirFicha(e) }, foto(e), el('span', { className: 'textos' }, el('b', {}, nombre), el('small', {}, [e?.musculo, x.max && `${x.min} a ${x.max} reps`].filter(Boolean).join(' · ')))),
      el('div', { className: 'fila' },
        el('div', { className: 'series' }, b('menos', 'Quitar una serie', () => poner(-1)), n, b('mas', 'Añadir una serie', () => poner(1))),
        el('div', { className: 'series' }, b('subir', 'Subir', () => mover(i, i - 1), i === 0), b('bajar', 'Bajar', () => mover(i, i + 1), i === l.length - 1),
          b('quitar', 'Quitar', () => { l.splice(i, 1); pintarEditor(); }))));
  }));
}
$('rutina-nombre').oninput = ev => { borrador.nombre = ev.target.value; };
$('editor-guardar').onclick = async () => {
  borrador.nombre = borrador.nombre.trim();
  const falta = !borrador.nombre ? 'Ponle un nombre a la rutina.' : !borrador.ejercicios.length ? 'Añade al menos un ejercicio.' : '';
  $('editor-error').textContent = falta;
  if (falta) return;
  try { await guardar('rutinas', borrador); await cargarRutinas(); $('editor').close(); }
  catch { $('editor-error').textContent = 'No se ha podido guardar. Prueba otra vez.'; }
};
confirmar($('editor-borrar'), '¿Seguro? Pulsa otra vez', async () => { await borrar('rutinas', borrador.id); await cargarRutinas(); $('editor').close(); });

// Salir sin guardar: avisa una vez si hay cambios
let avisado = 0;
function salir() {
  if (JSON.stringify(borrador) !== original && Date.now() - avisado > 4000) {
    avisado = Date.now();
    $('editor-error').textContent = 'Tienes cambios sin guardar. Pulsa Cancelar otra vez para descartarlos.';
  } else { avisado = 0; $('editor').close(); }
}
$('editor-cancelar').onclick = salir;
$('editor').addEventListener('cancel', ev => { if (ev.target === $('editor')) { ev.preventDefault(); salir(); } });

// ---------- Elegir ejercicios (para una rutina o un entreno en marcha) ----------
let alElegir;
const contar = () => { $('selector-listo').textContent = elegidos.size ? `Añadir ${plural(elegidos.size, 'ejercicio', 'ejercicios')}` : 'Volver sin añadir'; };
const catalogo = montarCatalogo($('selector-catalogo'), {
  elegidos,
  alTocar: e => { elegidos.delete(e.id) || elegidos.add(e.id); contar(); },
  alCrear: e => { elegidos.add(e.id); catalogo.limpiar(); contar(); },
});
export function elegirEjercicios(f) { alElegir = f; elegidos.clear(); catalogo.limpiar(); contar(); $('selector').showModal(); $('selector').scrollTop = 0; }
$('selector-listo').onclick = () => { $('selector').close(); if (elegidos.size) alElegir([...elegidos]); };
$('editor-anadir').onclick = () => elegirEjercicios(ids => {
  for (const id of ids) borrador.ejercicios.push({ id, series: 3 });
  $('editor-error').textContent = '';
  pintarEditor();
});

$('ver-programas').onclick = elegirPrograma;
$('nueva-rutina').onclick = () => editar(null);
export const cuandoEmpiece = f => { alEmpezar = f; };
