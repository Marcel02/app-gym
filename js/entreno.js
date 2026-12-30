import { guardar, borrar } from './datos.js';
import { $, el, icono, ICONOS, plural, confirmar, abrirPanel, cerrarPanel } from './util.js';
import { buscarEjercicio, abrirFicha, foto, notaDe, editarNota, cajaNota } from './ejercicios.js';
import { panelCambiar, sugerir } from './ciencia.js';
import { elegirEjercicios } from './rutinas.js';
import { crearRegla, bonito } from './regla.js';
import { circulo, confeti } from './animaciones.js';

const TIPOS = { N: 'Normal', C: 'Calentamiento', S: 'Superserie', D: 'Dropset', F: 'Fallo' };
const DESCANSO = 90;
let marcha = null, reloj, historial = () => [], alGuardar = async () => {}, alCompartir = () => {};
export const configurarEntreno = o => { historial = o.historial; alGuardar = o.alGuardar; alCompartir = o.alCompartir; };

// ---------- Utilidades ----------
export const clave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const nombreSegunHora = d => 'Entreno de ' + (d.getHours() < 5 || d.getHours() >= 21 ? 'noche' : d.getHours() < 14 ? 'mañana' : 'tarde');
const duracion = s => s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`;
const recordar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const recuerdo = k => { try { return localStorage.getItem(k); } catch { return null; } };
const salvar = () => marcha.edita || recordar('marcha', JSON.stringify(marcha)); // si se cierra la app, el entreno sigue
const dos = n => String(n).padStart(2, '0');
const minutos = s => `${Math.floor(s / 60)}:${dos(s % 60)}`;
const centro = b => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };

// Qué se apunta en cada ejercicio. clave: el dato sin el que la serie no cuenta
const PESO = { k: 'peso', nombre: 'Peso', u: 'kg', paso: 1, max: 400, cada: 10 };
function campos(e) {
  if (e?.musculo === 'Cardio') return [{ k: 'min', nombre: 'Tiempo', u: 'min', paso: 1, max: 240, cada: 5, clave: true }, { k: 'km', nombre: 'Distancia', u: 'km', paso: .1, max: 50, cada: 10 }];
  const peso = ['Barra', 'Barra Z', 'Multipower'].includes(e?.material) ? { ...PESO, paso: 2.5, cada: 4 } : PESO;
  if (e?.id === 'Plank' || e?.id === 'Side_Bridge') return [peso, { k: 'seg', nombre: 'Tiempo', u: 'seg', paso: 5, max: 600, cada: 6, clave: true }];
  return [peso, { k: 'reps', nombre: 'Repeticiones', u: 'reps', paso: 1, max: 100, cada: 5, clave: true }];
}
const seriesDe = x => Array.isArray(x.series) ? x.series : []; // los primeros entrenos solo guardaban el número
const vacia = s => ['peso', 'reps', 'min', 'km', 'seg'].every(k => s[k] == null);
const resumir = (s, e) => {
  const c = campos(e).filter(c => s[c.k] != null && !(c.k === 'peso' && !s.peso));
  return c.map(c => `${bonito(s[c.k])} ${c.u}`).join(s.min || s.km ? ' · ' : ' × ');
};

// La misma serie del último entreno en que hiciste ese ejercicio
function ultimaVez(id, i, x) {
  // compara calentamiento con calentamiento y serie con serie
  if (x) { const c = x.series[i].tipo === 'C'; i = x.series.slice(0, i).filter(s => (s.tipo === 'C') === c).length; return buscarUltima(id, i, c); }
  return buscarUltima(id, i, false);
}
function buscarUltima(id, i, calienta) {
  for (const e of historial().filter(e => !marcha || e.id < marcha.inicio).reverse()) {
    const s = (e.ejercicios || []).filter(x => x.id === id).flatMap(seriesDe).filter(s => (s.tipo === 'C') === calienta);
    if (s.length) return s[Math.min(i, s.length - 1)];
  }
  return null;
}

// ---------- Datos para la pantalla de inicio ----------
export const kilosDe = e => (e.ejercicios || []).flatMap(seriesDe).reduce((t, s) => s.tipo === 'C' ? t : t + (s.peso || 0) * (s.reps || 0), 0);
export function ultimoRecord(lista) { // el récord de peso más reciente
  const mejor = new Map(); let r = null;
  for (const e of lista) for (const x of e.ejercicios || []) for (const s of seriesDe(x)) if (s.tipo !== 'C' && s.peso > (mejor.get(x.id) || 0)) {
    mejor.set(x.id, s.peso); r = { id: x.id, peso: s.peso, nombre: buscarEjercicio(x.id)?.nombre || 'Ejercicio' };
  }
  return r && { ...r, peso: mejor.get(r.id) };
}

// ---------- Resumen de un entreno guardado ----------
export const textoSerie = (s, id) => resumir(s, buscarEjercicio(id)).replace(' reps', s.peso > 0 ? '' : ' reps');
export function tarjeta(e, alBorrar, records = [], alCorregir, ajeno) {
  const hechos = (e.ejercicios || []).filter(x => seriesDe(x).length), todas = hechos.flatMap(seriesDe), kilos = kilosDe(e);
  const dato = (v, t) => el('div', {}, el('b', {}, v), el('small', {}, t));
  const corto = s => s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h${s % 3600 >= 60 ? ` ${Math.floor(s % 3600 / 60)}` : ''}`;
  return el('div', { className: 'sesion' },
    el('b', { className: 'sesion-nombre' }, e.nombre || nombreSegunHora(new Date(e.id))),
    el('div', { className: 'cifras' }, dato(corto(e.segundos), 'duración'), dato(String(todas.length), todas.length === 1 ? 'serie' : 'series'),
      dato(`${Math.round(kilos).toLocaleString('es-ES', { useGrouping: 'always' })} kg`, 'en total')),
    ...hechos.map(x => resumenEjercicio(x, records.includes(x.id), ajeno)),
    todas.length > 0 && !ajeno && el('button', { className: 'crear ancho', onclick: () => alCompartir(e) }, icono(ICONOS.compartir), 'Compartir'),
    (alCorregir || alBorrar) && el('div', { className: 'acciones' },
      alCorregir && el('button', { onclick: ev => alCorregir(ev.currentTarget) }, 'Corregir'),
      alBorrar && confirmar(el('button', {}, 'Borrar'), '¿Seguro? Borrar', alBorrar)));
}
// Una fila por ejercicio con su mejor serie; al tocarla se ven todas, con una barra según el peso
function resumenEjercicio(x, record, ajeno) {
  const e = buscarEjercicio(x.id), lista = seriesDe(x), buenas = lista.filter(s => s.tipo !== 'C'), [c1, c2] = campos(e), clave = campos(e).find(c => c.clave);
  const k = lista.some(s => s.peso > 0) ? 'peso' : clave.k, tope = Math.max(...lista.map(s => s[k] || 0)) || 1;
  const mejor = (buenas.length ? buenas : lista).reduce((m, s) => (s[k] || 0) > (m[k] || 0) || ((s[k] || 0) === (m[k] || 0) && (s[clave.k] || 0) > (m[clave.k] || 0)) ? s : m);
  const u = [c1, c2].find(c => c.k === k).u, otro = [c1, c2].find(c => c.k !== k);
  const resto = s => s[otro.k] > 0 ? `${otro.k === 'reps' ? '× ' : ''}${bonito(s[otro.k])}${otro.k === 'reps' ? '' : ' ' + otro.u}` : '';
  const conRpe = lista.some(s => s.rpe);
  let n = 0;
  return el('details', { className: 'hecho-ej' },
    el('summary', {}, foto(e), el('span', { className: 'textos' }, el('b', {}, e?.nombre || 'Ejercicio'), el('small', {}, record ? el('mark', {}, 'Récord') : '', plural(lista.length, 'serie', 'series'))),
      el('span', { className: 'mejor' }, el('b', {}, `${bonito(mejor[k] || 0)} ${u}`), el('small', {}, resto(mejor))), icono(ICONOS.bajar)),
    ...lista.map(s => {
      if (s.tipo === 'N') n++;
      const palo = el('i', { className: s.tipo === 'C' ? 'floja' : '' }); palo.style.width = `${(s[k] || 0) / tope * 100}%`;
      return el('div', { className: 'hecha-serie' + (conRpe ? ' con-rpe' : '') }, el('i', { className: 'tipo-' + s.tipo }, s.tipo === 'N' ? String(n) : s.tipo), el('div', {}, palo), el('b', {}, `${bonito(s[k] || 0)} ${u}`), el('span', {}, resto(s)), conRpe ? el('small', {}, s.rpe ? `RPE ${s.rpe}` : '') : '');
    }), !ajeno && e ? el('button', { className: 'suave', onclick: () => abrirFicha(e) }, 'Ver mi progreso') : '');
}

// ---------- Sugerencia de peso ----------
const vecesDe = id => historial().filter(e => e.id < marcha.inicio).map(e => ({ t: e.id, series: (e.ejercicios || []).filter(x => x.id === id).flatMap(seriesDe) })).filter(v => v.series.length).slice(-4).reverse();
function cajaSugerencia(x, e, repintar) {
  if (marcha.edita || !e || !x.series.some(s => !s.hecha && s.tipo !== 'C')) return null;
  const libres = x.series.filter(s => !s.hecha && s.tipo !== 'C' && s.tipo !== 'D' && vacia(s)), v = sugerir(e, vecesDe(x.id), x.max ? { min: x.min, max: x.max } : null);
  const objetivo = x.max ? `Objetivo: ${x.min} a ${x.max} repeticiones.` : '';
  if (!v) return objetivo && campos(e)[1]?.k === 'reps' ? el('div', { className: 'sugerencia' }, el('span', {}, el('b', {}, objetivo), el('small', {}, `Es tu primera vez. Elige un peso con el que acabes en RPE ${marcha.rpe || 8}.`))) : null;
  if (campos(e)[1]?.k !== 'reps') return null;
  return el('div', { className: 'sugerencia' }, el('span', {}, el('b', {}, `Hoy ${v.sube ? 'sube a' : 'prueba'} ${v.peso ? `${bonito(v.peso)} kg × ` : ''}${v.reps}${v.peso ? '' : ' reps'}`), el('small', {}, `${v.texto}${objetivo ? ` ${objetivo}` : ''}`)),
    libres.length > 0 && el('button', { 'aria-label': 'Poner la sugerencia en las series que faltan', onclick: () => { for (const s of libres) { if (v.peso) s.peso = v.peso; s.reps = v.reps; } repintar(); } }, 'Poner'));
}
// ---------- Esfuerzo (RPE): cuántas repeticiones te quedaban ----------
const SOBRAN = { 10: 'no podías ni una más', 9: 'te quedaba 1', 8: 'te quedaban 2', 7: 'te quedaban 3', 6: 'te quedaban 4 o más' };
const conEsfuerzo = (s, e) => s.tipo !== 'C' && campos(e)[1]?.k === 'reps';
const botonesRpe = (s, alPoner) => el('div', { className: 'esfuerzo', role: 'group', 'aria-label': 'Esfuerzo de la serie' }, ...[6, 7, 8, 9, 10].map(r => el('button', { type: 'button', ariaPressed: String(s.rpe === r), 'aria-label': `RPE ${r}: ${SOBRAN[r]}`, onclick: () => { if (s.rpe === r) delete s.rpe; else s.rpe = r; alPoner(r); } }, el('b', {}, String(r)), el('small', {}, r === 6 ? '4 o más' : r === 10 ? 'ninguna' : `${10 - r} más`))));
// ---------- Récord en el momento ----------
function miraRecord(x, s) {
  delete s.record;
  if (marcha.edita || s.tipo === 'C' || !(s.reps > 0)) return;
  const viejas = historial().filter(h => h.id < marcha.inicio).flatMap(h => (h.ejercicios || []).filter(y => y.id === x.id).flatMap(seriesDe));
  if (!viejas.length) return; // la primera vez todo sería récord
  const antes = [...viejas, ...marcha.ejercicios.filter(y => y.id === x.id).flatMap(y => y.series).filter(o => o !== s && o.hecha)].filter(o => o.tipo !== 'C' && o.reps > 0);
  if (!antes.length) return;
  const peso = Math.max(...antes.map(o => o.peso || 0)), nombre = buscarEjercicio(x.id)?.nombre || 'Ejercicio';
  const mismas = antes.filter(o => (o.peso || 0) >= (s.peso || 0)), reps = Math.max(0, ...mismas.map(o => o.reps));
  let t, sub;
  if (s.peso > peso && peso > 0) { t = `¡Récord! ${bonito(s.peso)} kg`; sub = `${nombre}. Antes, ${bonito(peso)} kg.`; }
  else if (antes.some(o => (o.peso || 0) === (s.peso || 0)) && s.reps > reps) { t = s.peso > 0 ? `¡Récord! ${s.reps} repeticiones con ${bonito(s.peso)} kg` : `¡Récord! ${s.reps} repeticiones`; sub = `${nombre}. Antes, ${reps}.`; }
  else return;
  s.record = true;
  const a = $('aviso-record'); a.replaceChildren(el('b', {}, t), el('small', {}, sub)); a.hidden = false;
  a.style.animation = 'none'; void a.offsetWidth; a.style.animation = '';
  clearTimeout(miraRecord.t); miraRecord.t = setTimeout(() => { a.hidden = true; }, 4500);
  confeti(['#111', '#777', '#fff']); navigator.vibrate?.(80);
}

// ---------- Pantalla del entreno ----------
const listo = s => s.hecha;
let preguntar = null; // la última serie hecha, a la espera de que digas el esfuerzo
function pintar() {
  $('entreno-lista').replaceChildren(...(marcha.rpe && !marcha.edita ? [el('p', { className: 'semana-programa' }, `Semana ${marcha.semana}: acaba cada serie con ${plural(10 - marcha.rpe, 'repetición', 'repeticiones')} de sobra (RPE ${marcha.rpe}).`)] : []), ...marcha.ejercicios.map(tarjetaEjercicio));
  $('entreno-vacio').hidden = marcha.ejercicios.length > 0;
  contar();
}
function contar() {
  const s = marcha.ejercicios.flatMap(x => x.series), h = s.filter(listo).length;
  if (marcha.edita) {
    $('entreno-faltan').textContent = h; $('entreno-unidad').textContent = h === 1 ? 'serie' : 'series';
    $('entreno-cuenta').textContent = marcha.edita === 'nuevo' ? 'Entreno de otro día' : 'Corrigiendo';
    $('entreno-barra').style.transform = `scaleX(${s.length ? h / s.length : 0})`;
    return;
  }
  $('entreno-faltan').textContent = s.length - h; $('entreno-unidad').textContent = s.length - h === 1 ? 'serie' : 'series';
  $('entreno-cuenta').textContent = s.length ? `${h} de ${s.length} hechas` : 'Sin ejercicios todavía';
  $('entreno-barra').style.transform = `scaleX(${s.length ? h / s.length : 0})`;
}
function tarjetaEjercicio(x) {
  const e = buscarEjercicio(x.id), nombre = e?.nombre || 'Ejercicio';
  const caja = el('article', { className: 'bloque' });
  const repintar = () => { caja.replaceWith(tarjetaEjercicio(x)); contar(); salvar(); };
  const anotar = () => editarNota(x.id, () => { cerrarPanel(); pintar(); });
  let n = 0;
  caja.append(...[
    el('div', { className: 'ejercicio' },
      el('button', { className: 'abrir', onclick: () => e && abrirFicha(e), 'aria-label': `Ver ${nombre}` }, foto(e)),
      el('span', { className: 'textos' }, el('b', {}, nombre),
        el('span', { className: 'ajustes' }, el('button', { className: 'descanso', onclick: () => elegirDescanso(x.id, repintar) }, descansoDe(x.id) ? `Descanso ${minutos(descansoDe(x.id))}` : 'Sin descanso'),
          !notaDe(x.id) && el('button', { className: 'descanso', onclick: anotar, 'aria-label': `Añadir nota a ${nombre}` }, 'Nota'))),
      el('button', { className: 'mini', 'aria-label': `Cambiar o quitar ${nombre}`, onclick: () => opciones(x, nombre) }, icono(ICONOS.mas3))),
    ...(notaDe(x.id) ? [cajaNota(x.id, anotar)] : []), cajaSugerencia(x, e, repintar),
    ...x.series.flatMap((s, i) => {
      if (s.tipo === 'N' || s.tipo === 'S') n++;
      const antes = !s.hecha && vacia(s) && ultimaVez(x.id, i, x), abrir = () => abrirSerie(x, i, repintar);
      return [
        el('div', { className: 'serie' + (s.hecha ? ' hecha' : '') },
          el('button', { className: 'valores', onclick: abrir, 'aria-label': `Serie ${i + 1} de ${nombre}: ${resumir(s, e) || 'sin apuntar'}` },
            el('i', { className: 'tipo-' + s.tipo }, s.tipo === 'N' ? String(n) : s.tipo),
            ...campos(e).map(c => el('span', {}, el('b', {}, s[c.k] == null ? '–' : bonito(s[c.k])), ' ' + c.u, c.k === 'reps' && s.hecha && (s.record || s.rpe) ? el('small', {}, [s.record && 'Récord', s.rpe && `RPE ${s.rpe}`].filter(Boolean).join(' · ')) : ''))),
          el('button', { className: 'casilla', ariaPressed: String(!!s.hecha), 'aria-label': `Marcar serie ${i + 1} como hecha`, onclick: () => {
            if (s.hecha) { s.hecha = false; delete s.record; repintar(); return; }
            if (s[campos(e).find(c => c.clave).k] > 0) hacer(x, s, repintar); else abrir();
          } }, icono(ICONOS.hecho))),
        antes && el('button', { className: 'ultima', onclick: () => { for (const c of campos(e)) s[c.k] = antes[c.k] ?? null; repintar(); } }, `Última vez: ${resumir(antes, e)}`, el('b', {}, 'Poner')),
        s === preguntar && s.hecha && !marcha.edita && conEsfuerzo(s, e) && el('div', { className: 'pregunta' }, el('p', {}, '¿Cuántas repeticiones te quedaban?'), botonesRpe(s, () => { preguntar = null; repintar(); })),
      ];
    }).filter(Boolean),
    x.series.some(s => s.tipo === 'S') && el('p', { className: 'union' }, siguiente(x) ? `Superserie con ${buscarEjercicio(siguiente(x).id)?.nombre || 'el siguiente'}: sin descanso entre los dos` : 'Superserie: añade otro ejercicio después de este'),
    el('button', { className: 'crear', onclick: () => { x.series.push({ tipo: x.series.at(-1)?.tipo === 'S' ? 'S' : 'N' }); repintar(); } }, icono(ICONOS.mas), 'Añadir serie')].filter(Boolean));
  return caja;
}
// ---------- Superseries ----------
// Una serie marcada como superserie no descansa: pasa al ejercicio siguiente, y al acabar ese vuelve al primero
const siguiente = x => marcha.ejercicios[marcha.ejercicios.indexOf(x) + 1];
const quedan = x => x?.series.some(s => !s.hecha);
function guiar(x) {
  setTimeout(() => {
    const c = marcha && $('entreno-lista').querySelectorAll('.bloque')[marcha.ejercicios.indexOf(x)];
    if (!c) return;
    c.scrollIntoView({ behavior: 'smooth', block: 'start' });
    c.classList.add('ahora'); setTimeout(() => c.classList.remove('ahora'), 1600);
  }, 120);
}
function primeroDeLaSuperserie(x) {
  let i = marcha.ejercicios.indexOf(x);
  while (i > 0 && marcha.ejercicios[i - 1].series.some(s => s.tipo === 'S')) i--;
  return marcha.ejercicios[i];
}
function hacer(x, s, repintar) {
  s.hecha = true; marcha.ultima = Date.now(); miraRecord(x, s);
  const otra = preguntar && preguntar !== s; preguntar = s.rpe ? null : s;
  if (otra) pintar();
  repintar();
  if (marcha.edita) return;
  if (s.tipo === 'S' && quedan(siguiente(x))) { marcha.descanso = null; salvar(); latido(); guiar(siguiente(x)); return; }
  empezarDescanso(descansoDe(x.id));
  const primero = primeroDeLaSuperserie(x);
  if (primero !== x && quedan(primero)) guiar(primero);
}
// ---------- Cambiar un ejercicio por otro ----------
function opciones(x, nombre) {
  const e = buscarEjercicio(x.id), hechos = new Set(historial().flatMap(h => (h.ejercicios || []).map(y => y.id)));
  const abajo = [el('button', { className: 'crear ancho', onclick: () => { cerrarPanel(); elegirEjercicios(ids => cambiar(x, ids[0], ids.slice(1))); } }, 'Buscar en todo el catálogo'),
    el('button', { className: 'suave', onclick: () => quitar(x, nombre) }, 'Quitar del entreno')];
  if (e) panelCambiar(e, { hechos, aviso: '¿Está ocupado? Primero salen las mejores para ganar músculo. Solo cambia en este entreno.', alElegir: id => cambiar(x, id), abajo });
  else abrirPanel(el('h2', {}, nombre), ...abajo);
}
// Las series que ya hiciste se quedan en el ejercicio de antes; las que faltan pasan al nuevo
function cambiar(x, id, mas = []) {
  const i = marcha.ejercicios.indexOf(x), hechas = x.series.filter(listo), faltan = x.series.filter(s => !listo(s)).map(s => ({ tipo: s.tipo }));
  const nuevos = [{ id, ...(x.max && { min: x.min, max: x.max }), series: faltan.length ? faltan : [{ tipo: 'N' }] }, ...mas.map(id => ({ id, series: [{ tipo: 'N' }, { tipo: 'N' }, { tipo: 'N' }] }))];
  marcha.ejercicios.splice(i, 1, ...(hechas.length ? [{ ...x, series: hechas }] : []), ...nuevos);
  if ($('panel').open) cerrarPanel();
  pintar(); salvar(); guiar(nuevos[0]);
}
function quitar(x, nombre) {
  abrirPanel(el('h2', {}, `¿Quitar ${nombre}?`), el('p', {}, 'Se borran también las series que hayas apuntado hoy en este ejercicio.'),
    el('button', { className: 'principal ancha', onclick: () => { marcha.ejercicios.splice(marcha.ejercicios.indexOf(x), 1); cerrarPanel(); pintar(); salvar(); } }, 'Quitar del entreno'));
}
$('entreno-anadir').onclick = () => elegirEjercicios(ids => {
  for (const id of ids) marcha.ejercicios.push({ id, series: [{ tipo: 'N' }, { tipo: 'N' }, { tipo: 'N' }] });
  pintar(); salvar();
});
$('entreno-nombre').oninput = ev => { marcha.nombre = ev.target.value; salvar(); };

// ---------- Apuntar una serie ----------
const DISCOS = [[25, '#111', 100], [20, '#333', 100], [15, '#555', 88], [10, '#777', 75], [5, '#999', 56], [2.5, '#bbb', 44], [1.25, '#ddd', 32]];
function pintarBarra(caja, kilos) {
  let lado = (kilos - 20) / 2, texto = [];
  const discos = [];
  if (lado > 0) for (const [kg, color, alto] of DISCOS) while (lado >= kg - 1e-6) {
    lado -= kg; texto.push(bonito(kg));
    const d = el('i', {}); d.style.background = color; d.style.height = alto + '%'; discos.push(d);
  }
  caja.firstChild.replaceChildren(...discos.slice(0, 14));
  caja.lastChild.textContent = kilos === null ? 'Desliza la regla y se carga la barra' : kilos < 20 ? 'La barra olímpica sola ya pesa 20 kg' : !texto.length ? 'Solo la barra de 20 kg'
    : `Por lado: ${texto.join(' + ')}${lado > .01 ? ' y un poco más' : ''}, con barra de 20 kg`;
}
function abrirSerie(x, i, repintar) {
  const e = buscarEjercicio(x.id), s = x.series[i], antes = ultimaVez(x.id, i, x), previa = x.series.slice(0, i).reverse().find(p => !vacia(p));
  const cs = campos(e), error = el('p', { className: 'error', role: 'alert' });
  const barra = e?.material === 'Barra' && cs[0].k === 'peso' && el('div', { className: 'barra' }, el('div', {}), el('p', {}));
  const cambio = (c, v) => { s[c.k] = v; error.textContent = ''; if (barra && c.k === 'peso') pintarBarra(barra, v); repintarFondo(); };
  let pendiente; const repintarFondo = () => { clearTimeout(pendiente); pendiente = setTimeout(salvar, 200); };
  const reglas = cs.map(c => crearRegla({ id: 'serie-' + c.k, nombre: c.nombre, unidad: c.u, valor: s[c.k], paso: c.paso, max: c.max, cada: c.cada, alCambiar: v => cambio(c, v) }));
  const atajo = (texto, c, r, de) => de?.[c.k] != null && (c.k !== 'peso' || de.peso > 0) &&
    el('button', { type: 'button', className: 'ultima', onclick: () => r.poner(de[c.k]) }, `${texto}: ${bonito(de[c.k])} ${c.u}`, el('b', {}, 'Poner'));
  const rpe = botonesRpe(s, () => { [...rpe.children].forEach((b, j) => { b.ariaPressed = String(s.rpe === j + 6); }); repintarFondo(); });
  const tipos = el('div', { className: 'chips' }, ...Object.entries(TIPOS).map(([k, t]) => el('button', { type: 'button', value: k, ariaPressed: String(s.tipo === k) }, t)));
  tipos.onclick = ev => { if (!ev.target.value) return; const antes = s.tipo; s.tipo = ev.target.value;
    // poner o quitar superserie vale también para las series que te quedan
    if (s.tipo === 'S' || antes === 'S') for (const o of x.series.slice(i + 1)) if (!o.hecha && (o.tipo === 'N' || o.tipo === 'S')) o.tipo = s.tipo === 'S' ? 'S' : 'N';
    [...tipos.children].forEach(b => b.ariaPressed = String(b === ev.target)); };

  abrirPanel(el('p', {}, `Serie ${i + 1}`), el('h2', {}, e?.nombre || 'Ejercicio'), notaDe(x.id) && el('p', { className: 'nota-breve' }, notaDe(x.id)), tipos,
    el('form', { onsubmit: ev => {
      ev.preventDefault();
      const c = cs.find(c => c.clave);
      if (!(s[c.k] > 0)) { error.textContent = `Falta poner ${{ reps: 'las repeticiones', min: 'el tiempo', seg: 'el tiempo' }[c.k]}.`; return; }
      cerrarPanel(); hacer(x, s, repintar);
    } },
      ...cs.flatMap((c, n) => [reglas[n].nodo, c.k === 'peso' && barra, atajo('Última vez', c, reglas[n], antes), atajo('Serie anterior', c, reglas[n], previa)]).filter(Boolean),
      conEsfuerzo({ tipo: 'N' }, e) && el('div', { className: 'pregunta' }, el('p', {}, 'Esfuerzo: repeticiones que te quedaban'), rpe), error, el('button', { className: 'principal ancha' }, s.hecha ? 'Guardar serie' : 'Serie hecha')),
    x.series.length > 1 && el('button', { className: 'suave', onclick: () => { x.series.splice(i, 1); cerrarPanel(); } }, 'Quitar esta serie'));
  if (barra) pintarBarra(barra, s.peso ?? null);
  reglas.forEach(r => r.colocar());
  $('panel').addEventListener('close', () => { if (marcha) repintar(); }, { once: true });
}

// ---------- Descanso ----------
let descansos = {}; try { descansos = JSON.parse(recuerdo('descansos')) || {}; } catch {}
const descansoDe = id => descansos[id] ?? DESCANSO;
function elegirDescanso(id, repintar) {
  abrirPanel(el('h2', {}, 'Descanso'), el('p', {}, `${buscarEjercicio(id)?.nombre || 'Este ejercicio'}. Se recuerda para la próxima vez.`),
    el('div', { className: 'tiempos' }, ...[0, 30, 45, 60, 90, 120, 150, 180, 240].map(t => el('button', { ariaPressed: String(descansoDe(id) === t), onclick: () => {
      descansos[id] = t; recordar('descansos', JSON.stringify(descansos)); cerrarPanel(); repintar();
    } }, t ? minutos(t) : 'Sin'))));
}
let audio;
function pitar() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  [0, .22, .44].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), a = audio.currentTime + t;
    o.frequency.value = i === 2 ? 1320 : 880; g.gain.setValueAtTime(.25, a); g.gain.exponentialRampToValueAtTime(.001, a + .2);
    o.connect(g).connect(audio.destination); o.start(a); o.stop(a + .2);
  });
}
// iOS solo deja sonar si el audio se activa con un toque
addEventListener('click', () => { if (!marcha) return; try { audio ??= new AudioContext(); if (audio.state !== 'running') audio.resume(); } catch {} }, true);
function empezarDescanso(s) { marcha.descanso = s ? { fin: Date.now() + s * 1000, total: s } : null; salvar(); latido(); }
function latidoDescanso() {
  const d = marcha.descanso, queda = d ? Math.ceil((d.fin - Date.now()) / 1000) : 0;
  $('descanso').hidden = !d;
  if (!d) return;
  if (queda <= 0) { if (queda > -3) pitar(); marcha.descanso = null; salvar(); $('descanso').hidden = true; return; }
  $('descanso-tiempo').textContent = minutos(queda);
  $('descanso-barra').style.transform = `scaleX(${Math.min(1, queda / d.total)})`;
}
const sumar = n => { const d = marcha?.descanso; if (d) { d.fin += n * 1000; d.total = Math.max(d.total, Math.ceil((d.fin - Date.now()) / 1000)); salvar(); latido(); } };
$('descanso-menos').onclick = () => sumar(-15);
$('descanso-mas').onclick = () => sumar(15);
$('descanso-saltar').onclick = () => { marcha.descanso = null; salvar(); latido(); };

// ---------- Cronómetro y pantalla encendida ----------
function latido() {
  if (!marcha || marcha.edita) return;
  const s = Math.max(0, Math.floor((Date.now() - marcha.inicio) / 1000));
  $('crono').textContent = s < 3600 ? `${dos(Math.floor(s / 60))}:${dos(s % 60)}` : `${Math.floor(s / 3600)}:${dos(Math.floor(s % 3600 / 60))}:${dos(s % 60)}`;
  latidoDescanso();
}
let despierta;
async function mantenerPantalla() {
  try { if (marcha && !marcha.edita && !document.hidden) { const w = await navigator.wakeLock.request('screen'); if (marcha) despierta = w; else w.release(); } } catch {}
}
document.addEventListener('visibilitychange', () => { mantenerPantalla(); latido(); });

// ---------- Empezar y terminar ----------
function ponerEnMarcha(m) {
  marcha = m;
  $('entreno-nombre').value = m.nombre;
  $('terminar').textContent = m.edita ? 'Guardar' : 'Terminar';
  $('entreno-datos').hidden = $('salir-edicion').hidden = !m.edita;
  $('descartar').hidden = !!m.edita;
  if (m.edita) $('descanso').hidden = true;
  pintar(); latido();
  reloj = setInterval(latido, 500);
  $('menu').inert = $('pantallas').inert = true;
  mantenerPantalla();
}
const preparar = lista => (lista || []).map(x => ({ id: x.id, ...(x.max && { min: x.min, max: x.max }), series: Array.isArray(x.series) ? x.series : Array.from({ length: x.series }, () => ({ tipo: 'N' })) }));
// Si la última vez hiciste esta rutina con superseries, vuelven a salir puestas
function conSuperseries(rutina) {
  const lista = preparar(rutina?.ejercicios), antes = rutina && historial().findLast(e => e.rutina === rutina.id);
  for (const x of lista) if (antes?.ejercicios?.some(y => y.id === x.id && seriesDe(y).some(s => s.tipo === 'S'))) x.series.forEach(s => { s.tipo = 'S'; });
  return lista;
}
export function empezar(rutina, boton) {
  if (marcha) return;
  const sitio = centro(boton);
  if ($('panel').open) cerrarPanel();
  ponerEnMarcha({ inicio: Date.now(), nombre: rutina?.nombre || nombreSegunHora(new Date()), rutina: rutina?.id, ...faseDe(rutina), ejercicios: conSuperseries(rutina) });
  salvar();
  circulo($('entreno'), ...sitio, true).then(() => { $('entreno-hoja').scrollTop = 0; });
}
// Si la rutina es de un programa: en qué semana vas y cuánto apretar
let faseDe = () => ({});
export const cuandoHayaPrograma = f => { faseDe = f; };
export const enMarcha = () => !!marcha;

// ---------- Corregir un entreno guardado o apuntar uno de otro día ----------
let alSalir = () => {};
function abrirEdicion(m, boton, volver) {
  if (marcha) return;
  const sitio = centro(boton), hoy = clave(new Date());
  alSalir = volver;
  if ($('panel').open) cerrarPanel();
  $('editar-dia').max = hoy; $('editar-dia').value = m.dia;
  $('editar-minutos').value = m.segundos ? Math.round(m.segundos / 60) : '';
  ponerEnMarcha(m);
  verDia();
  circulo($('entreno'), ...sitio, true).then(() => { $('entreno-hoja').scrollTop = 0; });
}
const verDia = () => { const [a, m, d] = $('editar-dia').value.split('-').map(Number); $('crono').textContent = a ? new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }) : 'Elige el día'; };
$('editar-dia').oninput = verDia;
export function corregirEntreno(e, boton, volver) {
  abrirEdicion({ edita: 'guardado', id: e.id, inicio: e.id, dia: e.dia, segundos: e.segundos, rutina: e.rutina, nombre: e.nombre || nombreSegunHora(new Date(e.id)),
    ejercicios: (e.ejercicios || []).map(x => ({ id: x.id, series: seriesDe(x).map(s => ({ ...s, hecha: true })) })) }, boton, volver);
}
export function apuntarPasado(dia, rutina, boton, volver) {
  const [a, m, d] = dia.split('-').map(Number);
  abrirEdicion({ edita: 'nuevo', inicio: new Date(a, m - 1, d, 12).getTime(), dia, segundos: 0, rutina: rutina?.id, nombre: rutina?.nombre || 'Entreno', ejercicios: preparar(rutina?.ejercicios) }, boton, volver);
}
async function guardarEdicion() {
  const dia = $('editar-dia').value, [a, m, d] = dia.split('-').map(Number), min = Number($('editar-minutos').value);
  if (!dia || dia > clave(new Date())) { if ($('panel').open) cerrarPanel(); $('editar-error').textContent = 'Elige un día que no sea futuro.'; $('entreno-hoja').scrollTop = 0; return; }
  // El identificador es la hora de inicio: si cambia el día, se conserva la hora
  const h = new Date(marcha.inicio);
  let id = dia === marcha.dia ? marcha.inicio : new Date(a, m - 1, d, h.getHours(), h.getMinutes(), h.getSeconds()).getTime();
  while (historial().some(e => e.id === id && e.id !== marcha.id)) id++;
  const e = { id, dia, nombre: marcha.nombre.trim() || 'Entreno', rutina: marcha.rutina, segundos: Math.round(marcha.segundos / 60) === min ? marcha.segundos : Math.max(0, Math.round(min * 60)) || 0,
    ejercicios: marcha.ejercicios.map(x => ({ id: x.id, series: x.series.filter(listo).map(({ hecha, record, ...s }) => s) })).filter(x => x.series.length) };
  try { await guardar('entrenos', e); if (marcha.id && marcha.id !== id) await borrar('entrenos', marcha.id); }
  catch { if ($('panel').open) cerrarPanel(); $('editar-error').textContent = 'No se ha podido guardar. Prueba otra vez.'; return; }
  if ($('panel').open) cerrarPanel();
  await alGuardar(); await cerrarEntreno(); alSalir(dia);
}
confirmar($('salir-edicion'), 'Pulsa otra vez para salir', () => { if (!marcha) return; const { dia } = marcha; cerrarEntreno().then(() => alSalir(dia)); });

export function reanudar() {
  let m; try { m = JSON.parse(recuerdo('marcha')); } catch {}
  if (!m || marcha) return;
  $('entreno').hidden = false;
  ponerEnMarcha({ ...m, nombre: m.nombre || nombreSegunHora(new Date(m.inicio)), ejercicios: preparar(m.ejercicios) });
}
async function cerrarEntreno() {
  clearInterval(reloj);
  if (!marcha.edita) recordar('marcha', null);
  $('editar-error').textContent = '';
  marcha = null; preguntar = null; $('aviso-record').hidden = true;
  despierta?.release().catch(() => {}); despierta = null;
  $('menu').inert = $('pantallas').inert = false;
  const [x, y] = centro($('empezar'));
  await circulo($('entreno'), x || innerWidth / 2, y || innerHeight / 2, false);
}
const tope = (id, lista) => Math.max(0, ...lista.flatMap(e => (e.ejercicios || []).filter(x => x.id === id).flatMap(seriesDe)).filter(s => s.tipo !== 'C').map(s => s.peso || 0));
// Ejercicios en los que ese día superaste tu mejor peso hasta entonces
export function recordsDe(e) {
  const antes = historial().filter(h => h.id < e.id);
  return [...new Set((e.ejercicios || []).map(x => x.id))].filter(id => { const t = tope(id, antes); return t > 0 && tope(id, [e]) > t; });
}
// Mejor serie en una línea: «82,5 kg × 8»
export function mejorDe(x) {
  const ej = buscarEjercicio(x.id), l = seriesDe(x), b = l.filter(s => s.tipo !== 'C'), c = campos(ej).find(c => c.clave).k, v = s => [s.peso || 0, s[c] || 0];
  return resumir((b.length ? b : l).reduce((m, s) => { const [p, q] = v(s), [a, d] = v(m); return p > a || (p === a && q > d) ? s : m; }), ej).replace(' reps', x.series.some(s => s.peso > 0) ? '' : ' reps');
}
async function terminar() {
  if (!marcha) return;
  if (marcha.edita) { guardarEdicion(); return; }
  const ini = new Date(marcha.inicio), ahora = Date.now();
  // Si te lo dejaste abierto, cuenta hasta la última serie
  const fin = marcha.ultima && ahora - marcha.ultima > 36e5 ? marcha.ultima : ahora;
  const e = { id: marcha.inicio, dia: clave(ini), nombre: marcha.nombre.trim() || nombreSegunHora(ini), rutina: marcha.rutina, segundos: Math.round((fin - marcha.inicio) / 1000),
    ejercicios: marcha.ejercicios.map(x => ({ id: x.id, series: x.series.filter(listo).map(({ hecha, record, ...s }) => s) })).filter(x => x.series.length) };
  const antes = historial(), records = [...new Set(e.ejercicios.map(x => x.id))].filter(id => { const t = tope(id, antes); return t > 0 && tope(id, [e]) > t; });
  try { await guardar('entrenos', e); }
  catch { $('terminar').textContent = 'Reintentar'; return; }
  if ($('panel').open) cerrarPanel();
  await alGuardar();
  await cerrarEntreno();
  confeti(['#111', '#777', '#fff']);
  abrirPanel(el('h2', {}, records.length ? '¡Récord!' : '¡Entreno hecho!'), el('p', {}, 'Ya está en tu calendario.'), tarjeta(e, null, records));
}
$('terminar').onclick = () => {
  const faltan = marcha.ejercicios.flatMap(x => x.series).filter(s => !s.hecha).length;
  if (!faltan) { terminar(); return; }
  abrirPanel(el('h2', {}, marcha.edita ? '¿Guardar así?' : '¿Terminar ya?'), el('p', {}, `${faltan === 1 ? 'Queda 1 serie sin marcar y no se guardará' : `Quedan ${faltan} series sin marcar y no se guardarán`}.`),
    el('button', { className: 'principal ancha', onclick: terminar }, marcha.edita ? 'Guardar entreno' : 'Terminar entreno'));
};
confirmar($('descartar'), 'Pulsa otra vez para descartar', () => { if (marcha) cerrarEntreno(); });
