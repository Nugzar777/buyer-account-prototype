import { typeset } from '@/lib/format';
import { paymentView } from '@/request/payment';
import type { StatusId } from '@/request/status';
import { Icon } from './icons';
import css from './payment.module.css';

export function Payment({ status, paid }: { status: StatusId; paid: boolean }) {
  const { label, details, isNextStep } = paymentView(status, paid);
  return (
    <section className={css['payment']} data-state={paid ? 'paid' : isNextStep ? 'next' : 'waiting'} aria-label="Статус оплаты">
      <p className={css['caption']}>
        <Icon name="wallet" />
        Статус оплаты
      </p>
      <p className={css['label']}>
        {paid && <Icon name="check" size={18} />}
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
