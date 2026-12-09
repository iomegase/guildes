// Annuaire des pépinières et semenciers : types et recherche.
import type { Plant } from './types';

export type SupplierKind = 'SEED' | 'NURSERY' | 'BOTH' | 'MARKETPLACE';
export type BioStatus = 'CERTIFIE' | 'ANNONCE' | 'PARTIEL' | 'CONVERSION' | 'PRATIQUES' | 'A_VERIFIER';
export type SupplierAccess = 'FR_CONFIRMED' | 'FR_SHOP' | 'FR_RESELLER' | 'EU_CONFIRMED' | 'CONTACT' | 'TO_CHECK' | 'NOT_FOR_FR';
export type SupplierSection = 'FR_SEED' | 'FR_SPECIALIST' | 'FR_REGIONAL' | 'FR_GENERAL' | 'EU_SEED' | 'EU_NURSERY' | 'INTL';
export type Specialty = 'LEGUME' | 'FRUITIER' | 'PPAM' | 'FLEURS' | 'ENGRAIS_VERTS' | 'VIVACES' | 'HAIES';

export interface Supplier {
  id: string;
  name: string;
  kind: SupplierKind;
  section?: SupplierSection;
  /** Accès depuis la France. */
  access?: SupplierAccess;
  /** Label Végétal local (distinct du bio). */
  vegetalLocal?: boolean;
  /** false = activité cessée. */
  active?: boolean;
  lastCheckedAt?: string;
  /** Code pays ISO (FR, BE, DE, CH, AT, NL, IT, GB…). */
  country: string;
  /** Code postal du siège ou du lieu de vente (format du pays). */
  postalCode?: string;
  /** Commune. */
  city?: string;
  /** Libellé de lieu affiché (commune + département/région). */
  place?: string;
  lat?: number;
  lon?: number;
  bio: BioStatus;
  /** Semences reproductibles (variétés non hybrides). */
  openPollinated?: boolean;
  specialties: Specialty[];
  online: boolean;
  url?: string;
  note: string;
}

export const BIO_LABEL_FR: Record<BioStatus, string> = {
  CERTIFIE: 'Bio certifié (vérifié)',
  ANNONCE: 'Bio annoncé',
  PARTIEL: 'Gamme bio partielle',
  CONVERSION: 'En conversion bio',
  PRATIQUES: 'Démarche écologique (non certifié)',
  A_VERIFIER: 'Statut bio non établi',
};

export const ACCESS_LABEL_FR: Record<SupplierAccess, string> = {
  FR_CONFIRMED: 'livraison France confirmée',
  FR_SHOP: 'boutique France',
  FR_RESELLER: 'revendeurs en France',
  EU_CONFIRMED: 'livraison UE',
  CONTACT: 'contact / retrait',
  TO_CHECK: 'livraison à vérifier',
  NOT_FOR_FR: 'non livrable en France',
};

export const KIND_LABEL_FR: Record<SupplierKind, string> = { SEED: 'Semencier', NURSERY: 'Pépinière', BOTH: 'Pépinière et graines', MARKETPLACE: 'Place de marché' };

export const COUNTRY_FR: Record<string, string> = {
  FR: 'France',
  BE: 'Belgique',
  DE: 'Allemagne',
  CH: 'Suisse',
  AT: 'Autriche',
  NL: 'Pays-Bas',
  IT: 'Italie',
  GB: 'Royaume-Uni',
  ES: 'Espagne',
  PT: 'Portugal',
  IE: 'Irlande',
  US: 'États-Unis',
  CA: 'Canada',
  IN: 'Inde',
};

const BIO_RANK: Record<BioStatus, number> = { CERTIFIE: 0, ANNONCE: 1, PARTIEL: 2, CONVERSION: 3, PRATIQUES: 4, A_VERIFIER: 5 };

/** Ce qu'il faut acheter pour une plante : graines (annuelles, bisannuelles) ou plants. */
export function purchaseForm(p: Plant): 'SEED' | 'PLANT' | 'EITHER' {
  if (p.lifecycle !== 'PERENNIAL') return 'SEED';
  if (['CANOPY', 'SUBCANOPY', 'SHRUB'].includes(p.strata[0]) || (p.strata[0] === 'CLIMBER' && p.lifecycle === 'PERENNIAL')) return 'PLANT';
  return 'EITHER';
}

export function specialtiesFor(p: Plant): Specialty[] {
  const s = new Set<Specialty>();
  if (p.categories.includes('FRUITIER')) s.add('FRUITIER');
  if (p.categories.includes('PPAM')) s.add('PPAM');
  if (p.categories.includes('LEGUME')) s.add(p.lifecycle === 'PERENNIAL' ? 'VIVACES' : 'LEGUME');
  if (p.categories.includes('SERVICE')) {
    if (['CANOPY', 'SUBCANOPY', 'SHRUB'].includes(p.strata[0])) s.add('HAIES');
    else s.add('ENGRAIS_VERTS');
  }
  if (p.lifecycle === 'PERENNIAL' && !['CANOPY', 'SUBCANOPY', 'SHRUB'].includes(p.strata[0])) s.add('VIVACES');
  return [...s];
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
}

export interface SupplierQuery {
  plant?: Plant;
  near?: { lat: number; lon: number };
  bioOnly?: boolean;
  openPollinatedOnly?: boolean;
  countries?: string[];
  kind?: SupplierKind;
  onlineOnly?: boolean;
  /** Tri : 'distance' (défaut — tranches de 50 km, puis bio) ou 'bio' (bio d'abord, puis distance). */
  sortBy?: 'distance' | 'bio';
  /** Inclure les fournisseurs non livrables en France (hors UE, phytosanitaire). Défaut : non. */
  includeNotForFrance?: boolean;
}

export interface SupplierMatch {
  supplier: Supplier;
  distanceKm?: number;
}

export function findSuppliers(all: Supplier[], q: SupplierQuery = {}): SupplierMatch[] {
  const form = q.plant ? purchaseForm(q.plant) : undefined;
  const specs = q.plant ? specialtiesFor(q.plant) : undefined;
  return all
    .filter((s) => {
      if (s.active === false) return false;
      if (!q.includeNotForFrance && s.access === 'NOT_FOR_FR') return false;
      if (q.bioOnly && !['CERTIFIE', 'ANNONCE', 'PARTIEL'].includes(s.bio)) return false;
      if (q.openPollinatedOnly && s.kind !== 'NURSERY' && s.kind !== 'MARKETPLACE' && !s.openPollinated) return false;
      if (q.countries?.length && !q.countries.includes(s.country)) return false;
      if (q.kind && s.kind !== q.kind && s.kind !== 'BOTH') return false;
      if (q.onlineOnly && !s.online) return false;
      if (form === 'SEED' && s.kind === 'NURSERY') return false;
      if (form === 'PLANT' && s.kind === 'SEED') return false;
      if (specs && !specs.some((x) => s.specialties.includes(x))) return false;
      return true;
    })
    .map((s) => ({ supplier: s, distanceKm: q.near && s.lat != null && s.lon != null ? distanceKm(q.near, { lat: s.lat, lon: s.lon }) : undefined }))
    .sort((a, b) => {
      const da = a.distanceKm ?? 99999;
      const db = b.distanceKm ?? 99999;
      const bio = BIO_RANK[a.supplier.bio] - BIO_RANK[b.supplier.bio];
      if (q.sortBy === 'bio') return bio || da - db || a.supplier.name.localeCompare(b.supplier.name);
      // Proximité d'abord, par tranches de 50 km ; à distance comparable, le bio passe devant.
      return Math.floor(da / 50) - Math.floor(db / 50) || bio || da - db || a.supplier.name.localeCompare(b.supplier.name);
    });
}

/** Liste d'achats d'une guilde : pour chaque plante, la forme à acheter et les meilleurs fournisseurs. */
export function shoppingList(plants: Plant[], all: Supplier[], q: Omit<SupplierQuery, 'plant'> = {}, perPlant = 3) {
  return plants.map((p) => ({ plant: p, form: purchaseForm(p), suppliers: findSuppliers(all, { ...q, plant: p }).slice(0, perPlant) }));
}
