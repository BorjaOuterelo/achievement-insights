import { beforeEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';

import { CHIPS_CLASS, chipsFor, enrichTitles, normalizeTitle, Obtainability } from '../shared/achievement-chips';

let doc: Document;
beforeEach(() => {
  const window = new Window();
  (globalThis as any).NodeFilter = window.NodeFilter;
  doc = window.document as unknown as Document;
});

const texts = (el: Element) => Array.from(el.children).map((c) => [c.textContent, c.className]);

describe('normalizeTitle', () => {
  test('ignores case, punctuation and ellipsis style', () => {
    expect(normalizeTitle('Don’t Stop…')).toBe(normalizeTitle("don't stop..."));
    expect(normalizeTitle('  Ready, Set,   GO! ')).toBe('ready set go');
  });

  test('keeps letters outside ASCII', () => {
    expect(normalizeTitle('Über-Café')).toBe('über café');
  });
});

describe('chipsFor', () => {
  const achievement = { points: 42, obtainability: Obtainability.ConditionallyObtainable, tagIds: [1, 9, 999] };

  test('shows points, obtainability and known tags, missable in warning colour', () => {
    expect(texts(chipsFor(achievement, doc))).toEqual([
      ['42 pts', 'ach-insights-points'],
      ['Conditionally obtainable', 'ach-insights-warn'],
      ['Missable', 'ach-insights-warn'],
      ['Collectible', ''],
    ]);
  });

  test('respects the points and tags settings', () => {
    expect(texts(chipsFor(achievement, doc, { points: false, tags: true }))[0]).toEqual(['Conditionally obtainable', 'ach-insights-warn']);
    expect(texts(chipsFor(achievement, doc, { points: true, tags: false }))).toEqual([['42 pts', 'ach-insights-points']]);
  });

  test('marks unobtainable achievements in the bad colour', () => {
    expect(texts(chipsFor({ points: 1, obtainability: Obtainability.Unobtainable, tagIds: [] }, doc))[1]).toEqual([
      'Unobtainable',
      'ach-insights-bad',
    ]);
  });
});

describe('enrichTitles', () => {
  const list = [
    { apiName: 'ACH_STOP', name: "Don't Stop...", points: 10, obtainability: 0, tagIds: [] },
    { apiName: 'ACH_GO', name: 'Go', points: 20, obtainability: 0, tagIds: [] },
  ];

  const page = () => {
    doc.body.innerHTML = `
      <nav><div><span>Go</span></div></nav>
      <div class="row"><div><span>Don’t Stop…</span></div></div>
      <div class="row"><div><span>Go</span></div></div>
      <div class="row"><div><span>Unknown</span></div></div>`;
    return doc.body as unknown as HTMLElement;
  };

  test('adds chips under matching titles and skips other text', () => {
    const root = page();
    expect(enrichTitles(root, list, 'data-t', 'nav')).toBe(2);
    expect(root.querySelector('[data-t="ACH_STOP"]')?.textContent).toBe('Don’t Stop…');
    expect(root.querySelectorAll('.' + CHIPS_CLASS)).toHaveLength(2);
    expect(root.querySelector('nav .' + CHIPS_CLASS)).toBeNull();
  });

  test('does nothing the second time', () => {
    const root = page();
    enrichTitles(root, list, 'data-t', 'nav');
    expect(enrichTitles(root, list, 'data-t', 'nav')).toBe(0);
    expect(root.querySelectorAll('.' + CHIPS_CLASS)).toHaveLength(2);
  });
});
