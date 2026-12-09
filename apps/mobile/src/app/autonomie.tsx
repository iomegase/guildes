import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { router } from 'expo-router';
import {
  evaluatePlant,
  autonomyReport,
  FOOD_GROUP_LABEL_FR,
  FOOD_GROUPS,
  monthLabelFr,
  suggestForGaps,
  type GardenComposition,
} from '@guildes/engine';
import { BigButton, C, Card, Chip, H, Muted, Screen } from '@/components/ui';
import { FOOD_BY_ID, PLANT_BY_ID, PLANTS, searchPlants } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

const LEVELS = [0.3, 0.6, 0.9, 1];
const YEARS = [1, 3, 5, 8, 12];

export default function Autonomie() {
  const { guilds, beds, household, setHousehold, addBed, updateBed, removeBed, site, soil, filters } = useApp();
  const [year, setYear] = useState(5);
  const [peopleText, setPeopleText] = useState(household.people ? String(household.people) : '');
  const [q, setQ] = useState('');

  const comp: GardenComposition = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of guilds) for (const m of g.members) counts.set(m.plantId, (counts.get(m.plantId) ?? 0) + 1);
    return {
      plants: [...counts].map(([plantId, count]) => ({ plantId, count })),
      beds: beds.map((b) => ({ plantId: b.plantId, areaM2: b.areaM2 })),
    };
  }, [guilds, beds]);

  const report = useMemo(
    () => autonomyReport({ comp, plants: PLANT_BY_ID, food: FOOD_BY_ID, year, people: household.people, level: household.level }),
    [comp, year, household],
  );
  // Suggestions limitées aux plantes adaptées au terrain (s'il est connu).
  const cond = siteConditions(site, soil);
  const suggestions = useMemo(
    () => suggestForGaps(report, PLANTS, FOOD_BY_ID, 3, cond ? (p) => evaluatePlant(p, cond, filters).status !== 'excluded' : undefined),
    [report, site, soil, filters],
  );
  // Point de départ d'une guilde nourricière : la meilleure plante vivace suggérée (arbre ou arbuste de préférence).
  const nourishPivot = (suggestions.find((x) => x.food.unit === 'PLANT' && !x.food.estimated) ?? suggestions.find((x) => x.food.unit === 'PLANT'))?.plant;
  const bedCandidates = useMemo(
    () => (q.length >= 2 ? searchPlants(q, 40).filter((p) => FOOD_BY_ID.get(p.id)?.unit === 'M2').slice(0, 8) : []),
    [q],
  );

  function onPeople(t: string) {
    setPeopleText(t);
    const n = parseInt(t, 10);
    setHousehold({ people: Number.isFinite(n) && n > 0 ? n : undefined });
  }

  const cov = report.coverage;
  const prod = report.production;

  return (
    <Screen>
      <H>Objectif</H>
      <Muted>Nombre de personnes à nourrir (optionnel)</Muted>
      <TextInput
        style={styles.input}
        placeholder="Nombre de personnes (optionnel)"
        keyboardType="number-pad"
        value={peopleText}
        onChangeText={onPeople}
      />
      {household.people ? (
        <>
          <H>Niveau d’autonomie visé</H>
          <Muted>Part de l’alimentation du foyer à produire au jardin. Les besoins (fruits, légumes, féculents, calories…) sont réduits d’autant.</Muted>
          <View style={styles.row}>
            {LEVELS.map((l) => (
              <Chip key={l} label={`${Math.round(l * 100)} %`} active={household.level === l} onPress={() => setHousehold({ level: l })} />
            ))}
          </View>
          {report.needs ? (
            <Muted>
              {Math.round(household.level * 100)} % pour {household.people} personne{household.people > 1 ? 's' : ''} : environ {Math.round(report.needs.byGroup.FRUIT)} kg de fruits et{' '}
              {Math.round(report.needs.byGroup.LEGUME)} kg de légumes par an.
            </Muted>
          ) : null}
        </>
      ) : (
        <Muted>Sans nombre de personnes, l’app montre la production du jardin sans calcul de couverture.</Muted>
      )}

      <H>Année après plantation</H>
      <View style={styles.row}>
        {YEARS.map((y) => (
          <Chip key={y} label={`${y} an${y > 1 ? 's' : ''}`} active={year === y} onPress={() => setYear(y)} />
        ))}
      </View>

      <Card>
        <H>{cov ? 'Couverture des besoins' : 'Production estimée'}</H>
        {FOOD_GROUPS.map((g) => (
          <Bar key={g} label={FOOD_GROUP_LABEL_FR[g]} value={cov ? cov.byGroup[g] : undefined} kg={prod.byGroup[g]} />
        ))}
        {cov ? (
          <>
            <View style={{ height: 8 }} />
            <Bar label="Énergie" value={cov.kcal} />
            <Bar label="Protéines" value={cov.protein} />
            <Bar label="Lipides" value={cov.fat} />
          </>
        ) : (
          <Muted>
            {Math.round(prod.nutrients.kcal / 1000)} Mcal · {Math.round(prod.nutrients.protein / 1000)} kg de protéines par an
          </Muted>
        )}
        <Muted>Rendements estimés (« jardin », à affiner avec vos récoltes) ; valeurs nutritionnelles : table Ciqual 2025 de l’ANSES pour la plupart des aliments. La vitamine B12 ne vient pas des plantes.</Muted>
      </Card>

      <Card>
        <H>Fruits et légumes frais, mois par mois</H>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {report.monthlyFreshIndex.map((v, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center' }}>
              <View style={[styles.cell, { backgroundColor: v >= 1 ? C.ok : v >= 0.5 ? C.warn : C.bad, opacity: Math.max(0.35, Math.min(1, v)) }]} />
              <Text style={styles.month}>{monthLabelFr(i).slice(0, 3)}</Text>
            </View>
          ))}
        </View>
        {report.soudure.length ? (
          <Text style={{ color: C.bad, fontWeight: '700' }}>Soudure : {report.soudure.map(monthLabelFr).join(', ')}</Text>
        ) : (
          <Muted>Pas de période de soudure marquée.</Muted>
        )}
      </Card>

      {suggestions.length ? (
        <Card>
          <H>Pour combler les manques</H>
          {nourishPivot ? (
            <BigButton
              title="Proposer une guilde nourricière"
              onPress={() => router.push({ pathname: '/pivot', params: { id: nourishPivot.id, profil: 'nourriciere' } })}
            />
          ) : null}
          {suggestions.map((s) => (
            <View key={s.plant.id} style={styles.sugg}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{s.plant.common}</Text>
                <Text style={{ color: C.muted, fontSize: 13 }}>
                  {s.reason}
                  {s.food.estimated ? ' · rendement estimé' : ''}
                </Text>
              </View>
              {s.food.unit === 'M2' ? (
                <BigButton title="+ 10 m²" variant="secondary" onPress={() => addBed({ plantId: s.plant.id, areaM2: 10 })} />
              ) : (
                <BigButton title="Guilde" variant="secondary" onPress={() => router.push({ pathname: '/pivot', params: { id: s.plant.id } })} />
              )}
            </View>
          ))}
        </Card>
      ) : null}

      <H>Planches et clairières (MSV)</H>
      <Muted>Cultures annuelles et légumineuses en planches permanentes, sol toujours couvert.</Muted>
      {beds.map((b) => (
        <View key={b.id} style={styles.sugg}>
          <Text style={[styles.name, { flex: 1 }]}>{PLANT_BY_ID.get(b.plantId)?.common ?? b.plantId}</Text>
          <Pressable style={styles.step} onPress={() => (b.areaM2 <= 5 ? removeBed(b.id) : updateBed(b.id, b.areaM2 - 5))}>
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={{ width: 56, textAlign: 'center', fontWeight: '700' }}>{b.areaM2} m²</Text>
          <Pressable style={styles.step} onPress={() => updateBed(b.id, b.areaM2 + 5)}>
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
      ))}
      <TextInput style={styles.input} placeholder="Ajouter une culture (lentille, courge, carotte…)" value={q} onChangeText={setQ} />
      <View style={styles.row}>
        {bedCandidates.map((p) => (
          <Chip key={p.id} label={p.common} onPress={() => { addBed({ plantId: p.id, areaM2: 10 }); setQ(''); }} />
        ))}
      </View>
      <Muted>
        Les plantes de vos {guilds.length} guilde(s) sont comptées automatiquement.
      </Muted>
    </Screen>
  );
}

function Bar({ label, value, kg }: { label: string; value?: number; kg?: number }) {
  const pct = value != null ? Math.round(value * 100) : undefined;
  const color = value == null ? C.primary : value >= 1 ? C.ok : value >= 0.5 ? C.warn : C.bad;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: C.text, fontSize: 15 }}>{label}</Text>
        <Text style={{ color: C.text, fontWeight: '700' }}>
          {pct != null ? `${pct} %` : ''}
          {kg != null ? `${pct != null ? ' · ' : ''}${Math.round(kg)} kg` : ''}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={{ width: `${Math.min(100, pct ?? Math.min(100, (kg ?? 0) / 3))}%`, height: '100%', backgroundColor: color, borderRadius: 6 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  track: { height: 12, borderRadius: 6, backgroundColor: C.chip, overflow: 'hidden' },
  cell: { width: '100%', height: 28, borderRadius: 4 },
  month: { fontSize: 11, color: C.muted, marginTop: 2 },
  sugg: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.border },
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  step: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, fontWeight: '800', color: C.primary },
});
