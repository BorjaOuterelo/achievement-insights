export const log = (...args: unknown[]) => console.log('%c[achievement-insights]', 'color:#1a9fff', ...args);

export const cn = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');
