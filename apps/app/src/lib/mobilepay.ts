import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Vipps MobilePay ePayment API (Finland, EUR, web redirect), server side only.
 * Settings (Vercel → app project): MOBILEPAY_CLIENT_ID, MOBILEPAY_CLIENT_SECRET, MOBILEPAY_SUBSCRIPTION_KEY,
 * MOBILEPAY_MSN (merchant serial number), MOBILEPAY_ENV ("test" or "production"), optional MOBILEPAY_WEBHOOK_SECRET
 * (shown once when an admin registers the webhook). MOBILEPAY_API_URL overrides the API address (local tests only).
 */
const read = (name: string): string | undefined => {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
};

export const MOBILEPAY_SETTINGS = ['MOBILEPAY_CLIENT_ID', 'MOBILEPAY_CLIENT_SECRET', 'MOBILEPAY_SUBSCRIPTION_KEY', 'MOBILEPAY_MSN', 'MOBILEPAY_ENV'] as const;

interface Config { clientId: string; clientSecret: string; subscriptionKey: string; msn: string; test: boolean; base: string }

function config(): Config | null {
  const [clientId, clientSecret, subscriptionKey, msn] = [read('MOBILEPAY_CLIENT_ID'), read('MOBILEPAY_CLIENT_SECRET'), read('MOBILEPAY_SUBSCRIPTION_KEY'), read('MOBILEPAY_MSN')];
  if (!clientId || !clientSecret || !subscriptionKey || !msn) return null;
  const test = (read('MOBILEPAY_ENV') ?? 'test').toLowerCase() !== 'production';
  const base = (read('MOBILEPAY_API_URL') ?? (test ? 'https://apitest.vipps.no' : 'https://api.vipps.no')).replace(/\/+$/, '');
  return { clientId, clientSecret, subscriptionKey, msn, test, base };
}

/** True when the four required settings are present; the pay buttons only show then. */
export const mobilePayReady = (): boolean => config() !== null;

/** For admins: which settings are set (names only, never values) and the mode. */
export function mobilePayReport(): { mode: 'test' | 'production'; settings: { name: string; set: boolean }[]; webhookSecret: boolean } {
  return {
    mode: (read('MOBILEPAY_ENV') ?? 'test').toLowerCase() === 'production' ? 'production' : 'test',
    settings: MOBILEPAY_SETTINGS.map((name) => ({ name, set: !!read(name) })),
    webhookSecret: !!read('MOBILEPAY_WEBHOOK_SECRET'),
  };
}

export class MobilePayError extends Error {
  constructor(message: string, readonly status: number, readonly detail?: unknown) { super(message); }
}

let cached: { token: string; until: number; key: string } | null = null;

async function token(c: Config): Promise<string> {
  const key = `${c.base}|${c.clientId}|${c.msn}`;
  if (cached && cached.key === key && cached.until > Date.now()) return cached.token;
  const res = await fetch(`${c.base}/accesstoken/get`, {
    method: 'POST',
    headers: { client_id: c.clientId, client_secret: c.clientSecret, 'Ocp-Apim-Subscription-Key': c.subscriptionKey, 'Merchant-Serial-Number': c.msn },
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: string | number };
  if (!res.ok || !body.access_token) throw new MobilePayError('access token', res.status);
  const seconds = Math.max(60, Number(body.expires_in) || 3600);
  cached = { token: body.access_token, until: Date.now() + (seconds - 120) * 1000, key };
  return body.access_token;
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const c = config();
  if (!c) throw new MobilePayError('not configured', 0);
  const res = await fetch(`${c.base}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await token(c)}`,
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': c.subscriptionKey,
      'Merchant-Serial-Number': c.msn,
      'Idempotency-Key': idempotencyKey ?? randomBytes(16).toString('hex'),
      'Vipps-System-Name': 'afrofoot-app',
      'Vipps-System-Version': process.env.npm_package_version ?? '1',
      'Vipps-System-Plugin-Name': 'afrofoot-epayment',
      'Vipps-System-Plugin-Version': '1',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const text = await res.text();
  let json: unknown = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { text }; }
  if (!res.ok) throw new MobilePayError(`${method} ${path.split('/').slice(0, 4).join('/')}`, res.status, json);
  return json as T;
}

export type MpState = 'CREATED' | 'ABORTED' | 'EXPIRED' | 'AUTHORIZED' | 'TERMINATED';
interface Amount { currency: string; value: number }
export interface MpPayment {
  state: MpState;
  amount: Amount;
  aggregate: { authorizedAmount: Amount; cancelledAmount: Amount; capturedAmount: Amount; refundedAmount: Amount };
  pspReference?: string;
  reference: string;
}

/** A reference MobilePay accepts (8–50 of A–Z, a–z, 0–9 and "-"), unique per attempt. */
export const newReference = (code: string): string => `afc-${code.replace(/[^A-Za-z0-9]/g, '').slice(0, 20)}-${randomBytes(5).toString('hex')}`;

export async function createPayment(p: { reference: string; amountCents: number; description: string; returnUrl: string }): Promise<string> {
  const res = await call<{ redirectUrl?: string }>('POST', '/epayment/v1/payments', {
    amount: { currency: 'EUR', value: p.amountCents },
    paymentMethod: { type: 'WALLET' },
    reference: p.reference,
    returnUrl: p.returnUrl,
    userFlow: 'WEB_REDIRECT',
    paymentDescription: p.description.slice(0, 100),
  }, `create-${p.reference}`);
  if (!res.redirectUrl) throw new MobilePayError('no redirect', 502);
  return res.redirectUrl;
}

export const getPayment = (reference: string): Promise<MpPayment> => call<MpPayment>('GET', `/epayment/v1/payments/${encodeURIComponent(reference)}`);

export const capturePayment = (reference: string, amountCents: number): Promise<MpPayment> =>
  call<MpPayment>('POST', `/epayment/v1/payments/${encodeURIComponent(reference)}/capture`, { modificationAmount: { currency: 'EUR', value: amountCents } }, `capture-${reference}-${amountCents}`);

export const WEBHOOK_EVENTS = [
  'epayments.payment.authorized.v1', 'epayments.payment.aborted.v1', 'epayments.payment.expired.v1',
  'epayments.payment.cancelled.v1', 'epayments.payment.captured.v1', 'epayments.payment.terminated.v1',
];

/** Registers the club's webhook address; MobilePay returns its signing secret once. */
export const registerWebhook = (url: string): Promise<{ id: string; secret: string }> =>
  call<{ id: string; secret: string }>('POST', '/webhooks/v1/webhooks', { url, events: WEBHOOK_EVENTS });

export const listWebhooks = (): Promise<{ webhooks?: { id: string; url: string; events: string[] }[] }> => call('GET', '/webhooks/v1/webhooks');

/**
 * Checks a webhook's HMAC-SHA256 signature (x-ms-date, host, x-ms-content-sha256 signed with the webhook secret).
 * Returns null when no secret is configured: the webhook is then only a hint, because the state is always read back
 * from the API before anything is recorded.
 */
export function verifyWebhook(h: Headers, pathAndQuery: string, raw: string): boolean | null {
  const secret = read('MOBILEPAY_WEBHOOK_SECRET');
  if (!secret) return null;
  const date = h.get('x-ms-date') ?? '';
  const host = h.get('host') ?? '';
  const sent = h.get('x-ms-content-sha256') ?? '';
  const hash = createHash('sha256').update(raw, 'utf8').digest('base64');
  if (!date || !sent || sent !== hash) return false;
  const signature = createHmac('sha256', secret).update(`POST\n${pathAndQuery}\n${date};${host};${hash}`, 'utf8').digest('base64');
  const expected = `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`;
  const got = h.get('authorization') ?? '';
  return got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}
