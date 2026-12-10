// Offline support: app files network-first; fonts + Firebase SDK cache-first; live APIs untouched.
const CACHE = 'daftar-v24';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './cloud.js', './firebase-config.js',
  './book.html', './book.js', './agreement.html', './agreement.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png', './icons/logo.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
  // Reload open app windows so two code versions never sync against each other.
  // Not inside waitUntil: a frozen background tab must never hold up activation.
  self.clients.matchAll({ type: 'window' })
    .then((wins) => wins.forEach((w) => w.navigate(w.url).catch(() => {})));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  const put = (res) => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  };
  if (sameOrigin) {
    // App files: network first so updates show immediately; cache when offline.
    e.respondWith(fetch(req).then(put).catch(() => caches.match(req, { ignoreSearch: true })));
  } else if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com)$/.test(new URL(req.url).hostname)) {
    // Fonts and the Firebase SDK files are versioned: cache first.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(put)));
  }
  // Everything else (Firestore, sign-in) goes straight to the network.
});
