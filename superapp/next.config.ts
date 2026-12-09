import type { NextConfig } from 'next';

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'images.pexels.com' },
      ...(supabaseHost ? [{ protocol: supabaseHost.protocol.replace(':', '') as 'http' | 'https', hostname: supabaseHost.hostname, port: supabaseHost.port }] : []),
    ],
  },
  experimental: { serverActions: { bodySizeLimit: '12mb' } },
};

export default nextConfig;
