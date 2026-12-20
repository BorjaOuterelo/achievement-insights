/* Parses SteamHunters responses. Shared so the client and the web pages read them the same way. */

import { Obtainability, TAG_MISSABLE } from './achievement-chips';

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

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const minutesOrNull = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);

// the api is undocumented, so check every field
export function parseApp(r: any): AppResult {
  if (!r || r.notFound || typeof r.name !== 'string') return { found: false };
  return {
    found: true,
    name: r.name,
    medianMinutes: minutesOrNull(r.medianCompletionTime),
    fastestMinutes: minutesOrNull(r.fastestCompletionTime),
    points: num(r.points),
    achievementCount: num(r.achievementCount),
    unobtainableCount: num(r.unobtainableAchievementCount),
    playersStarted: num(r.playersStartedCount),
    playersPerfected: num(r.playersPerfectedCount),
  };
}

export function parseAchievements(raw: unknown): SteamHuntersAchievement[] {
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

/** Names of missable achievements that can still be unlocked. */
export const missableNames = (list: SteamHuntersAchievement[] | null | undefined): string[] =>
  (list ?? []).filter((a) => a.tagIds.includes(TAG_MISSABLE) && a.obtainability !== Obtainability.Unobtainable).map((a) => a.name);
