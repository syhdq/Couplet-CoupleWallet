import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { TxRow } from '@/components/TxRow';
import { Divider, Pills, Screen, Txt } from '@/components/ui';
import { useCouple, useDeleteTransaction, useMonthTransactions, useWallets } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { useUserId } from '@/features/session';
import type { Transaction, WalletType } from '@/features/types';
import { addMonths, dayKey, dayLabel, isSameMonth, monthLabel, monthName } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { colors, space } from '@/theme/tokens';

type Filter = 'all' | WalletType;

export default function Transactions() {
  const uid = useUserId();
  const [month, setMonth] = useState(() => addMonths(new Date(), 0));
  // "Riwayat"/"Lihat semua" dari kartu dompet membawa ?wallet=shared|private
  const { wallet, at } = useLocalSearchParams<{ wallet?: WalletType; at?: string }>();
  const fromParam: Filter = wallet === 'shared' || wallet === 'private' ? wallet : 'all';
  const [filter, setFilter] = useState<Filter>(fromParam);
  const [lastNav, setLastNav] = useState(at);
  if (at !== lastNav) {
    setLastNav(at);
    setFilter(fromParam);
  }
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
    const label = `${t.note || 'Transaksi'}, ${formatRupiah(t.amount)}`;
    if (Platform.OS === 'web') return window.confirm(`Hapus ${label}?`) && run();
    Alert.alert('Hapus transaksi?', label, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: run },
    ]);
  };

  const isCurrentMonth = isSameMonth(month, new Date());

  return (
    <Screen withDock>
      <View style={styles.monthRow}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption">{month.getFullYear()}</Txt>
          <Txt variant="display">{monthName(month)}</Txt>
        </View>
        <Pressable onPress={() => setMonth((m) => addMonths(m, -1))} hitSlop={8} style={styles.arrow} accessibilityLabel="Bulan sebelumnya">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
        </Pressable>
        <Pressable
          onPress={() => !isCurrentMonth && setMonth((m) => addMonths(m, 1))} disabled={isCurrentMonth}
          hitSlop={8} style={[styles.arrow, isCurrentMonth && { opacity: 0.3 }]} accessibilityLabel="Bulan berikutnya">
          <Ionicons name="chevron-forward" size={20} color={colors.ink} />
        </Pressable>
      </View>

      <Pills<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'shared', label: '💑 Bersama', tint: colors.shared },
          { value: 'private', label: '🔒 Pribadi', tint: colors.private },
        ]}
      />

      <View style={styles.summary}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="body" color={colors.inkSoft}>Total pengeluaran</Txt>
          <Txt variant="title">{formatRupiah(totalOut)}</Txt>
        </View>
        {totalIn > 0 ? (
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Txt variant="body" color={colors.inkSoft}>Pemasukan</Txt>
            <Txt variant="subtitle" color={colors.privateDeep}>+{formatRupiah(totalIn)}</Txt>
          </View>
        ) : null}
      </View>

      {txs.isLoading ? (
        <Txt color={colors.muted}>Memuat transaksi…</Txt>
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <Text style={{ fontSize: 34 }}>🗓️</Text>
          <Txt variant="heading">Belum ada transaksi di {monthLabel(month)}</Txt>
          <Txt variant="caption">Catatan yang kalian buat akan muncul di sini.</Txt>
        </View>
      ) : (
        groups.map((g) => (
          <View key={dayKey(g.date)}>
            <View style={styles.dayHead}>
              <Txt variant="heading">{dayLabel(g.date)}</Txt>
              {g.out > 0 ? <Txt variant="amount" color={colors.muted}>−{formatRupiah(g.out)}</Txt> : null}
            </View>
            {g.items.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider inset={60} /> : null}
                <TxRow tx={t} walletType={typeOf(t)} author={profiles.get(t.created_by)}
                  isMine={t.created_by === uid} onLongPress={() => confirmDelete(t)} />
              </View>
            ))}
          </View>
        ))
      )}
      {groups.length > 0 ? (
        <Txt variant="caption" style={{ textAlign: 'center' }}>Tekan lama transaksimu untuk menghapusnya.</Txt>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: space.sm },
  dayHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    paddingTop: space.lg, paddingBottom: space.xs,
  },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xxxl },
});
