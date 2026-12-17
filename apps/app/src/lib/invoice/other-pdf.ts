import 'server-only';
import fontkit from '@pdf-lib/fontkit';
import bwipjs from 'bwip-js/node';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import { FONT_BOLD, FONT_REGULAR, LOGO_PNG } from './assets';
import { finnishBarcode, formatIban, formatReference } from './barcode';
import type { Billing } from './pdf';
import { drawQr, epcPayload } from './epcqr';

/**
 * An invoice to a sponsor, partner or other customer (Admin → Finance → Other invoices, migration 0085) as a one-page A4
 * PDF: the club's logo with its own name and business ID, the customer under "Bill to", the invoice details, lines (with a
 * second line such as a validity period) and totals, and the Finnish bank transfer slip with reference and bank barcode.
 * In English or Finnish (the customer's language).
 */
export interface OtherInvoicePdf {
  number: string; reference: string; issuedOn: string; dueOn: string; status: string; paidOn: string | null; language: 'en' | 'fi';
  customer: { name: string; contact_person?: string; street?: string; postal_code?: string; city?: string; country?: string; business_id?: string; vat_id?: string };
  lines: { description: string; note: string | null; quantity: number; unit: string; unitPriceCents: number; vatPercent: number }[];
  contactPerson: string;
}

const L = {
  en: { title: 'INVOICE', billTo: 'BILL TO', businessId: 'Business ID', vatId: 'VAT ID', number: 'Invoice number:', date: 'Invoice date:', terms: 'Payment terms:', days: 'days',
    due: 'Due date:', interest: 'Late payment interest:', ref: 'Viitenumero (Finland):', desc: 'Description', dateCol: 'Date', qty: 'Qty', unit: 'Unit', price: 'Unit price', vat: 'VAT %', total: 'Total',
    net: 'Total excl. VAT', vatRow: 'VAT', due2: 'Total amount due', paid: 'PAID', cancelled: 'CANCELLED', company: 'Company', address: 'Address', companyNo: 'Company number', tel: 'Tel.', email: 'E-mail',
    acct: "Recipient's\naccount\nnumber", recipient: 'Recipient', payer: "Payer's name\nand address", questions: 'Questions about this invoice:', payHint: ['Pay by bank transfer with the', 'reference number below.'], qrPay: ['Scan with your', 'banking app:', 'all payment details.'],
    sign: 'Signature', refNo: 'Ref. No.', from: 'From account\nno.', dueDate: 'Due Date', totalSlip: 'Total',
    legal: ['The payment will be cleared for the recipient in accordance with the', 'General terms for payment transmission and only on the basis of the', 'account number given by the payer.'] },
  fi: { title: 'LASKU', billTo: 'LASKUTETAAN', businessId: 'Y-tunnus', vatId: 'ALV-tunnus', number: 'Laskun numero:', date: 'Laskun päivämäärä:', terms: 'Maksuehto:', days: 'päivää',
    due: 'Eräpäivä:', interest: 'Viivästyskorko:', ref: 'Viitenumero:', desc: 'Kuvaus', dateCol: 'Päivä', qty: 'Määrä', unit: 'Yksikkö', price: 'À-hinta', vat: 'Alv %', total: 'Yhteensä',
    net: 'Yhteensä (alv 0 %)', vatRow: 'Alv', due2: 'Maksettava yhteensä', paid: 'MAKSETTU', cancelled: 'MITÄTÖITY', company: 'Yritys', address: 'Osoite', companyNo: 'Y-tunnus', tel: 'Puh.', email: 'Sähköposti',
    acct: 'Saajan\ntilinumero', recipient: 'Saaja', payer: 'Maksajan\nnimi ja\nosoite', questions: 'Kysyttävää laskusta:', payHint: ['Maksa pankkisiirrolla alla', 'olevalla viitenumerolla.'], qrPay: ['Skannaa', 'pankkisovelluksella:', 'kaikki maksutiedot.'],
    sign: 'Allekirjoitus', refNo: 'Viitenro', from: 'Tililtä nro', dueDate: 'Eräpäivä', totalSlip: 'Euro',
    legal: ['Maksu välitetään saajalle maksujenvälityksen ehtojen mukaisesti ja vain', 'maksajan ilmoittaman tilinumeron perusteella.'] },
} as const;

const W = 595.28, H = 841.89;
const INK = rgb(0.08, 0.08, 0.08), GREY = rgb(0.86, 0.86, 0.86), MUTED = rgb(0.35, 0.35, 0.35), GREEN = rgb(0.16, 0.54, 0.11), RED = rgb(0.75, 0.1, 0.1);
const unitFi: Record<string, string> = { pcs: 'kpl', h: 'h', month: 'kk', day: 'pv' };

export async function renderOtherInvoicePdf(billing: Billing, inv: OtherInvoicePdf): Promise<Uint8Array> {
  const t = L[inv.language];
  const fiNum = inv.language === 'fi';
  const eur = (c: number) => fiNum ? `${(c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €` : `€${(c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const num = (n: number) => fiNum ? n.toFixed(2).replace('.', ',') : n.toFixed(2);
  const fi = (iso: string | null) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${t.title} ${inv.number}`); doc.setAuthor(billing.legal_name || 'Afro Foot Club'); doc.setCreator('Afro Foot Club');
  const regular = await doc.embedFont(Buffer.from(FONT_REGULAR, 'base64'), { subset: true });
  const bold = await doc.embedFont(Buffer.from(FONT_BOLD, 'base64'), { subset: true });
  const logo = await doc.embedPng(Buffer.from(LOGO_PNG, 'base64'));
  const page = doc.addPage([W, H]);
  const text = (s: string, x: number, top: number, size = 8.5, font: PDFFont = regular, o: { align?: 'left' | 'right' | 'center'; color?: ReturnType<typeof rgb> } = {}) => {
    const clean = s.replace(/[\r\n\t]+/g, ' '); const w = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, { x: x + (o.align === 'right' ? -w : o.align === 'center' ? -w / 2 : 0), y: H - top - size, size, font, color: o.color ?? INK });
  };
  const line = (x1: number, t1: number, x2: number, t2: number, o: { width?: number; dash?: boolean } = {}) =>
    page.drawLine({ start: { x: x1, y: H - t1 }, end: { x: x2, y: H - t2 }, thickness: o.width ?? 0.6, color: INK, dashArray: o.dash ? [3, 2] : undefined });
  const fit = (s: string, font: PDFFont, size: number, max: number) => { let x = s; while (x.length > 1 && font.widthOfTextAtSize(x, size) > max) x = x.slice(0, -1); return x === s ? s : `${x.slice(0, -1)}…`; };
  const c = inv.customer;
  const postal = [c.postal_code, c.city].filter(Boolean).join(' ');

  // sender: the club's logo with its own name, so it is not read as the customer's
  page.drawImage(logo, { x: 40, y: H - 40 - 50, width: 35.4, height: 50 });
  text(billing.legal_name, 84, 50, 11, bold);
  text([billing.street, billing.postal_city].filter(Boolean).join(', '), 84, 65, 8, regular, { color: MUTED });
  if (billing.business_id) text(`${t.businessId}: ${billing.business_id}`, 84, 77, 8, regular, { color: MUTED });
  // customer
  text(t.billTo, 40, 120, 7.5, bold, { color: MUTED });
  const who: [string, PDFFont][] = [[c.name, bold], ...[c.contact_person, c.street, postal, c.country && c.country !== 'FI' ? c.country : ''].filter((x): x is string => !!x).map((x) => [x, regular] as [string, PDFFont])];
  who.forEach(([s, f], i) => text(fit(s, f, 9, 250), 40, 133 + i * 12, 9, f));
  const ids = [c.business_id ? `${t.businessId}: ${c.business_id}` : '', c.vat_id ? `${t.vatId}: ${c.vat_id}` : ''].filter(Boolean).join('   ');
  if (ids) text(ids, 40, 137 + who.length * 12, 7.5, regular, { color: MUTED });
  // details
  text(t.title, 331, 52, 16, bold); text('1/1', 570, 54, 8.5, regular, { align: 'right' });
  const terms = Math.max(0, Math.round((Date.parse(`${inv.dueOn}T12:00:00Z`) - Date.parse(`${inv.issuedOn}T12:00:00Z`)) / 86_400_000));
  ([[t.number, inv.number], [t.date, fi(inv.issuedOn)], [t.terms, `${terms} ${t.days}`], [t.due, fi(inv.dueOn)],
    [t.interest, `${(billing.late_interest || '8.00').replace('.', fiNum ? ',' : '.')} %`], [t.ref, formatReference(inv.reference)]] as [string, string][])
    .forEach(([k, v], i) => { text(k, 331, 82 + i * 16.6, 8.5, bold); text(v, 485, 82 + i * 16.6, 8.5); });
  if (inv.status === 'paid') text(`${t.paid}${inv.paidOn ? ` ${fi(inv.paidOn)}` : ''}`, 570, 196, 11, bold, { align: 'right', color: GREEN });
  if (inv.status === 'cancelled') text(t.cancelled, 570, 196, 11, bold, { align: 'right', color: RED });
  // lines
  page.drawRectangle({ x: 29, y: H - 250, width: 541, height: 21, color: GREY });
  const C = { desc: 32, date: 260, qty: 305, unit: 345, price: 442, vat: 506, total: 566 };
  text(t.desc, C.desc, 235, 8.5, bold);
  ([['date', t.dateCol], ['qty', t.qty], ['unit', t.unit], ['price', t.price], ['vat', t.vat], ['total', t.total]] as const).forEach(([k, l]) => text(l, C[k], 235, 8.5, bold, { align: 'right' }));
  let net = 0, vatSum = 0, top = 258;
  for (const l of inv.lines.slice(0, 12)) {
    const sum = Math.round(l.quantity * l.unitPriceCents), vat = Math.round(sum * l.vatPercent / 100); net += sum; vatSum += vat;
    text(fit(l.description, regular, 8.5, 200), C.desc, top); text(fi(inv.issuedOn), C.date, top, 8.5, regular, { align: 'right' });
    text(num(l.quantity), C.qty, top, 8.5, regular, { align: 'right' }); text(fiNum ? unitFi[l.unit] ?? l.unit : l.unit, C.unit, top, 8.5, regular, { align: 'right' });
    text(eur(l.unitPriceCents), C.price, top, 8.5, regular, { align: 'right' }); text(`${num(l.vatPercent)} %`, C.vat, top, 8.5, regular, { align: 'right' });
    text(eur(sum + vat), C.total, top, 8.5, regular, { align: 'right' });
    if (l.note) { text(fit(l.note, regular, 8, 220), C.desc, top + 12, 8, regular, { color: MUTED }); top += 12; }
    top += 14;
  }
  const tTop = Math.min(top + 14, 430), total = net + vatSum;
  const rates = [...new Set(inv.lines.map((l) => l.vatPercent))];
  const vatLabel = rates.length === 1 ? `${t.vatRow} ${num(rates[0]!)} %` : t.vatRow;
  // left edge of the totals block: measured, so a long label (Finnish) never runs into its amount
  const tx = Math.min(418, 566 - 14 - Math.max(...([[t.net, eur(net), 8], [vatLabel, eur(vatSum), 8], [t.due2, eur(total), 10]] as const).map(([a, b, z]) => bold.widthOfTextAtSize(a, z) + bold.widthOfTextAtSize(b, z))));
  text(t.net, tx, tTop, 8, bold); text(eur(net), 566, tTop, 8, bold, { align: 'right' });
  text(vatLabel, tx, tTop + 12, 8, bold); text(eur(vatSum), 566, tTop + 12, 8, bold, { align: 'right' });
  line(tx - 3, tTop + 25, 570, tTop + 25); text(t.due2, tx, tTop + 30, 10, bold); text(eur(total), 566, tTop + 30, 10, bold, { align: 'right' });
  // the club
  line(29, 499, 570, 499);
  ([[t.company, billing.legal_name, t.tel, billing.phone], [t.address, [billing.street, billing.postal_city].filter(Boolean).join(', '), t.email, billing.email],
    [t.companyNo, billing.business_id, 'www', billing.website.replace(/^https?:\/\//, '')]] as [string, string, string, string][])
    .forEach(([k1, v1, k2, v2], i) => { text(k1, 29, 507 + i * 14, 6.5); text(fit(v1, regular, 6.5, 220), 158, 507 + i * 14, 6.5); text(k2, 389, 507 + i * 14, 6.5); text(v2, 435, 507 + i * 14, 6.5); });
  // bank transfer slip
  line(29, 551, 570, 551, { dash: true, width: 0.9 }); line(85, 551, 85, 773); line(346, 551, 346, 773);
  const label = (s: string, at: number) => s.split('\n').forEach((x, i) => text(x, 82, at + i * 7.5, 6.5, regular, { align: 'right' }));
  label(t.acct, 555);
  text('IBAN', 89, 556, 7); text(billing.iban ? formatIban(billing.iban) : '–', 89, 568, 9);
  text('SWIFT/BIC', 350, 556, 7); text(billing.bic || '–', 350, 568, 9);
  line(29, 599, 570, 599); label(t.recipient, 603);
  [billing.legal_name, billing.street, billing.postal_city].filter(Boolean).forEach((s, i) => text(fit(s, regular, 9, 250), 89, 604 + i * 13, 9));
  line(29, 647, 346, 647); label(t.payer, 651);
  [c.name, c.street, postal].filter((x): x is string => !!x).forEach((s, i) => text(fit(s, regular, 9, 250), 89, 652 + i * 13, 9));
  // the empty box of the slip: the payment QR code of an unpaid invoice (EPC, release 0.118.1), then who to ask
  const pay = inv.status === 'unpaid' ? epcPayload({ name: billing.legal_name, iban: billing.iban, bic: billing.bic, amountCents: total, reference: inv.reference, dueOn: inv.dueOn }) : null;
  if (pay) {
    drawQr(page, pay, 350, 602, 104, rgb(0, 0, 0), rgb(1, 1, 1));
    t.qrPay.forEach((s, i) => text(s, 458, 608 + i * 10, 7.5, i < 2 ? bold : regular));
    text(t.questions, 458, 650, 6.5, bold);
    [inv.contactPerson, billing.phone, billing.email].filter(Boolean).forEach((s, i) => text(fit(s, regular, 6.5, 108), 458, 660 + i * 8, 6.5));
  } else {
    text(t.questions, 352, 612, 7.5, bold);
    [inv.contactPerson, billing.phone, billing.email].filter(Boolean).forEach((s, i) => text(s, 352, 624 + i * 10, 7.5));
    t.payHint.forEach((s, i) => text(s, 352, 664 + i * 9, 7, regular, { color: MUTED }));
  }
  line(346, 725, 570, 725); label(t.sign, 728); line(89, 737, 340, 737);
  text(t.refNo, 349, 729, 6.5); line(389, 725, 389, 749); text(formatReference(inv.reference), 393, 733, 9);
  line(29, 749, 570, 749); label(t.from, 752);
  text(t.dueDate, 349, 752, 6.5); line(389, 749, 389, 773); text(fi(inv.dueOn), 393, 757, 9);
  line(472, 749, 472, 773); text(t.totalSlip, 475, 752, 6.5); text(eur(total), 566, 757, 9, regular, { align: 'right' });
  line(29, 773, 570, 773);
  const code = inv.status === 'unpaid' ? finnishBarcode(billing.iban, total, inv.reference, inv.dueOn) : null;
  if (code) {
    text(code, 194, 776, 7.5, regular, { align: 'center' });
    const png = await bwipjs.toBuffer({ bcid: 'code128', text: code, scale: 3, height: 14, includetext: false, paddingwidth: 10 });
    page.drawImage(await doc.embedPng(png), { x: 194 - 156, y: H - 787 - 34, width: 312, height: 34 });
  }
  t.legal.forEach((s, i) => text(s, 371, 783 + i * 8, 6));
  return doc.save();
}
