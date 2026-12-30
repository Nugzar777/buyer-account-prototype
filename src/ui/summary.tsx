import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { formatKopecks, positions, typeset } from '@/lib/format';
import { orderTotal } from '@/request/status';
import type { LastItem } from '@/request/status';
import css from './summary.module.css';

const invoice = formatKopecks(order.totalKopecks);
const second = formatKopecks(REPLACEMENT.lineTotalKopecks);
const preliminary = `Предварительный итог за ${order.processedCount} из ${positions(order.totalCount)}`;

const TOTALS = {
  searching: {
    title: preliminary,
    note: 'Позиция 10 ещё без цены. Если подберём её, итог вырастет, а счёт на 9 позиций не изменится.',
  },
  offered: { title: preliminary, note: `Если примете замену, добавится ${second} отдельным счётом. Это пример для демо.` },
  accepted: {
    title: `Итог за ${positions(order.totalCount)}`,
    note: `${invoice} по первому счёту и ${second} по второму, за замену. Второй счёт: пример для демо.`,
  },
  declined: { title: `Итог за ${positions(order.processedCount)}`, note: 'Позиция 10 в заказ не входит.' },
} as const satisfies Record<LastItem, { title: string; note: string }>;

export function Summary({ lastItem }: { lastItem: LastItem }) {
  const { title, note } = TOTALS[lastItem];
  const { payer } = order;
  return (
    <div className={css['summary']}>
      <section className={css['payer']}>
        <h2>{typeset('Покупатель и плательщик')}</h2>
        <p>{payer.name}</p>
        <p>
          ИНН {payer.inn}, КПП {payer.kpp}
        </p>
        <p>{payer.address}</p>
        <p>{payer.email}</p>
        <p>Реквизиты учебные</p>
      </section>
      <section className={css['total']} aria-label="Итог">
        <p>{typeset(title)}</p>
        <p className={css['sum']}>{formatKopecks(orderTotal(lastItem).kopecks)}</p>
        <p>{typeset(note)}</p>
      </section>
    </div>
  );
}
