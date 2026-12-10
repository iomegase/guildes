import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { STRATUM_LABEL_FR, type Stratum } from '@guildes/engine';
import { Text } from './AppText';
import { F, HOME, SHADOW, STRATUM_STYLE } from './theme';

/**
 * Carte d'une plante dans une guilde, sur le modèle des cartes de l'accueil : contenu à gauche,
 * onglet à droite à la couleur de la strate, avec son rang (1 canopée … 7 racines) en tête.
 */
export function StratumCard({ stratum, children, selected, onPress, accessibilityLabel }: { stratum: Stratum; children: ReactNode; selected?: boolean; onPress?: () => void; accessibilityLabel?: string }) {
  const st = STRATUM_STYLE[stratum];
  const body = (
    <>
      <View style={s.body}>{children}</View>
      <View style={[s.tab, { backgroundColor: st.bg }]} accessibilityLabel={`Strate ${st.n} : ${STRATUM_LABEL_FR[stratum]}`}>
        <View style={s.tabTop}>
          <Text style={[s.tabFigure, { color: st.ink === '#FFFFFF' ? '#FFFFFF' : HOME.ink }]}>{st.n}</Text>
        </View>
      </View>
    </>
  );
  const style = [s.card, selected && { borderColor: st.bg, borderWidth: 2 }];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={accessibilityLabel} style={({ pressed }) => [...style, pressed && { opacity: 0.8 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

/** Libellé de strate coloré, à placer sous le nom de la plante. */
export function StratumLabel({ stratum }: { stratum: Stratum }) {
  return <Text style={s.label}>{STRATUM_LABEL_FR[stratum]}</Text>;
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', ...SHADOW.tile },
  body: { flex: 1, padding: 12, gap: 6 },
  tab: { width: 28 },
  tabTop: { height: 40, alignItems: 'center', justifyContent: 'center' },
  tabFigure: { fontFamily: F.bold, fontSize: 16 },
  label: { fontFamily: F.medium, fontSize: 13, color: HOME.muted },
});
