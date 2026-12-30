import { useRef } from 'react';
import { order } from '@/data/order';
import { REPLACEMENT_NOTE } from '@/data/replacement';
import { typeset } from '@/lib/format';
import { STATUSES } from '@/request/status';
import type { LastItem, StatusId } from '@/request/status';
import { Answers } from './answers';
import css from './lead.module.css';

interface Props {
  status: StatusId;
  paid: boolean;
  onAnswer: (next: StatusId) => void;
}

/** Главное для покупателя: что с заявкой, что от него нужно и что дальше. */
export function Lead({ status, paid, onAnswer }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const current = STATUSES[status];
  const { title, text, warning, actions, lastItem } = paid ? { ...current, ...current.whenPaid } : current;
  const showsReplacement = lastItem === 'offered' || lastItem === 'accepted';
  return (
    <div className={css['lead']}>
      <p className={css['number']}>{typeset(`Заявка № ${order.number}`)}</p>
      <h1 ref={heading} tabIndex={-1}>
        {typeset(title)}
      </h1>
      <ReadyBar lastItem={lastItem} />
      <p className={css['text']}>{typeset(text)}</p>
      {warning && <p className={css['warning']}>{typeset(warning)}</p>}
      {showsReplacement && <p className={css['note']}>{typeset(REPLACEMENT_NOTE)}</p>}
      {actions.length > 0 && (
        <Answers
          actions={actions}
          tone="hero"
          onAnswer={(next) => {
            onAnswer(next);
            heading.current?.focus();
          }}
        />
      )}
    </div>
  );
}

const OPEN_SEGMENT = { searching: 'open', offered: 'open', accepted: 'ready', declined: 'declined' } as const;

/** Полоска из десяти делений. Для читающих с экрана то же самое сказано в заголовке и тексте. */
function ReadyBar({ lastItem }: { lastItem: LastItem }) {
  return (
    <div className={css['bar']} aria-hidden="true">
      {order.items.map((item) => (
        <i key={item.id} data-state={item.status === 'matched' ? 'ready' : OPEN_SEGMENT[lastItem]} />
      ))}
    </div>
  );
}
