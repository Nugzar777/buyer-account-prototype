import type { DemoState } from '@/request/address';
import type { StatusId } from '@/request/status';
import css from './demo-bar.module.css';

const OPTIONS = [
  { id: 'matching', label: 'Подбор, 9 из 10' },
  { id: 'offer', label: 'Есть замена' },
  { id: 'review', label: 'Предложение готово' },
  { id: 'review-9', label: 'Без десятой' },
  { id: 'agreed', label: 'Согласовано' },
] as const satisfies readonly { id: StatusId; label: string }[];

interface Props {
  demo: DemoState;
  canReplay: boolean;
  onChange: (demo: DemoState) => void;
  onReplay: () => void;
}

/** Не часть кабинета: переключает состояния, чтобы их можно было посмотреть без сервера. */
export function DemoBar({ demo, canReplay, onChange, onReplay }: Props) {
  const selected = demo.status === 'agreed-9' ? 'agreed' : demo.status;
  const choose = (value: string): void => {
    const option = OPTIONS.find(({ id }) => id === value);
    if (option && option.id !== selected) onChange({ ...demo, status: option.id });
  };
  return (
    <aside className={css['bar']} aria-label="Панель проверяющего">
      <b>Панель проверяющего</b>
      <fieldset className={css['states']} aria-label="Состояние заявки">
        {OPTIONS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={id === selected} onClick={() => choose(id)}>
            {label}
          </button>
        ))}
      </fieldset>
      <select aria-label="Состояние заявки" value={selected} onChange={(event) => choose(event.target.value)}>
        {OPTIONS.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <label className={css['paid']}>
        <input type="checkbox" checked={demo.paid} onChange={(event) => onChange({ ...demo, paid: event.target.checked })} />
        Счёт оплачен
      </label>
      <button type="button" className={css['replay']} disabled={!canReplay} onClick={onReplay}>
        Собрать ещё раз
      </button>
      <p>Смоделировано всё, кроме первого</p>
    </aside>
  );
}
