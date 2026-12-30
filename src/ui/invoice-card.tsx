import { INVOICES } from '@/data/invoices';
import type { InvoiceId } from '@/data/invoices';
import { order } from '@/data/order';
import { formatKopecks, positions, typeset } from '@/lib/format';
import { billingOf } from '@/request/billing';
import { STATUSES } from '@/request/status';
import type { StatusId } from '@/request/status';
import button from './button.module.css';
import { Icon } from './icons';
import css from './invoice-card.module.css';

/** Путь в данных начинается с «/». Делаем его относительным, чтобы страница работала и в подпапке. */
const fileOf = (id: InvoiceId): { href: string; download: string } => ({
  href: import.meta.env.BASE_URL + INVOICES[id].url.replace(/^\//, ''),
  download: INVOICES[id].filename,
});

export function InvoiceCard({ status, paid }: { status: StatusId; paid: boolean }) {
  const { invoice, isPaid, addsToNine, note } = billingOf(status, paid);
  const { title, number, kopecks, sheet } = INVOICES[invoice];
  const isNine = invoice === 'nine';
  const coversPart = isNine && STATUSES[status].lastItem !== 'declined';
  return (
    <section className={css['card']} aria-label="Счёт">
      <img className={css['sheet']} src={sheet} alt="" width={64} height={90} />
      <div className={css['summary']}>
        <p>{typeset(coversPart ? `Счёт на ${order.processedCount} из ${positions(order.totalCount)}` : title)}</p>
        <p className={css['total']}>
          {formatKopecks(kopecks)}
          {isPaid && <Paid />}
        </p>
        <p>{number}</p>
      </div>
      <a className={button['button']} data-look="dark" {...fileOf(invoice)}>
        <Icon name="download" />
        Скачать счёт, PDF
      </a>
      {addsToNine && (
        <p className={css['nine']}>
          <a {...fileOf('nine')}>
            <Icon name="download" size={16} />
            {typeset(INVOICES.nine.title)}
          </a>
          <Paid />
        </p>
      )}
      <div className={css['notes']}>
        <p>{typeset(note)}</p>
        <p>{typeset(termsOf(isNine, isPaid))}</p>
      </div>
    </section>
  );
}

function Paid() {
  return (
    <span className={css['paid']}>
      <Icon name="check" size={16} />
      Оплачен
    </span>
  );
}

/** Счёт из задания и после «оплаты» в демо остаётся с надписью «не оплачено»: файл мы не меняем. */
function termsOf(isNine: boolean, isPaid: boolean): string {
  if (!isNine) return 'Счёт учебный, пример для демо.';
  if (isPaid) return 'Счёт учебный, в PDF всегда указано «не оплачено».';
  return 'Оплата означает согласие с 9 позициями. Счёт учебный.';
}
