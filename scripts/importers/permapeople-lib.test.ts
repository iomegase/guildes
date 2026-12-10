import { describe, expect, it } from 'vitest';
import { nativeOf, photoOf, toRecord, type PPPlant } from './permapeople-lib';

const pp = (scientific_name: string, data: Record<string, string>, extra: Partial<PPPlant> = {}): PPPlant => ({
  id: 1,
  type: 'Plant',
  name: 'English name',
  scientific_name,
  data: Object.entries(data).map(([key, value]) => ({ key, value })),
  ...extra,
});

describe('importeur Permapeople', () => {
  it('fiche complète (courge, valeurs réelles de l’API)', () => {
    const r = toRecord(
      pp('Cucurbita moschata', {
        'USDA Hardiness zone': '2-11',
        'Light requirement': 'Full sun, Partial sun/shade',
        'Water requirement': 'Moist',
        'Soil pH': '5.5-5.9',
        Height: '0.6',
        Width: '8',
        'Life cycle': 'Annual',
        Layer: 'Vines',
        Growth: 'Fast',
        'Edible parts': 'Flowers, Fruit, Leaves, Seed',
        Edible: 'true',
        Family: 'Cucurbitaceae',
        'Native to': 'Mexico, Guatemala',
      }),
      'Courge musquée',
    )!;
    expect(r).toMatchObject({
      latin: 'Cucurbita moschata',
      common: 'Courge musquée',
      family: 'Cucurbitaceae',
      strata: ['CLIMBER'],
      lifecycle: 'ANNUAL',
      usdaMin: 1, // annuelle : pas de contrainte d'hiver
      phMin: 5.5,
      phMax: 5.9,
      water: 3,
      hydromorphyTolerance: 0,
      light: ['SUN', 'PART'],
      height: 0.6,
      width: 8,
      growth: 'FAST',
      yearsToMaturity: 0,
      functions: ['EDIBLE'],
      categories: ['FRUITIER'],
      traits: { native: 'EXOTIC' },
    });
  });

  it('strates : « Tall trees » = canopée, « Trees » de 15 m et plus aussi ; sinon déduites prudemment', () => {
    const s = (data: Record<string, string>) => toRecord(pp('Quercus robur', { 'USDA Hardiness zone': '5-8', ...data }))?.strata;
    expect(s({ Layer: 'Tall trees', Height: '30' })).toEqual(['CANOPY']);
    expect(s({ Layer: 'Trees', Height: '18' })).toEqual(['CANOPY']);
    expect(s({ Layer: 'Trees', Height: '6' })).toEqual(['SUBCANOPY']);
    expect(s({ Layer: 'Ground cover, Herbs', Height: '0.2' })).toEqual(['GROUNDCOVER', 'HERBACEOUS']);
    expect(s({ 'Life cycle': 'Biennial', Height: '1.5' })).toEqual(['HERBACEOUS']);
    expect(s({ Height: '0.4' })).toEqual(['HERBACEOUS']);
    expect(s({ Height: '20' })).toEqual(['CANOPY']);
    expect(s({ Height: '3' })).toBeUndefined(); // arbuste ou grande herbacée : la fusion la rejettera
  });

  it('« légume » réservé aux annuelles et bisannuelles comestibles (les vivaces comestibles sauvages ne le sont pas)', () => {
    const cat = (lc: string) =>
      toRecord(pp('Rumex acetosa', { 'Native to': 'France', 'Life cycle': lc, Height: '0.6', Edible: 'true', 'Edible parts': 'Leaves' }))!.categories;
    expect(cat('Annual')).toEqual(['LEGUME']);
    expect(cat('Biennial')).toEqual(['LEGUME']);
    expect(cat('Perennial')).toEqual([]);
  });

  it('eau et engorgement', () => {
    const w = (v: string) => {
      const r = toRecord(pp('Salix alba', { 'USDA Hardiness zone': '4-9', 'Water requirement': v }))!;
      return [r.water, r.hydromorphyTolerance];
    };
    expect(w('Dry')).toEqual([2, 0]);
    expect(w('Dry, Moist')).toEqual([2, 0]);
    expect(w('Moist')).toEqual([3, 0]);
    expect(w('Moist, Wet')).toEqual([4, 1]);
    expect(w('Dry, Moist, Wet')).toEqual([3, 1]);
    expect(w('Wet, Water')).toEqual([5, 2]);
  });

  it('lumière : ombre totale reconnue même avec mi-ombre', () => {
    const r = toRecord(pp('Asarum europaeum', { 'Native to': 'France', 'Light requirement': 'Partial sun/shade, Full shade' }))!;
    expect(r.light).toEqual(['PART', 'SHADE']);
  });

  it('fonctions et catégories : fixatrice d’azote, couvre-sol, médicinale', () => {
    const r = toRecord(
      pp('Trifolium repens', { 'USDA Hardiness zone': '3-10', Layer: 'Ground cover', Utility: 'Nitrogen fixer, Ground cover', Medicinal: 'yes', 'Native to': 'Italy' }),
    )!;
    expect(r.functions?.sort()).toEqual(['GROUNDCOVER', 'MEDICINAL', 'NITROGEN_FIXER']);
    expect(r.categories?.sort()).toEqual(['PPAM', 'SERVICE']);
    expect(r.traits?.native).toBe('EUROPE');
  });

  it('écarte variétés, fiches sans nom latin et vivaces exotiques sans rusticité', () => {
    expect(toRecord(pp('Malus domestica', { 'USDA Hardiness zone': '4-8' }, { type: 'Variety', parent_id: 3 }))).toBeUndefined();
    expect(toRecord(pp('', { 'USDA Hardiness zone': '4-8' }))).toBeUndefined();
    expect(toRecord(pp('Theobroma cacao', { 'Life cycle': 'Perennial', 'Native to': 'Brazil' }))).toBeUndefined();
    expect(toRecord(pp('Sorbus torminalis', { 'Life cycle': 'Perennial', 'Native to': 'France' }))).toBeDefined(); // indigène : rusticité par défaut acceptable
    expect(toRecord(pp('Ocimum basilicum', { 'Life cycle': 'Annual', 'Native to': 'India' }))).toBeDefined();
  });

  it('avertissement gardé comme toxicité, sauf « Weed potential »', () => {
    const t = (w: string) => toRecord(pp('Sambucus nigra', { 'Native to': 'France', Warning: w }))!.traits?.toxicity;
    expect(t('Weed potential')).toBeUndefined();
    expect(t('Raw berries toxic')).toBe('Raw berries toxic');
  });

  it('photo : miniature et lien vers la fiche, sans l’image générique', () => {
    expect(photoOf({ ...pp('Morus alba', {}), link: '/plants/morus-alba', images: { thumb: 'https://cdn.permapeople.org/abc' } })).toEqual({
      url: 'https://cdn.permapeople.org/abc',
      pageUrl: 'https://permapeople.org/plants/morus-alba',
    });
    expect(photoOf({ ...pp('Morus alba', {}), images: { thumb: 'https://cdn.permapeople.org/permapeople-permaculture-plant-database-blank.jpg' } })).toBeUndefined();
    expect(photoOf({ ...pp('Morus alba', {}), images: { thumb: null } })).toBeUndefined();
  });

  it('origine', () => {
    expect(nativeOf('Corse, Sardegna')).toBe('FR');
    expect(nativeOf('Japan, Korea')).toBe('EXOTIC');
    expect(nativeOf('')).toBeUndefined();
  });
});

describe('usages Permapeople → fonctions', () => {
  it('répulsif, accumulateur, brise-vent, biomasse, aromatique', async () => {
    const { toRecord } = await import('./permapeople-lib');
    const rec = toRecord({
      id: 1,
      type: 'Plant',
      scientific_name: 'Testus utilis',
      name: 'Test',
      data: [
        { key: 'Layer', value: 'Shrubs' },
        { key: 'Life cycle', value: 'Perennial' },
        { key: 'USDA Hardiness zone', value: '5-9' },
        { key: 'Utility', value: 'Pest control, Dynamic accumulator, Wind breaker, Biomass, Essential Oil' },
      ],
    } as any);
    expect(rec?.functions).toEqual(expect.arrayContaining(['PEST_REPELLENT', 'DYNAMIC_ACCUMULATOR', 'WINDBREAK', 'MULCH', 'AROMATIC']));
    expect(rec?.categories).toContain('PPAM');
  });
});
