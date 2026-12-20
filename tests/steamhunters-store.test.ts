import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, test } from 'bun:test';

import { apps, onDataUpdate } from '../frontend/stores/steamhunters';
import { backend, flush } from './setup';

const DAY = 24 * 3600 * 1000;
const appBody = (name: string) => JSON.stringify({ name, achievementCount: 10 });

let calls: string[];
let answer: (appId: string) => string;

// one fake clock for the whole file: the queue remembers times across tests
beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

beforeEach(() => {
  localStorage.clear();
  apps.clear();
  calls = [];
  answer = (appId) => appBody(`Game ${appId}`);
  backend.insights_get_app = ({ appId }: { appId: string }) => {
    calls.push(appId);
    return answer(appId);
  };
});

afterEach(async () => {
  // let anything still queued finish so the next test starts with an idle queue
  for (let i = 0; i < 20; i++) {
    jest.advanceTimersByTime(60_000);
    await flush();
  }
});

const tick = async (ms: number) => {
  jest.advanceTimersByTime(ms);
  await flush();
};

describe('cache', () => {
  test('a fetched game is served from cache without another request', async () => {
    expect(await apps.request(101)).toMatchObject({ found: true, name: 'Game 101' });
    await tick(1000);
    expect(await apps.request(101)).toMatchObject({ name: 'Game 101' });
    expect(calls).toEqual(['101']);
  });

  test('a stored entry is used for a week, then fetched again', async () => {
    localStorage.setItem('ach-insights:app:102', JSON.stringify({ ts: Date.now(), data: { found: true, name: 'Stored' } }));
    expect(apps.cached(102)).toMatchObject({ name: 'Stored' });

    apps.clear();
    localStorage.setItem('ach-insights:app:102', JSON.stringify({ ts: Date.now() - 8 * DAY, data: { found: true, name: 'Old' } }));
    expect(apps.cached(102)).toBeUndefined();
    expect(await apps.request(102)).toMatchObject({ name: 'Game 102' });
  });

  test('clear() only removes our cached games', async () => {
    localStorage.setItem('ach-insights:app:103', '{}');
    localStorage.setItem('ach-insights:settings', '{}');
    localStorage.setItem('other-plugin:key', '{}');
    apps.clear();
    expect(Object.keys(localStorage).sort()).toEqual(['ach-insights:settings', 'other-plugin:key']);
  });

  test('does not request ids that are not Steam apps', async () => {
    expect(await apps.request(0)).toBeNull();
    expect(await apps.request(-5)).toBeNull();
    expect(await apps.request(1.5)).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe('queue', () => {
  test('sends at most one request a second, newest first', async () => {
    apps.request(201);
    apps.request(202);
    apps.request(203);
    await flush();
    expect(calls).toEqual(['201']);

    await tick(999);
    expect(calls).toEqual(['201']);
    await tick(1);
    expect(calls).toEqual(['201', '203']);
    await tick(1000);
    expect(calls).toEqual(['201', '203', '202']);
  });

  test('asking again for a queued game moves it to the front and shares the request', async () => {
    apps.request(211);
    const first = apps.request(212);
    apps.request(213);
    const again = apps.request(212);
    await flush();
    await tick(1000);
    expect(calls).toEqual(['211', '212']);
    expect(await again).toEqual(await first);
  });

  test('notifies listeners when a game arrives', async () => {
    const seen: number[] = [];
    const stop = onDataUpdate((id) => seen.push(id));
    await apps.request(221);
    stop();
    expect(seen).toEqual([221]);
  });
});

describe('errors and rate limits', () => {
  test('pauses on a rate limit, then retries the same game', async () => {
    let limited = true;
    answer = (appId) => (limited ? JSON.stringify({ rateLimited: true, retryIn: 30 }) : appBody(`Game ${appId}`));
    const result = apps.request(301);
    apps.request(302);
    await flush();
    expect(calls).toEqual(['301']);

    limited = false;
    await tick(29_999);
    expect(calls).toEqual(['301']);
    await tick(1);
    expect(calls).toEqual(['301', '301']);
    expect(await result).toMatchObject({ name: 'Game 301' });
    await tick(1000);
    expect(calls).toEqual(['301', '301', '302']);
  });

  test('after an error, waits 10 minutes before asking again', async () => {
    answer = () => JSON.stringify({ error: true });
    expect(await apps.request(311)).toBeNull();
    await tick(1000);
    expect(await apps.request(311)).toBeNull();
    expect(calls).toEqual(['311']);

    answer = (appId) => appBody(`Game ${appId}`);
    await tick(10 * 60 * 1000);
    expect(await apps.request(311)).toMatchObject({ name: 'Game 311' });
    expect(calls).toEqual(['311', '311']);
  });

  test('a broken response counts as an error, not a crash', async () => {
    answer = () => 'not json';
    expect(await apps.request(321)).toBeNull();
  });

  test('a game SteamHunters does not know is cached as not found', async () => {
    answer = () => JSON.stringify({ notFound: true });
    expect(await apps.request(331)).toEqual({ found: false });
    await tick(1000);
    expect(await apps.request(331)).toEqual({ found: false });
    expect(calls).toEqual(['331']);
  });
});
