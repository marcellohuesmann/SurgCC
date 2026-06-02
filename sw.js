const CACHE_NAME = 'surgcc-cache-v21';
const urlsToCache = [
  './index.html',
  './css/style.css',
  './css/gantt.css',
  './js/app.js',
  './js/db_sync.js',
  './js/gantt.js',
  './manifest.json',
  './favicon.ico'
];

// Instalar SW
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.all(
        urlsToCache.map(url =>
          cache.add(url).catch(err => console.warn('Cache falhou para:', url, err))
        )
      );
    })
  );
});

// Ativa e limpa caches antigos
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// NETWORK-FIRST: sempre tenta buscar do servidor, usa cache só se offline
self.addEventListener('fetch', event => {
  // Intercepta apenas requisições GET e esquemas http ou https
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http')) {
    return;
  }

  // Ignora chamadas para a API Multitone e JSP
  if (event.request.url.includes('/multitone/api') || event.request.url.includes('.jsp') || event.request.url.includes('/api/')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Atualiza o cache apenas com respostas válidas (status OK)
        if (response.status === 200 || response.status === 304) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        // Offline: serve do cache
        return caches.match(event.request);
      })
  );
});
