/** Pages reachable without a session. Everything else needs a signed-in user (middleware) and the right role (area layouts). */
export const PUBLIC_PATHS = ['/login', '/forgot-password', '/reset-password', '/auth/confirm', '/auth/hash', '/auth/callback', '/pay', '/signup',
  '/api/content/scan', // the scheduled content job: checks CRON_SECRET itself
  '/api/social/publish', // the scheduled social media job: checks CRON_SECRET itself
  '/api/pay/mobilepay', // the MobilePay webhook: reads the state back from MobilePay itself
  '/api/league/sync', // the league table job: checks CRON_SECRET itself
  '/api/pitches/scan', // the pitch watch job: checks CRON_SECRET itself
  '/api/social/image', // the picture Facebook and Instagram download (published articles only)
] as const;
export const isPublicPath = (p: string): boolean => PUBLIC_PATHS.some((x) => p === x || p.startsWith(`${x}/`));

/** Only same-site absolute paths, never "//host" or "/\host", so ?next= cannot redirect off the site. */
export function safeNext(v: unknown): string | null {
  if (typeof v !== 'string' || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || v.length > 300) return null;
  return isPublicPath(v.split('?')[0] ?? v) ? null : v;
}
