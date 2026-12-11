import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Text } from '@/components/AppText';
import { useSection } from '@/components/section';
import { F, HOME, SHADOW } from '@/components/theme';
import { Muted, Screen } from '@/components/ui';
import { ARTICLES, THEME_LABEL, type Theme } from '@/lib/savoir';

const THEMES = Object.keys(THEME_LABEL) as Theme[];

export default function Savoir() {
  const { bg } = useSection();
  return (
    <Screen>
      {THEMES.map((t) => (
        <View key={t} style={{ gap: 12, marginBottom: 8 }}>
          <Text style={s.theme} accessibilityRole="header">
            {THEME_LABEL[t]}
          </Text>
          {ARTICLES.filter((a) => a.theme === t).map((a) => (
            <Pressable
              key={a.slug}
              onPress={() => router.push(`/article/${a.slug}`)}
              accessibilityRole="button"
              accessibilityLabel={`${a.title}. ${a.minutes} minutes de lecture, ${a.sources.length} sources.`}
              style={({ pressed }) => [s.card, pressed && { opacity: 0.75 }]}
            >
              <View style={[s.edge, { backgroundColor: bg }]} />
              <View style={{ flex: 1, padding: 16, gap: 6 }}>
                <Text style={s.title}>{a.title}</Text>
                <Text style={s.lead} numberOfLines={3}>
                  {a.lead}
                </Text>
                <Text style={s.meta}>
                  {a.minutes} min de lecture · {a.sources.length} source{a.sources.length > 1 ? 's' : ''}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ))}
      <Muted>
        Chaque article indique, pour chaque source, ce qui a réellement été lu : page entière, résumé ou extrait. Ce qui n’a pas pu être vérifié est signalé
        comme tel. À venir : la syntropie, la taille des fruitiers, le lombricompost.
      </Muted>
    </Screen>
  );
}

const s = StyleSheet.create({
  theme: { fontFamily: F.bold, fontSize: 20, color: HOME.ink, marginTop: 8 },
  card: { flexDirection: 'row', backgroundColor: HOME.cardBg, borderRadius: 18, overflow: 'hidden', ...SHADOW.tile },
  edge: { width: 6 },
  title: { fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: HOME.ink },
  lead: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.inkSoft },
  meta: { fontFamily: F.semibold, fontSize: 12, color: HOME.muted, marginTop: 2 },
});
