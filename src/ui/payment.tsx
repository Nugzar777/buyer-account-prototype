import { typeset } from '@/lib/format';
import { billingOf } from '@/request/billing';
import type { StatusId } from '@/request/status';
import { Icon } from './icons';
import css from './payment.module.css';

export function Payment({ status, paid }: { status: StatusId; paid: boolean }) {
  const { label, details, isNextStep } = billingOf(status, paid).payment;
  return (
    <section className={css['payment']} data-state={isNextStep ? 'next' : paid ? 'paid' : 'waiting'} aria-label="Статус оплаты">
      <p className={css['caption']}>
        <Icon name="wallet" />
        Статус оплаты
      </p>
      <p className={css['label']}>
        {label === 'Оплачен' && <Icon name="check" size={18} />}
        {label}
      </p>
      {details.map((line) => (
        <p key={line} className={css['detail']}>
          {typeset(line)}
        </p>
      ))}
    </section>
  );
}
