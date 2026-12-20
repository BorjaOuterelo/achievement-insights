import { PALETTE } from '../../../shared/palette';
import { BADGE_PATHS } from '../../lib/achievement-icon';
import { getProgress } from '../../lib/progress';
import { classModuleFinder, findAppIdFromElement, isSteamApp } from '../../lib/steam';
import { getSettings, subscribeSettings } from '../../stores/settings';
import { injectStyles, observeThrottled } from '../../utils/dom';

// only uses steam's local progress cache, no network
const STYLE_ID = 'ach-insights-sidebar-styles';
const APP_ATTR = 'data-ach-insights-app';
const LABEL_ATTR = 'data-ach-insights-ach';
const HALF_ATTR = 'data-ach-insights-half';
const DONE_ATTR = 'data-ach-insights-done';
const REFRESH_MS = 60_000;

const PROGRESS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="#ffffff" fill-opacity=".35">${BADGE_PATHS}</svg>`;
const DONE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><defs><linearGradient id="g" x1="7.08" y1="3.72" x2="33.6694" y2="25.0697" gradientUnits="userSpaceOnUse"><stop stop-color="#0056D6"/><stop offset="1" stop-color="#1A9FFF"/></linearGradient></defs>' +
  '<path stroke="url(#g)" fill="url(#g)" stroke-width="1.5" d="M10.1777 10.0258L10.3929 9.80693V9.49999V5.52777H14.2857H14.6001L14.8205 5.30358L18 2.06976L21.1795 5.30358L21.3999 5.52777H21.7143H25.6071V9.50001V9.80696L25.8223 10.0258L28.5553 12.8055L25.8223 15.5853L25.6071 15.8041V16.1111V20.0833H21.7143H21.3999L21.1795 20.3075L18 23.5413L14.8205 20.3075L14.6001 20.0833H14.2857H10.3929V16.1111V15.8042L10.1777 15.5853L7.44464 12.8055L10.1777 10.0258ZM14.7399 28.0317L11.56 33.4221L9.85164 29.9469L9.6456 29.5278H9.17857H6.29474L8.68445 25.3611H12.1142L14.7399 28.0317ZM26.8214 29.5278H26.3544L26.1484 29.9469L24.44 33.4221L21.2601 28.0317L23.8858 25.3611H27.3155L29.7053 29.5278H26.8214Z"/>' +
  '<circle stroke="#FFAB2C" fill="#FFC82C" cx="18" cy="13" r="5.5"/></svg>';
// some sets done but not all
const HALF_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><defs><clipPath id="l"><rect x="0" y="0" width="18" height="36"/></clipPath><clipPath id="r"><rect x="18" y="0" width="18" height="36"/></clipPath></defs>' +
  `<g clip-path="url(#r)">${PROGRESS_SVG}</g><g clip-path="url(#l)">${DONE_SVG}</g></svg>`;
const svgUrl = (svg: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;

const rowClasses = classModuleFinder('GameListEntryContainer', 'GameListEntryName');
type RowClasses = NonNullable<ReturnType<typeof rowClasses>>;

const css = (c: RowClasses) => `
.${c.GameListEntryContainer}[${LABEL_ATTR}]::after {
  content: attr(${LABEL_ATTR});
  margin-left: auto; margin-right: 8px; padding-left: 16px; flex: 0 0 auto;
  font-size: 10px; line-height: 14px; color: ${PALETTE.note}; font-variant-numeric: tabular-nums;
  background: ${svgUrl(PROGRESS_SVG)} left center / 12px 12px no-repeat;
}
.${c.GameListEntryContainer}[${LABEL_ATTR}=""]::after { width: 12px; height: 14px; padding-left: 0; }
.${c.GameListEntryContainer}[${HALF_ATTR}]::after { background-image: ${svgUrl(HALF_SVG)}; background-size: 14px 14px; padding-left: 18px; }
.${c.GameListEntryContainer}[${HALF_ATTR}][${LABEL_ATTR}=""]::after { width: 14px; padding-left: 0; }
.${c.GameListEntryContainer}[${DONE_ATTR}]::after {
  /* no text -> needs explicit size */
  width: 14px; height: 14px; padding-left: 0; background-image: ${svgUrl(DONE_SVG)}; background-size: 14px 14px;
}
`;

function label(appId: number): { text: string; done: boolean; half: boolean } | null {
  if (!isSteamApp(appId)) return null;
  const p = getProgress(appId, false);
  if (!p || p.total === 0 || p.unlocked === 0) return null;
  const s = getSettings();
  if (p.allUnlocked) return { text: '', done: true, half: false };
  return {
    text: s.sidebarPercent ? `${Math.floor(p.percentage)}%` : '',
    done: false,
    half: s.sidebarHalf && p.setsTotal > 1 && p.setsCompleted > 0,
  };
}

function decorate(row: HTMLElement, force: boolean): void {
  const appId = findAppIdFromElement(row);
  if (!appId) {
    clear(row);
    return;
  }
  if (!force && row.getAttribute(APP_ATTR) === String(appId)) return;
  row.setAttribute(APP_ATTR, String(appId));
  const l = label(appId);
  if (!l) {
    row.removeAttribute(LABEL_ATTR);
    row.removeAttribute(DONE_ATTR);
    row.removeAttribute(HALF_ATTR);
    return;
  }
  row.setAttribute(LABEL_ATTR, l.text);
  row.toggleAttribute(DONE_ATTR, l.done);
  row.toggleAttribute(HALF_ATTR, l.half);
}

function clear(row: Element): void {
  row.removeAttribute(APP_ATTR);
  row.removeAttribute(LABEL_ATTR);
  row.removeAttribute(DONE_ATTR);
  row.removeAttribute(HALF_ATTR);
}

export function initSidebarProgress(doc: Document): () => void {
  let decorated = false;
  let lastFull = 0;

  const scan = () => {
    const c = rowClasses();
    if (!c) return;
    if (!getSettings().sidebarProgress) {
      if (decorated) doc.querySelectorAll(`[${APP_ATTR}]`).forEach(clear);
      decorated = false;
      return;
    }
    injectStyles(doc, STYLE_ID, css(c));
    decorated = true;
    const force = Date.now() - lastFull > REFRESH_MS;
    if (force) lastFull = Date.now();
    doc.querySelectorAll<HTMLElement>('.' + c.GameListEntryContainer).forEach((row) => decorate(row, force));
  };

  const stopSettings = subscribeSettings(() => {
    lastFull = 0;
    scan();
  });
  const stopObserver = observeThrottled(doc, scan, 150);
  const timer = setInterval(scan, REFRESH_MS);
  return () => {
    clearInterval(timer);
    stopObserver();
    stopSettings();
    doc.querySelectorAll(`[${APP_ATTR}]`).forEach(clear);
  };
}
