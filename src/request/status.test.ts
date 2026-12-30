import { expect, test } from 'vitest';
import { INVOICES } from '@/data/invoices';
import { order } from '@/data/order';
import { REPLACEMENT } from '@/data/replacement';
import { readDemoState, toSearch } from './address';
import { billingOf } from './billing';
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

test('счёт: пока нет согласия на замену, он на девять, потом новый на десять, а к оплаченному отдельный на тройник', () => {
  const shown = ids.flatMap((id) =>
    [false, true].map((paid) => {
      const { invoice, isPaid, addsToNine, payment } = billingOf(id, paid);
      return [id, paid, invoice, isPaid, addsToNine ?? false, payment.label];
    }),
  );
  expect(shown).toEqual([
    ['matching', false, 'nine', false, false, 'Не оплачен'],
    ['matching', true, 'nine', true, false, 'Оплачен'],
    ['offer', false, 'nine', false, false, 'Не оплачен'],
    ['offer', true, 'nine', true, false, 'Оплачен'],
    ['review', false, 'nine', false, false, 'Не оплачен'],
    ['review', true, 'nine', true, false, 'Оплачено частично'],
    ['review-9', false, 'nine', false, false, 'Не оплачен'],
    ['review-9', true, 'nine', true, false, 'Оплачен'],
    ['agreed', false, 'ten', false, false, 'Не оплачен'],
    ['agreed', true, 'tee', false, true, 'Оплачено частично'],
    ['agreed-9', false, 'nine', false, false, 'Не оплачен'],
    ['agreed-9', true, 'nine', true, false, 'Оплачен'],
  ]);
});

test('счета согласованного заказа в сумме дают его итог', () => {
  const { nine, ten, tee } = INVOICES;
  expect([nine.kopecks, ten.kopecks, tee.kopecks]).toEqual([13_178_600, 13_674_600, 496_000]);
  expect(ten.kopecks).toBe(orderTotal('accepted').kopecks);
  expect(nine.kopecks + tee.kopecks).toBe(ten.kopecks);
});

test('оплата становится следующим шагом, только когда заказ согласован и что-то не оплачено', () => {
  expect(ids.filter((id) => billingOf(id, false).payment.isNextStep)).toEqual(['agreed', 'agreed-9']);
  expect(ids.filter((id) => billingOf(id, true).payment.isNextStep)).toEqual(['agreed']);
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
