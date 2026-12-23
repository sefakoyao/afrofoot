import type { NextConfig } from 'next';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import createNextIntlPlugin from 'next-intl/plugin';

// Shown in the footer: the release (package.json, kept equal to the CHANGELOG) and the deployed commit (set by Vercel).
const release = (JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { version: string }).version;
const commit = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7);

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// Pictures from Supabase Storage (news covers, published posters) go through Next's image optimiser: resized for the
// screen and sent as AVIF/WebP. The project's own host (from the environment) and the live project's host.
const storageHosts = [...new Set([process.env.NEXT_PUBLIC_SUPABASE_URL, 'https://yqbacmdohjtmcqekmkgh.supabase.co']
  .filter((u): u is string => !!u).map((u) => new URL(u)))];
const config: NextConfig = {
  transpilePackages: ['@afrofoot/ui', '@afrofoot/db', '@afrofoot/i18n', '@afrofoot/federation'],
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 88], // 88: the home page hero
    remotePatterns: storageHosts.map((u) => ({ protocol: u.protocol.replace(':', '') as 'http' | 'https', hostname: u.hostname, port: u.port, pathname: '/storage/v1/object/public/**' })),
  },
  env: { NEXT_PUBLIC_RELEASE: release, NEXT_PUBLIC_COMMIT: commit },
  // Old WordPress addresses (afrofoot.club until 2026), still linked from Facebook and search results.
  async redirects() {
    return [
      { source: '/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug', destination: '/news/:slug', permanent: true },
      { source: '/category/:path*', destination: '/news', permanent: true },
      { source: '/tag/:path*', destination: '/news', permanent: true },
      { source: '/feed', destination: '/news', permanent: false },
      // the short addresses for tryouts (/tryout on the posters, /try the shortest): straight to the application form, opened (a tryout date's id is kept)
      { source: '/:page(try|tryouts?)', destination: '/join#tryout', permanent: false },
      { source: '/:locale(en|fi|fr|ar)/:page(try|tryouts?)', destination: '/:locale/join#tryout', permanent: false },
      // the pictures of link previews until release 0.130.0, still named in links shared before
      { source: '/og-image.jpg', destination: '/images/share-club.jpg', permanent: true },
      { source: '/images/hero-team.jpg', destination: '/images/share-club.jpg', permanent: true },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    ] }];
  },
};
export default withNextIntl(config);
