import { describe, expect, it } from 'vitest';
import { findSuppliers, postalCodeToCoords, purchaseForm, shoppingList } from '@guildes/engine';
import { PLANT_BY_ID, SUPPLIERS } from '../src';

const P = (id: string) => PLANT_BY_ID.get(id)!;
const galey = { lat: 42.95, lon: 0.95 };

describe('annuaire pépinières et semenciers', () => {
  it('ids uniques, URL https, pays renseignés', () => {
    expect(new Set(SUPPLIERS.map((s) => s.id)).size).toBe(SUPPLIERS.length);
    for (const s of SUPPLIERS) {
      if (s.url) expect(s.url.startsWith('https://'), s.id).toBe(true);
      expect(s.country.length, s.id).toBe(2);
    }
    expect(SUPPLIERS.length).toBeGreaterThanOrEqual(90);
    expect(SUPPLIERS.filter((s) => s.country !== 'FR' && s.kind === 'SEED').length).toBeGreaterThanOrEqual(15);
    expect(SUPPLIERS.filter((s) => (s.country === 'FR' && s.postalCode?.startsWith('15')) || s.place?.includes('Cantal')).length).toBe(3);
  });
  it('forme d’achat : graines pour les annuelles, plants pour les ligneux', () => {
    expect(purchaseForm(P('tomate'))).toBe('SEED');
    expect(purchaseForm(P('pommier'))).toBe('PLANT');
    expect(purchaseForm(P('consoude'))).toBe('EITHER');
  });
  it('graines de tomate près de l’Ariège : semencier bio le plus proche en premier', () => {
    const r = findSuppliers(SUPPLIERS, { plant: P('tomate'), near: galey });
    expect(r[0].supplier.id).toBe('kokopelli');
    expect(r.some((m) => m.supplier.id === 'graines-del-pais')).toBe(false);
    expect(r.some((m) => m.supplier.id === 'baker-creek')).toBe(false);
    expect(r.every((m) => m.supplier.kind !== 'NURSERY')).toBe(true);
  });
  it('filtres bio, reproductibles et Europe', () => {
    const r = findSuppliers(SUPPLIERS, { plant: P('lentille'), bioOnly: true, openPollinatedOnly: true, countries: ['DE', 'CH', 'AT', 'BE'] });
    expect(r.length).toBeGreaterThanOrEqual(3);
    expect(r.every((m) => ['CERTIFIE', 'ANNONCE', 'PARTIEL'].includes(m.supplier.bio) && m.supplier.openPollinated)).toBe(true);
  });
  it('code postal → proximité d’abord (Cantal)', () => {
    const near = postalCodeToCoords('15270')!;
    expect(near.department).toBe('15');
    const r = findSuppliers(SUPPLIERS, { plant: P('pommier'), near });
    expect(['valpomia', 'rayon-vert']).toContain(r[0].supplier.id);
    const byBio = findSuppliers(SUPPLIERS, { plant: P('pommier'), near, sortBy: 'bio' });
    expect(byBio[0].supplier.bio).toBe('ANNONCE');
    expect(postalCodeToCoords('20000')!.department).toBe('2A');
    expect(postalCodeToCoords('abc')).toBeUndefined();
  });
  it('codes postaux et pays : chaque adresse connue a ses coordonnées', () => {
    const withCp = SUPPLIERS.filter((s) => s.postalCode);
    expect(withCp.length).toBeGreaterThanOrEqual(60);
    for (const s of withCp) {
      expect(s.lat).toBeDefined();
      expect(s.city).toBeTruthy();
      if (s.country === 'FR') {
        expect(s.postalCode).toMatch(/^\d{5}$/);
        // le code postal doit tomber dans le bon département (≤ 150 km du chef-lieu)
        const d = postalCodeToCoords(s.postalCode!)!;
        expect(Math.hypot(d.lat - s.lat!, (d.lon - s.lon!) * 0.7) * 111).toBeLessThan(150);
      }
    }
    expect(SUPPLIERS.find((s) => s.id === 'rayon-vert')!.postalCode).toBe('15380');
  });
  it('liste d’achats d’une guilde', () => {
    const list = shoppingList([P('pommier'), P('consoude'), P('capucine')], SUPPLIERS, { near: galey });
    expect(list[0].suppliers.length).toBeGreaterThan(0);
    expect(list[0].suppliers.every((m) => m.supplier.kind !== 'SEED')).toBe(true);
  });
});
