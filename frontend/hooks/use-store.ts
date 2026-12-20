import React from 'react';

import { onDataUpdate } from '../stores/steamhunters';

export function useStore<T>(store: { cached(id: number): T | undefined; request(id: number): Promise<T | null> }, appId: number) {
  const [value, setValue] = React.useState<T | undefined | null>(() => store.cached(appId));
  React.useEffect(() => {
    let alive = true;
    const current = store.cached(appId);
    setValue(current);
    if (current === undefined) store.request(appId).then((v) => alive && setValue(v));
    const stop = onDataUpdate((id) => {
      if (id === appId && alive) setValue(store.cached(appId) ?? null);
    });
    return () => {
      alive = false;
      stop();
    };
  }, [appId]);
  return value; // undefined = loading, null = failed
}
