const CACHE = 'farmapos-v12';
const ASSETS = [
  './',
  './index.html',
  './src/app.js',
  './src/db.js',
  './src/store.js',
  './src/ui.js',
  './src/components/scanner.js',
  './src/components/cart.js',
  './src/components/products.js',
  './src/components/sales.js',
  './src/components/cashcut.js',
  './src/components/dashboard.js',
  './src/components/inventory.js',
  './src/components/suppliers.js',
  './src/styles/main.css',
  'https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
