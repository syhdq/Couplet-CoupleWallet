import {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts,
} from '@expo-google-fonts/inter';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Button, Txt } from '@/components/ui';
import { useCouple, useProfile, useRealtimeSync } from '@/features/data';
import { friendlyError, rawError } from '@/features/errors';
import { startOffline } from '@/features/offline';
import { useRecovering } from '@/features/recovery';
import { queryClient } from '@/features/queryClient';
import { Toaster } from '@/components/Toaster';
import { SessionProvider, useSession } from '@/features/session';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { colors, isLight, space } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        {isSupabaseConfigured ? <RootNavigator fontsLoaded={fontsLoaded} /> : <ConfigMissing fontsLoaded={fontsLoaded} />}
        <Toaster />
      </SessionProvider>
    </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { session, loading } = useSession();
  const profile = useProfile();
  const couple = useCouple();
  useRealtimeSync();
  // Antrean catatan offline: muat dari HP, kirim saat koneksi kembali
  useEffect(() => startOffline(), []);

  // Sedang atur ulang password: sesi sudah ada, tapi tetap di alur masuk sampai password baru tersimpan
  const recovering = useRecovering();
  const signedIn = !!session && !recovering;
  const dataReady = !signedIn || (profile.isFetched && couple.isFetched);
  const ready = fontsLoaded && !loading && dataReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const loadError = signedIn && (profile.error || couple.error);
  if (loadError) {
    return (
      <Centered>
        <Txt variant="title" style={{ textAlign: 'center' }}>Data belum bisa dimuat</Txt>
        <Txt variant="body" color={colors.inkSoft} style={{ textAlign: 'center' }}>{friendlyError(loadError)}</Txt>
        <Txt variant="caption" selectable style={{ textAlign: 'center' }}>Detail: {rawError(loadError)}</Txt>
        <Button title="Coba lagi" onPress={() => { profile.refetch(); couple.refetch(); }} />
        <Button title="Keluar" variant="ghost" onPress={() => supabase.auth.signOut()} />
      </Centered>
    );
  }

  const needsOnboarding = signedIn && (!profile.data?.display_name || !couple.data);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && needsOnboarding}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !needsOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="quick-add" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="wallet-new" />
        <Stack.Screen name="wallet/[id]" />
        <Stack.Screen name="goal-new" />
        <Stack.Screen name="goal/[id]" />
        <Stack.Screen name="bill-new" />
        <Stack.Screen name="tx/[id]" />
        <Stack.Screen name="help" />
      </Stack.Protected>
    </Stack>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.lg }}>
      {children}
    </View>
  );
}

function ConfigMissing({ fontsLoaded }: { fontsLoaded: boolean }) {
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);
  if (!fontsLoaded) return null;
  return (
    <Centered>
      <Txt variant="title" style={{ textAlign: 'center' }}>Supabase belum diatur</Txt>
      <Txt variant="body" color={colors.muted} style={{ textAlign: 'center' }}>
        Salin .env.example menjadi .env, isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_KEY, lalu jalankan ulang
        {' '}npx expo start -c
      </Txt>
    </Centered>
  );
}
