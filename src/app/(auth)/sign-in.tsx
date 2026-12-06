import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View, type TextInputInstance } from 'react-native';

import { LogoMark } from '@/components/Logo';
import { PressScale } from '@/components/PressScale';
import { BackButton, Button, ErrorText, Field, PasswordField, Screen, Txt } from '@/components/ui';
import { friendlyError } from '@/features/errors';
import { hapticWarn } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme/tokens';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (!email.trim() || !password || loading) return;
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) { hapticWarn(); setError(friendlyError(error)); }
    // Sukses → gerbang di root layout otomatis pindah layar
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <BackButton onPress={() => router.back()} />
        <View style={{ gap: space.xs, marginTop: space.md }}>
          <LogoMark size={52} />
          <Txt variant="display" style={{ marginTop: space.sm }}>Masuk lagi</Txt>
          <Txt color={colors.inkSoft}>Catatan kalian sudah menunggu.</Txt>
        </View>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="nama@email.com"
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passRef.current?.focus()} />
        <PasswordField ref={passRef} label="Password" value={password} onChangeText={setPassword}
          autoComplete="current-password" textContentType="password" placeholder="••••••"
          returnKeyType="done" onSubmitEditing={submit} />
        <PressScale onPress={() => router.push('/forgot-password')} accessibilityRole="link" hitSlop={8} dim={0.7}
          style={{ alignSelf: 'flex-end', marginTop: -space.xs }}>
          <Txt variant="label" color={colors.accent}>Lupa password?</Txt>
        </PressScale>
        <ErrorText>{error}</ErrorText>
        <Button title="Masuk" loading={loading} disabled={!email || !password} onPress={submit} />
        <Button title="Belum punya akun? Buat akun" variant="ghost" onPress={() => router.replace('/sign-up')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
