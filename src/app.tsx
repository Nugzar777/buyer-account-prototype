import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { flushSync } from 'react-dom';
import css from './app.module.css';
import { order } from './data/order';
import { useDemoState } from './request/address';
import { STATUSES } from './request/status';
import type { StatusId } from './request/status';
import { DemoBar } from './ui/demo-bar';
import { Goods } from './ui/goods';
import { GoodsStrip } from './ui/goods-strip';
import { InvoiceCard } from './ui/invoice-card';
import { KitScene } from './ui/kit-scene';
import { Lead } from './ui/lead';
import { Payment } from './ui/payment';
import { Stages } from './ui/stages';
import { Summary } from './ui/summary';

const prefersCalm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollBehavior = (): ScrollBehavior => (prefersCalm() ? 'auto' : 'smooth');

export function App() {
  const [demo, setDemo] = useDemoState();
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [live, setLive] = useState(false);
  const [replays, setReplays] = useState(0);
  const { hero, passed } = useHeroPassed();
  const { status, paid } = demo;
  const { lastItem } = STATUSES[status];

  // Страница обновляется сразу, чтобы фокус попал уже на новый текст.
  const answer = (next: StatusId): void => flushSync(() => setDemo({ ...demo, status: next }));
  const goToItem = (id: number): void => {
    const row = document.querySelector<HTMLElement>(`#item-${id}`);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
    setHighlighted(id);
  };
  const replay = (): void => {
    setReplays((count) => count + 1);
    scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  return (
    <>
      <header className={css['top']}>
        <div className={css['wrap']}>
          <span>Кабинет покупателя</span>
          <span>{order.payer.name}</span>
        </div>
      </header>
      <main>
        <section ref={hero} className={css['hero']} aria-label="Состояние заявки">
          <div className={css['wrap']}>
            <Lead key={replays} status={status} paid={paid} onAnswer={answer} />
            <InvoiceCard status={status} paid={paid} />
            <div className={css['progress']}>
              <Stages status={status} />
              <Payment status={status} paid={paid} />
            </div>
            <KitScene
              lastItem={lastItem}
              highlighted={highlighted}
              replays={replays}
              onHighlight={setHighlighted}
              onPick={goToItem}
              onLive={setLive}
            />
          </div>
        </section>
        <section className={css['wrap']} aria-labelledby="goods-heading">
          <div className={css['heading']} data-pinned={passed}>
            <h2 id="goods-heading">Товары</h2>
            {live && <p>Наведите на строку, и деталь поднимется в комплекте</p>}
            <GoodsStrip lastItem={lastItem} highlighted={highlighted} onHighlight={setHighlighted} onPick={goToItem} />
          </div>
          <Goods status={status} paid={paid} highlighted={highlighted} onHighlight={setHighlighted} onAnswer={answer} />
          <Summary lastItem={lastItem} />
        </section>
      </main>
      <DemoBar demo={demo} canReplay={live && !prefersCalm()} onChange={setDemo} onReplay={replay} />
    </>
  );
}

/** true, когда первый экран ушёл вверх: тогда рядом с заголовком таблицы появляется строка с позициями. */
function useHeroPassed(): { hero: RefObject<HTMLElement | null>; passed: boolean } {
  const hero = useRef<HTMLElement>(null);
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!hero.current) return undefined;
    const observer = new IntersectionObserver((entries) => setPassed(entries.at(-1)?.isIntersecting === false), {
      rootMargin: '-80px 0px 0px',
    });
    observer.observe(hero.current);
    return () => observer.disconnect();
  }, []);
  return { hero, passed };
}
