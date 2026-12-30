/**
 * Чего нет в данных заявки: замена для позиции 10, её цена и срок.
 * Нужны, чтобы показать состояния после подбора. На странице помечены как условные.
 */
export const REPLACEMENT = {
  itemId: 10,
  name: 'Тройник ПВХ DN160/110, 87°',
  unitPriceKopecks: 124_000,
  lineTotalKopecks: 496_000,
  shippingEta: '5-7 рабочих дней после оплаты',
} as const;

export const REPLACEMENT_NOTE = 'Замена, её цена и срок условные, для показа';
