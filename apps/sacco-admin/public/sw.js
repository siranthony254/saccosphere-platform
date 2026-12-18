/* eslint-disable no-restricted-globals */

// KILL-SWITCH service worker.
//
// An earlier version of this file served every same-origin GET cache-first.
// On the Vite dev server (and for any un-hashed URL) that pinned browsers to
// stale code: edits "didn't take effect" until DevTools > Application >
// Clear storage. Browsers that already installed that worker keep running it
// until a new /sw.js is fetched, so this file must stay deployed: it deletes
// every cache, unregisters itself and reloads open tabs onto the network.
//
// Do not reintroduce caching here without hashed-asset-only rules and a
// versioned cache name bumped on every deploy.

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
      await self.registration.unregister()
      const clients = await self.clients.matchAll({ type: 'window' })
      clients.forEach((client) => client.navigate(client.url))
    })()
  )
})
