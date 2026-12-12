import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { Text } from './AppText';
import { useSection } from './section';
import { F, HOME } from './theme';
import { DEFINITIONS, type Definition, type DefinitionKey } from '@/lib/definitions';

/** Libellé touchable (suivi d'un ⓘ) qui ouvre la définition de la caractéristique. */
export function InfoLabel({ k, def, label, style }: { k?: DefinitionKey; def?: Definition; label?: string; style?: StyleProp<TextStyle> }) {
  const [open, setOpen] = useState(false);
  const { bg } = useSection();
  const d = def ?? DEFINITIONS[k!];
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Définition : ${d.title}`} hitSlop={6}>
        <Text style={style}>
          {label ?? d.title} <Text style={[s.icon, { color: bg }]}>ⓘ</Text>
        </Text>
      </Pressable>
      <DefinitionModal def={d} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function DefinitionModal({ def: d, visible, onClose }: { def: Definition; visible: boolean; onClose: () => void }) {
  const { bg, text } = useSection();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Fermer la définition">
        {/* Le panneau arrête le toucher : seul le fond ferme la fenêtre. */}
        <Pressable style={s.sheet} onPress={() => {}} accessible={false}>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            <Text style={s.title} accessibilityRole="header">
              {d.title}
            </Text>
            {d.what.map((p) => (
              <Text key={p} style={s.body}>
                {p}
              </Text>
            ))}
            <Text style={s.sub}>Dans Guildes</Text>
            {d.inGuildes.map((p) => (
              <Text key={p} style={s.body}>
                {p}
              </Text>
            ))}
            {d.sources?.length ? (
              <>
                <Text style={s.sub}>Sources</Text>
                {d.sources.map((src) => (
                  <Pressable key={src.url} onPress={() => Linking.openURL(src.url)} accessibilityRole="link">
                    <Text style={[s.source, { color: bg }]}>{src.label}</Text>
                  </Pressable>
                ))}
              </>
            ) : null}
          </ScrollView>
          <Pressable onPress={onClose} accessibilityRole="button" style={[s.close, { backgroundColor: bg }]}>
            <Text style={[s.closeText, { color: text }]}>Fermer</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  icon: { fontSize: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,24,20,0.45)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, gap: 16, maxHeight: '80%', width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { fontFamily: F.bold, fontSize: 20, color: HOME.ink },
  sub: { fontFamily: F.bold, fontSize: 15, color: HOME.ink, marginTop: 6 },
  body: { fontFamily: F.medium, fontSize: 15, lineHeight: 22, color: HOME.ink },
  source: { fontFamily: F.semibold, fontSize: 14, lineHeight: 20, textDecorationLine: 'underline' },
  close: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: F.bold, fontSize: 16 },
});
