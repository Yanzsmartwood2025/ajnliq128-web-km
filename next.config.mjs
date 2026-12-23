import withSerwistInit from "@serwist/next"

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production",
  register: false,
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
  async redirects() {
    return [{
      source: '/juegos/tunkay/:path*',
      destination: '/juegos/fuego/:path*',
      permanent: false,
    }]
  },
}

export default withSerwist(nextConfig)
