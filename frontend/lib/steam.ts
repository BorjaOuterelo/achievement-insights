import React from 'react';
import { findClassModule } from '@steambrew/client';

export interface ReactRoot {
  render(node: React.ReactNode): void;
  unmount(): void;
}

export interface PopupContext {
  m_strName?: string;
  m_popup?: Window;
}

declare global {
  interface Window {
    MainWindowBrowserManager?: { m_lastLocation?: { pathname?: string } };
    g_PopupManager?: { GetExistingPopup?(name: string): PopupContext | undefined };
  }
}

export const isSteamApp = (appId: unknown): appId is number =>
  typeof appId === 'number' && Number.isInteger(appId) && appId > 0 && appId < 0x80000000;

export const getLibraryPath = () => window.MainWindowBrowserManager?.m_lastLocation?.pathname ?? null;

export function libraryAppIdFromPath(path: string | null) {
  const m = path?.match(/\/library\/app\/(\d+)/);
  return m ? +m[1] : null;
}

export function mountReact(host: Element, node: React.ReactNode): ReactRoot {
  const reactDom = window.SP_REACTDOM as { createRoot(host: Element): ReactRoot };
  const root = reactDom.createRoot(host);
  root.render(node);
  return root;
}

export function classModuleFinder<K extends string>(...keys: K[]): () => Record<K, string> | null {
  let found: Record<K, string> | null = null;
  return () => {
    if (found) return found;
    const module = findClassModule((m: Record<string, unknown>) => keys.every((k) => typeof m[k] === 'string'));
    found = (module as Record<K, string> | undefined) ?? null;
    return found;
  };
}
