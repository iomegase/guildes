import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { router, useLocalSearchParams } from 'expo-router';
import { autonomyReport, BODY_SYSTEM_LABEL_FR, BODY_SYSTEMS, careSystems, FOOD_GROUP_LABEL_FR, FOOD_GROUPS, gardenProduction, proposeGuilds, STRATUM_LABEL_FR, type BodySystem, type GuildProfile, type GuildProposal } from '@guildes/engine';
import { ToxicTag } from '@/components/Toxicity';
import { StratumCard, StratumLabel } from '@/components/StratumCard';
import { MATURITY_YEAR, useFoodWeights, useGardenComposition } from '@/lib/autonomy';
import { FilterPanel, FN_LABEL } from '@/components/FilterPanel';
import { BigButton, C, Card, Chip, H, Muted, PlantLine, Screen } from '@/components/ui';
import { PlantThumb, prefetchPhotos } from '@/components/PlantPhoto';
import { FOOD_BY_ID, PLANT_BY_ID, PLANTS, RELATIONS, searchPlants } from '@/lib/data';
import { newId, siteConditions, useApp } from '@/lib/store';
import { CARE, careCovered } from '@/lib/care';


export default function Pivot() {
  const params = useLocalSearchParams<{ id?: string; profil?: string }>();
  // Depuis l'écran Autonomie : la guilde nourricière en premier.
  // Depuis « Jardin de soins » : la guilde de soins en premier.
  const profiles: GuildProfile[] =
    params.profil === 'nourriciere'
      ? ['NOURRICIERE', 'MAX_ASSOCIATIONS', 'FRUITIER']
      : params.profil === 'soin'
        ? ['SOIN', 'MAX_ASSOCIATIONS', 'NOURRICIERE']
        : ['MAX_ASSOCIATIONS', 'NOURRICIERE', 'FRUITIER', 'SOIN'];
  const foodWeights = useFoodWeights();
  const { site, soil, filters, categories, saveGuild, household, careNeeds, toggleCareNeed } = useApp();
  const garden = useGardenComposition();
  // Couverture actuelle du foyer (guildes enregistrées + planches) : base de « ce que la guilde ajouterait ».
  const baseline = useMemo(
    () =>
      household.people
        ? autonomyReport({ comp: garden, plants: PLANT_BY_ID, food: FOOD_BY_ID, year: MATURITY_YEAR, people: household.people, level: household.level })
        : undefined,
    [garden, household],
  );
  /** Ce que la guilde ajouterait à la couverture du foyer, par groupe (points de pourcentage). */
  function coverageGain(g: GuildProposal): string | undefined {
    if (!baseline?.coverage || !household.people) return undefined;
    const counts = new Map(garden.plants.map((x) => [x.plantId, x.count]));
    for (const m of g.members) counts.set(m.plant.id, (counts.get(m.plant.id) ?? 0) + 1);
    const after = autonomyReport({
      comp: { plants: [...counts].map(([plantId, count]) => ({ plantId, count })), beds: garden.beds },
      plants: PLANT_BY_ID,
      food: FOOD_BY_ID,
      year: MATURITY_YEAR,
      people: household.people,
      level: household.level,
    }).coverage!;
    const gains = FOOD_GROUPS.map((gr) => ({ gr, d: Math.round((Math.min(1, after.byGroup[gr]) - Math.min(1, baseline.coverage!.byGroup[gr])) * 100) }))
      .filter((x) => x.d >= 1)
      .sort((a, b) => b.d - a.d)
      .map((x, i) => `+${x.d} %${i === 0 ? ' de vos besoins' : ''} en ${FOOD_GROUP_LABEL_FR[x.gr].toLowerCase()}`);
    return gains.length ? `Ajoutée à votre jardin : ${gains.join(', ')}.` : 'N’ajoute presque rien à la couverture de vos besoins.';
  }
  const [pivotId, setPivotId] = useState<string | undefined>(params.id);
  const [q, setQ] = useState('');
  const [proposals, setProposals] = useState<GuildProposal[]>();
  const [busy, setBusy] = useState(false);
  // Plantes dont toutes les associations sont dépliées (clé : profil + plante).
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const pivot = pivotId ? PLANT_BY_ID.get(pivotId) : undefined;
  const results = useMemo(() => (q.length >= 2 ? searchPlants(q, 15) : []), [q]);

  useEffect(() => {
    if (!pivotId) return;
    setBusy(true);
    // Laisse le temps à l'indicateur de s'afficher (calcul ~0,5 s sur la base complète).
    const t = setTimeout(() => {
      setProposals(
        proposeGuilds({ plants: PLANTS, index: RELATIONS, pivotId, site: siteConditions(site, soil), filters, categories, food: FOOD_BY_ID, foodWeights, care: CARE, careNeeds }, profiles),
      );
      setBusy(false);
    }, 30);
    return () => clearTimeout(t);
  }, [pivotId, site, soil, filters, categories, foodWeights, careNeeds, params.profil]);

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
      ) : null}

      <FilterPanel hasSite={!!site} />
      {busy ? <ActivityIndicator size="large" color={C.primary} /> : null}

      {!busy &&
        proposals?.map((g) => (
          <Card key={g.profile}>
            <H>{g.label}</H>
            <Muted>
              {g.members.length} plantes · {g.associations.filter((a) => a.positive).length} associations positives · ~{g.areaM2} m²
            </Muted>
            <Muted>{yieldText(g)}</Muted>
            {coverageGain(g) ? <Text style={{ fontWeight: '700' }}>{coverageGain(g)}</Text> : null}
            {g.profile === 'NOURRICIERE' ? (
              <Muted>{foodWeights ? 'Choisie pour combler les manques de votre objectif d’autonomie, avec des récoltes étalées sur l’année.' : 'Choisie pour la production et des récoltes étalées sur l’année. Indiquez le nombre de personnes dans Autonomie pour cibler vos manques.'}</Muted>
            ) : null}
            {g.profile === 'SOIN' ? <CareNeeds g={g} needs={careNeeds} toggle={toggleCareNeed} /> : null}
            {g.members.map((m) => {
              const pos = m.partners.filter((p) => p.positive);
              const care = g.profile === 'SOIN' ? CARE.get(m.plant.id) : undefined;
              const careFor = care ? [...careSystems(care).keys()].filter((x) => !careNeeds.length || careNeeds.includes(x)) : [];
              return (
                <StratumCard key={m.plant.id} stratum={m.plant.strata[0]}>
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                    <PlantThumb plant={m.plant} size={44} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName}>
                        {m.plant.common}
                        <ToxicTag plant={m.plant} />
                      </Text>
                      <StratumLabel stratum={m.plant.strata[0]} />
                      {careFor.length ? <Text style={styles.care}>Soin : {careFor.map((x) => BODY_SYSTEM_LABEL_FR[x].toLowerCase()).join(', ')}</Text> : null}
                    </View>
                  </View>
                  {pos.length ? (
                    <View style={styles.partnerList}>
                      {pos.slice(0, open.has(`${g.profile}:${m.plant.id}`) ? pos.length : 3).map((p) => {
                        const pl = PLANT_BY_ID.get(p.id);
                        return (
                          <Pressable
                            key={p.id}
                            style={({ pressed }) => [styles.partner, pressed && { opacity: 0.5 }]}
                            onPress={() => router.push({ pathname: '/plante/[id]', params: { id: p.id } })}
                            accessibilityRole="link"
                            accessibilityLabel={`Fiche : ${p.common}`}
                          >
                            {pl ? <PlantThumb plant={pl} size={26} /> : null}
                            <Text style={styles.partners} numberOfLines={2}>
                              <Text style={styles.partnerName}>{p.common}</Text> · {p.mechanism}
                            </Text>
                          </Pressable>
                        );
                      })}
                      {pos.length > 3 ? (
                        <Pressable onPress={() => toggle(`${g.profile}:${m.plant.id}`)} accessibilityRole="button" style={{ minHeight: 32, justifyContent: 'center' }}>
                          <Text style={styles.moreLink}>
                            {open.has(`${g.profile}:${m.plant.id}`) ? 'Réduire' : `Voir les ${pos.length - 3} autres associations`}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </StratumCard>
              );
            })}
            {g.missingFunctions.length ? <Muted>Fonctions absentes : {g.missingFunctions.map((f) => FN_LABEL[f]).join(', ')}</Muted> : null}
            {g.warnings.map((w) => (
              <Text key={w} style={{ color: w.startsWith('Plante') ? C.bad : C.warn, fontWeight: w.startsWith('Plante') ? '700' : '400' }}>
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

/** Jardin de soins : besoins visés (à cocher) et besoins couverts par la guilde. */
function CareNeeds({ g, needs, toggle }: { g: GuildProposal; needs: BodySystem[]; toggle: (n: BodySystem) => void }) {
  const covered = careCovered(g.members.map((m) => m.plant.id), needs);
  const missing = needs.filter((n) => !covered.includes(n));
  return (
    <View style={{ gap: 6 }}>
      <Muted>Choisissez vos besoins : la guilde privilégie les plantes médicinales qui y répondent, en évitant les plus risquées.</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {BODY_SYSTEMS.map((n) => (
          <Chip key={n} label={BODY_SYSTEM_LABEL_FR[n]} active={needs.includes(n)} onPress={() => toggle(n)} onCard />
        ))}
      </View>
      <Text style={{ fontWeight: '700' }}>
        {!needs.length
          ? `Couvre ${covered.length} besoins sur ${BODY_SYSTEMS.length}. Choisissez les vôtres pour la cibler.`
          : covered.length
            ? `Besoins couverts : ${covered.map((x) => BODY_SYSTEM_LABEL_FR[x].toLowerCase()).join(', ')}.`
            : 'Aucun de vos besoins n’est couvert.'}
        {missing.length ? ` Non couverts : ${missing.map((x) => BODY_SYSTEM_LABEL_FR[x].toLowerCase()).join(', ')}.` : ''}
      </Text>
      <Muted>Usages traditionnels : de l’information, pas une prescription.</Muted>
    </View>
  );
}

/** Récoltes à maturité par groupe, et la part estimée (plantes sans fiche alimentaire vérifiée). */
function yieldText(g: GuildProposal): string {
  const p = gardenProduction({ plants: g.members.map((m) => ({ plantId: m.plant.id, count: 1 })), beds: [] }, PLANT_BY_ID, FOOD_BY_ID, MATURITY_YEAR);
  const total = Math.round(p.items.reduce((a, it) => a + it.kg, 0));
  if (!total) return 'Pas de récolte alimentaire notable.';
  const estimated = Math.round(p.items.filter((it) => FOOD_BY_ID.get(it.plantId)?.estimated).reduce((a, it) => a + it.kg, 0));
  const groups = Object.entries(p.byGroup)
    .filter(([, kg]) => kg >= 1)
    .sort((a, b) => b[1] - a[1])
    .map(([gr, kg]) => `${FOOD_GROUP_LABEL_FR[gr as keyof typeof FOOD_GROUP_LABEL_FR].toLowerCase()} ${Math.round(kg)}`)
    .join(', ');
  return `≈ ${total} kg/an à ${MATURITY_YEAR} ans : ${groups}${estimated ? ` (dont ${estimated} kg estimés)` : ''}.`;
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
  partners: { fontSize: 13, color: C.text, flex: 1 },
  partnerName: { fontWeight: '700', textDecorationLine: 'underline' },
  partnerList: { gap: 4, marginTop: 4 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  care: { fontSize: 13, color: C.text, marginTop: 2 },
  moreLink: { fontSize: 13, color: C.text, fontWeight: '700', textDecorationLine: 'underline', marginLeft: 34 },
  more: { fontSize: 13, color: C.muted, marginLeft: 34 },
});
