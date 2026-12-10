import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { router } from 'expo-router';
import {
  BODY_SYSTEM_LABEL_FR,
  BODY_SYSTEMS,
  careScore,
  careSystems,
  countActiveCriteria,
  TRADITION_LABEL_FR,
  type BodySystem,
  type Tradition,
  filterCatalogue,
  STRATA,
  STRATUM_LABEL_FR,
  type CatalogueCriteria,
  type Category,
  type Light,
  type PlantFunction,
  type Stratum,
} from '@guildes/engine';
import { CATEGORY_LABEL, FN_LABEL } from '@/components/FilterPanel';
import { BigButton, C, Chip, Muted, PageHero, PlantLine, ToggleRow } from '@/components/ui';
import { ROUTE_SECTION } from '@/components/section';
import { PLANTS } from '@/lib/data';
import { CARE } from '@/lib/care';

const TRADITIONS = (Object.keys(TRADITION_LABEL_FR) as Tradition[]).filter((t) => t !== 'AUTRE');

/** Filtres de soin (hors moteur de catalogue) : besoins, tradition, sans risque élevé. */
interface CareCriteria {
  needs?: BodySystem[];
  traditions?: Tradition[];
  safer?: boolean;
}

const CATEGORIES: Category[] = ['FRUITIER', 'LEGUME', 'PPAM', 'SERVICE', 'ORNEMENT'];
const FUNCTIONS = Object.keys(FN_LABEL) as PlantFunction[];
const LIGHTS: [Light, string][] = [['SUN', 'Soleil'], ['PART', 'Mi-ombre'], ['SHADE', 'Ombre']];
const WATER = ['très sec', 'sec', 'frais', 'humide', 'très humide'] as const;
const ZONES = [5, 6, 7, 8];
type Level = 1 | 2 | 3 | 4 | 5;

const toggle = <T,>(list: T[] | undefined, v: T): T[] => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);

/** Plage d'eau : premier appui = une valeur, appuis suivants = élargir ; réappuyer sur une valeur seule l'efface. */
function nextWaterRange(c: CatalogueCriteria, v: Level): Pick<CatalogueCriteria, 'waterMin' | 'waterMax'> {
  const { waterMin: lo, waterMax: hi } = c;
  if (lo == null || hi == null) return { waterMin: v, waterMax: v };
  if (lo === v && hi === v) return { waterMin: undefined, waterMax: undefined };
  if (v < lo) return { waterMin: v, waterMax: hi };
  if (v > hi) return { waterMin: lo, waterMax: v };
  return { waterMin: v, waterMax: v };
}

/** La ligne affiche la strate principale : si le filtre a retenu la plante pour une autre strate, on le dit. */
function alsoIn(strata: Stratum[], wanted: Stratum[] | undefined): string | undefined {
  if (!wanted?.length || wanted.includes(strata[0])) return undefined;
  const extra = strata.slice(1).filter((s) => wanted.includes(s));
  return extra.length ? `Aussi : ${extra.map((s) => STRATUM_LABEL_FR[s]).join(', ')}` : undefined;
}

/** Besoins de soin choisis que la plante couvre. */
function careSub(id: string, needs: BodySystem[] | undefined): string | undefined {
  const k = needs?.length ? CARE.get(id) : undefined;
  if (!k) return undefined;
  const sys = careSystems(k);
  const hit = needs!.filter((n) => sys.has(n));
  return hit.length ? `Soin : ${hit.map((n) => BODY_SYSTEM_LABEL_FR[n].toLowerCase()).join(', ')}` : undefined;
}

export default function Catalogue() {
  const [c, setC] = useState<CatalogueCriteria>({});
  const [cc, setCc] = useState<CareCriteria>({});
  const [more, setMore] = useState(false);
  const set = (patch: Partial<CatalogueCriteria>) => setC((prev) => ({ ...prev, ...patch }));
  const setCare = (patch: Partial<CareCriteria>) => setCc((prev) => ({ ...prev, ...patch }));

  const list = useMemo(() => {
    const base = filterCatalogue(PLANTS, c);
    if (!cc.needs?.length && !cc.traditions?.length && !cc.safer) return base;
    const kept = base.filter((p) => {
      const k = CARE.get(p.id);
      if (!k) return false;
      if (cc.safer && (k.risk === 'R3' || k.risk === 'R4')) return false;
      const uses = cc.traditions?.length ? k.uses.filter((u) => cc.traditions!.includes(u.tradition)) : k.uses;
      if (cc.traditions?.length && !uses.length && !(cc.traditions.includes('CHINE') && k.tcm)) return false;
      if (cc.needs?.length) {
        const sys = new Set(uses.flatMap((u) => u.systems));
        if (!cc.needs.some((n) => sys.has(n))) return false;
      }
      return true;
    });
    // Besoins choisis : les plantes qui en couvrent le plus, avec le plus de traditions concordantes, d'abord.
    return cc.needs?.length ? kept.sort((a, b) => careScore(CARE.get(b.id), cc.needs) - careScore(CARE.get(a.id), cc.needs)) : kept;
  }, [c, cc]);
  const careActive = (cc.needs?.length ?? 0) + (cc.traditions?.length ?? 0) + (cc.safer ? 1 : 0);
  const active = countActiveCriteria(c) + careActive;
  const canClear = active > 0 || !!c.query?.trim();
  const clear = () => {
    setC({});
    setCc({});
  };

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      {/* Bloc couleur pleine largeur malgré la marge de la liste */}
      <View style={{ marginHorizontal: -16, marginTop: -16, marginBottom: 8 }}>
        <PageHero {...ROUTE_SECTION.catalogue.hero!} />
      </View>
      <TextInput
        style={styles.input}
        placeholder="Rechercher une plante (nom ou latin)…"
        value={c.query ?? ''}
        onChangeText={(t) => set({ query: t })}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />

      <Text style={styles.group}>Catégorie</Text>
      <View style={styles.chips}>
        {CATEGORIES.map((k) => (
          <Chip key={k} label={CATEGORY_LABEL[k]} active={c.categories?.includes(k)} onPress={() => set({ categories: toggle(c.categories, k) })} />
        ))}
      </View>

      <Text style={styles.group}>Strate</Text>
      <View style={styles.chips}>
        {STRATA.map((s) => (
          <Chip key={s} label={STRATUM_LABEL_FR[s]} active={c.strata?.includes(s)} onPress={() => set({ strata: toggle(c.strata, s) })} />
        ))}
      </View>

      <Text style={styles.group}>Plantes qui soignent</Text>
      <View style={styles.chips}>
        {BODY_SYSTEMS.map((n) => (
          <Chip key={n} label={BODY_SYSTEM_LABEL_FR[n]} active={cc.needs?.includes(n)} onPress={() => setCare({ needs: toggle(cc.needs, n) })} />
        ))}
      </View>

      <Pressable onPress={() => setMore(!more)}>
        <Text style={{ color: C.primary, fontWeight: '700', fontSize: 16 }}>{more ? '▾' : '▸'} Plus de filtres</Text>
      </Pressable>
      {more ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.group}>Fonction</Text>
          <View style={styles.chips}>
            {FUNCTIONS.map((f) => (
              <Chip key={f} label={FN_LABEL[f]} active={c.functions?.includes(f)} onPress={() => set({ functions: toggle(c.functions, f) })} />
            ))}
          </View>

          <Text style={styles.group}>Besoin en eau</Text>
          <View style={styles.chips}>
            {WATER.map((label, i) => {
              const v = (i + 1) as Level;
              const on = c.waterMin != null && c.waterMax != null && v >= c.waterMin && v <= c.waterMax;
              return <Chip key={label} label={label} active={on} onPress={() => set(nextWaterRange(c, v))} />;
            })}
          </View>

          <Text style={styles.group}>Lumière</Text>
          <View style={styles.chips}>
            {LIGHTS.map(([l, label]) => (
              <Chip key={l} label={label} active={c.light?.includes(l)} onPress={() => set({ light: toggle(c.light, l) })} />
            ))}
          </View>

          <Text style={styles.group}>Supporte au moins la zone de rusticité</Text>
          <View style={styles.chips}>
            {ZONES.map((z) => (
              <Chip key={z} label={`zone ${z}`} active={c.hardyToZone === z} onPress={() => set({ hardyToZone: c.hardyToZone === z ? undefined : z })} />
            ))}
          </View>

          <ToggleRow label="Indigène en France" value={!!c.nativeFR} onChange={(v) => set({ nativeFR: v })} />
          <ToggleRow label="Sans toxicité connue" value={!!c.nonToxic} onChange={(v) => set({ nonToxic: v })} />

          <Text style={styles.group}>Tradition médicinale</Text>
          <View style={styles.chips}>
            {TRADITIONS.map((t) => (
              <Chip key={t} label={TRADITION_LABEL_FR[t]} active={cc.traditions?.includes(t)} onPress={() => setCare({ traditions: toggle(cc.traditions, t) })} />
            ))}
          </View>
          <ToggleRow label="Plantes médicinales sans risque élevé" value={!!cc.safer} onChange={(v) => setCare({ safer: v })} />
        </View>
      ) : null}

      <View style={styles.countRow}>
        <Text style={{ fontWeight: '800', color: C.text }}>
          {list.length} plante{list.length > 1 ? 's' : ''}
          {active ? ` · ${active} filtre${active > 1 ? 's' : ''}` : ''}
        </Text>
        {canClear ? (
          <Pressable onPress={clear} accessibilityRole="button">
            <Text style={{ color: C.primary, fontWeight: '700' }}>Effacer les filtres</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: '#FFFFFF' }}
      data={list}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.border }} />}
      renderItem={({ item }) => (
        <PlantLine
          plant={item}
          sub={careSub(item.id, cc.needs) ?? alsoIn(item.strata, c.strata)}
          onPress={() => router.push({ pathname: '/plante/[id]', params: { id: item.id } })}
        />
      )}
      ListEmptyComponent={
        <View style={{ gap: 10, paddingVertical: 16 }}>
          <Muted>Aucune plante ne correspond à ces critères.</Muted>
          <BigButton title="Effacer les filtres" variant="secondary" onPress={clear} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
  group: { fontWeight: '700', color: C.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
});
