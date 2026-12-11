import { describe, expect, it } from 'vitest';
import { parseInline, type Block } from './markdown';
import { ARTICLES } from './savoir';

const texts = (b: Block): string[] => ('text' in b ? [b.text] : 'items' in b ? b.items : [...b.head, ...b.rows.flat()]);

describe('bibliothèque Savoir', () => {
  it('chaque article a un chapô, des sources et des sections', () => {
    for (const a of ARTICLES) {
      expect(a.lead, a.slug).not.toBe('');
      expect(a.sources.length, a.slug).toBeGreaterThan(0);
      expect(a.blocks.some((b) => b.kind === 'h2'), a.slug).toBe(true);
    }
  });

  it('chaque appel [n] renvoie à une source listée', () => {
    for (const a of ARTICLES) {
      const refs = a.blocks.flatMap(texts).flatMap((t) => parseInline(t).flatMap((x) => (x.t === 'ref' ? [x.n] : [])));
      for (const n of refs) expect(a.sources, `${a.slug} [${n}]`).toContain(n);
    }
  });

  it('slugs uniques', () => {
    expect(new Set(ARTICLES.map((a) => a.slug)).size).toBe(ARTICLES.length);
  });
});
