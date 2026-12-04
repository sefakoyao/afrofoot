import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { archiveContact, archiveModel, saveContact, saveModel, setOtherInvoiceLanguage, setOtherInvoiceStatus } from '@/app/actions/other-invoices';
import { OtherInvoiceForm } from '@/components/admin/OtherInvoiceForm';
import { ResultBanner } from '@/components/ResultBanner';
import { requireArea } from '@/lib/auth';
import { dateFormats, isolate } from '@/lib/format';
import { moneyFormat } from '@/lib/finance';
import { getSupabase } from '@/lib/supabase/server';
import { helsinkiToday } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> { return { title: (await getTranslations('oinv'))('title') }; }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const field = 'min-h-10 w-full min-w-0 rounded-control border border-line bg-raised px-3 font-normal';
const btn = 'inline-flex min-h-9 items-center rounded-full border-2 px-3 text-sm font-bold';
type Contact = { id: string; kind: string; name: string; contact_person: string | null; street: string | null; postal_code: string | null; city: string | null; country: string;
  business_id: string | null; vat_id: string | null; email: string | null; phone: string | null; language: string; notes: string | null; archived_at: string | null };
type Model = { id: string; name: string; description: string; note: string | null; unit: string; amount_cents: number; vat_percent: number; terms_days: number; archived_at: string | null };
type Invoice = { id: string; number: string; reference: string; issued_on: string; due_on: string; total_cents: number; status: string; paid_on: string | null; language: string; customer: { name: string } };

/**
 * Admin → Finance → Other invoices (migration 0085): invoices to sponsors, partners and other customers (not players),
 * the contacts they go to (businesses, associations, individuals) and saved invoice models. Tabs: Invoices, Contacts, Models.
 */
export default async function OtherInvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireArea('admin');
  const [sp, t, locale, fmt, supabase] = await Promise.all([searchParams, getTranslations('oinv'), getLocale(), dateFormats(), getSupabase()]);
  if (!supabase) return null;
  const tab = ['invoices', 'contacts', 'models'].includes(one(sp.tab)) ? one(sp.tab) : 'invoices';
  const showArchived = one(sp.archived) === '1';
  const edit = one(sp.edit);
  const [c, m, i] = await Promise.all([
    supabase.from('billing_contacts').select('id, kind, name, contact_person, street, postal_code, city, country, business_id, vat_id, email, phone, language, notes, archived_at').order('name'),
    supabase.from('invoice_models').select('id, name, description, note, unit, amount_cents, vat_percent, terms_days, archived_at').order('name'),
    supabase.from('other_invoices').select('id, number, reference, issued_on, due_on, total_cents, status, paid_on, language, customer').order('issued_on', { ascending: false }).order('number', { ascending: false }).limit(300),
  ]);
  const ready = !c.error && !m.error && !i.error;
  const contacts = (c.data ?? []) as Contact[], models = (m.data ?? []) as Model[], invoices = (i.data ?? []) as Invoice[];
  const today = helsinkiToday();
  const eur = moneyFormat(locale);
  const day = (iso: string) => fmt.date.format(new Date(`${iso}T12:00:00Z`));
  const unpaid = invoices.filter((x) => x.status === 'unpaid');
  const overdue = unpaid.filter((x) => x.due_on < today);
  const tabLink = (k: string) => (
    <a key={k} href={`/admin/finance/other?tab=${k}`} aria-current={tab === k ? 'page' : undefined} data-oinv-tab={k}
      className={`inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${tab === k ? 'border-accent bg-accent text-on-accent' : 'border-line hover:border-accent'}`}>
      {t(`tab_${k}` as 'tab_invoices')}<span className="rounded-full bg-ink-950 px-1.5 text-xs text-white">{k === 'invoices' ? invoices.length : k === 'contacts' ? contacts.filter((x) => !x.archived_at).length : models.filter((x) => !x.archived_at).length}</span></a>
  );
  const formLabels = Object.fromEntries((['contact', 'choose', 'model', 'noModel', 'issued', 'due', 'desc', 'note', 'qty', 'unit', 'price', 'vat', 'addLine', 'removeLine', 'notes', 'earlier', 'earlierHint',
    'number', 'reference', 'create', 'total', 'language', 'lang_en', 'lang_fi', 'u_pcs', 'u_h', 'u_day', 'u_month'] as const).map((k) => [k, t(`f_${k}` as 'f_contact')])) as Parameters<typeof OtherInvoiceForm>[0]['labels'];
  const statusChip: Record<string, string> = { unpaid: 'bg-ink-950 text-white', paid: 'bg-accent/20 text-pitch', cancelled: 'bg-line text-muted' };

  const contactForm = (x?: Contact) => (
    <form action={saveContact} className="grid gap-3 sm:grid-cols-2" data-contact-form={x?.id ?? 'new'}>
      {x ? <input type="hidden" name="id" value={x.id} /> : null}
      <fieldset className="grid gap-1 sm:col-span-2"><legend className="mb-1 text-sm font-semibold">{t('c_kind')}</legend>
        <div className="flex flex-wrap gap-2">{(['business', 'association', 'individual'] as const).map((k) => (
          <label key={k} className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border-2 border-line px-3 text-sm font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent/10">
            <input type="radio" name="kind" value={k} defaultChecked={(x?.kind ?? 'business') === k} className="size-4 accent-accent" />{t(`k_${k}`)}</label>))}</div>
      </fieldset>
      <label className="grid gap-1 text-sm font-semibold">{t('c_name')}<input name="name" required minLength={2} maxLength={160} defaultValue={x?.name} className={field} data-contact-name /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_person')}<input name="contact_person" maxLength={120} defaultValue={x?.contact_person ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('c_street')}<input name="street" maxLength={160} defaultValue={x?.street ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_postal')}<input name="postal_code" maxLength={20} defaultValue={x?.postal_code ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_city')}<input name="city" maxLength={80} defaultValue={x?.city ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_country')}<input name="country" required maxLength={2} defaultValue={x?.country ?? 'FI'} className={`${field} uppercase`} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_language')}
        <select name="language" defaultValue={x?.language ?? 'fi'} className={field}><option value="fi">{t('f_lang_fi')}</option><option value="en">{t('f_lang_en')}</option></select></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_businessId')}<input name="business_id" maxLength={9} placeholder="1234567-8" defaultValue={x?.business_id ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_vatId')}<input name="vat_id" maxLength={20} placeholder="FI12345678" defaultValue={x?.vat_id ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_email')}<input name="email" type="email" maxLength={200} defaultValue={x?.email ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('c_phone')}<input name="phone" type="tel" maxLength={24} placeholder="+358 40 123 4567" defaultValue={x?.phone ?? ''} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('c_notes')}<textarea name="notes" rows={2} maxLength={1000} defaultValue={x?.notes ?? ''} className={`${field} py-2`} /></label>
      <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-contact-save>{x ? t('save') : t('c_add')}</button>
    </form>
  );
  const modelForm = (x?: Model) => (
    <form action={saveModel} className="grid gap-3 sm:grid-cols-2" data-model-form={x?.id ?? 'new'}>
      {x ? <input type="hidden" name="id" value={x.id} /> : null}
      <label className="grid gap-1 text-sm font-semibold">{t('m_name')}<input name="name" required minLength={2} maxLength={120} defaultValue={x?.name ?? ''} placeholder="Sponsorship Package" className={field} data-model-name /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('m_description')}<input name="description" required minLength={2} maxLength={200} defaultValue={x?.description ?? ''} placeholder="Sponsorship Package - 2027" className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('m_note')}<input name="note" maxLength={200} defaultValue={x?.note ?? ''} placeholder="Validity 1.1.2027 – 31.12.2027" className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('m_amount')}<input name="amount" required inputMode="decimal" defaultValue={x ? (x.amount_cents / 100).toFixed(2) : ''} placeholder="2500" className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('m_vat')}<input name="vat" required inputMode="decimal" defaultValue={x ? String(x.vat_percent) : '0'} className={field} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t('f_unit')}
        <select name="unit" defaultValue={x?.unit ?? 'pcs'} className={field}>{(['pcs', 'h', 'day', 'month'] as const).map((u) => <option key={u} value={u}>{t(`f_u_${u}`)}</option>)}</select></label>
      <label className="grid gap-1 text-sm font-semibold">{t('m_terms')}<input name="terms_days" type="number" min={0} max={120} required defaultValue={x?.terms_days ?? 14} className={field} /></label>
      <button className="min-h-11 justify-self-start rounded-full bg-accent px-6 font-display font-bold text-on-accent hover:brightness-110" data-model-save>{x ? t('save') : t('m_add')}</button>
    </form>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t('lead')}</p>
      </header>
      <ResultBanner ns="oinv" result={sp.result} />
      {!ready ? <p role="alert" className="rounded-card bg-gold p-3 text-sm font-semibold text-ink-950" data-oinv-not-ready>{t('o_notReady')}</p> : null}
      <nav className="flex flex-wrap gap-2" aria-label={t('title')}>{['invoices', 'contacts', 'models'].map(tabLink)}</nav>

      {tab === 'invoices' ? (
        <>
          <section className="grid gap-3 sm:grid-cols-3" aria-label={t('summary')}>
            <p className="rounded-card border border-line bg-raised p-4"><span className="block text-sm text-muted">{t('s_unpaid')}</span><b className="font-display text-2xl">{eur(unpaid.reduce((s, x) => s + x.total_cents, 0))}</b> <span className="text-sm text-muted">({unpaid.length})</span></p>
            <p className={`rounded-card border p-4 ${overdue.length ? 'border-danger/40 bg-danger/5' : 'border-line bg-raised'}`}><span className="block text-sm text-muted">{t('s_overdue')}</span><b className="font-display text-2xl">{eur(overdue.reduce((s, x) => s + x.total_cents, 0))}</b> <span className="text-sm text-muted">({overdue.length})</span></p>
            <p className="rounded-card border border-line bg-raised p-4"><span className="block text-sm text-muted">{t('s_paidYear', { year: today.slice(0, 4) })}</span><b className="font-display text-2xl">{eur(invoices.filter((x) => x.status === 'paid' && (x.paid_on ?? '').startsWith(today.slice(0, 4))).reduce((s, x) => s + x.total_cents, 0))}</b></p>
          </section>
          <details id="new" open={invoices.length === 0 || one(sp.new) === "1" || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-oinv-new>
            <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('new')}</summary>
            {contacts.filter((x) => !x.archived_at).length ? (
              <div className="mt-4"><OtherInvoiceForm contacts={contacts.filter((x) => !x.archived_at).map((x) => ({ id: x.id, name: x.name, kind: x.kind, language: x.language }))}
                models={models.filter((x) => !x.archived_at).map((x) => ({ ...x, vat_percent: Number(x.vat_percent) }))} today={today} labels={formLabels} contactId={one(sp.contact) || undefined} /></div>
            ) : <p className="mt-3 text-sm">{t('needContact')} <Link href="/admin/finance/other?tab=contacts" className="font-semibold text-pitch underline">{t('tab_contacts')} →</Link></p>}
          </details>
          {invoices.length ? (
            <ul className="grid gap-2" data-oinv-list>
              {invoices.map((x) => (
                <li key={x.id} className={`grid gap-2 rounded-card border bg-raised p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${one(sp.made) === x.id ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`} data-oinv={x.number} data-oinv-status={x.status}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2"><b className="font-display">{x.number}</b><bdi className="font-semibold">{x.customer?.name}</bdi>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${x.status === 'unpaid' && x.due_on < today ? 'bg-danger text-white' : statusChip[x.status]}`}>{x.status === 'unpaid' && x.due_on < today ? t('st_overdue') : t(`st_${x.status}` as 'st_paid')}</span></p>
                    <p className="text-sm text-muted">{eur(x.total_cents)} · {t('issuedOn', { date: day(x.issued_on) })} · {t('dueOn', { date: day(x.due_on) })}{x.paid_on ? ` · ${t('paidOn', { date: day(x.paid_on) })}` : ''} · {t('ref')} {x.reference} </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`/admin/finance/other/${x.id}/pdf`} target="_blank" rel="noopener" className={`${btn} border-fg`} data-oinv-pdf>PDF</a>
                    <span className="inline-flex rounded-full border-2 border-line p-0.5" role="group" aria-label={t('f_language')} data-oinv-lang={x.language}>
                      {(['en', 'fi'] as const).map((l) => (
                        <form key={l} action={setOtherInvoiceLanguage}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="language" value={l} />
                          <button disabled={x.language === l} aria-pressed={x.language === l} title={t(`f_lang_${l}`)}
                            className={`min-h-8 rounded-full px-2.5 text-xs font-bold ${x.language === l ? 'bg-ink-950 text-white' : 'hover:bg-surface'}`} data-oinv-lang-set={l}>{l.toUpperCase()}</button></form>))}
                    </span>
                    {x.status === 'unpaid' ? (
                      <form action={setOtherInvoiceStatus} className="flex items-center gap-1"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value="paid" />
                        <input type="date" name="paid_on" defaultValue={today} max={today} aria-label={t('paidDate')} className="min-h-9 rounded-control border border-line bg-raised px-2 text-sm" />
                        <button className={`${btn} border-accent bg-accent text-on-accent`} data-oinv-paid>{t('markPaid')}</button></form>
                    ) : null}
                    {x.status === 'paid' ? <form action={setOtherInvoiceStatus}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value="unpaid" /><button className={`${btn} border-line`} data-oinv-unpaid>{t('markUnpaid')}</button></form> : null}
                    {x.status === 'unpaid' ? <form action={setOtherInvoiceStatus}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value="cancelled" /><button className={`${btn} border-danger text-danger`} data-oinv-cancel>{t('cancel')}</button></form> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-card border border-line bg-raised p-5 text-muted">{t('noInvoices')}</p>}
        </>
      ) : null}

      {tab === 'contacts' ? (
        <>
          <details open={contacts.length === 0 || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-contact-new>
            <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('c_add')}</summary>
            <div className="mt-4">{contactForm()}</div>
          </details>
          <p className="text-sm"><a href={`/admin/finance/other?tab=contacts${showArchived ? '' : '&archived=1'}`} className="font-semibold text-pitch underline">{showArchived ? t('hideArchived') : t('showArchived')}</a></p>
          <ul className="grid gap-2" data-contact-list>
            {contacts.filter((x) => showArchived || !x.archived_at).map((x) => (
              <li key={x.id} className="rounded-card border border-line bg-raised p-4" data-contact={x.name}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2"><bdi className="font-display font-extrabold">{x.name}</bdi><span className="rounded-full bg-surface px-2 py-0.5 text-xs font-bold">{t(`k_${x.kind}` as 'k_business')}</span>
                      {x.archived_at ? <span className="rounded-full bg-line px-2 py-0.5 text-xs font-bold">{t('archived')}</span> : null}</p>
                    <p className="text-sm text-muted">{[x.contact_person, [x.street, [x.postal_code, x.city].filter(Boolean).join(' ')].filter(Boolean).join(', '), x.business_id ? `${t('c_businessId')} ${x.business_id}` : '', x.email, x.phone].filter(Boolean).map((s) => isolate(String(s))).reduce<(string | React.ReactElement)[]>((a, s, i) => (i ? [...a, ' · ', s] : [s]), [])}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!x.archived_at ? <a href={`/admin/finance/other?tab=invoices&new=1&contact=${x.id}#new`} className={`${btn} border-accent bg-accent text-on-accent`} data-contact-invoice>{t('invoiceThis')}</a> : null}
                    <a href={`/admin/finance/other?tab=contacts&edit=${x.id}`} className={`${btn} border-fg`}>{t('edit')}</a>
                    <form action={archiveContact}><input type="hidden" name="id" value={x.id} />{x.archived_at ? <input type="hidden" name="restore" value="1" /> : null}<button className={`${btn} border-line`}>{x.archived_at ? t('restore') : t('archive')}</button></form>
                  </div>
                </div>
                {edit === x.id ? <div className="mt-4 border-t border-line pt-4">{contactForm(x)}</div> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {tab === 'models' ? (
        <>
          <details open={models.length === 0 || undefined} className="rounded-card border-2 border-accent bg-raised p-5" data-model-new>
            <summary className="cursor-pointer font-display text-xl font-extrabold">+ {t('m_add')}</summary>
            <p className="mt-1 text-sm text-muted">{t('m_lead')}</p>
            <div className="mt-4">{modelForm()}</div>
          </details>
          <p className="text-sm"><a href={`/admin/finance/other?tab=models${showArchived ? '' : '&archived=1'}`} className="font-semibold text-pitch underline">{showArchived ? t('hideArchived') : t('showArchived')}</a></p>
          <ul className="grid gap-2" data-model-list>
            {models.filter((x) => showArchived || !x.archived_at).map((x) => (
              <li key={x.id} className="rounded-card border border-line bg-raised p-4" data-model={x.name}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2"><b className="font-display font-extrabold">{x.name}</b><span className="font-semibold">{eur(x.amount_cents)}</span>
                      {x.archived_at ? <span className="rounded-full bg-line px-2 py-0.5 text-xs font-bold">{t('archived')}</span> : null}</p>
                    <p className="text-sm text-muted">{x.description}{x.note ? ` · ${x.note}` : ''} · {t('vatShort', { vat: Number(x.vat_percent) })} · {t('termsShort', { days: x.terms_days })}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`/admin/finance/other?tab=models&edit=${x.id}`} className={`${btn} border-fg`}>{t('edit')}</a>
                    <form action={archiveModel}><input type="hidden" name="id" value={x.id} />{x.archived_at ? <input type="hidden" name="restore" value="1" /> : null}<button className={`${btn} border-line`}>{x.archived_at ? t('restore') : t('archive')}</button></form>
                  </div>
                </div>
                {edit === x.id ? <div className="mt-4 border-t border-line pt-4">{modelForm(x)}</div> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
