import type { ReactNode } from 'react';
import { isPriced, order } from '@/data/order';
import type { PricedItem } from '@/data/order';
import { REPLACEMENT, REPLACEMENT_NOTE } from '@/data/replacement';
import { formatEta, formatKopecks, positions, typeset } from '@/lib/format';
import { STATUSES } from '@/request/status';
import type { LastItem, StatusId } from '@/request/status';
import css from './goods.module.css';
import { GoodsRow } from './goods-row';

const priced = order.items.filter(isPriced);
const open = order.items.filter((item) => !isPriced(item));
const byEta = [...new Set(priced.map((item) => item.shippingEta))].map((eta) => ({
  eta,
  items: priced.filter((item) => item.shippingEta === eta),
}));

const sumOf = (items: readonly PricedItem[]): number => items.reduce((total, item) => total + item.lineTotalKopecks, 0);

const OPEN_GROUPS = {
  searching: { title: 'Ещё подбираем', note: positions(open.length) },
  offered: { title: 'Ждём ваш ответ', note: REPLACEMENT_NOTE },
  accepted: { title: `Отгрузим через ${formatEta(REPLACEMENT.shippingEta)}`, note: REPLACEMENT_NOTE },
  declined: { title: 'Не входит в заказ', note: positions(open.length) },
} as const satisfies Record<LastItem, { title: string; note: string }>;

interface Props {
  status: StatusId;
  paid: boolean;
  highlighted: number | null;
  onHighlight: (id: number | null) => void;
  onAnswer: (next: StatusId) => void;
}

export function Goods({ status, paid, highlighted, onHighlight, onAnswer }: Props) {
  const { lastItem } = STATUSES[status];
  const { title, note } = OPEN_GROUPS[lastItem];
  // Если девять уже оплачены, у тройника свой счёт, и срок идёт от его оплаты.
  const hasOwnInvoice = paid && lastItem === 'accepted';
  const row = (item: (typeof order.items)[number]): ReactNode => (
    <GoodsRow
      key={item.id}
      item={item}
      status={status}
      highlighted={item.id === highlighted}
      onHighlight={onHighlight}
      onAnswer={onAnswer}
    />
  );
  return (
    <table className={css['goods']} aria-labelledby="goods-heading">
      <thead>
        <tr>
          <th className={css['number']}>№</th>
          <th className={css['image']}>
            <span className="visually-hidden">Вид</span>
          </th>
          <th className={css['asked']}>Вы просили</th>
          <th className={css['matched']}>Мы подобрали</th>
          <th className={css['quantity']}>Кол-во</th>
          <th className={css['price']}>Цена</th>
          <th className={css['sum']}>Сумма</th>
        </tr>
      </thead>
      {byEta.map(({ eta, items }) => (
        <Group key={eta} title={`Отгрузим через ${formatEta(eta)}`} note={`${positions(items.length)}, ${formatKopecks(sumOf(items))}`}>
          {items.map(row)}
        </Group>
      ))}
      <Group title={hasOwnInvoice ? `${title} тройника` : title} note={note}>
        {open.map(row)}
      </Group>
    </table>
  );
}

function Group({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <tbody>
      <tr className={css['group']}>
        <th scope="rowgroup" colSpan={4}>
          {typeset(title)}
        </th>
        <td colSpan={3}>{typeset(note)}</td>
      </tr>
      {children}
    </tbody>
  );
}
