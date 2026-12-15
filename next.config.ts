import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', 'framer-motion'],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        // HTML pages must never be stored by a proxy/CDN: after a deployment a
        // cached page would reference stale JS chunks and break the session flow.
        // (Static assets under /_next/static keep their own immutable caching.)
        source: '/((?!_next/static|_next/image|api/).*)',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, must-revalidate' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          // The live preview embeds the app in an iframe on a different origin,
          // so framing must be allowed by parents (no SAMEORIGIN lock-out).
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self' https: http:;" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'microphone=(self), camera=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
