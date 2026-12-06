import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Glyph } from '@/components/Icon';
import { EmojiPicker } from '@/components/EmojiPicker';
import { BackButton, Button, ErrorText, Field, MoneyField, Pills, Screen, Txt } from '@/components/ui';
import { useCouple, useCreateGoal } from '@/features/data';
import { friendlyError, isRetryable } from '@/features/errors';
import type { WalletType } from '@/features/types';
import { fromYmd, monthlyNeeded, toYmd } from '@/lib/bills';
import { monthLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { colors, radius, space } from '@/theme/tokens';

const PRESETS = [
  { name: 'Dana darurat', emoji: '🛟' },
  { name: 'Liburan', emoji: '✈️' },
  { name: 'DP rumah', emoji: '🏡' },
  { name: 'Kendaraan', emoji: '🛵' },
  { name: 'Gadget', emoji: '📱' },
  { name: 'Pendidikan anak', emoji: '🎓' },
  { name: 'Anniversary', emoji: '💍' },
];
const EMOJIS = ['🎯', '🛟', '✈️', '🏡', '🛵', '🚗', '📱', '💻', '🎓', '💍', '👶', '🕋', '🏖️', '🎁'];
type Deadline = 'none' | '3' | '6' | '12' | '24';

export default function NewGoal() {
  const couple = useCouple();
  const create = useCreateGoal();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🎯');
  const [target, setTarget] = useState(0);
  const [deadline, setDeadline] = useState<Deadline>('12');
  const [type, setType] = useState<WalletType>('shared');

  // Tenggat = awal bulan, N bulan dari sekarang (dihitung saat render, bukan saat simpan → konsisten dengan teks)
  const [now] = useState(() => new Date());
  const targetDate = deadline === 'none' ? null : toYmd(new Date(now.getFullYear(), now.getMonth() + Number(deadline), 1));
  const perMonth = monthlyNeeded(target, 0, targetDate, now);

  const [tried, setTried] = useState(false);
  const missingName = !name.trim();
  const missingTarget = target <= 0;
  const submit = () => {
    setTried(true);
    if (missingName || missingTarget) return;
    create.mutate(
      { type, coupleId: couple.data?.coupleId ?? null, name: name.trim(), emoji, target, targetDate },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="title">Target tabungan</Txt>
      </View>

      <View style={{ gap: space.sm }}>
        <Field label="Untuk apa" value={name} onChangeText={setName} maxLength={40} placeholder="mis. Liburan ke Bali" />
        {tried && missingName ? <Txt variant="caption" color={colors.danger}>Tulis dulu untuk apa tabungannya.</Txt> : null}
        <View style={styles.wrap}>
          {PRESETS.map((p) => (
            <Pressable key={p.name} onPress={() => { setName(p.name); setEmoji(p.emoji); }}
              style={[styles.chip, name === p.name && styles.chipOn]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Glyph value={p.emoji} size={15} color={name === p.name ? colors.selectedInk : colors.inkSoft} />
                <Txt variant="caption" color={name === p.name ? colors.selectedInk : colors.inkSoft}>{p.name}</Txt>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      <EmojiPicker value={emoji} onChange={setEmoji} emojis={EMOJIS} size={44} />

      <MoneyField label="Target" value={target} onChange={setTarget} />
      {tried && missingTarget ? <Txt variant="caption" color={colors.danger}>Isi target nominalnya dulu.</Txt> : null}

      <View style={{ gap: space.sm }}>
        <Txt variant="label">Tercapai dalam</Txt>
        <Pills<Deadline>
          value={deadline}
          onChange={setDeadline}
          options={[
            { value: '3', label: '3 bln' }, { value: '6', label: '6 bln' }, { value: '12', label: '1 thn' },
            { value: '24', label: '2 thn' }, { value: 'none', label: 'Bebas' },
          ]}
        />
        {targetDate && target > 0 && perMonth ? (
          <Txt variant="caption" style={{ fontSize: 13 }}>
            Sisihkan {formatRupiah(perMonth)} per bulan sampai {monthLabel(fromYmd(targetDate))}.
          </Txt>
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        <Txt variant="label">Milik siapa</Txt>
        <Pills<WalletType>
          value={type}
          onChange={setType}
          options={[
            { value: 'shared', label: 'Kami berdua', icon: 'heart' },
            { value: 'private', label: 'Hanya aku', icon: 'lock-simple' },
          ]}
        />
        <Txt variant="caption">
          {type === 'shared' ? 'Kalian berdua bisa menyetor dan melihat progresnya.' : 'Pasanganmu tidak bisa melihat tabungan ini.'}
        </Txt>
      </View>

      <ErrorText onRetry={isRetryable(create.error) ? submit : undefined}>{create.error ? friendlyError(create.error) : null}</ErrorText>
      <Button title="Buat target" loading={create.isPending} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: radius.pill, paddingHorizontal: 12, minHeight: 40, justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.selectedSoft },
});
