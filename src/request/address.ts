import { useState } from 'react';
import { STATUSES } from './status';
import type { StatusId } from './status';

/** Состояние демо живёт в адресе, чтобы любое можно было переслать ссылкой: ?state=offer&paid=1 */
export interface DemoState {
  status: StatusId;
  paid: boolean;
}

const isStatus = (value: string | null): value is StatusId => value !== null && Object.hasOwn(STATUSES, value);

export function readDemoState(search: string): DemoState {
  const query = new URLSearchParams(search);
  const status = query.get('state');
  return { status: isStatus(status) ? status : 'matching', paid: query.get('paid') === '1' };
}

export const toSearch = ({ status, paid }: DemoState): string => `?state=${status}${paid ? '&paid=1' : ''}`;

export function useDemoState(): [DemoState, (next: DemoState) => void] {
  const [state, setState] = useState(() => readDemoState(location.search));
  const change = (next: DemoState): void => {
    history.replaceState(null, '', toSearch(next));
    setState(next);
  };
  return [state, change];
}
