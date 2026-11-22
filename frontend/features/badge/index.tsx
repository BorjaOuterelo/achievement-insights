import { initStatMount } from '../../lib/stat-mount';
import { InsightsTile } from './components/insights-tile';

export function initBadge(doc: Document): () => void {
  return initStatMount(doc, () => true, 1, (appId, classes) => <InsightsTile appId={appId} classes={classes} />);
}
