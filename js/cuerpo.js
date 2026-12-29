import { leer, guardar, borrar } from './datos.js';
import { $, el, confirmar, abrirPanel, cerrarPanel } from './util.js';
import { crearRegla, bonito } from './regla.js';
import { linea, fechaCorta } from './graficas.js';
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
  $('cuerpo-medidas').replaceChildren(...Object.entries(TIPOS).slice(1).map(([k, [n, u]]) => {
    const l = de(k);
    return el('button', { className: 'medida', onclick: () => abrirMedida(k) }, el('span', {}, n), l.length ? el('b', {}, bonito(l.at(-1).valor), el('small', {}, ' ' + u)) : el('b', {}, '–'), el('small', {}, l.length > 1 ? cambio(l, u) : l.length ? fechaCorta(fecha(l[0].dia)) : 'Sin apuntar'));
  }));
}

function abrirMedida(tipo) {
  const [nombre, u, inicio, consejo] = TIPOS[tipo], lista = de(tipo), ultima = lista.at(-1), hoy = clave(new Date());
  const centro = ultima?.valor ?? inicio, margen = tipo === 'peso' ? 25 : 30, paso = tipo === 'peso' || tipo === 'grasa' ? .1 : .5;
  let valor = null;
  const error = el('p', { className: 'error', role: 'alert' });
  const regla = crearRegla({ id: 'medida-valor', nombre, unidad: u, valor: null, paso, cada: paso === .1 ? 10 : 10, inicio: centro,
    min: Math.max(0, Math.floor((centro - margen) / 5) * 5), max: Math.ceil(centro + margen), alCambiar: v => { valor = v; error.textContent = ''; } });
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
    lista.length > 1 && tipo !== 'peso' && linea(puntos(lista), u, nombre),
    lista.length > 0 && el('div', { className: 'historial' }, el('h2', {}, 'Historial'), ...[...lista].reverse().map(m => el('div', { className: 'fila' },
      el('span', {}, new Date(fecha(m.dia)).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })), el('b', {}, `${bonito(m.valor)} ${u}`),
      confirmar(el('button', { className: 'suave' }, 'Borrar'), '¿Seguro?', async () => { await borrar('medidas', m.id); await cargarMedidas(); abrirMedida(tipo); })))));
  regla.colocar();
}
