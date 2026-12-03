import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { friendlyError } from '@/features/errors';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme/tokens';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() } },
    });
    setLoading(false);
    if (error) return setError(friendlyError(error));
    // Jika "Confirm email" aktif di Supabase, session belum ada sampai email dikonfirmasi
    if (!data.session) setNeedsConfirm(true);
  };

  if (needsConfirm) {
    return (
      <Screen>
        <Card style={{ gap: space.md, marginTop: space.xxxl }}>
          <Txt variant="title">📬 Cek email kamu</Txt>
          <Txt color={colors.inkSoft}>
            Kami mengirim link konfirmasi ke {email}. Setelah dikonfirmasi, kembali ke sini dan masuk.
          </Txt>
          <Button title="Ke halaman masuk" onPress={() => router.replace('/sign-in')} />
        </Card>
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Txt variant="label">← Kembali</Txt>
        </Pressable>
        <View style={{ gap: space.xs, marginTop: space.md }}>
          <Txt variant="title">Buat akun ✨</Txt>
          <Txt color={colors.muted}>Satu akun per orang. Pasanganmu nanti daftar sendiri.</Txt>
        </View>
        <Field label="Nama panggilan" value={name} onChangeText={setName} placeholder="mis. Ayah, Bunda, Dika"
          autoComplete="name" textContentType="nickname" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
          keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="nama@email.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint="Minimal 6 karakter"
          autoComplete="new-password" textContentType="newPassword" placeholder="••••••" onSubmitEditing={submit} />
        <ErrorText>{error}</ErrorText>
        <Button title="Daftar" loading={loading} disabled={!name.trim() || !email || password.length < 6} onPress={submit} />
        <Button title="Sudah punya akun? Masuk" variant="ghost" onPress={() => router.replace('/sign-in')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
