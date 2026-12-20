import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  },
];

const nextConfig: NextConfig = {
  // The end-to-end tests build into a folder of their own, beside a running `next dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
  // Enable standalone symlink tracing inside Linux Docker builds; avoid Windows EPERM symlink issues locally
  output: process.env.DOCKER_BUILD === 'true' ? 'standalone' : undefined,
  transpilePackages: ['@playzone/shared'],
  eslint: {
    // ESLint 9 flat config runs centrally via `pnpm lint`
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
