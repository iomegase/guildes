import { router, Stack } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { C } from '@/components/ui';

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.primary,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: C.bg },
          // Retour à l'accueil depuis n'importe quel écran, même ouvert directement (lien, rechargement web).
          headerRight: route.name === 'index' ? undefined : () => <HomeButton />,
        })}
      >
        <Stack.Screen name="index" options={{ title: 'Guildes' }} />
        <Stack.Screen name="localiser" options={{ title: '1 · Localiser' }} />
        <Stack.Screen name="sol" options={{ title: '2 · Sol' }} />
        <Stack.Screen name="plantes" options={{ title: '3 · Plantes adaptées' }} />
        <Stack.Screen name="pivot" options={{ title: 'Guilde autour d’une plante' }} />
        <Stack.Screen name="composer" options={{ title: 'Composer la guilde' }} />
        <Stack.Screen name="guildes" options={{ title: 'Mes guildes' }} />
        <Stack.Screen name="fournisseurs" options={{ title: 'Où acheter' }} />
        <Stack.Screen name="conseils" options={{ title: 'Conseils' }} />
        <Stack.Screen name="autonomie" options={{ title: 'Autonomie alimentaire' }} />
        <Stack.Screen name="catalogue" options={{ title: 'Catalogue des plantes' }} />
        <Stack.Screen name="plante/[id]" options={{ title: 'Fiche plante' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

function HomeButton() {
  return (
    <Pressable onPress={() => router.dismissTo('/')} accessibilityRole="button" accessibilityLabel="Accueil" hitSlop={12} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
      <Text style={{ fontSize: 22 }}>🏠</Text>
    </Pressable>
  );
}
