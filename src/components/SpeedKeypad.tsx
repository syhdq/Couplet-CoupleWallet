import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { CategoryIcon, IconLabel, Ph } from '@/components/Icon';
import { Txt, useFocusRing } from '@/components/ui';
import { WalletChips } from '@/components/WalletChips';
import { useOffline } from '@/features/offline';
import { AmountWarning } from '@/components/AmountWarning';
import { useAddTransaction, useDeleteTransaction, useWalletBalances, useWallets, walletLabel } from '@/features/data';
import { friendlyError } from '@/features/errors';
import type { TxKind, Wallet, WalletType } from '@/features/types';
import { evaluate, formatExpr, hasOperator, pressKey } from '@/lib/calc';
import { formatRupiah } from '@/lib/money';
import { matchWallet, stripWalletName } from '@/lib/walletMatch';
import { PICKABLE_CATEGORIES as CATEGORIES, getCategory, type CategorySlug } from '@/parser/categories';
import { parseQuickInput } from '@/parser/parseQuickInput';
import { colors, edge, fonts, radius, shadow, space, walletColor } from '@/theme/tokens';

const KEYS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['000', '0', '⌫', '+'],
];

const haptic = (kind: 'tap' | 'success') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
};

type Saved = { wallet: WalletType; name: string; txId: string; label: string };

/**
 * Input manual cepat: ketik nominal (bisa dihitung, mis. 35000÷2), pilih kategori,
 * lalu satu ketukan ke Dompet Bersama atau Pribadi.
 */
export function SpeedKeypad({ defaultWallet, initialKind = 'expense', presetWalletId }: {
  defaultWallet: WalletType; initialKind?: TxKind; presetWalletId?: string;
}) {
  const wallets = useWallets();
  const balances = useWalletBalances();
  const extras = wallets.data?.extras ?? [];
  const add = useAddTransaction();
  const del = useDeleteTransaction();

  const [expr, setExpr] = useState('');
  const [kind, setKind] = useState<TxKind>(initialKind);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<CategorySlug | null>(initialKind === 'income' ? 'pemasukan' : null);
  const [yesterday, setYesterday] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Ketuk simpan saat nominal masih kosong: jelaskan, jangan diam saja
  const [nudge, setNudge] = useState(false);
  const noteFocus = useFocusRing();
  const queued = useOffline().items;

  const cats = CATEGORIES.filter((c) => (kind === 'income') === (c.slug === 'pemasukan') || c.slug === 'lainnya');
  const half = Math.ceil(cats.length / 2);
  const amount = evaluate(expr);
  const valid = amount !== null && amount > 0;
  // Kategori ditebak dari catatan sampai pengguna memilih sendiri
  const guessed = note.trim() ? parseQuickInput(note).categorySlug : 'lainnya';
  const category: CategorySlug = picked ?? (kind === 'income' ? 'pemasukan' : guessed);
  // Dompet tambahan: disebut di catatan ("pakai gopay") atau dibuka dari layar dompet
  const named = matchWallet(note, extras);
  const highlightId = named?.id ?? (extras.some((w) => w.id === presetWalletId) ? presetWalletId : null);

  const press = (key: string) => {
    haptic('tap');
    setSaved(null);
    setNudge(false);
    setExpr((e) => pressKey(e, key));
  };

  const toggleKind = () => {
    const next: TxKind = kind === 'expense' ? 'income' : 'expense';
    setKind(next);
    setPicked(next === 'income' ? 'pemasukan' : null);
  };

  const save = (w: Wallet | null | undefined) => {
    if (!valid) {
      setNudge(true);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    if (!w) return;
    setSaving(w.id);
    setError(null);
    const occurred = new Date();
    if (yesterday) occurred.setDate(occurred.getDate() - 1);
    const cleaned = named && named.id === w.id ? stripWalletName(note.trim(), named.name) : note.trim();
    const label = cleaned || getCategory(category).name;
    add.mutate(
      {
        wallet_id: w.id, amount: amount!, kind, category_slug: category, note: label,
        raw_input: hasOperator(expr) ? formatExpr(expr) : undefined, source: 'manual',
        occurred_at: occurred.toISOString(),
      },
      {
        onSuccess: (tx) => {
          haptic('success');
          setSaved({ wallet: w.type, name: w.is_main === false ? w.name : walletLabel(w.type), txId: tx.id, label: `${label}, ${formatRupiah(amount!)}` });
          setExpr('');
          setNote('');
          setPicked(kind === 'income' ? 'pemasukan' : null);
          setSaving(null);
        },
        onError: (e) => { setError(friendlyError(e)); setSaving(null); },
      },
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.top} keyboardShouldPersistTaps="handled">
        {saved ? (
          <View style={[styles.saved, { backgroundColor: walletColor(saved.wallet).bg }]}>
            <Ph name="check-circle" size={20} weight="fill" color={walletColor(saved.wallet).deep} />
            <View style={{ flex: 1 }}>
              <Txt variant="label" color={walletColor(saved.wallet).deep}>
                {queued.some((i) => i.id === saved.txId) ? `Disimpan di HP untuk ${saved.name}` : `Tersimpan di ${saved.name}`}
              </Txt>
              <Txt variant="caption" numberOfLines={1}>{saved.label}</Txt>
            </View>
            <Pressable hitSlop={10} onPress={() => del.mutate(saved.txId, { onSuccess: () => setSaved(null) })}>
              <Txt variant="label" color={colors.accent}>Urungkan</Txt>
            </Pressable>
          </View>
        ) : null}

        {/* Nominal */}
        <View style={styles.display}>
          <View style={styles.chips}>
            <Pressable onPress={toggleKind} accessibilityRole="button"
              accessibilityLabel={`${kind === 'income' ? 'Pemasukan' : 'Pengeluaran'}, ketuk untuk ganti`}
              style={[styles.chip, kind === 'income' && { backgroundColor: colors.successSoft }]}>
              <Txt variant="caption" color={kind === 'income' ? colors.success : colors.inkSoft} style={{ fontFamily: fonts.semibold }}>
                {kind === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </Txt>
              <Ph name="arrows-left-right" size={15} color={(kind === 'income' ? colors.success : colors.muted) as string} />
            </Pressable>
            <Pressable onPress={() => setYesterday((v) => !v)} accessibilityRole="button"
              accessibilityLabel={`Tanggal ${yesterday ? 'kemarin' : 'hari ini'}, ketuk untuk ganti`}
              style={[styles.chip, yesterday && { backgroundColor: colors.selectedSoft, borderColor: colors.accent }]}>
              <Ph name="calendar-blank" size={15} color={(yesterday ? colors.accent : colors.muted) as string} />
              <Txt variant="caption" color={yesterday ? colors.selectedInk : colors.inkSoft} style={{ fontFamily: fonts.semibold }}>
                {yesterday ? 'Kemarin' : 'Hari ini'}
              </Txt>
            </Pressable>
          </View>
          {nudge && !valid ? (
            <Txt variant="caption" color={colors.danger} style={styles.expr} numberOfLines={1} accessibilityLiveRegion="polite">
              Ketik nominalnya dulu, lalu pilih dompet.
            </Txt>
          ) : (
            <Txt variant="caption" style={styles.expr} numberOfLines={1}>
              {hasOperator(expr) ? formatExpr(expr) : ' '}
            </Txt>
          )}
          <Text maxFontSizeMultiplier={1.2} style={[styles.amount, !expr && { color: colors.muted }]} numberOfLines={1} adjustsFontSizeToFit
            accessibilityLabel={`Nominal ${formatRupiah(amount ?? 0)}`}>
            {formatRupiah(amount ?? 0)}
          </Text>
        </View>

        <AmountWarning amount={valid ? amount : null} slug={category} kind={kind} />

        <TextInput maxFontSizeMultiplier={1.35}
          value={note}
          onChangeText={setNote}
          placeholder="Catatan (opsional)"
          placeholderTextColor={colors.muted}
          {...noteFocus.props}
          style={[styles.note, noteFocus.ring]}
          returnKeyType="done"
        />

        {/* Kategori dalam dua baris supaya lebih banyak terlihat sekaligus */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed}
          contentContainerStyle={styles.catGrid} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.sm }}>
          {[cats.slice(0, half), cats.slice(half)].map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((c) => {
                const on = c.slug === category;
                return (
                  <Pressable key={c.slug} onPress={() => setPicked(c.slug)} accessibilityRole="radio"
                    accessibilityState={{ selected: on }} accessibilityLabel={c.name}
                    style={[styles.cat, on && { borderColor: colors.accent, backgroundColor: colors.selectedSoft }]}>
                    <CategoryIcon slug={c.slug} color={on ? colors.selectedInk : c.color} size={18} />
                    <Txt variant="caption" color={on ? colors.selectedInk : colors.inkSoft} style={{ fontFamily: fonts.semibold }}>{c.name}</Txt>
                  </Pressable>
                );
              })}
            </View>
          ))}
          </View>
        </ScrollView>
        {error ? <Txt variant="caption" color={colors.danger}>{error}</Txt> : null}
      </ScrollView>

      {/* Tombol angka */}
      <View style={styles.pad}>
        {KEYS.map((row) => (
          <View key={row.join()} style={styles.row}>
            {row.map((k) => {
              const op = '÷×−+'.includes(k);
              return (
                <Pressable
                  key={k}
                  onPress={() => press(k)}
                  onLongPress={k === '⌫' ? () => press('C') : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={k === '⌫' ? 'Hapus (tekan lama untuk kosongkan)' : k}
                  style={({ pressed }) => [styles.key, op && styles.keyOp, pressed && styles.keyPressed]}>
                  {k === '⌫' ? (
                    <Ph name="backspace" size={24} color={colors.ink as string} />
                  ) : (
                    <Text maxFontSizeMultiplier={1.2} style={[styles.keyText, op && { color: colors.accent, fontSize: 26 }]}>{k}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}

        {extras.length ? (
          <WalletChips wallets={extras} balances={balances.data} highlightId={highlightId} savingId={saving}
            disabled={!!saving} dimmed={!valid} onPick={save} label="Simpan ke dompet lain" />
        ) : null}
        <View style={[styles.row, { marginTop: space.xs }]}>
          {(['shared', 'private'] as const).map((w) => {
            const c = walletColor(w);
            const primary = w === defaultWallet && !highlightId;
            const target = w === 'shared' ? wallets.data?.shared : wallets.data?.private;
            return (
              <Pressable
                key={w}
                disabled={!!saving}
                onPress={() => save(target)}
                style={({ pressed }) => [
                  styles.save, { backgroundColor: primary ? c.fg : c.bg },
                  !valid && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.97 }] },
                ]}>
                {saving && saving === target?.id ? (
                  <ActivityIndicator color={primary ? colors.onInk : c.fg} />
                ) : (
                  <IconLabel icon={w === 'shared' ? 'heart' : 'lock-simple'} weight="fill" size={16} gap={7} color={primary ? colors.onInk : c.deep}>
                    <Txt variant="heading" style={{ fontSize: 15 }} color={primary ? colors.onInk : c.deep}>
                      {w === 'shared' ? 'Bersama' : 'Pribadi'}
                    </Txt>
                  </IconLabel>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md, flexGrow: 1, justifyContent: 'flex-end' },
  saved: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md },
  display: { alignItems: 'flex-end', gap: 2 },
  chips: { flexDirection: 'row', gap: space.sm, alignSelf: 'flex-start', marginBottom: space.sm },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill, paddingHorizontal: 12,
  },
  // Gulir horizontal sampai ke tepi layar, tapi isinya tetap sejajar padding
  bleed: { marginHorizontal: -space.lg },
  catGrid: { paddingHorizontal: space.lg },
  expr: { fontSize: 15, color: colors.inkSoft },
  amount: { fontFamily: fonts.display, fontSize: 50, lineHeight: 60, color: colors.ink, letterSpacing: -2 },
  note: {
    height: 48, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: space.lg,
    fontFamily: fonts.medium, fontSize: 15, color: colors.ink, borderWidth: 1, borderColor: colors.border,
  },
  cat: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  pad: {
    paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
  },
  row: { flexDirection: 'row', gap: space.sm },
  key: {
    flex: 1, height: 58, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    ...edge, ...shadow.soft,
  },
  keyOp: { backgroundColor: colors.surfaceAlt },
  keyPressed: { backgroundColor: colors.inset, borderTopColor: 'rgba(0,0,0,0.35)', transform: [{ scale: 0.96 }] },
  keyText: { fontFamily: fonts.medium, fontSize: 24, color: colors.ink },
  save: { flex: 1, height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
