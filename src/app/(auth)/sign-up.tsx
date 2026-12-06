import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Ph } from '@/components/Icon';
import { BackButton, Button, ErrorText, Field, Screen, Txt } from '@/components/ui';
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
        <View style={{ gap: space.md, marginTop: space.xxxl }}>
          <Ph name="envelope-simple" size={48} weight="fill" color={colors.accent as string} />
          <Txt variant="display">Cek email kamu</Txt>
          <Txt color={colors.inkSoft}>
            Link konfirmasi sudah dikirim ke {email}. Buka link itu, lalu kembali ke sini untuk masuk.
          </Txt>
          <Button title="Masuk" onPress={() => router.replace('/sign-in')} style={{ marginTop: space.md }} />
        </View>
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <BackButton onPress={() => router.back()} />
        <View style={{ gap: space.xs, marginTop: space.md }}>
          <Txt variant="display">Buat akun</Txt>
          <Txt color={colors.inkSoft}>Satu akun untuk satu orang. Pasanganmu nanti daftar sendiri.</Txt>
        </View>
        <Field label="Nama panggilan" value={name} onChangeText={setName} placeholder="mis. Ayah, Bunda, Dika"
          autoComplete="name" textContentType="nickname" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
          keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="nama@email.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint="Minimal 6 karakter"
          autoComplete="new-password" textContentType="newPassword" placeholder="••••••" onSubmitEditing={submit} />
        <ErrorText>{error}</ErrorText>
        <Button title="Buat akun" loading={loading} disabled={!name.trim() || !email || password.length < 6} onPress={submit} />
        <Button title="Sudah punya akun? Masuk" variant="ghost" onPress={() => router.replace('/sign-in')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
