import 'server-only';
import fontkit from '@pdf-lib/fontkit';
import bwipjs from 'bwip-js/node';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { FONT_BOLD, FONT_REGULAR, LOGO_PNG } from './assets';
import { finnishBarcode, formatIban, formatReference } from './barcode';
import { drawQr, epcPayload } from './epcqr';

/**
 * Membership invoice as a one-page A4 PDF, laid out like the club's existing invoices: logo and payer, invoice details,
 * lines and totals, and the Finnish bank transfer slip (tilisiirto) with reference number and bank barcode.
 * Addition: a QR code and link to the player's own page, where the invoice status is shown.
 */

export interface Billing {
  legal_name: string; street: string; postal_city: string; business_id: string; iban: string; bic: string; bank: string;
  email: string; phone: string; website: string; payment_terms_days: number; late_interest: string;
}
export interface InvoiceData {
  number: string; reference: string; issuedOn: string; dueOn: string | null; amountCents: number; /** 0056: received so far */ paidCents: number; status: string; paidAt: string | null;
  lines: { description: string; date: string | null; quantity: number; unit: string; unitPriceCents: number; vatPercent: number }[];
  payer: { name: string; street?: string | null; postalCity?: string | null };
  playerUrl: string;
}

const W = 595.28, H = 841.89;
const INK = rgb(0.08, 0.08, 0.08), GREY = rgb(0.86, 0.86, 0.86), MUTED = rgb(0.35, 0.35, 0.35), GREEN = rgb(0.16, 0.54, 0.11);
export type InvoiceLang = 'en' | 'fi';
const P = {
  en: { title: 'INVOICE', number: 'Invoice number:', date: 'Invoice date:', terms: 'Payment terms:', days: 'days', due: 'Due date:', interest: 'Late payment interest:', ref: 'Viitenumero (Finland):',
    paid: 'PAID', cancelled: 'CANCELLED', desc: 'Description', dateCol: 'Date', qty: 'Qty', unit: 'Unit', price: 'Unit price', vat: 'VAT %', total: 'Total', net: 'Total excl. VAT', vatRow: 'VAT',
    invTotal: 'Invoice total', paidSoFar: 'Paid so far', stillDue: 'Amount still due', due2: 'Total amount due', company: 'Company', address: 'Address', companyNo: 'Company number', tel: 'Tel.', email: 'E-mail',
    acct: "Recipient's\naccount\nnumber", recipient: 'Recipient', payer: "Payer's name\nand address", status: 'Your invoices and payment status:', payHint: ['Pay by bank transfer with the', 'reference number below.'], qrPay: ['Scan with your', 'banking app:', 'all payment details.'], qrStatus: 'Your invoices:',
    sign: 'Signature', refNo: 'Ref. No.', from: 'From account\nno.', dueDate: 'Due Date', totalSlip: 'Total',
    legal: ['The payment will be cleared for the recipient in accordance with the', 'General terms for payment transmission and only on the basis of the', 'account number given by the payer.'] },
  fi: { title: 'LASKU', number: 'Laskun numero:', date: 'Laskun päivämäärä:', terms: 'Maksuehto:', days: 'päivää', due: 'Eräpäivä:', interest: 'Viivästyskorko:', ref: 'Viitenumero:',
    paid: 'MAKSETTU', cancelled: 'MITÄTÖITY', desc: 'Kuvaus', dateCol: 'Päivä', qty: 'Määrä', unit: 'Yksikkö', price: 'À-hinta', vat: 'Alv %', total: 'Yhteensä', net: 'Yhteensä (alv 0 %)', vatRow: 'Alv',
    invTotal: 'Laskun summa', paidSoFar: 'Maksettu', stillDue: 'Maksettavaa jäljellä', due2: 'Maksettava yhteensä', company: 'Yritys', address: 'Osoite', companyNo: 'Y-tunnus', tel: 'Puh.', email: 'Sähköposti',
    acct: 'Saajan\ntilinumero', recipient: 'Saaja', payer: 'Maksajan\nnimi ja\nosoite', status: 'Laskusi ja maksujen tila:', payHint: ['Maksa pankkisiirrolla alla', 'olevalla viitenumerolla.'], qrPay: ['Skannaa', 'pankkisovelluksella:', 'kaikki maksutiedot.'], qrStatus: 'Laskusi:',
    sign: 'Allekirjoitus', refNo: 'Viitenro', from: 'Tililtä nro', dueDate: 'Eräpäivä', totalSlip: 'Euro',
    legal: ['Maksu välitetään saajalle maksujenvälityksen ehtojen mukaisesti ja vain', 'maksajan ilmoittaman tilinumeron perusteella.'] },
} as const;
const UNIT_FI: Record<string, string> = { pcs: 'kpl', h: 'h', month: 'kk', day: 'pv' };
const fi = (iso: string | null) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

export async function renderInvoicePdf(billing: Billing, inv: InvoiceData, lang: InvoiceLang = 'en'): Promise<Uint8Array> {
  const t = P[lang], fiNum = lang === 'fi';
  const eur = (c: number) => fiNum ? `${(c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €` : `€${(c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const num = (n: number) => fiNum ? n.toFixed(2).replace('.', ',') : n.toFixed(2);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${t.title} ${inv.number}`); doc.setAuthor(billing.legal_name || 'Afro Foot Club'); doc.setCreator('Afro Foot member app');
  const regular = await doc.embedFont(Buffer.from(FONT_REGULAR, 'base64'), { subset: true });
  const bold = await doc.embedFont(Buffer.from(FONT_BOLD, 'base64'), { subset: true });
  const logo = await doc.embedPng(Buffer.from(LOGO_PNG, 'base64'));
  const page = doc.addPage([W, H]);

  // text helpers: positions are measured from the TOP of the page, like the layout they copy
  const text = (s: string, x: number, top: number, size = 8.5, font: PDFFont = regular, opts: { align?: 'left' | 'right' | 'center'; color?: ReturnType<typeof rgb> } = {}) => {
    const clean = s.replace(/[\r\n\t]+/g, ' ');
    const w = font.widthOfTextAtSize(clean, size);
    const dx = opts.align === 'right' ? -w : opts.align === 'center' ? -w / 2 : 0;
    page.drawText(clean, { x: x + dx, y: H - top - size, size, font, color: opts.color ?? INK });
  };
  const line = (x1: number, top1: number, x2: number, top2: number, opts: { width?: number; dash?: boolean } = {}) =>
    page.drawLine({ start: { x: x1, y: H - top1 }, end: { x: x2, y: H - top2 }, thickness: opts.width ?? 0.6, color: INK, dashArray: opts.dash ? [3, 2] : undefined });
  const fit = (s: string, font: PDFFont, size: number, max: number) => { let t = s; while (t.length > 1 && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -1); return t === s ? s : `${t.slice(0, -1)}…`; };

  // ---------- header ----------
  page.drawImage(logo, { x: 68, y: H - 54 - 60, width: 42.5, height: 60 });
  text(fit(inv.payer.name, bold, 9, 190), 90, 120, 9, bold, { align: 'center' });
  text(t.title, 331, 52, 16, bold);
  text('1/1', 570, 54, 8.5, regular, { align: 'right' });
  const terms = Math.max(0, Math.round((Date.parse(`${inv.dueOn ?? inv.issuedOn}T12:00:00Z`) - Date.parse(`${inv.issuedOn}T12:00:00Z`)) / 86_400_000));
  const rows: [string, string][] = [
    [t.number, inv.number], [t.date, fi(inv.issuedOn)], [t.terms, `${terms} ${t.days}`], [t.due, fi(inv.dueOn)],
    [t.interest, `${fiNum ? (billing.late_interest || '0.00').replace('.', ',') + ' %' : `${billing.late_interest || '0.00'}%`}`], [t.ref, formatReference(inv.reference)],
  ];
  rows.forEach(([k, v], i) => { text(k, 331, 82 + i * 16.6, 8.5, bold); text(v, 485, 82 + i * 16.6, 8.5); });
  if (inv.status === 'paid') text(`${t.paid}${inv.paidAt ? ` ${fi(inv.paidAt.slice(0, 10))}` : ''}`, 570, 196, 11, bold, { align: 'right', color: GREEN });
  if (inv.status === 'cancelled') text(t.cancelled, 570, 196, 11, bold, { align: 'right', color: rgb(0.7, 0.1, 0.1) });

  // ---------- lines ----------
  page.drawRectangle({ x: 29, y: H - 250, width: 541, height: 21, color: GREY });
  const COLS = { desc: 32, date: 260, qty: 305, unit: 345, price: 442, vat: 506, total: 566 };
  text(t.desc, COLS.desc, 235, 8.5, bold);
  for (const [k, label] of [['date', t.dateCol], ['qty', t.qty], ['unit', t.unit], ['price', t.price], ['vat', t.vat], ['total', t.total]] as const) text(label, COLS[k], 235, 8.5, bold, { align: 'right' });
  const step = Math.min(14, 170 / Math.max(1, inv.lines.length));
  let vatCents = 0, netCents = 0;
  inv.lines.forEach((l, i) => {
    const top = 258 + i * step; const total = Math.round(l.quantity * l.unitPriceCents);
    const vat = Math.round(total * l.vatPercent / 100); netCents += total; vatCents += vat;
    text(fit(l.description, regular, 8.5, 200), COLS.desc, top);
    text(fi(l.date), COLS.date, top, 8.5, regular, { align: 'right' });
    text(num(l.quantity), COLS.qty, top, 8.5, regular, { align: 'right' });
    text(fiNum ? UNIT_FI[l.unit] ?? l.unit : l.unit, COLS.unit, top, 8.5, regular, { align: 'right' });
    text(eur(l.unitPriceCents), COLS.price, top, 8.5, regular, { align: 'right' });
    text(fiNum ? `${num(l.vatPercent)} %` : `${l.vatPercent.toFixed(2)}%`, COLS.vat, top, 8.5, regular, { align: 'right' });
    text(eur(total + vat), COLS.total, top, 8.5, regular, { align: 'right' });
  });
  const tTop = 258 + inv.lines.length * step + 14;
  const vatLabel = inv.lines.every((l) => l.vatPercent === inv.lines[0]?.vatPercent) ? (fiNum ? `${t.vatRow} ${num(inv.lines[0]?.vatPercent ?? 0)} %` : `VAT ${(inv.lines[0]?.vatPercent ?? 0).toFixed(2)}%`) : t.vatRow;
  const dueCents = inv.status === 'paid' || inv.status === 'cancelled' ? 0 : inv.amountCents - inv.paidCents;
  const partly = inv.status !== 'paid' && inv.paidCents > 0;
  // left edge of the totals block: measured, so a long label (Finnish) never runs into its amount
  const tx = Math.min(418, 566 - 14 - Math.max(...([[t.net, eur(netCents), 8], [vatLabel, eur(vatCents), 8], [t.invTotal, eur(inv.amountCents), 9], [t.paidSoFar, `− ${eur(inv.paidCents)}`, 9],
    [t.stillDue, eur(dueCents), 10], [t.due2, eur(inv.amountCents), 10]] as const).map(([a, b, z]) => bold.widthOfTextAtSize(a, z) + bold.widthOfTextAtSize(b, z))));
  text(t.net, tx, tTop, 8, bold); text(eur(netCents), 566, tTop, 8, bold, { align: 'right' });
  text(vatLabel, tx, tTop + 12, 8, bold); text(eur(vatCents), 566, tTop + 12, 8, bold, { align: 'right' });
  line(tx - 3, tTop + 25, 570, tTop + 25);
  // 0056: after a part payment the invoice shows what was received and what is still due; the slip and barcode use the rest
  if (partly) {
    text(t.invTotal, tx, tTop + 30, 9, bold); text(eur(inv.amountCents), 566, tTop + 30, 9, bold, { align: 'right' });
    text(t.paidSoFar, tx, tTop + 43, 9, regular, { color: GREEN }); text(`− ${eur(inv.paidCents)}`, 566, tTop + 43, 9, regular, { align: 'right', color: GREEN });
    line(tx - 3, tTop + 56, 570, tTop + 56);
    text(t.stillDue, tx, tTop + 61, 10, bold); text(eur(dueCents), 566, tTop + 61, 10, bold, { align: 'right' });
  } else {
    text(t.due2, tx, tTop + 30, 10, bold); text(eur(inv.amountCents), 566, tTop + 30, 10, bold, { align: 'right' });
  }

  // ---------- bank transfer slip ----------
  line(29, 499, 570, 499);
  const band: [string, string, string, string][] = [
    [t.company, billing.legal_name, t.tel, billing.phone],
    [t.address, [billing.street, billing.postal_city].filter(Boolean).join(', '), t.email, billing.email],
    [t.companyNo, billing.business_id, 'www', billing.website.replace(/^https?:\/\//, '')],
  ];
  band.forEach(([k1, v1, k2, v2], i) => { text(k1, 29, 507 + i * 14, 6.5); text(fit(v1, regular, 6.5, 220), 158, 507 + i * 14, 6.5); text(k2, 389, 507 + i * 14, 6.5); text(v2, 435, 507 + i * 14, 6.5); });
  line(29, 551, 570, 551, { dash: true, width: 0.9 });
  line(85, 551, 85, 773); line(346, 551, 346, 773);
  const label = (s: string, top: number) => s.split('\n').forEach((part, i) => text(part, 82, top + i * 7.5, 6.5, regular, { align: 'right' }));
  // recipient's account
  label(t.acct, 555);
  text('IBAN', 89, 556, 7); text(formatIban(billing.iban), 89, 568, 9);
  text('SWIFT/BIC', 350, 556, 7); text(billing.bic, 350, 568, 9);
  line(29, 599, 570, 599);
  // recipient
  label(t.recipient, 603);
  [billing.legal_name, billing.street, billing.postal_city].filter(Boolean).forEach((s, i) => text(fit(s, regular, 9, 250), 89, 604 + i * 13, 9));
  line(29, 647, 346, 647);
  // payer
  label(t.payer, 651);
  [inv.payer.name, inv.payer.street, inv.payer.postalCity].filter((s): s is string => !!s).forEach((s, i) => text(fit(s, regular, 9, 250), 89, 652 + i * 13, 9));
  // the empty box of the slip: while something is due, the payment QR code (EPC, release 0.118.1) with every payment
  // detail (recipient's name, IBAN, BIC, amount, reference, due date); else the QR link to the player's page
  const url = inv.playerUrl.replace(/^https?:\/\//, '');
  const pay = dueCents > 0 ? epcPayload({ name: billing.legal_name, iban: billing.iban, bic: billing.bic, amountCents: dueCents, reference: inv.reference, dueOn: inv.dueOn }) : null;
  if (pay) {
    drawQr(page, pay, 350, 602, 104, rgb(0, 0, 0), rgb(1, 1, 1));
    t.qrPay.forEach((h, i) => text(h, 458, 608 + i * 10, 7.5, i < 2 ? bold : regular));
    text(t.qrStatus, 458, 650, 6.5, regular, { color: MUTED });
    (url.match(/.{1,26}/g) ?? [url]).slice(0, 4).forEach((part, i) => text(part, 458, 660 + i * 8, 6.5, regular, { color: GREEN }));
  } else {
    const qr = await bwipjs.toBuffer({ bcid: 'qrcode', text: inv.playerUrl, scale: 4 }); // error correction M (the default)
    page.drawImage(await doc.embedPng(qr), { x: 352, y: H - 606 - 72, width: 72, height: 72 });
    text(t.status, 432, 612, 7.5, bold);
    (url.match(/.{1,30}/g) ?? [url]).forEach((part, i) => text(part, 432, 624 + i * 10, 7.5, regular, { color: GREEN }));
    t.payHint.forEach((h, i) => text(h, 432, 650 + i * 9, 7, regular, { color: MUTED }));
  }
  // signature, reference, due date, total
  line(346, 725, 570, 725);
  label(t.sign, 728); line(89, 737, 340, 737);
  text(t.refNo, 349, 729, 6.5); line(389, 725, 389, 749); text(formatReference(inv.reference), 393, 733, 9);
  line(29, 749, 570, 749);
  label(t.from, 752);
  text(t.dueDate, 349, 752, 6.5); line(389, 749, 389, 773); text(fi(inv.dueOn), 393, 757, 9);
  line(472, 749, 472, 773); text(t.totalSlip, 475, 752, 6.5); text(eur(partly ? dueCents : inv.amountCents), 566, 757, 9, regular, { align: 'right' });
  line(29, 773, 570, 773);
  // bank barcode (only for Finnish IBANs and amounts below one million euros)
  const code = finnishBarcode(billing.iban, partly ? dueCents : inv.amountCents, inv.reference, inv.dueOn);
  if (code) {
    text(code, 194, 776, 7.5, regular, { align: 'center' });
    // all digits, even length: the encoder picks code set C, as the bank barcode standard requires
    const png = await bwipjs.toBuffer({ bcid: 'code128', text: code, scale: 3, height: 14, includetext: false, paddingwidth: 10 });
    const img = await doc.embedPng(png);
    const width = 312, height = 34;   // ends ~7 mm above the paper edge so office printers do not cut the bars
    page.drawImage(img, { x: 194 - width / 2, y: H - 787 - height, width, height });
  }
  t.legal.forEach((s, i) => text(s, 371, 783 + i * 8, 6));
  return doc.save();
}
