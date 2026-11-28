import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LOCALES, LOCALE_LABELS } from '@afrofoot/i18n';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('content'))('pvTitle') }; }

/** Admin → Website → Preview pages (migration 0080): website pages that are not public yet, opened in preview mode. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [t, sp] = await Promise.all([getTranslations('content'), searchParams]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('pvTitle')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('pvLead')}</p>
      </header>
      <ResultBanner ns="content" result={sp.result} />
      <section className="grid gap-4 rounded-card border-2 border-gold bg-raised p-5 sm:p-6" data-preview-page="juniors">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold">{t('pvJuniors')}</h2>
            <p className="mt-1 text-sm text-muted">{t('pvJuniorsLead')}</p>
          </div>
          <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-black">{t('pvNotPublic')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {LOCALES.map((l) => (
            <a key={l} href={`/admin/content/preview/open?lang=${l}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-display font-bold text-on-accent hover:brightness-110" data-preview-open={l}>
              {t('pvOpen', { lang: LOCALE_LABELS[l].native })} ↗
            </a>
          ))}
        </div>
        <p className="text-xs text-muted">{t('pvHint')}</p>
      </section>
    </div>
  );
}
