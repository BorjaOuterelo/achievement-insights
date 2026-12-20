import { Menu, MenuItem, showContextMenu } from '@steambrew/client';

import { CHIPS_CLASS, CHIPS_CSS, chipsFor, enrichTitles } from '../../../shared/achievement-chips';
import { getLibraryPath, libraryAppIdFromPath } from '../../lib/steam';
import { getSettings, setSetting, subscribeSettings } from '../../stores/settings';
import { achievements, Obtainability, onDataUpdate, SteamHuntersAchievement, TAG_NAMES } from '../../stores/steamhunters';
import { log } from '../../utils';
import { injectStyles, observeThrottled } from '../../utils/dom';

// The new (nov 2026) achievements window isn't in the class module table so
// there's nothing to hook. Everything here is matching on title text and cloning
// steam's own elements (switch, dropdown, rows, headers). Fragile, but it works.

const STYLE_ID = 'ach-insights-row-styles';
const CSS =
  CHIPS_CSS +
  `
.ach-insights-hidden-list { display: none !important; }
.ach-insights-filtered { display: flex; flex-direction: column; }
.ach-insights-locked img { filter: grayscale(1) brightness(.7); }
`;

const TITLE_ATTR = 'data-ach-insights-title';
const SWITCH_GROUP_CLASS = 'ach-insights-switch-group';
const FILTER_CLASS = 'ach-insights-filter';
const HIDDEN_LIST_CLASS = 'ach-insights-hidden-list';
const FILTERED_CLASS = 'ach-insights-filtered';

interface SteamAchievement {
  strID: string;
  strName: string;
  strDescription: string;
  bAchieved: boolean;
  rtUnlocked: number;
  strImage: string;
  bHidden: boolean;
}
declare const SteamClient: { Apps: { GetMyAchievementsForApp(appId: string): Promise<unknown> } };
// not cached: it's a local call, and a cache would miss achievements unlocked since
async function getSteamAchievements(appId: number): Promise<SteamAchievement[]> {
  try {
    const r = await SteamClient.Apps.GetMyAchievementsForApp(String(appId));
    const d = (typeof r === 'string' ? JSON.parse(r) : r) as { data?: { rgAchievements?: SteamAchievement[] } };
    return d?.data?.rgAchievements ?? [];
  } catch (e) {
    log('GetMyAchievementsForApp failed', e);
    return [];
  }
}

interface FilterOption {
  key: string;
  label: string;
  test: (a: SteamHuntersAchievement) => boolean;
}
let activeFilter = 'all';
// the game the menu is for: steam reuses the window (and our cloned dropdown) across games
let menuList: SteamHuntersAchievement[] = [];
let filterAppId: number | null = null;

function filterOptions(list: SteamHuntersAchievement[]): Array<FilterOption & { count: number }> {
  const opts: FilterOption[] = [
    { key: 'all', label: 'Insights: all', test: () => true },
    { key: 'problem', label: 'Unobtainable / conditional', test: (a) => a.obtainability !== Obtainability.Obtainable },
  ];
  const tagIds = Array.from(new Set(list.flatMap((a) => a.tagIds))).sort((x, y) => x - y);
  for (const id of tagIds) if (TAG_NAMES[id]) opts.push({ key: `tag:${id}`, label: TAG_NAMES[id], test: (a) => a.tagIds.includes(id) });
  const sorted = list.map((a) => a.points).sort((x, y) => y - x);
  const cut = sorted[Math.max(0, Math.floor(sorted.length / 10) - 1)] ?? Infinity;
  opts.push({ key: 'rare', label: 'Hardest 10% (points)', test: (a) => a.points >= cut });
  return opts
    .map((o) => ({ ...o, count: o.key === 'all' ? list.length : list.filter(o.test).length }))
    .filter((o) => o.key === 'all' || o.count > 0);
}

const steamSwitches = (doc: Document): HTMLElement[] =>
  Array.from(doc.querySelectorAll<HTMLElement>('[role="switch"]')).filter(
    (el) => !el.closest('.' + SWITCH_GROUP_CLASS) && el.previousElementSibling?.tagName === 'SPAN',
  );

// walk up from the toolbar until we hit something containing achievement names
function findWindow(toolbarSwitch: HTMLElement, names: string[]): HTMLElement | null {
  let el: HTMLElement | null = toolbarSwitch;
  for (let depth = 0; el && depth < 15; depth++, el = el.parentElement) {
    const text = el.textContent ?? '';
    if (names.some((n) => n && text.includes(n))) return el;
  }
  return null;
}

function ensureSwitch(doc: Document, template: HTMLElement): void {
  const shown = getSettings().achievementRowsShown;
  let group = doc.querySelector<HTMLElement>('.' + SWITCH_GROUP_CLASS);
  if (!group) {
    const steamGroup = template.parentElement;
    if (!steamGroup?.parentElement) return;
    group = steamGroup.cloneNode(true) as HTMLElement;
    group.classList.add(SWITCH_GROUP_CLASS);
    const label = group.querySelector('span');
    if (label) label.textContent = 'Insights';
    const sw = group.querySelector<HTMLElement>('[role="switch"]');
    if (!sw) return;
    sw.title = 'Show Achievement Insights details and filter';
    const toggle = () => setSetting('achievementRowsShown', !getSettings().achievementRowsShown);
    sw.addEventListener('click', toggle);
    sw.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggle();
      }
    });
    steamGroup.parentElement.appendChild(group);
  }
  const sw = group.querySelector<HTMLElement>('[role="switch"]');
  sw?.setAttribute('aria-checked', String(shown)); // steam styles off aria-checked only
}

function ensureFilter(doc: Document, win: HTMLElement, list: SteamHuntersAchievement[], onChange: () => void): void {
  menuList = list;
  const options = filterOptions(list);
  const current = options.find((o) => o.key === activeFilter) ?? options[0];
  let box = win.querySelector<HTMLElement>('.' + FILTER_CLASS);
  if (!box) {
    const steamCombo = win.querySelector<HTMLElement>('[role="combobox"]:not(.' + FILTER_CLASS + ' *)');
    const wrapper = steamCombo?.parentElement;
    if (!steamCombo || !wrapper?.parentElement) return;
    box = wrapper.cloneNode(true) as HTMLElement;
    box.classList.add(FILTER_CLASS);
    const combo = box.querySelector<HTMLElement>('[role="combobox"]')!;
    combo.addEventListener('click', (e) => {
      e.stopPropagation();
      showContextMenu(
        <Menu label="Insights">
          {filterOptions(menuList).map((o) => (
            <MenuItem
              key={o.key}
              selected={o.key === activeFilter}
              onSelected={() => {
                activeFilter = o.key;
                onChange();
              }}
            >
              {`${o.label} (${o.count})`}
            </MenuItem>
          ))}
        </Menu>,
        combo,
        { bMatchWidth: false, bGrowToElementWidth: true },
      );
    });
    wrapper.parentElement.insertBefore(box, wrapper);
  }
  const label = box.querySelector('[role="combobox"] span');
  const text = current.key === 'all' ? 'Insights' : `${current.label} (${current.count})`;
  if (label && label.textContent !== text) label.textContent = text;
}

// the virtualised list container
function steamList(win: HTMLElement): HTMLElement | null {
  const title = win.querySelector<HTMLElement>(`[${TITLE_ATTR}]`);
  const row = title?.closest<HTMLElement>('.Panel');
  return row?.parentElement?.parentElement ?? null;
}

let rendered: { key: string; appId: number } | null = null;
// measured while steam's list is visible; once it's hidden every width reads 0
let dateIndex = -1;

// e.g. "Locked achievements (26)"
function steamHeader(list: HTMLElement): HTMLElement | null {
  const walker = list.ownerDocument.createTreeWalker(list, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.parentElement;
    if (text && /\(\d+\)\s*$/.test(n.textContent ?? '') && !text.closest(`[${TITLE_ATTR}]`)) {
      const panel = text.closest<HTMLElement>('.Panel');
      if (panel && !panel.querySelector(`[${TITLE_ATTR}]`)) return panel;
    }
  }
  return null;
}

function buildHeader(template: HTMLElement | null, text: string, doc: Document): HTMLElement {
  if (!template) {
    const h = doc.createElement('div');
    h.textContent = text;
    return h;
  }
  const h = template.cloneNode(true) as HTMLElement;
  const walker = doc.createTreeWalker(h, NodeFilter.SHOW_TEXT);
  let first = true;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent?.trim()) continue;
    n.textContent = first ? text : '';
    first = false;
  }
  return h;
}

const textLeaves = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('*')).filter((e) => e.childElementCount === 0 && !e.closest('.' + CHIPS_CLASS));

// unlock date: last visible text leaf in the template (steam has some 0-width hidden ones)
function dateLeafIndex(template: HTMLElement): number {
  const title = template.querySelector<HTMLElement>(`[${TITLE_ATTR}]`);
  const desc = title?.parentElement?.nextElementSibling;
  let index = -1;
  textLeaves(template).forEach((e, i) => {
    if (e !== title && e !== desc && e.tagName !== 'IMG' && e.textContent?.trim() && e.getBoundingClientRect().width > 0) index = i;
  });
  return index;
}

function buildRow(
  template: HTMLElement,
  dateIndex: number,
  s: SteamAchievement,
  sh: SteamHuntersAchievement | undefined,
  doc: Document,
): HTMLElement {
  const row = template.cloneNode(true) as HTMLElement;
  row.querySelectorAll('.' + CHIPS_CLASS).forEach((c) => c.remove());
  const secret = s.bHidden && !s.bAchieved;
  const title = row.querySelector<HTMLElement>(`[${TITLE_ATTR}]`);
  if (title) {
    title.removeAttribute(TITLE_ATTR);
    const desc = title.parentElement?.nextElementSibling as HTMLElement | null | undefined;
    const show = (revealed: boolean) => {
      title.textContent = revealed ? s.strName : 'Hidden achievement';
      if (desc) desc.textContent = revealed ? s.strDescription : 'Click to reveal (spoiler)';
    };
    show(!secret);
    // chips don't spoil anything so show them even for hidden ones
    const s0 = getSettings();
    if (sh) title.parentElement?.appendChild(chipsFor(sh, doc, { points: s0.chipPoints, tags: s0.chipTags }));
    if (secret) {
      let revealed = false;
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => show((revealed = !revealed)));
    }
  }
  const img = row.querySelector('img');
  if (img) img.src = s.strImage;
  const date = dateIndex >= 0 ? textLeaves(row)[dateIndex] : undefined;
  if (date) {
    date.textContent = s.bAchieved
      ? `Unlocked ${new Date(s.rtUnlocked * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}`
      : '';
  }
  row.classList.toggle('ach-insights-locked', !s.bAchieved);
  return row;
}

// can't filter steam's virtual list, so hide it and build our own
async function applyFilterView(doc: Document, win: HTMLElement, list: SteamHuntersAchievement[], appId: number): Promise<void> {
  const opt = filterOptions(list).find((o) => o.key === activeFilter);
  const ours = win.querySelector<HTMLElement>('.' + FILTERED_CLASS);
  const hidden = win.querySelector<HTMLElement>('.' + HIDDEN_LIST_CLASS);
  if (!opt || opt.key === 'all') {
    ours?.remove();
    hidden?.classList.remove(HIDDEN_LIST_CLASS);
    rendered = null;
    return;
  }
  if (ours && rendered?.key === opt.key && rendered.appId === appId) return;

  const list0 = hidden ?? steamList(win);
  const template = list0?.querySelector<HTMLElement>(`[${TITLE_ATTR}]`)?.closest<HTMLElement>('.Panel');
  if (!list0 || !template) return;
  rendered = { key: opt.key, appId };

  const steam = await getSteamAchievements(appId);
  if (rendered?.key !== opt.key || rendered.appId !== appId) return;
  const byApi = new Map(list.map((a) => [a.apiName, a]));
  const matches = steam.filter((s) => {
    const sh = byApi.get(s.strID);
    return !!sh && opt.test(sh);
  });
  const unlocked = matches.filter((s) => s.bAchieved).sort((x, y) => y.rtUnlocked - x.rtUnlocked);
  const locked = matches.filter((s) => !s.bAchieved);

  const box = doc.createElement('div');
  box.className = FILTERED_CLASS;
  const headerTemplate = steamHeader(list0);
  if (!hidden) dateIndex = dateLeafIndex(template);
  const header = (text: string) => box.appendChild(buildHeader(headerTemplate, text, doc));
  if (!matches.length) header('No achievements match this filter');
  if (unlocked.length) header(`Unlocked achievements (${unlocked.length})`.toUpperCase());
  for (const s of unlocked) box.appendChild(buildRow(template, dateIndex, s, byApi.get(s.strID), doc));
  if (locked.length) header(`Locked achievements (${locked.length})`.toUpperCase());
  for (const s of locked) box.appendChild(buildRow(template, dateIndex, s, byApi.get(s.strID), doc));

  win.querySelector('.' + FILTERED_CLASS)?.remove();
  list0.classList.add(HIDDEN_LIST_CLASS);
  list0.parentElement?.insertBefore(box, list0);
}

export function initAchievementRows(doc: Document): () => void {
  let loggedFor: number | null = null;
  let lastChipKey = '';

  const removeChips = () => {
    doc.querySelectorAll('.' + CHIPS_CLASS).forEach((el) => el.remove());
    doc.querySelectorAll(`[${TITLE_ATTR}]`).forEach((el) => el.removeAttribute(TITLE_ATTR));
  };
  const removeAll = () => {
    removeChips();
    doc.querySelectorAll('.' + SWITCH_GROUP_CLASS + ',.' + FILTER_CLASS).forEach((el) => el.remove());
    doc.querySelectorAll('.' + FILTERED_CLASS).forEach((el) => el.remove());
    doc.querySelectorAll('.' + HIDDEN_LIST_CLASS).forEach((el) => el.classList.remove(HIDDEN_LIST_CLASS));
    rendered = null;
  };

  const scan = () => {
    const appId = getSettings().achievementRows ? libraryAppIdFromPath(getLibraryPath()) : null;
    const switches = appId ? steamSwitches(doc) : [];
    if (!appId || !switches.length) {
      removeAll();
      return;
    }

    const list = achievements.cached(appId);
    if (list === undefined) {
      achievements.request(appId);
      return;
    }
    if (!list?.length) return;

    const win = findWindow(
      switches[0],
      list.slice(0, 50).map((a) => a.name),
    );
    if (!win) return;

    const settings = getSettings();
    const removeFilter = () => {
      doc.querySelectorAll('.' + FILTER_CLASS + ',.' + FILTERED_CLASS).forEach((el) => el.remove());
      doc.querySelectorAll('.' + HIDDEN_LIST_CLASS).forEach((el) => el.classList.remove(HIDDEN_LIST_CLASS));
      rendered = null;
    };
    if (settings.achievementSwitch) ensureSwitch(doc, switches[0]);
    else doc.querySelectorAll('.' + SWITCH_GROUP_CLASS).forEach((el) => el.remove());
    if (settings.achievementSwitch && !settings.achievementRowsShown) {
      removeChips();
      removeFilter();
      return;
    }
    if (filterAppId !== appId) {
      filterAppId = appId;
      activeFilter = 'all';
    }
    injectStyles(doc, STYLE_ID, CSS);

    const show = { points: settings.chipPoints, tags: settings.chipTags };
    const chipKey = `${show.points}${show.tags}`;
    if (chipKey !== lastChipKey) {
      lastChipKey = chipKey;
      removeChips();
      rendered = null;
    }
    const added = enrichTitles(win, list, TITLE_ATTR, '.' + SWITCH_GROUP_CLASS, show);
    if (settings.achievementFilter) {
      ensureFilter(doc, win, list, scan);
      void applyFilterView(doc, win, list, appId);
    } else {
      activeFilter = 'all';
      removeFilter();
    }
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
    removeAll();
  };
}
