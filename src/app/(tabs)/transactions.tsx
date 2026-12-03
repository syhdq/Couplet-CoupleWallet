import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { TxRow } from '@/components/TxRow';
import { Card, Screen, Segmented, Txt } from '@/components/ui';
import { useCouple, useDeleteTransaction, useMonthTransactions, useWallets } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { useUserId } from '@/features/session';
import type { Transaction, WalletType } from '@/features/types';
import { addMonths, dayKey, dayLabel, isSameMonth, monthLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { colors, radius, space } from '@/theme/tokens';

type Filter = 'all' | WalletType;

export default function Transactions() {
  const uid = useUserId();
  const [month, setMonth] = useState(() => addMonths(new Date(), 0));
  const [filter, setFilter] = useState<Filter>('all');
  const wallets = useWallets();
  const couple = useCouple();
  const txs = useMonthTransactions(month);
  const del = useDeleteTransaction();

  const sharedId = wallets.data?.shared?.id;
  const typeOf = (t: Transaction): WalletType => (t.wallet_id === sharedId ? 'shared' : 'private');
  const profiles = new Map((couple.data?.members ?? []).map((p) => [p.id, p]));

  const visible = (txs.data ?? []).filter((t) => filter === 'all' || typeOf(t) === filter);
  const totalOut = visible.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalIn = visible.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);

  // Kelompokkan per hari (React Compiler yang mengurus memoization)
  const byDay = new Map<string, { date: Date; items: Transaction[]; out: number }>();
  for (const t of visible) {
    const d = new Date(t.occurred_at);
    const k = dayKey(d);
    const g = byDay.get(k) ?? { date: d, items: [], out: 0 };
    g.items.push(t);
    if (t.kind === 'expense') g.out += t.amount;
    byDay.set(k, g);
  }
  const groups = [...byDay.values()];

  const confirmDelete = (t: Transaction) => {
    if (t.created_by !== uid) {
      const msg = 'Hanya pencatatnya yang bisa menghapus transaksi ini.';
      return Platform.OS === 'web' ? window.alert(msg) : Alert.alert('Tidak bisa dihapus', msg);
    }
    const run = () => del.mutate(t.id, { onError: (e) => Alert.alert('Gagal', friendlyError(e)) });
    const label = `${t.note || 'Transaksi'} · ${formatRupiah(t.amount)}`;
    if (Platform.OS === 'web') return window.confirm(`Hapus ${label}?`) && run();
    Alert.alert('Hapus transaksi?', label, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: run },
    ]);
  };

  const isCurrentMonth = isSameMonth(month, new Date());

  return (
    <Screen>
      <Txt variant="title">Transaksi</Txt>

      <View style={styles.monthRow}>
        <Pressable onPress={() => setMonth((m) => addMonths(m, -1))} hitSlop={12} style={styles.arrow} accessibilityLabel="Bulan sebelumnya">
          <Txt variant="heading">‹</Txt>
        </Pressable>
        <Txt variant="heading">{monthLabel(month)}</Txt>
        <Pressable
          onPress={() => !isCurrentMonth && setMonth((m) => addMonths(m, 1))}
          hitSlop={12} style={[styles.arrow, isCurrentMonth && { opacity: 0.3 }]} accessibilityLabel="Bulan berikutnya">
          <Txt variant="heading">›</Txt>
        </Pressable>
      </View>

      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'shared', label: '💑 Bersama' },
          { value: 'private', label: '🔒 Pribadi' },
        ]}
      />

      <View style={styles.summary}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption">Pengeluaran</Txt>
          <Txt variant="title" style={{ fontSize: 22 }}>{formatRupiah(totalOut)}</Txt>
        </View>
        {totalIn > 0 ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Txt variant="caption">Pemasukan</Txt>
            <Txt variant="heading" color={colors.success}>+{formatRupiah(totalIn)}</Txt>
          </View>
        ) : null}
      </View>

      {txs.isLoading ? (
        <Txt color={colors.muted}>Memuat…</Txt>
      ) : groups.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.xxl }}>
          <Text style={{ fontSize: 36 }}>🗓️</Text>
          <Txt color={colors.muted}>Tidak ada transaksi di {monthLabel(month)}.</Txt>
        </Card>
      ) : (
        groups.map((g) => (
          <Card key={dayKey(g.date)} style={{ gap: 0 }}>
            <View style={styles.dayHead}>
              <Txt variant="label">{dayLabel(g.date)}</Txt>
              <Txt variant="label" color={colors.muted}>{g.out > 0 ? `−${formatRupiah(g.out)}` : ''}</Txt>
            </View>
            {g.items.map((t) => (
              <TxRow key={t.id} tx={t} walletType={typeOf(t)} author={profiles.get(t.created_by)}
                isMine={t.created_by === uid} onLongPress={() => confirmDelete(t)} />
            ))}
          </Card>
        ))
      )}
      {groups.length > 0 ? (
        <Txt variant="caption" style={{ textAlign: 'center' }}>Tekan lama sebuah transaksi untuk menghapus.</Txt>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'flex-end' },
  dayHead: {
    flexDirection: 'row', justifyContent: 'space-between', paddingBottom: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, marginBottom: space.xs,
  },
});
