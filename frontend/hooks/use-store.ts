import React from 'react';
import { onDataUpdate } from '../stores/steamhunters';

export function useStore<T>(store: { cached(id: number): T | undefined; request(id: number): Promise<T | null> }, appId: number) {
  const [value, setValue] = React.useState<T | undefined | null>(() => store.cached(appId));
  React.useEffect(() => {
    const current = store.cached(appId);
    setValue(current);
    if (current === undefined) store.request(appId).then(setValue);
    const stop = onDataUpdate((id) => {
      if (id === appId) setValue(store.cached(appId) ?? null);
    });
    return () => {
      stop();
    };
  }, [appId]);
  return value; // undefined = loading, null = failed
}
