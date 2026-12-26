import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { AppShell, type NavItem } from '@/components/AppShell';
import { requireArea } from '@/lib/auth';
import { newRequestCount } from '@/lib/requests';
import { getSupabase } from '@/lib/supabase/server';

export default async function Layout({ children }: { children: ReactNode }) {
  const member = await requireArea('admin');
  const [t, tf, tm, tc, supabase] = await Promise.all([getTranslations('admin'), getTranslations('fed'), getTranslations('fin'), getTranslations('content'), getSupabase()]);
  const pending = supabase ? (await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending')).count ?? 0 : 0;
  const toCountersign = supabase ? (await supabase.from('player_contracts').select('id', { count: 'exact', head: true }).eq('status', 'player_signed')).count ?? 0 : 0;
  const requests = supabase ? await newRequestCount(supabase) : 0;
  // new families on the juniors page (migration 0107); none before that migration
  const juniors = supabase ? (await supabase.from('junior_interest').select('id', { count: 'exact', head: true }).eq('status', 'new')).count ?? 0 : 0;
  const tji = await getTranslations('jri');
  const newSuggestions = supabase ? (await supabase.from('article_suggestions').select('id', { count: 'exact', head: true }).eq('status', 'new')).count ?? 0 : 0;
  // pairs of accounts sharing an email or phone (migration 0065: Merge accounts)
  const duplicates = supabase ? ((await supabase.rpc('duplicate_accounts')).data as unknown[] | null)?.length ?? 0 : 0;
  const tg = await getTranslations('merge');
  const tbd = await getTranslations('bday');
  const tacc = await getTranslations('acc');
  const tp = await getTranslations('perm');
  const tpl = await getTranslations('places');
  const shirtRequests = supabase ? (await supabase.from('jersey_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')).count ?? 0 : 0;
  // grouped sections that open and close (components/AreaNav): only the section holding the current page is open
  const people = t('navGroupPeople'), teamsGroup = t('navGroupTeams'), club = t('navGroupClub'), finance = tm('navGroup');
  const tsq = await getTranslations('squad');
  const tpw = await getTranslations('pitch');
  const ttr = await getTranslations('train');
  const nav: NavItem[] = [
    { href: '/admin', label: t('navOverview'), icon: 'home' },
    { href: '/admin/requests', label: t('navRequests'), badge: requests, group: people, icon: 'inbox', groupIcon: 'users' },
    { href: '/admin/members', label: t('navMembers'), badge: pending, group: people, exact: true, icon: 'users' },
    { href: '/admin/members/invites', label: tacc('nav'), group: people, icon: 'link' },
    { href: '/admin/signin-help', label: t('navSigninHelp'), group: people, icon: 'key' },
    { href: '/admin/members/permissions', label: tp('nav'), group: people, icon: 'team' },
    { href: '/admin/members/merge', label: tg('navMerge'), badge: duplicates, group: people, icon: 'merge' },
    { href: '/admin/members/players', label: tg('navPlayerRecords'), group: people, icon: 'users' },
    { href: '/admin/palloliitto', label: tf('nav'), group: people, icon: 'link' },
    { href: '/admin/juniors', label: tji('nav'), badge: juniors, group: people, icon: 'star' },
    { href: '/admin/birthdays', label: tbd('adminTitle'), group: people, icon: 'cake' },
    { href: '/admin/contracts', label: t('navContracts'), badge: toCountersign, group: people, icon: 'contract' },
    { href: '/admin/teams', label: t('navTeams'), group: teamsGroup, icon: 'team', groupIcon: 'ball' },
    { href: '/admin/events', label: t('navEvents'), group: teamsGroup, icon: 'calendar' },
    { href: '/admin/training', label: ttr('nav'), group: teamsGroup, icon: 'whistle' },
    { href: '/admin/squad', label: tsq('nav'), group: teamsGroup, icon: 'lineup' },
    { href: '/admin/places', label: tpl('nav'), group: teamsGroup, icon: 'pin' },
    { href: '/admin/pitches', label: tpw('nav'), group: teamsGroup, icon: 'calendar' },
    { href: '/admin/shirts', label: t('navShirts'), badge: shirtRequests, group: teamsGroup, icon: 'shirt' },
    { href: '/admin/opponents', label: t('navOpponents'), group: teamsGroup, icon: 'versus' },
    { href: '/admin/tasks', label: t('navTasks'), group: teamsGroup, icon: 'tasks' },
    { href: '/admin/content', label: tc('navSuggestions'), badge: newSuggestions, group: tc('navGroup'), exact: true, icon: 'star', groupIcon: 'star' },
    { href: '/admin/content/news', label: tc('navNews'), group: tc('navGroup'), icon: 'list' },
    { href: '/admin/content/texts', label: tc('navTexts'), group: tc('navGroup'), icon: 'list' },
    { href: '/admin/content/poster', label: tc('navPoster'), group: tc('navGroup'), icon: 'image' },
    { href: '/admin/content/announce', label: tc('navAnnounce'), group: tc('navGroup'), icon: 'user' },
    { href: '/admin/content/media', label: tc('navMedia'), group: tc('navGroup'), icon: 'image' },
    { href: '/admin/content/social', label: tc('navSocial'), group: tc('navGroup'), icon: 'share' },
    { href: '/admin/content/preview', label: tc('navPreview'), group: tc('navGroup'), icon: 'image' },
    { href: '/admin/content/staff', label: tc('navStaff'), group: tc('navGroup'), icon: 'team' },
    { href: '/admin/content/awards', label: tc('navAwards'), group: tc('navGroup'), icon: 'trophy' },
    { href: '/admin/content/sponsors', label: tc('navSponsors'), group: tc('navGroup'), icon: 'handshake' },
    { href: '/admin/finance', label: tm('navOverview'), group: finance, exact: true, icon: 'chart', groupIcon: 'euro' },
    { href: '/admin/finance/balances', label: tm('navBalances'), group: finance, icon: 'scale' },
    { href: '/admin/invoices', label: t('navInvoices'), group: finance, icon: 'receipt' },
    { href: '/admin/finance/other', label: tm('navOther'), group: finance, icon: 'contract' },
    { href: '/admin/finance/expenses', label: tm('navExpenses'), group: finance, icon: 'coins' },
    { href: '/admin/finance/past', label: tm('navPast'), group: finance, icon: 'history' },
    { href: '/admin/quiz', label: t('navQuiz'), group: club, icon: 'quiz', groupIcon: 'star' },
    { href: '/admin/audit', label: t('navAudit'), group: club, icon: 'list' },
  ];
  const tbar = await getTranslations('nav');
  return (
    <AppShell area="admin" member={member} nav={nav} tabs={[
      { href: '/admin', label: tbar('barHome'), icon: 'home', exact: true },
      { href: '/admin/members', label: tbar('barPeople'), icon: 'users', badge: pending, exact: true },
      { href: '/admin/events', label: tbar('barEvents'), icon: 'calendar' },
      { href: '/admin/finance', label: tbar('barMoney'), icon: 'euro' },
    ]}>{children}</AppShell>
  );
}
