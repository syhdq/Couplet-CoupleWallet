import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InviteCard } from '@/components/InviteCard';
import { TxRow } from '@/components/TxRow';
import { Avatar, Card, Screen, Txt } from '@/components/ui';
import { useCouple, useMonthTransactions, useProfile, useWallets } from '@/features/data';
import { useUserId } from '@/features/session';
import type { Transaction, Wallet, WalletType } from '@/features/types';
import { computeSafeToSpend, sumExpenses } from '@/lib/budget';
import { monthName } from '@/lib/dates';
import { formatCompact, formatRupiah } from '@/lib/money';
import { colors, fonts, radius, shadow, space } from '@/theme/tokens';

export default function Home() {
  const uid = useUserId();
  const profile = useProfile();
  const couple = useCouple();
  const wallets = useWallets();
  const now = new Date();
  const txs = useMonthTransactions(now);

  const shared = wallets.data?.shared ?? null;
  const priv = wallets.data?.private ?? null;
  const all = txs.data ?? [];
  const byWallet = (w: Wallet | null) => (w ? all.filter((t) => t.wallet_id === w.id) : []);
  const sharedTxs = byWallet(shared);
  const privTxs = byWallet(priv);

  const sharedSafe = computeSafeToSpend(shared?.monthly_budget ?? 0, sharedTxs, now);
  const privSafe = computeSafeToSpend(priv?.monthly_budget ?? 0, privTxs, now);
  const mySharedSpend = sumExpenses(sharedTxs.filter((t) => t.created_by === uid));
  const partner = couple.data?.partner ?? null;
  const profilesById = new Map((couple.data?.members ?? []).map((p) => [p.id, p]));
  const walletTypeOf = (t: Transaction): WalletType => (t.wallet_id === shared?.id ? 'shared' : 'private');

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption">{monthName(now)} {now.getFullYear()}</Txt>
          <Txt variant="title">Halo, {profile.data?.display_name ?? ''} 👋</Txt>
        </View>
        <Pressable onPress={() => router.push('/settings')} style={styles.avatars} accessibilityLabel="Pengaturan">
          <Avatar emoji={profile.data?.avatar_emoji ?? '🙂'} size={40} bg={colors.surface} />
          {partner ? (
            <View style={{ marginLeft: -12 }}>
              <Avatar emoji={partner.avatar_emoji} size={40} bg={colors.sharedSoft} />
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Quick chat entry */}
      <Pressable onPress={() => router.push('/quick-add')} style={({ pressed }) => [styles.quick, pressed && { opacity: 0.85 }]}>
        <Text style={{ fontSize: 20 }}>💬</Text>
        <Txt color={colors.muted} style={{ flex: 1 }} numberOfLines={1}>Catat cepat… “kopi 35rb”</Txt>
        <View style={styles.quickSend}><Txt variant="label" color="#fff">Catat</Txt></View>
      </Pressable>

      {couple.data && !partner ? <InviteCard couple={couple.data} /> : null}

      {/* Safe-to-spend (Dompet Bersama) */}
      <View style={styles.hero}>
        <Txt variant="label" color="#FFE9DF">💑 DOMPET BERSAMA · JATAH AMAN HARI INI</Txt>
        {sharedSafe.hasBudget ? (
          <>
            <Txt variant="display" color="#fff" style={{ fontSize: 38 }}>
              {sharedSafe.remainingToday >= 0 ? formatRupiah(sharedSafe.remainingToday) : `Lewat ${formatRupiah(-sharedSafe.remainingToday)}`}
            </Txt>
            <Txt variant="caption" color="#FFE9DF" style={{ fontSize: 13 }}>
              Jatah {formatRupiah(sharedSafe.dailyAllowance)}/hari · {sharedSafe.daysLeft} hari lagi
            </Txt>
            <Progress value={sharedSafe.spentThisMonth} max={sharedSafe.budget} />
            <View style={styles.heroFoot}>
              <Txt variant="caption" color="#FFE9DF">Terpakai {formatRupiah(sharedSafe.spentThisMonth)}</Txt>
              <Txt variant="caption" color="#FFE9DF">Budget {formatCompact(sharedSafe.budget)}</Txt>
            </View>
          </>
        ) : (
          <>
            <Txt variant="display" color="#fff" style={{ fontSize: 34 }}>{formatRupiah(sharedSafe.spentThisMonth)}</Txt>
            <Txt variant="caption" color="#FFE9DF" style={{ fontSize: 13 }}>Pengeluaran bersama bulan ini</Txt>
            <Pressable onPress={() => router.push('/settings')} style={styles.heroCta}>
              <Txt variant="label" color={colors.shared}>Atur budget bulanan → lihat jatah harian</Txt>
            </Pressable>
          </>
        )}
      </View>

      {/* Ringkasan dua dompet */}
      <View style={styles.row}>
        <WalletCard
          emoji="💑" title="Bersama" tint={colors.shared} soft={colors.sharedSoft}
          amount={sharedSafe.spentThisMonth}
          sub={partner ? `Kamu ${formatCompact(mySharedSpend)} · ${partner.display_name} ${formatCompact(sharedSafe.spentThisMonth - mySharedSpend)}` : 'Bulan ini'}
        />
        <WalletCard
          emoji="🔒" title="Pribadi" tint={colors.private} soft={colors.privateSoft}
          amount={privSafe.spentThisMonth}
          sub={privSafe.hasBudget ? `Jatah hari ini ${formatCompact(Math.max(0, privSafe.remainingToday))}` : 'Hanya kamu yang lihat'}
        />
      </View>

      {/* Terbaru */}
      <Card style={{ gap: space.xs }}>
        <View style={styles.sectionHead}>
          <Txt variant="heading">Terbaru</Txt>
          <Pressable onPress={() => router.push('/transactions')} hitSlop={10}>
            <Txt variant="label" color={colors.shared}>Lihat semua</Txt>
          </Pressable>
        </View>
        {all.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.xs }}>
            <Text style={{ fontSize: 32 }}>🌱</Text>
            <Txt color={colors.muted}>Belum ada catatan bulan ini.</Txt>
            <Txt variant="caption">Ketuk tombol + untuk mulai.</Txt>
          </View>
        ) : (
          all.slice(0, 5).map((t) => (
            <TxRow key={t.id} tx={t} walletType={walletTypeOf(t)} author={profilesById.get(t.created_by)} isMine={t.created_by === uid} />
          ))
        )}
      </Card>
    </Screen>
  );
}

function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: pct >= 1 ? '#FFD1C2' : '#fff' }]} />
    </View>
  );
}

function WalletCard({ emoji, title, amount, sub, tint, soft }: {
  emoji: string; title: string; amount: number; sub: string; tint: string; soft: string;
}) {
  return (
    <Pressable onPress={() => router.push('/transactions')} style={[styles.walletCard]}>
      <View style={[styles.walletIcon, { backgroundColor: soft }]}><Text style={{ fontSize: 18 }}>{emoji}</Text></View>
      <Txt variant="label" color={tint}>{title}</Txt>
      <Txt variant="heading" style={{ fontFamily: fonts.extrabold, fontSize: 20 }} numberOfLines={1} adjustsFontSizeToFit>
        {formatRupiah(amount)}
      </Txt>
      <Txt variant="caption" numberOfLines={2}>{sub}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatars: { flexDirection: 'row' },
  quick: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface,
    borderRadius: radius.pill, paddingLeft: space.lg, paddingRight: 6, height: 56, ...shadow.card,
  },
  quickSend: { backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: space.lg, height: 44, justifyContent: 'center' },
  hero: { backgroundColor: colors.shared, borderRadius: radius.xl, padding: space.xl, gap: space.sm, ...shadow.card },
  heroFoot: { flexDirection: 'row', justifyContent: 'space-between' },
  heroCta: { backgroundColor: '#fff', borderRadius: radius.md, padding: space.md, marginTop: space.sm, alignItems: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden', marginTop: space.sm },
  fill: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', gap: space.md },
  walletCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: 4, ...shadow.card },
  walletIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.xs },
});
