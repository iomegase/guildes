import { Fragment } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from '@/components/AppText';
import { useSection } from '@/components/section';
import { F, HOME } from '@/components/theme';
import { BigButton, Screen } from '@/components/ui';
import { parseInline, type Block } from '@/lib/markdown';
import { ARTICLE_BY_SLUG, ARTICLES, THEME_LABEL } from '@/lib/savoir';

export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const a = ARTICLE_BY_SLUG.get(String(slug));
  if (!a) {
    return (
      <Screen hero={{ title: 'Article', light: 'introuvable' }}>
        <BigButton title="Voir tous les articles" onPress={() => router.replace('/savoir')} />
      </Screen>
    );
  }
  const next = ARTICLES[(ARTICLES.indexOf(a) + 1) % ARTICLES.length];
  return (
    <Screen hero={{ title: a.title, lead: `${THEME_LABEL[a.theme]} · ${a.minutes} min de lecture` }}>
      {a.blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
      <BigButton title={`Article suivant : ${next.short}`} onPress={() => router.replace(`/article/${next.slug}`)} style={{ marginTop: 12 }} />
    </Screen>
  );
}

/** Texte en ligne : gras, italique, liens ouverts dans le navigateur, appels de source discrets. */
function Rich({ text, style }: { text: string; style?: object }) {
  const { bg } = useSection();
  return (
    <Text style={style}>
      {parseInline(text).map((x, i) =>
        x.t === 'b' ? (
          <Text key={i} style={{ fontFamily: F.bold }}>
            {x.text}
          </Text>
        ) : x.t === 'i' ? (
          <Text key={i} style={{ fontStyle: 'italic' }}>
            {x.text}
          </Text>
        ) : x.t === 'link' ? (
          <Text key={i} style={{ color: bg, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(x.url)} accessibilityRole="link">
            {x.text}
          </Text>
        ) : x.t === 'ref' ? (
          <Text key={i} style={s.ref} accessibilityLabel={`source ${x.n}`}>
            [{x.n}]
          </Text>
        ) : (
          <Fragment key={i}>{x.text}</Fragment>
        ),
      )}
    </Text>
  );
}

function BlockView({ b }: { b: Block }) {
  const { bg } = useSection();
  switch (b.kind) {
    case 'h2':
      return (
        <Text style={s.h2} accessibilityRole="header">
          {b.text}
        </Text>
      );
    case 'lead':
      return (
        <View style={[s.leadBox, { borderLeftColor: bg }]}>
          <Rich text={b.text} style={s.lead} />
        </View>
      );
    case 'quote':
      return (
        <View style={[s.quote, { backgroundColor: bg + '14', borderColor: bg + '55' }]}>
          <Rich text={b.text} style={s.body} />
        </View>
      );
    case 'ol':
    case 'ul':
      return (
        <View style={{ gap: 8 }}>
          {b.items.map((it, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={[s.bullet, { color: bg }]}>{b.kind === 'ol' ? `${i + 1}.` : '•'}</Text>
              <Rich text={it} style={[s.body, { flex: 1 }]} />
            </View>
          ))}
        </View>
      );
    case 'table':
      return b.head[0] === '#' ? <Sources b={b} /> : <Table b={b} />;
    default:
      return <Rich text={b.text} style={s.body} />;
  }
}

/** Tableau lu sur téléphone : une carte par ligne, la première colonne en titre, les autres en « en-tête : valeur ». */
function Table({ b }: { b: Extract<Block, { kind: 'table' }> }) {
  const { bg } = useSection();
  return (
    <View style={{ gap: 8 }}>
      {b.rows.map((r, i) => (
        <View key={i} style={s.row}>
          <Rich text={r[0]} style={s.rowTitle} />
          {r.slice(1).map((c, j) =>
            c ? (
              <Text key={j} style={s.cell}>
                <Text style={[s.cellHead, { color: bg }]}>{b.head[j + 1]} : </Text>
                <Rich text={c} style={s.cell} />
              </Text>
            ) : null,
          )}
        </View>
      ))}
    </View>
  );
}

function Sources({ b }: { b: Extract<Block, { kind: 'table' }> }) {
  return (
    <View style={{ gap: 10 }}>
      {b.rows.map(([n, ref, nature, seen]) => (
        <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
          <Text style={s.srcN}>{n}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Rich text={ref} style={s.srcRef} />
            <Text style={s.srcMeta}>
              {nature} · consulté : {seen?.toLowerCase()}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  h2: { fontFamily: F.bold, fontSize: 21, lineHeight: 26, color: HOME.ink, marginTop: 18 },
  leadBox: { borderLeftWidth: 4, paddingLeft: 14, paddingVertical: 2 },
  lead: { fontFamily: F.semibold, fontSize: 18, lineHeight: 27, color: HOME.inkSoft },
  body: { fontFamily: F.medium, fontSize: 16.5, lineHeight: 26, color: HOME.ink },
  quote: { borderRadius: 16, borderWidth: 1, padding: 16 },
  bullet: { fontFamily: F.bold, fontSize: 16.5, lineHeight: 26, minWidth: 18 },
  ref: { fontFamily: F.semibold, fontSize: 12, color: HOME.muted },
  row: { backgroundColor: HOME.cardBg, borderRadius: 14, padding: 14, gap: 4 },
  rowTitle: { fontFamily: F.bold, fontSize: 15.5, lineHeight: 21, color: HOME.ink },
  cell: { fontFamily: F.medium, fontSize: 14.5, lineHeight: 21, color: HOME.inkSoft },
  cellHead: { fontFamily: F.semibold },
  srcN: { fontFamily: F.bold, fontSize: 14, color: HOME.muted, minWidth: 20, lineHeight: 20 },
  srcRef: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: HOME.ink },
  srcMeta: { fontFamily: F.medium, fontSize: 12.5, color: HOME.muted },
});
