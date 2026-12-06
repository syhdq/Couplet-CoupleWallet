import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View, type TextInputInstance } from 'react-native';

import { Ph } from '@/components/Icon';
import { BackButton, Button, ErrorText, Field, PasswordField, Screen, Txt } from '@/components/ui';
import { friendlyError } from '@/features/errors';
import { setRecovering } from '@/features/recovery';
import { showToast } from '@/features/toast';
import { hapticSuccess, hapticWarn } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme/tokens';

const RESEND_SECONDS = 60;

/**
 * Atur ulang password tanpa tautan: kode dikirim ke email, dimasukkan di sini bersama password baru.
 * Butuh template email "Reset Password" di Supabase yang memuat {{ .Token }} (lihat README).
 */
export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const passRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  // Kode hanya bisa dipakai sekali: setelah terverifikasi, percobaan simpan berikutnya tidak memverifikasi ulang
  const verified = useRef(false);
  const [isVerified, setIsVerified] = useState(false); // cermin untuk tampilan (ref tidak boleh dibaca saat render)
  const finished = useRef(false);

  useEffect(() => () => {
    // Pergi sebelum selesai: jangan tinggalkan sesi tanpa password baru
    if (verified.current && !finished.current) void supabase.auth.signOut();
    setRecovering(false);
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const mismatch = confirm.length > 0 && confirm !== password;
  const emailOk = /\S+@\S+\.\S+/.test(email.trim());
  const canSave = code.trim().length >= 6 && password.length >= 6 && confirm === password;

  const sendCode = async () => {
    if (!emailOk || loading) return;
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setLoading(false);
    if (error) { hapticWarn(); return setError(friendlyError(error)); }
    setWait(RESEND_SECONDS);
    setStep('code');
  };

  const save = async () => {
    if (!canSave || loading) return;
    setLoading(true);
    setError(null);
    setRecovering(true); // tahan gerbang sebelum sesi dibuat
    if (!verified.current) {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
      if (error) { setLoading(false); setRecovering(false); hapticWarn(); return setError(friendlyError(error)); }
      verified.current = true;
      setIsVerified(true);
    }
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) { hapticWarn(); return setError(friendlyError(error)); }
    finished.current = true;
    hapticSuccess();
    showToast('Password baru tersimpan. Kamu sudah masuk.');
    setRecovering(false); // sesi sudah ada: gerbang di root layout memindahkan ke aplikasi
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <BackButton onPress={() => (step === 'code' && !verified.current ? setStep('email') : router.back())} />
        {step === 'email' ? (
          <>
            <View style={{ gap: space.xs, marginTop: space.md }}>
              <Txt variant="display">Lupa password?</Txt>
              <Txt color={colors.inkSoft}>Masukkan email akunmu. Kami kirim kode 6 angka untuk membuat password baru.</Txt>
            </View>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
              keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="nama@email.com"
              returnKeyType="send" onSubmitEditing={sendCode} />
            <ErrorText>{error}</ErrorText>
            <Button title="Kirim kode" loading={loading} disabled={!emailOk} onPress={sendCode} />
          </>
        ) : (
          <>
            <View style={{ gap: space.sm, marginTop: space.md }}>
              <Ph name="envelope-simple" size={40} weight="fill" color={colors.accent as string} />
              <Txt variant="display">Cek email kamu</Txt>
              <Txt color={colors.inkSoft}>
                Jika {email.trim()} terdaftar, kode sudah dikirim. Kalau belum masuk, cek juga folder spam.
              </Txt>
            </View>
            <Field label="Kode dari email" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, ''))} placeholder="123456"
              keyboardType="number-pad" maxLength={8} autoComplete="one-time-code" textContentType="oneTimeCode"
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passRef.current?.focus()} />
            <PasswordField ref={passRef} label="Password baru" value={password} onChangeText={setPassword} hint="Minimal 6 karakter"
              autoComplete="new-password" textContentType="newPassword" placeholder="••••••"
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => confirmRef.current?.focus()} />
            <PasswordField ref={confirmRef} label="Ulangi password baru" value={confirm} onChangeText={setConfirm}
              error={mismatch ? 'Password belum sama' : null} autoComplete="new-password" textContentType="newPassword"
              placeholder="••••••" returnKeyType="done" onSubmitEditing={save} />
            <ErrorText>{error}</ErrorText>
            <Button title="Simpan password baru" loading={loading} disabled={!canSave} onPress={save} />
            <Button title={wait > 0 ? `Kirim ulang kode (${wait}d)` : 'Kirim ulang kode'} variant="ghost"
              disabled={wait > 0 || loading || isVerified} onPress={sendCode} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
