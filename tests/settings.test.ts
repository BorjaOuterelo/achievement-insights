import { expect, test } from 'bun:test';

import { backend, flush } from './setup';

type SettingsModule = typeof import('../frontend/stores/settings');
// a separate copy of the module per test, so each one reads localStorage from scratch
const freshSettings = (tag: string) => import(`../frontend/stores/settings?${tag}`) as Promise<SettingsModule>;

test('loads saved settings, falling back to defaults for bad values', async () => {
  localStorage.setItem('ach-insights:settings', JSON.stringify({ badge: 'yes', tileTime: false, timeMode: 'slowest', unknown: 1 }));
  const { DEFAULTS, getSettings } = await freshSettings('load');
  const s = getSettings();
  expect(s.badge).toBe(DEFAULTS.badge);
  expect(s.tileTime).toBe(false);
  expect(s.timeMode).toBe('median');
  expect('unknown' in s).toBe(false);
});

test('a corrupt saved value gives the defaults', async () => {
  localStorage.setItem('ach-insights:settings', '{not json');
  const { DEFAULTS, getSettings } = await freshSettings('corrupt');
  expect(getSettings()).toEqual(DEFAULTS);
});

test('setSetting saves, tells the backend and reaches every listener even if one throws', async () => {
  localStorage.clear();
  const pushed: string[] = [];
  backend.insights_set_settings = ({ settings }: { settings: string }) => {
    pushed.push(settings);
    return 'ok';
  };
  const { setSetting, subscribeSettings } = await freshSettings('set');
  const seen: boolean[] = [];
  subscribeSettings(() => {
    throw new Error('broken feature');
  });
  subscribeSettings((s) => seen.push(s.badge));

  setSetting('badge', false);
  await flush();

  expect(seen).toEqual([false]);
  expect(JSON.parse(localStorage.getItem('ach-insights:settings')!).badge).toBe(false);
  expect(JSON.parse(pushed[0]).badge).toBe(false);
});
