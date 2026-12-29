import { leer, guardar, borrar } from './datos.js';
import { $, el, confirmar, abrirPanel, cerrarPanel } from './util.js';
import { crearRegla, bonito } from './regla.js';
import { linea, columnas, fechaCorta } from './graficas.js';
import { clave } from './entreno.js';

// tipo: [nombre, unidad, dónde empieza la regla la primera vez, cómo medirse]
const TIPOS = {
  peso: ['Peso', 'kg', 70, 'Mejor en ayunas y siempre a la misma hora.'],
  cintura: ['Cintura', 'cm', 80, 'A la altura del ombligo, sin meter tripa.'],
  pecho: ['Pecho', 'cm', 95, 'Por la línea de los pezones, soltando el aire.'],
  hombros: ['Hombros', 'cm', 110, 'Por la parte más ancha, brazos relajados.'],
  brazo: ['Brazo', 'cm', 32, 'En tensión, por la parte más gruesa. Siempre el mismo brazo.'],
  antebrazo: ['Antebrazo', 'cm', 27, 'Por la parte más gruesa, cerca del codo.'],
  cadera: ['Cadera', 'cm', 95, 'Por la parte más ancha del glúteo.'],
  muslo: ['Muslo', 'cm', 55, 'Por la parte más gruesa. Siempre la misma pierna.'],
  gemelo: ['Gemelo', 'cm', 36, 'De pie, por la parte más gruesa.'],
  cuello: ['Cuello', 'cm', 37, 'Justo por debajo de la nuez.'],
  grasa: ['Grasa corporal', '%', 18, 'Usa siempre el mismo método, porque entre ellos cambia mucho.'],
  pasos: ['Pasos', 'pasos', 8000, 'Los del día entero. Si los apuntas otra vez el mismo día, se sustituyen.'],
};
let medidas = [];
const de = tipo => medidas.filter(m => m.tipo === tipo);
const fecha = dia => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d, 12).getTime(); };
const puntos = lista => lista.map(m => ({ t: fecha(m.dia), v: m.valor }));
const conSigno = n => (n > 0 ? '+' : n < 0 ? '−' : '') + bonito(Math.abs(Math.round(n * 10) / 10));

export async function cargarMedidas() {
  medidas = (await leer('medidas')).sort((a, b) => a.dia < b.dia ? -1 : 1);
  pintarCuerpo();
}
// Compara con el dato de hace unos 30 días, o con el primero si llevas menos
function cambio(lista, u) {
  if (lista.length < 2) return '';
  const fin = lista.at(-1), limite = fecha(fin.dia) - 30 * 864e5, base = lista.findLast(m => fecha(m.dia) <= limite) || lista[0];
  return `${conSigno(fin.valor - base.valor)} ${u} desde el ${fechaCorta(fecha(base.dia))}`;
}
function pintarCuerpo() {
  const p = de('peso');
  $('cuerpo-peso').replaceChildren(
    el('div', { className: 'fila' }, el('h2', {}, 'Peso'), p.length > 0 && el('button', { className: 'suave', onclick: () => abrirMedida('peso') }, 'Historial')),
    p.length > 0 ? el('div', { className: 'grande' }, el('b', {}, bonito(p.at(-1).valor)), ' kg', el('p', {}, cambio(p, 'kg') || `Apuntado el ${fechaCorta(fecha(p.at(-1).dia))}`)) : el('p', {}, 'Apunta tu peso y verás aquí cómo evoluciona.'),
    ...(p.length > 1 ? [linea(puntos(p), 'kg', 'Peso')] : []),
    el('button', { className: 'principal ancha', onclick: () => abrirMedida('peso') }, 'Apuntar peso'));
  $('cuerpo-medidas').replaceChildren(...Object.entries(TIPOS).filter(([k]) => k !== 'peso' && k !== 'pasos').map(([k, [n, u]]) => {
    const l = de(k);
    return el('button', { className: 'medida', onclick: () => abrirMedida(k) }, el('span', {}, n), l.length ? el('b', {}, bonito(l.at(-1).valor), el('small', {}, ' ' + u)) : el('b', {}, '–'), el('small', {}, l.length > 1 ? cambio(l, u) : l.length ? fechaCorta(fecha(l[0].dia)) : 'Sin apuntar'));
  }));
  pintarPasos();
}

// ---------- Pasos ----------
const miles = n => n.toLocaleString('es-ES', { useGrouping: 'always' });
let meta = 8000; try { meta = Number(localStorage.getItem('meta-pasos')) || meta; } catch {}
function pintarPasos(mensaje = '') {
  const por = new Map(de('pasos').map(m => [m.dia, m.valor])), hoy = new Date(), n = por.get(clave(hoy)) || 0;
  const semana = Array.from({ length: 7 }, (_, i) => { const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6 + i), v = por.get(clave(d)) || 0;
    return { v, etiqueta: d.toLocaleDateString('es-ES', { weekday: 'short' }), texto: [v ? `${miles(v)} pasos` : 'Sin apuntar', d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })] }; });
  const con = semana.filter(d => d.v), palo = el('i', {});
  palo.style.transform = `scaleX(${Math.min(1, n / meta)})`;
  $('cuerpo-pasos').replaceChildren(
    el('div', { className: 'fila' }, el('h2', {}, 'Pasos'), el('button', { className: 'suave', onclick: elegirMeta }, `Meta: ${miles(meta)}`)),
    el('div', { className: 'grande' }, el('b', {}, n ? miles(n) : '–'), ' hoy'), el('div', { className: 'avance' }, palo),
    el('p', { role: 'status' }, mensaje || (n >= meta ? '¡Meta cumplida!' : n ? `Te faltan ${miles(meta - n)}` : 'Tráelos de Salud con un atajo o escríbelos.')),
    ...(con.length ? [columnas(semana), el('p', {}, `Media de los días apuntados: ${miles(Math.round(con.reduce((t, d) => t + d.v, 0) / con.length))}`)] : []),
    el('button', { className: 'principal ancha', onclick: pegarPasos }, 'Pegar pasos del atajo'),
    el('div', { className: 'fila' }, el('button', { className: 'suave', onclick: () => abrirMedida('pasos') }, 'Escribirlos'), el('button', { className: 'suave', onclick: ayudaAtajo }, 'Cómo crear el atajo')));
}
// Entiende 8532, 8.532, 8532,4 y "8532 pasos"
export function leerPasos(t) {
  const m = String(t).trim().match(/^(\d[\d.,]*)(\s*[a-záéíóú]*)$/i);
  if (!m) return null;
  const n = /^\d{1,3}([.,]\d{3})+$/.test(m[1]) ? Number(m[1].replace(/[.,]/g, '')) : Math.round(parseFloat(m[1].replace(',', '.')));
  return n > 0 && n < 200000 ? n : null;
}
async function pegarPasos() {
  let t;
  try { t = await navigator.clipboard.readText(); } catch { pintarPasos('No se ha podido pegar. Usa «Escribirlos».'); return; }
  const n = leerPasos(t), hoy = clave(new Date());
  if (!n) { pintarPasos('Lo que hay copiado no son pasos. Ejecuta antes el atajo.'); return; }
  try { await guardar('medidas', { id: `pasos-${hoy}`, tipo: 'pasos', dia: hoy, valor: n }); await cargarMedidas(); }
  catch { pintarPasos('No se han podido guardar. Prueba otra vez.'); }
}
function elegirMeta() {
  abrirPanel(el('h2', {}, 'Meta de pasos'), el('p', {}, 'Los que quieres hacer cada día.'), el('div', { className: 'tiempos' }, ...[5000, 6000, 7000, 8000, 10000, 12000].map(m => el('button', { ariaPressed: String(m === meta), onclick: () => {
    meta = m; try { localStorage.setItem('meta-pasos', m); } catch {} cerrarPanel(); pintarPasos();
  } }, miles(m)))));
}
function ayudaAtajo() {
  abrirPanel(el('h2', {}, 'Atajo para tus pasos'), el('p', {}, 'Se crea una sola vez, en la app Atajos del iPhone. Los nombres pueden cambiar un poco según tu versión de iOS.'),
    el('ol', {}, ...['Abre Atajos y pulsa + para crear uno nuevo.', 'Añade la acción «Buscar muestras de salud». En Tipo elige Pasos y en Fecha de inicio pon «es hoy».', 'Añade «Calcular estadísticas» y elige Suma.', 'Añade «Copiar en el portapapeles».',
      'Llámalo «Mis pasos», ejecútalo y dale permiso para leer Salud.', 'Vuelve aquí y pulsa «Pegar pasos del atajo». Si el iPhone te pregunta, toca Pegar.'].map(t => el('li', {}, t))),
    el('p', {}, 'Compara el número con el de Salud. Si llevas reloj puede salir más alto, porque suma los pasos del reloj y los del móvil. En ese caso, añade en el paso 2 un filtro por Fuente.'));
}

function abrirMedida(tipo) {
  const [nombre, u, inicio, consejo] = TIPOS[tipo], lista = de(tipo), ultima = lista.at(-1), hoy = clave(new Date());
  const centro = ultima?.valor ?? inicio, esPasos = tipo === 'pasos', margen = tipo === 'peso' ? 25 : 30, paso = esPasos ? 250 : tipo === 'peso' || tipo === 'grasa' ? .1 : .5;
  let valor = null;
  const error = el('p', { className: 'error', role: 'alert' });
  const regla = crearRegla({ id: 'medida-valor', nombre, unidad: u, valor: null, paso, cada: esPasos ? 4 : 10, inicio: centro,
    min: esPasos ? 0 : Math.max(0, Math.floor((centro - margen) / 5) * 5), max: esPasos ? 60000 : Math.ceil(centro + margen), alCambiar: v => { valor = v; error.textContent = ''; } });
  const dia = el('input', { type: 'date', id: 'medida-dia', value: hoy, max: hoy, required: true });
  abrirPanel(el('h2', {}, nombre), el('p', {}, consejo),
    el('form', { onsubmit: async ev => {
      ev.preventDefault();
      if (!(valor > 0) || (tipo === 'grasa' && valor >= 100)) { error.textContent = 'Pon primero el valor.'; return; }
      try { await guardar('medidas', { id: `${tipo}-${dia.value}`, tipo, dia: dia.value, valor }); await cargarMedidas(); cerrarPanel(); }
      catch { error.textContent = 'No se ha podido guardar. Prueba otra vez.'; }
    } }, regla.nodo,
      ultima && el('button', { type: 'button', className: 'ultima', onclick: () => regla.poner(ultima.valor) }, `Última vez: ${bonito(ultima.valor)} ${u}`, el('b', {}, 'Poner')),
      el('label', { className: 'campo' }, 'Día', dia), error, el('button', { className: 'principal ancha' }, 'Guardar')),
    lista.length > 1 && tipo !== 'peso' && !esPasos && linea(puntos(lista), u, nombre),
    lista.length > 0 && el('div', { className: 'historial' }, el('h2', {}, 'Historial'), ...[...lista].reverse().map(m => el('div', { className: 'fila' },
      el('span', {}, new Date(fecha(m.dia)).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })), el('b', {}, `${bonito(m.valor)} ${u}`),
      confirmar(el('button', { className: 'suave' }, 'Borrar'), '¿Seguro?', async () => { await borrar('medidas', m.id); await cargarMedidas(); abrirMedida(tipo); })))));
  regla.colocar();
}
