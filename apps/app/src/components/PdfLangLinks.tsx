import { getTranslations } from 'next-intl/server';

/** "EN · FI": the same invoice PDF in English or Finnish (the route reads ?lang=). */
export async function PdfLangLinks({ href, className = '' }: { href: string; className?: string }) {
  const t = await getTranslations('inv');
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${className}`} data-pdf-lang>
      {(['en', 'fi'] as const).map((l, i) => (
        <span key={l} className="inline-flex items-center gap-1">{i ? <span aria-hidden="true">·</span> : null}
          <a href={`${href}${href.includes('?') ? '&' : '?'}lang=${l}`} target="_blank" rel="noopener" hrefLang={l} aria-label={t(`pdf_${l}`)} title={t(`pdf_${l}`)}
            className="font-semibold text-pitch underline underline-offset-2" data-pdf-lang-link={l}>{l.toUpperCase()}</a></span>
      ))}
    </span>
  );
}
