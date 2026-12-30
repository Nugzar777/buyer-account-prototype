import { useRef } from 'react';
import type { ReactNode } from 'react';
import { isPriced } from '@/data/order';
import type { OrderItem, PricedItem } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { formatEta, formatKopecks, typeset } from '@/lib/format';
import { STATUSES } from '@/request/status';
import type { StatusId } from '@/request/status';
import { Answers } from './answers';
import css from './goods.module.css';
import { GoodsImage } from './goods-image';

interface RowProps {
  item: OrderItem;
  status: StatusId;
  highlighted: boolean;
  onHighlight: (id: number | null) => void;
  onAnswer: (next: StatusId) => void;
}

export function GoodsRow({ item, status, highlighted, onHighlight, onAnswer }: RowProps) {
  const { lastItem } = STATUSES[status];
  const price = priceOf(item, status);
  return (
    <tr
      id={`item-${item.id}`}
      data-open={isPriced(item) ? undefined : lastItem}
      data-lit={highlighted}
      tabIndex={-1}
      onPointerEnter={() => onHighlight(item.id)}
      onPointerLeave={() => onHighlight(null)}
    >
      <td className={css['number']}>{item.id}</td>
      <td className={css['image']}>
        <GoodsImage id={item.id} lastItem={lastItem} />
      </td>
      <td className={css['asked']}>
        <span className={css['caption']}>{item.id}. Вы просили: </span>
        {isPriced(item) ? typeset(item.clientName) : <Asked name={item.clientName} replaced={price !== null} />}
      </td>
      {isPriced(item) ? (
        <td className={css['matched']}>
          <span className={css['caption']}>Подобрали: </span>
          <strong>{typeset(item.supplierName)}</strong>
          <Eta eta={item.shippingEta} />
        </td>
      ) : (
        <OpenMatch status={status} onAnswer={onAnswer} />
      )}
      <td className={css['quantity']}>{typeset(`${item.quantity} ${item.unit}`)}</td>
      {price ? (
        <>
          <td className={css['price']}>
            <span className={css['times']}>× </span>
            {formatKopecks(price.unitPriceKopecks)}
          </td>
          <td className={css['sum']}>{formatKopecks(price.lineTotalKopecks)}</td>
        </>
      ) : (
        <td className={css['no-price']} colSpan={2}>
          {lastItem === 'searching' && 'Цены пока нет'}
        </td>
      )}
    </tr>
  );
}

/** Цена строки. null, когда её нет: ни нуля, ни прочерка на месте числа не показываем. */
function priceOf(item: OrderItem, status: StatusId): Pick<PricedItem, 'unitPriceKopecks' | 'lineTotalKopecks' | 'shippingEta'> | null {
  if (isPriced(item)) return item;
  const { lastItem } = STATUSES[status];
  return lastItem === 'offered' || lastItem === 'accepted' ? REPLACEMENT : null;
}

/** Срок в самой строке. В таблице он виден в заголовке группы, поэтому там нужен только у предложенной замены. */
function Eta({ eta }: { eta: string }) {
  return <small className={css['eta']}>{typeset(`Отгрузка через ${formatEta(eta).replace(' после оплаты', '')}`)}</small>;
}

/** Угол у запроса и у замены выделены: это всё, чем они отличаются. Мятный, только пока ждём ответ. */
function Asked({ name, replaced }: { name: string; replaced: boolean }) {
  return replaced ? <Marked text={name} look="settled" /> : typeset(name);
}

function Marked({ text, look }: { text: string; look: 'settled' | 'offered' }) {
  const angle = /\d+°/.exec(text)?.[0] ?? '';
  return (
    <>
      {typeset(text.replace(angle, '').trim())}
      {'\u00A0'}
      <mark data-look={look}>{angle}</mark>
    </>
  );
}

const OPEN_TEXTS = {
  searching: { name: 'Подбираем товар', note: 'В итог пока не входит' },
  offered: { name: <Marked text={REPLACEMENT.name} look="offered" />, note: 'Угол другой, ответ за вами' },
  accepted: { name: <Marked text={REPLACEMENT.name} look="settled" />, note: 'Угол другой, вы согласились' },
  declined: { name: 'Точного тройника нет', note: 'От замены вы отказались' },
} as const satisfies Record<string, { name: ReactNode; note: string }>;

function OpenMatch({ status, onAnswer }: Pick<RowProps, 'status' | 'onAnswer'>) {
  const cell = useRef<HTMLTableCellElement>(null);
  const { lastItem, actions } = STATUSES[status];
  const { name, note } = OPEN_TEXTS[lastItem];
  return (
    <td ref={cell} tabIndex={-1} className={css['matched']}>
      {(lastItem === 'offered' || lastItem === 'accepted') && <span className={css['caption']}>Замена: </span>}
      <strong>{name}</strong>
      <small>{note}</small>
      {(lastItem === 'offered' || lastItem === 'accepted') && <Eta eta={REPLACEMENT.shippingEta} />}
      {lastItem === 'offered' && (
        <Answers
          actions={actions}
          tone="row"
          onAnswer={(next) => {
            onAnswer(next);
            cell.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </td>
  );
}
