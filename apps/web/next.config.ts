import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Enable standalone symlink tracing inside Linux Docker builds; avoid Windows EPERM symlink issues locally
  output: process.env.DOCKER_BUILD === 'true' ? 'standalone' : undefined,
  transpilePackages: ['@playzone/shared'],
  eslint: {
    // ESLint 9 flat config runs centrally via `pnpm lint`
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
