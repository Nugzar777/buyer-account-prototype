import { expect, test } from 'vitest';
import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { readDemoState, toSearch } from './address';
import { paymentView } from './payment';
import { orderTotal, stageBadge, STATUSES, statusOf } from './status';
import type { StatusId } from './status';

const ids = Object.keys(STATUSES) as StatusId[];

test('каждый ответ покупателя двигает заявку вперёд, а из согласованной выхода нет', () => {
  const steps = ids.flatMap((id) => statusOf(id).actions.map(({ next }) => [id, next] as const));
  for (const [from, to] of steps) expect(statusOf(to).stage, `${from} → ${to}`).toBeGreaterThan(statusOf(from).stage);
  expect(steps.filter(([from]) => from.startsWith('agreed'))).toEqual([]);
  expect(steps.map(([, to]) => to)).toEqual(['review', 'review-9', 'agreed', 'agreed-9']);
});

test('метка этапа говорит о действии, а не об оплате', () => {
  expect(ids.map((id) => stageBadge(statusOf(id)))).toEqual([
    'Сейчас',
    'Ждём ваш ответ',
    'Ждём ваш ответ',
    'Ждём ваш ответ',
    'Готово',
    'Готово',
  ]);
});

test('цена замены попадает в итог только после согласия', () => {
  expect(orderTotal('searching')).toEqual({ count: 9, kopecks: 13_178_600 });
  expect(orderTotal('offered')).toEqual({ count: 9, kopecks: 13_178_600 });
  expect(orderTotal('accepted')).toEqual({ count: 10, kopecks: 13_674_600 });
  expect(orderTotal('declined')).toEqual({ count: 9, kopecks: 13_178_600 });
});

test('сумма замены посчитана на количество из заявки', () => {
  const asked = order.items.find((item) => item.id === REPLACEMENT.itemId);
  expect(REPLACEMENT.unitPriceKopecks * (asked?.quantity ?? 0)).toBe(REPLACEMENT.lineTotalKopecks);
});

test('оплата: второй счёт виден после согласия на замену, следующий шаг только у согласованного неоплаченного заказа', () => {
  expect(paymentView('review', false).details).toHaveLength(2);
  expect(paymentView('review-9', true).details).toEqual(['Счёт на 9\u00A0позиций']);
  expect(ids.filter((id) => paymentView(id, false).isNextStep)).toEqual(['agreed', 'agreed-9']);
  expect(ids.filter((id) => paymentView(id, true).isNextStep)).toEqual([]);
});

test('состояние демо читается из адреса и пишется обратно', () => {
  for (const status of ids) expect(readDemoState(toSearch({ status, paid: true }))).toEqual({ status, paid: true });
  expect(readDemoState('?state=toString&paid=yes')).toEqual({ status: 'matching', paid: false });
});
