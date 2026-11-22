import { StatClasses } from '../../../lib/stat-mount';
import { useStore } from '../../../hooks/use-store';
import { AppResult, apps, formatMinutes } from '../../../stores/steamhunters';
import { cn, log } from '../../../utils';
import { PALETTE } from '../../../../shared/palette';
import { BADGE_SVG } from '../../../lib/achievement-icon';

function summarize(app: AppResult | null | undefined): { text: string; color?: string } {
  if (app === undefined) return { text: '...', color: PALETTE.muted };
  if (app === null) return { text: 'Unavailable', color: PALETTE.muted };
  if (!app.found) return { text: 'No data', color: PALETTE.muted };
  if (!app.achievementCount) return { text: 'No achievements', color: PALETTE.muted };
  const time = app.medianMinutes ? `${formatMinutes(app.medianMinutes)} to 100%` : '100% time unknown';
  return { text: `${time} · ${app.points.toLocaleString()} pts` };
}

export function InsightsTile({ appId, classes }: { appId: number; classes: StatClasses }) {
  const app = useStore(apps, appId);
  log('tile', appId, app);
  const { text, color } = summarize(app);
  return (
    <div className={cn(classes.GameStat, classes.LastPlayed, 'Panel')}>
      <div className={cn(classes.GameStatIcon, classes.PlaytimeIcon, 'ach-insights-icon')} dangerouslySetInnerHTML={{ __html: BADGE_SVG }} />
      <div className={classes.GameStatRight}>
        <div className={classes.PlayBarLabel}>Achievement Insights</div>
        <div className={cn(classes.PlayBarDetailLabel, classes.LastPlayedInfo)} style={color ? { color } : undefined}>
          {text}
        </div>
      </div>
    </div>
  );
}
