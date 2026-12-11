import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { LocateFixed } from 'lucide-react-native';
import { Text } from '@/components/AppText';
import { CadastreToggle, MAP_CONTROLS_BOTTOM, MapSearch, PANEL_OVERLAP, SitePanel, StickyCta } from '@/components/Localiser';
import { HOME, SECTION } from '@/components/theme';
import { IGN_ATTRIBUTION, IGN_STYLE } from '@/lib/env';
import { useLocaliser } from '@/lib/localiser';

const CTA_HEIGHT = 82;

/** Mobile natif : carte MapLibre (pincer et glisser natifs) ; même recherche, même panneau que le web. */
export default function Localiser() {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraRef>(null);
  const [cadastre, setCadastre] = useState(true);
  const loc = useLocaliser((lon, lat) => camera.current?.flyTo({ center: [lon, lat], zoom: 17, duration: 800 }));
  const mapStyle = useMemo(() => (cadastre ? IGN_STYLE : { ...IGN_STYLE, layers: IGN_STYLE.layers.filter((l) => l.id !== 'cadastre') }), [cadastre]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#FFFFFF' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.map}>
        <Map
          style={{ flex: 1 }}
          mapStyle={mapStyle}
          onPress={(e) => {
            loc.clearResults();
            loc.analyse(...e.nativeEvent.lngLat);
          }}
        >
          <Camera ref={camera} initialViewState={{ center: loc.point ?? [2.4, 46.6], zoom: loc.point ? 16 : 5 }} />
          {loc.point ? (
            <Marker lngLat={loc.point}>
              <View style={styles.pin} />
            </Marker>
          ) : null}
        </Map>
        <MapSearch onSearch={loc.search} results={loc.results} onPick={loc.pick} />
        <CadastreToggle on={cadastre} onChange={setCadastre} />
        <Pressable onPress={loc.locate} accessibilityRole="button" accessibilityLabel="Ma position" style={({ pressed }) => [styles.locate, pressed && { opacity: 0.7 }]}>
          <LocateFixed size={20} color="#FFFFFF" strokeWidth={2} />
        </Pressable>
        <Text style={[styles.attrib, { bottom: PANEL_OVERLAP + 2 }]} pointerEvents="none">
          {IGN_ATTRIBUTION}
        </Text>
      </View>

      <View style={styles.panel}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 16, paddingBottom: CTA_HEIGHT + insets.bottom + 16 }} keyboardShouldPersistTaps="handled">
          <SitePanel site={loc.site} hasPoint={!!loc.point} busy={loc.busy} message={loc.message} onLocate={loc.locate} onSite={loc.setSite} />
        </ScrollView>
      </View>
      <StickyCta ready={!!loc.site && !!loc.point && !loc.busy} bottomInset={insets.bottom} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, minHeight: 260 },
  panel: { maxHeight: '60%', marginTop: -PANEL_OVERLAP, backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  pin: { width: 26, height: 26, borderRadius: 13, backgroundColor: SECTION.rust.bg, borderWidth: 4, borderColor: '#fff' },
  locate: { position: 'absolute', right: 12, bottom: MAP_CONTROLS_BOTTOM, width: 44, height: 44, borderRadius: 22, backgroundColor: HOME.ink, alignItems: 'center', justifyContent: 'center' },
  attrib: { position: 'absolute', right: 64, fontSize: 10, color: '#fff', textShadowColor: '#000', textShadowRadius: 2 },
});
