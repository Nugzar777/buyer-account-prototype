import sheet from '@/assets/invoice.webp';
import { order } from '@/data/order';
import { formatKopecks, positions, typeset } from '@/lib/format';
import type { LastItem } from '@/request/status';
import button from './button.module.css';
import { Icon } from './icons';
import css from './invoice-card.module.css';

/** Путь в данных начинается с «/». Делаем его относительным, чтобы страница работала и в подпапке. */
const file = import.meta.env.BASE_URL + order.invoice.url.replace(/^\//, '');

export function InvoiceCard({ lastItem }: { lastItem: LastItem }) {
  const covers =
    lastItem === 'declined' ? positions(order.processedCount) : `${order.processedCount} из ${positions(order.totalCount)}`;
  return (
    <section className={css['card']} aria-label="Счёт">
      <img className={css['sheet']} src={sheet} alt="" width={64} height={90} />
      <div className={css['summary']}>
        <p>{typeset(`Счёт на ${covers}`)}</p>
        <p className={css['total']}>{formatKopecks(order.totalKopecks)}</p>
        <p>{order.invoice.number}</p>
      </div>
      <a className={button['button']} data-look="dark" href={file} download={`${order.invoice.number}.pdf`}>
        <Icon name="download" />
        Скачать счёт, PDF
      </a>
      <p className={css['terms']}>{typeset('Оплата счёта означает согласие с его 9 позициями. Счёт учебный, по-настоящему платить не нужно.')}</p>
    </section>
  );
}
