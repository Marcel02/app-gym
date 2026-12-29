import { $ } from './util.js';

// ---------- Luz ambiental: la escena cambia con la hora ----------
const LUCES = ['manana', 'tarde', 'noche'];
let fija = null;
export function ponerLuz() {
  const h = new Date().getHours(), luz = fija || (h >= 6 && h < 14 ? 'manana' : h >= 14 && h < 20 ? 'tarde' : 'noche');
  if (document.documentElement.dataset.luz !== luz) document.documentElement.dataset.luz = luz;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ponerLuz(); });
setInterval(ponerLuz, 6e4);

// ---------- Etiqueta sobre el disco de la barra ----------
// Dónde está el disco en la imagen (0 a 1) y proporción de la imagen, que se recorta igual que en el CSS
const DISCO = [.738, .416], FORMA = 1170 / 2532;
function colocar() {
  const W = innerWidth, H = innerHeight, ancho = Math.max(W, H * FORMA), alto = ancho / FORMA;
  $('punto').style.left = `${(W - ancho) / 2 + ancho * DISCO[0]}px`;
  $('etiqueta').style.right = `${Math.max(-160, (W - ancho) / 2 + ancho * DISCO[0] - W + 24)}px`; // acaba en el margen de 24
  $('punto').style.top = `${alto * DISCO[1]}px`;
}
addEventListener('resize', colocar);
colocar(); ponerLuz();

// ---------- Teclas de revisión, para el ordenador ----------
addEventListener('keydown', ev => {
  if (ev.target.matches('input,select,textarea') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === 'g' || ev.key === 'G') {
    const c = $('cuadricula'); c.hidden = !c.hidden;
    (document.querySelector('dialog[open]:last-of-type') || document.body).append(c); // por encima también de las ventanas
  }
  if (ev.key === 'l' || ev.key === 'L') { fija = LUCES[(LUCES.indexOf(document.documentElement.dataset.luz) + 1) % 3]; ponerLuz(); }
});
