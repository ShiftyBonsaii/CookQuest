import {
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Oswald_500Medium, Oswald_600SemiBold } from '@expo-google-fonts/oswald';
import { Poppins_300Light, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold } from '@expo-google-fonts/poppins';
import { PixelifySans_400Regular, PixelifySans_500Medium, PixelifySans_600SemiBold, PixelifySans_700Bold } from '@expo-google-fonts/pixelify-sans';
import { Righteous_400Regular } from '@expo-google-fonts/righteous';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { StoreProvider, useStore } from '../lib/store';
import { ThemeProvider, useTheme } from '../lib/theme';
import { HealthSync } from '../components/HealthSync';
import { Reminders } from '../components/Reminders';
import { setHaptics } from '../components/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** When another app shares a link or text to us, open "Add a recipe" with it. */
function ShareHandler() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const { ready } = useStore();
  useEffect(() => {
    if (!ready || !hasShareIntent) return;
    const text = shareIntent.webUrl || shareIntent.text || '';
    resetShareIntent();
    if (text) router.push({ pathname: '/add', params: { shared: text } });
  }, [ready, hasShareIntent, shareIntent, resetShareIntent]);
  return null;
}

function AppStack() {
  const t = useTheme();
  const { ready, prefs } = useStore();
  useEffect(() => setHaptics(prefs.haptics !== false), [prefs.haptics]);
  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().catch(() => {});
    // First launch: show the welcome introduction.
    if (!prefs.seenIntro) setTimeout(() => router.push('/welcome'), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  if (!ready) return null;
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {Platform.OS !== 'web' ? <ShareHandler /> : null}
      <HealthSync />
      <Reminders />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add" />
        <Stack.Screen name="review" />
        <Stack.Screen name="recipe/[id]" />
        <Stack.Screen name="cook/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="account" />
        <Stack.Screen name="product" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="goal" />
        <Stack.Screen name="workout" />
        <Stack.Screen name="about" />
        <Stack.Screen name="eat-out" />
        <Stack.Screen name="shop" />
        <Stack.Screen name="levels" />
        <Stack.Screen name="quests" />
        <Stack.Screen name="plan" />
        <Stack.Screen name="plan-pick" />
        <Stack.Screen name="family" />
        <Stack.Screen name="side" />
        <Stack.Screen name="r/[code]" />
        <Stack.Screen name="recap" options={{ gestureEnabled: false }} />
        <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
    PixelifySans_400Regular,
    PixelifySans_500Medium,
    PixelifySans_600SemiBold,
    PixelifySans_700Bold,
    Righteous_400Regular,
    Poppins_300Light,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Oswald_500Medium,
    Oswald_600SemiBold,
  });
  if (!fontsLoaded) return null;
  const app = (
    <StoreProvider>
      <ThemeProvider>
        <AppStack />
      </ThemeProvider>
    </StoreProvider>
  );
  return (
    <SafeAreaProvider>
      {Platform.OS === 'web' ? app : <ShareIntentProvider>{app}</ShareIntentProvider>}
    </SafeAreaProvider>
  );
}
