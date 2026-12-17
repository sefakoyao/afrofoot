import qrcode from 'qrcode-generator';
import type { Color, PDFPage } from 'pdf-lib';

/**
 * The payment QR code of an invoice (release 0.118.1): the European EPC QR code ("SCT", EPC069-12), which Finnish
 * banking apps read from the invoice's transfer slip (Finanssiala, "QR code in credit transfer forms"). Unlike the bank
 * barcode (54 digits, no room for a name), it carries every payment detail: the recipient's name, IBAN, BIC, amount,
 * reference number and, as a note to the payer, the due date. Built when the invoice or payment box is shown, from the
 * club's billing setting, so it always has the current account.
 */
export interface EpcInput { name: string; iban: string; bic?: string; amountCents: number; reference: string; dueOn?: string | null }

const clean = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

export function epcPayload(p: EpcInput): string | null {
  const iban = p.iban.replace(/\s+/g, '').toUpperCase(), ref = p.reference.replace(/\s+/g, '');
  const name = clean(p.name).slice(0, 70), bic = (p.bic ?? '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban) || !name || !/^[0-9A-Z]{1,35}$/i.test(ref)) return null;
  if (!Number.isInteger(p.amountCents) || p.amountCents < 1 || p.amountCents > 99_999_999_999) return null;
  const due = p.dueOn && /^\d{4}-\d{2}-\d{2}$/.test(p.dueOn) ? p.dueOn.split('-').reverse().map((x) => String(Number(x))).join('.') : '';
  return [
    'BCD', '002', '1', 'SCT',            // service tag, version 002 (BIC optional in the EEA), UTF-8, SEPA credit transfer
    /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic) ? bic : '',
    name, iban,
    `EUR${(p.amountCents / 100).toFixed(2)}`,
    '',                                  // purpose
    ref,                                 // the invoice's reference number (structured)
    '',                                  // no free text: the reference is used instead
    due ? `Eräpäivä / Due ${due}` : '',  // note to the payer
  ].join('\n').replace(/\n+$/, '');
}

/** The QR modules (error correction M, as the EPC requires), UTF-8 encoded. */
export function qrModules(text: string): boolean[][] {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']!;
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** The QR code as SVG markup: black on white, with the quiet zone. */
export function qrSvg(text: string, label: string): string {
  const m = qrModules(text), n = m.length, q = 4, size = n + q * 2;
  let d = '';
  m.forEach((row, r) => row.forEach((dark, c) => { if (dark) d += `M${c + q} ${r + q}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${label.replace(/[<>&"]/g, '')}"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/** Draws the QR code on a PDF page (pdf-lib): x and top in points from the top-left corner, size the side in points. */
export function drawQr(page: PDFPage, text: string, x: number, top: number, size: number, black: Color, white: Color): void {
  const m = qrModules(text), q = 2, cell = size / (m.length + q * 2), H = page.getHeight();
  page.drawRectangle({ x, y: H - top - size, width: size, height: size, color: white });
  m.forEach((row, r) => row.forEach((dark, c) => {
    if (dark) page.drawRectangle({ x: x + (c + q) * cell, y: H - top - (r + q + 1) * cell, width: cell + 0.02, height: cell + 0.02, color: black });
  }));
}
