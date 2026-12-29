import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { CLUB_EMAIL, encodeEmail } from '@afrofoot/ui/email';
import { FifaBadge } from '@afrofoot/ui/fifa-badge';
import { ProtectedEmail } from '@afrofoot/ui/protected-email';
import { CRAFTED_BY, releaseLabel, yearNow } from '@afrofoot/ui/release';
import { SocialIcon } from '@/components/SocialIcon';
import { Link } from '@/i18n/routing';
import { SOCIAL_LINKS, socialName } from '@/lib/seo';

// The footer lists every page, so nothing is more than one click away even though the header groups them.
const LINKS = [['/team', 'au_m'], ['/women', 'au_w'], ['/juniors', 'au_j'], ['/juniors/girls', 'jr_gi_tag'], ['/calendar', 'n_cal'], ['/news', 'n_news'], ['/sponsors', 'n_sp'], ['/join', 'n_join'], ['/membership', 'n_mem'], ['/contact', 'n_contact']] as const;

export async function Footer() {
  const t = await getTranslations('site');
  return (
    <footer className="mt-16 border-t-4 border-accent bg-black text-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        {/* the club's slogan, from the homepage headline's own texts, so the two never differ */}
        <p className="font-display text-xl font-extrabold text-accent" data-footer-slogan>{t('h1a')} {t('h1b')} {t('h1c')}</p>
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          <div className="grid content-start gap-3.5">
            <div className="flex items-center gap-3">
              <Image src="/afc-logo.png" alt="" width={34} height={48} />
              <p className="font-display text-lg font-extrabold">Afro Foot Club ry</p>
            </div>
            <p><FifaBadge label={t('fifa_id')} tone="dark" /></p>
          </div>
          <div>
            <h4 className="font-display font-bold text-accent">{t('ft_c')}</h4>
            <p className="mt-2 text-white/80"><ProtectedEmail code={encodeEmail(CLUB_EMAIL)} fallback={t('mail_js')} className="hover:text-accent" /><br /><a href="tel:+358504773030" className="hover:text-accent" dir="ltr">+358 50 477 3030</a></p>
            {SOCIAL_LINKS.length ? (
              <p className="mt-3 flex flex-wrap gap-2" data-social-links>
                {SOCIAL_LINKS.map((u) => (
                  <a key={u} href={u} target="_blank" rel="noopener me" aria-label={socialName(u)} title={socialName(u)}
                    className="grid size-11 place-items-center rounded-full border border-white/30 text-white hover:border-accent hover:bg-accent hover:text-on-accent"><SocialIcon name={socialName(u)} /></a>
                ))}
              </p>
            ) : null}
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-4 gap-y-1">
            {LINKS.map(([href, k]) => <Link key={href} href={href} className="text-white/80 hover:text-accent">{t(k)}</Link>)}
          </nav>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-sm text-white/60">
          <p className="flex flex-wrap gap-x-2" data-copyright>
            <span>{t('ft_rights', { year: yearNow() })}</span><span aria-hidden="true">·</span><span>{t('ft_crafted', { company: CRAFTED_BY })}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/privacy" className="text-white/80 underline-offset-2 hover:text-accent hover:underline" data-privacy-link>{t('ft_priv')}</Link>
            {releaseLabel() ? <span dir="ltr" className="tabular-nums" data-release>{t('ft_version')} {releaseLabel()}</span> : null}
          </p>
        </div>
      </div>
    </footer>
  );
}
