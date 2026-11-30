/* Shared between the store page (webkit) and the library page box. */

import { PALETTE } from './palette';

export const BOX_TITLE = 'Achievement Insights';
export const BOX_LINK_TEXT = 'Data: SteamHunters ↗';
export const steamHuntersUrl = (appId: number | string) => `https://steamhunters.com/apps/${appId}/achievements`;

export interface BoxData {
  medianMinutes: number | null;
  fastestMinutes: number | null;
  achievementCount: number;
  points: number;
  playersStarted: number;
  playersPerfected: number;
  unobtainableCount: number;
  missable: string[]; // names, unobtainable ones excluded
}

export interface BoxNote {
  kind: 'bad' | 'warn';
  text: string;
  title?: string;
}

// ~45m, ~4.5h, ~89h
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `~${Math.round(minutes)}m`;
  const hours = minutes / 60;
  return hours < 10 ? `~${hours.toFixed(1).replace(/\.0$/, '')}h` : `~${Math.round(hours).toLocaleString()}h`;
}

const time = (minutes: number | null) => (minutes && minutes > 0 ? formatMinutes(minutes) : '–');

export function boxRows(d: BoxData): Array<[string, string]> {
  const pct = d.playersStarted ? ` (${((100 * d.playersPerfected) / d.playersStarted).toFixed(1)}%)` : '';
  return [
    ['Time to 100% (median)', time(d.medianMinutes)],
    ['Fastest 100%', time(d.fastestMinutes)],
    ['Achievements', d.achievementCount.toLocaleString()],
    ['Points', d.points.toLocaleString()],
    ['Players who perfected it', `${d.playersPerfected.toLocaleString()}${pct}`],
  ];
}

export function boxNotes(d: BoxData): BoxNote[] {
  const notes: BoxNote[] = [];
  if (d.unobtainableCount > 0) notes.push({ kind: 'bad', text: `⚠ ${d.unobtainableCount} unobtainable: 100% is not possible` });
  if (d.missable.length) {
    const shown = d.missable.slice(0, 3).join(', ') + (d.missable.length > 3 ? '...' : '');
    notes.push({ kind: 'warn', text: `⚠ ${d.missable.length} missable: ${shown}`, title: d.missable.join(', ') });
  }
  return notes;
}

export const boxCss = (scope: string) => `
${scope} .ach-insights-box-row { display: flex; justify-content: space-between; gap: 12px; padding: 2px 0; }
${scope} .ach-insights-box-row span:last-child { color: ${PALETTE.title}; text-align: right; }
${scope} .ach-insights-box-warn { margin-top: 6px; color: ${PALETTE.warn}; }
${scope} .ach-insights-box-bad { margin-top: 6px; color: ${PALETTE.bad}; }
${scope} .ach-insights-box-muted { color: ${PALETTE.muted}; }
${scope} .ach-insights-box-link { color: ${PALETTE.link}; font-size: 12px; cursor: pointer; text-decoration: none; }
${scope} .ach-insights-box-link:hover { text-decoration: underline; }
`;
