import { typeset } from '@/lib/format';
import { STAGES, stageBadge, STATUSES } from '@/request/status';
import type { StatusId } from '@/request/status';
import { Icon } from './icons';
import css from './stages.module.css';

export function Stages({ status }: { status: StatusId }) {
  const current = STATUSES[status];
  const { stage, notes, actions } = current;
  const finished = stage === STAGES.length - 1;
  return (
    <ol className={css['stages']} aria-label="Этапы заявки">
      {STAGES.map((name, index) => {
        const isCurrent = index === stage;
        const passed = index < stage || finished;
        const state = isCurrent ? (actions.length > 0 ? 'waiting' : 'current') : passed ? 'passed' : 'ahead';
        return (
          <li key={name} data-state={state} aria-current={isCurrent ? 'step' : undefined}>
            <span className={css['dot']}>{passed ? <Icon name="check" size={18} /> : index + 1}</span>
            <div>
              <p className={css['name']}>
                {name}
                {passed && !isCurrent && <span className="visually-hidden">, пройден</span>}
              </p>
              {isCurrent && <p className={css['badge']}>{stageBadge(current)}</p>}
              <p className={css['note']}>{typeset(notes[index] ?? '')}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
