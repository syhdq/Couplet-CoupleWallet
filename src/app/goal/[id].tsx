import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, Button, Divider, ErrorText, Field, MoneyField, Pills, Screen, Txt } from '@/components/ui';
import { useAddGoalEntry, useCouple, useDeleteGoal, useDeleteGoalEntry, useGoals, useUpdateGoal } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { useUserId } from '@/features/session';
import { fromYmd, monthlyNeeded } from '@/lib/bills';
import { dayLabel, monthLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { colors, radius, space, walletColor } from '@/theme/tokens';

const ask = (title: string, msg: string, ok: string, run: () => void) => {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${msg}`)) run(); return; }
  Alert.alert(title, msg, [{ text: 'Batal', style: 'cancel' }, { text: ok, style: 'destructive', onPress: run }]);
};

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

  const submit = () =>
    add.mutate(
      { goalId: goal.id, amount: dir === 'in' ? amount : -amount, note: note.trim() },
      { onSuccess: () => { setAmount(0); setNote(''); } },
    );

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="caption" style={{ flex: 1 }}>{goal.type === 'shared' ? '💑 Tabungan bersama' : '🔒 Tabungan pribadi'}</Txt>
      </View>

      <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
        <Text style={{ fontSize: 44 }}>{goal.emoji}</Text>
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
        {done ? 'Target tercapai. Selamat! 🎉'
          : need ? `Sisihkan ${formatRupiah(need)} per bulan supaya tepat waktu.`
            : `Kurang ${formatRupiah(goal.target - saved)} lagi.`}
      </Txt>

      <View style={styles.panel}>
        <Pills<'in' | 'out'>
          value={dir}
          onChange={setDir}
          options={[{ value: 'in', label: 'Setor', tint: wc.fg }, { value: 'out', label: 'Ambil', tint: colors.danger }]}
        />
        <MoneyField value={amount} onChange={setAmount} placeholder="Nominal" />
        <Field value={note} onChangeText={setNote} placeholder="Catatan (opsional)" maxLength={60} />
        <Txt variant="caption" style={{ lineHeight: 17 }}>
          Ini mencatat progres tabungan, tidak mengubah saldo dompet. Kalau uangnya dipindah ke rekening tabungan,
          catat juga lewat Pindah saldo di dompetnya.
        </Txt>
        <ErrorText>{add.error ? friendlyError(add.error) : null}</ErrorText>
        <Button title={dir === 'in' ? 'Setor' : 'Ambil dari tabungan'} color={dir === 'in' ? wc.fg : colors.danger}
          loading={add.isPending} disabled={amount <= 0} onPress={submit} />
      </View>

      <Txt variant="subtitle">Riwayat</Txt>
      {entries.length === 0 ? <Txt variant="caption">Belum ada setoran.</Txt> : (
        <View>
          {entries.map((e, i) => (
            <Pressable key={e.id} delayLongPress={350}
              onLongPress={() => e.created_by === uid && ask('Hapus catatan?', formatRupiah(e.amount), 'Hapus', () => delEntry.mutate(e.id))}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.entry}>
                <View style={{ flex: 1 }}>
                  <Txt variant="heading">{e.note || (e.amount > 0 ? 'Setoran' : 'Diambil')}</Txt>
                  <Txt variant="caption">{dayLabel(new Date(e.occurred_at))}{goal.type === 'shared' ? `, ${names.get(e.created_by) ?? 'Pasangan'}` : ''}</Txt>
                </View>
                <Txt variant="amount" color={e.amount > 0 ? colors.success : colors.danger}>
                  {e.amount > 0 ? '+' : '−'}{formatRupiah(Math.abs(e.amount))}
                </Txt>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        {done ? (
          <Button title="Selesaikan & arsipkan" variant="secondary"
            onPress={() => update.mutate({ id: goal.id, archived: true }, { onSuccess: () => router.back() })} />
        ) : null}
        {goal.created_by === uid ? (
          <Button title="Hapus target" variant="danger" loading={delGoal.isPending}
            onPress={() => ask('Hapus target?', `${goal.name} dan semua catatan setorannya akan dihapus.`, 'Hapus',
              () => delGoal.mutate(goal.id, { onSuccess: () => router.back() }))} />
        ) : null}
        <ErrorText>{delGoal.error ? friendlyError(delGoal.error) : null}</ErrorText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  track: { height: 12, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  panel: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.border },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
