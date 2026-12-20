import React from 'react';
import { DialogCheckbox, Focusable } from '@steambrew/client';

import { getTooltip } from '../../../components/tooltip';
import { AppFilter } from '../../../lib/steam';
import { cn } from '../../../utils';
import { POSSIBLE_GROUP, POSSIBLE_OPTION, TIME_BUCKETS, TIME_GROUP } from '../filter-patch';

export type PanelClasses = Record<
  'Container' | 'WideFormat' | 'FilterArea' | 'FilterBucket' | 'FilterBucketLabel' | 'FilterBucketBoxes' | 'Row' | 'Checkbox',
  string
>;

export interface BucketProps {
  appFilter: AppFilter;
  fnOnChange?: () => void;
  classes: PanelClasses;
}

export function InsightsBucket({ appFilter, fnOnChange, classes }: BucketProps) {
  const [, rerender] = React.useReducer((n: number) => n + 1, 0);
  const Tooltip = getTooltip();

  const toggle = (group: number, option: number, checked: boolean) => {
    appFilter.SelectOption(group, option, checked);
    fnOnChange?.();
    rerender();
  };

  const row = (key: string, group: number, option: number, label: string, tip: string) => {
    const checkbox = (
      <DialogCheckbox
        className={classes.Checkbox}
        checked={appFilter.BIsSelected(group, option)}
        onChange={(checked: boolean) => toggle(group, option, checked)}
        label={label}
      />
    );
    return (
      <Focusable key={key} className={classes.Row}>
        {Tooltip ? <Tooltip toolTipContent={tip}>{checkbox}</Tooltip> : checkbox}
      </Focusable>
    );
  };

  return (
    <Focusable className={cn(classes.FilterBucket, 'ach-insights-bucket')} flow-children="column">
      <div className={classes.FilterBucketLabel}>Time to 100%</div>
      <div className="ach-insights-bucket-note">Only games whose page you've opened</div>
      <div className={classes.FilterBucketBoxes} tabIndex={-1}>
        {TIME_BUCKETS.map((b, i) => row(`t${i}`, TIME_GROUP, i + 1, b.label, `Time to 100%: ${b.label}`))}
        {row('possible', POSSIBLE_GROUP, POSSIBLE_OPTION, '100% possible', 'Hide games with unobtainable achievements')}
      </div>
    </Focusable>
  );
}
