export interface Throttled<A extends unknown[]> {
  (...args: A): void;
  cancel(): void;
}

/** Trailing-edge throttle: runs at most once per `ms`, with the latest arguments. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, ms: number): Throttled<A> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest: A;
  const throttled = ((...args: A) => {
    latest = args;
    timer ??= setTimeout(() => {
      timer = null;
      fn(...latest);
    }, ms);
  }) as Throttled<A>;
  throttled.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return throttled;
}
