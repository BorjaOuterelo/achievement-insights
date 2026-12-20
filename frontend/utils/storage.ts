import { log } from '.';

// localStorage can throw (quota, corrupt json), never let that break a feature

export function readJson<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    log(key, e);
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    log(key, e);
  }
}

export function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
