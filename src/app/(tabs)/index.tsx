import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AvatarGlyph, Ph, ProviderIcon, type PhName } from '@/components/Icon';
import { InviteCard } from '@/components/InviteCard';
import { TxRow } from '@/components/TxRow';
import { Avatar, Divider, Screen, SectionTitle, Txt } from '@/components/ui';
import { PrivacyIntro } from '@/components/PrivacyIntro';
import { setActiveWallet } from '@/features/activeWallet';
import { cardLabel, WalletStack, type StackCard } from '@/components/WalletStack';
import {
  spaceOf, toastBillPaid, useBills, useCouple, useMonthTransactions, usePayBill, useProfile, useWalletBalances, useWallets,
  walletLabel,
} from '@/features/data';
import { confirmAction } from '@/features/dialogs';
import { friendlyError } from '@/features/errors';
import { useUserId } from '@/features/session';
import { showToast } from '@/features/toast';
import type { Bill, Profile, WalletType } from '@/features/types';
import { daysUntil, dueLabel } from '@/lib/bills';
import { leave, reflow } from '@/lib/motion';
import { computeSafeToSpend, sumExpenses, unpaidBillsThisMonth } from '@/lib/budget';
import { longDateLabel } from '@/lib/dates';
import { formatCompact, formatRupiah } from '@/lib/money';
import { getProvider } from '@/lib/providers';
import { colors, fonts, isLight, radius, space, walletColor } from '@/theme/tokens';

/** Buka tab Transaksi dengan filter dompet; `at` memastikan filter diterapkan ulang tiap kali. */
const openHistory = (wallet: WalletType) =>
  router.navigate({ pathname: '/transactions', params: { wallet, at: String(Date.now()) } });
const openWallet = (id: string) => router.push({ pathname: '/wallet/[id]', params: { id } });
/** Buka Rencana dengan satu tagihan langsung terbuka (siap dibayar / diubah nominalnya). */
const openBill = (id?: string) =>
  router.navigate({ pathname: '/plan', params: id ? { bill: id, at: String(Date.now()) } : {} });

type Action = { key: string; label: string; icon: PhName; onPress: () => void };

export default function Home() {
  const uid = useUserId();
  const profile = useProfile();
  const couple = useCouple();
  const wallets = useWallets();
  const now = new Date();
  const txs = useMonthTransactions(now);
  // Kartu di depan: 'shared' | 'private' (dompet utama) atau id dompet tambahan
  const [activeKey, setActiveKey] = useState<string>(() => profile.data?.default_wallet ?? 'shared');

  const balances = useWalletBalances();
  const bills = useBills();
  const pay = usePayBill();
  const shared = wallets.data?.shared ?? null;
  const priv = wallets.data?.private ?? null;
  const all = txs.data ?? [];
  // Dompet tambahan ikut ruangnya: GoPay pribadi masuk hitungan Pribadi, DANA bersama masuk Bersama
  const bySpace = (type: WalletType) => all.filter((t) => spaceOf(wallets.data, t.wallet_id) === type);
  const sharedTxs = bySpace('shared');
  const privTxs = bySpace('private');
  const extras = wallets.data?.extras ?? [];
  const activeExtra = extras.find((w) => w.id === activeKey) ?? null;
  // Ruang dompet yang aktif: dompet tambahan ikut ruangnya (GoPay pribadi → Pribadi)
  const active: WalletType = activeExtra ? activeExtra.type : activeKey === 'private' ? 'private' : 'shared';
  const spaceBills = (bills.data ?? []).filter((b) => spaceOf(wallets.data, b.wallet_id) === active);
  const dueBills = spaceBills.filter((b) => !b.auto_record && daysUntil(b.next_due) <= 3);
  // Tagihan terdekat di ruang ini (daftar sudah urut jatuh tempo)
  const nextBill = [...spaceBills].sort((a, b) => a.next_due.localeCompare(b.next_due))[0];
  const activeTxs = activeExtra ? all.filter((t) => t.wallet_id === activeExtra.id) : active === 'shared' ? sharedTxs : privTxs;

  // Tagihan bulan ini yang belum dibayar disisihkan dulu, supaya "aman dipakai" tidak terlalu optimis
  const billsOf = (s: WalletType) => (bills.data ?? []).filter((b) => spaceOf(wallets.data, b.wallet_id) === s);
  const sharedSafe = computeSafeToSpend(shared?.monthly_budget ?? 0, sharedTxs, now, unpaidBillsThisMonth(billsOf('shared'), now));
  const privSafe = computeSafeToSpend(priv?.monthly_budget ?? 0, privTxs, now, unpaidBillsThisMonth(billsOf('private'), now));
  const mine = sumExpenses(sharedTxs.filter((t) => t.created_by === uid));
  const theirs = sharedSafe.spentThisMonth - mine;
  const me = profile.data;
  const partner = couple.data?.partner ?? null;
  const profilesById = new Map((couple.data?.members ?? []).map((p) => [p.id, p]));
  const wc = walletColor(active);
  const extraName = (id: string) => { const w = wallets.data?.byId.get(id); return w && !w.is_main ? w.name : undefined; };

  // Dompet tambahan: catatan langsung masuk ke dompet itu
  const target = activeExtra ? { wallet: active, walletId: activeExtra.id } : { wallet: active };
  const targetWallet = activeExtra?.id;
  // Tombol + di dock ikut kartu yang sedang di depan
  useEffect(() => {
    setActiveWallet(targetWallet ? { wallet: active, walletId: targetWallet } : { wallet: active });
  }, [active, targetWallet]);
  useEffect(() => () => setActiveWallet(null), []);

  const history = () => (activeExtra ? openWallet(activeExtra.id) : openHistory(active));
  const mainOfSpace = active === 'shared' ? shared : priv;
  const actions: Action[] = [
    { key: 'income', label: 'Pemasukan', icon: 'arrow-down', onPress: () => router.push({ pathname: '/quick-add', params: { ...target, kind: 'income' } }) },
    { key: 'scan', label: 'Scan struk', icon: 'camera', onPress: () => router.push({ pathname: '/quick-add', params: { ...target, mode: 'chat', scan: 'camera' } }) },
    {
      key: 'transfer', label: 'Pindah saldo', icon: 'arrows-left-right',
      onPress: () => {
        const id = activeExtra?.id ?? mainOfSpace?.id;
        if (id) router.push({ pathname: '/wallet/[id]', params: { id, panel: 'transfer' } });
      },
    },
    { key: 'bills', label: 'Tagihan', icon: 'calendar-blank', onPress: () => openBill(nextBill?.id) },
  ];

  const payNow = (b: Bill) => {
    const w = wallets.data?.byId.get(b.wallet_id);
    const from = !w ? '' : w.is_main ? walletLabel(w.type) : w.name;
    confirmAction('Bayar tagihan?', `${b.name}, ${formatRupiah(b.amount)}${from ? ` dari ${from}` : ''}. Tercatat sebagai pengeluaran.`,
      'Bayar', () => pay.mutate({ id: b.id, amount: b.amount }, {
        onSuccess: (txId) => toastBillPaid(b, b.amount, txId, from),
        onError: (e) => showToast(`Gagal membayar: ${friendlyError(e)}`),
      }), false);
  };

  const cards: StackCard[] = [
    { key: 'shared', kind: 'main', type: 'shared', safe: sharedSafe, members: [me, partner] },
    { key: 'private', kind: 'main', type: 'private', safe: privSafe, members: [me] },
    ...extras.map((w): StackCard => {
      const p = getProvider(w.provider);
      return { key: w.id, kind: 'extra', type: w.type, name: w.name, provider: p,
        balance: balances.data?.get(w.id) ?? w.opening_balance };
    }),
  ];
  // Dompet yang dihapus/diarsipkan → kembali ke dompet utama
  const activeCard = cards.find((c) => c.key === activeKey) ?? cards[0];

  return (
    <Screen withDock>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="caption">{longDateLabel(now)}</Txt>
          <Txt variant="title">Halo, {me?.display_name ?? ''}</Txt>
        </View>
        <Pressable onPress={() => router.push('/settings')} style={styles.pair} accessibilityLabel="Buka pengaturan">
          <Avatar value={me?.avatar_emoji} size={42} bg={colors.surface} ring={colors.bg} />
          <View style={{ marginLeft: -14 }}>
            <Avatar value={partner?.avatar_emoji} icon={partner ? undefined : 'plus'} size={42} bg={partner ? colors.sharedSoft : colors.surfaceAlt} ring={colors.bg} color={partner ? colors.sharedDeep : colors.muted} />
          </View>
        </Pressable>
      </View>

      <WalletStack
        cards={cards}
        activeKey={activeCard.key}
        onChange={setActiveKey}
        onPressFront={(key) => {
          // Dompet utama → rincian jatah aman + riwayat; dompet lain → detail dompet
          const main = key === 'shared' ? shared : key === 'private' ? priv : null;
          if (main) openWallet(main.id);
          else if (key === 'shared' || key === 'private') openHistory(key);
          else openWallet(key);
        }}
      />

      {/* Penanda kartu aktif (titik bisa diketuk) + tambah dompet */}
      <View style={styles.switcher}>
        <View style={styles.dots}>
          {cards.map((c) => {
            const on = c.key === activeCard.key;
            const color = c.kind === 'extra' ? c.provider.color : walletColor(c.type).fg;
            return (
              <Pressable key={c.key} onPress={() => setActiveKey(c.key)} accessibilityRole="tab"
                accessibilityLabel={cardLabel(c)} accessibilityState={{ selected: on }} style={styles.dotHit}>
                <View style={[styles.dot, { backgroundColor: on ? color : colors.border }, on && styles.dotOn]} />
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => router.push({ pathname: '/wallet-new', params: { type: active } })}
          accessibilityRole="button" accessibilityLabel="Tambah dompet, misalnya GoPay atau rekening"
          style={({ pressed }) => [styles.addWallet, pressed && { opacity: 0.6 }]}>
          <Ph name="plus" size={16} weight="bold" color={wc.deep as string} />
          <Txt variant="label" color={wc.deep}>Dompet</Txt>
        </Pressable>
      </View>

      {/* Aksi cepat, berlaku untuk dompet yang sedang di depan */}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable key={a.key} onPress={a.onPress} style={styles.action} accessibilityRole="button"
            accessibilityLabel={`${a.label}, ${cardLabel(activeCard)}`}>
            {({ pressed }) => (
              <>
                <View style={[styles.actionIcon, pressed && { backgroundColor: wc.bg, borderColor: wc.fg }]}>
                  <Ph name={a.icon} size={24} color={(isLight ? wc.deep : wc.fg) as string} />
                </View>
                <Txt variant="caption" color={colors.inkSoft} numberOfLines={1} style={{ fontFamily: fonts.medium }}>{a.label}</Txt>
              </>
            )}
          </Pressable>
        ))}
      </View>

      <PrivacyIntro />

      <Animated.View key={activeCard.key} entering={FadeIn.duration(220)} style={{ gap: space.lg }}>
        {dueBills.map((b) => (
          <View key={b.id} style={styles.bill}>
            <Pressable onPress={() => openBill(b.id)} style={styles.billMain} accessibilityRole="button"
              accessibilityLabel={`Tagihan ${b.name}, ${formatRupiah(b.amount)}, ${dueLabel(b.next_due)}`}
              accessibilityHint="Buka di Rencana untuk ubah nominal atau opsi lain">
              <Ph name="receipt" size={24} color={colors.inkSoft as string} />
              <View style={{ flex: 1 }}>
                <Txt variant="heading" numberOfLines={1}>{b.name}, {formatRupiah(b.amount)}</Txt>
                <View style={styles.due}>
                  <Ph name={daysUntil(b.next_due) < 0 ? 'warning-circle' : 'clock'} size={14} weight={daysUntil(b.next_due) < 0 ? 'fill' : 'regular'}
                    color={(daysUntil(b.next_due) < 0 ? colors.danger : colors.inkSoft) as string} />
                  <Txt variant="caption" color={daysUntil(b.next_due) < 0 ? colors.danger : colors.inkSoft}>{dueLabel(b.next_due)}</Txt>
                </View>
              </View>
            </Pressable>
            <Pressable onPress={() => payNow(b)} disabled={pay.isPending} accessibilityRole="button"
              accessibilityLabel={`Bayar ${b.name} ${formatRupiah(b.amount)}`}
              style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.7 }]}>
              <Txt variant="label" color={colors.onInverse} style={{ fontFamily: fonts.bold }}>Bayar</Txt>
            </Pressable>
          </View>
        ))}

        {activeCard.key === 'shared' ? (
          <>
            {couple.data && !partner ? <InviteCard couple={couple.data} /> : null}
            {sharedSafe.spentThisMonth > 0 ? (
              <View style={{ gap: space.sm }}>
                <Txt variant="subtitle">Siapa bayar bulan ini</Txt>
                <SplitBar mine={mine} theirs={theirs} budget={sharedSafe.budget} />
                <View style={styles.legend}>
                  <Legend profile={me} label="Kamu" amount={mine} color={colors.accent} />
                  {partner ? <Legend profile={partner} label={partner.display_name} amount={theirs} color={colors.shared} /> : null}
                </View>
              </View>
            ) : null}
          </>
        ) : null}

        <SectionTitle
          right={activeTxs.length ? (
            <Pressable onPress={history} hitSlop={10}>
              <Txt variant="label" color={wc.deep}>Lihat semua</Txt>
            </Pressable>
          ) : null}>
          Terbaru
        </SectionTitle>
        {activeTxs.length === 0 ? (
          <View style={styles.empty}>
            {activeExtra
              ? <ProviderIcon provider={getProvider(activeExtra.provider).id} size={34} color={colors.muted as string} />
              : <Ph name={active === 'shared' ? 'plant' : 'lock-simple'} size={34} color={colors.muted as string} />}
            <Txt variant="heading">Belum ada catatan bulan ini</Txt>
            <Txt variant="caption" style={{ textAlign: 'center' }}>
              {activeExtra ? `Catatan yang dibayar pakai ${activeExtra.name} muncul di sini.`
                : active === 'shared' ? 'Catatan di sini terlihat oleh kalian berdua.' : 'Catatan di sini hanya terlihat olehmu.'}
            </Txt>
          </View>
        ) : (
          <View>
            {activeTxs.slice(0, 6).map((t, i) => (
              <Animated.View key={t.id} layout={reflow} exiting={leave}>
                {i > 0 ? <Divider inset={60} /> : null}
                <TxRow tx={t} walletType={active} author={profilesById.get(t.created_by)} isMine={t.created_by === uid}
                  walletName={extraName(t.wallet_id)} />
              </Animated.View>
            ))}
          </View>
        )}
      </Animated.View>
    </Screen>
  );
}

/** Satu batang: siapa memakai berapa dari budget berdua. */
function SplitBar({ mine, theirs, budget }: { mine: number; theirs: number; budget: number }) {
  const total = Math.max(budget, mine + theirs, 1);
  const seg = (v: number) => (v > 0 ? Math.max(v / total, 0.02) : 0);
  return (
    <View style={styles.bar} accessibilityLabel="Porsi pengeluaran bersama">
      {mine > 0 ? <View style={{ flex: seg(mine), backgroundColor: colors.accent, borderRadius: radius.pill }} /> : null}
      {theirs > 0 ? <View style={{ flex: seg(theirs), backgroundColor: colors.shared, borderRadius: radius.pill }} /> : null}
      <View style={{ flex: Math.max(0, 1 - seg(mine) - seg(theirs)) }} />
    </View>
  );
}

function Legend({ profile, label, amount, color }: { profile?: Profile | null; label: string; amount: number; color: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <AvatarGlyph value={profile?.avatar_emoji} size={13} color={colors.inkSoft} />
      <Txt variant="label">{label} <Txt variant="label" style={{ fontFamily: fonts.bold, color: colors.ink }}>{formatCompact(amount)}</Txt></Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  due: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pair: { flexDirection: 'row' },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -space.md },
  dots: { flexDirection: 'row', alignItems: 'center', marginLeft: -12 },
  // Titiknya kecil, area ketuknya 44pt
  dotHit: { minWidth: 32, height: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOn: { width: 20 },
  addWallet: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingLeft: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.xs },
  action: { alignItems: 'center', gap: 6, width: 82 },
  actionIcon: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  bar: { flexDirection: 'row', height: 12, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden', gap: 3 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.lg, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xxl },
  bill: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.lg, padding: space.sm, paddingLeft: space.md,
    backgroundColor: colors.kunyitSoft, borderWidth: 1, borderColor: 'rgba(240,221,170,0.3)',
  },
  billMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  payBtn: {
    minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center',
  },
});
