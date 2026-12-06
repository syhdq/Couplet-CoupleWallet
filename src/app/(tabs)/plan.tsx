import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryIcon, Glyph, IconLabel, Ph, SpaceIcon, type PhName } from '@/components/Icon';
import { Button, ErrorText, MoneyField, Screen, SectionTitle, Txt } from '@/components/ui';
import {
  spaceOf, toastBillPaid, toastBillSkipped, useBills, useDeleteBill, useGoals, usePayBill, useUpdateBill, useWallets, walletLabel,
} from '@/features/data';
import { confirmAction } from '@/features/dialogs';
import { friendlyError, isRetryable } from '@/features/errors';
import type { Bill, Goal } from '@/features/types';
import { daysUntil, dueLabel, fromYmd, monthlyNeeded, nextDue } from '@/lib/bills';
import { monthLabel } from '@/lib/dates';
import { formatCompact, formatRupiah } from '@/lib/money';
import { getCategory } from '@/parser/categories';
import { hapticSuccess } from '@/lib/haptics';
import { colors, fonts, radius, space, walletColor } from '@/theme/tokens';

export default function Plan() {
  // Dari Beranda: ?bill=<id>&at=<token> membuka tagihan itu
  const { bill: focusBill, at } = useLocalSearchParams<{ bill?: string; at?: string }>();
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
      {bills.error ? <ErrorText onRetry={() => bills.refetch()}>{friendlyError(bills.error)}</ErrorText> : null}
      {bills.isLoading ? <Txt color={colors.muted}>Memuat…</Txt> : list.length === 0 ? (
        <Empty icon="receipt" title="Belum ada tagihan rutin"
          text="Listrik, internet, cicilan, kos: catat sekali, nanti diingatkan atau dicatat otomatis tiap bulan." />
      ) : (
        <View style={{ gap: space.sm }}>
          {list.map((b) => (
            <BillRow key={b.id} bill={b} walletName={walletName(b.wallet_id)} focus={b.id === focusBill ? at : undefined}
              space={spaceOf(wallets.data, b.wallet_id)} />
          ))}
        </View>
      )}

      {/* ── Tabungan ── */}
      <SectionTitle right={<AddLink label="Target" onPress={() => router.push('/goal-new')} />}>Tabungan</SectionTitle>
      {goals.error ? <ErrorText onRetry={() => goals.refetch()}>{friendlyError(goals.error)}</ErrorText> : null}
      {goals.isLoading ? <Txt color={colors.muted}>Memuat…</Txt> : (goals.data?.goals ?? []).length === 0 ? (
        <Empty icon="target" title="Belum ada target tabungan"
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
      <Ph name="plus" size={16} weight="bold" color={colors.accent as string} />
      <Txt variant="label" color={colors.accent}>{label}</Txt>
    </Pressable>
  );
}

function Empty({ icon, title, text }: { icon: PhName; title: string; text: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Ph name={icon} size={26} color={colors.accent as string} /></View>
      <Txt variant="heading">{title}</Txt>
      <Txt variant="caption" style={{ textAlign: 'center', lineHeight: 18 }}>{text}</Txt>
    </View>
  );
}

function BillRow({ bill, walletName, space: walletSpace, focus }: {
  bill: Bill; walletName: string; space: 'shared' | 'private'; focus?: string;
}) {
  const pay = usePayBill();
  const update = useUpdateBill();
  const del = useDeleteBill();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(bill.amount);
  const [payTried, setPayTried] = useState(false);
  const payBill = () => {
    setPayTried(true);
    if (amount <= 0) return;
    pay.mutate({ id: bill.id, amount }, { onSuccess: (txId) => { hapticSuccess(); setOpen(false); toastBillPaid(bill, amount, txId, walletName); } });
  };
  // Dibuka dari Beranda: tiap token `focus` baru membuka baris ini
  const [seen, setSeen] = useState<string | undefined>();
  if (focus && focus !== seen) {
    setSeen(focus);
    setOpen(true);
  }
  const cat = getCategory(bill.category_slug);
  const n = daysUntil(bill.next_due);
  const late = n < 0;
  const dueSoon = n <= 7;

  const skip = () => update.mutate({ id: bill.id, next_due: nextDue(bill.next_due, bill.day_of_month) }, {
    onSuccess: () => toastBillSkipped(bill),
  });
  const toggleAuto = () => update.mutate({ id: bill.id, auto_record: !bill.auto_record });
  const remove = () =>
    confirmAction('Hapus tagihan?', `${bill.name}, ${formatRupiah(bill.amount)} tiap tanggal ${bill.day_of_month}`, 'Hapus',
      () => del.mutate(bill.id));
  const next = fromYmd(nextDue(bill.next_due, bill.day_of_month));

  return (
    <Pressable onPress={() => setOpen((v) => !v)}
      accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityLabel={`${bill.name}, ${formatRupiah(bill.amount)}, ${dueLabel(bill.next_due)}`}
      accessibilityHint="Ketuk untuk bayar atau atur tagihan"
      style={[styles.bill, late && { borderColor: 'rgba(239,122,106,0.45)' }]}>
      <View style={styles.billTop}>
        <View style={[styles.billIcon, { backgroundColor: cat.color + '24' }]}>
          <CategoryIcon slug={cat.slug} color={cat.color} size={22} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="heading" numberOfLines={1}>{bill.name}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Txt variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>Tgl {bill.day_of_month}, {walletName}</Txt>
            {walletSpace === 'private' ? <SpaceIcon type="private" size={12} /> : null}
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Txt variant="amount">{formatRupiah(bill.amount)}</Txt>
          <View style={styles.due}>
            {late || dueSoon ? (
              <Ph name={late ? 'warning-circle' : 'clock'} size={14} weight={late ? 'fill' : 'regular'} color={(late ? colors.danger : colors.inkSoft) as string} />
            ) : null}
            <Txt variant="caption" color={late ? colors.danger : dueSoon ? colors.inkSoft : colors.muted}>
              {bill.auto_record ? `Otomatis, ${dueLabel(bill.next_due).toLowerCase()}` : dueLabel(bill.next_due)}
            </Txt>
          </View>
        </View>
        <Ph name={open ? 'caret-up' : 'caret-down'} size={18} color={colors.muted as string} />
      </View>
      {open ? (
        <View style={{ gap: space.sm }}>
          <MoneyField value={amount} onChange={setAmount} hint="Ubah kalau tagihan bulan ini berbeda." />
          {payTried && amount <= 0 ? <Txt variant="caption" color={colors.danger}>Isi nominalnya dulu.</Txt> : null}
          <ErrorText onRetry={isRetryable(pay.error) ? payBill : undefined}>{pay.error ? friendlyError(pay.error) : null}</ErrorText>
          <Button title={`Bayar ${formatRupiah(amount)}`} loading={pay.isPending} onPress={payBill} />
          <Txt variant="caption" style={{ textAlign: 'center' }}>
            Tercatat sebagai pengeluaran, jatuh tempo berikutnya {next.getDate()} {monthLabel(next)}.
          </Txt>
          <View style={styles.billActions}>
            <BillAction icon="skip-forward" label="Lewati bulan ini" onPress={skip} />
            <BillAction icon={bill.auto_record ? 'lightning-slash' : 'lightning'}
              label={bill.auto_record ? 'Matikan otomatis' : 'Catat otomatis'} onPress={toggleAuto} />
            <BillAction icon="trash" label="Hapus" danger onPress={remove} />
          </View>
          <ErrorText>{update.error ? friendlyError(update.error) : del.error ? friendlyError(del.error) : null}</ErrorText>
        </View>
      ) : null}
    </Pressable>
  );
}

function BillAction({ icon, label, danger, onPress }: {
  icon: PhName; label: string; danger?: boolean; onPress: () => void;
}) {
  const c = (danger ? colors.danger : colors.inkSoft) as string;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [styles.billAction, pressed && { opacity: 0.6 }]}>
      <Ph name={icon} size={17} color={c} />
      <Txt variant="label" color={c} numberOfLines={1}>{label}</Txt>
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
        <View style={[styles.goalIcon, { backgroundColor: wc.bg }]}><Glyph value={goal.emoji} size={24} color={wc.deep} /></View>
        <View style={{ flex: 1 }}>
          <Txt variant="heading" numberOfLines={1}>{goal.name}</Txt>
          <IconLabel icon={goal.type === 'shared' ? 'heart' : 'lock-simple'} weight="fill" size={12} gap={5} color={wc.deep}>
            <Txt variant="caption">{goal.type === 'shared' ? 'Tabungan bersama' : 'Tabungan pribadi'}</Txt>
          </IconLabel>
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
          {done ? 'Tercapai' : need !== null && goal.target_date
            ? `${formatCompact(need)}/bulan sampai ${monthLabel(fromYmd(goal.target_date))}`
            : `Kurang ${formatCompact(goal.target - saved)}`}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  due: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  billActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  billAction: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
  },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.selectedSoft, alignItems: 'center', justifyContent: 'center' },
  goalIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  billIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  goal: {
    gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border,
  },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
});
