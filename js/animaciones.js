const quieto = matchMedia('(prefers-reduced-motion: reduce)');

// Desliza de una pantalla a otra. sentido: 1 hacia la derecha, -1 hacia la izquierda
export function deslizar(sale, entra, sentido) {
  entra.hidden = false;
  for (const p of [sale, entra]) p.getAnimations().forEach(a => a.cancel());
  if (quieto.matches) { sale.hidden = true; return; }
  const o = { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' };
  sale.animate([{}, { transform: `translateX(${-40 * sentido}%) scale(.92)`, opacity: 0 }], o)
    .finished.then(() => { sale.hidden = !sale.classList.contains('activa'); }, () => {});
  entra.animate([{ transform: `translateX(${100 * sentido}%)` }, {}], o);
}

// Abre o cierra una capa como un círculo que crece desde (x, y)
export function circulo(capa, x, y, abrir) {
  if (abrir) capa.hidden = false;
  const pasos = [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(150vmax at ${x}px ${y}px)` }];
  if (!abrir) pasos.reverse();
  const fin = () => { if (!abrir) capa.hidden = true; };
  if (quieto.matches) { fin(); return Promise.resolve(); }
  return capa.animate(pasos, { duration: abrir ? 650 : 420, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' }).finished.then(fin);
}

export function confeti(colores) {
  if (quieto.matches) return;
  const c = document.getElementById('confeti'), g = c.getContext('2d');
  const W = c.width = innerWidth, H = c.height = innerHeight;
  const trozos = Array.from({ length: 110 }, () => ({
    x: W / 2, y: H * .6, vx: (Math.random() - .5) * 16, vy: -7 - Math.random() * 14,
    r: Math.random() * 6, t: 5 + Math.random() * 7, c: colores[Math.floor(Math.random() * colores.length)] }));
  const inicio = performance.now();
  requestAnimationFrame(function cuadro(ahora) {
    g.clearRect(0, 0, W, H);
    if (ahora - inicio > 2600) return;
    for (const p of trozos) {
      p.x += p.vx; p.y += p.vy; p.vy += .42; p.vx *= .99; p.r += .15;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      g.fillRect(-p.t / 2, -p.t / 4, p.t, p.t / 2); g.restore();
    }
    requestAnimationFrame(cuadro);
  });
}
