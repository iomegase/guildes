import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { BODY_SYSTEM_LABEL_FR, BODY_SYSTEMS, careSystems, RISK_LABEL_FR, TRADITION_LABEL_FR, type BodySystem, type CareData, type Plant, type Tradition } from '@guildes/engine';
import { Text } from '@/components/AppText';
import { PlantThumb } from '@/components/PlantPhoto';
import { FactBlock } from '@/components/PlantSheetParts';
import { ROUTE_SECTION, useSection } from '@/components/section';
import { F, HOME } from '@/components/theme';
import { C, Chip, H, Muted, PageHero, ToggleRow } from '@/components/ui';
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
  const { bg } = useSection();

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

  const max = Math.max(...STATS.byTradition.map(([, n]) => n));
  const header = (
    <View style={{ gap: 12, marginBottom: 12 }}>
      <View style={{ marginHorizontal: -16, marginTop: -16, marginBottom: 4 }}>
        <PageHero {...ROUTE_SECTION.pharmacopee.hero!} />
      </View>
      <Text style={styles.intro}>
        Usages des médecines traditionnelles, d’après les sources citées en bas : ce n’est pas une preuve d’efficacité. Avant d’en consommer, demandez conseil
        à un médecin ou un pharmacien.
      </Text>

      <FactBlock
        title="En chiffres"
        facts={[
          { label: 'Plantes médicinales', value: ALL.length.toLocaleString('fr-FR') },
          { label: 'Fiches de matière médicale chinoise', value: STATS.tcm.toLocaleString('fr-FR') },
          { label: 'Monographie européenne', value: STATS.ema.toLocaleString('fr-FR') },
          { label: 'Risque élevé', value: STATS.risky.toLocaleString('fr-FR') },
        ]}
      />

      <H>Par tradition</H>
      <Muted>Plantes dont un usage est rapporté dans chaque tradition (une plante peut en avoir plusieurs).</Muted>
      <View style={styles.box}>
        {STATS.byTradition.map(([t, n], i) => (
          <View key={t} style={[styles.tradRow, i > 0 && styles.sep]}>
            <Text style={styles.tradLabel} numberOfLines={1}>
              {TRADITION_LABEL_FR[t].split(' (')[0]}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(n / max) * 100}%`, backgroundColor: bg }]} />
            </View>
            <Text style={styles.tradN}>{n.toLocaleString('fr-FR')}</Text>
          </View>
        ))}
      </View>

      <H>Rechercher</H>
      <TextInput
        style={styles.input}
        placeholder="Nom français, latin ou pinyin…"
        placeholderTextColor={HOME.muted}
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
      <View style={styles.box}>
        <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={styles.toggle}>
          <Text style={styles.group}>Traditions et précautions</Text>
          <Text style={[styles.chevron, { color: bg }]}>{more ? '▾' : '▸'}</Text>
        </Pressable>
        {more ? (
          <View style={{ gap: 10, paddingBottom: 6 }}>
            <View style={styles.chips}>
              {TRADITIONS.map((t) => (
                <Chip key={t} label={TRADITION_LABEL_FR[t]} active={trads.includes(t)} onPress={() => setTrads(toggle(trads, t))} onCard />
              ))}
            </View>
            <ToggleRow label="Monographie européenne (EMA)" value={ema} onChange={setEma} />
            <ToggleRow label="Sans risque élevé" value={safer} onChange={setSafer} />
          </View>
        ) : null}
      </View>
      <View style={styles.countRow}>
        <Text style={styles.count}>
          {list.length.toLocaleString('fr-FR')} plante{list.length > 1 ? 's' : ''}
          {active ? <Text style={styles.countSoft}> · {active} filtre{active > 1 ? 's' : ''}</Text> : null}
        </Text>
        {active || q ? (
          <Pressable onPress={clear} accessibilityRole="button">
            <Text style={[styles.link, { color: bg }]}>Effacer les filtres</Text>
          </Pressable>
        ) : null}
      </View>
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
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      renderItem={({ item }) => <Row e={item} needs={needs} />}
      ListEmptyComponent={<Muted>Aucune plante médicinale ne correspond à ces critères.</Muted>}
      ListFooterComponent={
        <Text style={styles.sources}>
          Sources : Dr. Duke’s Phytochemical and Ethnobotanical Databases (USDA-ARS, CC0) ; TCM-MKG (CC BY-NC 4.0) ; monographies EMA/HMPC.
        </Text>
      }
    />
  );
}

/** Une plante, en carte : nom, usages (ceux choisis d'abord), traditions, précautions d'usage. */
function Row({ e, needs }: { e: Entry; needs: BodySystem[] }) {
  const { bg } = useSection();
  const { p, c } = e;
  const sys = [...careSystems(c)].sort((a, b) => Number(needs.includes(b[0])) - Number(needs.includes(a[0])) || b[1] - a[1]).map(([s]) => s);
  const risky = c.risk === 'R3' || c.risk === 'R4';
  const tone = risky ? C.bad : C.warn;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/plante/[id]', params: { id: p.id } })}
      accessibilityRole="link"
      accessibilityLabel={`Fiche : ${p.common}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <PlantThumb plant={p} size={52} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.name}>{p.common}</Text>
        <Text style={styles.latin}>
          {p.latin}
          {c.tcm ? <Text style={styles.tcm}> · {c.tcm.hanzi} {c.tcm.pinyin}</Text> : null}
        </Text>
        {sys.length ? (
          <Text style={styles.line} numberOfLines={2}>
            {sys.map((s) => BODY_SYSTEM_LABEL_FR[s]).join(' · ')}
          </Text>
        ) : null}
        <Text style={styles.meta} numberOfLines={1}>
          {e.traditions.map((t) => TRADITION_LABEL_FR[t].split(' (')[0]).join(', ')}
          {c.ema ? ' · monographie EMA' : ''}
        </Text>
        {c.risk !== 'R0' ? (
          <View style={styles.riskRow}>
            <View style={[styles.dot, { backgroundColor: tone }]} />
            <Text style={[styles.risk, { color: tone }]} numberOfLines={1}>
              {RISK_LABEL_FR[c.risk]}
              {c.riskReasons.length ? <Text style={styles.riskText}> : {c.riskReasons.join(' · ')}</Text> : null}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.chev, { color: bg }]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: F.medium, fontSize: 14.5, lineHeight: 21, color: HOME.inkSoft },
  box: { backgroundColor: HOME.cardBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 },
  sep: { borderTopWidth: 1, borderTopColor: '#E2E4E1' },
  tradRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  tradLabel: { width: 158, fontFamily: F.semibold, fontSize: 13.5, color: HOME.ink },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#E2E4E1', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  tradN: { width: 44, textAlign: 'right', fontFamily: F.semibold, fontSize: 13, color: HOME.muted },
  input: { minHeight: 52, borderRadius: 14, backgroundColor: HOME.cardBg, paddingHorizontal: 14, fontSize: 16, fontFamily: F.medium, color: HOME.ink },
  group: { fontFamily: F.bold, fontSize: 15, color: HOME.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  chevron: { fontFamily: F.bold, fontSize: 18 },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  count: { fontFamily: F.bold, fontSize: 16, color: HOME.ink },
  countSoft: { fontFamily: F.medium, color: HOME.muted },
  link: { fontFamily: F.bold, fontSize: 14 },
  row: { flexDirection: 'row', gap: 12, padding: 12, alignItems: 'flex-start', backgroundColor: HOME.cardBg, borderRadius: 16 },
  name: { fontFamily: F.bold, fontSize: 16, color: HOME.ink },
  latin: { fontFamily: F.medium, fontSize: 13, fontStyle: 'italic', color: HOME.muted },
  tcm: { fontStyle: 'normal' },
  line: { fontFamily: F.semibold, fontSize: 14, lineHeight: 19, color: HOME.ink },
  meta: { fontFamily: F.medium, fontSize: 12.5, color: HOME.muted },
  riskRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  risk: { flex: 1, fontFamily: F.bold, fontSize: 12.5 },
  riskText: { fontFamily: F.medium, color: HOME.inkSoft },
  chev: { fontFamily: F.bold, fontSize: 22, alignSelf: 'center', paddingHorizontal: 2 },
  sources: { fontFamily: F.medium, fontSize: 12, lineHeight: 17, color: HOME.muted, marginTop: 16 },
});
