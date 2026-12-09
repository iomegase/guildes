import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_FILTERS, type Category, type FilterOptions, type GuildProfile, type SiteConditions } from '@guildes/engine';
import type { SiteProfile } from './env';

export interface Soil {
  ph?: number;
  origin?: 'lab' | 'field_kit' | 'estimated';
  texture?: string;
  organicMatter?: number;
  n?: number;
  p?: number;
  k?: number;
  cec?: number;
  limestone?: number;
  hydromorphy?: 0 | 1 | 2;
}

export interface SavedGuild {
  id: string;
  name: string;
  profile?: GuildProfile;
  pivotId?: string;
  members: { plantId: string; x: number; y: number }[];
  areaM2: number;
  site?: SiteConditions;
  createdAt: string;
  updatedAt: string;
}

export interface Bed {
  id: string;
  plantId: string;
  areaM2: number;
}

export interface Household {
  /** Optionnel : sans nombre de personnes, pas de calcul de couverture. */
  people?: number;
  /** Niveau d'autonomie visé (0-1). */
  level: number;
}

interface State {
  /** Code postal (proximité des fournisseurs) et coordonnées résolues. */
  postalCode?: string;
  postalCoords?: { lat: number; lon: number; precise: boolean };
  setPostal: (cp?: string, coords?: { lat: number; lon: number; precise: boolean }) => void;
  beds: Bed[];
  household: Household;
  setHousehold: (h: Partial<Household>) => void;
  addBed: (b: Omit<Bed, 'id'>) => void;
  updateBed: (id: string, areaM2: number) => void;
  removeBed: (id: string) => void;
  clearBeds: () => void;
  site?: SiteProfile;
  soil: Soil;
  filters: FilterOptions;
  categories: Category[];
  guilds: SavedGuild[];
  setSite: (s?: SiteProfile) => void;
  setSoil: (s: Partial<Soil>) => void;
  setFilters: (f: Partial<FilterOptions>) => void;
  toggleCategory: (c: Category) => void;
  saveGuild: (g: SavedGuild) => void;
  deleteGuild: (id: string) => void;
}

export const useApp = create<State>()(
  persist(
    (set) => ({
      soil: {},
      filters: DEFAULT_FILTERS,
      categories: [],
      guilds: [],
      beds: [],
      setPostal: (postalCode, postalCoords) => set({ postalCode, postalCoords }),
      household: { level: 0.6 },
      setHousehold: (h) => set((st) => ({ household: { ...st.household, ...h } })),
      addBed: (b) => set((st) => ({ beds: [...st.beds, { ...b, id: newId() }] })),
      updateBed: (id, areaM2) => set((st) => ({ beds: st.beds.map((b) => (b.id === id ? { ...b, areaM2 } : b)) })),
      removeBed: (id) => set((st) => ({ beds: st.beds.filter((b) => b.id !== id) })),
      clearBeds: () => set({ beds: [] }),
      setSite: (site) => set({ site }),
      setSoil: (s) => set((st) => ({ soil: { ...st.soil, ...s } })),
      setFilters: (f) => set((st) => ({ filters: { ...st.filters, ...f } })),
      toggleCategory: (c) =>
        set((st) => ({ categories: st.categories.includes(c) ? st.categories.filter((x) => x !== c) : [...st.categories, c] })),
      saveGuild: (g) =>
        set((st) => ({ guilds: [g, ...st.guilds.filter((x) => x.id !== g.id)] })),
      deleteGuild: (id) => set((st) => ({ guilds: st.guilds.filter((g) => g.id !== id) })),
    }),
    { name: 'guildes-store-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Conditions du site au format du moteur (undefined si aucun terrain). */
export function siteConditions(site: SiteProfile | undefined, soil: Soil): SiteConditions | undefined {
  if (!site && soil.ph == null) return undefined;
  return {
    ph: soil.ph,
    altitude: site?.altitude,
    usdaZone: site?.usdaZone,
    annualRain: site?.climate?.annualRain,
    summerRain: site?.climate?.summerRain,
    aspectDeg: site?.aspectDeg ?? undefined,
    slopeDeg: site?.slopeDeg,
    hydromorphy: soil.hydromorphy,
  };
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
