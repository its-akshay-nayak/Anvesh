import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    remotePatterns: [
      {
        hostname: 'avatar.vercel.sh',
      },
    ],
  },
  webpack: (config) => {
    // inngest@3.54 imports zod/v3 — force hoisted zod@4 (nested zod@3 lacks ./v3 export)
    const zodRoot = path.dirname(require.resolve('zod/package.json'));
    config.resolve.alias = {
      ...config.resolve.alias,
      'zod/v3': path.join(zodRoot, 'v3/index.cjs'),
      zod: zodRoot,
    };
    return config;
  },
};

export default nextConfig;
