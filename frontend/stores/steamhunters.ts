import { callable } from '@steambrew/client';

import type { Obtainability } from '../../shared/achievement-chips';
import { isSteamApp } from '../lib/steam';
import { log } from '../utils';
import { readJson, removeKey, writeJson } from '../utils/storage';

const backendGetApp = callable<[{ appId: string }], string>('insights_get_app');
const backendGetAchievements = callable<[{ appId: string }], string>('insights_get_achievements');
const backendClearCache = callable<[], string>('insights_clear_cache');

export { Obtainability, TAG_MISSABLE, TAG_NAMES } from '../../shared/achievement-chips';
export { formatMinutes } from '../../shared/insights-box';

const KEY_PREFIX = 'ach-insights:';
const WEEK = 7 * 24 * 3600 * 1000; // their numbers barely move, no point refetching more often
const RETRY_AFTER_MS = 10 * 60 * 1000;
const SPACING_MS = 1000; // max 1 req/s, newest first

/** All times are in minutes. */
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

export interface SteamHuntersAchievement {
  apiName: string;
  name: string;
  description: string;
  points: number;
  steamPercentage: number;
  obtainability: Obtainability;
  tagIds: number[];
}

type Kind = 'app' | 'ach';
interface Stored<T> {
  ts: number;
  data: T;
}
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

function parseAchievements(raw: any): SteamHuntersAchievement[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a) => typeof a?.apiName === 'string')
    .map((a) => ({
      apiName: a.apiName,
      name: String(a.name ?? ''),
      description: String(a.description ?? ''),
      points: num(a.points),
      steamPercentage: num(a.steamPercentage),
      obtainability: num(a.obtainability),
      tagIds: Array.isArray(a.tagIds) ? a.tagIds.filter((t: unknown) => typeof t === 'number') : [],
    }));
}

interface Job {
  run: () => Promise<'done' | 'limited'>;
  id: string;
}

/**
 * Every request to SteamHunters goes through this queue: newest first, at most
 * one per second, paused while the backend reports a rate limit.
 */
const scheduler = (() => {
  const queue: Job[] = [];
  let busy = false;
  let pausedUntil = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const schedule = (ms: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void next();
    }, ms);
  };

  async function next(): Promise<void> {
    if (busy || !queue.length) return;
    const wait = pausedUntil - Date.now();
    if (wait > 0) return schedule(wait);
    const job = queue.shift()!;
    busy = true;
    let outcome = 'done';
    try {
      outcome = await job.run();
    } catch (e) {
      log(e);
    }
    busy = false;
    if (outcome === 'limited') queue.unshift(job);
    schedule(Math.max(pausedUntil - Date.now(), SPACING_MS));
  }

  return {
    add(job: Job) {
      queue.unshift(job);
      if (!busy && !timer) void next();
    },
    // reopened the same game while it was still queued
    promote(id: string) {
      const i = queue.findIndex((j) => j.id === id);
      if (i > 0) queue.unshift(...queue.splice(i, 1));
    },
    pause(seconds: number) {
      pausedUntil = Math.max(pausedUntil, Date.now() + seconds * 1000);
      log('rate limited, waiting', seconds);
    },
  };
})();

function createStore<T>(
  kind: Kind,
  backend: (args: { appId: string }) => Promise<string>,
  parse: (raw: unknown) => T,
  ttl: (v: T) => number,
) {
  const memory = new Map<number, T>();
  const failedAt = new Map<number, number>();
  const pending = new Map<number, Promise<T | null>>();

  const key = (appId: number) => `${KEY_PREFIX}${kind}:${appId}`;

  function cachedValue(appId: number): T | undefined {
    const hit = memory.get(appId);
    if (hit !== undefined) return hit;
    const stored = readJson<Stored<T>>(key(appId));
    if (!stored || typeof stored.ts !== 'number') return undefined;
    if (Date.now() - stored.ts > ttl(stored.data)) {
      removeKey(key(appId));
      return undefined;
    }
    memory.set(appId, stored.data);
    return stored.data;
  }

  async function fetchOne(appId: number): Promise<T | null | 'limited'> {
    try {
      const body = await backend({ appId: String(appId) });
      const raw: unknown = JSON.parse(body);
      if (raw && typeof raw === 'object') {
        const r = raw as any;
        if (r.rateLimited) {
          scheduler.pause(typeof r.retryIn === 'number' ? r.retryIn : 60);
          return 'limited';
        }
        if (r.error) return null;
      }
      const value = parse(raw);
      memory.set(appId, value);
      writeJson(key(appId), { ts: Date.now(), data: value });
      return value;
    } catch (e) {
      log(kind, appId, e);
      return null;
    }
  }

  function request(appId: number): Promise<T | null> {
    if (!isSteamApp(appId)) return Promise.resolve(null);
    const hit = cachedValue(appId);
    if (hit !== undefined) return Promise.resolve(hit);
    if (Date.now() - (failedAt.get(appId) ?? -Infinity) < RETRY_AFTER_MS) return Promise.resolve(null);
    const id = `${kind}:${appId}`;
    const existing = pending.get(appId);
    if (existing) {
      scheduler.promote(id);
      return existing;
    }
    const promise = new Promise<T | null>((resolve) => {
      scheduler.add({
        id,
        run: async () => {
          const value = await fetchOne(appId);
          if (value === 'limited') return 'limited';
          if (value === null) failedAt.set(appId, Date.now());
          pending.delete(appId);
          resolve(value);
          notify(appId);
          return 'done';
        },
      });
    });
    pending.set(appId, promise);
    return promise;
  }

  function clear(): void {
    memory.clear();
    failedAt.clear();
    Object.keys(localStorage)
      .filter((k) => k.startsWith(`${KEY_PREFIX}${kind}:`))
      .forEach(removeKey);
  }

  return { cached: cachedValue, request, clear };
}

const listeners = new Set<Listener>();
function notify(appId: number) {
  for (const l of listeners) {
    try {
      l(appId);
    } catch (e) {
      log(e);
    }
  }
}

export const apps = createStore<AppResult>('app', backendGetApp, parseApp, () => WEEK);
export const achievements = createStore<SteamHuntersAchievement[]>('ach', backendGetAchievements, parseAchievements, () => WEEK);

export function onDataUpdate(fn: Listener) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Drops both client caches and the backend's in-memory one. */
export async function clearDataCache() {
  apps.clear();
  achievements.clear();
  await backendClearCache().catch(log);
}
