import { toxicityInfo, type Plant } from '@guildes/engine';
import { Text } from './AppText';
import { C } from './theme';

/** Mise en garde complète (fiche, conseils, plante choisie) : « Plante toxique » en rouge, sinon « Précaution ». */
export function ToxicityNote({ plant }: { plant: Plant }) {
  const t = toxicityInfo(plant);
  if (!t) return null;
  return t.level === 'danger' ? (
    <Text style={{ color: C.bad, fontWeight: '700' }}>⚠ Plante toxique{t.text ? ` (${t.text})` : ''} : ne pas consommer ; à éviter près des enfants et des animaux.</Text>
  ) : (
    <Text style={{ color: C.warn }}>Précaution : {t.text}</Text>
  );
}

/** Étiquette courte dans une liste : seulement pour une plante toxique. */
export function ToxicTag({ plant }: { plant: Plant }) {
  if (toxicityInfo(plant)?.level !== 'danger') return null;
  return <Text style={{ color: C.bad, fontWeight: '800', fontSize: 13 }}> ⚠ toxique</Text>;
}
