import tenSheet from '@/assets/invoice-ten.webp';
import nineSheet from '@/assets/invoice-nine.webp';
import teeSheet from '@/assets/invoice-tee.webp';
import { positions } from '@/lib/format';
import { order } from './order';
import { REPLACEMENT } from './replacement';

interface Invoice {
  title: string;
  number: string;
  kopecks: number;
  url: string;
  filename: string;
  sheet: string;
}

/** Счёт на девять позиций пришёл с заданием. Два других сделаны для демо по его образцу. */
export const INVOICES = {
  nine: {
    title: `Счёт на ${positions(order.processedCount)}`,
    number: order.invoice.number,
    kopecks: order.totalKopecks,
    url: order.invoice.url,
    filename: `${order.invoice.number}.pdf`,
    sheet: nineSheet,
  },
  ten: {
    title: `Счёт на ${positions(order.totalCount)}`,
    number: 'DEMO-853933-2',
    kopecks: order.totalKopecks + REPLACEMENT.lineTotalKopecks,
    url: '/materials/DEMO-853933-2.pdf',
    filename: 'DEMO-853933-2.pdf',
    sheet: tenSheet,
  },
  tee: {
    title: 'Счёт на тройник',
    number: 'DEMO-853933-Д',
    kopecks: REPLACEMENT.lineTotalKopecks,
    url: '/materials/DEMO-853933-D.pdf',
    filename: 'DEMO-853933-D.pdf',
    sheet: teeSheet,
  },
} as const satisfies Record<string, Invoice>;

export type InvoiceId = keyof typeof INVOICES;
