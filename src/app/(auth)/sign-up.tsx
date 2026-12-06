import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View, type TextInputInstance } from 'react-native';

import { Ph } from '@/components/Icon';
import { BackButton, Button, ErrorText, Field, PasswordField, Screen, Txt } from '@/components/ui';
import { friendlyError } from '@/features/errors';
import { hapticWarn } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme/tokens';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const emailRef = useRef<TextInputInstance>(null);
  const passRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  // Pesan "belum sama" baru muncul setelah kolom ulangi mulai diisi, supaya tidak menegur sebelum selesai mengetik
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = !!name.trim() && !!email && password.length >= 6 && confirm === password;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const submit = async () => {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() } },
    });
    setLoading(false);
    if (error) { hapticWarn(); return setError(friendlyError(error)); }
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
        <Field label="Username" value={name} onChangeText={setName} placeholder="mis. dika" maxLength={24}
          hint="Dilihat pasanganmu di catatan bersama. Masuk tetap pakai email."
          autoCapitalize="none" autoCorrect={false} autoComplete="off" returnKeyType="next" submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()} />
        <Field ref={emailRef} label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="nama@email.com"
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passRef.current?.focus()} />
        <PasswordField ref={passRef} label="Password" value={password} onChangeText={setPassword} hint="Minimal 6 karakter"
          autoComplete="new-password" textContentType="newPassword" placeholder="••••••"
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => confirmRef.current?.focus()} />
        <PasswordField ref={confirmRef} label="Ulangi password" value={confirm} onChangeText={setConfirm}
          error={mismatch ? 'Password belum sama' : null}
          autoComplete="new-password" textContentType="newPassword" placeholder="••••••"
          returnKeyType="done" onSubmitEditing={submit} />
        <ErrorText>{error}</ErrorText>
        <Button title="Buat akun" loading={loading} disabled={!canSubmit} onPress={submit} />
        <Button title="Sudah punya akun? Masuk" variant="ghost" onPress={() => router.replace('/sign-in')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
