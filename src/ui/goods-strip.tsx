import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { order } from '@/data/order';
import type { LastItem } from '@/request/status';
import { GoodsImage } from './goods-image';
import css from './goods-strip.module.css';

interface Props {
  lastItem: LastItem;
  highlighted: number | null;
  onHighlight: (id: number | null) => void;
  onPick: (id: number) => void;
}

const ids = order.items.map((item) => item.id);

function neighbour(id: number, key: string): number | undefined {
  const index = ids.indexOf(id);
  if (key === 'ArrowRight') return ids[index + 1];
  if (key === 'ArrowLeft') return ids[index - 1];
  if (key === 'Home') return ids[0];
  if (key === 'End') return ids.at(-1);
  return undefined;
}

function moveFocus(event: KeyboardEvent<HTMLButtonElement>, id: number): void {
  const next = neighbour(id, event.key);
  if (next === undefined) return;
  event.preventDefault();
  event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-id="${next}"]`)?.focus();
}

/** Все позиции одной строкой. Для клавиатуры это одна остановка Tab, дальше стрелки: они поднимают товар в комплекте, как курсор. */
export function GoodsStrip({ lastItem, highlighted, onHighlight, onPick }: Props) {
  const [reachable, setReachable] = useState(ids[0]);
  return (
    <div role="toolbar" aria-label="Перейти к позиции" className={css['strip']}>
      {order.items.map((item) => (
        <button
          key={item.id}
          type="button"
          data-id={item.id}
          data-open={item.status === 'matched' ? undefined : lastItem}
          data-lit={item.id === highlighted}
          tabIndex={item.id === reachable ? 0 : -1}
          aria-label={`${item.id}. ${item.clientName}`}
          onClick={() => onPick(item.id)}
          onKeyDown={(event) => moveFocus(event, item.id)}
          onFocus={() => {
            setReachable(item.id);
            onHighlight(item.id);
          }}
          onBlur={() => onHighlight(null)}
          onPointerEnter={() => onHighlight(item.id)}
          onPointerLeave={() => onHighlight(null)}
        >
          <GoodsImage id={item.id} lastItem={lastItem} />
          {item.id}
        </button>
      ))}
    </div>
  );
}
