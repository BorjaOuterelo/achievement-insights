import { DialogButton } from '@steambrew/client';

import { BOX_TITLE, boxCss, BoxData, boxNotes, boxRows } from '../../../shared/insights-box';
import { PALETTE } from '../../../shared/palette';
import { useStore } from '../../hooks/use-store';
import { classModuleFinder, getLibraryPath, libraryAppIdFromPath, mountReact, openSteamHunters, ReactRoot } from '../../lib/steam';
import { getSettings, subscribeSettings } from '../../stores/settings';
import { achievements, AppResult, apps, Obtainability, SteamHuntersAchievement, TAG_MISSABLE } from '../../stores/steamhunters';
import { cn } from '../../utils';
import { injectStyles, observeThrottled } from '../../utils/dom';

const columnClasses = classModuleFinder('ColumnContainer', 'LeftColumn', 'RightColumn', 'SeekTarget');
const sectionClasses = classModuleFinder(
  'AppDetailsSection',
  'AppDetailsSectionContainer',
  'RightColumnSection',
  'AppDetailsSectionHasLabel',
  'Body',
);
const headerClasses = classModuleFinder('SectionHeader', 'PadLeft', 'ShowBoxed', 'Label', 'LabelText');

const HOST_CLASS = 'ach-insights-library-box';
const STYLE_ID = 'ach-insights-library-box-styles';
const CSS = `
.${HOST_CLASS} .ach-insights-box-body { font-size: 13px; color: ${PALETTE.body}; padding: 10px 12px; }
.${HOST_CLASS} .ach-insights-box-footer { margin-top: 10px; }
${boxCss('.' + HOST_CLASS)}
`;

function boxData(app: AppResult, list: SteamHuntersAchievement[] | null | undefined): BoxData | null {
  if (!app.found || !app.achievementCount) return null;
  return {
    medianMinutes: app.medianMinutes,
    fastestMinutes: app.fastestMinutes,
    achievementCount: app.achievementCount,
    points: app.points,
    playersStarted: app.playersStarted,
    playersPerfected: app.playersPerfected,
    unobtainableCount: app.unobtainableCount,
    missable: (list ?? [])
      .filter((a) => a.tagIds.includes(TAG_MISSABLE) && a.obtainability !== Obtainability.Unobtainable)
      .map((a) => a.name),
  };
}

function BoxContent({ appId }: { appId: number }) {
  const app = useStore(apps, appId);
  const list = useStore(achievements, appId);
  if (app === undefined) return <div className="ach-insights-box-muted">Loading...</div>;
  if (app === null) return <div className="ach-insights-box-muted">Data is unavailable right now.</div>;
  if (!app.found) return <div className="ach-insights-box-muted">No data for this game yet.</div>;
  const data = boxData(app, list);
  if (!data) return <div className="ach-insights-box-muted">This game has no achievements.</div>;
  return (
    <>
      {boxRows(data).map(([k, v]) => (
        <div className="ach-insights-box-row" key={k}>
          <span>{k}</span>
          <span>{v}</span>
        </div>
      ))}
      {boxNotes(data).map((n) => (
        <div className={`ach-insights-box-${n.kind}`} title={n.title} key={n.kind}>
          {n.text}
        </div>
      ))}
    </>
  );
}

function LibraryBox({ appId }: { appId: number }) {
  const s = sectionClasses();
  const h = headerClasses();
  return (
    <div className={cn(s?.AppDetailsSection, 'Panel')}>
      <h2 className={cn(h?.SectionHeader, h?.PadLeft)}>
        <div className={h?.Label}>
          <div className={h?.LabelText}>{BOX_TITLE}</div>
        </div>
      </h2>
      <div className={cn(s?.AppDetailsSectionContainer, s?.AppDetailsSectionHasLabel, s?.RightColumnSection, 'Panel')}>
        <div className={cn(s?.Body, 'ach-insights-box-body')}>
          <BoxContent appId={appId} />
          <div className="ach-insights-box-footer">
            <DialogButton onClick={() => openSteamHunters(appId)}>View on SteamHunters</DialogButton>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Mounted {
  host: HTMLElement;
  root: ReactRoot;
  appId: number;
  column: Element;
}

export function initLibraryBox(doc: Document): () => void {
  let mounted: Mounted | null = null;

  const unmount = () => {
    if (!mounted) return;
    mounted.root.unmount();
    mounted.host.remove();
    mounted = null;
  };

  const scan = () => {
    const appId = getSettings().libraryBox ? libraryAppIdFromPath(getLibraryPath()) : null;
    // log('library box', appId, !!columnClasses());
    const c = columnClasses();
    const column = appId && c ? doc.querySelector('.' + c.RightColumn) : null;
    if (!appId || !c || !column) return unmount();
    if (mounted && mounted.appId === appId && mounted.column === column && column.contains(mounted.host)) return;
    unmount();
    injectStyles(doc, STYLE_ID, CSS);
    const host = doc.createElement('div');
    host.className = cn(c.SeekTarget, HOST_CLASS);
    column.insertBefore(host, column.firstChild);
    mounted = { host, root: mountReact(host, <LibraryBox appId={appId} />), appId, column };
  };

  const stopSettings = subscribeSettings(scan);
  const stopObserver = observeThrottled(doc, scan, 200);
  return () => {
    stopObserver();
    stopSettings();
    unmount();
  };
}
