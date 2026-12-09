import { describe, expect, it } from 'vitest';
import { describeGuild, RelationIndex, toxicityInfo, type Plant } from '../src';

const P = (id: string, toxicity?: string): Plant =>
  ({ id, latin: `G ${id}`, common: id, family: 'X', strata: ['SHRUB'], categories: [], functions: [], lifecycle: 'PERENNIAL', phMin: 5.5, phMax: 7.5, water: 3, usdaMin: 5, light: ['SUN'], height: 2, width: 2, growth: 'MEDIUM', yearsToMaturity: 3, hydromorphyTolerance: 0, source: 't', traits: toxicity ? { toxicity } : undefined }) as Plant;

describe('toxicité', () => {
  it('mention Permapeople « Toxic » : danger, traduite en français', () => {
    expect(toxicityInfo(P('laurier', 'Toxic, invasive, not for compost, not for insects or bees'))).toEqual({
      level: 'danger',
      text: 'envahissante, à ne pas composter, néfaste aux insectes et aux abeilles',
    });
  });
  it('fiche vérifiée qui nomme une partie : simple précaution ; « Weed potential » seul : rien', () => {
    expect(toxicityInfo(P('pommier', 'pépins (amygdaline)'))?.level).toBe('precaution');
    expect(toxicityInfo(P('molene', 'Weed potential'))).toBeUndefined();
    expect(toxicityInfo(P('elaeagnus', 'Invasive'))).toEqual({ level: 'precaution', text: 'envahissante' });
  });
  it('la guilde signale ses plantes toxiques en premier', () => {
    const plants = [P('laurier', 'Toxic'), P('pommier', 'pépins (amygdaline)')];
    const g = describeGuild({ plants, index: new RelationIndex(plants, [], []) }, ['laurier', 'pommier']);
    expect(g.warnings[0]).toMatch(/^Plante toxique : laurier\./);
    expect(g.warnings.join(' ')).not.toMatch(/pommier/);
  });
});
