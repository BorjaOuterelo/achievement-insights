import React from 'react';
import { readJson, writeJson } from '../utils/storage';

export interface Settings {
  badge: boolean;
  tileTime: boolean;
  timeMode: 'median' | 'fastest';
  tilePoints: boolean;
  tileWarnings: boolean;
  libraryBox: boolean;

  sidebarProgress: boolean;
  sidebarPercent: boolean;
  libraryFilter: boolean;
}

type Listener = (settings: Settings) => void;

const KEY = 'ach-insights:settings';
export const DEFAULTS: Settings = {
  badge: true,
  tileTime: true,
  timeMode: 'median',
  tilePoints: true,
  tileWarnings: true,
  libraryBox: true,
  sidebarProgress: true,
  sidebarPercent: true,
  libraryFilter: true,
};
const listeners = new Set<Listener>();
let current: Settings | null = null;

function load(): Settings {
  const stored = readJson<Record<string, unknown>>(KEY) ?? {};
  const s: Record<string, unknown> = { ...DEFAULTS };
  for (const k in DEFAULTS) if (typeof stored[k] === typeof s[k]) s[k] = stored[k];
  if (s.timeMode != 'median' && s.timeMode != 'fastest') s.timeMode = DEFAULTS.timeMode;
  return s as unknown as Settings;
}

export function getSettings(): Settings {
  return (current ??= load());
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  current = { ...getSettings(), [key]: value };
  writeJson(KEY, current);
  listeners.forEach((fn) => fn(current!));
}

export function subscribeSettings(fn: Listener) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export const useSettings = () => React.useSyncExternalStore(subscribeSettings, getSettings);
