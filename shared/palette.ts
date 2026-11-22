// steam's css vars. fallbacks are for the store/community pages which don't define them
export const PALETTE = {
  title: 'var(--color-text-light-title, #f1f2f3)',
  body: 'var(--color-text-light-body, #acb2b8)',
  muted: 'var(--color-text-light-description, #9a9fa5)',
  note: 'var(--color-text-light-note, #636b74)',
  warn: 'var(--color-amber-9, #ffc53d)',
  bad: 'var(--color-red-9, #e5484d)',
  accent: 'var(--color-blue-11, #70b8ff)',
  link: '#67c1f5',
  chip: 'rgba(255, 255, 255, .08)',
} as const;
