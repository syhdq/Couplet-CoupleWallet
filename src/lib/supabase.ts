import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const isSupabaseConfigured = !!url && !!key;

// Hanya URL + publishable/anon key yang ada di app. Keduanya memang publik;
// keamanan data dijamin Row Level Security di database.
export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing-key', {
  auth: {
    // Di web saat SSR/prerender tidak ada window → jangan pakai AsyncStorage
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh token hanya saat app di foreground (rekomendasi Supabase untuk React Native)
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
