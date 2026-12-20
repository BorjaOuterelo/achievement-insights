import { log } from '.';
import { throttle } from '../../shared/throttle';

export { injectStyles } from '../../shared/dom';

export function observeThrottled(doc: Document, callback: () => void, delayMs: number) {
  const run = () => {
    try {
      callback();
    } catch (e) {
      log(e);
    }
  };
  const scheduled = throttle(run, delayMs);
  const observer = new MutationObserver(scheduled);
  observer.observe(doc.body, { childList: true, subtree: true });
  run();
  return () => {
    observer.disconnect();
    scheduled.cancel();
  };
}
