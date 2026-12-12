import { describe, expect, it } from 'vitest';
import type { Plant } from '@guildes/engine';
import { markMedicinal, partsFromPermapeople, partsFromPharmaName } from '../src/medicinal';

const mk = (latin: string, functions: Plant['functions'] = []) => ({ id: latin, latin, functions, categories: [] }) as unknown as Plant;

describe('markMedicinal : la fonction « médicinale » suit la pharmacopée', () => {
  it('ajoute MEDICINAL et la catégorie PPAM aux plantes de la pharmacopée, sans toucher aux autres', () => {
    const ps = [mk('Quercus robur'), mk('Malus domestica', ['EDIBLE']), mk('Ipomoea purpurea var. alba')];
    const n = markMedicinal(ps, ['Quercus robur', 'Ipomoea purpurea']);
    expect(n).toBe(2);
    expect(ps.map((p) => p.functions)).toEqual([['MEDICINAL'], ['EDIBLE'], ['MEDICINAL']]);
    expect(ps.map((p) => p.categories)).toEqual([['PPAM'], [], ['PPAM']]);
  });

  it('ne duplique ni la fonction ni la catégorie', () => {
    const ps = [mk('Salvia officinalis', ['MEDICINAL'])];
    ps[0].categories = ['PPAM'];
    expect(markMedicinal(ps, ['Salvia officinalis'])).toBe(0);
    expect(ps[0].functions).toEqual(['MEDICINAL']);
    expect(ps[0].categories).toEqual(['PPAM']);
  });

  it('complète la catégorie PPAM d’une plante déjà médicinale', () => {
    const ps = [mk('Symphytum officinale', ['MEDICINAL'])];
    expect(markMedicinal(ps, ['Symphytum officinale'])).toBe(1);
    expect(ps[0].categories).toEqual(['PPAM']);
  });
});

describe('parties utilisées', () => {
  it('lit la partie dans le nom pharmaceutique latin (médecine chinoise)', () => {
    expect(partsFromPharmaName('Fructus Lycii')).toEqual(['fruit']);
    expect(partsFromPharmaName('Radix Puerariae Lobatae')).toEqual(['root']);
    expect(partsFromPharmaName('Semen Armeniacae Amarum')).toEqual(['seed']);
    expect(partsFromPharmaName('Rhizoma Gastrodiae')).toEqual(['rhizome']);
    expect(partsFromPharmaName('Cortex Moutan')).toEqual(['bark']);
    expect(partsFromPharmaName('Herba Epimedii')).toEqual(['aerial']);
    expect(partsFromPharmaName('Bulbus Lilii')).toEqual(['bulb']);
    expect(partsFromPharmaName('Caulis Trachelospermi')).toEqual(['stem']);
    expect(partsFromPharmaName('Spica Prunellae')).toEqual(['flower']);
    expect(partsFromPharmaName('Mori Folium')).toEqual(['leaf']);
    expect(partsFromPharmaName('Lycii')).toEqual([]);
  });

  it('lit le champ « Medicinal parts » de Permapeople', () => {
    expect(partsFromPermapeople('Roots, Leaves')).toEqual(['root', 'leaf']);
    expect(partsFromPermapeople('Fruit, Bulb, Stems, Bark, Seed')).toEqual(['fruit', 'bulb', 'stem', 'bark', 'seed']);
    expect(partsFromPermapeople('Flowers, whole plant, Inconnu')).toEqual(['flower', 'whole']);
  });
});
