import 'server-only';

/**
 * Text messages through GatewayAPI (gatewayapi.eu, an EU SMS provider), for the pitch watch. Off until GATEWAYAPI_TOKEN
 * is set in Vercel; GATEWAYAPI_URL overrides the address for tests.
 */
export const smsReady = (): boolean => !!process.env.GATEWAYAPI_TOKEN?.trim();

export async function sendSms(to: string[], text: string): Promise<{ sent: number; error?: string }> {
  const token = process.env.GATEWAYAPI_TOKEN?.trim();
  const msisdns = [...new Set(to.map((p) => p.replace(/[^0-9+]/g, '')).filter((p) => /^\+[1-9][0-9]{6,14}$/.test(p)).map((p) => Number(p.slice(1))))];
  if (!token || !msisdns.length) return { sent: 0 };
  try {
    const r = await fetch(process.env.GATEWAYAPI_URL?.trim() || 'https://gatewayapi.eu/rest/mtsms', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: 'AfroFoot', message: text.slice(0, 600), recipients: msisdns.map((msisdn) => ({ msisdn })) }),
    });
    if (!r.ok) return { sent: 0, error: `SMS HTTP ${r.status}` };
    return { sent: msisdns.length };
  } catch (e) {
    return { sent: 0, error: `SMS ${(e as Error).message}`.slice(0, 200) };
  }
}
