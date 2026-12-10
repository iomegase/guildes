import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { BODY_SYSTEM_LABEL_FR, BODY_SYSTEMS, careScore, careSystems, evaluatePlant, type Plant } from '@guildes/engine';
import { Text } from '@/components/AppText';
import { C, Chip, H, Muted, PlantLine, Screen } from '@/components/ui';
import { CARE } from '@/lib/care';
import { PLANT_BY_ID, searchPlants } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

const WOODY = new Set(['CANOPY', 'SUBCANOPY', 'SHRUB']);

/** Jardin de soins : besoins visés, puis plante de départ (arbre ou arbuste médicinal conseillé). */
export default function Soins() {
  const { careNeeds, toggleCareNeed, site, soil, filters } = useApp();
  const [q, setQ] = useState('');
  const cond = siteConditions(site, soil);
  const results = useMemo(() => (q.length >= 2 ? searchPlants(q, 12) : []), [q]);

  // Plantes de départ : arbres et arbustes médicinaux qui répondent aux besoins, sans risque élevé, adaptés au terrain.
  const starters = useMemo(() => {
    const list: { p: Plant; s: number }[] = [];
    for (const [id, c] of CARE) {
      const p = PLANT_BY_ID.get(id);
      if (!p || !WOODY.has(p.strata[0]) || c.risk === 'R3' || c.risk === 'R4' || p.invasive) continue;
      let s = careScore(c, careNeeds);
      if (s <= 0) continue;
      if (cond) {
        const fit = evaluatePlant(p, cond, filters);
        if (fit.status === 'excluded') continue;
        s += fit.score / 50;
      }
      list.push({ p, s });
    }
    return list.sort((a, b) => b.s - a.s).slice(0, 12).map((x) => x.p);
  }, [careNeeds, site, soil, filters]);

  const sub = (id: string) => {
    const c = CARE.get(id);
    if (!c) return 'Pas d’usage médicinal connu';
    const sys = [...careSystems(c).keys()].filter((x) => !careNeeds.length || careNeeds.includes(x));
    return sys.length ? `Soin : ${sys.map((x) => BODY_SYSTEM_LABEL_FR[x].toLowerCase()).join(', ')}` : 'Ne répond pas à vos besoins';
  };
  const go = (id: string) => router.push({ pathname: '/pivot', params: { id, profil: 'soin' } });

  return (
    <Screen>
      <H>1. Vos besoins</H>
      <Muted>Cochez un ou plusieurs besoins. Sans choix, la guilde couvre le plus de besoins possible.</Muted>
      <View style={styles.chips}>
        {BODY_SYSTEMS.map((n) => (
          <Chip key={n} label={BODY_SYSTEM_LABEL_FR[n]} active={careNeeds.includes(n)} onPress={() => toggleCareNeed(n)} />
        ))}
      </View>

      <H>2. Une plante de départ</H>
      <Muted>
        {cond
          ? 'Arbres et arbustes médicinaux adaptés à votre terrain, qui répondent le mieux à vos besoins.'
          : 'Arbres et arbustes médicinaux qui répondent le mieux à vos besoins. Localisez votre terrain pour ne garder que ceux qui y poussent.'}
      </Muted>
      {starters.length ? (
        <View>
          {starters.map((p) => (
            <PlantLine key={p.id} plant={p} sub={sub(p.id)} onPress={() => go(p.id)} />
          ))}
        </View>
      ) : (
        <Text>Aucun arbre ni arbuste ne répond à ces besoins sur votre terrain : cherchez une autre plante ci-dessous.</Text>
      )}

      <Text style={{ fontWeight: '700', marginTop: 8 }}>Ou partez d’une autre plante</Text>
      <TextInput style={styles.input} placeholder="Chercher une plante (ex. sureau, tilleul…)" value={q} onChangeText={setQ} />
      {results.map((p) => (
        <PlantLine key={p.id} plant={p} sub={sub(p.id)} onPress={() => go(p.id)} />
      ))}
      <Muted>Usages traditionnels documentés : de l’information, pas une prescription. Demandez l’avis d’un professionnel de santé avant tout usage.</Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16 },
});
