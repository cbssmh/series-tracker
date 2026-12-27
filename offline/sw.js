// Keeps the app's own files on the phone, so it opens without waiting for the network.
// vite.config.ts fills in the two constants and writes this out as /sw.js.
// Records are never touched: everything from Supabase is another origin.
const CACHE = 'kiki-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  // Files with a hash in their name never change, so the browser's copy of those will do.
  const requests = FILES.map((f) => (f.startsWith('/assets/') ? f : new Request(f, { cache: 'reload' })))
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(requests))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('kiki-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // The page comes from the phone; a new deploy is picked up behind it and shows the next time.
  const page = request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')
  if (!page && !FILES.includes(url.pathname)) return
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(page ? '/' : url.pathname))
      .then((kept) => kept ?? fetch(request)),
  )
})
