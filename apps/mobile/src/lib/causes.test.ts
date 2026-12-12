import { describe, expect, it } from 'vitest';
import bundle from '../../assets/data/plants-bundle.json';
import { CAUSES } from './causes';

describe('explications des incompatibilités', () => {
  it('chaque règle « à éviter » de la base a son explication sourcée', () => {
    const rules = (bundle as { rules: { type: string; mechanism: string }[] }).rules.filter((r) => r.type === 'ANTAGONIST');
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) {
      const c = CAUSES[r.mechanism];
      expect(c, r.mechanism).toBeDefined();
      expect(c.sources?.length, r.mechanism).toBeGreaterThan(0);
    }
  });
});
