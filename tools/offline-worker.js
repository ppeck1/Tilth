// The build prepends the version and the allowlisted URL-to-SHA256 map.
// Never save a runtime request. Installation is an atomic batch and the
// browser checks every response against the exact bytes of this build.
const prefix = 'tilth-shell-'
const key = prefix + version
const paths = Object.keys(manifest)

async function install() {
  const cache = await caches.open(key)
  await cache.addAll(
    paths.map(
      (path) =>
        new Request(path, {
          cache: 'no-store',
          credentials: 'omit',
          redirect: 'error',
          integrity: 'sha256-' + manifest[path],
        }),
    ),
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    install().catch(async (error) => {
      await caches.delete(key)
      throw error
    }),
  )
})

// The default waiting phase protects tabs using an earlier build. No forced
// reload, skipWaiting or clients.claim while somebody is gardening.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(prefix) && name !== key)
            .map((name) => caches.delete(name)),
        ),
      ),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const home = request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')
  if (!home && (url.search || !Object.hasOwn(manifest, url.pathname))) return
  // Matching only by public path also keeps cultivar links and their
  // query strings out of Cache Storage.
  const path = home ? '/index.html' : url.pathname
  event.respondWith(caches.match(path, { cacheName: key }).then((file) => file || fetch(request)))
})

// An installed registration can outlive files evicted from disk. Verify
// actual contents before reporting readiness or after an explicit repair.
async function verified() {
  if (!(await caches.has(key))) return false
  const cache = await caches.open(key)
  for (const path of paths) {
    const file = await cache.match(path)
    if (!file || !file.ok) return false
    const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    if (btoa(String.fromCharCode(...new Uint8Array(bytes))) !== manifest[path]) return false
  }
  return true
}

self.addEventListener('message', (event) => {
  const reply = event.ports[0]
  if (!reply || !['tilth:status', 'tilth:repair'].includes(event.data)) return
  event.waitUntil(
    (async () => {
      try {
        if (event.data === 'tilth:repair') await install()
        reply.postMessage({ ready: await verified(), version: version.slice(0, 10) })
      } catch {
        reply.postMessage({ ready: false })
      }
    })(),
  )
})
