import { getTranslations } from 'next-intl/server';

/**
 * The cancel button of a training, game or event with a question first: cancelling emails everyone expected (migration
 * 0112). Goes inside the <form> of the cancel action. A <details>, so it also works before the page's scripts load.
 */
export async function CancelConfirm({ label, startsAt, summaryClass }: { label: string; startsAt: string; summaryClass: string }) {
  const t = await getTranslations('events');
  return (
    <details data-cancel-confirm>
      <summary className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${summaryClass}`}>{label}</summary>
      <div className="mt-2 grid max-w-md gap-3 rounded-card border border-danger/40 bg-raised p-4 text-start">
        <p className="text-sm">{Date.parse(startsAt) > Date.now() ? t('cancelAsk') : t('cancelAskPast')}</p>
        <button className="min-h-11 justify-self-start rounded-full bg-danger px-5 font-bold text-white hover:brightness-110" data-cancel-yes>{t('cancelYes')}</button>
      </div>
    </details>
  );
}
