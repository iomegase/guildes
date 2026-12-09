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
  gapCards,
  gardenProduction,
  type GardenComposition,
} from '@guildes/engine';
import { PlantThumb } from '@/components/PlantPhoto';
import { BigButton, C, Card, Chip, H, Muted, Screen, SmallButton } from '@/components/ui';
import { FOOD_BY_ID, PLANT_BY_ID, PLANTS, searchPlants } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

const LEVELS = [0.3, 0.6, 0.9, 1];
const YEARS = [1, 3, 5, 8, 12];

export default function Autonomie() {
  const { guilds, beds, household, setHousehold, addBed, updateBed, removeBed, clearBeds, site, soil, filters } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);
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
  // Manques à combler : plantes adaptées au terrain (s'il est connu), fiches vérifiées d'abord.
  const cond = siteConditions(site, soil);
  const cards = useMemo(
    () => gapCards(report, PLANTS, FOOD_BY_ID, 3, cond ? (p) => evaluatePlant(p, cond, filters).status !== 'excluded' : undefined),
    [report, site, soil, filters],
  );
  // Point de départ d'une guilde nourricière : une plante vivace proposée (fiche vérifiée de préférence).
  const perennials = cards.filter((c) => c.kind === 'GROUP').flatMap((c) => c.options).filter((o) => o.unit === 'PLANT');
  const nourishPivot = (perennials.find((o) => !o.food.estimated) ?? perennials[0])?.plant;
  const guildKg = useMemo(() => totalKg(gardenProduction({ plants: comp.plants, beds: [] }, PLANT_BY_ID, FOOD_BY_ID, year)), [comp, year]);
  const bedKg = useMemo(
    () => new Map(beds.map((b) => [b.id, totalKg(gardenProduction({ plants: [], beds: [{ plantId: b.plantId, areaM2: b.areaM2 }] }, PLANT_BY_ID, FOOD_BY_ID, year))])),
    [beds, year],
  );
  const potagerM2 = beds.reduce((a, b) => a + b.areaM2, 0);
  // Rien de planté : pas de couverture, de calendrier ni de manques à afficher.
  const gardenEmpty = guilds.length === 0 && beds.length === 0;
  const bedCandidates = useMemo(
    () => (q.length >= 2 ? searchPlants(q, 40).filter((p) => FOOD_BY_ID.get(p.id)?.unit === 'M2').slice(0, 8) : []),
    [q],
  );

  function onPeople(t: string) {
    setPeopleText(t);
    const n = parseInt(t, 10);
    setHousehold({ people: Number.isFinite(n) && n > 0 ? n : undefined });
  }
  /** Ajoute 10 m² au potager (à la planche existante si la culture y est déjà). */
  function addToPotager(plantId: string, m2 = 10) {
    const existing = beds.find((b) => b.plantId === plantId);
    if (existing) updateBed(existing.id, existing.areaM2 + m2);
    else addBed({ plantId, areaM2: m2 });
  }

  const cov = report.coverage;
  const prod = report.production;

  return (
    <Screen>
      <Card>
        <H>Votre objectif</H>
        <Muted>Combien de personnes le jardin doit-il nourrir ?</Muted>
        <TextInput style={styles.input} placeholder="Nombre de personnes" keyboardType="number-pad" value={peopleText} onChangeText={onPeople} />
        {household.people ? (
          <>
            <Text style={styles.label}>Niveau d’autonomie visé</Text>
            <Muted>Part de l’alimentation du foyer à produire au jardin.</Muted>
            <View style={styles.row}>
              {LEVELS.map((l) => (
                <Chip key={l} label={`${Math.round(l * 100)} %`} active={household.level === l} onPress={() => setHousehold({ level: l })} />
              ))}
            </View>
            {report.needs ? (
              <Muted>
                Soit environ {Math.round(report.needs.byGroup.FRUIT)} kg de fruits et {Math.round(report.needs.byGroup.LEGUME)} kg de légumes par an.
              </Muted>
            ) : null}
          </>
        ) : (
          <Muted>Sans nombre de personnes, l’app montre seulement ce que le jardin produit.</Muted>
        )}
      </Card>

      <H>Votre jardin</H>
      <Muted>Tout ce qui est compté dans le calcul.</Muted>
      <Card>
        <Pressable style={styles.sumRow} onPress={() => router.push('/mes-guildes')} accessibilityRole="link">
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Guildes ({guilds.length})</Text>
            <Text style={styles.sub}>{guilds.length ? 'Chaque plante compte pour un pied.' : 'Aucune guilde enregistrée pour l’instant.'}</Text>
          </View>
          <Text style={styles.kg}>≈ {fmtKg(guildKg)}</Text>
          <Text style={styles.chev}>›</Text>
        </Pressable>
        <View style={styles.sumRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Potager ({potagerM2} m²)</Text>
            <Text style={styles.sub}>{beds.length ? 'Cultures annuelles au m², en planches permanentes sur sol vivant.' : 'Aucune culture : ajoutez-en ci-dessous.'}</Text>
          </View>
          <Text style={styles.kg}>≈ {fmtKg(totalKg(prod) - guildKg)}</Text>
        </View>
        {beds.map((b) => {
          const p = PLANT_BY_ID.get(b.plantId);
          return (
            <View key={b.id} style={styles.bed}>
              {p ? <PlantThumb plant={p} size={36} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.bedName}>{p?.common ?? b.plantId}</Text>
                <Text style={styles.sub}>≈ {fmtKg(bedKg.get(b.id) ?? 0)}</Text>
              </View>
              <Pressable style={styles.step} onPress={() => (b.areaM2 <= 5 ? removeBed(b.id) : updateBed(b.id, b.areaM2 - 5))} accessibilityLabel={`Retirer 5 m² de ${p?.common}`}>
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text style={{ width: 46, textAlign: 'center', fontWeight: '700' }}>{b.areaM2} m²</Text>
              <Pressable style={styles.step} onPress={() => updateBed(b.id, b.areaM2 + 5)} accessibilityLabel={`Ajouter 5 m² de ${p?.common}`}>
                <Text style={styles.stepText}>+</Text>
              </Pressable>
              <Pressable style={styles.removeBed} onPress={() => removeBed(b.id)} accessibilityRole="button" accessibilityLabel={`Retirer ${p?.common} du potager`}>
                <Text style={styles.removeBedText}>✕</Text>
              </Pressable>
            </View>
          );
        })}
        {beds.length ? (
          confirmClear ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={styles.sub}>Retirer les {beds.length} cultures ?</Text>
              <SmallButton title="Annuler" onPress={() => setConfirmClear(false)} />
              <Pressable style={styles.clearBtn} onPress={() => { clearBeds(); setConfirmClear(false); }} accessibilityRole="button">
                <Text style={styles.clearText}>Vider</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setConfirmClear(true)} accessibilityRole="button" style={{ alignSelf: 'flex-end', paddingVertical: 6 }}>
              <Text style={styles.clearLink}>Vider le potager</Text>
            </Pressable>
          )
        ) : null}
        <TextInput style={styles.input} placeholder="Ajouter une culture (lentille, courge, carotte…)" value={q} onChangeText={setQ} />
        {bedCandidates.length ? (
          <View style={styles.row}>
            {bedCandidates.map((p) => (
              <Chip key={p.id} label={`+ ${p.common}`} onPress={() => { addToPotager(p.id); setQ(''); }} />
            ))}
          </View>
        ) : null}
      </Card>

      {gardenEmpty ? (
        <Card>
          <Text style={styles.name}>Votre jardin est vide</Text>
          <Muted>Composez une guilde ou ajoutez une culture au potager : l’app calculera ce qu’ils produisent, ce qui manque encore et les périodes sans récolte.</Muted>
          <BigButton title="Partir d’une plante" onPress={() => router.push('/pivot')} />
        </Card>
      ) : (
        <>
      <H>Couverture de vos besoins</H>
      <Muted>Récoltes estimées selon l’âge des plantations.</Muted>
      <View style={styles.row}>
        {YEARS.map((y) => (
          <Chip key={y} label={`${y} an${y > 1 ? 's' : ''}`} active={year === y} onPress={() => setYear(y)} />
        ))}
      </View>
      <Card>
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
        <Muted>Rendements « jardin », à affiner avec vos récoltes ; valeurs nutritionnelles : table Ciqual 2025 de l’ANSES. La vitamine B12 ne vient pas des plantes.</Muted>
      </Card>
      <Card>
        <Text style={styles.name}>Fruits et légumes frais, mois par mois</Text>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {report.monthlyFreshIndex.map((v, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center' }}>
              <View style={[styles.cell, { backgroundColor: v >= 1 ? C.ok : v >= 0.5 ? C.warn : C.bad, opacity: Math.max(0.35, Math.min(1, v)) }]} />
              <Text style={styles.month}>{monthLabelFr(i).slice(0, 3)}</Text>
            </View>
          ))}
        </View>
        {report.soudure.length ? (
          <Text style={{ color: C.bad, fontWeight: '700' }}>Période creuse : {report.soudure.map(monthLabelFr).join(', ')}</Text>
        ) : (
          <Muted>Pas de période creuse marquée.</Muted>
        )}
      </Card>

      <H>Ce qui manque</H>
      {!household.people ? (
        <Muted>Indiquez le nombre de personnes en haut de l’écran pour voir ce qui manque et comment le combler.</Muted>
      ) : !cards.length ? (
        <Muted>Rien ne manque pour l’objectif choisi.</Muted>
      ) : (
        <>
          {cards.map((c) => (
            <Card key={c.kind + (c.group ?? '')}>
              {c.kind === 'GROUP' && c.group ? (
                <>
                  <View style={styles.gapHead}>
                    <Text style={[styles.name, { flex: 1 }]}>{FOOD_GROUP_LABEL_FR[c.group]}</Text>
                    <Text style={[styles.badge, { color: (c.coverage ?? 0) >= 0.5 ? C.warn : C.bad }]}>{Math.round((c.coverage ?? 0) * 100)} % couvert</Text>
                  </View>
                  {c.missingKg ? <Muted>Il manque environ {fmtKg(c.missingKg)}.</Muted> : null}
                </>
              ) : (
                <>
                  <Text style={styles.name}>Période creuse : {report.soudure.map(monthLabelFr).join(', ')}</Text>
                  <Muted>Ces plantes donnent des récoltes fraîches à ce moment-là.</Muted>
                </>
              )}
              {c.options.map((o) => (
                <View key={o.plant.id} style={styles.opt}>
                  <Pressable
                    onPress={() => router.push({ pathname: '/plante/[id]', params: { id: o.plant.id } })}
                    accessibilityRole="link"
                    accessibilityLabel={`Fiche : ${o.plant.common}`}
                    style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                  >
                    <PlantThumb plant={o.plant} size={52} />
                  </Pressable>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View>
                      <Text style={styles.optName}>{o.plant.common}</Text>
                      <Text style={styles.sub}>
                        {o.unit === 'M2' ? `${o.qty} m²` : '1 pied'} ≈ {fmtKg(o.kg, false)} par an
                        {o.soudureMonths ? `, en ${o.soudureMonths.map(monthLabelFr).join(', ')}` : o.gain ? ` · ${gainText(o.gain)}` : ''}
                        {o.food.estimated ? ' (rendement estimé)' : ''}
                      </Text>
                    </View>
                    <View style={{ alignSelf: 'flex-start' }}>
                      {o.unit === 'M2' ? (
                        <SmallButton title="Ajouter au potager" onPress={() => addToPotager(o.plant.id, o.qty)} />
                      ) : (
                        <SmallButton title="Construire une guilde" onPress={() => router.push({ pathname: '/pivot', params: { id: o.plant.id, profil: 'nourriciere' } })} />
                      )}
                    </View>
                  </View>
                </View>
              ))}
              {c.coverAll && c.options[0] ? (
                <Muted>
                  Pour tout combler avec « {c.options[0].plant.common} » : environ{' '}
                  {c.options[0].unit === 'M2' ? `${c.coverAll} m²` : `${c.coverAll} pied${c.coverAll > 1 ? 's' : ''}`}.
                </Muted>
              ) : null}
            </Card>
          ))}
          {nourishPivot ? (
            <Card>
              <Text style={styles.name}>Une guilde pour tout ça</Text>
              <Muted>
                L’app compose une guilde autour de {nourishPivot.common.toLowerCase()}, en choisissant des plantes qui produisent ce qui vous manque, avec des récoltes étalées sur l’année.
              </Muted>
              <BigButton title="Composer une guilde nourricière" onPress={() => router.push({ pathname: '/pivot', params: { id: nourishPivot.id, profil: 'nourriciere' } })} />
            </Card>
          ) : null}
        </>
      )}
        </>
      )}
    </Screen>
  );
}

function totalKg(p: { byGroup: Record<string, number> }): number {
  return Object.values(p.byGroup).reduce((a, b) => a + b, 0);
}

function fmtKg(kg: number, perYear = true): string {
  const v = kg >= 10 ? Math.round(kg) : Math.round(kg * 10) / 10;
  return `${v.toLocaleString('fr-FR')} kg${perYear ? '/an' : ''}`;
}

function gainText(g: number): string {
  return g >= 1 ? 'couvre tous vos besoins' : `+${Math.max(1, Math.round(g * 100))} % de vos besoins`;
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
  label: { fontSize: 16, fontWeight: '700', color: C.text, marginTop: 4 },
  sub: { color: C.muted, fontSize: 13 },
  kg: { fontSize: 16, fontWeight: '700', color: C.text },
  chev: { fontSize: 22, color: C.muted, marginLeft: 4 },
  sumRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  bed: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingLeft: 8 },
  bedName: { fontSize: 15, fontWeight: '600', color: C.text },
  gapHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  badge: { fontWeight: '700', fontSize: 14 },
  opt: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.border },
  optName: { fontSize: 16, fontWeight: '700', color: C.text },
  sugg: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.border },
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  removeBed: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, backgroundColor: '#fff' },
  removeBedText: { fontSize: 16, fontWeight: '800', color: C.bad },
  clearLink: { color: C.bad, fontWeight: '700', textDecorationLine: 'underline', fontSize: 14 },
  clearBtn: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bad },
  clearText: { color: '#fff', fontWeight: '700' },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, fontWeight: '800', color: C.primary },
});
