import { Urbanist_400Regular, Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_800ExtraBold, useFonts } from '@expo-google-fonts/urbanist';
import { router, Stack } from 'expo-router';
import { ChevronLeft, House } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { sectionOf } from '@/components/section';
import { F, HOME, SECTION } from '@/components/theme';
import { StepBar } from '@/components/Localiser';
import { useAttachOrphanBeds } from '@/lib/garden';

export default function Layout() {
  // Sans attendre la police : le texte s'affiche aussitôt (police système), puis passe en Urbanist.
  useFonts({ Urbanist_400Regular, Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_800ExtraBold });
  // Potager hors guilde : rattaché aux guildes dès qu'il en existe une.
  useAttachOrphanBeds();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack
        screenOptions={({ route }) => {
          // En-tête à la couleur de la section ; le titre est dans le bloc couleur de l'écran (sauf la carte).
          // Localiser : en-tête blanc avec les étapes du parcours (la carte prend la couleur).
          const steps = route.name === 'localiser';
          const { bg, text } = steps ? { bg: '#FFFFFF', text: HOME.ink } : SECTION[sectionOf(route.name).color];
          return {
            headerStyle: { backgroundColor: bg },
            headerShadowVisible: false,
            headerTintColor: text,
            headerTitleStyle: { fontFamily: F.bold, fontSize: 18 },
            headerTitleAlign: 'center',
            headerTitle: steps ? () => <StepBar current={1} /> : () => null,
            contentStyle: { backgroundColor: '#FFFFFF' },
            // Retour et Accueil sur chaque écran, même ouvert directement (lien, rechargement web) : pas d'historique.
            headerLeft: route.name === 'index' ? undefined : () => <BackButton color={text} />,
            headerRight: route.name === 'index' ? undefined : () => <HomeButton color={text} />,
          };
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Guildes', headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }} />
        <Stack.Screen name="localiser" options={{ title: '1 · Localiser' }} />
        <Stack.Screen name="sol" options={{ title: '2 · Sol' }} />
        <Stack.Screen name="plantes" options={{ title: '3 · Plantes adaptées' }} />
        <Stack.Screen name="pivot" options={{ title: 'Guilde autour d’une plante' }} />
        <Stack.Screen name="composer" options={{ title: 'Composer la guilde' }} />
        <Stack.Screen name="mes-guildes" options={{ title: 'Mes guildes' }} />
        <Stack.Screen name="fournisseurs" options={{ title: 'Où acheter' }} />
        <Stack.Screen name="conseils" options={{ title: 'Conseils' }} />
        <Stack.Screen name="autonomie" options={{ title: 'Autonomie alimentaire' }} />
        <Stack.Screen name="catalogue" options={{ title: 'Catalogue des plantes' }} />
        <Stack.Screen name="soins" options={{ title: 'Jardin de soins' }} />
        <Stack.Screen name="pharmacopee" options={{ title: 'Pharmacopée' }} />
        <Stack.Screen name="plante/[id]" options={{ title: 'Fiche plante' }} />
        <Stack.Screen name="savoir" options={{ title: 'Savoir' }} />
        <Stack.Screen name="article/[slug]" options={{ title: 'Article' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

const headerBtn = { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14 } as const;

function BackButton({ color }: { color: string }) {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.dismissTo('/'))}
      accessibilityRole="button"
      accessibilityLabel="Retour"
      style={({ pressed }) => [headerBtn, pressed && { opacity: 0.5 }]}
    >
      <ChevronLeft size={26} color={color} strokeWidth={2} />
    </Pressable>
  );
}

function HomeButton({ color }: { color: string }) {
  return (
    <Pressable
      onPress={() => router.dismissTo('/')}
      accessibilityRole="button"
      accessibilityLabel="Accueil"
      style={({ pressed }) => [headerBtn, pressed && { opacity: 0.5 }]}
    >
      <House size={22} color={color} strokeWidth={1.8} />
    </Pressable>
  );
}
