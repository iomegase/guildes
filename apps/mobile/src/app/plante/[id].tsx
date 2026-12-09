import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { completeness, evaluatePlant, monthNameFr, plantingWindow, STRATUM_LABEL_FR } from '@guildes/engine';
import { BigButton, C, Card, H, Muted, Pill, Screen } from '@/components/ui';
import { PlantHero } from '@/components/PlantPhoto';
import { PLANT_BY_ID, RELATIONS } from '@/lib/data';
import { siteConditions, useApp } from '@/lib/store';

const LIGHT = { SUN: 'soleil', PART: 'mi-ombre', SHADE: 'ombre' } as const;
const POL = { SELF: 'autofertile', PARTIAL: 'partiellement autofertile', CROSS: 'pollinisateur requis', DIOECIOUS: 'pieds mâle et femelle' } as const;
const ROOT = { SHALLOW: 'superficielles', MEDIUM: 'moyennes', DEEP: 'profondes' } as const;
const SUCC = { PIONEER: 'pionnière', INTERMEDIATE: 'intermédiaire', MATURE: 'forêt mature' } as const;
const NAT = { FR: 'indigène en France', EUROPE: 'européenne', EXOTIC: 'exotique' } as const;
const CONF = { SCIENTIFIC: 'étude', OBSERVED: 'observé', TRADITIONAL: 'tradition' } as const;

/** Associations affichées d'emblée ; les autres derrière « Voir les N autres ». */
const COMPANIONS_SHOWN = 25;

export default function PlantSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { site, soil, filters } = useApp();
  const [allCompanions, setAllCompanions] = useState(false);
  const p = PLANT_BY_ID.get(id);
  if (!p) return <Screen><Muted>Plante inconnue.</Muted></Screen>;
  const est = (field: string) => !!p.estimated?.includes(field);
  const cond = siteConditions(site, soil);
  const fit = cond ? evaluatePlant(p, cond, filters) : undefined;
  const neighbors = RELATIONS.neighbors(p.id)
    .map(([oid, e]) => ({ other: PLANT_BY_ID.get(oid)!, e }))
    .filter((x) => x.other)
    .sort((a, b) => Number(a.e.origin === 'rule') - Number(b.e.origin === 'rule') || b.e.strength - a.e.strength);
  const companions = neighbors.filter((n) => n.e.type === 'COMPANION');
  const antagonists = neighbors.filter((n) => n.e.type === 'ANTAGONIST');

  return (
    <Screen hero={{ title: p.common, lead: `${p.latin} · ${p.family}` }}>
      <PlantHero plant={p} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pill label="Strate" value={p.strata.map((s) => STRATUM_LABEL_FR[s]).join(', ')} />
        <Pill label={est('phMin') ? 'pH (estimé)' : 'pH'} value={`${p.phMin} – ${p.phMax}`} />
        <Pill label={est('water') ? 'Eau (estimée)' : 'Eau'} value={`${p.water}/5`} />
        <Pill label={est('usdaMin') ? 'Rusticité (estimée)' : 'Rusticité'} value={p.lifecycle === 'PERENNIAL' ? `zone ${p.usdaMin}` : p.lifecycle === 'ANNUAL' ? 'annuelle' : 'bisannuelle'} />
        <Pill label="Taille adulte" value={`${p.height} × ${p.width} m`} />
        <Pill label={est('light') ? 'Lumière (estimée)' : 'Lumière'} value={p.light.map((l) => LIGHT[l]).join(', ')} />
        {p.altMax ? <Pill label="Altitude max" value={`${p.altMax} m`} /> : null}
        {p.traits?.pollination ? <Pill label="Pollinisation" value={POL[p.traits.pollination]} /> : null}
        {p.traits?.rootDepth ? <Pill label="Racines" value={ROOT[p.traits.rootDepth]} /> : null}
        {p.traits?.floweringMonths ? <Pill label="Floraison" value={p.traits.floweringMonths.map((m) => monthNameFr(m).slice(0, 4)).join(' ')} /> : null}
        {p.traits?.succession ? <Pill label="Succession" value={SUCC[p.traits.succession]} /> : null}
        {p.traits?.native ? <Pill label="Origine" value={NAT[p.traits.native]} /> : null}
        <Pill label="Fiabilité de la fiche" value={`${Math.round(completeness(p).score * 100)} %`} />
      </View>
      <Muted>
        Plantation : {plantingWindow(p, { altitude: site?.altitude, usdaZone: site?.usdaZone }).months.map(monthNameFr).join(', ')}
      </Muted>
      {p.traits?.toxicity ? <Text style={{ color: C.warn }}>Précaution : {p.traits.toxicity}</Text> : null}
      {fit ? (
        <Card style={{ borderColor: fit.status === 'ok' ? C.ok : fit.status === 'warning' ? C.warn : C.bad }}>
          <Text style={{ fontWeight: '800' }}>Sur votre terrain : {fit.status === 'excluded' ? 'non adaptée' : `${fit.score}/100`}</Text>
          {fit.reasons.map((r) => (
            <Text key={r.code}>• {r.message}</Text>
          ))}
        </Card>
      ) : null}

      <H>S’associe bien avec ({companions.length})</H>
      {(allCompanions ? companions : companions.slice(0, COMPANIONS_SHOWN)).map(({ other, e }) => (
        <Text key={other.id} style={{ color: C.text }}>
          • <Text style={{ fontWeight: '700' }}>{other.common}</Text> — {e.mechanism} <Text style={{ color: C.muted }}>({CONF[e.confidence]})</Text>
        </Text>
      ))}
      {companions.length > COMPANIONS_SHOWN ? (
        <Pressable onPress={() => setAllCompanions(!allCompanions)} accessibilityRole="button">
          <Text style={{ color: C.primary, fontWeight: '700', fontSize: 16 }}>
            {allCompanions ? 'Voir moins' : `Voir les ${companions.length - COMPANIONS_SHOWN} autres`}
          </Text>
        </Pressable>
      ) : null}
      {antagonists.length ? <H>À éviter ({antagonists.length})</H> : null}
      {antagonists.map(({ other, e }) => (
        <Text key={other.id} style={{ color: C.bad }}>
          • {other.common} — {e.mechanism}
        </Text>
      ))}
      <BigButton title="Où acheter" variant="secondary" onPress={() => router.push({ pathname: '/fournisseurs', params: { plant: p.id } })} />
      <BigButton title="Construire une guilde autour" onPress={() => router.push({ pathname: '/pivot', params: { id: p.id } })} />
      <Muted>Source : {sourceLabel(p.source)}</Muted>
      {p.estimated?.length ? <Muted>Les valeurs « estimées » manquent dans la source : une valeur courante au jardin les remplace en attendant mieux.</Muted> : null}
    </Screen>
  );
}

/** Libellé de la source, avec l'attribution exigée par la licence. */
function sourceLabel(source: string): string {
  if (source === 'permapeople') return 'Permapeople.org, licence CC BY-SA 4.0 (nom français : Wikidata)';
  return source;
}
