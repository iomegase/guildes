import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { gardenProduction, proposeGuilds, STRATUM_LABEL_FR, type GuildProposal, type PlantFunction } from '@guildes/engine';
import { FilterPanel } from '@/components/FilterPanel';
import { BigButton, C, Card, Chip, H, Muted, PlantLine, Screen } from '@/components/ui';
import { PlantThumb, prefetchPhotos } from '@/components/PlantPhoto';
import { FOOD_BY_ID, PLANT_BY_ID, PLANTS, RELATIONS, searchPlants } from '@/lib/data';
import { newId, siteConditions, useApp } from '@/lib/store';

const FN_LABEL: Record<PlantFunction, string> = {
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

export default function Pivot() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { site, soil, filters, categories, saveGuild } = useApp();
  const [pivotId, setPivotId] = useState<string | undefined>(params.id);
  const [q, setQ] = useState('');
  const [proposals, setProposals] = useState<GuildProposal[]>();
  const [busy, setBusy] = useState(false);
  const pivot = pivotId ? PLANT_BY_ID.get(pivotId) : undefined;
  const results = useMemo(() => (q.length >= 2 ? searchPlants(q, 15) : []), [q]);

  useEffect(() => {
    if (!pivotId) return;
    setBusy(true);
    // Laisse le temps à l'indicateur de s'afficher (calcul ~0,5 s sur la base complète).
    const t = setTimeout(() => {
      setProposals(proposeGuilds({ plants: PLANTS, index: RELATIONS, pivotId, site: siteConditions(site, soil), filters, categories }));
      setBusy(false);
    }, 30);
    return () => clearTimeout(t);
  }, [pivotId, site, soil, filters, categories]);

  function compose(g: GuildProposal) {
    prefetchPhotos(g.members.map((m) => m.plant));
    const id = newId();
    const now = new Date().toISOString();
    saveGuild({
      id,
      name: `${pivot?.common ?? 'Guilde'} — ${g.label}`,
      profile: g.profile,
      pivotId,
      areaM2: g.areaM2,
      members: layout(g, pivotId),
      site: siteConditions(site, soil),
      createdAt: now,
      updatedAt: now,
    });
    router.push({ pathname: '/composer', params: { id } });
  }

  return (
    <Screen>
      <TextInput style={styles.input} placeholder="Chercher une plante (ex. pommier, sureau…)" value={q} onChangeText={setQ} />
      {results.map((p) => (
        <PlantLine key={p.id} plant={p} onPress={() => { setPivotId(p.id); setQ(''); }} />
      ))}

      {pivot ? (
        <Card>
          <H>Plante pivot : {pivot.common}</H>
          <Muted>{pivot.latin}</Muted>
        </Card>
      ) : (
        <Muted>Choisissez une plante : l’app propose des guildes complètes autour d’elle, en maximisant les associations.</Muted>
      )}

      <FilterPanel hasSite={!!site} />
      {busy ? <ActivityIndicator size="large" color={C.primary} /> : null}

      {!busy &&
        proposals?.map((g) => (
          <Card key={g.profile}>
            <H>{g.label}</H>
            <Muted>
              {g.members.length} plantes · {g.associations.filter((a) => a.positive).length} associations positives · ~{g.areaM2} m²
            </Muted>
            <Muted>≈ {yieldOf(g)} kg/an de récoltes à maturité (estimation)</Muted>
            {g.members.map((m) => {
              const pos = m.partners.filter((p) => p.positive);
              return (
                <View key={m.plant.id} style={[styles.member, { flexDirection: 'row', gap: 10 }]}>
                  <PlantThumb plant={m.plant} size={44} />
                  <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>
                    {m.plant.common} <Text style={styles.stratum}>· {STRATUM_LABEL_FR[m.plant.strata[0]]}</Text>
                  </Text>
                  {pos.length ? (
                    <Text style={styles.partners}>
                      ↔ {pos.slice(0, 3).map((p) => `${p.common} (${p.mechanism})`).join(' · ')}
                      {pos.length > 3 ? ` · +${pos.length - 3}` : ''}
                    </Text>
                  ) : null}
                  </View>
                </View>
              );
            })}
            {g.missingFunctions.length ? <Muted>Fonctions absentes : {g.missingFunctions.map((f) => FN_LABEL[f]).join(', ')}</Muted> : null}
            {g.warnings.map((w) => (
              <Text key={w} style={{ color: C.warn }}>
                ⚠ {w}
              </Text>
            ))}
            <BigButton title="Composer cette guilde" onPress={() => compose(g)} />
          </Card>
        ))}
      {!busy && proposals && pivot ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Fiche de la plante pivot" onPress={() => router.push({ pathname: '/plante/[id]', params: { id: pivot.id } })} />
        </View>
      ) : null}
    </Screen>
  );
}

function yieldOf(g: GuildProposal): number {
  const p = gardenProduction({ plants: g.members.map((m) => ({ plantId: m.plant.id, count: 1 })), beds: [] }, PLANT_BY_ID, FOOD_BY_ID, 15);
  return Math.round(Object.values(p.byGroup).reduce((a, b) => a + b, 0));
}

/** Placement initial : strates hautes au centre, basses en couronnes. */
function layout(g: GuildProposal, pivotId?: string) {
  const rings: Record<string, number> = { CANOPY: pivotId ? 3.2 : 0, SUBCANOPY: 2.5, SHRUB: 4, CLIMBER: 1.2, HERBACEOUS: 5, GROUNDCOVER: 3, RHIZOSPHERE: 5.8 };
  const count: Record<string, number> = {};
  return g.members.map((m) => {
    if (m.plant.id === pivotId) return { plantId: m.plant.id, x: 0, y: 0 };
    const s = m.plant.strata[0];
    const i = (count[s] = (count[s] ?? 0) + 1) - 1;
    const r = rings[s] ?? 4;
    const a = i * 2.1 + (Object.keys(rings).indexOf(s) * Math.PI) / 4;
    return { plantId: m.plant.id, x: Math.round(r * Math.cos(a) * 10) / 10, y: Math.round(r * Math.sin(a) * 10) / 10 };
  });
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
  member: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.border },
  memberName: { fontSize: 16, fontWeight: '700', color: C.text },
  stratum: { fontWeight: '400', color: C.muted, fontSize: 13 },
  partners: { fontSize: 13, color: C.text, marginTop: 2 },
});
