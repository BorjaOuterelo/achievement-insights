/*
 * Store page box + community achievement chips.
 * Runs inside the web pages, not the client, so no React and no localStorage settings.
 */
import { callable } from '@steambrew/webkit';

import { CHIPS_CSS, enrichTitles, Obtainability, TAG_MISSABLE } from '../shared/achievement-chips';
import { BOX_LINK_TEXT, BOX_TITLE, boxCss, boxNotes, boxRows, steamHuntersUrl } from '../shared/insights-box';

const getApp = callable<[{ appId: string }], string>('insights_get_app');
const getAchievements = callable<[{ appId: string }], string>('insights_get_achievements');
const getSettings = callable<[], string>('insights_get_settings');

interface WebSettings {
  storeBox: boolean;
  communityChips: boolean;
  chipPoints: boolean;
  chipTags: boolean;
}
async function webSettings(): Promise<WebSettings> {
  const s = parse(await getSettings().catch(() => '{}')) ?? {};
  const on = (v: unknown) => v !== false; // default on until the client has sent anything
  return { storeBox: on(s.storeBox), communityChips: on(s.communityChips), chipPoints: on(s.chipPoints), chipTags: on(s.chipTags) };
}

interface ApiAchievement {
  apiName: string;
  name: string;
  points: number;
  obtainability: number;
  tagIds: number[];
}

const STYLE_ID = 'ach-insights-web-styles';
const BOX_ID = 'ach-insights-store-box';
const TITLE_ATTR = 'data-ach-insights-title';
const CSS = `
${CHIPS_CSS}
#${BOX_ID} .ach-insights-box-footer { margin-top: 8px; text-align: right; }
${boxCss('#' + BOX_ID)}
`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function parse(body: string): any {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

async function fetchAchievements(appId: string): Promise<ApiAchievement[]> {
  const list = parse(await getAchievements({ appId }));
  return Array.isArray(list) ? list.filter((a) => a && typeof a.apiName === 'string' && typeof a.name === 'string') : [];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function storeBox(): HTMLElement | null {
  const col = document.querySelector('div.rightcol.game_meta_data');
  if (!col) return null;
  let box = document.getElementById(BOX_ID);
  if (!box) {
    box = document.createElement('div');
    box.id = BOX_ID;
    box.className = 'block responsive_apppage_details_right';
    // right below steam's achievements block if there is one
    const steamBlock = col.querySelector('#achievement_block')?.closest('.block');
    col.insertBefore(box, steamBlock ? steamBlock.nextSibling : col.firstElementChild);
  }
  return box;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const minutesOrNull = (v: unknown): number | null => (typeof v === 'number' && v > 0 ? v : null);

function renderStore(box: HTMLElement, appId: string, app: any, list: ApiAchievement[]): void {
  const head = `<div class="block_title">${BOX_TITLE}</div>`;
  const foot = `<div class="ach-insights-box-footer"><a class="ach-insights-box-link" href="${steamHuntersUrl(appId)}" target="_blank">${BOX_LINK_TEXT}</a></div>`;
  const muted = (text: string) => (box.innerHTML = `${head}<div class="ach-insights-box-muted">${text}</div>${foot}`);
  if (!app || app.error) return void muted('Data is unavailable right now.');
  if (app.rateLimited) return void muted('Busy, try again in a minute.');
  if (app.notFound || typeof app.name !== 'string') return void muted('No data for this game yet.');
  if (!app.achievementCount) return void muted('This game has no achievements.');

  const data = {
    medianMinutes: minutesOrNull(app.medianCompletionTime),
    fastestMinutes: minutesOrNull(app.fastestCompletionTime),
    achievementCount: num(app.achievementCount),
    points: num(app.points),
    playersStarted: num(app.playersStartedCount),
    playersPerfected: num(app.playersPerfectedCount),
    unobtainableCount: num(app.unobtainableAchievementCount),
    missable: list.filter((a) => a.tagIds?.includes(TAG_MISSABLE) && a.obtainability !== Obtainability.Unobtainable).map((a) => a.name),
  };
  const rows = boxRows(data).map(([k, v]) => `<div class="ach-insights-box-row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`);
  const notes = boxNotes(data).map(
    (n) => `<div class="ach-insights-box-${n.kind}"${n.title ? ` title="${esc(n.title)}"` : ''}>${esc(n.text)}</div>`,
  );
  box.innerHTML = head + rows.join('') + notes.join('') + foot;
}

async function storePage(appId: string): Promise<void> {
  // rightcol isn't always there yet, wait up to 5s
  for (let i = 0; i < 20 && !document.querySelector('div.rightcol.game_meta_data'); i++) await sleep(250);
  const box = storeBox();
  if (!box) return;
  injectStyles();
  box.innerHTML = `<div class="block_title">${BOX_TITLE}</div><div class="ach-insights-box-muted">Loading...</div>`;
  const app = parse(await getApp({ appId }));
  renderStore(box, appId, app, []);
  if (app?.achievementCount) renderStore(box, appId, app, await fetchAchievements(appId));
}

async function achievementsPage(appId: string, show: { points: boolean; tags: boolean }): Promise<void> {
  const list = await fetchAchievements(appId);
  if (!list.length) return;
  injectStyles();
  // page re-renders the list on scroll/filter
  let queued = false;
  const run = () => {
    queued = false;
    enrichTitles(document.body, list, TITLE_ATTR, 'head, script, style, nav, header', show);
  };
  run();
  new MutationObserver(() => {
    if (!queued) {
      queued = true;
      setTimeout(run, 200);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

export default async function WebkitMain() {
  const url = location.href;
  const store = url.match(/^https:\/\/store\.steampowered\.com\/app\/(\d+)/);
  const community = url.match(/^https:\/\/steamcommunity\.com\/(?:(?:id|profiles)\/[^/]+\/achievements|stats)\/(\d+)/);
  if (!store && !(community && /achievements/.test(url))) return;
  const s = await webSettings();
  if (store && s.storeBox) return storePage(store[1]);
  if (community && s.communityChips) return achievementsPage(community[1], { points: s.chipPoints, tags: s.chipTags });
}
