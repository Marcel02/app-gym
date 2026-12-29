import { el, icono, ICONOS } from './util.js';

const HUECO = 12; // píxeles entre rayas
export const bonito = n => n.toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false });
export const numero = t => { const n = parseFloat(String(t).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };

// Un número grande que se puede escribir, con una regla debajo para arrastrarlo.
// valor puede ser null: sale en blanco hasta que lo pones tú.
// inicio: dónde se coloca la regla mientras está en blanco
export function crearRegla({ id, nombre, unidad, valor, paso, min = 0, max, cada, inicio = min, alCambiar }) {
  let v = valor ?? null, tocada = false;
  const caja = el('input', { id, inputMode: 'decimal', autocomplete: 'off', placeholder: '–', maxLength: 6, 'aria-label': `${nombre} (${unidad})` });
  const tira = el('div', { className: 'tira', 'aria-hidden': 'true' },
    ...Array.from({ length: Math.round((max - min) / paso) + 1 }, (_, i) => el('i', i % cada ? {} : { className: 'larga' }, i % cada ? '' : el('span', {}, bonito(min + i * paso)))));
  const boton = (ic, d) => el('button', { className: 'mini', type: 'button', 'aria-label': `${d > 0 ? 'Subir' : 'Bajar'} ${nombre.toLowerCase()}`,
    onclick: () => poner(Math.min(max, Math.max(min, Math.round(((v ?? inicio) + d) * 100) / 100))) }, icono(ICONOS[ic]));

  const colocar = suave => tira.scrollTo({ left: ((v ?? inicio) - min) / paso * HUECO, behavior: suave ? 'smooth' : 'instant' });
  function poner(n, avisar = true) {
    tocada = false; v = n;
    caja.value = n === null ? '' : bonito(n); medir();
    colocar(true);
    if (avisar) alCambiar(v);
  }
  // Solo cuenta el movimiento si lo ha empezado la persona
  tira.onscroll = () => {
    if (!tocada) return;
    const n = Math.round((min + Math.round(tira.scrollLeft / HUECO) * paso) * 100) / 100;
    if (n === v) return;
    v = n; caja.value = bonito(n); medir(); alCambiar(v);
  };
  tira.addEventListener('touchstart', () => { tocada = true; }, { passive: true });
  tira.addEventListener('wheel', ev => { tocada = true; if (!ev.deltaX) { ev.preventDefault(); tira.scrollLeft += Math.sign(ev.deltaY) * HUECO; } }, { passive: false });
  // Arrastrar con el ratón, para probarla en el ordenador
  tira.onpointerdown = ev => {
    if (ev.pointerType !== 'mouse') return;
    tocada = true;
    const x = ev.clientX, s = tira.scrollLeft;
    tira.setPointerCapture(ev.pointerId); tira.style.scrollSnapType = 'none';
    tira.onpointermove = m => { tira.scrollLeft = s + x - m.clientX; };
    tira.onpointerup = tira.onpointercancel = () => { tira.onpointermove = null; tira.style.scrollSnapType = ''; };
  };
  caja.oninput = () => { tocada = false; v = numero(caja.value); medir(); colocar(); alCambiar(v); };
  caja.onfocus = () => caja.select();
  caja.value = v === null ? '' : bonito(v);

  const medir = () => { caja.style.width = `${Math.max(.62, [...caja.value].reduce((t, c) => t + (/\d/.test(c) ? .59 : .26), 0))}em`; };
  medir();

  return {
    nodo: el('div', { className: 'regla' },
      el('div', { className: 'cifra' }, caja, el('span', {}, unidad)),
      el('div', { className: 'riel' }, boton('menos', -paso), el('div', { className: 'marco' }, tira), boton('mas', paso))),
    poner, colocar,
  };
}
