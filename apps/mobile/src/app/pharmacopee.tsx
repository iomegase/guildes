import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { BODY_SYSTEM_LABEL_FR, BODY_SYSTEMS, careSystems, RISK_LABEL_FR, TRADITION_LABEL_FR, type BodySystem, type CareData, type Plant, type Tradition } from '@guildes/engine';
import { Text } from '@/components/AppText';
import { PlantThumb } from '@/components/PlantPhoto';
import { ROUTE_SECTION } from '@/components/section';
import { C, Chip, Muted, PageHero, ToggleRow } from '@/components/ui';
import { CARE } from '@/lib/care';
import { PLANT_BY_ID } from '@/lib/data';

const TRADITIONS = (Object.keys(TRADITION_LABEL_FR) as Tradition[]).filter((t) => t !== 'AUTRE');
const toggle = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

interface Entry {
  p: Plant;
  c: CareData;
  traditions: Tradition[];
  key: string;
}

/** Toutes les plantes médicinales, par ordre alphabétique (nom français). */
const ALL: Entry[] = [...CARE.values()]
  .map((c) => {
    const p = PLANT_BY_ID.get(c.plantId);
    if (!p) return undefined;
    const traditions = [...new Set([...c.uses.map((u) => u.tradition), ...(c.tcm ? (['CHINE'] as Tradition[]) : [])])];
    return { p, c, traditions, key: norm(`${p.common} ${p.latin} ${c.tcm?.pinyin ?? ''} ${c.tcm?.hanzi ?? ''}`) };
  })
  .filter((e): e is Entry => !!e)
  .sort((a, b) => a.p.common.localeCompare(b.p.common, 'fr'));

const STATS = {
  tcm: ALL.filter((e) => e.c.tcm).length,
  ema: ALL.filter((e) => e.c.ema).length,
  risky: ALL.filter((e) => e.c.risk === 'R3' || e.c.risk === 'R4').length,
  byTradition: TRADITIONS.map((t) => [t, ALL.filter((e) => e.traditions.includes(t)).length] as const),
};

export default function Pharmacopee() {
  const [q, setQ] = useState('');
  const [needs, setNeeds] = useState<BodySystem[]>([]);
  const [trads, setTrads] = useState<Tradition[]>([]);
  const [ema, setEma] = useState(false);
  const [safer, setSafer] = useState(false);
  const [more, setMore] = useState(false);

  const list = useMemo(() => {
    const s = norm(q.trim());
    return ALL.filter((e) => {
      if (s && !e.key.includes(s)) return false;
      if (ema && !e.c.ema) return false;
      if (safer && (e.c.risk === 'R3' || e.c.risk === 'R4')) return false;
      if (trads.length && !trads.some((t) => e.traditions.includes(t))) return false;
      if (needs.length) {
        const uses = trads.length ? e.c.uses.filter((u) => trads.includes(u.tradition)) : e.c.uses;
        const sys = new Set(uses.flatMap((u) => u.systems));
        if (!needs.every((n) => sys.has(n))) return false;
      }
      return true;
    });
  }, [q, needs, trads, ema, safer]);
  const active = needs.length + trads.length + (ema ? 1 : 0) + (safer ? 1 : 0);
  const clear = () => {
    setQ('');
    setNeeds([]);
    setTrads([]);
    setEma(false);
    setSafer(false);
  };

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <View style={{ marginHorizontal: -16, marginTop: -16, marginBottom: 8 }}>
        <PageHero {...ROUTE_SECTION.pharmacopee.hero!} />
      </View>
      <Text style={styles.stats}>
        {ALL.length.toLocaleString('fr-FR')} plantes médicinales, dont {STATS.tcm} en médecine chinoise, {STATS.ema} avec une monographie européenne et {STATS.risky} à risque élevé.
      </Text>
      <Muted>{STATS.byTradition.map(([t, n]) => `${TRADITION_LABEL_FR[t]} : ${n}`).join(' · ')}</Muted>
      <TextInput
        style={styles.input}
        placeholder="Nom français, latin ou pinyin…"
        value={q}
        onChangeText={setQ}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <Text style={styles.group}>Besoins du corps</Text>
      <View style={styles.chips}>
        {BODY_SYSTEMS.map((n) => (
          <Chip key={n} label={BODY_SYSTEM_LABEL_FR[n]} active={needs.includes(n)} onPress={() => setNeeds(toggle(needs, n))} />
        ))}
      </View>
      <Pressable onPress={() => setMore(!more)} accessibilityRole="button">
        <Text style={{ color: C.primary, fontWeight: '700', fontSize: 16 }}>{more ? '▾' : '▸'} Traditions et précautions</Text>
      </Pressable>
      {more ? (
        <View style={{ gap: 10 }}>
          <View style={styles.chips}>
            {TRADITIONS.map((t) => (
              <Chip key={t} label={TRADITION_LABEL_FR[t]} active={trads.includes(t)} onPress={() => setTrads(toggle(trads, t))} />
            ))}
          </View>
          <ToggleRow label="Monographie européenne (EMA)" value={ema} onChange={setEma} />
          <ToggleRow label="Sans risque élevé" value={safer} onChange={setSafer} />
        </View>
      ) : null}
      <View style={styles.countRow}>
        <Text style={{ fontWeight: '800', color: C.text }}>
          {list.length.toLocaleString('fr-FR')} plante{list.length > 1 ? 's' : ''}
          {active ? ` · ${active} filtre${active > 1 ? 's' : ''}` : ''}
        </Text>
        {active || q ? (
          <Pressable onPress={clear} accessibilityRole="button">
            <Text style={{ color: C.primary, fontWeight: '700' }}>Effacer les filtres</Text>
          </Pressable>
        ) : null}
      </View>
      <Muted>Usages traditionnels documentés : de l’information, pas une prescription.</Muted>
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: '#FFFFFF' }}
      data={list}
      keyExtractor={(e) => e.p.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      ListHeaderComponent={header}
      ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.border }} />}
      renderItem={({ item }) => <Row e={item} needs={needs} />}
      ListEmptyComponent={<Muted>Aucune plante médicinale ne correspond à ces critères.</Muted>}
      ListFooterComponent={
        <Muted>
          Sources : Dr. Duke’s Phytochemical and Ethnobotanical Databases (USDA-ARS, CC0) ; TCM-MKG (CC BY-NC 4.0) ; monographies EMA/HMPC.
        </Muted>
      }
    />
  );
}

/** Une plante : besoins (les plus cités d'abord), traditions, médecine chinoise, risque. */
function Row({ e, needs }: { e: Entry; needs: BodySystem[] }) {
  const { p, c } = e;
  const sys = [...careSystems(c)].sort((a, b) => Number(needs.includes(b[0])) - Number(needs.includes(a[0])) || b[1] - a[1]).map(([s]) => s);
  const risky = c.risk === 'R3' || c.risk === 'R4';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/plante/[id]', params: { id: p.id } })}
      accessibilityRole="link"
      accessibilityLabel={`Fiche : ${p.common}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.5 }]}
    >
      <PlantThumb plant={p} size={56} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name}>{p.common}</Text>
        <Text style={styles.latin}>
          {p.latin}
          {c.tcm ? ` · ${c.tcm.hanzi} ${c.tcm.pinyin}` : ''}
        </Text>
        {sys.length ? <Text style={styles.line}>{sys.map((s) => BODY_SYSTEM_LABEL_FR[s]).join(' ; ')}</Text> : null}
        <Text style={styles.meta}>
          {e.traditions.map((t) => TRADITION_LABEL_FR[t].split(' (')[0]).join(', ')}
          {c.tcm?.nature ? ` · MTC : nature ${c.tcm.nature}${c.tcm.meridians.length ? `, ${c.tcm.meridians.join(', ')}` : ''}` : ''}
          {c.ema ? ' · monographie EMA' : ''}
        </Text>
        {c.risk !== 'R0' ? (
          <Text style={[styles.risk, { color: risky ? C.bad : C.warn }]}>
            {RISK_LABEL_FR[c.risk]} : {c.riskReasons.join(' ; ')}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stats: { fontWeight: '700', fontSize: 16, color: C.text },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
  group: { fontWeight: '700', color: C.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'flex-start' },
  name: { fontSize: 16, fontWeight: '800', color: C.text },
  latin: { fontSize: 13, fontStyle: 'italic', color: C.muted },
  line: { fontSize: 14, color: C.text },
  meta: { fontSize: 13, color: C.muted },
  risk: { fontSize: 13, fontWeight: '700' },
});
