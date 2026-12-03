import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { Button, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { friendlyError } from '@/features/errors';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme/tokens';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) setError(friendlyError(error));
    // Sukses → gerbang di root layout otomatis pindah layar
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Txt variant="label">← Kembali</Txt>
        </Pressable>
        <View style={{ gap: space.xs, marginTop: space.md }}>
          <Txt variant="title">Selamat datang lagi 👋</Txt>
          <Txt color={colors.muted}>Masuk untuk lanjut mencatat.</Txt>
        </View>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
          keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="nama@email.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
          autoComplete="current-password" textContentType="password" placeholder="••••••" onSubmitEditing={submit} />
        <ErrorText>{error}</ErrorText>
        <Button title="Masuk" loading={loading} disabled={!email || !password} onPress={submit} />
        <Button title="Belum punya akun? Daftar" variant="ghost" onPress={() => router.replace('/sign-up')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
