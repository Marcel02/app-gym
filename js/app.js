import { leer, borrar } from './datos.js';
import { $, el, plural, icono, ICONOS, abrirPanel, cerrarPanel } from './util.js';
import { montarCatalogo, abrirFicha, cargarPropios } from './ejercicios.js';
import { rutinas, cargarRutinas, pintarRutinas, cuandoEmpiece, musculosDe } from './rutinas.js';
import { cuandoHayaPrograma, configurarEntreno, empezar, reanudar, tarjeta, clave, kilosDe, ultimoRecord, corregirEntreno, apuntarPasado } from './entreno.js';
import { configurarProgramas, programaActivo, faseDe } from './programas.js';
import { deslizar } from './animaciones.js';
import { cuandoImporte, cuandoCopie, diasSinCopia } from './copia.js';
import { cargarMedidas } from './cuerpo.js';
import { pintarProgreso } from './progreso.js';
import { vigilarVersion } from './version.js';
import { bonito } from './regla.js';
import './escena.js';
import { cuandoReciba, cuandoLlegueEntreno, mirarEnlace } from './compartir.js';
import { compartirEntreno, abrirEntreno, cargarAmigos, cuandoCambienRutinas } from './recibidos.js';

let entrenos = [];
let anyo = new Date().getFullYear();

// ---------- Utilidades ----------
const texto = (d, o) => d.toLocaleDateString('es-ES', o);
const delDia = k => entrenos.filter(e => e.dia === k);

// ---------- Menú ----------
const orden = [...document.querySelectorAll('#menu button')].map(b => b.dataset.ir);
let actual = 'inicio';
function marcarMenu() {
  $('punto').hidden = actual !== 'inicio';
  $('marca').style.transform = `translateX(${orden.indexOf(actual) * 100}%)`;
  document.querySelectorAll('#menu button').forEach(b => b.toggleAttribute('aria-current', b.dataset.ir === actual));
}
$('menu').onclick = ev => {
  const ir = ev.target.closest('button')?.dataset.ir;
  if (!ir || ir === actual) return;
  const sale = $(actual), entra = $(ir), sentido = Math.sign(orden.indexOf(ir) - orden.indexOf(actual));
  sale.classList.remove('activa'); entra.classList.add('activa');
  actual = ir;
  deslizar(sale, entra, sentido);
  marcarMenu();
  if (ir === 'calendario') irAlMes();
  if (ir === 'progreso') pintarProgreso();
};

// ---------- Inicio: ¿cuánto falta para cumplir la semana? ----------
let meta = 3; try { meta = Number(localStorage.getItem('meta-semana')) || meta; } catch {}
const hace = t => { const n = new Date(), d = new Date(t), dias = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return dias === 0 ? 'Hoy' : dias === 1 ? 'Ayer' : `Hace ${dias} días`; };
const poner = (id, v) => { $(id).querySelector('b').textContent = v; };
let siguiente = null;

function pintarInicio() {
  const hoy = new Date(), dia = (hoy.getDay() + 6) % 7, lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dia), domingo = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dia + 6);
  const semana = entrenos.filter(e => e.id >= lunes.getTime()), hechos = new Set(semana.map(e => e.dia)).size, faltan = Math.max(0, meta - hechos);
  const quedan = 7 - dia - (delDia(clave(hoy)).length ? 1 : 0); // días en los que aún puedes entrenar
  $('faltan').textContent = faltan;
  $('faltan-unidad').textContent = faltan === 1 ? 'entreno' : 'entrenos';
  const dias = quedan === 1 ? 'queda 1 día' : `quedan ${quedan} días`;
  $('ritmo').textContent = !faltan ? 'Semana cumplida' : quedan < faltan ? `Esta semana ya no llegas: ${quedan ? dias : 'no quedan días'}` : quedan === faltan ? `Vas justo: ${dias}` : `Vas a tiempo: ${dias}`;
  $('semana-barra').style.transform = `scaleX(${Math.min(1, hechos / meta)})`;
  $('cuenta-semana').textContent = `${hechos} de ${meta} esta semana`;
  $('fin-semana').textContent = texto(domingo, { weekday: 'short', day: 'numeric', month: 'short' });

  // Te toca la rutina que llevas más tiempo sin hacer
  const ultimaVez = r => entrenos.findLast(e => e.rutina === r.id)?.id || 0;
  const programa = programaActivo(rutinas);
  siguiente = [...(programa && !programa.acabado ? programa.rutinas : rutinas)].sort((a, b) => ultimaVez(a) - ultimaVez(b))[0] || null;
  poner('dato-toca', siguiente?.nombre || 'Crear una rutina');
  poner('dato-ultimo', entrenos.length ? hace(entrenos.at(-1).id) : 'Ninguno todavía');
  poner('dato-kilos', `${Math.round(semana.reduce((t, e) => t + kilosDe(e), 0)).toLocaleString('es-ES', { useGrouping: 'always' })} kg`);
  poner('dato-meta', plural(meta, 'día', 'días'));
  const sin = diasSinCopia(entrenos);
  $('dato-copia').hidden = sin < 7;
  poner('dato-copia', `Hace ${sin} días`);

  const r = ultimoRecord(entrenos);
  $('punto').hidden = actual !== 'inicio';
  $('etiqueta').firstChild.textContent = r ? `${bonito(r.peso)} kg` : 'Sin récords';
  $('etiqueta').lastChild.textContent = r ? `Récord: ${r.nombre.length > 24 ? r.nombre.slice(0, 23) + '…' : r.nombre}` : 'Apunta tu primera serie';
}
const ir = id => document.querySelector(`#menu [data-ir=${id}]`).click();
$('dato-toca').onclick = ev => { if (siguiente) empezar(siguiente, ev.currentTarget); else { ir('ejercicios'); $('tab-rutinas').click(); } };
$('dato-ultimo').onclick = () => { if (entrenos.length) abrirDia(entrenos.at(-1).dia); };
cuandoCopie(() => pintarInicio());
$('dato-copia').onclick = () => $('copia').click();
$('dato-kilos').onclick = $('etiqueta').onclick = () => ir('progreso');
$('dato-meta').onclick = () => abrirPanel(el('h2', {}, 'Meta semanal'), el('p', {}, 'Los días que quieres entrenar cada semana.'), el('div', { className: 'tiempos' }, ...[1, 2, 3, 4, 5, 6].map(n => el('button', { ariaPressed: String(n === meta), onclick: () => {
  meta = n; try { localStorage.setItem('meta-semana', n); } catch {} cerrarPanel(); pintarInicio();
} }, plural(n, 'día', 'días')))));

// ---------- Calendario ----------
function pintarCalendario() {
  const hoy = clave(new Date());
  $('anyo').textContent = anyo;
  const dias = new Set(entrenos.filter(e => e.dia.startsWith(anyo + '-')).map(e => e.dia)).size;
  $('dias-anyo').textContent = dias; $('dias-unidad').textContent = dias === 1 ? 'día' : 'días';
  $('meses').replaceChildren(...Array.from({ length: 12 }, (_, m) => {
    const caja = document.createElement('div'), h = document.createElement('h2'), r = document.createElement('div');
    caja.className = 'mes'; r.className = 'rejilla';
    h.textContent = texto(new Date(anyo, m, 1), { month: 'long' });
    for (const l of 'LMXJVSD') { const i = document.createElement('i'); i.textContent = l; r.append(i); }
    const total = new Date(anyo, m + 1, 0).getDate(), hueco = (new Date(anyo, m, 1).getDay() + 6) % 7;
    for (let d = 1; d <= total; d++) {
      const b = document.createElement('button'), k = clave(new Date(anyo, m, d)), e = delDia(k).at(-1);
      b.textContent = d; b.dataset.dia = k;
      if (d === 1) b.style.gridColumnStart = hueco + 1;
      if (k === hoy) b.classList.add('hoy');
      if (e) { b.classList.add('hecho'); b.ariaLabel = `${d}, entrenado`; }
      r.append(b);
    }
    caja.append(h, r);
    return caja;
  }));
}
function irAlMes() {
  const c = $('meses');
  c.scrollTop = anyo === new Date().getFullYear() && new Date().getMonth() > 0 ? $('meses').children[new Date().getMonth()].offsetTop - 16 : 0;
}
const cambiarAnyo = n => { anyo += n; pintarCalendario(); $('meses').scrollTop = 0; };
$('anyo-menos').onclick = () => cambiarAnyo(-1);
$('anyo-mas').onclick = () => cambiarAnyo(1);
$('meses').onclick = ev => { const k = ev.target.dataset.dia; if (k) abrirDia(k); };

// ---------- Entrenos de un día ----------
function abrirDia(k) {
  const [a, m, d] = k.split('-').map(Number), lista = delDia(k);
  abrirPanel(el('h2', {}, texto(new Date(a, m - 1, d), { weekday: 'long', day: 'numeric', month: 'long' })),
    el('p', {}, lista.length ? plural(lista.length, 'entreno', 'entrenos') : 'Sin entreno este día.'),
    ...lista.map(e => tarjeta(e, async () => { await borrar('entrenos', e.id); await refrescar(); abrirDia(k); }, [], b => corregirEntreno(e, b, abrirDia))),
    k <= clave(new Date()) && el('button', { className: 'crear ancho', onclick: () => elegirPasado(k) }, icono(ICONOS.mas), lista.length ? 'Añadir otro entreno' : 'Añadir entreno'));
}

// Apuntar después un entreno que ya hiciste
function elegirPasado(k) {
  const abrir = r => ev => apuntarPasado(k, r, ev.currentTarget, abrirDia);
  abrirPanel(el('h2', {}, '¿Qué hiciste?'), el('div', { className: 'opciones' },
    ...rutinas.map(r => el('button', { onclick: abrir(r) }, el('b', {}, r.nombre), el('small', {}, musculosDe(r)))),
    el('button', { onclick: abrir(null) }, el('b', {}, 'En blanco'), el('small', {}, 'Sin rutina'))));
}

// ---------- Ejercicios: pestañas ----------
$('pestanas').onclick = ev => {
  const t = ev.target.closest('button');
  if (!t) return;
  for (const b of $('pestanas').querySelectorAll('button')) {
    b.ariaSelected = String(b === t);
    $(b.getAttribute('aria-controls')).hidden = b !== t;
  }
};
montarCatalogo($('catalogo'), { alTocar: abrirFicha });

// ---------- Entreno ----------
configurarProgramas({ historial: () => entrenos, alCambiar: async () => { await cargarRutinas(); pintarInicio(); } });
cuandoHayaPrograma(faseDe);
configurarEntreno({ historial: () => entrenos, alGuardar: () => refrescar(), alCompartir: compartirEntreno });
cuandoEmpiece(empezar);
$('empezar').onclick = () => {
  if (!rutinas.length) { empezar(null, $('empezar')); return; }
  abrirPanel(el('h2', {}, '¿Qué entrenas?'), el('div', { className: 'opciones' },
    ...rutinas.map(r => el('button', { onclick: ev => empezar(r, ev.currentTarget) }, el('b', {}, r.nombre), el('small', {}, `${plural(r.ejercicios.length, 'ejercicio', 'ejercicios')} · ${musculosDe(r)}`))),
    el('button', { onclick: ev => empezar(null, ev.currentTarget) }, el('b', {}, 'En blanco'), el('small', {}, 'Sin rutina'))));
};

// ---------- Arranque ----------
async function refrescar() {
  entrenos = (await leer('entrenos')).sort((a, b) => a.id - b.id);
  pintarInicio(); pintarCalendario(); pintarProgreso(entrenos); pintarRutinas();
}
marcarMenu(); pintarInicio(); pintarCalendario();
cuandoReciba(cargarRutinas); cuandoCambienRutinas(cargarRutinas); cuandoLlegueEntreno(abrirEntreno);
mirarEnlace(); // si se ha abierto con un enlace: lo primero, sin esperar a la base de datos
await refrescar().catch(() => { $('cuenta-semana').textContent = 'No se pueden leer tus entrenos'; });
try { await cargarPropios(); await cargarRutinas(); await cargarMedidas(); pintarProgreso(); pintarInicio(); } catch { pintarRutinas(); }
cuandoImporte(async () => { await cargarPropios(); await cargarRutinas(); await cargarMedidas(); await cargarAmigos(); await refrescar(); });
navigator.storage?.persist?.().catch(() => {}); // pide al móvil que no borre los datos
await cargarAmigos().catch(() => {});
reanudar(); // si se cerró la app con un entreno a medias
vigilarVersion();
// Al volver a la app otro día, actualiza "hoy"
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pintarInicio(); pintarCalendario(); } });
