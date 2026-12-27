import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { Alert, useColorScheme } from 'react-native';

import { Intro, ToastHost } from '@/components/intro';

import { MenuHost } from '@/components/menu';
import { WeighIn } from '@/components/weigh-in';
import { Tutorial } from '@/components/tutorial';
import { useTheme } from '@/hooks/use-theme';
import { onNotificationTap } from '@/lib/notify';
import { loadProblem } from '@/lib/store';

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  // Tapping the post-workout recap opens that day's results.
  useEffect(() => onNotificationTap((d) => typeof d.wid === 'string' && router.push({ pathname: '/results/[id]', params: { id: d.wid } })), []);
  useEffect(() => { if (loadProblem) Alert.alert('Problema con tus datos', loadProblem); }, []);
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.accent, background: c.background, card: c.card } }}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false, headerStyle: { backgroundColor: c.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="workout/[id]" options={{ title: '' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
        <Stack.Screen name="routine/[id]" options={{ title: 'Rutina' }} />
        <Stack.Screen name="new-routine" options={{ title: 'Nueva rutina', presentation: 'modal' }} />
        <Stack.Screen name="ask" options={{ title: 'Tu entrenador' }} />
        <Stack.Screen name="picker" options={{ title: 'Ejercicios', presentation: 'modal' }} />
        <Stack.Screen name="new-exercise" options={{ title: 'Nuevo ejercicio', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Ajustes' }} />
        <Stack.Screen name="start" options={{ title: 'Nuevo entrenamiento', presentation: 'modal' }} />
        <Stack.Screen name="results/[id]" options={{ title: '', presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
      </Stack>
      <WeighIn />
      <Tutorial />
      <MenuHost />
      <ToastHost />
      <Intro />
    </ThemeProvider>
  );
}
