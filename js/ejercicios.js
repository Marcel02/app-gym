import { CATALOGO } from '../datos/catalogo.js';
import { leer, guardar, borrar } from './datos.js';
import { el, icono, ICONOS, simple, plural, nuevoId, confirmar, abrirPanel, cerrarPanel } from './util.js';

export const MUSCULOS = ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Femoral', 'Glúteo', 'Gemelo', 'Abdomen', 'Lumbar', 'Trapecio', 'Antebrazo', 'Aductor', 'Abductor', 'Cardio'];
export const MATERIALES = ['Barra', 'Barra Z', 'Mancuernas', 'Polea', 'Máquina', 'Multipower', 'Peso corporal', 'Kettlebell', 'Gomas', 'Otro'];

let propios = [];
const listas = []; // catálogos en pantalla que hay que repintar si cambian los ejercicios

export async function cargarPropios() {
  propios = await leer('propios');
  notas = new Map((await leer('notas')).map(n => [n.id, n.texto]));
  listas.forEach(repintar => repintar());
}
// Ejercicios inventados por un amigo: sirven para ver su entreno sin meterse en tu catálogo
const prestados = new Map();
export const prestar = l => { for (const e of l || []) prestados.set(e.id, e); };
export const esMio = id => CATALOGO.some(e => e.id === id) || propios.some(e => e.id === id);
export const buscarEjercicio = id => CATALOGO.find(e => e.id === id) || propios.find(e => e.id === id) || prestados.get(id);
const todos = () => [...propios.filter(e => !e.borrado).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), ...CATALOGO];

// Ejercicios parecidos: mismo músculo, y primero los que se mueven igual, los que ya haces y los de otro material
export function alternativas(e, hechos) {
  const palabra = t => simple(t).split(' ')[0], puntos = o => (palabra(o.nombre) === palabra(e.nombre) ? 3 : 0) + o.otros.filter(m => e.otros.includes(m)).length + (hechos.has(o.id) ? 2 : 0) + (o.material !== e.material ? 1 : 0);
  return todos().filter(o => o.musculo === e.musculo && o.id !== e.id).map(o => [o, puntos(o)]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([o]) => o);
}

// ---------- Notas ----------
// Una por ejercicio: se ve siempre que lo haces, en cualquier rutina
var notas = new Map();
export const notaDe = id => notas.get(id) || '';
export function editarNota(id, alAcabar) {
  const t = el('textarea', { id: 'nota-texto', maxLength: 300, rows: 4, value: notaDe(id), placeholder: 'Por ejemplo: banco en el 3, agarre estrecho', 'aria-label': 'Nota' });
  const error = el('p', { className: 'error', role: 'alert' });
  const poner = async texto => {
    try { if (texto) await guardar('notas', { id, texto }); else await borrar('notas', id); }
    catch { error.textContent = 'No se ha podido guardar. Prueba otra vez.'; return; }
    if (texto) notas.set(id, texto); else notas.delete(id);
    alAcabar();
  };
  abrirPanel(el('p', {}, buscarEjercicio(id)?.nombre || 'Ejercicio'), el('h2', {}, 'Nota'),
    el('form', { className: 'campos', onsubmit: ev => { ev.preventDefault(); poner(t.value.trim()); } }, t, error, el('button', { className: 'principal' }, 'Guardar nota')),
    notaDe(id) && el('button', { className: 'suave', onclick: () => poner('') }, 'Quitar la nota'));
}
export const cajaNota = (id, editar) => el('button', { className: 'nota', onclick: editar, 'aria-label': `Editar nota: ${notaDe(id)}` }, icono(ICONOS.nota), el('span', {}, notaDe(id)));

// ---------- Fotos ----------
// Cada hoja img/fotos-XX.webp tiene 10 ejercicios (filas) con 2 posturas (columnas)
const ver = new IntersectionObserver(vistas => {
  for (const v of vistas) if (v.isIntersecting) { v.target.style.backgroundImage = `url(img/fotos-${v.target.dataset.hoja}.webp)`; ver.unobserve(v.target); }
}, { rootMargin: '300px' });

export function foto(e, animada) {
  const f = el('span', { className: 'foto' + (animada ? ' anima' : '') });
  if (e?.foto) {
    f.dataset.hoja = String(e.foto[0]).padStart(2, '0');
    f.style.backgroundPositionY = `${e.foto[1] / 9 * 100}%`;
    ver.observe(f);
  } else { f.classList.add('sin'); f.textContent = (e?.nombre || '?')[0].toUpperCase(); }
  return f;
}

// ---------- Ficha ----------
let progresoDe = () => [];
export const cuandoAbraFicha = f => { progresoDe = f; }; // la gráfica la pone progreso.js
export function abrirFicha(e) {
  const dato = (t, v) => el('div', {}, el('dt', {}, t), el('dd', {}, v));
  abrirPanel(
    foto(e, true),
    el('h2', {}, e.nombre),
    ...progresoDe(e.id),
    el('dl', { className: 'datos' }, dato('Músculo principal', e.musculo), dato('Material', e.material),
      e.otros.length > 0 && dato('También trabaja', e.otros.join(', '))),
    notaDe(e.id) ? cajaNota(e.id, () => editarNota(e.id, () => abrirFicha(e))) : el('button', { className: 'crear ancho', onclick: () => editarNota(e.id, () => abrirFicha(e)) }, icono(ICONOS.nota), 'Añadir nota'),
    e.propio && el('div', { className: 'fila' },
      el('button', { className: 'suave', onclick: () => formulario(e) }, 'Editar'),
      confirmar(el('button', { className: 'suave' }, 'Borrar ejercicio'), '¿Seguro? Pulsa otra vez', async () => {
        // Se oculta en vez de eliminarse: tus rutinas y entrenos antiguos lo siguen necesitando
        await guardar('propios', { ...e, borrado: true });
        await cargarPropios(); cerrarPanel();
      })));
}

// ---------- Crear o editar un ejercicio propio ----------
function formulario(e, nombre = '', alCrear) {
  const lista = (id, ops, v) => el('select', { id }, ...ops.map(o => el('option', { selected: o === v }, o)));
  const n = el('input', { id: 'propio-nombre', maxLength: 60, value: e?.nombre || nombre, autocomplete: 'off' });
  const m = lista('propio-musculo', MUSCULOS, e?.musculo), q = lista('propio-material', MATERIALES, e?.material);
  const error = el('p', { className: 'error', role: 'alert' });
  abrirPanel(el('h2', {}, e ? 'Editar ejercicio' : 'Nuevo ejercicio'),
    el('form', { className: 'campos', onsubmit: async ev => {
      ev.preventDefault();
      if (!n.value.trim()) { error.textContent = 'Ponle un nombre.'; n.focus(); return; }
      const nuevo = { id: e?.id || 'propio-' + nuevoId(), propio: true, otros: [], nombre: n.value.trim(), musculo: m.value, material: q.value };
      try { await guardar('propios', nuevo); await cargarPropios(); }
      catch { error.textContent = 'No se ha podido guardar. Prueba otra vez.'; return; }
      cerrarPanel(); alCrear?.(nuevo);
    } },
      el('label', {}, 'Nombre', n), el('label', {}, 'Músculo principal', m), el('label', {}, 'Material', q),
      error, el('button', { className: 'principal' }, e ? 'Guardar cambios' : 'Crear ejercicio')));
}

// ---------- Catálogo ----------
// alTocar(ejercicio): qué hacer al pulsar uno. elegidos: Set de ids marcados (modo selección)
export function montarCatalogo(caja, { alTocar, elegidos, alCrear }) {
  const id = caja.id;
  let musculo = '';
  const texto = el('input', { id: id + '-buscar', type: 'search', placeholder: 'Buscar ejercicio', autocomplete: 'off', 'aria-label': 'Buscar ejercicio' });
  const material = el('select', { id: id + '-material', 'aria-label': 'Material' }, el('option', { value: '' }, 'Material'), ...MATERIALES.map(m => el('option', {}, m)));
  const chips = el('div', { className: 'chips' }, ...['', ...MUSCULOS].map(m => el('button', { value: m, ariaPressed: String(m === '') }, m || 'Todos')));
  const cuenta = el('p', { role: 'status' }), lista = el('div', { className: 'lista' });
  const crear = el('button', { className: 'crear', onclick: () => formulario(null, texto.value.trim(), alCrear) }, icono(ICONOS.mas), 'Crear ejercicio');

  function pintar() {
    const palabras = simple(texto.value).split(/\s+/).filter(Boolean);
    const r = todos().filter(e => (!musculo || e.musculo === musculo) && (!material.value || e.material === material.value)
      && palabras.every(p => simple(`${e.nombre} ${e.musculo} ${e.material}`).includes(p)));
    cuenta.textContent = r.length ? plural(r.length, 'ejercicio', 'ejercicios') : 'No hay ninguno así. Cambia los filtros o créalo tú.';
    lista.replaceChildren(...r.map(e => {
      const marcado = elegidos?.has(e.id);
      const b = el('button', { className: 'ejercicio', onclick: () => { alTocar(e); if (elegidos) marcar(b, elegidos.has(e.id)); } },
        foto(e), el('span', { className: 'textos' }, el('b', {}, e.nombre), el('small', {}, `${e.musculo} · ${e.material}`)),
        elegidos && el('i', { className: 'casilla' }, icono(ICONOS.hecho)));
      if (elegidos) marcar(b, marcado);
      return b;
    }));
  }
  const marcar = (b, si) => b.setAttribute('aria-pressed', !!si);
  texto.oninput = material.onchange = pintar;
  chips.onclick = ev => {
    if (ev.target.tagName !== 'BUTTON') return;
    musculo = ev.target.value;
    [...chips.children].forEach(c => c.ariaPressed = String(c === ev.target));
    ev.target.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    pintar();
  };
  caja.replaceChildren(el('div', { className: 'filtros' }, texto, material), chips, el('div', { className: 'fila' }, cuenta, crear), lista);
  listas.push(pintar);
  pintar();
  return { pintar, limpiar() { texto.value = ''; material.value = ''; chips.firstChild.click(); } };
}
