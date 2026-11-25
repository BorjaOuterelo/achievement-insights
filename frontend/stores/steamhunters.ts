import { callable } from '@steambrew/client';
import { isSteamApp } from '../lib/steam';
import { log } from '../utils';
import { readJson, removeKey, writeJson } from '../utils/storage';

const backendGetApp = callable<[{ appId: string }], string>('insights_get_app');

const KEY_PREFIX = 'ach-insights:';
const WEEK = 7 * 24 * 3600 * 1000; // their numbers barely move, no point refetching more often
const RETRY_AFTER_MS = 10 * 60 * 1000;

// times are minutes
export interface SteamHuntersApp {
  found: true;
  name: string;
  medianMinutes: number | null;
  fastestMinutes: number | null;
  points: number;
  achievementCount: number;
  unobtainableCount: number;
  playersStarted: number;
  playersPerfected: number;
}
export type AppResult = SteamHuntersApp | { found: false };

interface Stored<T> { ts: number; data: T }
type Listener = (appId: number) => void;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const numOrNull = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);

function parseApp(r: any): AppResult {
  if (!r || r.notFound || typeof r.name !== 'string') return { found: false };
  return {
    found: true,
    name: r.name,
    medianMinutes: numOrNull(r.medianCompletionTime),
    fastestMinutes: numOrNull(r.fastestCompletionTime),
    points: num(r.points),
    achievementCount: num(r.achievementCount),
    unobtainableCount: num(r.unobtainableAchievementCount),
    playersStarted: num(r.playersStartedCount),
    playersPerfected: num(r.playersPerfectedCount),
  };
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  return `${Math.round(minutes / 60)}h`;
}

const memory = new Map<number, AppResult>();
const failedAt = new Map<number, number>();
const pending = new Map<number, Promise<AppResult | null>>();
const key = (appId: number) => `${KEY_PREFIX}app:${appId}`;

function cachedApp(appId: number): AppResult | undefined {
  const hit = memory.get(appId);
  if (hit !== undefined) return hit;
  const stored = readJson<Stored<AppResult>>(key(appId));
  if (!stored || typeof stored.ts !== 'number') return undefined;
  if (Date.now() - stored.ts > WEEK) {
    removeKey(key(appId));
    return undefined;
  }
  memory.set(appId, stored.data);
  return stored.data;
}

async function fetchApp(appId: number): Promise<AppResult | null> {
  try {
    const raw = JSON.parse(await backendGetApp({ appId: String(appId) }));
    if (raw?.error || raw?.rateLimited) return null;
    const value = parseApp(raw);
    memory.set(appId, value);
    writeJson(key(appId), { ts: Date.now(), data: value });
    return value;
  } catch (e) {
    log('app', appId, e);
    return null;
  }
}

function requestApp(appId: number): Promise<AppResult | null> {
  if (!isSteamApp(appId)) return Promise.resolve(null);
  const hit = cachedApp(appId);
  if (hit !== undefined) return Promise.resolve(hit);
  if (Date.now() - (failedAt.get(appId) ?? -Infinity) < RETRY_AFTER_MS) return Promise.resolve(null);
  let p = pending.get(appId);
  if (!p) {
    p = fetchApp(appId).then((value) => {
      pending.delete(appId);
      if (value === null) failedAt.set(appId, Date.now());
      notify(appId);
      return value;
    });
    pending.set(appId, p);
  }
  return p;
}

export const apps = { cached: cachedApp, request: requestApp };

const listeners = new Set<Listener>();
function notify(appId: number) {
  for (const l of listeners) {
    try { l(appId); } catch (e) { log(e); }
  }
}

export function onDataUpdate(fn: Listener) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
