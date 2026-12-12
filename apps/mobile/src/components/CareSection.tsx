import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BODY_SYSTEM_LABEL_FR, careSystems, EVIDENCE_LABEL_FR, PART_LABEL_FR, RISK_LABEL_FR, TRADITION_LABEL_FR, type CareData } from '@guildes/engine';
import { Text } from './AppText';
import { useSection } from './section';
import { F, HOME } from './theme';
import { C, H } from './ui';

/**
 * Partie « Usages médicinaux » d'une fiche, lue de haut en bas : précautions d'abord, puis ce qu'on emploie
 * (partie, reconnaissance), pour quoi (systèmes, avec le nombre de traditions concordantes), et le détail replié.
 */
/** omit : raisons déjà affichées ailleurs sur la fiche (toxicité de la plante), retirées du bandeau. */
export function CareSection({ care, omit = [] }: { care: CareData; omit?: string[] }) {
  const { bg } = useSection();
  const [open, setOpen] = useState(false);
  const systems = [...careSystems(care)].sort((a, b) => b[1] - a[1]);
  const risky = care.risk === 'R3' || care.risk === 'R4';
  const reasons = care.riskReasons.filter((r) => !omit.includes(r));
  const tone = risky ? C.bad : C.warn;
  const recognition = [care.ema ? 'Monographie européenne (EMA)' : null, care.tcm ? 'Médecine chinoise' : null, care.uses.length ? 'Usages traditionnels' : null].filter(Boolean);

  return (
    <>
      <H>Usages médicinaux</H>
      <Text style={s.intro}>
        D’après les médecines traditionnelles : ce n’est pas une preuve d’efficacité. Avant d’en consommer, demandez conseil à un médecin ou un pharmacien.
      </Text>

      {care.risk !== 'R0' && reasons.length ? (
        <View style={[s.alert, { borderLeftColor: tone, backgroundColor: tone + '14' }]} accessibilityRole="alert">
          <Text style={[s.alertTitle, { color: tone }]}>⚠ {RISK_LABEL_FR[care.risk]} en usage médicinal</Text>
          <Text style={s.alertText}>{reasons.join(' · ')}</Text>
        </View>
      ) : null}

      <View style={s.facts}>
        <View style={s.fact}>
          <Text style={s.factLabel}>Partie utilisée</Text>
          <Text style={[s.factValue, !care.parts?.length && s.factMissing]}>
            {care.parts?.length ? cap(care.parts.map((p) => PART_LABEL_FR[p]).join(', ')) : 'Non précisée par les sources'}
          </Text>
        </View>
        <View style={s.factSep} />
        <View style={s.fact}>
          <Text style={s.factLabel}>Reconnue par</Text>
          <Text style={s.factValue}>{recognition.join('\n')}</Text>
        </View>
      </View>

      {systems.length ? (
        <View style={s.block}>
          <Text style={s.blockTitle}>Employée pour</Text>
          {systems.map(([sys, n], i) => (
            <View key={sys} style={[s.row, i > 0 && s.rowSep]}>
              <Text style={s.rowLabel}>{BODY_SYSTEM_LABEL_FR[sys]}</Text>
              <View style={s.dots} accessibilityLabel={`${n} tradition${n > 1 ? 's' : ''}`}>
                {Array.from({ length: Math.min(n, 5) }, (_, k) => (
                  <View key={k} style={[s.dot, { backgroundColor: bg }]} />
                ))}
              </View>
              <Text style={s.rowMeta}>
                {n} tradition{n > 1 ? 's' : ''}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {care.tcm ? (
        <View style={s.block}>
          <Text style={s.blockTitle}>
            Médecine chinoise · <Text style={s.hanzi}>{care.tcm.hanzi}</Text> <Text style={s.pinyin}>{care.tcm.pinyin}</Text>
          </Text>
          <Text style={s.tcmLine}>
            {[
              care.tcm.pharmaName ? `Drogue : ${care.tcm.pharmaName}` : null,
              care.tcm.nature ? `Nature ${care.tcm.nature}` : null,
              care.tcm.flavors.length ? `Saveur ${care.tcm.flavors.join(', ')}` : null,
              care.tcm.meridians.length ? `Méridiens : ${care.tcm.meridians.join(', ')}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      ) : null}

      {care.uses.length ? (
        <View style={s.block}>
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={s.toggle}>
            <Text style={s.blockTitle}>Détail par tradition ({care.uses.length})</Text>
            <Text style={[s.chevron, { color: bg }]}>{open ? '▾' : '▸'}</Text>
          </Pressable>
          {open
            ? care.uses.map((u) => (
                <View key={u.tradition} style={[s.use, s.rowSep]}>
                  <Text style={s.useTitle}>{TRADITION_LABEL_FR[u.tradition]}</Text>
                  <Text style={s.useText}>{u.systems.map((x) => BODY_SYSTEM_LABEL_FR[x]).join(' · ')}</Text>
                  {u.properties.length ? <Text style={s.useProps}>Propriétés citées : {u.properties.join(', ')}</Text> : null}
                </View>
              ))
            : null}
        </View>
      ) : null}

      <Text style={s.sources}>
        Niveau de preuve : {EVIDENCE_LABEL_FR[care.evidence].toLowerCase()}. Sources : {care.sources.join(' ; ')}.
      </Text>
    </>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const s = StyleSheet.create({
  intro: { fontFamily: F.medium, fontSize: 14.5, lineHeight: 21, color: HOME.inkSoft },
  alert: { borderLeftWidth: 4, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, gap: 2 },
  alertTitle: { fontFamily: F.bold, fontSize: 15 },
  alertText: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.ink },
  facts: { flexDirection: 'row', backgroundColor: HOME.cardBg, borderRadius: 16, padding: 14, gap: 14 },
  fact: { flex: 1, gap: 4 },
  factSep: { width: 1, backgroundColor: C.border },
  factLabel: { fontFamily: F.semibold, fontSize: 12.5, color: HOME.muted },
  factValue: { fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: HOME.ink },
  factMissing: { fontFamily: F.medium, color: HOME.muted },
  block: { backgroundColor: HOME.cardBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  blockTitle: { fontFamily: F.bold, fontSize: 15, color: HOME.ink, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 },
  rowSep: { borderTopWidth: 1, borderTopColor: '#E2E4E1' },
  rowLabel: { flex: 1, fontFamily: F.semibold, fontSize: 14.5, color: HOME.ink },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowMeta: { fontFamily: F.medium, fontSize: 12.5, color: HOME.muted, minWidth: 74, textAlign: 'right' },
  hanzi: { fontFamily: F.bold },
  pinyin: { fontFamily: F.medium, fontStyle: 'italic', color: HOME.inkSoft },
  tcmLine: { fontFamily: F.medium, fontSize: 14, lineHeight: 21, color: HOME.ink },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  chevron: { fontFamily: F.bold, fontSize: 18, marginBottom: 6 },
  use: { paddingVertical: 8, gap: 2 },
  useTitle: { fontFamily: F.bold, fontSize: 14, color: HOME.ink },
  useText: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.ink },
  useProps: { fontFamily: F.medium, fontSize: 13, lineHeight: 19, color: HOME.muted },
  sources: { fontFamily: F.medium, fontSize: 12, lineHeight: 17, color: HOME.muted },
});
