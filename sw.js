// Guarda la app en el móvil para que funcione sin cobertura.
// Al publicar cambios hay que cambiar VERSION para que el móvil los descargue.
const VERSION = 'app-gym-5d300e5f';
const ARCHIVOS = ['./', 'css/estilos.css', 'datos/catalogo.js', 'datos/cuerpo.js', 'datos/cuerpo3d.bin', 'datos/estudios.js', 'datos/programas.js', 'fuentes/inter.woff2', 'img/escena-manana.webp', 'img/escena-noche.webp', 'img/escena-tarde.webp', 'img/fotos-00.webp', 'img/fotos-01.webp', 'img/fotos-02.webp', 'img/fotos-03.webp', 'img/fotos-04.webp', 'img/fotos-05.webp', 'img/fotos-06.webp', 'img/fotos-07.webp', 'img/fotos-08.webp', 'img/fotos-09.webp', 'img/fotos-10.webp', 'img/fotos-11.webp', 'img/fotos-12.webp', 'img/fotos-13.webp', 'img/fotos-14.webp', 'img/fotos-15.webp', 'img/fotos-16.webp', 'img/fotos-17.webp', 'img/fotos-18.webp', 'img/fotos-19.webp', 'img/fotos-20.webp', 'img/fotos-21.webp', 'img/fotos-22.webp', 'img/fotos-23.webp', 'img/fotos-24.webp', 'img/fotos-25.webp', 'img/fotos-26.webp', 'img/fotos-27.webp', 'img/icono-180.png', 'img/icono-192.png', 'img/icono-512.png', 'index.html', 'js/animaciones.js', 'js/app.js', 'js/ciencia.js', 'js/compartir.js', 'js/copia.js', 'js/cuerpo.js', 'js/cuerpo3d.js', 'js/datos.js', 'js/ejercicios.js', 'js/entreno.js', 'js/escena.js', 'js/graficas.js', 'js/imagen.js', 'js/mapa.js', 'js/musculos.js', 'js/programas.js', 'js/progreso.js', 'js/recibidos.js', 'js/regla.js', 'js/rutinas.js', 'js/util.js', 'js/version.js', 'manifest.json', 'ver.html'];

self.addEventListener('install', ev => ev.waitUntil(
  caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', ev => ev.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('app-gym-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', ev => {
  if (ev.request.method !== 'GET' || new URL(ev.request.url).origin !== location.origin) return;
  ev.respondWith(caches.open(VERSION).then(c => c.match(ev.request, { ignoreSearch: true })).then(r => r || fetch(ev.request)));
});
