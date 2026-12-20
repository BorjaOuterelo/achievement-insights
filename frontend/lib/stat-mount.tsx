import React from 'react';

import { subscribeSettings } from '../stores/settings';
import { injectStyles, observeThrottled } from '../utils/dom';
import { classModuleFinder, getLibraryPath, libraryAppIdFromPath, mountReact, ReactRoot, unmountReact } from './steam';

export const statClasses = classModuleFinder(
  'GameStat',
  'GameStatsSection',
  'GameStatIcon',
  'GameStatRight',
  'PlayBarLabel',
  'PlayBarDetailLabel',
  'PlaytimeIcon',
  'LastPlayed',
  'LastPlayedInfo',
);
export type StatClasses = NonNullable<ReturnType<typeof statClasses>>;

const STYLE_ID = 'ach-insights-stat-styles';
const CSS = `
.ach-insights-icon { display: flex; align-items: center; justify-content: center; }
.ach-insights-icon svg { width: 24px; height: 24px; }
/* when the play bar is short of room (a narrow window, or a theme that caps each stat's width),
   end the text with "..." instead of cutting it off: the tooltip has all of it */
[data-ach-insights-order] > * { min-width: 0; }
.ach-insights-tile-right { min-width: 0; max-width: 100%; overflow: hidden; }
.ach-insights-tile-detail { max-width: 100%; box-sizing: border-box; }
.ach-insights-tile-text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;

interface Mounted {
  host: HTMLElement;
  root: ReactRoot;
  appId: number;
}

const ourOrder = (el: Element) => Number((el as HTMLElement).dataset?.achInsightsOrder);

// Steam adds some of its stats late (Achievements, once its data loads), after ours. Move ours back
// to the end, so the tile sits in the same place every time; `order` sorts several of ours.
export function keepAfterSteamStats(section: Element, host: HTMLElement, order: number) {
  let next = host.nextElementSibling;
  while (next && ourOrder(next) > order) next = next.nextElementSibling;
  if (next) section.appendChild(host);
}

export function initStatMount(
  doc: Document,
  enabled: () => boolean,
  order: number,
  render: (appId: number, classes: StatClasses) => React.ReactNode,
): () => void {
  const mounts = new Map<Element, Mounted>();

  const unmount = (section: Element) => {
    const mounted = mounts.get(section);
    if (!mounted) return;
    unmountReact(mounted);
    mounts.delete(section);
  };
  const unmountAll = () => {
    for (const section of Array.from(mounts.keys())) unmount(section);
  };

  const scan = () => {
    const appId = enabled() ? libraryAppIdFromPath(getLibraryPath()) : null;
    const classes = statClasses();
    if (!appId || !classes) {
      unmountAll();
      return;
    }
    injectStyles(doc, STYLE_ID, CSS);
    const sections = new Set<Element>(Array.from(doc.querySelectorAll('.' + classes.GameStatsSection)));
    for (const [section, mounted] of Array.from(mounts)) {
      if (!sections.has(section) || !section.contains(mounted.host) || mounted.appId !== appId) unmount(section);
      else keepAfterSteamStats(section, mounted.host, order);
    }
    for (const section of sections) {
      if (mounts.has(section)) continue;
      const host = doc.createElement('div');
      host.style.display = 'contents';
      host.dataset.achInsightsOrder = String(order);
      const after = Array.from(section.children).find((el) => ourOrder(el) > order);
      section.insertBefore(host, after ?? null);
      mounts.set(section, { host, root: mountReact(host, render(appId, classes)), appId });
    }
  };

  const stopSettings = subscribeSettings(scan);
  const stopObserver = observeThrottled(doc, scan, 200);
  return () => {
    stopObserver();
    stopSettings();
    unmountAll();
  };
}
