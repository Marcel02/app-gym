export const $ = id => document.getElementById(id);

// Crea un elemento: el('button', { className: 'x', onclick }, 'texto', otroElemento)
export function el(etiqueta, props = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) k.includes('-') ? e.setAttribute(k, v) : e[k] = v;
  e.append(...hijos.filter(h => h !== null && h !== undefined && h !== false));
  return e;
}

// Icono de línea a partir de un trazo SVG
export function icono(d) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d);
  s.append(p);
  return s;
}
export const ICONOS = { mas: 'M12 5v14M5 12h14', menos: 'M5 12h14', subir: 'M6 15l6-6 6 6', bajar: 'M6 9l6 6 6-6', compartir: 'M12 15V4M8 8l4-4 4 4M6 12H5v8h14v-8h-1', mas3: 'M5 12h.01M12 12h.01M19 12h.01', quitar: 'M6 6l12 12M18 6L6 18', nota: 'M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 13h3', hecho: 'M5 12.500l5 5 9-11' };

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// "Tríceps" y "triceps" cuentan como iguales al buscar
export const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Botón que pide una segunda pulsación antes de hacer algo que no se puede deshacer
export function confirmar(boton, aviso, accion) {
  const texto = boton.textContent;
  let espera = null;
  const volver = () => { clearTimeout(espera); espera = null; boton.textContent = texto; };
  boton.onclick = () => {
    if (espera) { volver(); accion(); return; }
    boton.textContent = aviso;
    espera = setTimeout(volver, 3000);
  };
  return boton;
}

// ---------- Panel inferior ----------
export function abrirPanel(...contenido) {
  $('panel-contenido').replaceChildren(...contenido.filter(Boolean));
  if (!$('panel').open) $('panel').showModal();
  $('panel').scrollTop = 0;
}
export const cerrarPanel = () => $('panel').close();
$('panel-cerrar').onclick = cerrarPanel;
$('panel').onclick = ev => { if (ev.target === $('panel')) cerrarPanel(); };
