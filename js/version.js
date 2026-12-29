import { $ } from './util.js';
import { enMarcha } from './entreno.js';

// ---------- Actualización automática ----------
// Al llegar una versión nueva la app se recarga sola, pero nunca con un entreno en marcha ni con algo abierto.
let lista = false;
const libre = () => !enMarcha() && !document.querySelector('dialog[open]');
const recargar = () => { if (lista && libre()) { lista = false; location.reload(); } };
export async function vigilarVersion() {
  if (!('serviceWorker' in navigator) || ['localhost', '127.0.0.1'].includes(location.hostname)) return; // en el portátil se ven siempre los cambios
  let habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) { lista = true; recargar(); } habia = true; });
  document.addEventListener('close', () => setTimeout(recargar, 600), true);
  try {
    const r = await navigator.serviceWorker.register('sw.js');
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { recargar(); r.update().catch(() => {}); } });
  } catch {}
}

// ---------- Aviso si se abre en el navegador del móvil ----------
// Safari, Chrome y el icono guardan los datos por separado
const instalada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('aviso-navegador').hidden = instalada || !matchMedia('(pointer: coarse)').matches;
$('aviso-cerrar').onclick = () => { $('aviso-navegador').hidden = true; };
