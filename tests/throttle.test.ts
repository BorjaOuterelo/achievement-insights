import { afterEach, beforeEach, expect, jest, test } from 'bun:test';

import { throttle } from '../shared/throttle';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('runs once per interval with the latest arguments', () => {
  const calls: number[] = [];
  const fn = throttle((n: number) => calls.push(n), 100);
  fn(1);
  fn(2);
  fn(3);
  expect(calls).toEqual([]);
  jest.advanceTimersByTime(100);
  expect(calls).toEqual([3]);
  fn(4);
  jest.advanceTimersByTime(100);
  expect(calls).toEqual([3, 4]);
});

test('cancel drops a pending call', () => {
  const calls: number[] = [];
  const fn = throttle((n: number) => calls.push(n), 100);
  fn(1);
  fn.cancel();
  jest.advanceTimersByTime(500);
  expect(calls).toEqual([]);
});
