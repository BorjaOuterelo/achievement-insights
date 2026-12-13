import { getLibraryPath, libraryAppIdFromPath } from '../../lib/steam';
import { CHIPS_CLASS, CHIPS_CSS, enrichTitles } from '../../../shared/achievement-chips';
import { achievements, onDataUpdate } from '../../stores/steamhunters';
import { getSettings, subscribeSettings } from '../../stores/settings';
import { injectStyles, observeThrottled } from '../../utils/dom';
import { log } from '../../utils';

// new achievements window (nov 2026) has nothing in the class module table,
// so this just matches achievement titles by text. fragile
const STYLE_ID = 'ach-insights-row-styles';
const TITLE_ATTR = 'data-ach-insights-title';

export function initAchievementRows(doc: Document): () => void {
  let loggedFor: number | null = null;
  let lastChipKey = '';

  const removeChips = () => {
    doc.querySelectorAll('.' + CHIPS_CLASS).forEach((el) => el.remove());
    doc.querySelectorAll(`[${TITLE_ATTR}]`).forEach((el) => el.removeAttribute(TITLE_ATTR));
  };

  const scan = () => {
    const appId = getSettings().achievementRows ? libraryAppIdFromPath(getLibraryPath()) : null;
    if (!appId) {
      removeChips();
      return;
    }
    const list = achievements.cached(appId);
    if (list === undefined) {
      achievements.request(appId);
      return;
    }
    if (!list?.length) return;
    injectStyles(doc, STYLE_ID, CHIPS_CSS);

    const settings = getSettings();
    const show = { points: settings.chipPoints, tags: settings.chipTags };
    const chipKey = `${show.points}${show.tags}`;
    if (chipKey !== lastChipKey) {
      lastChipKey = chipKey;
      removeChips();
    }
    const added = enrichTitles(doc.body, list, TITLE_ATTR, 'nav, header', show);
    if (added && loggedFor !== appId) {
      loggedFor = appId;
      log(`achievement rows enriched for app ${appId}`);
    }
  };

  const stopSettings = subscribeSettings(scan);
  const stopData = onDataUpdate(() => scan());
  const stopObserver = observeThrottled(doc, scan, 250);
  return () => {
    stopObserver();
    stopData();
    stopSettings();
    removeChips();
  };
}
