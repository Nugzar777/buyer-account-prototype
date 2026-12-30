import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { formatKopecks, positions } from '@/lib/format';
import { STAGES, STATUSES } from './status';
import type { StatusId } from './status';

interface PaymentView {
  label: 'Не оплачен' | 'Оплачен' | 'Оплачено 9 из 10';
  details: string[];
  /** Заказ согласован, и осталось только оплатить. */
  isNextStep: boolean;
}

const INVOICE = `Счёт на ${positions(order.processedCount)}`;
const SECOND_TOTAL = formatKopecks(REPLACEMENT.lineTotalKopecks);

/** Оплата живёт отдельно от этапов: счёт на готовые позиции можно оплатить на любом из них. */
export function paymentView(id: StatusId, paid: boolean): PaymentView {
  const { stage, lastItem } = STATUSES[id];
  const agreed = stage === STAGES.length - 1;
  const hasSecond = lastItem === 'accepted';
  const details = [paid || agreed ? INVOICE : `${INVOICE} можно оплатить сейчас`];
  if (hasSecond) details.push(`Второй, на ${SECOND_TOTAL}, ${agreed ? 'готовим' : 'пришлём позже'}`);
  const paidLabel = hasSecond ? 'Оплачено 9 из 10' : 'Оплачен';
  return { label: paid ? paidLabel : 'Не оплачен', details, isNextStep: agreed && !paid };
}
