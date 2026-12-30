import { useEffect, useRef } from 'react';
import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import type { LastItem } from '@/request/status';
import css from './kit-scene.module.css';
import { useKit } from './use-kit';

const stills = import.meta.glob<string>('../assets/scene/*.webp', { eager: true, import: 'default' });

const VIEWS = {
  searching: { tag: '10. Подбираем', alt: 'девять мест заняты, на десятом контур: тройник ещё ищем' },
  offered: { tag: '10. Замена, угол 87°', alt: 'девять мест заняты, над десятым предложенная замена, тройник с углом 87°' },
  accepted: { tag: '10. Замена принята', alt: 'заняты все десять мест, на десятом принятая замена' },
  declined: { tag: '10. Не входит в заказ', alt: 'девять мест заняты, десятое закрыто: этой позиции в заказе не будет' },
} as const satisfies Record<LastItem, { tag: string; alt: string }>;

const items = order.items.map((item) => ({
  id: item.id,
  name: item.clientName,
  ...(item.id === REPLACEMENT.itemId && { replacement: REPLACEMENT.name }),
}));

interface Props {
  lastItem: LastItem;
  highlighted: number | null;
  /** Каждое новое число повторяет сборку. */
  replays: number;
  onHighlight: (id: number | null) => void;
  onPick: (id: number) => void;
  onLive: (live: boolean) => void;
}

export function KitScene({ lastItem, highlighted, replays, onHighlight, onPick, onLive }: Props) {
  const refs = {
    host: useRef<HTMLDivElement>(null),
    canvas: useRef<HTMLCanvasElement>(null),
    tag: useRef<HTMLSpanElement>(null),
    tip: useRef<HTMLSpanElement>(null),
  };
  const kit = useKit(refs, { items, state: lastItem, onHover: onHighlight, onPick });

  useEffect(() => onLive(kit !== null), [kit, onLive]);
  useEffect(() => kit?.highlight(highlighted), [kit, highlighted]);
  useEffect(() => {
    if (replays > 0) kit?.replay();
  }, [kit, replays]);

  const { tag, alt } = VIEWS[lastItem];
  const pointed = items.find((item) => item.id === highlighted);
  return (
    <div ref={refs.host} className={css['scene']} data-live={kit !== null}>
      <picture>
        <source media="(max-width: 719px)" srcSet={stills[`../assets/scene/${lastItem}-narrow.webp`]} />
        <img src={stills[`../assets/scene/${lastItem}-wide.webp`]} alt={`Комплект заявки: ${alt}`} />
      </picture>
      <canvas ref={refs.canvas} aria-hidden="true" />
      <div className={css['labels']} aria-hidden="true">
        <span ref={refs.tag} className={css['tag']} data-active={lastItem === 'searching' || lastItem === 'offered'}>
          {tag}
        </span>
        <span ref={refs.tip} className={css['tip']} hidden={!pointed}>
          {pointed && `${pointed.id}. ${pointed.name}`}
        </span>
      </div>
    </div>
  );
}
