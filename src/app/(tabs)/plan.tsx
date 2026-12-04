import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, MoneyField, Screen, SectionTitle, Txt } from '@/components/ui';
import {
  spaceOf, useBills, useDeleteBill, useGoals, usePayBill, useUpdateBill, useWallets, walletLabel,
} from '@/features/data';
import { friendlyError } from '@/features/errors';
import type { Bill, Goal } from '@/features/types';
import { daysUntil, dueLabel, fromYmd, monthlyNeeded, nextDue } from '@/lib/bills';
import { monthLabel } from '@/lib/dates';
import { formatCompact, formatRupiah } from '@/lib/money';
import { getCategory } from '@/parser/categories';
import { colors, fonts, radius, space, walletColor } from '@/theme/tokens';

export default function Plan() {
  const bills = useBills();
  const goals = useGoals();
  const wallets = useWallets();
  const list = bills.data ?? [];
  const monthlyBills = list.reduce((s, b) => s + b.amount, 0);
  const walletName = (id: string) => {
    const w = wallets.data?.byId.get(id);
    return !w ? '' : w.is_main ? walletLabel(w.type) : w.name;
  };

  return (
    <Screen withDock>
      <View style={{ gap: 2 }}>
        <Txt variant="caption">Supaya tidak ada yang terlewat</Txt>
        <Txt variant="display">Rencana</Txt>
      </View>

      {/* ── Tagihan rutin ── */}
      <SectionTitle right={<AddLink label="Tagihan" onPress={() => router.push('/bill-new')} />}>Tagihan rutin</SectionTitle>
      {list.length ? (
        <Txt variant="caption" style={{ marginTop: -space.sm }}>
          {list.length} tagihan, sekitar {formatRupiah(monthlyBills)} per bulan
        </Txt>
      ) : null}
      {bills.error ? <ErrorText>{friendlyError(bills.error)}</ErrorText> : null}
      {bills.isLoading ? <Txt color={colors.muted}>Memuat…</Txt> : list.length === 0 ? (
        <Empty emoji="🧾" title="Belum ada tagihan rutin"
          text="Listrik, internet, cicilan, kos: catat sekali, nanti diingatkan atau dicatat otomatis tiap bulan." />
      ) : (
        <View style={{ gap: space.sm }}>
          {list.map((b) => (
            <BillRow key={b.id} bill={b} walletName={walletName(b.wallet_id)}
              space={spaceOf(wallets.data, b.wallet_id)} />
          ))}
        </View>
      )}

      {/* ── Tabungan ── */}
      <SectionTitle right={<AddLink label="Target" onPress={() => router.push('/goal-new')} />}>Tabungan</SectionTitle>
      {goals.error ? <ErrorText>{friendlyError(goals.error)}</ErrorText> : null}
      {goals.isLoading ? <Txt color={colors.muted}>Memuat…</Txt> : (goals.data?.goals ?? []).length === 0 ? (
        <Empty emoji="🎯" title="Belum ada target tabungan"
          text="Dana darurat, liburan, DP rumah. Setor sedikit-sedikit dan lihat progresnya berdua." />
      ) : (
        <View style={{ gap: space.md }}>
          {goals.data!.goals.map((g) => <GoalCard key={g.id} goal={g} saved={goals.data!.saved.get(g.id) ?? 0} />)}
        </View>
      )}
    </Screen>
  );
}

function AddLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={styles.addLink} accessibilityRole="button" accessibilityLabel={`Tambah ${label.toLowerCase()}`}>
      <Ionicons name="add" size={16} color={colors.accent as string} />
      <Txt variant="label" color={colors.accent}>{label}</Txt>
    </Pressable>
  );
}

function Empty({ emoji, title, text }: { emoji: string; title: string; text: string }) {
  return (
    <View style={styles.empty}>
      <Text style={{ fontSize: 28 }}>{emoji}</Text>
      <Txt variant="heading">{title}</Txt>
      <Txt variant="caption" style={{ textAlign: 'center', lineHeight: 18 }}>{text}</Txt>
    </View>
  );
}

function BillRow({ bill, walletName, space: walletSpace }: { bill: Bill; walletName: string; space: 'shared' | 'private' }) {
  const pay = usePayBill();
  const update = useUpdateBill();
  const del = useDeleteBill();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(bill.amount);
  const cat = getCategory(bill.category_slug);
  const n = daysUntil(bill.next_due);
  const late = n < 0;
  const dueSoon = n <= 7;

  const menu = () => {
    const skip = () => update.mutate({ id: bill.id, next_due: nextDue(bill.next_due, bill.day_of_month) });
    const toggleAuto = () => update.mutate({ id: bill.id, auto_record: !bill.auto_record });
    const remove = () => del.mutate(bill.id);
    if (Platform.OS === 'web') {
      if (window.confirm(`Hapus tagihan ${bill.name}? (Batal = lewati bulan ini)`)) remove(); else skip();
      return;
    }
    Alert.alert(bill.name, `Tanggal ${bill.day_of_month} tiap bulan, ${walletName}`, [
      { text: 'Lewati bulan ini', onPress: skip },
      { text: bill.auto_record ? 'Jangan catat otomatis' : 'Catat otomatis', onPress: toggleAuto },
      { text: 'Hapus tagihan', style: 'destructive', onPress: remove },
      { text: 'Tutup', style: 'cancel' },
    ]);
  };

  return (
    <Pressable onPress={() => setOpen((v) => !v)} onLongPress={menu} delayLongPress={350}
      accessibilityLabel={`${bill.name}, ${formatRupiah(bill.amount)}, ${dueLabel(bill.next_due)}`}
      style={[styles.bill, late && { borderColor: 'rgba(239,122,106,0.45)' }]}>
      <View style={styles.billTop}>
        <View style={[styles.billIcon, { backgroundColor: cat.color + '24' }]}>
          <Text style={{ fontSize: 20 }}>{cat.emoji}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="heading" numberOfLines={1}>{bill.name}</Txt>
          <Txt variant="caption" numberOfLines={1}>
            Tgl {bill.day_of_month}, {walletName}{walletSpace === 'private' ? ' 🔒' : ''}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt variant="amount">{formatRupiah(bill.amount)}</Txt>
          <Txt variant="caption" color={late ? colors.danger : dueSoon ? colors.sharedDeep : colors.muted}>
            {bill.auto_record ? `Otomatis, ${dueLabel(bill.next_due).toLowerCase()}` : dueLabel(bill.next_due)}
          </Txt>
        </View>
      </View>
      {open ? (
        <View style={{ gap: space.sm }}>
          <MoneyField value={amount} onChange={setAmount} hint="Ubah kalau tagihan bulan ini berbeda." />
          <ErrorText>{pay.error ? friendlyError(pay.error) : null}</ErrorText>
          <Button title={`Bayar ${formatRupiah(amount)}`} loading={pay.isPending} disabled={amount <= 0}
            color={walletColor(walletSpace).fg}
            onPress={() => pay.mutate({ id: bill.id, amount }, { onSuccess: () => setOpen(false) })} />
          <Txt variant="caption" style={{ textAlign: 'center' }}>
            Tercatat sebagai pengeluaran, jatuh tempo berikutnya {fromYmd(nextDue(bill.next_due, bill.day_of_month)).getDate()}{' '}
            {monthLabel(fromYmd(nextDue(bill.next_due, bill.day_of_month)))}. Tekan lama untuk opsi lain.
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

function GoalCard({ goal, saved }: { goal: Goal; saved: number }) {
  const pct = Math.min(1, saved / goal.target);
  const wc = walletColor(goal.type);
  const need = monthlyNeeded(goal.target, saved, goal.target_date);
  const done = saved >= goal.target;
  return (
    <Pressable onPress={() => router.push({ pathname: '/goal/[id]', params: { id: goal.id } })}
      accessibilityRole="button" accessibilityLabel={`${goal.name}, ${Math.round(pct * 100)} persen`}
      style={({ pressed }) => [styles.goal, pressed && { borderColor: wc.fg }]}>
      <View style={styles.billTop}>
        <Text style={{ fontSize: 26 }}>{goal.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Txt variant="heading" numberOfLines={1}>{goal.name}</Txt>
          <Txt variant="caption">{goal.type === 'shared' ? '💑 Tabungan bersama' : '🔒 Tabungan pribadi'}</Txt>
        </View>
        <Txt variant="subtitle" color={done ? colors.success : wc.deep}>{Math.floor(pct * 100)}%</Txt>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(pct * 100, saved > 0 ? 2 : 0)}%`, backgroundColor: done ? colors.success : wc.fg }]} />
      </View>
      <View style={styles.rowBetween}>
        <Txt variant="label" color={colors.ink} style={{ fontFamily: fonts.bold }}>
          {formatCompact(saved)} <Txt variant="label">dari {formatCompact(goal.target)}</Txt>
        </Txt>
        <Txt variant="caption">
          {done ? 'Tercapai 🎉' : need !== null && goal.target_date
            ? `${formatCompact(need)}/bulan sampai ${monthLabel(fromYmd(goal.target_date))}`
            : `Kurang ${formatCompact(goal.target - saved)}`}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  empty: {
    alignItems: 'center', gap: 4, padding: space.xl, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed',
    borderColor: colors.border,
  },
  bill: {
    gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border,
  },
  billTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  billIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  goal: {
    gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border,
  },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
});
