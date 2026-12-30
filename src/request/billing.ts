import { INVOICES } from '@/data/invoices';
import type { InvoiceId } from '@/data/invoices';
import { formatKopecks } from '@/lib/format';
import type { StatusId } from './status';

interface Billing {
  /** Счёт, который сейчас в карточке. */
  invoice: InvoiceId;
  isPaid: boolean;
  /** Рядом нужен и оплаченный счёт на девять: этот только дополняет его. */
  addsToNine?: true;
  /** Что будет со счётом дальше. */
  note: string;
  payment: { label: 'Не оплачен' | 'Оплачен' | 'Оплачено частично'; details: readonly string[]; isNextStep?: true };
}

const nine = formatKopecks(INVOICES.nine.kopecks);
const ten = formatKopecks(INVOICES.ten.kopecks);
const tee = formatKopecks(INVOICES.tee.kopecks);

const nineOpen = (note: string): Billing => ({
  invoice: 'nine',
  isPaid: false,
  note,
  payment: { label: 'Не оплачен', details: [`${INVOICES.nine.title} можно оплатить сейчас`] },
});

const ninePaid = (note: string): Billing => ({
  invoice: 'nine',
  isPaid: true,
  note,
  payment: { label: 'Оплачен', details: [INVOICES.nine.title] },
});

/**
 * Какой счёт показать и что сказать об оплате. Счёт на девять позиций можно оплатить на любом этапе.
 * Согласованная замена меняет его на счёт на десять, а уже оплаченный дополняет счётом на тройник.
 */
export const BILLING: Record<StatusId, { unpaid: Billing; paid: Billing }> = {
  matching: {
    unpaid: nineOpen(
      'Счёт может измениться: если подберём десятую, заменим его счётом на 10 позиций. Если он уже оплачен, на десятую выставим отдельный.',
    ),
    paid: ninePaid('Если подберём десятую, выставим на неё отдельный счёт.'),
  },
  offer: {
    unpaid: nineOpen(
      'Если примете замену, заменим его счётом на 10 позиций. Если он уже оплачен, выставим на тройник отдельный.',
    ),
    paid: ninePaid('Если примете замену, выставим на тройник отдельный счёт.'),
  },
  review: {
    unpaid: nineOpen(`После согласования заменим его счётом на 10 позиций, ${ten}.`),
    paid: {
      ...ninePaid(`После согласования выставим счёт на ${tee} за тройник.`),
      payment: { label: 'Оплачено частично', details: [INVOICES.nine.title, 'Счёт на тройник выставим после согласования'] },
    },
  },
  'review-9': {
    unpaid: nineOpen('Если согласуете 9 позиций, счёт не изменится.'),
    paid: ninePaid('Если подтвердите заказ без тройника, доплачивать не нужно.'),
  },
  agreed: {
    unpaid: {
      invoice: 'ten',
      isPaid: false,
      note: `Счёт ${INVOICES.nine.number} на 9 позиций заменён, платить по нему не нужно. Если оплата уже ушла, зачтём её, останется доплатить ${tee}.`,
      payment: { label: 'Не оплачен', details: [INVOICES.ten.title], isNextStep: true },
    },
    paid: {
      invoice: 'tee',
      isPaid: false,
      addsToNine: true,
      note: `Оплачено ${nine} из ${ten}. Осталось оплатить счёт на тройник.`,
      payment: { label: 'Оплачено частично', details: ['Осталось оплатить счёт на тройник'], isNextStep: true },
    },
  },
  'agreed-9': {
    unpaid: {
      ...nineOpen('Счёт окончательный, больше не изменится.'),
      payment: { label: 'Не оплачен', details: [INVOICES.nine.title], isNextStep: true },
    },
    paid: ninePaid('Заказ оплачен полностью.'),
  },
};

export const billingOf = (status: StatusId, paid: boolean): Billing => BILLING[status][paid ? 'paid' : 'unpaid'];
