import { describe, expect, test } from 'bun:test';

import { BoxData, boxNotes, boxRows, formatMinutes } from '../shared/insights-box';

describe('formatMinutes', () => {
  test.each([
    [45, '~45m'],
    [59.6, '~60m'],
    [60, '~1h'],
    [270, '~4.5h'],
    [5340, '~89h'],
    [90000, '~1,500h'],
  ])('%p minutes → %p', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text);
  });
});

const data: BoxData = {
  medianMinutes: 270,
  fastestMinutes: null,
  achievementCount: 1200,
  points: 4500,
  playersStarted: 200,
  playersPerfected: 3,
  unobtainableCount: 0,
  missable: [],
};

describe('boxRows', () => {
  test('formats each row, with a dash for unknown times', () => {
    expect(boxRows(data)).toEqual([
      ['Time to 100% (median)', '~4.5h'],
      ['Fastest 100%', '–'],
      ['Achievements', '1,200'],
      ['Points', '4,500'],
      ['Players who perfected it', '3 (1.5%)'],
    ]);
  });

  test('leaves the percentage out when nobody started', () => {
    expect(boxRows({ ...data, playersStarted: 0, playersPerfected: 0 })[4]).toEqual(['Players who perfected it', '0']);
  });
});

describe('boxNotes', () => {
  test('no notes when 100% is possible and nothing is missable', () => {
    expect(boxNotes(data)).toEqual([]);
  });

  test('warns about unobtainable and missable achievements', () => {
    const notes = boxNotes({ ...data, unobtainableCount: 2, missable: ['A', 'B', 'C', 'D'] });
    expect(notes).toEqual([
      { kind: 'bad', text: '⚠ 2 unobtainable: 100% is not possible' },
      { kind: 'warn', text: '⚠ 4 missable: A, B, C...', title: 'A, B, C, D' },
    ]);
  });
});
