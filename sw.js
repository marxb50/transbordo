'use strict';

const CACHE_NAME = 'selim-transbordo-shell-20261222-1';
const CACHE_PREFIX = 'selim-transbordo-shell-';
const SHELL_ASSETS = [
  './index.html',
  './styles.css?v=20261222-1',
  './app.js?v=20261222-1',
  './assets/logo-parnamirim.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // If an essential file is missing, installation must fail and leave the
    // previously working offline shell active.
    await cache.addAll(SHELL_ASSETS.map(asset => new Request(new URL(asset, self.registration.scope), { cache: 'reload' })));
    const html = await cache.match(new URL('./index.html', self.registration.scope));
    if (!html || !(await html.text()).includes('app.js?v=20261222-1')) throw new Error('A nova versão ainda não está disponível por completo.');
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  const index = new URL('./index.html', scope);
  if (request.mode === 'navigate' && [scope.pathname,index.pathname].includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          // Keep this cache internally version-matched across Pages updates.
          const html = await response.clone().text();
          if (html.includes('app.js?v=20261222-1')) await cache.put(index, response.clone());
          return response;
        }
      } catch (error) { /* The cached shell is the fallback for network failure. */ }
      return await cache.match(index) || new Response('Abra o Transbordo com internet pelo menos uma vez neste aparelho para habilitar o uso offline.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    })());
    return;
  }

  if (SHELL_ASSETS.some(asset => new URL(asset, scope).href === url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(request) || fetch(request);
    })());
  }
});
