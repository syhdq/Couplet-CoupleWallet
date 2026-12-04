import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InviteCard } from '@/components/InviteCard';
import { TxRow } from '@/components/TxRow';
import { Avatar, Divider, Screen, SectionTitle, Txt } from '@/components/ui';
import { useCouple, useMonthTransactions, useProfile, useWallets } from '@/features/data';
import { useUserId } from '@/features/session';
import type { Profile, Transaction, Wallet, WalletType } from '@/features/types';
import { computeSafeToSpend, sumExpenses } from '@/lib/budget';
import { longDateLabel } from '@/lib/dates';
import { formatCompact, formatRupiah } from '@/lib/money';
import { colors, fonts, radius, space } from '@/theme/tokens';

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
  const mine = sumExpenses(sharedTxs.filter((t) => t.created_by === uid));
  const theirs = sharedSafe.spentThisMonth - mine;
  const me = profile.data;
  const partner = couple.data?.partner ?? null;
  const profilesById = new Map((couple.data?.members ?? []).map((p) => [p.id, p]));
  const walletTypeOf = (t: Transaction): WalletType => (t.wallet_id === shared?.id ? 'shared' : 'private');
  const over = sharedSafe.hasBudget && sharedSafe.remainingToday < 0;

  return (
    <Screen withDock>
      {/* Sapaan + pasangan */}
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

      {/* Komposer cepat: satu ketukan ke Quick Chat */}
      <Pressable
        onPress={() => router.push('/quick-add')}
        accessibilityRole="button"
        accessibilityLabel="Catat pengeluaran"
        style={({ pressed }) => [styles.composer, pressed && { transform: [{ scale: 0.99 }] }]}>
        <Txt color={colors.muted} style={{ flex: 1 }} numberOfLines={1}>Ketik pengeluaran, misalnya “kopi 35rb”</Txt>
        <View style={styles.composerSend}>
          <Ionicons name="arrow-up" size={20} color={colors.onInk as string} />
        </View>
      </Pressable>

      {couple.data && !partner ? <InviteCard couple={couple.data} /> : null}

      {/* Hero: jatah aman hari ini, dompet bersama */}
      <View style={styles.hero}>
        {sharedSafe.hasBudget ? (
          <>
            <Txt variant="body" color={colors.inkSoft}>
              {over ? 'Hari ini sudah lewat jatah' : 'Masih aman dipakai berdua hari ini'}
            </Txt>
            <Txt variant="hero" color={over ? colors.danger : colors.ink} adjustsFontSizeToFit numberOfLines={1}>
              {formatRupiah(Math.abs(sharedSafe.remainingToday))}
            </Txt>
            <Txt variant="caption" style={{ fontSize: 13.5 }}>
              Jatah harian {formatRupiah(sharedSafe.dailyAllowance)}, tersisa {sharedSafe.daysLeft} hari bulan ini.
            </Txt>
          </>
        ) : (
          <>
            <Txt variant="body" color={colors.inkSoft}>Pengeluaran berdua bulan ini</Txt>
            <Txt variant="hero" adjustsFontSizeToFit numberOfLines={1}>{formatRupiah(sharedSafe.spentThisMonth)}</Txt>
          </>
        )}

        <SplitBar mine={mine} theirs={theirs} budget={sharedSafe.budget} />

        <View style={styles.legend}>
          <Legend profile={me} label="Kamu" amount={mine} color={colors.ink} />
          {partner ? <Legend profile={partner} label={partner.display_name} amount={theirs} color={colors.shared} /> : null}
          <View style={{ flex: 1 }} />
          {sharedSafe.hasBudget ? (
            <Txt variant="caption">Sisa {formatCompact(Math.max(0, sharedSafe.remainingMonth))} dari {formatCompact(sharedSafe.budget)}</Txt>
          ) : (
            <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
              <Txt variant="label" color={colors.sharedDeep}>Atur budget</Txt>
            </Pressable>
          )}
        </View>
      </View>

      {/* Dua kantong */}
      <View style={styles.pockets}>
        <Pressable onPress={() => router.push('/transactions')} style={[styles.pocket, { backgroundColor: colors.sharedSoft }]}>
          <Text style={styles.pocketEmoji}>💑</Text>
          <Txt variant="label" color={colors.sharedDeep}>Bersama</Txt>
          <Txt variant="subtitle" numberOfLines={1} adjustsFontSizeToFit>{formatRupiah(sharedSafe.spentThisMonth)}</Txt>
          <Txt variant="caption">terpakai bulan ini</Txt>
        </Pressable>
        <Pressable onPress={() => router.push('/transactions')} style={[styles.pocket, { backgroundColor: colors.privateSoft }]}>
          <Text style={styles.pocketEmoji}>🔒</Text>
          <Txt variant="label" color={colors.privateDeep}>Pribadi</Txt>
          <Txt variant="subtitle" numberOfLines={1} adjustsFontSizeToFit>{formatRupiah(privSafe.spentThisMonth)}</Txt>
          <Txt variant="caption">
            {privSafe.hasBudget ? `jatah hari ini ${formatCompact(Math.max(0, privSafe.remainingToday))}` : 'cuma kamu yang lihat'}
          </Txt>
        </Pressable>
      </View>

      {/* Terbaru */}
      <SectionTitle
        right={all.length ? (
          <Pressable onPress={() => router.push('/transactions')} hitSlop={10}>
            <Txt variant="label" color={colors.sharedDeep}>Lihat semua</Txt>
          </Pressable>
        ) : null}>
        Terbaru
      </SectionTitle>
      {all.length === 0 ? (
        <View style={styles.empty}>
          <Text style={{ fontSize: 34 }}>🌱</Text>
          <Txt variant="heading">Belum ada catatan bulan ini</Txt>
          <Txt variant="caption" style={{ textAlign: 'center' }}>Ketuk Catat di bawah, lalu ketik seperti chat.</Txt>
        </View>
      ) : (
        <View>
          {all.slice(0, 6).map((t, i) => (
            <View key={t.id}>
              {i > 0 ? <Divider inset={60} /> : null}
              <TxRow tx={t} walletType={walletTypeOf(t)} author={profilesById.get(t.created_by)} isMine={t.created_by === uid} />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

/** Elemen khas Couplet: satu batang, siapa pakai berapa dari budget berdua. */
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
  composer: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface,
    borderRadius: radius.pill, paddingLeft: space.xl, paddingRight: 6, height: 58,
    borderWidth: 1, borderColor: colors.border,
  },
  composerSend: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.shared, alignItems: 'center', justifyContent: 'center',
  },
  hero: { gap: space.sm, paddingTop: space.md },
  bar: {
    flexDirection: 'row', height: 16, borderRadius: radius.pill, backgroundColor: colors.track,
    overflow: 'hidden', gap: 3, marginTop: space.md,
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.lg, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  pockets: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
  pocket: { flex: 1, borderRadius: radius.lg, padding: space.lg, gap: 2 },
  pocketEmoji: { fontSize: 24, marginBottom: space.sm },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xxl },
});
