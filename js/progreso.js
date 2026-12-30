import { $, el, plural } from './util.js';
import { buscarEjercicio, abrirFicha, cuandoAbraFicha } from './ejercicios.js';
import { bonito } from './regla.js';
import { mapaMuscular } from './mapa.js';
import { compartirSemana } from './imagen.js';
import { contarSeries } from './musculos.js';
import { textoSerie } from './entreno.js';
import { linea, lineaMini, columnas, filas, fechaCorta } from './graficas.js';

const DIA = 864e5, PERIODOS = [['1 mes', 30], ['3 meses', 91], ['6 meses', 182], ['1 año', 365], ['Todo', 0]];
let dias = 91, verTodos = false, entrenos = [];
const series = x => (Array.isArray(x.series) ? x.series : []).filter(s => s.tipo !== 'C'); // el calentamiento no cuenta
const del = (e, id) => (e.ejercicios || []).filter(x => x.id === id).flatMap(series);
const kilos = l => l.reduce((t, s) => t + (s.peso || 0) * (s.reps || 0), 0);
const todas = e => (e.ejercicios || []).flatMap(series);
const miles = n => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
const lunes = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); };

// Fuerza estimada a una repetición (fórmula de Epley). Con más de 12 repeticiones deja de ser fiable
const rm = s => s.peso && s.reps && s.reps <= 12 ? (s.reps === 1 ? s.peso : s.peso * (1 + s.reps / 30)) : 0;
const mayor = f => l => Math.max(0, ...l.map(f)), suma = f => l => l.reduce((t, s) => t + (f(s) || 0), 0);
function metricas(id, lista) {
  const l = lista.flatMap(e => del(e, id));
  if (l.some(s => s.min)) return [['Minutos', 'min', suma(s => s.min)], ...(l.some(s => s.km) ? [['Distancia', 'km', suma(s => s.km)]] : [])];
  if (l.some(s => s.seg)) return [['Mejor tiempo', 'seg', mayor(s => s.seg || 0)]];
  if (l.some(s => s.peso > 0)) return [['Peso máximo', 'kg', mayor(s => s.peso || 0)], ['1RM estimado', 'kg', l => Math.round(mayor(rm)(l) * 2) / 2], ['Volumen', 'kg', kilos]];
  return [['Mejor serie', 'reps', mayor(s => s.reps || 0)], ['Repeticiones', 'reps', suma(s => s.reps)]];
}
// Un punto por entreno: [{ t: día, v: valor }]
const puntosDe = (id, f, lista) => lista.map(e => ({ t: e.id, l: del(e, id) })).filter(x => x.l.length).map(x => ({ t: x.t, v: Math.round(f(x.l) * 100) / 100 })).filter(x => x.v > 0);
const signo = n => (n > 0 ? '+' : n < 0 ? '−' : '') + bonito(Math.round(Math.abs(n) * 100) / 100);

// ---------- Progreso de un ejercicio: va dentro de su ficha ----------
cuandoAbraFicha(id => {
  const ms = metricas(id, entrenos), veces = entrenos.filter(e => del(e, id).length);
  if (!veces.length) return [];
  const caja = el('div', {});
  const pintar = i => {
    const [t, u, f] = ms[i], p = puntosDe(id, f, entrenos), dif = p.length > 1 ? p.at(-1).v - p[0].v : 0;
    caja.replaceChildren(...[
      ms.length > 1 && el('div', { className: 'chips' }, ...ms.map(([t], j) => el('button', { ariaPressed: String(i === j), onclick: () => pintar(j) }, t))),
      p.length > 0 && linea(p, u, t),
      el('p', {}, p.length > 1 ? (dif ? `${signo(dif)} ${u} desde el ${fechaCorta(p[0].t)}` : `Igual que el ${fechaCorta(p[0].t)}`) : 'Es tu primera vez. Cuando lo repitas verás la línea.')].filter(Boolean));
  };
  pintar(0);
  return [el('section', { className: 'progreso-ficha' }, el('h2', {}, 'Tu progreso'), caja,
    el('div', { className: 'historial' }, ...veces.slice(-6).reverse().map(e => el('div', { className: 'vez' }, el('b', {}, fechaCorta(e.id)), el('span', {}, del(e, id).map(s => textoSerie(s, id)).join('  ·  '))))))];
});

function racha() {
  const semanas = new Set(entrenos.map(e => lunes(e.id).getTime()));
  let d = lunes(Date.now()), n = 0;
  const atras = () => { d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7); };
  if (!semanas.has(d.getTime())) atras(); // la semana actual aún no ha acabado
  while (semanas.has(d.getTime())) { n++; atras(); }
  return n;
}
function porTiempo(lista, desde) {
  const datos = [], hoy = new Date(), meses = !dias || dias > 200;
  if (meses) {
    const a = new Date(desde), total = Math.min(24, Math.max(dias ? 12 : 1, (hoy.getFullYear() - a.getFullYear()) * 12 + hoy.getMonth() - a.getMonth() + 1));
    for (let i = total - 1; i >= 0; i--) {
      const m = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1), f = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      const v = lista.filter(e => e.id >= m && e.id < f).length;
      datos.push({ v, etiqueta: m.toLocaleDateString('es-ES', { month: 'short' }), texto: [plural(v, 'entreno', 'entrenos'), 'en ' + m.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })] });
    }
  } else {
    const l = lunes(hoy);
    for (let i = Math.round(dias / 7) - 1; i >= 0; i--) {
      const s = new Date(l.getFullYear(), l.getMonth(), l.getDate() - i * 7), f = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7), v = lista.filter(e => e.id >= s && e.id < f).length;
      datos.push({ v, etiqueta: fechaCorta(s), texto: [plural(v, 'entreno', 'entrenos'), `la semana del ${fechaCorta(s)}`] });
    }
  }
  return [meses ? 'Entrenos por mes' : 'Entrenos por semana', columnas(datos)];
}

export function pintarProgreso(lista = entrenos) {
  entrenos = lista;
  $('progreso-vacio').hidden = entrenos.length > 0;
  $('progreso-datos').hidden = !entrenos.length;
  const n = racha();
  $('racha').textContent = n; $('racha-unidad').textContent = n === 1 ? 'semana' : 'semanas';
  $('racha-texto').textContent = n > 1 ? 'seguidas entrenando' : n ? 'entrenando. Sigue la próxima' : 'Entrena esta semana y empieza tu racha';
  if (!entrenos.length) return;
  const ahora = Date.now(), desde = dias ? ahora - dias * DIA : 0, aqui = entrenos.filter(e => e.id >= desde), antes = dias && entrenos[0].id <= desde - dias * DIA ? entrenos.filter(e => e.id >= desde - dias * DIA && e.id < desde) : [];
  const bloque = (t, ...h) => el('section', { className: 'tarjeta' }, el('h2', {}, t), ...h.filter(Boolean));

  // Resumen, comparado con el periodo anterior de la misma duración
  const dato = (t, f, mostrar = miles) => {
    const v = f(aqui), a = f(antes), d = v - a;
    return el('div', { className: 'dato' }, el('span', {}, t), el('b', {}, mostrar(v)), antes.length > 0 && el('small', {}, Math.round(d * 10) ? `${d > 0 ? '+' : '−'}${mostrar(Math.abs(d))}` : 'Igual'));
  };
  const chips = el('div', { className: 'chips' }, ...PERIODOS.map(([t, d]) => el('button', { ariaPressed: String(d === dias), onclick: () => { dias = d; pintarProgreso(); } }, t)));

  // Ejercicios hechos alguna vez, del más repetido al menos
  const veces = new Map();
  for (const e of entrenos) for (const id of new Set((e.ejercicios || []).filter(x => series(x).length).map(x => x.id))) veces.set(id, (veces.get(id) || 0) + 1);
  const ids = [...veces].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const nombre = id => buscarEjercicio(id)?.nombre || 'Ejercicio';

  // Una línea por ejercicio; al tocarla se abre su ficha con la gráfica grande
  const filaDe = id => {
    const [, u, f] = metricas(id, entrenos)[0], p = puntosDe(id, f, aqui);
    if (!p.length) return null;
    const dif = p.at(-1).v - p[0].v;
    return el('button', { className: 'fila-ejercicio', onclick: () => abrirFicha(buscarEjercicio(id)) }, el('span', { className: 'textos' }, el('b', {}, nombre(id)), el('small', {}, plural(p.length, 'vez', 'veces'))),
      lineaMini(p.map(x => x.v)), el('span', { className: 'mejor' }, el('b', {}, `${bonito(p.at(-1).v)} ${u}`), el('small', {}, p.length > 1 ? dif ? signo(dif) : 'Igual' : '')));
  };
  const lineas = ids.filter(id => buscarEjercicio(id)).map(filaDe).filter(Boolean);
  const ejercicio = lineas.length && bloque('Por ejercicio', el('p', {}, 'Toca uno para ver su gráfica'), el('div', { className: 'lineas' }, ...(verTodos ? lineas : lineas.slice(0, 8))),
    lineas.length > 8 && !verTodos && el('button', { className: 'crear ancho', onclick: () => { verTodos = true; pintarProgreso(); } }, `Ver los ${lineas.length} ejercicios`));

  // Media por semana, contada igual que en el mapa
  const semanas = Math.max(1, (ahora - Math.max(desde, entrenos[0].id)) / (7 * DIA));
  const musculos = [...contarSeries(aqui)].map(([k, c]) => [k, Math.round(c.total / semanas * 10) / 10]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);

  // Mejor serie de siempre en cada ejercicio con peso
  const records = ids.filter(id => buscarEjercicio(id)).map(id => {
    let r = null;
    for (const e of entrenos) for (const s of del(e, id)) if (s.peso > 0 && (!r || s.peso > r.peso || (s.peso === r.peso && s.reps > r.reps))) r = { ...s, t: e.id };
    return r && { id, ...r };
  }).filter(Boolean);

  $('progreso-datos').replaceChildren(el('section', { className: 'tarjeta' }, ...mapaMuscular(entrenos, () => pintarProgreso(), compartirSemana).filter(Boolean)), chips,
    ejercicio || '',
    el('section', { className: 'tarjeta totales' }, dato('Entrenos', l => l.length), dato('Horas', l => l.reduce((t, e) => t + e.segundos, 0) / 3600, v => bonito(Math.round(v * 10) / 10)), dato('Series', l => l.flatMap(todas).length), dato('Kilos movidos', l => kilos(l.flatMap(todas))),
      antes.length > 0 && el('p', {}, `A la derecha, la diferencia con ${{ 30: 'el mes anterior', 91: 'los 3 meses anteriores', 182: 'los 6 meses anteriores', 365: 'el año anterior' }[dias]}.`)),
    bloque(...porTiempo(aqui, entrenos[0].id)),
    musculos.length ? bloque('Series por semana', el('p', {}, 'Media de cada músculo en este periodo'), filas(musculos)) : '',
    records.length ? bloque('Tus récords', el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Ejercicio'), el('th', {}, 'Mejor serie'), el('th', {}, 'Día'))),
      el('tbody', {}, ...records.map(r => el('tr', {}, el('td', {}, el('button', { onclick: () => abrirFicha(buscarEjercicio(r.id)) }, nombre(r.id))),
        el('td', {}, `${bonito(r.peso)} kg × ${bonito(r.reps || 0)}`), el('td', {}, fechaCorta(r.t))))))) : '');
}
