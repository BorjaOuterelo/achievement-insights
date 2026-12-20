import { describe, expect, test } from 'bun:test';

import { Obtainability, TAG_MISSABLE } from '../shared/achievement-chips';
import { missableNames, parseAchievements, parseApp, SteamHuntersAchievement } from '../shared/steamhunters-data';

describe('parseApp', () => {
  test('reads a full response', () => {
    expect(
      parseApp({
        name: 'Portal',
        medianCompletionTime: 300,
        fastestCompletionTime: 90,
        points: 450,
        achievementCount: 15,
        unobtainableAchievementCount: 0,
        playersStartedCount: 1000,
        playersPerfectedCount: 250,
      }),
    ).toEqual({
      found: true,
      name: 'Portal',
      medianMinutes: 300,
      fastestMinutes: 90,
      points: 450,
      achievementCount: 15,
      unobtainableCount: 0,
      playersStarted: 1000,
      playersPerfected: 250,
    });
  });

  test('treats not found, null and nameless responses as not found', () => {
    expect(parseApp({ notFound: true })).toEqual({ found: false });
    expect(parseApp(null)).toEqual({ found: false });
    expect(parseApp({ points: 10 })).toEqual({ found: false });
  });

  test('defaults bad numbers instead of passing them on', () => {
    const app = parseApp({ name: 'X', points: 'many', achievementCount: NaN, medianCompletionTime: 0, fastestCompletionTime: -5 });
    expect(app).toMatchObject({ found: true, points: 0, achievementCount: 0, medianMinutes: null, fastestMinutes: null });
  });
});

describe('parseAchievements', () => {
  test('returns [] for anything but an array', () => {
    expect(parseAchievements({ notFound: true })).toEqual([]);
    expect(parseAchievements(null)).toEqual([]);
  });

  test('drops entries without an apiName and fills missing fields', () => {
    const list = parseAchievements([
      { apiName: 'A', name: 'First' },
      { name: 'no api name' },
      null,
      { apiName: 'B', tagIds: [1, 'x', 14] },
    ]);
    expect(list).toEqual([
      { apiName: 'A', name: 'First', description: '', points: 0, steamPercentage: 0, obtainability: 0, tagIds: [] },
      { apiName: 'B', name: '', description: '', points: 0, steamPercentage: 0, obtainability: 0, tagIds: [1, 14] },
    ]);
  });
});

describe('missableNames', () => {
  const a = (name: string, tagIds: number[], obtainability = Obtainability.Obtainable): SteamHuntersAchievement => ({
    apiName: name,
    name,
    description: '',
    points: 0,
    steamPercentage: 0,
    obtainability,
    tagIds,
  });

  test('lists missable achievements that can still be unlocked', () => {
    const list = [a('Missable', [TAG_MISSABLE]), a('Grind', [14]), a('Gone', [TAG_MISSABLE], Obtainability.Unobtainable)];
    expect(missableNames(list)).toEqual(['Missable']);
  });

  test('handles a list that is still loading or failed', () => {
    expect(missableNames(undefined)).toEqual([]);
    expect(missableNames(null)).toEqual([]);
  });
});
