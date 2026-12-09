import { getTranslations } from 'next-intl/server';

const KEYS = { off: 'mpOff', error: 'mpError', paid: 'mpPaid', cancelled: 'mpCancelled' } as const;

/** One line after a MobilePay attempt sent the player back (?mp=…): not available, failed, already paid, cancelled. */
export async function MpNotice({ code }: { code: unknown }) {
  if (typeof code !== 'string' || !(code in KEYS)) return null;
  const t = await getTranslations('me');
  const tone = code === 'paid' ? 'border-accent/50' : 'border-danger/40 bg-danger/5';
  return <p role="status" data-mp-notice={code} className={`rounded-card border-2 p-4 ${tone}`}>{t(KEYS[code as keyof typeof KEYS])}</p>;
}
