import React from 'react';
import { DialogButton, Dropdown, Field, ToggleField } from '@steambrew/client';

import { setSetting, Settings, useSettings } from '../../../stores/settings';
import { clearDataCache } from '../../../stores/steamhunters';

function ClearCacheButton() {
  const [label, setLabel] = React.useState('Clear');
  const clear = async () => {
    setLabel('Clearing...');
    await clearDataCache();
    setLabel('Cleared');
    setTimeout(() => setLabel('Clear'), 2000);
  };
  return (
    <DialogButton onClick={clear} disabled={label !== 'Clear'} style={{ padding: '0 16px' }}>
      {label}
    </DialogButton>
  );
}

type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

function Toggle({
  k,
  label,
  description,
  disabled,
  indent,
}: {
  k: BoolKey;
  label: string;
  description?: string;
  disabled?: boolean;
  indent?: boolean;
}) {
  const s = useSettings();
  return (
    <div style={indent ? { paddingLeft: 24 } : undefined}>
      <ToggleField label={label} description={description} checked={s[k]} disabled={disabled} onChange={(v) => setSetting(k, v)} />
    </div>
  );
}

function Section({ title, description }: { title: string; description?: string }) {
  return (
    <Field
      label={<span style={{ textTransform: 'uppercase', letterSpacing: '.06em', fontSize: 12, opacity: 0.7 }}>{title}</span>}
      description={description}
      bottomSeparator="none"
      focusable={false}
    />
  );
}

export function SettingsPanel() {
  const s = useSettings();
  return (
    <>
      <Section title="Game page" />
      <Toggle
        k="badge"
        label="Achievement Insights tile"
        description="The tile next to Steam's play time and achievements. Click it to open the game on SteamHunters."
      />
      <Toggle k="tileTime" label="Time to 100%" disabled={!s.badge} indent />
      <div style={{ paddingLeft: 24 }}>
        <Field label="Which time" disabled={!s.badge || !s.tileTime}>
          <Dropdown
            disabled={!s.badge || !s.tileTime}
            rgOptions={[
              { label: 'Median', data: 'median' },
              { label: 'Fastest', data: 'fastest' },
            ]}
            selectedOption={s.timeMode}
            onChange={(o: { data: 'median' | 'fastest' }) => setSetting('timeMode', o.data)}
          />
        </Field>
      </div>
      <Toggle k="tilePoints" label="Points" disabled={!s.badge} indent />
      <Toggle k="tileWarnings" label="Missable and unobtainable warnings" disabled={!s.badge} indent />
      <Toggle
        k="tileProgress"
        label="Your achievement sets"
        description="e.g. “1/3 sets complete · 47 left”, for games with DLC or extra sets"
        disabled={!s.badge}
        indent
      />
      <Toggle k="libraryBox" label="Achievement Insights box" description="Above Steam's achievements, on the right of the game page" />

      <Section title="Library list" />
      <Toggle k="sidebarProgress" label="Achievement badge" description="Steam's achievement badge next to each game you have started" />
      <Toggle k="sidebarPercent" label="Percentage" disabled={!s.sidebarProgress} indent />
      <Toggle
        k="sidebarHalf"
        label="Half-colour badge"
        description="When some achievement sets are complete and others aren't"
        disabled={!s.sidebarProgress}
        indent
      />
      <Toggle
        k="libraryFilter"
        label="Time to 100% filter"
        description="In Library Filters and dynamic collections (games whose page you have opened)"
      />

      <Section title="Achievements" description="Steam's achievements window, and the community page for the chips" />
      <Toggle k="achievementRows" label="Details in the achievements window" />
      <Toggle
        k="achievementSwitch"
        label="Insights switch in the toolbar"
        description="Off: details always shown"
        disabled={!s.achievementRows}
        indent
      />
      <Toggle
        k="achievementFilter"
        label="Insights filter"
        description="Show only missable, unobtainable, grind... achievements"
        disabled={!s.achievementRows}
        indent
      />
      <Toggle k="chipPoints" label="Points chip" indent />
      <Toggle k="chipTags" label="Tag chips" description="Missable, Unobtainable, Grind, Online..." indent />

      <Section title="Steam web pages" />
      <Toggle k="storeBox" label="Achievement Insights box on store pages" />
      <Toggle k="communityChips" label="Chips on community achievement pages" />

      <Field label="Cached data" description="Each game is fetched at most once a week" bottomSeparator="none">
        <ClearCacheButton />
      </Field>
    </>
  );
}
