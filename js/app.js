import { leer, borrar } from './datos.js';
import { $, el, plural, abrirPanel } from './util.js';
import { montarCatalogo, abrirFicha, cargarPropios } from './ejercicios.js';
import { rutinas, cargarRutinas, pintarRutinas, cuandoEmpiece, musculosDe } from './rutinas.js';
import { configurarEntreno, empezar, reanudar, tarjeta, clave } from './entreno.js';
import { deslizar } from './animaciones.js';
import { cuandoImporte } from './copia.js';
import { cargarMedidas } from './cuerpo.js';
import { pintarProgreso } from './progreso.js';

let entrenos = [];
let anyo = new Date().getFullYear();

// ---------- Utilidades ----------
const texto = (d, o) => d.toLocaleDateString('es-ES', o);
const delDia = k => entrenos.filter(e => e.dia === k);

// ---------- Menú ----------
const orden = [...document.querySelectorAll('#menu button')].map(b => b.dataset.ir);
let actual = 'inicio';
function marcarMenu() {
  document.documentElement.dataset.color = actual;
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

// ---------- Inicio ----------
function pintarInicio() {
  const hoy = new Date();
  $('fecha').textContent = texto(hoy, { weekday: 'long', day: 'numeric', month: 'long' });
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (hoy.getDay() + 6) % 7);
  let hechos = 0;
  $('dias-semana').replaceChildren(...[...'LMXJVSD'].map((letra, i) => {
    const d = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i), k = clave(d), e = delDia(k).at(-1);
    const s = document.createElement('span'), b = document.createElement('b');
    b.textContent = d.getDate();
    s.append(letra, b);
    if (k === clave(hoy)) s.classList.add('hoy');
    if (e) { s.classList.add('hecho'); hechos++; }
    return s;
  }));
  $('cuenta-semana').textContent = hechos ? plural(hechos, 'día entrenado', 'días entrenados') : 'Aún sin entrenos';
}

// ---------- Calendario ----------
function pintarCalendario() {
  const hoy = clave(new Date());
  $('anyo').textContent = anyo;
  const dias = new Set(entrenos.filter(e => e.dia.startsWith(anyo + '-')).map(e => e.dia)).size;
  $('resumen-anyo').textContent = dias ? plural(dias, 'día entrenado', 'días entrenados') : 'Los días que entrenes se iluminarán aquí.';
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
  const c = $('calendario');
  c.scrollTop = anyo === new Date().getFullYear() && new Date().getMonth() > 0 ? $('meses').children[new Date().getMonth()].offsetTop - 90 : 0;
}
const cambiarAnyo = n => { anyo += n; pintarCalendario(); $('calendario').scrollTop = 0; };
$('anyo-menos').onclick = () => cambiarAnyo(-1);
$('anyo-mas').onclick = () => cambiarAnyo(1);
$('meses').onclick = ev => { const k = ev.target.dataset.dia; if (k) abrirDia(k); };

// ---------- Entrenos de un día ----------
function abrirDia(k) {
  const [a, m, d] = k.split('-').map(Number), lista = delDia(k);
  abrirPanel(el('h2', {}, texto(new Date(a, m - 1, d), { weekday: 'long', day: 'numeric', month: 'long' })),
    el('p', {}, lista.length ? plural(lista.length, 'entreno', 'entrenos') : 'Sin entreno este día.'),
    ...lista.map(e => tarjeta(e, async () => { await borrar('entrenos', e.id); await refrescar(); abrirDia(k); })));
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
configurarEntreno({ historial: () => entrenos, alGuardar: () => refrescar() });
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
  pintarInicio(); pintarCalendario(); pintarProgreso(entrenos);
}
marcarMenu(); pintarInicio(); pintarCalendario();
await refrescar().catch(() => { $('cuenta-semana').textContent = 'No se pueden leer tus entrenos'; });
try { await cargarPropios(); await cargarRutinas(); await cargarMedidas(); pintarProgreso(); } catch { pintarRutinas(); }
cuandoImporte(async () => { await cargarPropios(); await cargarRutinas(); await cargarMedidas(); await refrescar(); });
navigator.storage?.persist?.().catch(() => {}); // pide al móvil que no borre los datos
// Sin cobertura: solo en la versión publicada, para que en el portátil veas siempre los cambios
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) navigator.serviceWorker.register('sw.js');
reanudar(); // si se cerró la app con un entreno a medias
// Al volver a la app otro día, actualiza "hoy"
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pintarInicio(); pintarCalendario(); } });
