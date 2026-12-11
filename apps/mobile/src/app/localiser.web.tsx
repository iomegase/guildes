import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { CadastreToggle, MAP_CONTROLS_BOTTOM, MapSearch, PANEL_OVERLAP, SitePanel, StickyCta } from '@/components/Localiser';
import { FRANCE_VIEW, WebTileMap, type MapView } from '@/components/WebTileMap';
import { IGN_ATTRIBUTION } from '@/lib/env';
import { useLocaliser } from '@/lib/localiser';
import { useApp } from '@/lib/store';

/** Hauteur de la barre d'action fixée en bas (sans la zone de sécurité). */
const CTA_HEIGHT = 82;

export default function Localiser() {
  const insets = useSafeAreaInsets();
  const initial = useApp.getState().site; // terrain déjà enregistré : la carte s'ouvre dessus
  const [view, setView] = useState<MapView>(initial ? { lon: initial.lon, lat: initial.lat, zoom: 17 } : FRANCE_VIEW);
  const [cadastre, setCadastre] = useState(true);
  const loc = useLocaliser((lon, lat) => setView((v) => ({ lon, lat, zoom: Math.max(v.zoom, 17) })));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#FFFFFF' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.map}>
        <WebTileMap
          view={view}
          onViewChange={setView}
          point={loc.point}
          onPick={(lon, lat) => {
            loc.clearResults();
            loc.analyse(lon, lat);
          }}
          cadastre={cadastre}
          parcel={loc.parcel?.geometry}
          onLocate={loc.locate}
          controlsBottom={MAP_CONTROLS_BOTTOM}
        />
        <MapSearch onSearch={loc.search} results={loc.results} onPick={loc.pick} />
        <CadastreToggle on={cadastre} onChange={setCadastre} />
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
  attrib: { position: 'absolute', right: 64, fontSize: 10, color: '#fff', textShadowColor: '#000', textShadowRadius: 2 },
});
