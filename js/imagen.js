import { el, abrirPanel, plural } from './util.js';
import { buscarEjercicio } from './ejercicios.js';
import { bonito } from './regla.js';
import { kilosDe, recordsDe, mejorDe } from './entreno.js';
import { contarSeries } from './musculos.js';
import { coloresEntreno, coloresSemana } from './mapa.js';
import { cuerpo3d } from './cuerpo3d.js';
import { compartir } from './compartir.js';

// ---------- Imagen vertical para historias (1080 × 1920) ----------
const W = 1080, H = 1920, M = 72, TINTA = '#111', GRIS = '#363636';
const F = { num: '500 240px Inter', titulo: '600 64px Inter', texto: '400 46px Inter', fuerte: '600 46px Inter', nota: '400 36px Inter', fila: '400 40px Inter', dato: '600 40px Inter' };
const cargar = src => new Promise((bien, mal) => { const i = new Image(); i.onload = () => bien(i); i.onerror = mal; i.src = src; });
const miles = n => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const corta = (g, t, ancho) => { if (g.measureText(t).width <= ancho) return t; while (t && g.measureText(t + '…').width > ancho) t = t.slice(0, -1); return t.trimEnd() + '…'; };

async function base() {
  const luz = document.documentElement.dataset.luz || 'manana', f = await cargar(`img/escena-${luz}.webp`);
  await Promise.all(Object.values(F).map(x => document.fonts.load(x, 'Aá1')));
  const c = lienzo(W, H), g = c.getContext('2d'), alto = Math.max(H, W * f.height / f.width), ancho = alto * f.width / f.height;
  const poner = (g, k = 1) => g.drawImage(f, (W - ancho) / 2 * k, 0, ancho * k, alto * k);
  poner(g);
  const claro = luz === 'manana', velo = claro ? '255,255,255' : '0,0,0', d = g.createLinearGradient(0, 0, 0, H * .55);
  d.addColorStop(0, `rgba(${velo},.6)`); d.addColorStop(.5, `rgba(${velo},.5)`); d.addColorStop(1, `rgba(${velo},0)`); g.fillStyle = d; g.fillRect(0, 0, W, H * .55);
  // Desenfoque para el vidrio: encoger y ampliar varias veces (Safari no tiene filtros en el lienzo)
  let b = lienzo(W / 4, H / 4); poner(b.getContext('2d'), 1 / 4);
  for (const n of [8, 16, 32, 16, 8, 4]) { const s = lienzo(Math.round(W / n), Math.round(H / n)), h = s.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(b, 0, 0, s.width, s.height); b = s; }
  const vidrio = (y, h) => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 80; g.shadowOffsetY = 32; g.fillStyle = '#bbb'; g.beginPath(); g.roundRect(24, y, W - 48, h, 80); g.fill(); g.restore();
    g.save(); g.beginPath(); g.roundRect(24, y, W - 48, h, 80); g.clip(); g.drawImage(b, 0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.68)'; g.fillRect(0, y, W, h); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.roundRect(25.5, y + 1.5, W - 51, h - 3, 79); g.stroke();
  };
  const texto = (t, x, y, fuente, color, lado = 'left', ancho = W) => { g.font = fuente; g.fillStyle = color; g.textAlign = lado; g.letterSpacing = fuente === F.num ? '-12px' : fuente === F.titulo ? '-1px' : '0px'; const s = corta(g, t, ancho); g.fillText(s, x, y); return g.measureText(s).width; };
  return { c, g, vidrio, texto, sobre: claro ? TINTA : '#fff', sobreGris: claro ? '#3a3a3a' : '#ededed' };
}
const fecha = t => new Date(t).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
const tiempo = s => s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h${s % 3600 >= 60 ? ` ${Math.floor(s % 3600 / 60)} min` : ''}`;

function cabecera(b, valor, unidad, linea, linea2) {
  const n = b.texto(valor, M - 12, 480, F.num, b.sobre);
  b.texto(unidad, M + n + 12, 480, F.titulo, b.sobreGris);
  b.texto(linea, M, 580, F.fuerte, b.sobre, 'left', W - 2 * M); b.texto(linea2, M, 640, F.nota, b.sobreGris);
}
const firma = b => b.texto('App Gym', W / 2, H - 120, F.fuerte, b.sobre, 'center');

async function imagenEntreno(e) {
  const b = await base(), k = kilosDe(e), hechos = e.ejercicios.filter(x => Array.isArray(x.series) && x.series.length), series = hechos.reduce((t, x) => t + x.series.length, 0), records = recordsDe(e);
  if (k > 0) cabecera(b, miles(k), 'kg', e.nombre, fecha(e.id)); else cabecera(b, String(series), series === 1 ? 'serie' : 'series', e.nombre, fecha(e.id));
  const ver = hechos.slice(0, hechos.length > 9 ? 8 : 9), resto = hechos.length - ver.length, FILA = hechos.length > 6 ? 84 : 104, B = FILA / 2 + 16, alto = 208 + (ver.length + (resto ? 1 : 0)) * FILA + 24, y = 1690 - alto;
  b.vidrio(y, alto);
  const datos = [[e.segundos ? tiempo(e.segundos) : '–', 'duración'], [String(series), series === 1 ? 'serie' : 'series'], [String(records.length), records.length === 1 ? 'récord' : 'récords']];
  datos.forEach(([v, t], i) => { const x = M + [0, 440, 720][i]; b.texto(v, x, y + 104, F.titulo, TINTA); b.texto(t, x, y + 156, F.nota, GRIS); });
  ver.forEach((x, i) => {
    const yy = y + 208 + i * FILA, m = mejorDe(x);
    b.g.fillStyle = 'rgba(0,0,0,.14)'; b.g.fillRect(M, yy, W - 2 * M, 2);
    const w = b.texto(m, W - M, yy + B, F.dato, TINTA, 'right');
    b.texto((buscarEjercicio(x.id)?.nombre || 'Ejercicio').replace(/ \(.*\)$/, ''), M, yy + B, F.fila, TINTA, 'left', W - 2 * M - w - 32);
  });
  if (resto) { const yy = y + 208 + ver.length * FILA; b.g.fillStyle = 'rgba(0,0,0,.14)'; b.g.fillRect(M, yy, W - 2 * M, 2); b.texto(`y ${plural(resto, 'ejercicio más', 'ejercicios más')}`, M, yy + B, F.texto, GRIS); }
  firma(b); return b.c;
}
async function imagenMusculos(entrenos, colores, titulo, sub) {
  const b = await base(), c = await cuerpo3d(), m = [...contarSeries(entrenos)].sort((x, y) => y[1].total - x[1].total), total = entrenos.flatMap(e => e.ejercicios || []).reduce((t, x) => t + (Array.isArray(x.series) ? x.series.filter(s => s.tipo !== 'C').length : 0), 0);
  // sin la barra de fondo: aquí el protagonista es el cuerpo
  b.vidrio(712, 978);
  cabecera(b, String(total), total === 1 ? 'serie' : 'series', titulo, sub);
  b.g.drawImage(c.foto(colores, -.32, 500, 800), 40, 728, 500, 800); b.g.drawImage(c.foto(colores, Math.PI - .32, 500, 800), 540, 728, 500, 800);
  const n = m.slice(0, 3).map(([k]) => k.toLowerCase()), t = n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n[0] || '';
  b.texto('Lo más trabajado', W / 2, 1572, F.nota, GRIS, 'center'); b.texto(t.replace(/^./, c => c.toUpperCase()), W / 2, 1632, F.fuerte, TINTA, 'center', W - 2 * M);
  firma(b); return b.c;
}

// ---------- Ventana con la vista previa ----------
async function mostrar(opciones, nombre) {
  const vista = el('img', { className: 'previa', alt: 'Vista previa de la imagen' }), aviso = el('p', { className: 'estado-copia', role: 'status' }, 'Preparando la imagen…');
  const enviar = el('button', { className: 'principal ancha', disabled: true }, 'Compartir imagen');
  let vez = 0;
  const elegir = async i => {
    const esta = ++vez; enviar.disabled = true; aviso.textContent = 'Preparando la imagen…';
    [...chips.children].forEach((c, j) => { c.ariaPressed = String(i === j); });
    try {
      const c = await opciones[i][1](), blob = await new Promise((b, m) => c.toBlob(x => x ? b(x) : m(), 'image/jpeg', .92));
      if (esta !== vez) return;
      const f = new File([blob], `${nombre}.jpg`, { type: 'image/jpeg' }), url = URL.createObjectURL(f), viejo = vista.src;
      vista.src = url; if (viejo) URL.revokeObjectURL(viejo);
      aviso.textContent = ''; enviar.disabled = false;
      enviar.onclick = () => compartir({ files: [f] }, async () => { el('a', { href: url, download: f.name }).click(); aviso.textContent = 'Imagen descargada.'; }, aviso);
    } catch { if (esta === vez) aviso.textContent = 'Este móvil no ha podido crear la imagen.'; }
  };
  const chips = el('div', { className: 'chips' }, ...opciones.map(([t], i) => el('button', { onclick: () => elegir(i) }, t)));
  abrirPanel(el('h2', {}, 'Imagen para historias'), opciones.length > 1 && chips, vista, aviso, enviar);
  elegir(0);
}
const dia = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const imagenesEntreno = e => mostrar([['Entreno', () => imagenEntreno(e)], ['Músculos', () => imagenMusculos([e], coloresEntreno(e), e.nombre, fecha(e.id))]], `entreno-${dia(e.id)}`);
export const compartirSemana = entrenos => { const l = entrenos.filter(e => e.id >= Date.now() - 7 * 864e5); return mostrar([['Semana', () => imagenMusculos(l, coloresSemana(l), plural(l.length, 'entreno', 'entrenos'), 'En los últimos 7 días')]], `semana-${dia(Date.now())}`); };
