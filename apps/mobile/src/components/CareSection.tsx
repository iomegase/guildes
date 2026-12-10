import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BODY_SYSTEM_LABEL_FR, careSystems, EVIDENCE_LABEL_FR, RISK_LABEL_FR, TRADITION_LABEL_FR, type CareData } from '@guildes/engine';
import { Text } from './AppText';
import { C, Card, H, Muted } from './ui';

const SHOWN = 3;

/** Partie « Pharmacopées » d'une fiche : usages par tradition, médecine chinoise, risque, sources. */
export function CareSection({ care }: { care: CareData }) {
  const [all, setAll] = useState(false);
  const systems = [...careSystems(care)].sort((a, b) => b[1] - a[1]);
  const uses = all ? care.uses : care.uses.slice(0, SHOWN);
  const risky = care.risk === 'R3' || care.risk === 'R4';
  return (
    <>
      <H>Pharmacopées</H>
      <Muted>Usages traditionnels documentés : de l’information, pas une prescription. Demandez l’avis d’un professionnel de santé avant tout usage.</Muted>
      {care.risk !== 'R0' ? (
        <Card style={{ borderColor: risky ? C.bad : C.warn }}>
          <Text style={{ fontWeight: '800', color: risky ? C.bad : C.text }}>{RISK_LABEL_FR[care.risk]}</Text>
          {care.riskReasons.map((r) => (
            <Text key={r}>• {r}</Text>
          ))}
        </Card>
      ) : null}
      {systems.length ? (
        <View style={styles.chips}>
          {systems.map(([s, n]) => (
            <View key={s} style={styles.chip}>
              <Text style={styles.chipText}>
                {BODY_SYSTEM_LABEL_FR[s]}
                {n > 1 ? <Text style={{ color: C.muted }}> · {n} traditions</Text> : null}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {care.ema ? <Text style={{ fontWeight: '700' }}>Monographie européenne de plante médicinale (EMA).</Text> : null}
      {care.tcm ? (
        <Card>
          <Text style={{ fontWeight: '800' }}>
            Médecine chinoise : {care.tcm.hanzi} <Text style={{ fontWeight: '500', fontStyle: 'italic' }}>{care.tcm.pinyin}</Text>
          </Text>
          {care.tcm.pharmaName ? <Text>Matière médicinale : {care.tcm.pharmaName}</Text> : null}
          {care.tcm.nature ? <Text>Nature : {care.tcm.nature}</Text> : null}
          {care.tcm.flavors.length ? <Text>Saveur : {care.tcm.flavors.join(', ')}</Text> : null}
          {care.tcm.meridians.length ? <Text>Méridiens : {care.tcm.meridians.join(', ')}</Text> : null}
        </Card>
      ) : null}
      {uses.map((u) => (
        <View key={u.tradition} style={styles.use}>
          <Text style={{ fontWeight: '800' }}>{TRADITION_LABEL_FR[u.tradition]}</Text>
          <Text>{u.systems.map((s) => BODY_SYSTEM_LABEL_FR[s]).join(' ; ')}</Text>
          {u.properties.length ? <Muted>{u.properties.join(', ')}</Muted> : null}
        </View>
      ))}
      {care.uses.length > SHOWN ? (
        <Pressable onPress={() => setAll(!all)} accessibilityRole="button" style={{ paddingVertical: 8 }}>
          <Text style={{ fontWeight: '700', textDecorationLine: 'underline' }}>{all ? 'Réduire' : `Voir les ${care.uses.length - SHOWN} autres traditions`}</Text>
        </Pressable>
      ) : null}
      <Muted>
        Niveau de preuve : {EVIDENCE_LABEL_FR[care.evidence].toLowerCase()}. Sources : {care.sources.join(' ; ')}.
      </Muted>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 14, fontWeight: '700', color: C.text },
  use: { gap: 2, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.border },
});
