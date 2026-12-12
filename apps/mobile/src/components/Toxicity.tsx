import { toxicityInfo, type Plant } from '@guildes/engine';
import { View } from 'react-native';
import { Text } from './AppText';
import { C, F, HOME } from './theme';

/**
 * Mise en garde complète (fiche, conseils, plante choisie) : « Plante toxique » en rouge, sinon « Précaution ».
 * banner : bandeau à liseré, pour la fiche plante (seul endroit de la fiche où la toxicité est affichée).
 */
export function ToxicityNote({ plant, banner }: { plant: Plant; banner?: boolean }) {
  const t = toxicityInfo(plant);
  if (!t) return null;
  const danger = t.level === 'danger';
  if (banner) {
    const tone = danger ? C.bad : C.warn;
    return (
      <View style={{ borderLeftWidth: 4, borderLeftColor: tone, backgroundColor: tone + '14', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, gap: 2 }} accessibilityRole="alert">
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: tone }}>⚠ {danger ? 'Plante toxique' : 'Précautions'}</Text>
        <Text style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.ink }}>
          {danger ? `${t.text ? `${cap(t.text)} : ne` : 'Ne'} pas consommer ; à éviter près des enfants et des animaux.` : cap(t.text ?? '')}
        </Text>
      </View>
    );
  }
  return danger ? (
    <Text style={{ color: C.bad, fontWeight: '700' }}>⚠ Plante toxique{t.text ? ` (${t.text})` : ''} : ne pas consommer ; à éviter près des enfants et des animaux.</Text>
  ) : (
    <Text style={{ color: C.warn }}>Précaution : {t.text}</Text>
  );
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** Étiquette courte dans une liste : seulement pour une plante toxique. */
export function ToxicTag({ plant }: { plant: Plant }) {
  if (toxicityInfo(plant)?.level !== 'danger') return null;
  return <Text style={{ color: C.bad, fontWeight: '800', fontSize: 13 }}> ⚠ toxique</Text>;
}
