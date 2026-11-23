import { getTooltip } from '../../../components/tooltip';
import { StatClasses } from '../../../lib/stat-mount';
import { openSteamHunters } from '../../../lib/steam';
import { useStore } from '../../../hooks/use-store';
import { AppResult, apps, formatMinutes } from '../../../stores/steamhunters';
import { cn } from '../../../utils';
import { PALETTE } from '../../../../shared/palette';
import { BADGE_SVG } from '../../../lib/achievement-icon';

const MUTED = PALETTE.muted;

function summarize(app: AppResult | null | undefined): { text: string; color: string; tip: string } {
  if (app === undefined) return { text: '...', color: MUTED, tip: 'Loading...' };
  if (app === null) return { text: 'Unavailable', color: MUTED, tip: 'Data is unavailable right now. Click to open the game on SteamHunters.' };
  if (!app.found) return { text: 'No data', color: MUTED, tip: 'No data for this game yet.' };
  if (!app.achievementCount) return { text: 'No achievements', color: MUTED, tip: 'This game has no achievements.' };

  const perfectedPct = app.playersStarted ? (100 * app.playersPerfected) / app.playersStarted : 0;
  const time = app.medianMinutes ? `${formatMinutes(app.medianMinutes)} to 100%` : '100% time unknown';
  const tip = [
    `${app.achievementCount} achievements · ${app.points.toLocaleString()} points`,
    app.medianMinutes ? `Median time to 100%: ${formatMinutes(app.medianMinutes)}` : null,
    app.fastestMinutes ? `Fastest 100%: ${formatMinutes(app.fastestMinutes)}` : null,
    `${app.playersPerfected.toLocaleString()} of ${app.playersStarted.toLocaleString()} players perfected it (${perfectedPct.toFixed(1)}%)`,
    'Click to open the game on SteamHunters.',
  ]
    .filter(Boolean)
    .join('\n');
  return { text: `${time} · ${app.points.toLocaleString()} pts`, color: '', tip };
}

export function InsightsTile({ appId, classes }: { appId: number; classes: StatClasses }) {
  const app = useStore(apps, appId);
  const { text, color, tip } = summarize(app);
  const Tooltip = getTooltip();
  const body = (
    <div className={cn(classes.GameStat, classes.LastPlayed, 'Panel')} style={{ cursor: 'pointer' }} title={Tooltip ? undefined : tip} onClick={() => openSteamHunters(appId)}>
      <div className={cn(classes.GameStatIcon, classes.PlaytimeIcon, 'ach-insights-icon')} dangerouslySetInnerHTML={{ __html: BADGE_SVG }} />
      <div className={classes.GameStatRight}>
        <div className={classes.PlayBarLabel}>Achievement Insights</div>
        <div className={cn(classes.PlayBarDetailLabel, classes.LastPlayedInfo)} style={color ? { color } : undefined}>
          {text}
        </div>
      </div>
    </div>
  );
  return Tooltip ? <Tooltip toolTipContent={<div style={{ whiteSpace: 'pre-line' }}>{tip}</div>}>{body}</Tooltip> : body;
}
