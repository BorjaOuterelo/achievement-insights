import React from 'react';

import { PALETTE } from '../../../../shared/palette';
import { getTooltip } from '../../../components/tooltip';
import { useStore } from '../../../hooks/use-store';
import { BADGE_SVG } from '../../../lib/achievement-icon';
import { getProgress, Progress } from '../../../lib/progress';
import { StatClasses } from '../../../lib/stat-mount';
import { openSteamHunters } from '../../../lib/steam';
import { Settings, useSettings } from '../../../stores/settings';
import { achievements, AppResult, apps, formatMinutes, missableNames, SteamHuntersAchievement } from '../../../stores/steamhunters';
import { cn } from '../../../utils';

const MUTED = PALETTE.muted;
const WARN = PALETTE.warn;
const BAD = PALETTE.bad;

export interface Summary {
  text: string;
  color: string;
  tip: string;
  warnings: string[];
}

type TileSettings = Pick<Settings, 'tileTime' | 'timeMode' | 'tilePoints' | 'tileWarnings' | 'tileProgress'>;

// steam already shows x/y, only add sets
function progressText(p: Progress | null): string | null {
  if (!p || p.allUnlocked || p.setsTotal < 2 || p.unlocked === 0) return null;
  return `${p.setsCompleted}/${p.setsTotal} sets complete · ${p.total - p.unlocked} left`;
}

export function summarize(
  app: AppResult | null | undefined,
  list: SteamHuntersAchievement[] | null | undefined,
  s: TileSettings,
  progress: Progress | null = null,
): Summary {
  if (app === undefined) return { text: '...', color: MUTED, tip: 'Loading...', warnings: [] };
  if (app === null)
    return {
      text: 'Unavailable',
      color: MUTED,
      tip: 'Data is unavailable right now. Click to open the game on SteamHunters.',
      warnings: [],
    };
  if (!app.found) return { text: 'No data', color: MUTED, tip: 'No data for this game yet.', warnings: [] };
  if (!app.achievementCount) return { text: 'No achievements', color: MUTED, tip: 'This game has no achievements.', warnings: [] };

  const minutes = s.timeMode === 'fastest' ? app.fastestMinutes : app.medianMinutes;
  const perfectedPct = app.playersStarted ? (100 * app.playersPerfected) / app.playersStarted : 0;
  const parts: string[] = [];
  if (s.tileTime) parts.push(minutes ? `${formatMinutes(minutes)} to 100%` : '100% time unknown');
  if (s.tilePoints) parts.push(`${app.points.toLocaleString()} pts`);
  const mine = s.tileProgress ? progressText(progress) : null;
  if (mine) parts.push(mine);

  const warnings: string[] = [];
  if (app.unobtainableCount > 0) warnings.push(`${app.unobtainableCount} unobtainable`);
  const missables = missableNames(list).length;
  if (missables > 0) warnings.push(`${missables} missable`);

  const tip = [
    `${app.achievementCount} achievements · ${app.points.toLocaleString()} points`,
    app.medianMinutes ? `Median time to 100%: ${formatMinutes(app.medianMinutes)}` : null,
    app.fastestMinutes ? `Fastest 100%: ${formatMinutes(app.fastestMinutes)}` : null,
    `${app.playersPerfected.toLocaleString()} of ${app.playersStarted.toLocaleString()} players perfected it (${perfectedPct.toFixed(1)}%)`,
    app.unobtainableCount > 0 ? '100% is not possible: some achievements are unobtainable.' : null,
    missables > 0 ? `${missables} missable achievement${missables === 1 ? '' : 's'}: check before you play.` : null,
    'Click to open the game on SteamHunters.',
  ]
    .filter(Boolean)
    .join('\n');

  if (!s.tileWarnings) warnings.length = 0;
  const color = !warnings.length ? '' : app.unobtainableCount > 0 ? BAD : WARN;
  return { text: parts.join(' · '), color, tip, warnings };
}

// poll, there's no event for this
function useProgress(appId: number): Progress | null {
  const [p, setP] = React.useState(() => getProgress(appId));
  React.useEffect(() => {
    setP(getProgress(appId));
    const timer = setInterval(() => setP(getProgress(appId, false)), 5_000);
    return () => clearInterval(timer);
  }, [appId]);
  return p;
}

export function InsightsTile({ appId, classes }: { appId: number; classes: StatClasses }) {
  const settings = useSettings();
  const app = useStore(apps, appId);
  const list = useStore(achievements, appId);
  const progress = useProgress(appId);
  const { text, color, tip, warnings } = summarize(app, list, settings, progress);
  const Tooltip = getTooltip();
  const body = (
    <div
      className={cn(classes.GameStat, classes.LastPlayed, 'Panel')}
      style={{ cursor: 'pointer' }}
      title={Tooltip ? undefined : tip}
      onClick={() => openSteamHunters(appId)}
    >
      <div
        className={cn(classes.GameStatIcon, classes.PlaytimeIcon, 'ach-insights-icon')}
        dangerouslySetInnerHTML={{ __html: BADGE_SVG }}
      />
      <div className={cn(classes.GameStatRight, 'ach-insights-tile-right')}>
        <div className={classes.PlayBarLabel}>Achievement Insights</div>
        <div
          className={cn(classes.PlayBarDetailLabel, classes.LastPlayedInfo, 'ach-insights-tile-detail')}
          style={color ? { color } : undefined}
        >
          <span className="ach-insights-tile-text">
            {[text, warnings.length ? `⚠ ${warnings.join(', ')}` : ''].filter(Boolean).join(' · ') || 'Details hidden in settings'}
          </span>
        </div>
      </div>
    </div>
  );
  return Tooltip ? <Tooltip toolTipContent={<div style={{ whiteSpace: 'pre-line' }}>{tip}</div>}>{body}</Tooltip> : body;
}
