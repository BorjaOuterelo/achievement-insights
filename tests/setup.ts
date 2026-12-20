/*
 * Loaded before every test file. Stands in for what the code gets from Steam:
 * @steambrew/client (with a fake backend), React and localStorage.
 */
import { mock } from 'bun:test';

type Handler = (args?: any) => unknown;

/** Fake backend: tests put handlers here, keyed by the Lua function name. */
export const backend: Record<string, Handler> = {};

mock.module('@steambrew/client', () => ({
  callable: (name: string) => async (args?: unknown) => {
    const handler = backend[name];
    if (!handler) throw new Error(`no fake backend for ${name}`);
    return handler(args);
  },
  findClassModule: () => undefined,
  findModuleExport: () => undefined,
  getReactInstance: () => null,
}));

mock.module('react', () => ({ default: { useSyncExternalStore: () => undefined } }));

/** localStorage that keeps items as own properties, so Object.keys() lists them like the real one. */
class MemoryStorage {
  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this, key) ? (this as any)[key] : null;
  }
  setItem(key: string, value: string): void {
    (this as any)[key] = String(value);
  }
  removeItem(key: string): void {
    delete (this as any)[key];
  }
  clear(): void {
    for (const key of Object.keys(this)) delete (this as any)[key];
  }
}
(globalThis as any).localStorage = new MemoryStorage();

/** Lets pending promise callbacks run (the fake backend answers asynchronously). */
export async function flush(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}
