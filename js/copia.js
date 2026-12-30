import { leer, guardar } from './datos.js';
import { $, el, plural, abrirPanel, cerrarPanel } from './util.js';

// Copia de seguridad: un archivo con todos tus entrenos, rutinas, medidas y ejercicios propios
const ALMACENES = ['entrenos', 'rutinas', 'propios', 'medidas', 'notas', 'amigos'];
const AJUSTES = ['meta-semana', 'metas', 'escala', 'descansos', 'nombre'];
let alImportar = async () => {}, alCopiar = () => {};
export const cuandoCopie = f => { alCopiar = f; };
const anotar = () => { try { localStorage.setItem('ultima-copia', Date.now()); } catch {} alCopiar(); };
// Días desde la última copia (o desde tu primer entreno si nunca has hecho una), solo si hay entrenos sin copiar
export function diasSinCopia(entrenos) {
  let t = 0; try { t = Number(localStorage.getItem('ultima-copia')) || 0; } catch {}
  if (!entrenos.length || (t && entrenos.at(-1).id < t)) return 0;
  return Math.floor((Date.now() - (t || entrenos[0].id)) / 864e5);
}
export const cuandoImporte = f => { alImportar = f; };

async function crearArchivo() {
  const datos = {};
  for (const a of ALMACENES) datos[a] = await leer(a);
  datos.ajustes = {}; for (const k of AJUSTES) { const v = localStorage.getItem(k); if (v !== null) datos.ajustes[k] = v; }
  const d = new Date(), dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return new File([JSON.stringify({ app: 'app-gym', version: 1, fecha: d.toISOString(), ...datos })], `app-gym-copia-${dia}.json`, { type: 'application/json' });
}
async function importar(archivo) {
  const c = JSON.parse(await archivo.text());
  if (c) { c.medidas ??= []; c.notas ??= []; c.amigos ??= []; } // las primeras copias no las tenían
  const vale = c?.app === 'app-gym' && ALMACENES.every(a => Array.isArray(c[a]) && c[a].every(x => x && ['string', 'number'].includes(typeof x.id)));
  if (!vale) throw new Error('formato');
  for (const a of ALMACENES) for (const x of c[a]) await guardar(a, x); // suma a lo que hay; si coincide, manda la copia
  if (c.ajustes) for (const k of AJUSTES) if (typeof c.ajustes[k] === 'string') localStorage.setItem(k, c.ajustes[k]);
  await alImportar();
  return c.entrenos.length;
}

$('copia').onclick = async () => {
  const aviso = el('p', { role: 'status' });
  const archivo = await crearArchivo(); // preparado antes del toque: iOS solo deja compartir justo al pulsar
  const elegir = el('input', { type: 'file', id: 'copia-archivo', accept: '.json,application/json', hidden: true, onchange: async () => {
    if (!elegir.files[0]) return;
    try { aviso.textContent = `Copia recuperada: ${plural(await importar(elegir.files[0]), 'entreno', 'entrenos')}.`; }
    catch { aviso.textContent = 'Ese archivo no es una copia de esta app.'; }
    elegir.value = '';
  } });
  abrirPanel(el('h2', {}, 'Copia de seguridad'),
    el('p', {}, 'Tus entrenos y medidas solo están en este dispositivo. Guarda una copia de vez en cuando en Archivos o iCloud.'),
    el('button', { className: 'principal ancha', onclick: async () => {
      if (navigator.canShare?.({ files: [archivo] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [archivo] }); aviso.textContent = 'Copia guardada.'; anotar(); } catch (e) { if (e.name !== 'AbortError') aviso.textContent = 'No se ha podido guardar la copia.'; }
        return;
      }
      const u = URL.createObjectURL(archivo);
      el('a', { href: u, download: archivo.name }).click();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
      aviso.textContent = 'Copia descargada.'; anotar();
    } }, 'Guardar copia'),
    el('button', { className: 'suave', onclick: () => elegir.click() }, 'Recuperar una copia'), elegir, aviso);
};
