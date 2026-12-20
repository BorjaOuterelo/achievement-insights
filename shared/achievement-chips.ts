import { PALETTE } from './palette';

export enum Obtainability {
  Obtainable = 0,
  BrokenButObtainable = 1,
  ConditionallyObtainable = 2,
  Unobtainable = 3,
}

// steamhunters tag ids. 16 doesn't exist (removed on their side?)
export const TAG_NAMES: Record<number, string> = {
  1: 'Missable',
  2: 'Multiplayer',
  3: 'Main storyline',
  4: 'Difficulty specific',
  5: 'Difficulty stackable',
  6: 'Time/date specific',
  7: 'Play with developer',
  8: 'Completion',
  9: 'Collectible',
  10: 'Online',
  11: 'Speedrun',
  12: 'Viral',
  13: 'Choice dependent',
  14: 'Grind',
  15: 'Third-party server',
  17: 'Steamworks game server',
  18: 'Startup',
  19: 'In-app purchase',
  20: 'Luck based',
  21: 'Idle',
  22: 'No hit',
  23: 'Stackable',
  24: 'Session host',
  25: 'Requires file modification',
};
export const TAG_MISSABLE = 1;

// shown in yellow
const WARN_TAGS = new Set([1, 2, 10, 13, 14, 15, 20]);

export interface ChipData {
  points: number;
  obtainability: number;
  tagIds: number[];
}

export const CHIPS_CLASS = 'ach-insights-chips';
export const CHIPS_CSS = `
.${CHIPS_CLASS} { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; font-size: 11px; line-height: 16px; }
.${CHIPS_CLASS} span { padding: 0 6px; border-radius: 4px; background: ${PALETTE.chip}; color: ${PALETTE.body}; white-space: nowrap; }
.${CHIPS_CLASS} .ach-insights-points { color: ${PALETTE.accent}; }
.${CHIPS_CLASS} .ach-insights-warn { color: ${PALETTE.warn}; }
.${CHIPS_CLASS} .ach-insights-bad { color: ${PALETTE.bad}; }
`;

// so a unicode ellipsis matches three dots, punctuation differences etc.
// TODO: only works if steam is in english, steamhunters titles are english only
export const normalizeTitle = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export interface ChipOptions {
  points: boolean;
  tags: boolean;
}
const ALL_CHIPS: ChipOptions = { points: true, tags: true };

export function chipsFor(a: ChipData, doc: Document, show: ChipOptions = ALL_CHIPS): HTMLElement {
  const box = doc.createElement('div');
  box.className = CHIPS_CLASS;
  const add = (text: string, cls?: string, title?: string) => {
    const el = doc.createElement('span');
    el.textContent = text;
    if (cls) el.className = cls;
    if (title) el.title = title;
    box.appendChild(el);
  };
  if (show.points) add(`${a.points} pts`, 'ach-insights-points', 'Points (higher = rarer/harder)');
  if (!show.tags) return box;
  if (a.obtainability === Obtainability.Unobtainable) add('Unobtainable', 'ach-insights-bad');
  else if (a.obtainability === Obtainability.ConditionallyObtainable) add('Conditionally obtainable', 'ach-insights-warn');
  else if (a.obtainability === Obtainability.BrokenButObtainable) add('Broken but obtainable', 'ach-insights-warn');
  for (const id of a.tagIds) {
    const name = TAG_NAMES[id];
    if (name) add(name, WARN_TAGS.has(id) ? 'ach-insights-warn' : undefined);
  }
  return box;
}

// finds titles by text because the new achievements ui has no usable classes.
// returns number of rows touched
export function enrichTitles<T extends ChipData & { name: string; apiName: string }>(
  root: HTMLElement,
  list: T[],
  titleAttr: string,
  skip: string,
  show: ChipOptions = ALL_CHIPS,
): number {
  const doc = root.ownerDocument;
  const byName = new Map(list.map((a) => [normalizeTitle(a.name), a]));
  let added = 0;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const title = node.parentElement;
    if (!title || title.hasAttribute(titleAttr) || title.closest(`.${CHIPS_CLASS},${skip}`)) continue;
    const match = byName.get(normalizeTitle(node.textContent ?? ''));
    if (!match) continue;
    const block = title.parentElement;
    if (!block || block.querySelector('.' + CHIPS_CLASS)) continue;
    title.setAttribute(titleAttr, match.apiName);
    block.appendChild(chipsFor(match, doc, show));
    added++;
  }
  return added;
}
