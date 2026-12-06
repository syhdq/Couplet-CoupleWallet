import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import Animated from 'react-native-reanimated';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { CATEGORY_ICON, Ph, readableOn } from '@/components/Icon';
import { FinanceCalendar } from '@/components/FinanceCalendar';
import { TxRow } from '@/components/TxRow';
import { Divider, Pills, Screen, Txt, useFocusRing } from '@/components/ui';
import { spaceOf, toastDeleted, useCouple, useDeleteTransaction, useMonthTransactions, useWallets } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { useUserId } from '@/features/session';
import type { Transaction, WalletType } from '@/features/types';
import { addMonths, dayKey, dayLabel, isSameMonth, monthLabel, monthName } from '@/lib/dates';
import { isEarning, isSpending } from '@/lib/budget';
import { formatRupiah } from '@/lib/money';
import { hapticHeavy } from '@/lib/haptics';
import { leave, reflow } from '@/lib/motion';
import { parseMonthParam, searchMatcher } from '@/lib/search';
import { getCategory, isCategorySlug, type CategorySlug } from '@/parser/categories';
import { confirmAction } from '@/features/dialogs';
import { showToast } from '@/features/toast';
import { colors, fonts, radius, space } from '@/theme/tokens';

type Filter = 'all' | WalletType;
type View_ = 'list' | 'calendar';

export default function Transactions() {
  const uid = useUserId();
  const [month, setMonth] = useState(() => addMonths(new Date(), 0));
  // "Riwayat"/"Lihat semua" dari kartu dompet membawa ?wallet=shared|private
  // Dari Laporan juga membawa ?cat=makan&month=2026-12
  const { wallet, at, cat: catParam, month: monthParam } = useLocalSearchParams<{
    wallet?: WalletType; at?: string; cat?: string; month?: string;
  }>();
  const fromParam: Filter = wallet === 'shared' || wallet === 'private' ? wallet : 'all';
  const [filter, setFilter] = useState<Filter>(fromParam);
  const [cat, setCat] = useState<CategorySlug | null>(isCategorySlug(catParam) ? catParam : null);
  const [query, setQuery] = useState('');
  const searchFocus = useFocusRing();
  const [lastNav, setLastNav] = useState(at);
  if (at !== lastNav) {
    setLastNav(at);
    setFilter(fromParam);
    setCat(isCategorySlug(catParam) ? catParam : null);
    setQuery('');
    const m = parseMonthParam(monthParam);
    if (m) setMonth(m);
  }
  const [view, setView] = useState<View_>('list');
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const wallets = useWallets();
  const couple = useCouple();
  const txs = useMonthTransactions(month);
  const del = useDeleteTransaction();

  const typeOf = (t: Transaction): WalletType => spaceOf(wallets.data, t.wallet_id);
  const extraName = (id: string) => { const w = wallets.data?.byId.get(id); return w && !w.is_main ? w.name : undefined; };
  const profiles = new Map((couple.data?.members ?? []).map((p) => [p.id, p]));

  const inSpace = (txs.data ?? []).filter((t) => filter === 'all' || typeOf(t) === filter);
  // Chip kategori: hanya yang ada di bulan ini, paling sering dulu
  const catCounts = new Map<CategorySlug, number>();
  for (const t of inSpace) if (t.category_slug !== 'transfer') catCounts.set(t.category_slug, (catCounts.get(t.category_slug) ?? 0) + 1);
  const catChips = [...catCounts.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug);
  if (cat && !catCounts.has(cat)) catChips.unshift(cat);
  const matches = searchMatcher<Transaction>(query, (t) => extraName(t.wallet_id) ?? '');
  const visible = inSpace.filter((t) => (!cat || t.category_slug === cat) && matches(t));
  const narrowed = !!cat || !!query.trim();
  const clearNarrow = () => { setCat(null); setQuery(''); };
  const totalOut = visible.filter(isSpending).reduce((s, t) => s + t.amount, 0);
  const totalIn = visible.filter(isEarning).reduce((s, t) => s + t.amount, 0);

  // Kelompokkan per hari (React Compiler yang mengurus memoization)
  const byDay = new Map<string, { date: Date; items: Transaction[]; out: number }>();
  for (const t of visible) {
    const d = new Date(t.occurred_at);
    const k = dayKey(d);
    const g = byDay.get(k) ?? { date: d, items: [], out: 0 };
    g.items.push(t);
    if (isSpending(t)) g.out += t.amount;
    byDay.set(k, g);
  }
  const groups = [...byDay.values()];

  const confirmDelete = (t: Transaction) => {
    if (t.created_by !== uid) return showToast('Hanya pencatatnya yang bisa menghapus transaksi ini.');
    const label = `${t.note || 'Transaksi'}, ${formatRupiah(t.amount)}${t.transfer_id ? '. Kedua sisi pindah saldo ikut terhapus.' : ''}`;
    confirmAction('Hapus transaksi?', label, 'Hapus',
      () => del.mutate(t, { onSuccess: () => { hapticHeavy(); toastDeleted(t); }, onError: (e) => showToast(friendlyError(e)) }));
  };

  const isCurrentMonth = isSameMonth(month, new Date());
  const today = isCurrentMonth ? new Date().getDate() : null;
  const changeMonth = (n: number) => {
    setMonth((m) => addMonths(m, n));
    setPickedDay(null);
  };

  // Kalender: hari terpilih, default hari ini (bulan berjalan) atau hari paling boros
  const fallbackDay = today ?? groups.reduce<{ day: number; out: number } | null>(
    (best, g) => (!best || g.out > best.out ? { day: g.date.getDate(), out: g.out } : best), null)?.day ?? null;
  const selectedDay = pickedDay ?? fallbackDay;
  const dayGroup = groups.find((g) => g.date.getDate() === selectedDay);

  const renderGroup = (g: (typeof groups)[number], title: string) => (
    <View key={dayKey(g.date)}>
      <View style={styles.dayHead}>
        <Txt variant="heading">{title}</Txt>
        {g.out > 0 ? <Txt variant="amount" color={colors.muted}>−{formatRupiah(g.out)}</Txt> : null}
      </View>
      {g.items.map((t, i) => (
        // Saat mencari/menyaring daftar berubah tiap ketukan: tanpa animasi. Menutup celah hanya saat menghapus.
        <Animated.View key={t.id} layout={narrowed ? undefined : reflow} exiting={narrowed ? undefined : leave}>
          {i > 0 ? <Divider inset={60} /> : null}
          <TxRow tx={t} walletType={typeOf(t)} author={profiles.get(t.created_by)}
            isMine={t.created_by === uid} onLongPress={() => confirmDelete(t)} walletName={extraName(t.wallet_id)} />
        </Animated.View>
      ))}
    </View>
  );

  return (
    <Screen withDock>
      <View style={styles.monthRow}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption">{month.getFullYear()}</Txt>
          <Txt variant="display">{monthName(month)}</Txt>
        </View>
        <Pressable onPress={() => changeMonth(-1)} hitSlop={8} style={styles.arrow} accessibilityLabel="Bulan sebelumnya">
          <Ph name="caret-left" size={20} weight="bold" color={colors.ink} />
        </Pressable>
        <Pressable
          onPress={() => !isCurrentMonth && changeMonth(1)} disabled={isCurrentMonth}
          hitSlop={8} style={[styles.arrow, isCurrentMonth && { opacity: 0.3 }]} accessibilityLabel="Bulan berikutnya">
          <Ph name="caret-right" size={20} weight="bold" color={colors.ink} />
        </Pressable>
      </View>

      <Pills<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'shared', label: 'Bersama', icon: 'heart' },
          { value: 'private', label: 'Pribadi', icon: 'lock-simple' },
        ]}
      />

      <View style={styles.searchRow}>
        <View style={styles.searchIcon} pointerEvents="none"><Ph name="magnifying-glass" size={18} color={colors.muted as string} /></View>
        <TextInput maxFontSizeMultiplier={1.35} value={query} onChangeText={setQuery}
          placeholder={`Cari di ${monthName(month)}: bensin, 35rb, gopay`} placeholderTextColor={colors.muted}
          returnKeyType="search" autoCorrect={false} accessibilityLabel="Cari transaksi"
          {...searchFocus.props} style={[styles.search, searchFocus.ring]} />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8} style={styles.clear} accessibilityRole="button" accessibilityLabel="Hapus pencarian">
            <Ph name="x-circle" size={19} weight="fill" color={colors.muted as string} />
          </Pressable>
        ) : null}
      </View>

      {catChips.length > 1 || cat ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
          {catChips.map((slug) => {
            const c = getCategory(slug);
            const on = cat === slug;
            return (
              <Pressable key={slug} onPress={() => setCat(on ? null : slug)} accessibilityRole="button"
                accessibilityState={{ selected: on }} accessibilityLabel={`Filter ${c.name}`}
                style={[styles.catChip, on && { borderColor: colors.accent, backgroundColor: colors.selectedSoft }]}>
                <Ph name={CATEGORY_ICON[c.slug]} size={16} color={on ? colors.selectedInk : readableOn(c.color)} />
                <Txt variant="label" color={on ? colors.selectedInk : colors.inkSoft}>{c.name}</Txt>
                {on ? <Ph name="x" size={13} weight="bold" color={colors.selectedInk as string} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={styles.summary}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="body" color={colors.inkSoft}>
            {cat ? `Total ${getCategory(cat).name}` : query.trim() ? 'Total hasil pencarian' : 'Total pengeluaran'}
          </Txt>
          <Txt variant="title">{formatRupiah(totalOut)}</Txt>
          {totalIn > 0 ? (
            <Txt variant="caption" style={{ fontSize: 13 }}>Pemasukan <Txt variant="caption" style={{ fontSize: 13, color: colors.success }}>+{formatRupiah(totalIn)}</Txt></Txt>
          ) : null}
        </View>
        <View style={styles.viewToggle}>
          {(['list', 'calendar'] as const).map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.viewBtn, view === v && { backgroundColor: colors.accent }]}
              accessibilityRole="tab" accessibilityState={{ selected: view === v }}
              accessibilityLabel={v === 'list' ? 'Tampilan daftar' : 'Tampilan kalender'}>
              <Ph name={v === 'list' ? 'list-bullets' : 'calendar-blank'} size={19} weight={view === v ? 'fill' : 'regular'}
                color={(view === v ? colors.onAccent : colors.inkSoft) as string} />
            </Pressable>
          ))}
        </View>
      </View>

      {txs.isLoading ? (
        <Txt color={colors.muted}>Memuat transaksi…</Txt>
      ) : groups.length === 0 && narrowed ? (
        <View style={styles.empty}>
          <Ph name="magnifying-glass" size={34} color={colors.muted as string} />
          <Txt variant="heading" style={{ textAlign: 'center' }}>
            {query.trim() ? `Tidak ada yang cocok dengan “${query.trim()}”` : 'Tidak ada transaksi di kategori ini'}
          </Txt>
          <Txt variant="caption">di {monthLabel(month)}. Coba bulan lain atau hapus filter.</Txt>
          <Pressable onPress={clearNarrow} style={styles.clearAll} accessibilityRole="button">
            <Txt variant="label" color={colors.accent}>Hapus filter</Txt>
          </Pressable>
        </View>
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <Ph name="calendar-blank" size={34} color={colors.muted as string} />
          <Txt variant="heading">Belum ada transaksi di {monthLabel(month)}</Txt>
          <Txt variant="caption">Catatan yang kalian buat akan muncul di sini.</Txt>
        </View>
      ) : view === 'calendar' ? (
        <>
          <FinanceCalendar month={month} txs={visible} selected={selectedDay} onSelect={setPickedDay} today={today} />
          {dayGroup ? renderGroup(dayGroup, dayLabel(dayGroup.date)) : selectedDay ? (
            <Txt variant="caption" style={{ textAlign: 'center', paddingVertical: space.lg }}>
              Tidak ada catatan di tanggal {selectedDay}.
            </Txt>
          ) : null}
        </>
      ) : (
        groups.map((g) => renderGroup(g, dayLabel(g.date)))
      )}
      {groups.length > 0 ? (
        <Txt variant="caption" style={{ textAlign: 'center' }}>Ketuk transaksi untuk mengubah atau menghapusnya.</Txt>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewToggle: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 3, borderWidth: 1, borderColor: colors.border },
  viewBtn: { width: 44, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  monthRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: space.sm },
  dayHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    paddingTop: space.lg, paddingBottom: space.xs,
  },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xxxl },
  searchRow: { justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: space.lg, zIndex: 1 },
  search: {
    minWidth: 0, height: 46, borderRadius: radius.pill, backgroundColor: colors.inset, paddingLeft: 44, paddingRight: 40,
    fontFamily: fonts.medium, fontSize: 15, color: colors.ink, borderWidth: 1, borderColor: colors.border,
  },
  clear: { position: 'absolute', right: space.md, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  clearAll: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg },
});
