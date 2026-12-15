/**
 * "Remember this device for 7 days" on the two-step sign-in (migration 0075). The database only gives admin rights to a
 * session confirmed with the authenticator code (aal2), and a new confirmed session can only come from the code. So a
 * remembered device keeps its confirmed session instead: for 7 days it is not signed out for inactivity (lib/idle.ts),
 * and the code is not asked again. Signing out, or the 7 days passing, ends it; then the next sign-in asks for the code.
 *
 * The device is marked with an httpOnly cookie that names the account and the end time, signed with HMAC-SHA-256
 * (TRUSTED_DEVICE_SECRET, else SIGNUP_CHECK_SECRET; at least 16 characters). Without a secret the option is not offered.
 * Web Crypto, so the same code runs in the middleware (edge) and on the server.
 */
export const TRUST_COOKIE = 'af_trusted';
export const TRUST_DAYS = 7;

function secret(): string | null {
  const s = [process.env.TRUSTED_DEVICE_SECRET, process.env.SIGNUP_CHECK_SECRET].find((v) => v && v.length >= 16);
  return s ?? (process.env.NODE_ENV === 'development' ? 'development-only-trusted-device-secret' : null);
}
export const trustAvailable = (): boolean => secret() !== null;

async function sign(payload: string): Promise<string | null> {
  const s = secret();
  if (!s) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`trusted-device:${payload}`)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The cookie value for this account, valid for 7 days from now. */
export async function trustValue(userId: string, now = Date.now()): Promise<{ value: string; maxAge: number } | null> {
  const until = now + TRUST_DAYS * 86400_000;
  const mac = await sign(`${userId}.${until}`);
  return mac ? { value: `${userId}.${until}.${mac}`, maxAge: TRUST_DAYS * 86400 } : null;
}

/** Until when this device is remembered for this account (ms), or 0: missing, another account, expired or not genuine. */
export async function trustedUntil(value: string | undefined, userId: string, now = Date.now()): Promise<number> {
  const [id, until, mac] = (value ?? '').split('.');
  const end = Number(until);
  if (!id || !mac || id !== userId || !Number.isFinite(end) || end <= now || end > now + TRUST_DAYS * 86400_000 + 60_000) return 0;
  const want = await sign(`${id}.${until}`);
  if (!want || want.length !== mac.length) return 0;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ mac.charCodeAt(i);
  return diff === 0 ? end : 0;
}

export const trustCookieOptions = (secure: boolean, maxAge: number) => ({ httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge });
