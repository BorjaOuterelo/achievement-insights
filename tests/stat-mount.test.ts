import { beforeEach, expect, test } from 'bun:test';
import { Window } from 'happy-dom';

import { keepAfterSteamStats } from '../frontend/lib/stat-mount';

let section: HTMLElement;

const stat = (name: string) => {
  const el = section.ownerDocument.createElement('div');
  el.textContent = name;
  return el;
};
const ours = (name: string, order: number) => {
  const el = stat(name);
  el.dataset.achInsightsOrder = String(order);
  return el;
};
const names = () => Array.from(section.children).map((el) => el.textContent);

beforeEach(() => {
  section = new Window().document.createElement('div') as unknown as HTMLElement;
});

test('a stat Steam adds late goes before our tile', () => {
  const tile = ours('tile', 1);
  section.append(stat('play time'), tile);
  section.append(stat('achievements')); // Steam renders it once its data loads

  keepAfterSteamStats(section, tile, 1);

  expect(names()).toEqual(['play time', 'achievements', 'tile']);
});

test('leaves the tile alone when it is already last', () => {
  const tile = ours('tile', 1);
  section.append(stat('play time'), stat('achievements'), tile);
  const before = section.lastElementChild;

  keepAfterSteamStats(section, tile, 1);

  expect(section.lastElementChild).toBe(before);
  expect(names()).toEqual(['play time', 'achievements', 'tile']);
});

test('keeps several of our stats in order, after all of Steam’s', () => {
  const a = ours('a', 1);
  const b = ours('b', 2);
  section.append(stat('play time'), a, b, stat('achievements'));

  // each mount runs its own check on every scan
  for (let i = 0; i < 3; i++) {
    keepAfterSteamStats(section, b, 2);
    keepAfterSteamStats(section, a, 1);
  }

  expect(names()).toEqual(['play time', 'achievements', 'a', 'b']);
});
