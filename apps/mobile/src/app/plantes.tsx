import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { Text } from '@/components/AppText';
import { router } from 'expo-router';
import { matchByStratum, STRATA, STRATUM_LABEL_FR, type Stratum } from '@guildes/engine';
import { FilterPanel } from '@/components/FilterPanel';
import { C, Chip, Muted, PageHero, PlantLine, ScoreBadge, ToggleRow } from '@/components/ui';
import { ROUTE_SECTION } from '@/components/section';
import { PLANTS } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

export default function Plantes() {
  const { site, soil, filters, categories } = useApp();
  const [stratum, setStratum] = useState<Stratum>('CANOPY');
  const [showExcluded, setShowExcluded] = useState(false);
  const cond = siteConditions(site, soil) ?? {};

  // Filtrage local (< 50 ms) : recalculé à chaque changement de filtre.
  const byStratum = useMemo(() => matchByStratum(PLANTS, cond, filters), [site, soil, filters]);
  const list = byStratum[stratum].filter(
    (r) => (showExcluded || r.status !== 'excluded') && (categories.length === 0 || r.plant.categories.some((c) => categories.includes(c))),
  );
  const okCount = (s: Stratum) => byStratum[s].filter((r) => r.status !== 'excluded').length;

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <PageHero {...ROUTE_SECTION.plantes.hero!} />
      <ScrollView horizontal style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 14 }} showsHorizontalScrollIndicator={false}>
        {STRATA.map((s) => (
          <Chip key={s} label={`${STRATUM_LABEL_FR[s]} (${okCount(s)})`} active={stratum === s} onPress={() => setStratum(s)} />
        ))}
      </ScrollView>
      <FlatList
        data={list}
        keyExtractor={(r) => r.plant.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={{ gap: 8, marginBottom: 8 }}>
            <FilterPanel hasSite={!!site} />
            <ToggleRow label="Montrer les plantes exclues (et pourquoi)" value={showExcluded} onChange={setShowExcluded} />
            <Muted>Touchez une plante pour construire une guilde autour d’elle.</Muted>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.border }} />}
        renderItem={({ item }) => (
          <PlantLine
            plant={item.plant}
            sub={item.reasons.map((r) => r.message).join(' · ') || undefined}
            right={<ScoreBadge r={item} />}
            onPress={() => router.push({ pathname: '/pivot', params: { id: item.plant.id } })}
          />
        )}
        ListEmptyComponent={<Text style={{ color: C.muted, padding: 16 }}>Aucune plante pour cette strate avec ces filtres.</Text>}
      />
    </View>
  );
}
