import { PALETTE } from '../../../shared/palette';
import { PanelClasses } from './components/insights-bucket';

export const FILTER_STYLE_ID = 'ach-insights-filter-styles';

export const filterCss = (c: PanelClasses) => `
.ach-insights-bucket { order: 7; }
.ach-insights-bucket-note { font-size: 11px; color: ${PALETTE.note}; margin: -4px 0 6px; }
.${c.Container} .${c.WideFormat} .${c.FilterArea}:has(.ach-insights-bucket) { grid-template-columns: repeat(5, 1fr); }
.${c.Container} .${c.WideFormat} .${c.FilterArea}:has(.ach-insights-bucket):has(.pdb-bucket) { grid-template-columns: repeat(6, 1fr); }
`;
