import { describe, expect, it } from 'vitest';
import { aggregateDuke, tcmBySpecies } from './pharmacopeia-lib';

describe('pharmacopées : import', () => {
  it('Dr. Duke : usages par tradition, exclusions de sécurité, risques', () => {
    const rows = [
      { activity: 'Sedative', genus: 'Melissa', species: 'officinalis', country: 'Europe' },
      { activity: 'Carminative', genus: 'Melissa', species: 'officinalis', country: 'Spain' },
      { activity: 'Insomnia', genus: 'Melissa', species: 'officinalis', country: 'Iraq' },
      { activity: 'Cancer', genus: 'Melissa', species: 'officinalis', country: 'Elsewhere' },
      { activity: 'Abortifacient', genus: 'Melissa', species: 'officinalis', country: '' },
      { activity: 'Cough', genus: 'Autre', species: 'plante', country: 'China' },
    ];
    const m = aggregateDuke(rows, (b) => b === 'melissa officinalis');
    const it = m.get('melissa officinalis')!;
    expect(m.has('autre plante')).toBe(false);
    const eu = it.uses.find((u) => u.tradition === 'EUROPE')!;
    expect(eu.systems.sort()).toEqual(['DIGESTIF', 'NERVEUX']);
    expect(eu.properties).toEqual(expect.arrayContaining(['sédative', 'carminative']));
    expect(it.uses.find((u) => u.tradition === 'MOYEN_ORIENT')?.systems).toEqual(['NERVEUX']);
    expect(JSON.stringify(it.uses)).not.toMatch(/cancer/i);
    expect(it.risks).toEqual([{ level: 'R2', reason: 'abortive : à éviter pendant la grossesse' }]);
  });
  it('TCM-MKG : matière au binôme exact, nature / saveurs / méridiens en français', () => {
    const pieces = [
      { id: 'C2', hanzi: '枸杞叶', pinyin: 'gou qi ye', english: 'Lycium barbarum folium' },
      { id: 'C1', hanzi: '枸杞子', pinyin: 'gou qi zi', english: 'Lycium barbarum' },
      { id: 'C3', hanzi: '阿魏', pinyin: 'a wei', english: 'Resina Ferulae' },
    ];
    const props = [
      { id: 'C1', value: 'Neutral therapeutic', cls: 'Therapeutic nature' },
      { id: 'C1', value: 'Sweet medicinal', cls: 'Medicinal flavor' },
      { id: 'C1', value: 'Liver meridian', cls: 'Meridian tropism' },
      { id: 'C1', value: 'Kidney meridian', cls: 'Meridian tropism' },
    ];
    const m = tcmBySpecies(pieces, props, () => true);
    expect(m.get('lycium barbarum')).toEqual({ pinyin: 'gou qi zi', hanzi: '枸杞子', nature: 'neutre', flavors: ['douce'], meridians: ['Foie', 'Rein'] });
    expect(m.size).toBe(1);
  });
});

describe('pharmacopées : noms pharmaceutiques chinois', () => {
  const props = [
    { id: 'F', value: 'Neutral therapeutic', cls: 'Therapeutic nature' },
    { id: 'A', value: 'Warm therapeutic', cls: 'Therapeutic nature' },
    { id: 'C', value: 'Cold therapeutic', cls: 'Therapeutic nature' },
  ];
  const pieces = [
    { id: 'C', hanzi: '地骨皮', pinyin: 'di gu pi', english: 'Cortex Lycii' },
    { id: 'F', hanzi: '枸杞子', pinyin: 'gou qi zi', english: 'Fructus Lycii' },
    { id: 'A', hanzi: '大蒜', pinyin: 'da suan', english: 'Bulbus Allii' },
  ];
  const m = tcmBySpecies(pieces, props, () => true);
  it('espèce officielle connue : rattachée, avec le nom pharmaceutique', () => {
    expect(m.get('lycium barbarum')).toMatchObject({ pinyin: 'gou qi zi', nature: 'neutre', pharmaName: 'Fructus Lycii' });
    expect(m.get('lycium chinense')).toMatchObject({ pinyin: 'di gu pi' });
    expect(m.has('lycium europaeum')).toBe(false);
  });
  it('nom pharmaceutique sans espèce certaine : jamais rattaché au hasard dans le genre', () => {
    expect([...m.keys()].some((k) => k.startsWith('allium'))).toBe(false);
  });
});
