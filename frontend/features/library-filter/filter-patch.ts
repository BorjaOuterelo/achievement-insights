import { throttle } from '../../../shared/throttle';
import {
  AppFilter,
  AppOverview,
  Collection,
  FilterClass,
  FilterGroup,
  getCollectionStore,
  getUIStore,
  isRatable,
  StoredFilterSpec,
} from '../../lib/steam';
import { getSettings } from '../../stores/settings';
import { apps } from '../../stores/steamhunters';
import { log } from '../../utils';

// steam uses 0-8, protondb badges plugin takes 9
export const TIME_GROUP = 10;
export const POSSIBLE_GROUP = 11;
const OUR_GROUPS = [TIME_GROUP, POSSIBLE_GROUP];

// max is exclusive, in minutes. option value is index+1
// FIXME: options are positional, reordering these breaks saved dynamic collections
export const TIME_BUCKETS = [
  { label: 'Under 5h', max: 5 * 60 },
  { label: '5–20h', max: 20 * 60 },
  { label: '20–50h', max: 50 * 60 },
  { label: '50h+', max: Infinity },
] as const;
export const POSSIBLE_OPTION = 1;

/** The filter option (1-based) for a time to 100%, in minutes. */
export const timeBucket = (minutes: number) => TIME_BUCKETS.findIndex((b) => minutes < b.max) + 1;

export function ensureGroups(filter: AppFilter): boolean {
  const groups = filter.m_filterSpec?.filterGroups;
  if (!groups) return false;
  while (groups.length <= POSSIBLE_GROUP) groups.push({ rgOptions: [], bAcceptUnion: true } as FilterGroup);
  return true;
}

const optionsOf = (filter: AppFilter | undefined, group: number) => filter?.m_filterSpec?.filterGroups?.[group]?.rgOptions;
const hasSelection = (filter: AppFilter | undefined) => OUR_GROUPS.some((g) => !!optionsOf(filter, g)?.length);

export function clearSelection(filter: AppFilter | undefined): void {
  for (const g of OUR_GROUPS) {
    const options = optionsOf(filter, g);
    if (options?.length) options.splice(0, options.length);
  }
}

const dynamicCollectionsWithSelection = (): Collection[] =>
  (getCollectionStore()?.userCollections ?? []).filter((c) => c.bIsDynamic && hasSelection(c.m_filter));

// splice-to-self trips steam's mobx observer so the list refilters
export const rematchLibrary = throttle(() => {
  for (const g of OUR_GROUPS) {
    const options = optionsOf(getUIStore()?.currentAppFilter, g);
    if (options?.length) options.splice(0, options.length, ...options);
  }
  for (const c of dynamicCollectionsWithSelection()) c.UpdateAllApps();
}, 500);

function restoreSelection(filter: AppFilter, spec: StoredFilterSpec | undefined): void {
  if (hasSelection(filter)) return;
  ensureGroups(filter);
  for (const g of OUR_GROUPS) {
    const saved = spec?.filterGroups?.[g]?.rgOptions ?? [];
    if (saved.length) optionsOf(filter, g)?.push(...saved);
  }
}

function restoreCollections(): void {
  const store = getCollectionStore();
  for (const c of store?.userCollections ?? []) {
    if (!c.bIsDynamic || !c.m_filter || hasSelection(c.m_filter)) continue;
    restoreSelection(c.m_filter, store?.m_cloudStorageMap?.GetObject(c.id)?.filterSpec);
    if (hasSelection(c.m_filter)) c.UpdateAllApps();
  }
}

function passes(filter: AppFilter, app: AppOverview): boolean {
  const timeOptions = optionsOf(filter, TIME_GROUP) ?? [];
  const possibleOptions = optionsOf(filter, POSSIBLE_GROUP) ?? [];
  if (!timeOptions.length && !possibleOptions.length) return true;
  if (!isRatable(app)) return false;

  const data = apps.cached(app.appid);
  // no fetching from here on purpose, that would hit steamhunters for the whole library
  if (!data?.found || !data.achievementCount) return false;

  if (possibleOptions.length && data.unobtainableCount > 0) return false;
  if (timeOptions.length) {
    const minutes = getSettings().timeMode === 'fastest' ? data.fastestMinutes : data.medianMinutes;
    if (minutes === null) return false;
    if (!timeOptions.includes(timeBucket(minutes))) return false;
  }
  return true;
}

type MatchMethod = 'MatchesImpl' | 'MatchesScoredImpl';
type MatchFn = (this: AppFilter, app: AppOverview) => boolean | number;
type Patchable = Record<MatchMethod, MatchFn>;

let installed = false;
let active = false;

function prototypeChain(instance: object): object[] {
  const chain: object[] = [];
  for (let proto = Object.getPrototypeOf(instance); proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto))
    chain.push(proto);
  return chain;
}

const hasOwn = (target: object, key: string) => Object.prototype.hasOwnProperty.call(target, key);

function baseClassDefining(instance: object, method: MatchMethod): Patchable | null {
  const owners = prototypeChain(instance).filter((proto) => hasOwn(proto, method));
  return (owners[owners.length - 1] as Patchable | undefined) ?? null;
}

function patchStorageFormat(instance: object): void {
  for (const proto of prototypeChain(instance)) {
    const cls = proto.constructor as unknown as FilterClass;
    if (!hasOwn(cls, 'FromStorageFormat')) continue;
    const original = cls.FromStorageFormat;
    cls.FromStorageFormat = function (spec) {
      const filter = original.call(this, spec);
      if (filter && active) restoreSelection(filter, spec);
      return filter;
    };
  }
}

// never unpatch: protondb badges wraps the same methods and we'd break theirs.
// when disabled the wrapper just passes through
export function installFilterPatch(): boolean {
  active = true;
  if (installed) return true;
  const filter = getUIStore()?.collectionsAppFilter;
  if (!filter) return false;
  const target = baseClassDefining(filter, 'MatchesImpl');
  if (!target) {
    log('no MatchesImpl?');
    return false;
  }
  const wrap = (name: MatchMethod, miss: boolean | number) => {
    const original = target[name];
    target[name] = function (app) {
      const result = original.call(this, app);
      if (!active || !result) return result;
      try {
        return passes(this, app) ? result : miss;
      } catch (e) {
        log('filter error', e);
        return result;
      }
    };
  };
  wrap('MatchesImpl', false);
  wrap('MatchesScoredImpl', 0);
  patchStorageFormat(filter);
  restoreCollections();
  installed = true;
  return true;
}

export function deactivateFilterPatch(): void {
  active = false;
}
