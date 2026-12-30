import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { formatKopecks, positions } from '@/lib/format';
import { STAGES } from './status';
import type { StatusId } from './status';
import { statusOf } from './status';

interface PaymentView {
  label: 'Не оплачен' | 'Оплачен';
  details: string[];
  /** Заказ согласован, и осталось только оплатить. */
  isNextStep: boolean;
}

/** Оплата живёт отдельно от этапов: счёт на готовые позиции можно оплатить на любом из них. */
export function paymentView(id: StatusId, paid: boolean): PaymentView {
  const { stage, lastItem } = statusOf(id);
  const agreed = stage === STAGES.length - 1;
  const details = [`Счёт на ${positions(order.processedCount)}`];
  if (lastItem === 'accepted') details.push(`Второй, на ${formatKopecks(REPLACEMENT.lineTotalKopecks)}, готовим. Сумма условная`);
  else if (!paid && !agreed) details.push(lastItem === 'declined' ? 'Можно оплатить сейчас' : 'Можно оплатить, не дожидаясь десятой');
  return { label: paid ? 'Оплачен' : 'Не оплачен', details, isNextStep: agreed && !paid };
}
