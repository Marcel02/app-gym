import { guardar } from './datos.js';
import { $, el, icono, ICONOS, plural, nuevoId, abrirPanel, cerrarPanel } from './util.js';
import { buscarEjercicio, esMio, cargarPropios, foto, notaDe, MUSCULOS, MATERIALES } from './ejercicios.js';

// ---------- Compartir rutinas ----------
// La rutina entera viaja dentro del enlace, detrás de la almohadilla: no pasa por ningún servidor.
// { n: nombre, e: [[ejercicio, series, nota?]], p: [[id, nombre, músculo, material]] con los ejercicios propios }
const aTexto = o => { let s = ''; for (const b of new TextEncoder().encode(JSON.stringify(o))) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deTexto = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

export function enlaceDe(r, conNotas) {
  const propios = [...new Set(r.ejercicios.map(x => x.id))].map(buscarEjercicio).filter(e => e?.propio);
  const o = { n: r.nombre, e: r.ejercicios.map(x => conNotas && notaDe(x.id) ? [x.id, x.series, notaDe(x.id)] : [x.id, x.series]) };
  if (propios.length) o.p = propios.map(e => [e.id, e.nombre, e.musculo, e.material]);
  return `${location.origin}${location.pathname.replace(/index\.html$/, '')}ver.html#r=${aTexto(o)}`;
}

// Lo que llega de fuera se comprueba entero antes de usarlo
const cadena = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
export function leerEnlace(texto) {
  try {
    const m = String(texto).match(/#r=([\w-]{8,20000})/);
    if (!m) return null;
    const o = deTexto(m[1]), propios = (Array.isArray(o.p) ? o.p : []).slice(0, 60)
      .filter(p => Array.isArray(p) && /^propio-[a-z0-9]{6,24}$/.test(p[0]) && cadena(p[1], 60) && MUSCULOS.includes(p[2]) && MATERIALES.includes(p[3]))
      .map(([id, nombre, musculo, material]) => ({ id, propio: true, otros: [], nombre: nombre.trim(), musculo, material }));
    const ver = id => buscarEjercicio(id) || propios.find(p => p.id === id);
    if (!cadena(o.n, 40) || !Array.isArray(o.e)) return null;
    const ejercicios = o.e.slice(0, 60).filter(x => Array.isArray(x) && typeof x[0] === 'string' && ver(x[0]))
      .map(([id, series, nota]) => ({ id, series: Math.min(20, Math.max(1, Math.round(Number(series)) || 3)), nota: cadena(nota, 300) ? nota.trim() : '' }));
    return ejercicios.length ? { nombre: o.n.trim(), ejercicios, propios: propios.filter(p => ejercicios.some(x => x.id === p.id)), ver } : null;
  } catch { return null; }
}

// Menú de compartir del móvil; si no lo hay, copia
export async function compartir(datos, copiar, aviso) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches && (!datos.files || navigator.canShare?.(datos))) {
    try { await navigator.share(datos); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await copiar(); } catch { aviso.textContent = 'No se ha podido compartir. Prueba otra vez.'; }
}

const lista = (r, ver) => el('div', { className: 'lista' }, ...r.ejercicios.map(x => el('div', { className: 'ejercicio' }, foto(ver(x.id)),
  el('span', { className: 'textos' }, el('b', {}, ver(x.id)?.nombre || 'Ejercicio'), el('small', {}, x.nota ? `${plural(x.series, 'serie', 'series')} · ${x.nota}` : plural(x.series, 'serie', 'series'))))));

export function compartirRutina(r) {
  const aviso = el('p', { className: 'estado-copia', role: 'status' }), hay = r.ejercicios.some(x => notaDe(x.id));
  let notas = false;
  const copiar = async () => { await navigator.clipboard.writeText(enlaceDe(r, notas)); aviso.textContent = 'Enlace copiado. Pégalo donde quieras.'; };
  const marca = el('button', { className: 'opcion', ariaPressed: 'false', onclick: () => { notas = !notas; marca.ariaPressed = String(notas); } }, el('span', {}, 'Incluir mis notas'), el('i', { className: 'casilla' }, icono(ICONOS.hecho)));
  abrirPanel(el('p', {}, 'Compartir rutina'), el('h2', {}, r.nombre), el('p', {}, `${plural(r.ejercicios.length, 'ejercicio', 'ejercicios')} con sus series. No se envían tus pesos ni tus entrenos.`),
    hay && marca,
    el('button', { className: 'principal ancha', onclick: () => compartir({ title: r.nombre, text: `Te paso mi rutina «${r.nombre}»`, url: enlaceDe(r, notas) }, copiar, aviso) }, 'Enviar rutina'),
    el('button', { className: 'suave', onclick: () => copiar().catch(() => { aviso.textContent = 'No se ha podido copiar.'; }) }, 'Copiar enlace'), aviso);
}

// ---------- Recibir ----------
let alRecibir = async () => {};
export const cuandoReciba = f => { alRecibir = f; };
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;

async function guardarRecibida(r, aviso) {
  try {
    for (const p of r.propios) if (!esMio(p.id)) await guardar('propios', p);
    for (const x of r.ejercicios) if (x.nota && !notaDe(x.id)) await guardar('notas', { id: x.id, texto: x.nota }); // tus notas mandan
    await guardar('rutinas', { id: nuevoId(), creada: Date.now(), nombre: r.nombre, ejercicios: r.ejercicios.map(({ id, series }) => ({ id, series })) });
    await cargarPropios(); await alRecibir();
  } catch { aviso.textContent = 'No se ha podido guardar. Prueba otra vez.'; return; }
  abrirPanel(el('h2', {}, 'Rutina añadida'), el('p', {}, `«${r.nombre}» ya está en Ejercicios, en tus rutinas.`));
}
export function verRecibida(texto) {
  const r = leerEnlace(texto);
  if (!r) { abrirPanel(el('h2', {}, 'No es una rutina'), el('p', {}, 'El enlace está incompleto o no es de esta app. Pide que te lo envíen otra vez.')); return; }
  const aviso = el('p', { className: 'estado-copia', role: 'status' }), movil = !instalada && matchMedia('(pointer: coarse)').matches;
  const anadir = clase => el('button', { className: clase, onclick: () => guardarRecibida(r, aviso) }, movil ? 'Añadir aquí, en el navegador' : 'Añadir a mis rutinas');
  // En el móvil el enlace se abre en el navegador, que no comparte datos con la app del icono: se copia y se pega allí
  const copiar = el('button', { className: 'principal ancha', onclick: async () => {
    try { await navigator.clipboard.writeText(texto); aviso.textContent = 'Copiada. Abre App Gym desde el icono y ve a Ejercicios y pulsa Abrir un enlace recibido.'; } catch { aviso.textContent = 'No se ha podido copiar.'; }
  } }, 'Copiar rutina');
  abrirPanel(el('p', {}, 'Te han enviado una rutina'), el('h2', {}, r.nombre), lista(r, r.ver),
    ...(movil ? [el('p', {}, 'Cópiala y pégala en la app de tu pantalla de inicio, en Ejercicios.'), copiar, aviso,
      el('details', { className: 'ayuda' }, el('summary', {}, 'Aún no tengo la app'), el('ol', {}, ...['En iPhone, abre este enlace en Safari.', 'Pulsa Compartir y Añadir a pantalla de inicio.', 'Vuelve aquí, copia la rutina y pégala en la app.'].map(t => el('li', {}, t)))),
      anadir('suave')] : [anadir('principal ancha'), aviso]));
}
// Los enlaces de entrenos los abre recibidos.js
let abrirEntreno = async () => false;
export const cuandoLlegueEntreno = f => { abrirEntreno = f; };
export async function pegarEnlace() {
  let t = '';
  try { t = await navigator.clipboard.readText(); } catch {}
  if (await abrirEntreno(t)) return;
  if (leerEnlace(t)) { verRecibida(t); return; }
  const c = el('textarea', { id: 'rutina-pegada', rows: 4, placeholder: 'Pega aquí el enlace', 'aria-label': 'Enlace recibido' }), error = el('p', { className: 'error', role: 'alert' });
  abrirPanel(el('h2', {}, 'Abrir enlace'), el('p', {}, 'Copia el enlace que te han enviado y pégalo aquí.'),
    el('form', { className: 'campos', onsubmit: async ev => { ev.preventDefault(); if (await abrirEntreno(c.value)) return; if (leerEnlace(c.value)) verRecibida(c.value); else error.textContent = 'Eso no es un enlace de App Gym.'; } }, c, error, el('button', { className: 'principal' }, 'Abrir')));
}
export function mirarEnlace() {
  if (!/^#[re]=/.test(location.hash)) return;
  const t = location.href;
  if (t.includes('#e=')) { abrirEntreno(t); return; }
  history.replaceState(null, '', location.pathname + location.search);
  verRecibida(t);
}
addEventListener('hashchange', mirarEnlace);
$('pegar-rutina').onclick = $('pegar-entreno').onclick = pegarEnlace;
