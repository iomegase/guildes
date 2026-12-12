import { describe, expect, it } from 'vitest';
import { DEFINITIONS, STAT_DEFINITION } from './definitions';

describe('définitions des caractéristiques', () => {
  it('chaque critère du score a sa définition', () => {
    for (const k of ['soil', 'climate', 'altitude', 'water', 'light'] as const) expect(DEFINITIONS[STAT_DEFINITION[k]], k).toBeDefined();
  });
  it('chaque définition a un titre, un texte et la règle appliquée dans Guildes', () => {
    for (const [k, d] of Object.entries(DEFINITIONS)) {
      expect(d.title, k).not.toBe('');
      expect(d.what.length, k).toBeGreaterThan(0);
      expect(d.inGuildes.length, k).toBeGreaterThan(0);
    }
  });
});
