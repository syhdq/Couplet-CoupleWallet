import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { Ph } from '@/components/Icon';
import { BackButton, Button, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { useCreateCouple, useJoinCouple } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { colors, fonts, radius, space } from '@/theme/tokens';

export default function PairStep() {
  const create = useCreateCouple();
  const join = useJoinCouple();
  const [mode, setMode] = useState<'choose' | 'join'>('choose');
  const [code, setCode] = useState('');

  const error = create.error ?? join.error;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <BackButton onPress={() => (mode === 'join' ? setMode('choose') : router.back())} />
        <View style={{ gap: space.xs }}>
          <Txt variant="caption">Langkah 2 dari 2</Txt>
          <Txt variant="display">Hubungkan dengan pasangan</Txt>
          <Txt color={colors.inkSoft}>
            Cukup satu orang yang membuat dompet bersama. Pasangannya bergabung dengan kode undangan.
          </Txt>
        </View>

        {mode === 'choose' ? (
          <View style={{ gap: space.md }}>
            <View style={[styles.option, { backgroundColor: colors.sharedSoft }]}>
              <Ph name="house-line" size={36} weight="fill" color={colors.sharedDeep} />
              <Txt variant="subtitle" color={colors.sharedDeep}>Saya yang buat</Txt>
              <Txt variant="body" color={colors.inkSoft} style={{ fontSize: 14, lineHeight: 20 }}>
                Kamu dapat kode 6 huruf untuk dikirim ke pasangan, dan sudah bisa mencatat sambil menunggu.
              </Txt>
              <Button title="Buat dompet bersama" loading={create.isPending}
                onPress={() => create.mutate()} style={{ marginTop: space.sm }} />
            </View>
            <View style={[styles.option, { backgroundColor: colors.surface }]}>
              <Ph name="key" size={36} weight="fill" color={colors.inkSoft} />
              <Txt variant="subtitle">Pasangan sudah kirim kode</Txt>
              <Txt variant="body" color={colors.inkSoft} style={{ fontSize: 14, lineHeight: 20 }}>
                Masukkan kode undangan yang dikirim pasanganmu.
              </Txt>
              <Button title="Masukkan kode" variant="secondary" onPress={() => setMode('join')} style={{ marginTop: space.sm }} />
            </View>
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            <Field
              label="Kode undangan"
              value={code}
              onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="ABC234"
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
              maxLength={6}
              style={{ fontFamily: fonts.displayHeavy, fontSize: 30, letterSpacing: 10, height: 72, color: colors.sharedDeep, textAlign: 'center' }}
              onSubmitEditing={() => code.length === 6 && join.mutate(code)}
            />
            <Button title="Gabung dompet bersama" loading={join.isPending} disabled={code.length !== 6}
              onPress={() => join.mutate(code)} />
          </View>
        )}
        <ErrorText>{error ? friendlyError(error) : null}</ErrorText>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  option: { gap: space.xs, padding: space.xl, borderRadius: radius.xl },
});
