import { definePlugin, IconsModule, Millennium } from '@steambrew/client';

import { initAchievementRows } from './features/achievement-rows';
import { initBadge } from './features/badge';
import { initLibraryBox } from './features/library-box';
import { initLibraryFilter } from './features/library-filter';
import { SettingsPanel } from './features/settings/components/settings-panel';
import { initSidebarProgress } from './features/sidebar-progress';
import { PopupContext } from './lib/steam';
import { pushSettingsToBackend } from './stores/settings';
import { log } from './utils';

const FEATURES = [
  ['badge', initBadge],
  ['libraryFilter', initLibraryFilter],
  ['achievementRows', initAchievementRows],
  ['sidebarProgress', initSidebarProgress],
  ['libraryBox', initLibraryBox],
] as const;

const teardowns = new Map<Document, Array<() => void>>();

function attach(ctx: PopupContext) {
  const doc = ctx.m_popup?.document;
  // only the main window, not friends/chat popups etc
  if (!ctx.m_strName?.startsWith('SP Desktop_') || !doc?.body || teardowns.has(doc)) return;

  log('attaching to', ctx.m_strName);
  const stops = [];
  for (const [name, init] of FEATURES) {
    try {
      stops.push(init(doc));
    } catch (e) {
      log(name, 'failed', e);
    }
  }
  teardowns.set(doc, stops);
}

function detachAll() {
  for (const stops of teardowns.values())
    for (const stop of stops) {
      try {
        stop();
      } catch (e) {
        log(e);
      }
    }
  teardowns.clear();
}

export default definePlugin(() => {
  pushSettingsToBackend();
  Millennium.AddWindowCreateHook?.((ctx) => attach(ctx as PopupContext));
  // plugin can load after the window already exists
  try {
    const win = window.g_PopupManager?.GetExistingPopup?.('SP Desktop_uid0');
    if (win) attach(win);
  } catch (e) {
    log(e);
  }

  return {
    title: 'Achievement Insights',
    icon: <IconsModule.Settings />,
    content: <SettingsPanel />,
    onDismount: detachAll,
  };
});
