/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    '/api/cron/migrate': ['./migrations/**/*']
  },
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  async headers() {
    return [
      {
        // Cover/screenshot art is content-hashed by cover.ts (?v=gv4) and renamed on
        // every optimisation pass, so it can be cached hard — but never as `immutable`
        // for a mutable name, which is what made old 2 MB PNGs stick to clients.
        source: '/covers/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/screenshots/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
    ];
  },
};
export default nextConfig;
