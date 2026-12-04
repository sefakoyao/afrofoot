import { getTranslations } from 'next-intl/server';
import { SiteNav, type NavGroup } from './SiteNav';

// Main menu: four groups (Teams, Matches, Club, Join us). Each entry is [href, label key, description key, icon];
// each group ends with a green call to action [href, label key].
const GROUPS = [
  ['teams', 'mn_teams', [['/team', 'au_m', 'md_men', 'men'], ['/women', 'au_w', 'md_women', 'women'], ['/juniors', 'au_j', 'md_juniors', 'juniors']], ['/join#tryout', 'btn_tr']],
  ['matches', 'mn_matches', [['/calendar', 'n_cal', 'md_cal', 'calendar'], ['/#standings', 'mi_results', 'md_res', 'standings']], ['/join', 'join']],
  ['club', 'mn_club', [['/news', 'n_news', 'md_news', 'news'], ['/staff', 'n_staff', 'md_staff', 'people'], ['/sponsors', 'mi_sp', 'md_sp', 'partner'], ['/contact', 'n_contact', 'md_contact', 'mail']], ['/sponsors#enquiry', 'partner']],
  ['join', 'mn_join', [['/join', 'au_join', 'md_join', 'join'], ['/join#tryout', 'mi_try', 'md_try', 'ball'], ['/membership#fees', 'mi_fees', 'md_fees', 'card'], ['/membership#invoice', 'mi_pay', 'md_pay', 'invoice']], ['/membership', 'tile2b']],
] as const;

// The member app is not live yet. Set NEXT_PUBLIC_APP_URL (for example https://app.afrofoot.club) to show the Sign in button.
const APP_URL = process.env.NEXT_PUBLIC_APP_URL;

export async function Header() {
  const [t, tn] = await Promise.all([getTranslations('site'), getTranslations('nav')]);
  const groups: NavGroup[] = GROUPS.map(([id, label, items, [ctaHref, ctaLabel]]) => ({
    id, label: t(label), items: items.map(([href, l, d, icon]) => ({ href, label: t(l), desc: t(d), icon })), cta: { href: ctaHref, label: t(ctaLabel) },
  }));
  return (
    <header className="sticky top-0 z-40">
      <SiteNav groups={groups} appUrl={APP_URL}
        labels={{ menu: t('mn_menu'), close: t('mn_close'), home: t('mn_home'), signin: t('signin'), language: tn('language') }} />
    </header>
  );
}
