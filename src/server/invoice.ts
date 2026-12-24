import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, type PDFFont, rgb, StandardFonts } from 'pdf-lib';
import { site } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { formatDate, PAYMENT_LABEL } from '@/lib/order-status';
import { formatMobile } from '@/lib/phone';
import { type OrderView, orderAmounts } from './order-view';

const A4: [number, number] = [595, 842];
const MARGIN = 48;
const RIGHT = A4[0] - MARGIN;
const QTY = 372;
const PRICE = 456;
const INK = rgb(0.055, 0.063, 0.071);
const GREY = rgb(0.35, 0.38, 0.42);
const NEON = rgb(0.565, 0.949, 0.051);

/** The built-in PDF fonts only know Western letters. Any other letter would stop the file from being made. */
const printable = (text: string) =>
  text
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

/** Splits text into lines no wider than `width`, cutting words that are too long by themselves. */
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const fits = (value: string) => font.widthOfTextAtSize(value, size) <= width;
  const lines: string[] = [];
  let line = '';
  for (let word of printable(text).split(' ')) {
    if (line && fits(`${line} ${word}`)) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (!fits(word)) {
      let end = word.length - 1;
      while (!fits(word.slice(0, end))) end--;
      lines.push(word.slice(0, end));
      word = word.slice(end);
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}

type TextStyle = { size?: number; font?: PDFFont; color?: typeof INK; right?: boolean };

/** The invoice for the customer, or a packing slip for the shelf: no prices, a box to tick per line. */
export async function invoicePdf(
  order: OrderView,
  kind: 'invoice' | 'slip' = 'invoice',
): Promise<Uint8Array> {
  const slip = kind === 'slip';
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${slip ? 'Packing slip' : 'Invoice'} ${order.number}`);
  pdf.setAuthor(site.name);
  const [regular, bold, logoFile] = await Promise.all([
    pdf.embedFont(StandardFonts.Helvetica),
    pdf.embedFont(StandardFonts.HelveticaBold),
    readFile(path.join(process.cwd(), 'public/brand/logo-email.png')),
  ]);
  const logo = await pdf.embedPng(logoFile);

  let page = pdf.addPage(A4);
  let y = 0;
  const write = (
    text: string,
    x: number,
    { size = 10, font = regular, color = INK, right }: TextStyle = {},
  ) => {
    const clean = printable(text);
    page.drawText(clean, { x: right ? x - font.widthOfTextAtSize(clean, size) : x, y, size, font, color });
  };
  const newPage = () => {
    page = pdf.addPage(A4);
    y = A4[1] - 60;
  };

  // The logo needs a dark background, so the page starts with a black band.
  page.drawRectangle({ x: 0, y: A4[1] - 96, width: A4[0], height: 96, color: rgb(0, 0, 0) });
  page.drawRectangle({ x: 0, y: A4[1] - 100, width: A4[0], height: 4, color: NEON });
  const logoWidth = 210;
  const logoHeight = (logoWidth * logo.height) / logo.width;
  page.drawImage(logo, { x: MARGIN, y: A4[1] - 48 - logoHeight / 2, width: logoWidth, height: logoHeight });
  y = A4[1] - 48;
  write(slip ? 'PACKING SLIP' : 'INVOICE', RIGHT, { size: 20, font: bold, color: rgb(1, 1, 1), right: true });
  y -= 18;
  write(site.phone.display, RIGHT, { color: rgb(0.76, 0.77, 0.79), right: true });

  const top = A4[1] - 140;
  /** A titled column of lines. Answers where it ended. */
  const column = (x: number, title: string, lines: string[]) => {
    y = top;
    write(title, x, { size: 8, color: GREY });
    for (const [index, line] of lines.entries()) {
      y -= 16;
      write(line, x, { font: index === 0 ? bold : regular });
    }
    return y;
  };
  const { address } = order;
  const customer = [
    order.contactName,
    formatMobile(order.contactPhone),
    ...(address
      ? [
          address.line1,
          address.landmark && `Near ${address.landmark}`,
          [address.city, address.province].filter(Boolean).join(', '),
        ]
      : ['Store pickup']),
  ].filter((line): line is string => Boolean(line));
  const ends = [
    column(MARGIN, 'ORDER', [
      order.number,
      `Date: ${formatDate(order.createdAt)}`,
      `Payment: ${PAYMENT_LABEL[order.paymentMethod]}${order.paymentStatus === 'PAID' ? ' (paid)' : ' (not paid)'}`,
    ]),
    column(
      320,
      'CUSTOMER',
      customer.flatMap((line) => wrap(line, bold, 10, RIGHT - 320)),
    ),
  ];
  y = Math.min(...ends) - 40;

  const header = () => {
    const style = { size: 9, font: bold };
    write('Item', MARGIN, style);
    write('Qty', QTY, { ...style, right: true });
    if (slip) write('Packed', RIGHT, { ...style, right: true });
    else {
      write('Price', PRICE, { ...style, right: true });
      write('Amount', RIGHT, { ...style, right: true });
    }
    y -= 8;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: RIGHT, y }, thickness: 1, color: INK });
    y -= 18;
  };
  header();
  for (const item of order.items) {
    const lines = wrap(item.variantName ? `${item.name}, ${item.variantName}` : item.name, regular, 10, 280);
    if (y - lines.length * 14 < 80) {
      newPage();
      header();
    }
    write(String(item.quantity), QTY, { right: true, ...(slip && { font: bold, size: 12 }) });
    if (slip)
      page.drawRectangle({
        x: RIGHT - 14,
        y: y - 3,
        width: 14,
        height: 14,
        borderColor: INK,
        borderWidth: 1,
      });
    else {
      write(formatPaisa(item.unitPricePaisa), PRICE, { right: true });
      write(formatPaisa(item.unitPricePaisa * item.quantity), RIGHT, { right: true });
    }
    for (const line of lines) {
      write(line, MARGIN);
      y -= 14;
    }
    write(item.sku, MARGIN, { size: 8, color: GREY });
    y -= 20;
  }

  if (slip) {
    if (y < 170) newPage();
    const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
    write(
      `${count} item${count === 1 ? '' : 's'} in ${order.items.length} line${order.items.length === 1 ? '' : 's'}`,
      MARGIN,
      {
        font: bold,
      },
    );
    y -= 18;
    write(order.deliveryMethod === 'PICKUP' ? 'Customer collects from the shop' : 'Send by courier', MARGIN);
    if (order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID') {
      y -= 18;
      write(`Collect on delivery: ${formatPaisa(order.totalPaisa)}`, MARGIN, { font: bold });
    }
    if (order.customerNote) {
      y -= 26;
      write('CUSTOMER NOTE', MARGIN, { size: 8, color: GREY });
      for (const line of wrap(order.customerNote, regular, 10, RIGHT - MARGIN)) {
        y -= 14;
        write(line, MARGIN);
      }
    }
    y -= 48;
    write('Packed by: ____________________      Checked by: ____________________', MARGIN, { color: GREY });
    return pdf.save();
  }

  if (y < 190) newPage();
  page.drawLine({ start: { x: MARGIN, y: y + 6 }, end: { x: RIGHT, y: y + 6 }, thickness: 0.5, color: GREY });
  for (const [label, amount] of orderAmounts(order)) {
    y -= 18;
    write(label, PRICE, { right: true, color: GREY });
    write(formatPaisa(amount), RIGHT, { right: true });
  }
  y -= 26;
  write('Total', PRICE, { size: 13, font: bold, right: true });
  write(formatPaisa(order.totalPaisa), RIGHT, { size: 13, font: bold, right: true });
  y -= 48;
  write(
    `Thank you for buying from ${site.name}. Questions? Call or WhatsApp ${site.phone.display}.`,
    MARGIN,
    {
      size: 9,
      color: GREY,
    },
  );

  return pdf.save();
}
