import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { STRATUM_LABEL_FR, type Stratum } from '@guildes/engine';
import { Text } from './AppText';
import { F, HOME, SHADOW, STRATUM_STYLE } from './theme';

/**
 * Carte d'une plante dans une guilde, sur le modèle des cartes de l'accueil : contenu à gauche,
 * onglet à droite à la couleur de la strate, avec son rang (1 canopée … 7 racines) en tête.
 * `footer` reçoit les boutons d'action : il est placé hors de la zone touchable, car un bouton
 * ne peut pas en contenir un autre (sur le web, <button> dans <button> est invalide).
 */
export function StratumCard({
  stratum,
  children,
  footer,
  selected,
  onPress,
  accessibilityLabel,
}: {
  stratum: Stratum;
  children: ReactNode;
  footer?: ReactNode;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const st = STRATUM_STYLE[stratum];
  const content = onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={accessibilityLabel} style={({ pressed }) => [s.content, pressed && { opacity: 0.8 }]}>
      {children}
    </Pressable>
  ) : (
    <View style={s.content}>{children}</View>
  );
  return (
    <View style={[s.card, selected && { borderColor: st.bg, borderWidth: 2 }]}>
      <View style={s.body}>
        {content}
        {footer}
      </View>
      <View style={[s.tab, { backgroundColor: st.bg }]} accessibilityLabel={`Strate ${st.n} : ${STRATUM_LABEL_FR[stratum]}`}>
        <View style={s.tabTop}>
          <Text style={[s.tabFigure, { color: st.ink === '#FFFFFF' ? '#FFFFFF' : HOME.ink }]}>{st.n}</Text>
        </View>
      </View>
    </View>
  );
}

/** Libellé de strate coloré, à placer sous le nom de la plante. */
export function StratumLabel({ stratum }: { stratum: Stratum }) {
  return <Text style={s.label}>{STRATUM_LABEL_FR[stratum]}</Text>;
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', ...SHADOW.tile },
  body: { flex: 1, padding: 12, gap: 6 },
  content: { gap: 6 },
  tab: { width: 28 },
  tabTop: { height: 40, alignItems: 'center', justifyContent: 'center' },
  tabFigure: { fontFamily: F.bold, fontSize: 16 },
  label: { fontFamily: F.medium, fontSize: 13, color: HOME.muted },
});
