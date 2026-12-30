import order from './order.json';

export { order };

export type OrderItem = (typeof order.items)[number];
export type PricedItem = Extract<OrderItem, { unitPriceKopecks: number }>;

export const isPriced = (item: OrderItem): item is PricedItem => item.unitPriceKopecks !== null;
