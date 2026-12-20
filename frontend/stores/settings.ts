import React from 'react';
import { callable } from '@steambrew/client';

import { log } from '../utils';
import { readJson, writeJson } from '../utils/storage';

// NOTE: webkit can't read localStorage, it gets these through the backend
const backendSetSettings = callable<[{ settings: string }], string>('insights_set_settings');
export function pushSettingsToBackend() {
  backendSetSettings({ settings: JSON.stringify(getSettings()) }).catch(log);
}

export interface Settings {
  badge: boolean;
  tileTime: boolean;
  timeMode: 'median' | 'fastest';
  tilePoints: boolean;
  tileWarnings: boolean;
  tileProgress: boolean;
  libraryBox: boolean;

  sidebarProgress: boolean;
  sidebarPercent: boolean;
  sidebarHalf: boolean;
  libraryFilter: boolean;

  achievementRows: boolean;
  achievementSwitch: boolean;
  achievementRowsShown: boolean; // state of the toolbar switch
  achievementFilter: boolean;
  chipPoints: boolean;
  chipTags: boolean;

  storeBox: boolean;
  communityChips: boolean;
}

type Listener = (settings: Settings) => void;

const KEY = 'ach-insights:settings';
export const DEFAULTS: Settings = {
  badge: true,
  tileTime: true,
  timeMode: 'median',
  tilePoints: true,
  tileWarnings: true,
  tileProgress: true,
  libraryBox: true,
  sidebarProgress: true,
  sidebarPercent: true,
  sidebarHalf: true,
  libraryFilter: true,
  achievementRows: true,
  achievementSwitch: true,
  achievementRowsShown: true,
  achievementFilter: true,
  chipPoints: true,
  chipTags: true,
  storeBox: true,
  communityChips: true,
};
const listeners = new Set<Listener>();
let current: Settings | null = null;

function load(): Settings {
  const stored = readJson<Record<string, unknown>>(KEY) ?? {};
  const s: Record<string, unknown> = { ...DEFAULTS };
  for (const k in DEFAULTS) if (typeof stored[k] === typeof s[k]) s[k] = stored[k];
  if (s.timeMode !== 'median' && s.timeMode !== 'fastest') s.timeMode = DEFAULTS.timeMode;
  return s as unknown as Settings;
}

export function getSettings(): Settings {
  return (current ??= load());
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  current = { ...getSettings(), [key]: value };
  writeJson(KEY, current);
  pushSettingsToBackend();
  for (const fn of listeners) {
    try {
      fn(current);
    } catch (e) {
      log(e);
    }
  }
}

export function subscribeSettings(fn: Listener) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export const useSettings = () => React.useSyncExternalStore(subscribeSettings, getSettings);
