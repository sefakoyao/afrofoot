import { getTranslations } from 'next-intl/server';
import { canPublish } from '@/lib/auth';
import { TEXT_PAGES } from '@/lib/site-texts';

/**
 * "Edit the website" on the home page of the communications people (0.149.0): one button for every page of the website, straight
 * to its texts, and the news and suggestions. Nobody else sees it; the pages themselves check the right again.
 */
export async function EditWebsite() {
  if (!(await canPublish())) return null;
  const [t, tx] = await Promise.all([getTranslations('content'), getTranslations('txt')]);
  const more = 'inline-flex min-h-11 items-center rounded-full border border-line bg-raised px-4 text-sm font-bold hover:border-accent';
  return (
    <section aria-labelledby="edit-website" className="grid gap-3 rounded-card border-2 border-accent bg-raised p-4 md:p-5" data-edit-website>
      <div>
        <h2 id="edit-website" className="font-display text-xl font-extrabold">{t('editTitle')}</h2>
        <p className="mt-0.5 text-muted">{t('editLead')}</p>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {TEXT_PAGES.map((p) => (
          <li key={p} className="grid">
            <a href={`/content/texts?page=${p}`} data-edit-page={p}
              className="flex min-h-12 items-center rounded-control bg-accent/15 px-3 py-2 font-display font-bold leading-tight hover:bg-gold hover:text-ink-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{tx(`p_${p}`)}</a>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <a href="/content/news" className={more}>{t('editNews')}</a>
        <a href="/content" className={more}>{t('editSuggestions')}</a>
      </div>
    </section>
  );
}
