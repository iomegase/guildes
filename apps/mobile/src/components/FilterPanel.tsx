import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import type { Category, PlantFunction } from '@guildes/engine';
import { C, Card, Chip, ToggleRow } from './ui';
import { useApp } from '@/lib/store';

export const CATEGORY_LABEL: Record<Category, string> = {
  FRUITIER: 'Fruitiers',
  LEGUME: 'Légumes',
  PPAM: 'Médicinales & aromatiques',
  SERVICE: 'Plantes de service',
  ORNEMENT: 'Ornement',
};

export const FN_LABEL: Record<PlantFunction, string> = {
  NITROGEN_FIXER: 'fixateur d’azote',
  DYNAMIC_ACCUMULATOR: 'accumulateur',
  MELLIFEROUS: 'mellifère',
  EDIBLE: 'comestible',
  MEDICINAL: 'médicinale',
  AROMATIC: 'aromatique',
  WINDBREAK: 'brise-vent',
  MULCH: 'biomasse / paillage',
  PEST_REPELLENT: 'répulsif',
  BENEFICIAL_ATTRACTOR: 'attire les auxiliaires',
  GROUNDCOVER: 'couvre-sol',
};

export function FilterPanel({ hasSite }: { hasSite: boolean }) {
  const { filters, setFilters, categories, toggleCategory } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: C.primary }}>
          {open ? '▾' : '▸'} Filtres{!hasSite ? ' (aucun terrain : seules les associations comptent)' : ''}
        </Text>
      </Pressable>
      {open ? (
        <View>
          <ToggleRow label="Tenir compte du pH" value={filters.usePh} onChange={(v) => setFilters({ usePh: v })} />
          <ToggleRow label="Tenir compte du climat (rusticité)" value={filters.useClimate} onChange={(v) => setFilters({ useClimate: v })} />
          <ToggleRow label="Tenir compte de l’altitude" value={filters.useAltitude} onChange={(v) => setFilters({ useAltitude: v })} />
          <ToggleRow label="Tenir compte de l’eau" value={filters.useWater} onChange={(v) => setFilters({ useWater: v })} />
          <Text style={{ fontWeight: '700', marginTop: 8, color: C.text }}>Je veux surtout…</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            {(['FRUITIER', 'LEGUME', 'PPAM', 'SERVICE'] as Category[]).map((c) => (
              <Chip key={c} label={CATEGORY_LABEL[c]} active={categories.includes(c)} onPress={() => toggleCategory(c)} />
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}
