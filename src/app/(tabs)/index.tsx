import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { InviteCard } from '@/components/InviteCard';
import { TxRow } from '@/components/TxRow';
import { Avatar, Divider, Screen, SectionTitle, Txt } from '@/components/ui';
import { cardLabel, WalletStack, type StackCard } from '@/components/WalletStack';
import { spaceOf, useBills, useCouple, useMonthTransactions, useProfile, useWalletBalances, useWallets } from '@/features/data';
import { useUserId } from '@/features/session';
import type { Profile, WalletType } from '@/features/types';
import { daysUntil, dueLabel } from '@/lib/bills';
import { computeSafeToSpend, sumExpenses } from '@/lib/budget';
import { longDateLabel } from '@/lib/dates';
import { formatCompact, formatRupiah } from '@/lib/money';
import { getProvider } from '@/lib/providers';
import { colors, fonts, radius, space, walletColor } from '@/theme/tokens';

/** Buka tab Transaksi dengan filter dompet; `at` memastikan filter diterapkan ulang tiap kali. */
const openHistory = (wallet: WalletType) =>
  router.navigate({ pathname: '/transactions', params: { wallet, at: String(Date.now()) } });
const openWallet = (id: string) => router.push({ pathname: '/wallet/[id]', params: { id } });

type Action = { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void };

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
  const dueBills = (bills.data ?? []).filter((b) =>
    !b.auto_record && daysUntil(b.next_due) <= 3 && spaceOf(wallets.data, b.wallet_id) === active);
  const activeTxs = activeExtra ? all.filter((t) => t.wallet_id === activeExtra.id) : active === 'shared' ? sharedTxs : privTxs;

  const sharedSafe = computeSafeToSpend(shared?.monthly_budget ?? 0, sharedTxs, now);
  const privSafe = computeSafeToSpend(priv?.monthly_budget ?? 0, privTxs, now);
  const mine = sumExpenses(sharedTxs.filter((t) => t.created_by === uid));
  const theirs = sharedSafe.spentThisMonth - mine;
  const me = profile.data;
  const partner = couple.data?.partner ?? null;
  const profilesById = new Map((couple.data?.members ?? []).map((p) => [p.id, p]));
  const wc = walletColor(active);
  const extraName = (id: string) => { const w = wallets.data?.byId.get(id); return w && !w.is_main ? w.name : undefined; };

  // Dompet tambahan: catatan langsung masuk ke dompet itu
  const target = activeExtra ? { wallet: active, walletId: activeExtra.id } : { wallet: active };
  const history = () => (activeExtra ? openWallet(activeExtra.id) : openHistory(active));
  const actions: Action[] = [
    { key: 'add', label: 'Catat', icon: 'add', onPress: () => router.push({ pathname: '/quick-add', params: target }) },
    { key: 'income', label: 'Pemasukan', icon: 'arrow-down', onPress: () => router.push({ pathname: '/quick-add', params: { ...target, kind: 'income' } }) },
    { key: 'history', label: activeExtra ? 'Detail' : 'Riwayat', icon: 'receipt-outline', onPress: history },
    { key: 'scan', label: 'Scan struk', icon: 'scan-outline', onPress: () => router.push({ pathname: '/quick-add', params: { ...target, mode: 'chat', scan: 'camera' } }) },
  ];

  const cards: StackCard[] = [
    { key: 'shared', kind: 'main', type: 'shared', safe: sharedSafe, members: [me, partner] },
    { key: 'private', kind: 'main', type: 'private', safe: privSafe, members: [me] },
    ...extras.map((w): StackCard => {
      const p = getProvider(w.provider);
      return { key: w.id, kind: 'extra', type: w.type, name: w.name, emoji: w.emoji || p.emoji, provider: p,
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
          <Avatar emoji={me?.avatar_emoji ?? '🙂'} size={42} bg={colors.surface} ring={colors.bg} />
          <View style={{ marginLeft: -14 }}>
            <Avatar emoji={partner?.avatar_emoji ?? '＋'} size={42} bg={partner ? colors.sharedSoft : colors.surfaceAlt} ring={colors.bg} />
          </View>
        </Pressable>
      </View>

      <WalletStack
        cards={cards}
        activeKey={activeCard.key}
        onChange={setActiveKey}
        onPressFront={(key) => (key === 'shared' || key === 'private' ? openHistory(key) : openWallet(key))}
      />

      {/* Penanda kartu aktif (titik bisa diketuk) + tambah dompet */}
      <View style={styles.switcher}>
        <View style={styles.dots}>
          {cards.map((c) => {
            const on = c.key === activeCard.key;
            const color = c.kind === 'extra' ? c.provider.color : walletColor(c.type).fg;
            return (
              <Pressable key={c.key} onPress={() => setActiveKey(c.key)} hitSlop={6} accessibilityRole="tab"
                accessibilityLabel={cardLabel(c)} accessibilityState={{ selected: on }}
                style={[styles.dot, { backgroundColor: on ? color : colors.border }, on && styles.dotOn]} />
            );
          })}
        </View>
        <Txt variant="label" color={colors.inkSoft} numberOfLines={1} style={{ flex: 1 }}>{cardLabel(activeCard)}</Txt>
        <Pressable onPress={() => router.push({ pathname: '/wallet-new', params: { type: active } })} hitSlop={8}
          accessibilityRole="button" accessibilityLabel="Tambah dompet, misalnya GoPay atau rekening"
          style={({ pressed }) => [styles.addWallet, pressed && { borderColor: wc.fg }]}>
          <Ionicons name="add" size={16} color={wc.fg as string} />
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
                  <Ionicons name={a.icon} size={22} color={wc.fg as string} />
                </View>
                <Txt variant="caption" color={colors.inkSoft} style={{ fontFamily: fonts.semibold }}>{a.label}</Txt>
              </>
            )}
          </Pressable>
        ))}
      </View>

      <Animated.View key={activeCard.key} entering={FadeIn.duration(220)} style={{ gap: space.lg }}>
        {dueBills.map((b) => (
          <Pressable key={b.id} onPress={() => router.navigate('/plan')} style={styles.bill} accessibilityRole="button"
            accessibilityLabel={`Tagihan ${b.name}, ${dueLabel(b.next_due)}. Buka Rencana untuk membayar`}>
            <Text style={{ fontSize: 22 }}>🧾</Text>
            <View style={{ flex: 1 }}>
              <Txt variant="heading">{b.name}, {formatRupiah(b.amount)}</Txt>
              <Txt variant="caption" color={daysUntil(b.next_due) < 0 ? colors.danger : colors.sharedDeep}>{dueLabel(b.next_due)}</Txt>
            </View>
            <Txt variant="label" color={colors.accent}>Bayar</Txt>
          </Pressable>
        ))}

        {activeCard.key === 'shared' ? (
          <>
            {couple.data && !partner ? <InviteCard couple={couple.data} /> : null}
            {sharedSafe.spentThisMonth > 0 ? (
              <View style={{ gap: space.sm }}>
                <SplitBar mine={mine} theirs={theirs} budget={sharedSafe.budget} />
                <View style={styles.legend}>
                  <Legend profile={me} label="Kamu" amount={mine} color={colors.ink} />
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
            <Text style={{ fontSize: 34 }}>{activeExtra ? activeExtra.emoji || '👛' : active === 'shared' ? '🌱' : '🔒'}</Text>
            <Txt variant="heading">Belum ada catatan bulan ini</Txt>
            <Txt variant="caption" style={{ textAlign: 'center' }}>
              {activeExtra ? `Catatan yang dibayar pakai ${activeExtra.name} muncul di sini.`
                : active === 'shared' ? 'Catatan di sini terlihat oleh kalian berdua.' : 'Catatan di sini hanya terlihat olehmu.'}
            </Txt>
          </View>
        ) : (
          <View>
            {activeTxs.slice(0, 6).map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider inset={60} /> : null}
                <TxRow tx={t} walletType={active} author={profilesById.get(t.created_by)} isMine={t.created_by === uid}
                  walletName={extraName(t.wallet_id)} />
              </View>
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
      {mine > 0 ? <View style={{ flex: seg(mine), backgroundColor: colors.ink, borderRadius: radius.pill }} /> : null}
      {theirs > 0 ? <View style={{ flex: seg(theirs), backgroundColor: colors.shared, borderRadius: radius.pill }} /> : null}
      <View style={{ flex: Math.max(0, 1 - seg(mine) - seg(theirs)) }} />
    </View>
  );
}

function Legend({ profile, label, amount, color }: { profile?: Profile | null; label: string; amount: number; color: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Txt variant="label">{profile?.avatar_emoji} {label} <Txt variant="label" style={{ fontFamily: fonts.bold, color: colors.ink }}>{formatCompact(amount)}</Txt></Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pair: { flexDirection: 'row' },
  switcher: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: -space.xs },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  dotOn: { width: 18 },
  addWallet: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 12, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
  },
  actions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.xs },
  action: { alignItems: 'center', gap: 6, width: 72 },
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
    flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md,
    backgroundColor: colors.kunyitSoft, borderWidth: 1, borderColor: 'rgba(212,175,97,0.35)',
  },
});
