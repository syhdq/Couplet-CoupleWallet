import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { useCreateCouple, useJoinCouple } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { colors, fonts, space } from '@/theme/tokens';

export default function PairStep() {
  const create = useCreateCouple();
  const join = useJoinCouple();
  const [mode, setMode] = useState<'choose' | 'join'>('choose');
  const [code, setCode] = useState('');

  const error = create.error ?? join.error;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Pressable onPress={() => (mode === 'join' ? setMode('choose') : router.back())} hitSlop={12}>
          <Txt variant="label">← Kembali</Txt>
        </Pressable>
        <Txt variant="caption">Langkah 2 dari 2</Txt>
        <Txt variant="title">Hubungkan dengan pasangan 💑</Txt>
        <Txt color={colors.muted}>
          Cukup satu orang yang membuat workspace. Yang lain bergabung pakai kode undangan.
        </Txt>

        {mode === 'choose' ? (
          <View style={{ gap: space.md }}>
            <Card style={{ gap: space.sm }}>
              <Text style={{ fontSize: 30 }}>🏡</Text>
              <Txt variant="heading">Saya yang buat</Txt>
              <Txt variant="caption" style={{ fontSize: 13 }}>
                Kamu akan dapat kode 6 huruf untuk dikirim ke pasangan. Kamu sudah bisa mulai mencatat sambil menunggu.
              </Txt>
              <Button title="Buat Couple Workspace" color={colors.shared} loading={create.isPending}
                onPress={() => create.mutate()} />
            </Card>
            <Card style={{ gap: space.sm }}>
              <Text style={{ fontSize: 30 }}>🔑</Text>
              <Txt variant="heading">Pasangan sudah kirim kode</Txt>
              <Txt variant="caption" style={{ fontSize: 13 }}>Masukkan kode undangan dari pasanganmu.</Txt>
              <Button title="Masukkan kode" variant="secondary" onPress={() => setMode('join')} />
            </Card>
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
              style={{ fontFamily: fonts.extrabold, fontSize: 28, letterSpacing: 8, height: 68, textAlign: 'center' }}
              onSubmitEditing={() => code.length === 6 && join.mutate(code)}
            />
            <Button title="Gabung" color={colors.shared} loading={join.isPending} disabled={code.length !== 6}
              onPress={() => join.mutate(code)} />
          </View>
        )}
        <ErrorText>{error ? friendlyError(error) : null}</ErrorText>
      </Screen>
    </KeyboardAvoidingView>
  );
}
