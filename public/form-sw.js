/*
 * Lets one form open without internet. Registered per form page (its scope is that page), and
 * only for forms whose owner turned "Works without internet" on. Answers are not handled here:
 * the page keeps and sends them itself (src/features/public/offline.ts).
 */
const PAGE = self.registration.scope
const CACHE = "form:" + new URL(PAGE).pathname
/** A connection that is there but doesn't answer counts as none. */
const PATIENCE_MS = 4000

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

/** Stores the page and everything it needs. All or nothing: half a page is worse than yesterday's. */
async function keep(extra) {
  const page = await fetch(PAGE, { credentials: "same-origin", cache: "no-store" })
  if (!page.ok || page.redirected) throw new Error("Page not available")
  const html = await page.clone().text()
  const urls = new Set(extra.filter((u) => u !== PAGE))
  for (const [path] of html.matchAll(/\/_next\/static\/[^"'\\\s<>)]+/g)) urls.add(new URL(path, PAGE).href)
  const files = await Promise.all(
    [...urls].map(async (url) => {
      const own = new URL(url).origin === self.location.origin
      try {
        const res = await fetch(url, own ? undefined : { mode: "no-cors" })
        if (res.ok || res.type === "opaque") return [url, res]
      } catch {
        /* checked below */
      }
      if (own && url.includes("/_next/static/")) throw new Error("Couldn't load " + url)
      return null // a missing picture doesn't stop the form
    }),
  )
  const cache = await caches.open(CACHE)
  await cache.put(PAGE, page)
  await Promise.all(files.filter(Boolean).map(([url, res]) => cache.put(url, res)))
  for (const request of await cache.keys()) if (request.url !== PAGE && !urls.has(request.url)) await cache.delete(request)
}

self.addEventListener("message", (event) => {
  if (event.data?.type !== "keep") return
  const reply = (ok) => event.ports[0]?.postMessage(ok)
  event.waitUntil(
    keep(event.data.urls).then(
      () => reply(true),
      () => reply(false),
    ),
  )
})

async function answer(request, key) {
  const kept = await (await caches.open(CACHE)).match(key, { ignoreVary: true })
  if (!kept) return fetch(request)
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, kept))
  const fresh = fetch(request).then(
    (res) => (res.status >= 500 ? kept : res),
    () => kept,
  )
  return Promise.race([fresh, late])
}

const PARTS = new Set(["script", "style", "font", "image", "manifest"])
self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (request.mode === "navigate") {
    if (url.origin + url.pathname === PAGE) event.respondWith(answer(request, PAGE))
  } else if (PARTS.has(request.destination)) event.respondWith(answer(request, request.url))
})
