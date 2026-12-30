import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { formatKopecks, positions } from '@/lib/format';
import { STAGES, STATUSES } from './status';
import type { StatusId } from './status';

interface PaymentView {
  label: 'Не оплачен' | 'Оплачен';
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
  const waitsForLast = lastItem === 'searching' || lastItem === 'offered';
  const canPay = waitsForLast ? 'можно оплатить, не дожидаясь десятой' : 'можно оплатить сейчас';
  const details = [paid || agreed ? INVOICE : `${INVOICE} ${canPay}`];
  if (lastItem === 'accepted') {
    details.push(agreed ? `Второй, ${SECOND_TOTAL} условно: готовим` : `Позже второй, ${SECOND_TOTAL} условно`);
  }
  return { label: paid ? 'Оплачен' : 'Не оплачен', details, isNextStep: agreed && !paid };
}
