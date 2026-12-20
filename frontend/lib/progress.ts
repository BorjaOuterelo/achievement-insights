import { log } from '../utils';

export interface Progress {
  unlocked: number;
  total: number;
  percentage: number;
  allUnlocked: boolean;
  setsCompleted: number;
  setsTotal: number;
}

interface RawProgress {
  unlocked?: number;
  total?: number;
  percentage?: number;
  all_unlocked?: boolean;
  groups_completed_base?: number;
  groups_total_base?: number;
  groups_completed_dlc?: number;
  groups_total_dlc?: number;
}

declare global {
  interface Window {
    appAchievementProgressCache?: {
      m_achievementProgress?: { mapCache?: Map<number, RawProgress> };
      QueueCacheUpdate?(appId: number): void;
    };
  }
}

// reads steam's own progress cache. fetchMissing asks *steam* to load it, not steamhunters
export function getProgress(appId: number, fetchMissing = true): Progress | null {
  const cache = window.appAchievementProgressCache;
  const raw = cache?.m_achievementProgress?.mapCache?.get(appId);
  if (!raw) {
    if (!fetchMissing) return null;
    try {
      cache?.QueueCacheUpdate?.(appId);
    } catch (e) {
      log(e);
    }
    return null;
  }
  const total = raw.total ?? 0;
  const unlocked = raw.unlocked ?? 0;
  return {
    unlocked,
    total,
    percentage: raw.percentage ?? (total ? (100 * unlocked) / total : 0),
    allUnlocked: !!raw.all_unlocked || (total > 0 && unlocked >= total),
    setsCompleted: (raw.groups_completed_base ?? 0) + (raw.groups_completed_dlc ?? 0),
    setsTotal: (raw.groups_total_base ?? 0) + (raw.groups_total_dlc ?? 0),
  };
}
