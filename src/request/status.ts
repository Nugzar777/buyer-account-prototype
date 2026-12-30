import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { formatEta, formatKopecks } from '@/lib/format';

export const STAGES = ['Заявка получена', 'Подбор товаров', 'Ваша проверка', 'Заказ согласован'] as const;

/** Что решено по позиции, для которой нет точного товара. */
export type LastItem = 'searching' | 'offered' | 'accepted' | 'declined';

export type StatusId = 'matching' | 'offer' | 'review' | 'review-9' | 'agreed' | 'agreed-9';

interface Status {
  /** Номер текущего этапа в STAGES: предыдущие пройдены, следующие впереди. */
  stage: 1 | 2 | 3;
  lastItem: LastItem;
  title: string;
  /** Что происходит и что дальше. */
  text: string;
  warning?: string;
  /** Есть действия значит ждём ответ покупателя. Первое главное. */
  actions: readonly { label: string; next: StatusId }[];
  notes: readonly [string, string, string, string];
  /**
   * Что меняется, когда счёт на девять позиций оплачен. Оплата означает согласие с ними,
   * поэтому дальше спрашиваем только об оставшемся. Этап и его подписи от оплаты не зависят.
   */
  whenPaid: { title?: string; text: string; actions?: Status['actions'] };
}

const invoiceTotal = formatKopecks(order.totalKopecks);
const replacementTotal = formatKopecks(REPLACEMENT.lineTotalKopecks);
const fullTotal = formatKopecks(order.totalKopecks + REPLACEMENT.lineTotalKopecks);

const secondInvoiceEta = formatEta(REPLACEMENT.shippingEta);

const RECEIVED = 'Список из 10 позиций у нас';
const CONSENT_LEFT = 'Осталось ваше согласие';
const AFTER_CONSENT = 'После вашего согласия';
const FIXED = 'Состав и цены больше не меняются';
const CHANGE_ANSWER = { label: 'Изменить ответ по тройнику', next: 'offer' } as const;

/** Этапы, заголовки, действия и переходы. Подписи отдельных частей страницы лежат рядом с этими частями. */
export const STATUSES: Record<StatusId, Status> = {
  matching: {
    stage: 1,
    lastItem: 'searching',
    title: 'Подобрали 9 из 10 позиций',
    text: 'Ищем последнюю: тройник DN160/110, 45°. Отвечать не нужно. Счёт на 9 позиций можно оплатить уже сейчас, десятая увеличит итог и придёт отдельным счётом.',
    whenPaid: {
      text: 'Ищем последнюю: тройник DN160/110, 45°. Отвечать не нужно. Остальные 9 оплачены, готовим их к отгрузке.',
    },
    actions: [],
    notes: [RECEIVED, 'Нашли 9, ищем последнюю', 'Вы проверите предложение', AFTER_CONSENT],
  },
  offer: {
    stage: 1,
    lastItem: 'offered',
    title: 'Нужен ваш ответ по одной позиции',
    text: `Точного тройника DN160/110 с углом 45° нет. Есть похожий, с углом 87°: 4 шт. за ${replacementTotal}, отгрузка через ${secondInvoiceEta}.`,
    whenPaid: {
      text: `Остальные 9 оплачены, готовим их к отгрузке. Точного тройника DN160/110 с углом 45° нет. Есть похожий, с углом 87°: 4 шт. за ${replacementTotal}, отгрузка через ${secondInvoiceEta}.`,
    },
    warning: 'Сначала проверьте, подойдёт ли угол 87° в вашем проекте: по заявке мы этого не видим.',
    actions: [
      { label: 'Принять замену', next: 'review' },
      { label: 'Продолжить без тройника', next: 'review-9' },
    ],
    notes: [RECEIVED, 'Берём замену или нет?', 'Вы проверите предложение', AFTER_CONSENT],
  },
  review: {
    stage: 2,
    lastItem: 'accepted',
    title: 'Предложение готово, проверьте',
    text: `Вы приняли замену, у всех 10 позиций есть цена. Итого ${fullTotal}: счёт на ${invoiceTotal} и ещё ${replacementTotal} за тройник отдельным счётом.`,
    actions: [{ label: 'Согласовать заказ', next: 'agreed' }, CHANGE_ANSWER],
    notes: [RECEIVED, 'Есть цены на все 10 позиций', CONSENT_LEFT, AFTER_CONSENT],
    whenPaid: {
      title: 'Осталось согласовать тройник',
      text: `Счёт на 9 позиций оплачен, готовим их к отгрузке. После согласия пришлём счёт на ${replacementTotal} за тройник с углом 87°.`,
      actions: [{ label: 'Согласовать тройник', next: 'agreed' }, CHANGE_ANSWER],
    },
  },
  'review-9': {
    stage: 2,
    lastItem: 'declined',
    title: 'Проверьте заказ на 9 позиций',
    text: 'Тройник DN160/110 не поставим: точного нет, от замены вы отказались. Сумма счёта прежняя, состав и сроки в таблице ниже.',
    actions: [{ label: 'Согласовать 9 позиций', next: 'agreed-9' }, CHANGE_ANSWER],
    notes: [RECEIVED, 'Нашли 9, одна исключена', CONSENT_LEFT, AFTER_CONSENT],
    whenPaid: {
      title: 'Осталось подтвердить заказ без тройника',
      text: 'Счёт на 9 позиций оплачен, готовим их к отгрузке. Подтвердите, что тройник DN160/110 не нужен, и доплачивать не придётся.',
      actions: [{ label: 'Подтвердить без тройника', next: 'agreed-9' }, CHANGE_ANSWER],
    },
  },
  agreed: {
    stage: 3,
    lastItem: 'accepted',
    title: 'Заказ согласован',
    text: `Дальше оплатите счёт на ${invoiceTotal}: срок отгрузки считаем со дня оплаты. Счёт за тройник на ${replacementTotal} готовим отдельно.`,
    whenPaid: {
      text: `Счёт на 9 позиций оплачен, готовим их к отгрузке. Счёт за тройник на ${replacementTotal} готовим отдельно.`,
    },
    actions: [],
    notes: [RECEIVED, 'Есть цены на все 10 позиций', 'Вы согласовали 10 позиций', FIXED],
  },
  'agreed-9': {
    stage: 3,
    lastItem: 'declined',
    title: 'Заказ согласован',
    text: `Дальше оплатите счёт на ${invoiceTotal}: срок отгрузки считаем со дня оплаты.`,
    whenPaid: { text: 'Счёт оплачен, готовим все 9 позиций к отгрузке. Сроки в таблице.' },
    actions: [],
    notes: [RECEIVED, 'Нашли 9, одна исключена', 'Вы согласовали 9 позиций', FIXED],
  },
};

/** Метка у текущего этапа. Про оплату здесь ни слова: у неё свой блок. */
export function stageBadge({ stage, actions }: Status): string {
  if (actions.length > 0) return 'Ждём ваш ответ';
  return stage === STAGES.length - 1 ? 'Готово' : 'Сейчас';
}

/** Сколько позиций в заказе и на какую сумму при текущем решении по последней. */
export function orderTotal(lastItem: LastItem): { count: number; kopecks: number } {
  return lastItem === 'accepted'
    ? { count: order.totalCount, kopecks: order.totalKopecks + REPLACEMENT.lineTotalKopecks }
    : { count: order.processedCount, kopecks: order.totalKopecks };
}
