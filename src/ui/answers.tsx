import type { StatusId } from '@/request/status';
import css from './answers.module.css';
import button from './button.module.css';

interface Props {
  actions: readonly { label: string; next: StatusId }[];
  tone: 'hero' | 'row';
  onAnswer: (next: StatusId) => void;
}

export function Answers({ actions, tone, onAnswer }: Props) {
  return (
    <div className={css['answers']} data-tone={tone}>
      {actions.map(({ label, next }, index) => (
        <button key={next} type="button" className={button['button']} data-look={`${tone}-${index === 0 ? 'main' : 'quiet'}`} onClick={() => onAnswer(next)}>
          {label}
        </button>
      ))}
    </div>
  );
}
