import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist, NetworkFirst, CacheFirst, ExpirationPlugin, NetworkOnly } from "serwist";
import { shouldAvoidRuntimeCache } from "@/lib/privacy-consent";
import { avoidMusicMediaCache, filterMusicPrecache } from "@/lib/music/cache-policy.mjs";

// This declares the value of `injectionPoint` to TypeScript.
// `injectionPoint` is the string that specifies where the precache manifest
// should be injected into the service worker code.
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope & WorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: filterMusicPrecache(self.__SW_MANIFEST),
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      // Streaming is never an offline download: bypass default audio caching and HTTP caches.
      matcher: ({ url }) => avoidMusicMediaCache(url),
      handler: new NetworkOnly({ fetchOptions: { cache: "no-store" } }),
    },
    {
      // Never let broad image/script/API cache rules retain telemetry or private responses.
      matcher: ({ request, url }) => shouldAvoidRuntimeCache(url, request.headers.has("Authorization")),
      handler: new NetworkOnly(),
    },
    {
      // NetworkFirst for HTML navigation requests
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkFirst({
        cacheName: "html-pages",
        plugins: [],
      }),
    },
    {
      // CacheFirst for static assets like images, fonts, styles, scripts
      matcher: ({ request }) =>
        request.destination === "image" ||
        request.destination === "font" ||
        request.destination === "style" ||
        request.destination === "script",
      handler: new CacheFirst({
        cacheName: "static-assets",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 100,
            maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
          }),
        ],
      }),
    },
    ...defaultCache,
  ],
});

// Remove only stale music-media entries from previous worker versions.
self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      const cache=await caches.open(name)
      const matches=(await cache.keys()).filter(request=>avoidMusicMediaCache(request.url))
      await Promise.all(matches.map(request=>cache.delete(request)))
    }
  })().catch(()=>{}))
})

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

serwist.addEventListeners();