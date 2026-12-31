import withSerwistInit from "@serwist/next"
import { filterMusicPrecache } from "./lib/music/cache-policy.mjs"

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production",
  register: false,
  manifestTransforms: [async entries => ({ manifest: filterMusicPrecache(entries) || [], warnings: [] })],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  turbopack: {},
  serverExternalPackages: ['firebase-admin'],
  async headers() {
    return [
      ...["/aria/demo", "/nayla/demo", "/api/owner-demo/:path*"].map(source => ({ source, headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] })),
      { source: "/api/music/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ]
  },
  async rewrites() {
    // Alias the same route tree, layout, provider and catalog without a second player.
    return [
      { source: '/eorliq128', destination: '/musica' },
      { source: '/eorliq128/:artist(aria|joziel|nayla)', destination: '/musica/:artist' },
    ]
  },
  async redirects() {
    return [{
      source: '/juegos/tunkay/:path*',
      destination: '/juegos/fuego/:path*',
      permanent: false,
    }]
  },
}

export default withSerwist(nextConfig)
