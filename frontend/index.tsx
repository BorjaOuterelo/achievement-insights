import { IconsModule, definePlugin } from '@steambrew/client';
import { log } from './utils';

export default definePlugin(() => {
  log('loaded');
  return {
    title: 'Achievement Insights',
    icon: <IconsModule.Settings />,
    content: <div style={{ padding: 16 }}>Nothing here yet</div>,
  };
});
