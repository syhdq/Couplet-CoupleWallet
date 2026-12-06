import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Glyph, IconLabel, Ph } from '@/components/Icon';
import { BackButton, Button, Divider, ErrorText, Field, MoneyField, Pills, Screen, Txt } from '@/components/ui';
import { useAddGoalEntry, useCouple, useDeleteGoal, useDeleteGoalEntry, useGoals, useUpdateGoal } from '@/features/data';
import { confirmAction as ask } from '@/features/dialogs';
import { friendlyError, isRetryable } from '@/features/errors';
import { useUserId } from '@/features/session';
import { showToast } from '@/features/toast';
import { fromYmd, monthlyNeeded } from '@/lib/bills';
import { dayLabel, monthLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { colors, radius, space, walletColor } from '@/theme/tokens';

export default function GoalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useUserId();
  const goals = useGoals();
  const couple = useCouple();
  const add = useAddGoalEntry();
  const delEntry = useDeleteGoalEntry();
  const delGoal = useDeleteGoal();
  const update = useUpdateGoal();
  const [dir, setDir] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);

  const goal = goals.data?.goals.find((g) => g.id === id);
  if (!goal) {
    return (
      <Screen>
        <BackButton onPress={() => router.back()} />
        <Txt color={colors.muted}>{goals.isLoading ? 'Memuat…' : 'Target tidak ditemukan.'}</Txt>
      </Screen>
    );
  }

  const saved = goals.data!.saved.get(goal.id) ?? 0;
  const entries = goals.data!.entries.filter((e) => e.goal_id === goal.id);
  const pct = Math.min(1, saved / goal.target);
  const wc = walletColor(goal.type);
  const need = monthlyNeeded(goal.target, saved, goal.target_date);
  const names = new Map((couple.data?.members ?? []).map((m) => [m.id, m.id === uid ? 'Kamu' : m.display_name]));
  const done = saved >= goal.target;

  const submit = () => {
    if (amount <= 0) return setMissing(true);
    add.mutate(
      { goalId: goal.id, amount: dir === 'in' ? amount : -amount, note: note.trim() },
      {
        onSuccess: () => {
          showToast(dir === 'in' ? `${formatRupiah(amount)} ditabung ke ${goal.name}.` : `${formatRupiah(amount)} diambil dari ${goal.name}.`);
          setAmount(0); setNote('');
        },
      },
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <IconLabel icon={goal.type === 'shared' ? 'heart' : 'lock-simple'} weight="fill" size={13} gap={6} color={wc.deep} style={{ flex: 1 }}>
          <Txt variant="caption">{goal.type === 'shared' ? 'Tabungan bersama' : 'Tabungan pribadi'}</Txt>
        </IconLabel>
      </View>

      <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
        <View style={[styles.hero, { backgroundColor: wc.bg }]}><Glyph value={goal.emoji} size={34} color={wc.deep} /></View>
        <Txt variant="title">{goal.name}</Txt>
        <Txt variant="display" color={done ? colors.success : colors.ink}>{formatRupiah(saved)}</Txt>
        <Txt variant="body" color={colors.inkSoft}>
          dari {formatRupiah(goal.target)}{goal.target_date ? `, target ${monthLabel(fromYmd(goal.target_date))}` : ''}
        </Txt>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: done ? colors.success : wc.fg }]} />
      </View>
      <Txt variant="caption" style={{ fontSize: 13 }}>
        {done ? 'Target tercapai. Selamat!'
          : need ? `Sisihkan ${formatRupiah(need)} per bulan supaya tepat waktu.`
            : `Kurang ${formatRupiah(goal.target - saved)} lagi.`}
      </Txt>

      <View style={styles.panel}>
        <Pills<'in' | 'out'>
          value={dir}
          onChange={setDir}
          options={[{ value: 'in', label: 'Setor' }, { value: 'out', label: 'Ambil' }]}
        />
        <View style={{ gap: space.xs }}>
          <MoneyField value={amount} onChange={(n) => { setAmount(n); setMissing(false); }} placeholder="Nominal" />
          {missing ? <Txt variant="caption" color={colors.danger}>Isi nominalnya dulu.</Txt> : null}
        </View>
        <Field value={note} onChangeText={setNote} placeholder="Catatan (opsional)" maxLength={60} />
        <Txt variant="caption" style={{ lineHeight: 17 }}>
          Ini mencatat progres tabungan, tidak mengubah saldo dompet. Kalau uangnya dipindah ke rekening tabungan,
          catat juga lewat Pindah saldo di dompetnya.
        </Txt>
        <ErrorText onRetry={isRetryable(add.error) ? submit : undefined}>{add.error ? friendlyError(add.error) : null}</ErrorText>
        <Button title={dir === 'in' ? 'Setor' : 'Ambil dari tabungan'}
          loading={add.isPending} onPress={submit} />
      </View>

      <Txt variant="subtitle">Riwayat</Txt>
      {entries.length === 0 ? <Txt variant="caption">Belum ada setoran.</Txt> : (
        <View>
          {entries.map((e, i) => (
            <View key={e.id}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.entry}>
                <View style={{ flex: 1 }}>
                  <Txt variant="heading">{e.note || (e.amount > 0 ? 'Setoran' : 'Diambil')}</Txt>
                  <Txt variant="caption">{dayLabel(new Date(e.occurred_at))}{goal.type === 'shared' ? `, ${names.get(e.created_by) ?? 'Pasangan'}` : ''}</Txt>
                </View>
                <Txt variant="amount" color={e.amount > 0 ? colors.success : colors.danger}>
                  {e.amount > 0 ? '+' : '−'}{formatRupiah(Math.abs(e.amount))}
                </Txt>
                {e.created_by === uid ? (
                  <Pressable hitSlop={4} style={styles.entryDel} accessibilityRole="button"
                    accessibilityLabel={`Hapus catatan ${formatRupiah(Math.abs(e.amount))}`}
                    onPress={() => ask('Hapus catatan?', formatRupiah(Math.abs(e.amount)), 'Hapus', () => delEntry.mutate(e.id))}>
                    <Ph name="trash" size={19} color={colors.muted as string} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        {done ? (
          <Button title="Selesaikan & arsipkan" variant="secondary"
            onPress={() => update.mutate({ id: goal.id, archived: true }, { onSuccess: () => router.back() })} />
        ) : null}
        {goal.created_by === uid ? (
          <Button title="Hapus target" variant="ghost" color={colors.danger} loading={delGoal.isPending}
            onPress={() => ask('Hapus target?', `${goal.name} dan semua catatan setorannya akan dihapus.`, 'Hapus',
              () => delGoal.mutate(goal.id, { onSuccess: () => router.back() }))} />
        ) : null}
        <ErrorText>{delGoal.error ? friendlyError(delGoal.error) : null}</ErrorText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  track: { height: 12, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  panel: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.border },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, minHeight: 60 },
  entryDel: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
});
