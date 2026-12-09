import { createContext, useContext } from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { C, F } from './theme';

/** Graisse demandée → fichier de police Urbanist (iOS/Android ne synthétisent pas les graisses d'une police chargée). */
export function familyFor(weight: TextStyle['fontWeight']): string {
  const w = Number(weight === 'bold' ? 700 : weight === 'normal' || weight == null ? 400 : weight);
  return w >= 700 ? F.bold : w >= 600 ? F.semibold : w >= 500 ? F.medium : F.regular;
}

const Nested = createContext(false);

/**
 * Texte de l'app en Urbanist : remplace le Text de react-native partout. Les styles existants (fontWeight) restent
 * valables : la graisse choisit la police ; une fontFamily explicite garde la main. Un texte imbriqué sans graisse
 * propre hérite de son parent (un mot en gras dans une phrase).
 */
export function Text({ style, children, ...props }: TextProps) {
  const nested = useContext(Nested);
  const flat = StyleSheet.flatten(style) ?? {};
  const own = flat.fontFamily ?? (flat.fontWeight != null ? familyFor(flat.fontWeight) : undefined);
  const fontFamily = own ?? (nested ? undefined : F.medium);
  const base = nested ? flat : { color: C.text, ...flat };
  return (
    <RNText {...props} style={[base, fontFamily ? { fontFamily, fontWeight: undefined } : null]}>
      <Nested.Provider value>{children}</Nested.Provider>
    </RNText>
  );
}
