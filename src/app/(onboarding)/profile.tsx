import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EmojiPicker } from '@/components/EmojiPicker';
import { Avatar, Button, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { useCouple, useProfile, useUpdateProfile } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme/tokens';

export default function ProfileStep() {
  const profile = useProfile();
  const couple = useCouple();
  const update = useUpdateProfile();
  // Profil sudah dimuat oleh gerbang di root layout sebelum layar ini tampil
  const [name, setName] = useState(() => profile.data?.display_name ?? '');
  const [emoji, setEmoji] = useState(() => profile.data?.avatar_emoji ?? '🙂');

  const next = () =>
    update.mutate(
      { display_name: name.trim(), avatar_emoji: emoji },
      { onSuccess: () => { if (!couple.data) router.push('/pair'); } },
    );

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Txt variant="caption">Langkah 1 dari 2</Txt>
        <Txt variant="display">Kenalan dulu</Txt>
        <Txt color={colors.inkSoft}>Nama dan avatar ini muncul di setiap catatan bersama yang kamu buat.</Txt>
      </View>

      <View style={{ alignItems: 'center', gap: space.sm, marginVertical: space.md }}>
        <Avatar emoji={emoji} size={96} bg={colors.kunyitSoft} ring={colors.surface} />
        <Txt variant="subtitle">{name.trim() || 'Nama kamu'}</Txt>
      </View>

      <Field label="Nama panggilan" value={name} onChangeText={setName} placeholder="mis. Ayah, Bunda" />
      <Txt variant="label">Pilih avatar</Txt>
      <EmojiPicker value={emoji} onChange={setEmoji} />
      <ErrorText>{update.error ? friendlyError(update.error) : null}</ErrorText>
      <Button title="Lanjut" loading={update.isPending} disabled={!name.trim()} onPress={next} />
      <Button title="Keluar" variant="ghost" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
