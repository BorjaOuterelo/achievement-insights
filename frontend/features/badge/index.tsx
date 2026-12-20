import { initStatMount } from '../../lib/stat-mount';
import { getSettings } from '../../stores/settings';
import { InsightsTile } from './components/insights-tile';

export function initBadge(doc: Document): () => void {
  return initStatMount(
    doc,
    () => getSettings().badge,
    1,
    (appId, classes) => <InsightsTile appId={appId} classes={classes} />,
  );
}
