// Hearth service worker: the app, guides and your saved data keep working with no signal.
const C = 'hearth-v12';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/components.css', 'css/ui.css', 'css/landing.css', 'js/science.js', 'js/store.js', 'js/content.js', 'js/app.js', 'js/landing.js', 'js/scene.js', 'img/cabin-storm.jpg', 'img/cabin-forest.jpg', 'img/cabin-clear.jpg', 'img/snow-forest.jpg', 'img/farmhouse.jpg', 'img/mountain-rays.jpg', 'img/garden-house.jpg', 'img/sun-leaves.jpg', 'img/rain-pine.jpg', 'img/rain-ripples.jpg', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'js/map.js', 'css/map.css', 'vendor/lucide.min.js', 'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/SplitText.min.js', 'manifest.webmanifest', 'icon.svg', 'fonts/fraunces-latin-300-normal.woff2', 'fonts/fraunces-latin-300-italic.woff2', 'fonts/fraunces-latin-400-normal.woff2', 'fonts/fraunces-latin-400-italic.woff2', 'fonts/fraunces-latin-500-normal.woff2', 'fonts/fraunces-latin-500-italic.woff2', 'fonts/fraunces-latin-600-normal.woff2', 'fonts/fraunces-latin-600-italic.woff2', 'fonts/manrope-latin-400-normal.woff2', 'fonts/manrope-latin-500-normal.woff2', 'fonts/manrope-latin-600-normal.woff2', 'fonts/manrope-latin-700-normal.woff2', 'fonts/manrope-latin-800-normal.woff2', 'fonts/geist-mono-latin-500-normal.woff2'];
const TILES = 'hearth-tiles-v1';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== TILES).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'tiles.openfreemap.org' || u.hostname === 's3.amazonaws.com' || u.hostname === 'server.arcgisonline.com') { // map tiles you've already viewed stay available offline
    e.respondWith(caches.open(TILES).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (u.origin === location.origin && u.pathname.includes('/api/')) return; // shared data and live updates always go to the server
  if (u.origin !== location.origin) return; // live APIs: the app falls back to its saved copies
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
