const CACHE_NAME = 'phyrexian-lens-v2-cathedral';
const ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/phyrexian-engine.js',
  './js/audio-synth.js',
  './js/lens-scanner.js',
  './js/app.js',
  './data/lexicon.json',
  './data/corpus.json',
  './assets/fonts/Phi_normal_sf_3.1.woff2',
  './assets/cathedral-hero.jpg',
  './assets/cathedral-hero.svg',
  './assets/icon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('generativelanguage.googleapis.com')) return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
