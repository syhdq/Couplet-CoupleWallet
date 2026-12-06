import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORY_ICON, CategoryIcon, IconLabel, Ph, readableOn, WalletGlyph } from '@/components/Icon';
import { AmountWarning } from '@/components/AmountWarning';
import { BackButton, Button, ErrorText, Field, MoneyField, Pills, Screen, Txt } from '@/components/ui';
import {
  useCouple, useDeleteTransaction, useTransaction, useUpdateTransaction, useWallets, walletLabel,
  toastDeleted, type TransactionPatch,
} from '@/features/data';
import { confirmAction } from '@/features/dialogs';
import { friendlyError, isRetryable } from '@/features/errors';
import { useUserId } from '@/features/session';
import type { Transaction, TxKind, Wallet } from '@/features/types';
import { dayLabel, timeLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { PICKABLE_CATEGORIES, getCategory, type CategorySlug } from '@/parser/categories';
import { colors, fonts, radius, space } from '@/theme/tokens';

const DAY = 86_400_000;

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tx = useTransaction(id);

  if (!tx.data) {
    return (
      <Screen>
        <BackButton onPress={() => router.back()} />
        <Txt color={colors.muted}>{tx.isLoading ? 'Memuat…' : 'Transaksi tidak ditemukan. Mungkin sudah dihapus.'}</Txt>
      </Screen>
    );
  }
  // key: form diisi ulang dari data terbaru kalau transaksinya berganti
  return <EditForm key={tx.data.id} tx={tx.data} />;
}

function EditForm({ tx }: { tx: Transaction }) {
  const uid = useUserId();
  const wallets = useWallets();
  const couple = useCouple();
  const update = useUpdateTransaction();
  const del = useDeleteTransaction();

  const [kind, setKind] = useState<TxKind>(tx.kind);
  const [amount, setAmount] = useState(tx.amount);
  const [note, setNote] = useState(tx.note);
  const [category, setCategory] = useState<CategorySlug>(tx.category_slug);
  const [walletId, setWalletId] = useState(tx.wallet_id);
  const [at, setAt] = useState(() => new Date(tx.occurred_at));
  const [today] = useState(() => new Date());
  const [missing, setMissing] = useState(false);

  const mine = tx.created_by === uid;
  const transfer = tx.category_slug === 'transfer' || !!tx.transfer_id;
  const editable = mine && !transfer;
  const author = couple.data?.members.find((m) => m.id === tx.created_by);

  const all: Wallet[] = [wallets.data?.shared, wallets.data?.private, ...(wallets.data?.extras ?? [])]
    .filter((w): w is Wallet => !!w);
  const wName = (w: Wallet) => (w.is_main === false ? w.name : walletLabel(w.type));
  const current = wallets.data?.byId.get(tx.wallet_id);
  const cat = getCategory(category);
  // Tidak boleh maju melewati hari ini
  const canNext = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1) <= today;
  const shiftDay = (n: number) => setAt((d) => new Date(d.getTime() + n * DAY));

  const save = () => {
    if (amount <= 0) {
      setMissing(true);
      return;
    }
    const patch: TransactionPatch = {};
    if (kind !== tx.kind) patch.kind = kind;
    if (amount !== tx.amount) patch.amount = amount;
    if (note.trim() !== tx.note) patch.note = note.trim() || cat.name;
    if (category !== tx.category_slug) patch.category_slug = category;
    if (walletId !== tx.wallet_id) patch.wallet_id = walletId;
    if (at.getTime() !== new Date(tx.occurred_at).getTime()) patch.occurred_at = at.toISOString();
    if (!Object.keys(patch).length) return router.back();
    update.mutate({ id: tx.id, patch }, { onSuccess: () => router.back() });
  };

  const remove = () =>
    confirmAction(
      'Hapus transaksi?',
      `${tx.note || getCategory(tx.category_slug).name}, ${formatRupiah(tx.amount)}${tx.transfer_id ? '\nKedua sisi pindah saldo ikut terhapus.' : ''}`,
      'Hapus',
      () => del.mutate(tx, { onSuccess: () => { router.back(); toastDeleted(tx); } }),
    );

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="title" style={{ flex: 1 }}>{editable ? 'Ubah transaksi' : 'Detail transaksi'}</Txt>
      </View>

      {!editable ? (
        <>
          <View style={{ gap: space.sm }}>
            <View style={[styles.hero, { backgroundColor: getCategory(tx.category_slug).color + '24' }]}>
              <CategoryIcon slug={getCategory(tx.category_slug).slug} color={getCategory(tx.category_slug).color} size={32} />
            </View>
            <Txt variant="subtitle">{tx.note || getCategory(tx.category_slug).name}</Txt>
            <Txt variant="display" color={tx.kind === 'income' ? colors.success : colors.ink}>
              {tx.kind === 'income' ? '+' : '−'}{formatRupiah(tx.amount)}
            </Txt>
            <Txt variant="caption" style={{ fontSize: 13 }}>
              {getCategory(tx.category_slug).name}, {current ? wName(current) : 'Dompet'}, {dayLabel(at)} {timeLabel(at)}
            </Txt>
          </View>
          <View style={styles.notice}>
            <Ph name="info" size={18} color={colors.inkSoft as string} />
            <Txt variant="caption" color={colors.inkSoft} style={{ flex: 1, lineHeight: 18 }}>
              {transfer
                ? 'Pindah saldo tidak bisa diubah. Hapus, lalu buat lagi dari halaman dompetnya.'
                : `Dicatat oleh ${author?.display_name ?? 'pasanganmu'}. Hanya pencatatnya yang bisa mengubah atau menghapus.`}
            </Txt>
          </View>
          {mine ? (
            <Button title="Hapus transaksi" variant="danger" loading={del.isPending} onPress={remove} />
          ) : null}
          <ErrorText>{del.error ? friendlyError(del.error) : null}</ErrorText>
        </>
      ) : (
        <>
          <Pills<TxKind>
            value={kind}
            onChange={(k) => {
              setKind(k);
              if (k === 'income') setCategory('pemasukan');
              else if (category === 'pemasukan') setCategory('lainnya');
            }}
            options={[
              { value: 'expense', label: 'Pengeluaran' },
              { value: 'income', label: 'Pemasukan' },
            ]}
          />

          <View style={{ gap: space.xs }}>
            <MoneyField label="Nominal" value={amount} onChange={(n) => { setAmount(n); setMissing(false); }}
              style={{ fontFamily: fonts.display, fontSize: 26 }} />
            {missing ? <Txt variant="caption" color={colors.danger}>Isi nominalnya dulu.</Txt>
              : amount !== tx.amount ? <AmountWarning amount={amount} slug={category} kind={kind} ignoreId={tx.id} /> : null}
          </View>

          <Field label="Catatan" value={note} onChangeText={setNote} placeholder={cat.name} maxLength={60} />

          <View style={{ gap: space.sm }}>
            <Txt variant="label">Kategori</Txt>
            <View style={styles.wrap}>
              {PICKABLE_CATEGORIES.filter((c) => (kind === 'income' ? c.slug === 'pemasukan' || c.slug === 'lainnya' : c.slug !== 'pemasukan')).map((c) => {
                const on = c.slug === category;
                return (
                  <Pressable key={c.slug} onPress={() => setCategory(c.slug)} accessibilityRole="radio"
                    accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
                    <IconLabel icon={CATEGORY_ICON[c.slug]} size={16} color={on ? colors.selectedInk : readableOn(c.color)}>
                      <Txt variant="label" color={on ? colors.selectedInk : colors.inkSoft}>{c.name}</Txt>
                    </IconLabel>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: space.sm }}>
            <Txt variant="label">Dompet</Txt>
            <View style={styles.wrap}>
              {all.map((w) => {
                const on = w.id === walletId;
                return (
                  <Pressable key={w.id} onPress={() => setWalletId(w.id)} accessibilityRole="radio"
                    accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <WalletGlyph wallet={w} size={16} color={on ? colors.selectedInk : colors.inkSoft} />
                      <Txt variant="label" color={on ? colors.selectedInk : colors.inkSoft}>{wName(w)}</Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {walletId !== tx.wallet_id && wallets.data?.byId.get(walletId)?.type !== current?.type ? (
              <Txt variant="caption">
                {wallets.data?.byId.get(walletId)?.type === 'private'
                  ? 'Dipindah ke dompet pribadi: pasanganmu tidak akan melihat transaksi ini lagi.'
                  : 'Dipindah ke dompet bersama: pasanganmu akan bisa melihat transaksi ini.'}
              </Txt>
            ) : null}
          </View>

          <View style={{ gap: space.sm }}>
            <Txt variant="label">Tanggal</Txt>
            <View style={styles.dateRow}>
              <Pressable onPress={() => shiftDay(-1)} style={styles.dateBtn} accessibilityRole="button" accessibilityLabel="Sehari sebelumnya">
                <Ph name="caret-left" size={20} weight="bold" color={colors.ink as string} />
              </Pressable>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Txt variant="heading">{dayLabel(at, today)}</Txt>
                <Txt variant="caption">pukul {timeLabel(at)}</Txt>
              </View>
              <Pressable onPress={() => canNext && shiftDay(1)} disabled={!canNext}
                style={[styles.dateBtn, !canNext && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel="Sehari sesudahnya">
                <Ph name="caret-right" size={20} weight="bold" color={colors.ink as string} />
              </Pressable>
            </View>
          </View>

          <ErrorText onRetry={isRetryable(update.error) ? save : undefined}>
            {update.error ? friendlyError(update.error) : del.error ? friendlyError(del.error) : null}
          </ErrorText>
          <View style={{ gap: space.sm }}>
            <Button title="Simpan perubahan" loading={update.isPending} onPress={save} />
            <Button title="Hapus transaksi" variant="ghost" color={colors.danger} loading={del.isPending} onPress={remove}
              style={{ height: 48 }} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hero: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  notice: {
    flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', backgroundColor: colors.surface,
    borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: colors.border,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.selectedSoft },
  dateRow: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface,
    borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border,
  },
  dateBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
