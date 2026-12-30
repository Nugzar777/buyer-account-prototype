import { expect, test } from 'vitest';
import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { readDemoState, toSearch } from './address';
import { paymentView } from './payment';
import { orderTotal, stageBadge, STATUSES } from './status';
import type { StatusId } from './status';

const ids = Object.keys(STATUSES) as StatusId[];

test('переходы: назад можно только к ответу о замене, а из согласованной выхода нет', () => {
  const steps = ids.flatMap((id) => STATUSES[id].actions.map(({ next }) => [id, next] as const));
  const back = steps.filter(([from, to]) => STATUSES[to].stage <= STATUSES[from].stage);
  expect(back).toEqual([
    ['review', 'offer'],
    ['review-9', 'offer'],
  ]);
  expect(steps.filter(([from]) => from.startsWith('agreed'))).toEqual([]);
});

test('метка этапа говорит о действии, а не об оплате', () => {
  expect(ids.map((id) => stageBadge(STATUSES[id]))).toEqual([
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

test('оплата: до согласования счёт можно оплатить сразу, второй виден после согласия на замену, следующий шаг только у согласованного неоплаченного заказа', () => {
  for (const id of ids.filter((status) => STATUSES[status].stage < 3)) {
    expect(paymentView(id, false).details[0]).toContain('можно оплатить');
    expect(paymentView(id, true).details[0]).not.toContain('можно оплатить');
  }
  const withSecondInvoice = ids.filter((id) => paymentView(id, false).details.length === 2);
  expect(withSecondInvoice).toEqual(['review', 'agreed']);
  expect(paymentView('agreed', true).label).toBe('Оплачено 9 из 10');
  expect(paymentView('agreed-9', true).label).toBe('Оплачен');
  expect(ids.filter((id) => paymentView(id, false).isNextStep)).toEqual(['agreed', 'agreed-9']);
  expect(ids.filter((id) => paymentView(id, true).isNextStep)).toEqual([]);
});

test('после оплаты девяти позиций их больше не просят согласовать', () => {
  const asked = ids.flatMap((id) => STATUSES[id].whenPaid.actions ?? STATUSES[id].actions).map(({ label }) => label);
  expect(asked.filter((label) => /заказ$|9 позиций/.test(label))).toEqual([]);
  for (const id of ids) {
    const { actions, whenPaid } = STATUSES[id];
    expect((whenPaid.actions ?? actions).map(({ next }) => next)).toEqual(actions.map(({ next }) => next));
  }
});

test('состояние демо читается из адреса и пишется обратно', () => {
  for (const status of ids) expect(readDemoState(toSearch({ status, paid: true }))).toEqual({ status, paid: true });
  expect(readDemoState('?state=toString&paid=yes')).toEqual({ status: 'matching', paid: false });
});
