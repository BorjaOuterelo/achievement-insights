import { expect, test } from 'bun:test';

import { TIME_BUCKETS, timeBucket } from '../frontend/features/library-filter/filter-patch';

// users' dynamic collections store these by position: never reorder or remove, only append
test('bucket order is stable', () => {
  expect(TIME_BUCKETS.slice(0, 4).map((b) => b.label)).toEqual(['Under 5h', '5–20h', '20–50h', '50h+']);
});

test.each([
  [1, 1],
  [299, 1],
  [300, 2],
  [1199, 2],
  [1200, 3],
  [2999, 3],
  [3000, 4],
  [100000, 4],
])('%p minutes is option %p', (minutes, option) => {
  expect(timeBucket(minutes)).toBe(option);
});
