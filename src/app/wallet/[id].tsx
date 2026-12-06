import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconLabel, Ph, ProviderIcon, readableOn, SpaceIcon, WalletGlyph, type PhName } from '@/components/Icon';
import { TxRow } from '@/components/TxRow';
import { BackButton, Button, Divider, ErrorText, Field, MoneyField, Pills, Screen, Txt } from '@/components/ui';
import {
  spaceOf, toastDeleted, useBills, useCouple, useDeleteTransaction, useDeleteWallet, useMonthTransactions, useTransfer,
  useUpdateWallet, useWalletBalances, useWalletTransactions, useWallets, walletLabel,
} from '@/features/data';
import { friendlyError, isRetryable } from '@/features/errors';
import { useUserId } from '@/features/session';
import type { Transaction, Wallet } from '@/features/types';
import { billsDueThisMonth, computeSafeToSpend } from '@/lib/budget';
import { dayLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { getProvider } from '@/lib/providers';
import { confirmAction } from '@/features/dialogs';
import { showToast } from '@/features/toast';
import { colors, fonts, isLight, radius, space, walletColor } from '@/theme/tokens';

type Panel = null | 'transfer' | 'edit';


export default function WalletDetail() {
  const { id, panel: initial } = useLocalSearchParams<{ id: string; panel?: string }>();
  const uid = useUserId();
  const wallets = useWallets();
  const balances = useWalletBalances();
  const txs = useWalletTransactions(id);
  const couple = useCouple();
  const delTx = useDeleteTransaction();
  const delWallet = useDeleteWallet();
  const [panel, setPanel] = useState<Panel>(initial === 'transfer' ? 'transfer' : null);

  const wallet = wallets.data?.byId.get(id ?? '');
  if (!wallet) {
    return (
      <Screen>
        <BackButton onPress={() => router.back()} />
        <Txt color={colors.muted}>{wallets.isLoading ? 'Memuat dompet…' : 'Dompet tidak ditemukan.'}</Txt>
      </Screen>
    );
  }

  const p = getProvider(wallet.provider);
  const wc = walletColor(wallet.type);
  const iconInk = isLight ? wc.deep : wc.fg;
  const balance = balances.data?.get(wallet.id) ?? wallet.opening_balance;
  const profiles = new Map((couple.data?.members ?? []).map((m) => [m.id, m]));

  const removeWallet = () =>
    confirmAction('Hapus dompet?', `${wallet.name} akan dihapus. Kalau sudah ada transaksinya, dompet diarsipkan dan riwayatnya tetap tersimpan.`, 'Hapus',
      () => delWallet.mutate(wallet.id, {
        onSuccess: () => router.back(),
        onError: (e) => showToast(friendlyError(e)),
      }));

  const removeTx = (t: Transaction) => {
    if (t.created_by !== uid) return showToast('Hanya pencatatnya yang bisa menghapus transaksi ini.');
    confirmAction('Hapus transaksi?', `${t.note}, ${formatRupiah(t.amount)}${t.transfer_id ? '\nKedua sisi pindah saldo ikut terhapus.' : ''}`, 'Hapus',
      () => delTx.mutate(t, { onSuccess: () => toastDeleted(t), onError: (e) => showToast(friendlyError(e)) }));
  };

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <IconLabel icon={wallet.type === 'private' ? 'lock-simple' : 'heart'} weight="fill" size={12} gap={5} color={wc.deep}>
            <Txt variant="caption">{wallet.type === 'private' ? 'Hanya kamu' : 'Dompet bersama'}</Txt>
          </IconLabel>
          <Txt variant="subtitle" numberOfLines={1}>{wallet.name}</Txt>
        </View>
      </View>

      {wallet.is_main ? <BudgetHero wallet={wallet} /> : (
        <View style={[styles.hero, { borderColor: p.color + '66' }]}>
          <View style={[styles.badge, { backgroundColor: p.color + '2E' }]}>
            <ProviderIcon provider={p.id} size={28} weight="fill" color={readableOn(p.color)} />
          </View>
          <Txt variant="caption">Saldo</Txt>
          <Txt variant="display" color={balance < 0 ? colors.danger : colors.ink} numberOfLines={1} adjustsFontSizeToFit>
            {formatRupiah(balance)}
          </Txt>
          <Txt variant="caption">Saldo awal {formatRupiah(wallet.opening_balance)}, ditambah pemasukan, dikurangi pengeluaran.</Txt>
        </View>
      )}

      <View style={styles.actions}>
        <Action icon="plus" label="Catat" color={iconInk}
          onPress={() => router.push({ pathname: '/quick-add', params: { walletId: wallet.id, wallet: wallet.type } })} />
        <Action icon="arrows-left-right" label="Pindah saldo" color={iconInk} active={panel === 'transfer'}
          onPress={() => setPanel(panel === 'transfer' ? null : 'transfer')} />
        {wallet.is_main ? (
          <Action icon="gear-six" label="Atur budget" color={iconInk} onPress={() => router.push('/settings')} />
        ) : (
          <Action icon="pencil-simple" label="Ubah" color={iconInk} active={panel === 'edit'}
            onPress={() => setPanel(panel === 'edit' ? null : 'edit')} />
        )}
      </View>

      {panel === 'transfer' ? (
        <TransferPanel wallet={wallet} others={(wallets.data?.all ?? []).filter((w) => w.id !== wallet.id && !w.archived)}
          balance={balance} onDone={() => setPanel(null)} />
      ) : null}
      {panel === 'edit' ? <EditPanel wallet={wallet} balance={balance} onDone={() => setPanel(null)} /> : null}

      <Txt variant="subtitle" style={{ marginTop: space.sm }}>Riwayat</Txt>
      {txs.isLoading ? <Txt color={colors.muted}>Memuat…</Txt> : (txs.data ?? []).length === 0 ? (
        <Txt variant="caption">Belum ada transaksi. Catat dari tombol Catat, atau tulis “{wallet.name.toLowerCase()}” di kalimat chat.</Txt>
      ) : (
        <View>
          {(txs.data ?? []).map((t, i) => (
            <View key={t.id}>
              {i > 0 && dayLabel(new Date(t.occurred_at)) !== dayLabel(new Date(txs.data![i - 1].occurred_at)) ? (
                <Txt variant="label" style={{ paddingTop: space.md }}>{dayLabel(new Date(t.occurred_at))}</Txt>
              ) : i === 0 ? <Txt variant="label">{dayLabel(new Date(t.occurred_at))}</Txt> : <Divider inset={60} />}
              <TxRow tx={t} walletType={wallet.type} author={profiles.get(t.created_by)} isMine={t.created_by === uid}
                onLongPress={() => removeTx(t)} />
            </View>
          ))}
        </View>
      )}

      {!wallet.is_main ? (
        <Button title="Hapus dompet" variant="ghost" color={colors.danger} loading={delWallet.isPending} onPress={removeWallet}
          style={{ marginTop: space.lg }} />
      ) : null}
    </Screen>
  );
}

/**
 * Dompet utama adalah wadah budget, bukan rekening: tampilkan jatah aman beserta cara hitungnya
 * (angka yang sama dengan kartu di Beranda), bukan "saldo" yang bisa negatif.
 */
function BudgetHero({ wallet }: { wallet: Wallet }) {
  const wallets = useWallets();
  const bills = useBills();
  const [now] = useState(() => new Date());
  const month = useMonthTransactions(now);
  const txs = (month.data ?? []).filter((t) => spaceOf(wallets.data, t.wallet_id) === wallet.type);
  const due = billsDueThisMonth((bills.data ?? []).filter((b) => spaceOf(wallets.data, b.wallet_id) === wallet.type), now);
  const reserved = due.reduce((s, b) => s + b.amount, 0);
  const s = computeSafeToSpend(wallet.monthly_budget, txs, now, reserved);
  const over = s.remainingToday < 0;

  if (!s.hasBudget) {
    return (
      <View style={styles.hero}>
        <Txt variant="caption">Terpakai bulan ini</Txt>
        <Txt variant="display" numberOfLines={1} adjustsFontSizeToFit>{formatRupiah(s.spentThisMonth)}</Txt>
        <Txt variant="caption" style={{ lineHeight: 18 }}>
          Budget {walletLabel(wallet.type)} belum diatur. Atur di Pengaturan supaya Couplet bisa menghitung jatah aman harian.
        </Txt>
      </View>
    );
  }

  return (
    <View style={styles.hero}>
      <IconLabel icon={wallet.type === 'shared' ? 'heart' : 'lock-simple'} weight="fill" size={12} gap={5} color={colors.muted as string}>
        <Txt variant="caption">{over ? 'Lewat jatah hari ini' : 'Aman dipakai hari ini'}</Txt>
      </IconLabel>
      <Txt variant="display" color={over ? colors.danger : colors.ink} numberOfLines={1} adjustsFontSizeToFit>
        {formatRupiah(Math.abs(s.remainingToday))}
      </Txt>
      <View style={styles.calc} accessibilityLabel={`Cara hitung: budget ${formatRupiah(s.budget)}, dikurangi terpakai ${formatRupiah(s.spentThisMonth - s.spentToday)} sebelum hari ini dan tagihan belum dibayar ${formatRupiah(reserved)}, dibagi ${s.daysLeft} hari menjadi ${formatRupiah(s.dailyAllowance)} per hari, dikurangi terpakai hari ini ${formatRupiah(s.spentToday)}.`}>
        <CalcRow label="Budget bulan ini" value={formatRupiah(s.budget)} />
        <CalcRow label="Terpakai sebelum hari ini" value={`−${formatRupiah(s.spentThisMonth - s.spentToday)}`} />
        {reserved > 0 ? (
          <CalcRow label={`Tagihan belum dibayar (${due.length})`} value={`−${formatRupiah(reserved)}`} />
        ) : null}
        <View style={styles.calcRule} />
        <CalcRow label={`Dibagi ${s.daysLeft} hari tersisa`} value={`${formatRupiah(s.dailyAllowance)}/hari`} strong />
        <CalcRow label="Terpakai hari ini" value={`−${formatRupiah(s.spentToday)}`} />
      </View>
      <Txt variant="caption" style={{ lineHeight: 18 }}>
        Tagihan bulan ini disisihkan dulu. Pemasukan tidak menambah budget.
      </Txt>
    </View>
  );
}

function CalcRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.calcRow}>
      <Txt variant="label" color={strong ? colors.ink : colors.inkSoft} style={{ flex: 1 }}>{label}</Txt>
      <Txt variant="amount" color={strong ? colors.ink : colors.inkSoft} style={strong ? { fontFamily: fonts.bold } : null}>{value}</Txt>
    </View>
  );
}

function Action({ icon, label, color, onPress, active }: {
  icon: PhName; label: string; color: string; onPress: () => void; active?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={styles.action} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.actionIcon, active && { backgroundColor: colors.selectedSoft, borderColor: colors.accent }]}>
        <Ph name={icon} size={22} color={color} />
      </View>
      <Txt variant="caption" color={colors.inkSoft} style={{ fontFamily: fonts.semibold }}>{label}</Txt>
    </Pressable>
  );
}

function TransferPanel({ wallet, others, balance, onDone }: { wallet: Wallet; others: Wallet[]; balance: number; onDone: () => void }) {
  const transfer = useTransfer();
  const [dir, setDir] = useState<'out' | 'in'>('out');
  const [target, setTarget] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);
  const [tried, setTried] = useState(false);
  const crossesToShared = (from: Wallet, to: Wallet) => from.type === 'private' && to.type === 'shared';
  const targetWallet = others.find((w) => w.id === target);

  const missingTarget = !targetWallet;
  const missingAmount = amount <= 0;
  const submit = () => {
    setTried(true);
    if (!targetWallet || missingAmount) return;
    const [from, to] = dir === 'out' ? [wallet.id, targetWallet.id] : [targetWallet.id, wallet.id];
    const [fromName, toName] = dir === 'out' ? [wallet.name, targetWallet.name] : [targetWallet.name, wallet.name];
    transfer.mutate({ from, to, amount }, {
      onSuccess: () => { showToast(`${formatRupiah(amount)} dipindah dari ${fromName} ke ${toName}.`); setAmount(0); onDone(); },
    });
  };

  return (
    <View style={styles.panel}>
      <Pills<'out' | 'in'>
        value={dir}
        onChange={setDir}
        options={[{ value: 'out', label: `Kirim dari ${wallet.name}` }, { value: 'in', label: `Isi ${wallet.name}` }]}
      />
      <Txt variant="label">{dir === 'out' ? 'Ke dompet' : 'Dari dompet'}</Txt>
      <View style={styles.targets}>
        {others.map((w) => {
          const on = w.id === target;
          return (
            <Pressable key={w.id} onPress={() => setTarget(w.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={[styles.target, on && { borderColor: colors.accent, backgroundColor: colors.selectedSoft }]}>
              <WalletGlyph wallet={w} size={16} color={on ? colors.selectedInk : colors.inkSoft} />
              <Txt variant="label" color={on ? colors.selectedInk : colors.ink}>{w.name}</Txt>
              <SpaceIcon type={w.type} size={11} color={on ? colors.selectedInk : colors.muted as string} />
            </Pressable>
          );
        })}
      </View>
      {tried && missingTarget ? <Txt variant="caption" color={colors.danger}>Pilih dompet {dir === 'out' ? 'tujuan' : 'asal'} dulu.</Txt> : null}
      <MoneyField value={amount} onChange={setAmount} placeholder="Nominal"
        hint={dir === 'out' && amount > balance ? `Lebih dari saldo (${formatRupiah(balance)}). Tetap bisa disimpan.` : undefined} />
      {targetWallet && (dir === 'out' ? crossesToShared(wallet, targetWallet) : crossesToShared(targetWallet, wallet)) ? (
        <Txt variant="caption" style={{ fontSize: 13, lineHeight: 19 }}>
          Pasanganmu akan melihat “Setoran ke dompet bersama”. Nama dompet pribadimu tidak ikut terlihat.
        </Txt>
      ) : null}
      {tried && missingAmount ? <Txt variant="caption" color={colors.danger}>Isi nominalnya dulu.</Txt> : null}
      <Txt variant="caption" style={{ fontSize: 13, lineHeight: 19 }}>Pindah saldo tidak dihitung sebagai pengeluaran.</Txt>
      <ErrorText onRetry={isRetryable(transfer.error) ? submit : undefined}>
        {transfer.error ? friendlyError(transfer.error) : null}
      </ErrorText>
      <Button title="Pindahkan" loading={transfer.isPending} onPress={submit} />
    </View>
  );
}

function EditPanel({ wallet, balance, onDone }: { wallet: Wallet; balance: number; onDone: () => void }) {
  const update = useUpdateWallet();
  const [name, setName] = useState(wallet.name);
  const [actual, setActual] = useState(balance);
  const [tried, setTried] = useState(false);
  const missingName = !name.trim();
  const save = () => {
    setTried(true);
    if (missingName) return;
    update.mutate(
      // Saldo awal digeser supaya saldo = angka yang diketik, tanpa membuat transaksi palsu
      { id: wallet.id, name: name.trim(), opening_balance: wallet.opening_balance + (actual - balance) },
      { onSuccess: onDone },
    );
  };
  return (
    <View style={styles.panel}>
      {!wallet.is_main ? <Field label="Nama" value={name} onChangeText={setName} maxLength={40} /> : null}
      {tried && missingName ? <Txt variant="caption" color={colors.danger}>Nama dompet belum diisi.</Txt> : null}
      <MoneyField label="Saldo sebenarnya" value={actual} onChange={setActual} allowNegative
        hint="Samakan dengan saldo di aplikasi e-wallet atau m-banking." />
      <ErrorText onRetry={isRetryable(update.error) ? save : undefined}>{update.error ? friendlyError(update.error) : null}</ErrorText>
      <Button title="Simpan" loading={update.isPending} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hero: {
    borderRadius: radius.xl, padding: space.xl, gap: 4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    overflow: 'hidden',
  },
  calc: { gap: 6, marginTop: space.md, marginBottom: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: colors.inset },
  calcRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  calcRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 2 },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  actions: { flexDirection: 'row', gap: space.sm, justifyContent: 'space-around' },
  action: { alignItems: 'center', gap: 6, width: 76 },
  actionIcon: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  panel: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.border },
  targets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  target: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg,
  },
});
