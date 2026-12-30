import { CATALOGO } from '../datos/catalogo.js';
import { leer, guardar, borrar } from './datos.js';
import { $, el, icono, ICONOS, plural, nuevoId, confirmar, abrirPanel, cerrarPanel } from './util.js';
import { buscarEjercicio, prestar, esMio, cargarPropios, MUSCULOS, MATERIALES } from './ejercicios.js';
import { tarjeta, recordsDe, kilosDe, clave } from './entreno.js';
import { coloresEntreno } from './mapa.js';
import { cuerpo3d } from './cuerpo3d.js';
import { compartir } from './compartir.js';
import { imagenesEntreno } from './imagen.js';

// ---------- Entrenos por enlace ----------
// El entreno completo viaja comprimido en el propio enlace (#e=...), sin pasar por ningún servidor.
// Cada ejercicio se nombra con un código corto que sale de su identificador, para que el enlace no sea eterno.
const codigo = id => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
const POR_CODIGO = new Map(CATALOGO.map(e => [codigo(e.id), e.id]));
const CAMPOS = [['peso', 2000], ['reps', 1000], ['min', 1440], ['km', 1000], ['seg', 86400], ['rpe', 10]];
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches, tactil = matchMedia('(pointer: coarse)').matches;

const aBase = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deBase = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pasar(bytes, tubo, max) {
  const l = new Blob([bytes]).stream().pipeThrough(tubo).getReader(), trozos = []; let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; n += value.length; if (n > max) { l.cancel(); throw new Error('grande'); } trozos.push(value); }
  return new Uint8Array(await new Blob(trozos).arrayBuffer());
}
export async function enlaceEntreno(e, de) {
  const records = recordsDe(e), hechos = e.ejercicios.filter(x => Array.isArray(x.series) && x.series.length), propios = [...new Set(hechos.map(x => x.id))].map(buscarEjercicio).filter(x => x?.propio);
  const serie = s => { const v = [s.tipo, ...CAMPOS.map(([k]) => s[k] || 0)]; while (v.length > 1 && !v.at(-1)) v.pop(); return v; };
  const o = { d: de, n: e.nombre, i: Math.floor(e.id / 6e4), s: e.segundos, e: hechos.map(x => { const v = [buscarEjercicio(x.id)?.propio ? x.id : codigo(x.id), x.series.map(serie)]; if (records.includes(x.id)) v.push(1); return v; }) };
  if (propios.length) o.p = propios.map(x => [x.id, x.nombre, x.musculo, x.material]);
  let b = new TextEncoder().encode(JSON.stringify(o)), t = 'j';
  if (self.CompressionStream) try { b = await pasar(b, new CompressionStream('deflate-raw'), 1e6); t = 'z'; } catch {}
  return `${location.origin}${location.pathname.replace(/index\.html$/, '')}ver.html#e=${t}${aBase(b)}`;
}
// Todo lo que llega se comprueba campo a campo antes de usarlo
const cadena = (v, max) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : '';
export async function leerEntreno(texto) {
  try {
    const m = String(texto).match(/#e=([zj])([\w-]{8,20000})/);
    if (!m) return null;
    let b = deBase(m[2]); if (m[1] === 'z') b = await pasar(b, new DecompressionStream('deflate-raw'), 2e5);
    const o = JSON.parse(new TextDecoder().decode(b)), propios = (Array.isArray(o.p) ? o.p : []).slice(0, 40)
      .filter(p => Array.isArray(p) && /^propio-[a-z0-9]{6,24}$/.test(p[0]) && cadena(p[1], 60) && MUSCULOS.includes(p[2]) && MATERIALES.includes(p[3]))
      .map(([id, nombre, musculo, material]) => ({ id, propio: true, otros: [], nombre: cadena(nombre, 60), musculo, material }));
    const records = [], ejercicios = (Array.isArray(o.e) ? o.e : []).slice(0, 40).map(x => {
      const id = Array.isArray(x) && (POR_CODIGO.get(x[0]) || propios.find(p => p.id === x[0])?.id);
      if (!id || !Array.isArray(x[1])) return null;
      if (x[2] === 1) records.push(id);
      return { id, series: x[1].slice(0, 30).filter(s => Array.isArray(s) && 'NCSDF'.includes(s[0]) && s[0]?.length === 1).map(s => {
        const r = { tipo: s[0] }; CAMPOS.forEach(([k, max], i) => { const n = Number(s[i + 1]); if (n > 0 && n <= max) r[k] = n; }); return r;
      }) };
    }).filter(x => x?.series.length);
    const id = Number(o.i) * 6e4;
    if (!ejercicios.length || !(id > 1e12 && id < 4e12)) return null;
    return { de: cadena(o.d, 30), propios, records, entreno: { id, dia: clave(new Date(id)), nombre: cadena(o.n, 40) || 'Entreno', segundos: Math.min(86400, Math.max(0, Math.round(Number(o.s)) || 0)), ejercicios } };
  } catch { return null; }
}

// ---------- Enviar ----------
const miNombre = () => { try { return localStorage.getItem('nombre') || ''; } catch { return ''; } };
export function compartirEntreno(e) {
  const aviso = el('p', { className: 'estado-copia', role: 'status' }), n = el('input', { id: 'mi-nombre', maxLength: 30, value: miNombre(), placeholder: 'Marcel', autocomplete: 'given-name' });
  const enviar = el('button', { className: 'principal ancha' }, 'Enviar entreno');
  const total = e.ejercicios.flatMap(x => Array.isArray(x.series) ? x.series : []).length, k = Math.round(kilosDe(e));
  let enlace = '', vez = 0;
  // el enlace se prepara antes de pulsar: el iPhone solo deja compartir justo en el toque
  const preparar = async () => { const v = ++vez; enviar.disabled = true; const t = await enlaceEntreno(e, n.value.trim()); if (v === vez) { enlace = t; enviar.disabled = false; } };
  n.oninput = () => { try { localStorage.setItem('nombre', n.value.trim()); } catch {} preparar(); };
  const copiar = async () => { await navigator.clipboard.writeText(enlace); aviso.textContent = 'Enlace copiado. Pégalo donde quieras.'; };
  enviar.onclick = () => compartir({ text: `${n.value.trim() ? `Entreno de ${n.value.trim()}` : 'Mi entreno'}: ${e.nombre}. ${plural(e.ejercicios.length, 'ejercicio', 'ejercicios')}, ${plural(total, 'serie', 'series')}${k ? ` y ${k.toLocaleString('es-ES', { useGrouping: 'always' })} kg` : ''}. Míralo entero aquí:`, url: enlace }, copiar, aviso);
  abrirPanel(el('p', {}, 'Compartir entreno'), el('h2', {}, e.nombre), el('p', {}, 'Quien abra el enlace verá todos los ejercicios con sus series y pesos, aunque no tenga la app.'),
    el('label', { className: 'campo' }, 'Tu nombre', n), enviar,
    el('button', { className: 'suave', onclick: () => copiar().catch(() => { aviso.textContent = 'No se ha podido copiar.'; }) }, 'Copiar enlace'), aviso,
    el('button', { className: 'crear ancho', onclick: () => imagenesEntreno(e) }, 'Crear una imagen para historias'));
  preparar();
}

// ---------- Ver un entreno recibido, a pantalla completa ----------
const titulo = r => r.de ? `Entreno de ${r.de}` : 'Entreno compartido';
const fecha = t => new Date(t).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
let amigos = [], alCambiar = async () => {};
export const cuandoCambienRutinas = f => { alCambiar = f; };

export async function comoRutina(e, nombre, propios = []) {
  for (const p of propios) if (!esMio(p.id)) await guardar('propios', p);
  await guardar('rutinas', { id: nuevoId(), creada: Date.now(), nombre: nombre.slice(0, 40), ejercicios: e.ejercicios.filter(x => x.series?.length).map(x => ({ id: x.id, series: Math.max(1, x.series.filter(s => s.tipo !== 'C').length) })) });
  await cargarPropios(); await alCambiar();
}
function abrir(r, texto) {
  prestar(r.propios);
  const aviso = el('p', { className: 'estado-copia', role: 'status' }), guardado = amigos.some(a => a.id === r.id), cuerpo = el('div', { className: 'dos-cuerpos' });
  cuerpo3d().then(c => { const k = coloresEntreno(r.entreno); cuerpo.append(c.foto(k, -.32, 360, 560), c.foto(k, Math.PI - .32, 360, 560)); }).catch(() => cuerpo.remove());
  const probar = (f, bien) => async ev => { const b = ev.currentTarget; try { await f(); aviso.textContent = bien; b.disabled = true; } catch { aviso.textContent = 'No se ha podido guardar. Prueba otra vez.'; } };
  const rutina = clase => el('button', { className: clase, onclick: probar(() => comoRutina(r.entreno, r.de ? `${r.entreno.nombre} (${r.de})` : r.entreno.nombre, r.propios), 'Añadida a tus rutinas. La tienes en Ejercicios.') }, 'Hacer yo este entreno');
  const enNavegador = !instalada && tactil && texto;
  const pie = enNavegador ? [
    el('button', { className: 'principal', onclick: async () => { try { await navigator.clipboard.writeText(texto); aviso.textContent = 'Copiado. Abre App Gym desde el icono, ve a Ejercicios, Amigos, y pulsa Abrir enlace.'; } catch { aviso.textContent = 'No se ha podido copiar.'; } } }, 'Guardarlo en mi app')]
    : guardado ? [rutina('principal')] : [el('button', { className: 'principal', onclick: probar(async () => { await guardar('amigos', { id: r.id, de: r.de, propios: r.propios, records: r.records, entreno: r.entreno, recibido: Date.now() }); await cargarAmigos(); }, 'Guardado en Ejercicios, Amigos.') }, 'Guardar en Amigos')];
  $('recibido').replaceChildren(...[
    el('div', { className: 'fila' }, el('h1', {}, titulo(r)), el('button', { className: 'mini', 'aria-label': 'Cerrar', onclick: () => $('recibido').close() }, icono(ICONOS.quitar))),
    el('p', {}, fecha(r.entreno.id)), cuerpo, tarjeta(r.entreno, null, r.records, null, true),
    !guardado && !enNavegador && rutina('crear ancho'),
    enNavegador && el('details', { className: 'ayuda' }, el('summary', {}, 'Aún no tengo la app'), el('ol', {}, ...['En iPhone, abre este enlace en Safari.', 'Pulsa Compartir y Añadir a pantalla de inicio.', 'Es gratis y no hace falta cuenta.'].map(t => el('li', {}, t)))),
    guardado && confirmar(el('button', { className: 'suave' }, 'Borrar de Amigos'), '¿Seguro? Pulsa otra vez', async () => { await borrar('amigos', r.id); await cargarAmigos(); $('recibido').close(); }),
    el('div', { className: 'pie' }, aviso, ...pie)].filter(Boolean));
  if ($('panel').open) cerrarPanel();
  if (!$('recibido').open) $('recibido').showModal();
  $('recibido').scrollTop = 0;
}
// Mientras se ve, el enlace sigue en la dirección: si la página se recarga, vuelve a salir
$('recibido').addEventListener('close', () => { if (/^#e=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
// Devuelve true si el texto llevaba un entreno
export async function abrirEntreno(texto) {
  if (!/#e=/.test(texto)) return false;
  const r = await leerEntreno(texto), t = texto.match(/\S*#e=[\w-]+/)?.[0];
  if (r) abrir({ ...r, id: codigo(t.split('#e=')[1]) }, t);
  else abrirPanel(el('h2', {}, 'No se puede abrir'), el('p', {}, 'El enlace está incompleto. Pide que te lo envíen otra vez.'));
  return true;
}

// ---------- Lista de amigos ----------
export async function cargarAmigos() {
  amigos = (await leer('amigos')).sort((a, b) => b.entreno.id - a.entreno.id);
  amigos.forEach(a => prestar(a.propios));
  $('lista-amigos').replaceChildren(...(amigos.length ? amigos.map(a => el('button', { className: 'amigo', onclick: () => abrir(a) },
    el('span', { className: 'textos' }, el('b', {}, titulo(a)), el('small', {}, `${a.entreno.nombre} · ${fecha(a.entreno.id)}`)),
    el('span', { className: 'mejor' }, el('b', {}, `${Math.round(kilosDe(a.entreno)).toLocaleString('es-ES', { useGrouping: 'always' })} kg`), el('small', {}, plural(a.entreno.ejercicios.length, 'ejercicio', 'ejercicios')))))
    : [el('div', { className: 'vacio' }, el('h2', {}, 'Entrenos de tus amigos'), el('p', {}, 'Cuando te envíen uno, copia el enlace y ábrelo aquí.'))]));
}
