import { expect, test } from 'vitest';
import order from './order.json';

test('учебные данные сходятся: строки, итог, счёт позиций', () => {
  const priced = order.items.filter((item) => item.lineTotalKopecks !== null);
  for (const item of priced) expect((item.unitPriceKopecks ?? 0) * item.quantity).toBe(item.lineTotalKopecks);
  expect(priced.reduce((total, item) => total + (item.lineTotalKopecks ?? 0), 0)).toBe(order.totalKopecks);
  expect(order.totalKopecks).toBe(13_178_600);
  expect([priced.length, order.items.length]).toEqual([order.processedCount, order.totalCount]);
});
