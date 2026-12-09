import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Image } from 'expo-image';
import type { Plant, Stratum } from '@guildes/engine';
import { C } from './theme';

const STRATUM_BG: Record<Stratum, string> = {
  CANOPY: '#2F5D3A',
  SUBCANOPY: '#4C8C3F',
  SHRUB: '#6FA84F',
  CLIMBER: '#7E57A8',
  HERBACEOUS: '#C99A2E',
  GROUNDCOVER: '#8DB85A',
  RHIZOSPHERE: '#8A6A4F',
};

/** Miniature carrée (liste) — repli sur une pastille colorée par strate si pas de photo. */
export function PlantThumb({ plant, size = 56 }: { plant: Plant; size?: number }) {
  const r = Math.round(size / 5);
  if (!plant.photo)
    return (
      <View style={[styles.fallback, { width: size, height: size, borderRadius: r, backgroundColor: STRATUM_BG[plant.strata[0]] }]}>
        <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{plant.common.charAt(0).toUpperCase()}</Text>
      </View>
    );
  return (
    <Image
      source={{ uri: plant.photo.url }}
      style={{ width: size, height: size, borderRadius: r, backgroundColor: C.chip }}
      contentFit="cover"
      cachePolicy="disk"
      transition={150}
      accessibilityLabel={plant.common}
    />
  );
}

/** Grande photo (fiche plante) avec attribution obligatoire (licences Creative Commons). */
export function PlantHero({ plant }: { plant: Plant }) {
  if (!plant.photo)
    return (
      <View style={[styles.hero, styles.fallback, { backgroundColor: STRATUM_BG[plant.strata[0]] }]}>
        <Text style={[styles.initial, { fontSize: 64 }]}>{plant.common.charAt(0).toUpperCase()}</Text>
        <Text style={styles.noPhoto}>Photo à venir</Text>
      </View>
    );
  const ph = plant.photo;
  return (
    <View>
      <Image source={{ uri: ph.url }} style={styles.hero} contentFit="cover" cachePolicy="disk" transition={200} accessibilityLabel={plant.common} />
      <Pressable onPress={() => Linking.openURL(ph.pageUrl)}>
        <Text style={styles.credit} numberOfLines={2}>
          Photo : {ph.author} · {ph.license}{ph.source === 'wikimedia-commons' ? ' · Wikimedia Commons' : ph.source === 'permapeople' ? '' : ` · ${ph.source}`} ↗
        </Text>
      </Pressable>
    </View>
  );
}

/** Précharge les photos (usage hors-ligne sur le terrain). */
export function prefetchPhotos(plants: Plant[]) {
  const urls = plants.map((p) => p.photo?.url).filter((u): u is string => !!u);
  if (urls.length) Image.prefetch(urls, 'disk');
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#fff', fontWeight: '800' },
  hero: { width: '100%', height: 220, borderRadius: 16 },
  noPhoto: { color: '#fff', opacity: 0.9, marginTop: 4 },
  credit: { fontSize: 11, color: C.muted, marginTop: 4 },
});
