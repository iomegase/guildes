import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_FILTERS, type BodySystem, type Category, type FilterOptions, type GuildProfile, type SiteConditions } from '@guildes/engine';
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
  /** Potager de la guilde : cultures au m² en lisière ou dans les clairières, associées aux plantes de la guilde. */
  beds?: Bed[];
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
  /** Besoins de soin visés par le « Jardin de soins » (vide : tous). */
  careNeeds: BodySystem[];
  toggleCareNeed: (n: BodySystem) => void;
  addBed: (b: Omit<Bed, 'id'>) => void;
  updateBed: (id: string, areaM2: number) => void;
  removeBed: (id: string) => void;
  clearBeds: () => void;
  /** Potager d'une guilde : ajoute (ou agrandit) une culture, change sa surface, la retire. */
  addGuildBed: (guildId: string, plantId: string, areaM2: number) => void;
  updateGuildBed: (guildId: string, bedId: string, areaM2: number) => void;
  removeGuildBed: (guildId: string, bedId: string) => void;
  /** Rattache des cultures du potager hors guilde à des guildes (bedId → guildId). */
  attachBeds: (assign: Record<string, string>) => void;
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
      careNeeds: [],
      toggleCareNeed: (n) => set((st) => ({ careNeeds: st.careNeeds.includes(n) ? st.careNeeds.filter((x) => x !== n) : [...st.careNeeds, n] })),
      addBed: (b) => set((st) => ({ beds: [...st.beds, { ...b, id: newId() }] })),
      updateBed: (id, areaM2) => set((st) => ({ beds: st.beds.map((b) => (b.id === id ? { ...b, areaM2 } : b)) })),
      removeBed: (id) => set((st) => ({ beds: st.beds.filter((b) => b.id !== id) })),
      clearBeds: () => set({ beds: [] }),
      addGuildBed: (guildId, plantId, areaM2) =>
        set((st) => ({
          guilds: st.guilds.map((g) => {
            if (g.id !== guildId) return g;
            const beds = g.beds ?? [];
            const ex = beds.find((b) => b.plantId === plantId);
            return {
              ...g,
              beds: ex ? beds.map((b) => (b.id === ex.id ? { ...b, areaM2: b.areaM2 + areaM2 } : b)) : [...beds, { id: newId(), plantId, areaM2 }],
              updatedAt: new Date().toISOString(),
            };
          }),
        })),
      updateGuildBed: (guildId, bedId, areaM2) =>
        set((st) => ({ guilds: st.guilds.map((g) => (g.id === guildId ? { ...g, beds: (g.beds ?? []).map((b) => (b.id === bedId ? { ...b, areaM2 } : b)) } : g)) })),
      removeGuildBed: (guildId, bedId) =>
        set((st) => ({ guilds: st.guilds.map((g) => (g.id === guildId ? { ...g, beds: (g.beds ?? []).filter((b) => b.id !== bedId) } : g)) })),
      attachBeds: (assign) =>
        set((st) => ({
          beds: st.beds.filter((b) => !assign[b.id]),
          guilds: st.guilds.map((g) => {
            const moved = st.beds.filter((b) => assign[b.id] === g.id);
            if (!moved.length) return g;
            const beds = [...(g.beds ?? [])];
            for (const m of moved) {
              const i = beds.findIndex((b) => b.plantId === m.plantId);
              if (i >= 0) beds[i] = { ...beds[i], areaM2: beds[i].areaM2 + m.areaM2 };
              else beds.push(m);
            }
            return { ...g, beds };
          }),
        })),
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
