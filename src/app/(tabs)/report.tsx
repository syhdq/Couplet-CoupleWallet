import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CATEGORY_ICON, CategoryIcon, Ph, readableOn, type PhName } from '@/components/Icon';
import { DonutChart } from '@/components/DonutChart';
import { Pills, Screen, SectionTitle, Txt, useFocusRing } from '@/components/ui';
import { askCouplet, assistantErrorMessage, useAssistantContext, type AiAnswer, type Scope } from '@/features/assistant';
import { monthKey, spaceOf, useCouple, useMonthTransactions, useWallets, walletLabel } from '@/features/data';
import { useUserId } from '@/features/session';
import { isSpending } from '@/lib/budget';
import { addMonths, isSameMonth, monthName } from '@/lib/dates';
import {
  biggest, categoryBreakdown, categoryGroups, OTHER_GROUP, percentChange, sameDayCutoff, totalEarned, totalSpent,
  changeText,
} from '@/lib/insights';
import { formatCompact, formatRupiah } from '@/lib/money';
import { monthParam } from '@/lib/search';
import { getCategory } from '@/parser/categories';
import { colors, fonts, radius, space } from '@/theme/tokens';

const QUESTIONS = ['Kategori apa yang paling naik?', 'Berapa total jajan kopi?', 'Gimana biar hemat bulan depan?'];

export default function Report() {
  const uid = useUserId();
  const [month, setMonth] = useState(() => addMonths(new Date(), 0));
  const [scope, setScope] = useState<Scope>('all');
  const wallets = useWallets();
  const couple = useCouple();
  const cur = useMonthTransactions(month);
  const prev = useMonthTransactions(addMonths(month, -1));
  const prev2 = useMonthTransactions(addMonths(month, -2));
  const ai = useAssistantContext(month, scope);

  const now = new Date();
  const isCurrent = isSameMonth(month, now);
  const inScope = (walletId: string) => scope === 'all' || spaceOf(wallets.data, walletId) === scope;
  const txs = (cur.data ?? []).filter((t) => inScope(t.wallet_id));
  const prevTxs = (prev.data ?? []).filter((t) => inScope(t.wallet_id));
  const prev2Txs = (prev2.data ?? []).filter((t) => inScope(t.wallet_id));
  // Bulan berjalan dibandingkan dengan bulan lalu sampai tanggal yang sama, supaya adil
  const prevFair = isCurrent ? sameDayCutoff(prevTxs, now.getDate()) : prevTxs;

  const spent = totalSpent(txs);
  const earned = totalEarned(txs);
  const prevSpent = totalSpent(prevFair);
  const change = percentChange(spent, prevSpent);
  const days = isCurrent ? now.getDate() : new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const rows = categoryBreakdown(txs, prevFair);
  const groups = categoryGroups(rows, SLICE_COLORS.length);
  const [picked, setPicked] = useState<string | null>(null);
  const sel = groups.find((g) => g.slug === picked) ?? null;
  const groupInfo = (slug: string, i: number) => {
    if (slug === OTHER_GROUP) return { icon: 'dots-three' as PhName, name: 'Kategori lain', color: OTHER_COLOR };
    const cat = getCategory(slug);
    return { icon: CATEGORY_ICON[cat.slug], name: cat.name, color: SLICE_COLORS[i] };
  };
  const top = biggest(txs, 5);

  // Siapa membayar berapa di dompet bersama
  const partner = couple.data?.partner;
  const sharedSpent = txs.filter((t) => isSpending(t) && spaceOf(wallets.data, t.wallet_id) === 'shared');
  const mine = sharedSpent.filter((t) => t.created_by === uid).reduce((s, t) => s + t.amount, 0);
  const theirs = sharedSpent.reduce((s, t) => s + t.amount, 0) - mine;

  const trend = [
    { label: monthName(addMonths(month, -2)).slice(0, 3), value: totalSpent(prev2Txs) },
    { label: monthName(addMonths(month, -1)).slice(0, 3), value: totalSpent(prevTxs) },
    { label: monthName(month).slice(0, 3), value: spent, current: true },
  ];
  const trendMax = Math.max(...trend.map((t) => t.value), 1);

  const walletName = (id: string) => {
    const w = wallets.data?.byId.get(id);
    return !w ? '' : w.is_main ? walletLabel(w.type) : w.name;
  };

  return (
    <Screen withDock>
      <View style={styles.monthRow}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption">Laporan {month.getFullYear()}</Txt>
          <Txt variant="display">{monthName(month)}</Txt>
        </View>
        <Pressable onPress={() => setMonth((m) => addMonths(m, -1))} hitSlop={8} style={styles.arrow} accessibilityLabel="Bulan sebelumnya">
          <Ph name="caret-left" size={20} weight="bold" color={colors.ink} />
        </Pressable>
        <Pressable onPress={() => !isCurrent && setMonth((m) => addMonths(m, 1))} disabled={isCurrent} hitSlop={8}
          style={[styles.arrow, isCurrent && { opacity: 0.3 }]} accessibilityLabel="Bulan berikutnya">
          <Ph name="caret-right" size={20} weight="bold" color={colors.ink} />
        </Pressable>
      </View>

      <Pills<Scope>
        value={scope}
        onChange={setScope}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'shared', label: 'Bersama', icon: 'heart' },
          { value: 'private', label: 'Pribadi', icon: 'lock-simple' },
        ]}
      />

      {/* Angka utama */}
      <View style={{ gap: 4 }}>
        <Txt variant="body" color={colors.inkSoft}>Pengeluaran</Txt>
        <Txt variant="hero" numberOfLines={1} adjustsFontSizeToFit>{formatRupiah(spent)}</Txt>
        {change !== null ? (
          <View style={styles.changeRow}>
            <Ph name={change > 0 ? 'trend-up' : 'trend-down'} size={17} weight="bold"
              color={(change > 0 ? colors.danger : colors.success) as string} />
            <Txt variant="label" color={change > 0 ? colors.danger : colors.success}>
              {changeText(change)}{' '}
              {monthName(addMonths(month, -1))}{isCurrent ? ' di tanggal yang sama' : ''}
            </Txt>
          </View>
        ) : (
          <Txt variant="caption">Belum ada pembanding dari {monthName(addMonths(month, -1))}.</Txt>
        )}
      </View>

      <View style={styles.stats}>
        <Stat label="Pemasukan" value={formatCompact(earned)} color={earned ? colors.success : colors.ink} />
        <Stat label="Selisih" value={formatCompact(earned - spent)} color={earned - spent < 0 ? colors.danger : colors.ink} />
        <Stat label="Rata-rata/hari" value={formatCompact(days ? Math.round(spent / days) : 0)} />
      </View>

      {/* Per kategori */}
      <SectionTitle>Per kategori</SectionTitle>
      {cur.isLoading ? <Txt color={colors.muted}>Memuat…</Txt> : rows.length === 0 ? (
        <Txt variant="caption">Belum ada pengeluaran di bulan ini.</Txt>
      ) : (
        <View style={styles.donutCard}>
          <View
            accessible accessibilityLabel={`Diagram pengeluaran per kategori. ${groups.map((g, i) =>
              `${groupInfo(g.slug, i).name} ${Math.round(g.share * 100)} persen`).join(', ')}`}>
            <DonutChart
              selected={sel?.slug ?? null}
              onSelect={setPicked}
              segments={groups.map((g, i) => ({ key: g.slug, value: g.total, color: groupInfo(g.slug, i).color, label: shortName(g.slug, groupInfo(g.slug, i).name) }))}>
              {sel ? (
                <>
                  <Ph name={groupInfo(sel.slug, groups.indexOf(sel)).icon} size={24} color={readableOn(groupInfo(sel.slug, groups.indexOf(sel)).color)} />
                  <Txt variant="caption" numberOfLines={1}>{groupInfo(sel.slug, groups.indexOf(sel)).name}</Txt>
                  <Txt variant="subtitle" numberOfLines={1} adjustsFontSizeToFit style={styles.donutTotal}>{formatCompact(sel.total)}</Txt>
                  <Txt variant="caption">{Math.round(sel.share * 100)}%</Txt>
                </>
              ) : (
                <>
                  <Txt variant="caption">Total</Txt>
                  <Txt variant="subtitle" numberOfLines={1} adjustsFontSizeToFit style={styles.donutTotal}>{formatCompact(spent)}</Txt>
                  <Txt variant="caption">{groups.reduce((n, g) => n + g.count, 0)} transaksi</Txt>
                </>
              )}
            </DonutChart>
          </View>

          <View>
            {groups.map((g, i) => {
              const info = groupInfo(g.slug, i);
              const delta = percentChange(g.total, g.prev);
              const on = sel?.slug === g.slug;
              return (
                <Pressable key={g.slug} onPress={() => setPicked(on ? null : g.slug)}
                  accessibilityRole="button" accessibilityState={{ selected: on }}
                  accessibilityLabel={`${info.name}, ${formatRupiah(g.total)}, ${Math.round(g.share * 100)} persen, ${g.count} transaksi`}
                  style={[styles.legendRow, on && { backgroundColor: colors.surfaceAlt }, sel && !on && { opacity: 0.55 }]}>
                  <View style={[styles.swatch, { backgroundColor: info.color }]} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <Ph name={info.icon} size={16} color={readableOn(info.color)} />
                      <Txt variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>{info.name}</Txt>
                    </View>
                    <Txt variant="caption" numberOfLines={1}>
                      {g.count} transaksi
                      {delta !== null && Math.abs(delta) >= 10 ? (
                        <Txt variant="caption" color={delta > 0 ? colors.danger : colors.success}>
                          {'  '}{delta > 0 ? '▲' : '▼'} {Math.abs(delta)}%
                        </Txt>
                      ) : g.prev === 0 && prevSpent > 0 ? '  · baru bulan ini' : ''}
                    </Txt>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 1 }}>
                    <Txt variant="amount">{formatRupiah(g.total)}</Txt>
                    <Txt variant="caption">{Math.round(g.share * 100)}%</Txt>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {sel && sel.slug !== OTHER_GROUP ? (
            <Pressable
              onPress={() => openCategory(sel.slug, month, scope)}
              accessibilityRole="link" hitSlop={8}
              style={({ pressed }) => [styles.seeCat, pressed && { opacity: 0.7 }]}>
              <Txt variant="label" color={colors.accent} style={{ fontFamily: fonts.semibold }}>
                Lihat transaksi {groupInfo(sel.slug, groups.indexOf(sel)).name}
              </Txt>
              <Ph name="caret-right" size={16} weight="bold" color={colors.accent} />
            </Pressable>
          ) : null}
        </View>
      )}

      <AiCard key={`${monthKey(month)}-${scope}`} ready={ai.ready} build={ai.build} hasData={txs.length > 0} />

      {/* Tren 3 bulan */}
      <SectionTitle>3 bulan terakhir</SectionTitle>
      <View style={styles.trend} accessible accessibilityLabel={trend.map((t) => `${t.label} ${formatRupiah(t.value)}`).join(', ')}>
        {trend.map((t) => (
          <View key={t.label} style={styles.trendCol}>
            <Txt variant="caption" color={t.current ? colors.ink : colors.muted} style={{ fontFamily: fonts.semibold }}>
              {formatCompact(t.value)}
            </Txt>
            <View style={[styles.trendBar, {
              height: Math.max(4, (t.value / trendMax) * 110),
              backgroundColor: t.current ? colors.accent : colors.scrim,
            }]} />
            <Txt variant="caption" color={t.current ? colors.ink : colors.muted}>{t.label}</Txt>
          </View>
        ))}
      </View>

      {/* Siapa membayar */}
      {scope !== 'private' && partner && sharedSpent.length ? (
        <>
          <SectionTitle>Dompet bersama, siapa bayar</SectionTitle>
          <View style={styles.split}>
            <Person emoji={couple.data?.members.find((m) => m.id === uid)?.avatar_emoji ?? '🙂'} name="Kamu" amount={mine} total={mine + theirs} />
            <Person emoji={partner.avatar_emoji} name={partner.display_name} amount={theirs} total={mine + theirs} />
          </View>
        </>
      ) : null}

      {/* Terbesar */}
      {top.length ? (
        <>
          <SectionTitle right={
            <Pressable onPress={() => router.navigate('/transactions')} hitSlop={10}>
              <Txt variant="label" color={colors.accent}>Semua transaksi</Txt>
            </Pressable>
          }>Paling besar</SectionTitle>
          <View style={{ gap: space.sm }}>
            {top.map((t, i) => {
              const cat = getCategory(t.category_slug);
              return (
                <View key={`${t.occurred_at}-${i}`} style={styles.topRow}>
                  <View style={[styles.topIcon, { backgroundColor: cat.color + '24' }]}><CategoryIcon slug={cat.slug} color={cat.color} size={20} /></View>
                  <View style={{ flex: 1 }}>
                    <Txt variant="heading" numberOfLines={1}>{t.note || cat.name}</Txt>
                    <Txt variant="caption" numberOfLines={1}>{new Date(t.occurred_at).getDate()} {monthName(month)}, {walletName(t.wallet_id)}</Txt>
                  </View>
                  <Txt variant="amount">{formatRupiah(t.amount)}</Txt>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value, color = colors.ink }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Txt variant="caption">{label}</Txt>
      <Txt variant="subtitle" color={color} numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
    </View>
  );
}

function Person({ emoji, name, amount, total }: { emoji: string; name: string; amount: number; total: number }) {
  return (
    <View style={styles.person}>
      <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 22 }}>{emoji}</Text>
      <Txt variant="label" numberOfLines={1}>{name}</Txt>
      <Txt variant="subtitle">{formatCompact(amount)}</Txt>
      <Txt variant="caption">{total ? Math.round((amount / total) * 100) : 0}%</Txt>
    </View>
  );
}

type Asked = { id: number; question: string; answer?: AiAnswer; error?: string };

/** Ringkasan & tanya-jawab Gemini. Hanya dijalankan saat diminta (hemat kuota). */
function AiCard({ ready, build, hasData }: { ready: boolean; build: () => unknown; hasData: boolean }) {
  const [summary, setSummary] = useState<AiAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState<Asked[]>([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const askFocus = useFocusRing();
  const seq = useRef(0);

  const summarize = async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(await askCouplet({ mode: 'summary', context: build() }));
    } catch (e) {
      setError(assistantErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text) return;
    const id = ++seq.current;
    setQ('');
    setAsked((a) => [{ id, question: text }, ...a].slice(0, 5));
    try {
      const answer = await askCouplet({ mode: 'question', question: text, context: build() });
      setAsked((a) => a.map((x) => (x.id === id ? { ...x, answer } : x)));
    } catch (e) {
      setAsked((a) => a.map((x) => (x.id === id ? { ...x, error: assistantErrorMessage(e) } : x)));
    }
  };

  return (
    <View style={[styles.ai, !open && { paddingVertical: space.md }]}>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.aiHead} accessibilityRole="button"
        accessibilityState={{ expanded: open }} accessibilityLabel="Couplet AI, ringkas atau tanya soal bulan ini">
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Ph name="sparkle" size={17} weight="fill" color={colors.accent as string} />
            <Txt variant="heading">Couplet AI</Txt>
          </View>
          <Txt variant="caption">
            {open ? 'Gemini hanya membaca ringkasan angka, bukan seluruh catatanmu.' : 'Ringkas bulan ini atau tanya soal pengeluaranmu.'}
          </Txt>
        </View>
        <Ph name={open ? 'caret-up' : 'caret-down'} size={20} color={colors.muted as string} />
      </Pressable>
      {open ? (
      <>

      {summary ? (
        <View style={{ gap: space.sm }}>
          <Txt variant="body" style={{ fontFamily: fonts.semibold, lineHeight: 22 }}>{summary.answer}</Txt>
          {summary.points.map((p, i) => (
            <View key={i} style={styles.point}>
              <View style={styles.pointDot} />
              <Txt variant="body" color={colors.inkSoft} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{p}</Txt>
            </View>
          ))}
        </View>
      ) : (
        <Pressable onPress={summarize} disabled={!ready || loading || !hasData} accessibilityRole="button"
          style={({ pressed }) => [styles.aiBtn, (!ready || !hasData) && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}>
          {loading ? <ActivityIndicator color={colors.onPrimary} /> : (
            <Txt variant="heading" color={colors.onPrimary}>{hasData ? 'Ringkas bulan ini' : 'Belum ada data untuk diringkas'}</Txt>
          )}
        </Pressable>
      )}
      {error ? <Txt variant="caption" color={colors.danger}>{error}</Txt> : null}

      <View style={styles.askRow}>
        <TextInput maxFontSizeMultiplier={1.35} value={q} onChangeText={setQ} placeholder="Tanya, mis. berapa habis buat makan?"
          placeholderTextColor={colors.muted} {...askFocus.props} style={[styles.askInput, askFocus.ring]} returnKeyType="send"
          onSubmitEditing={() => ask(q)} editable={ready} />
        <Pressable onPress={() => ask(q)} disabled={!q.trim() || !ready} style={[styles.askSend, !q.trim() && { opacity: 0.35 }]}
          accessibilityLabel="Kirim pertanyaan">
          <Ph name="arrow-up" size={18} weight="bold" color={colors.onPrimary as string} />
        </Pressable>
      </View>
      {asked.length === 0 ? (
        <View style={styles.chips}>
          {QUESTIONS.map((s) => (
            <Pressable key={s} onPress={() => ask(s)} disabled={!ready} style={styles.chip}>
              <Txt variant="caption" color={colors.inkSoft}>{s}</Txt>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          {asked.map((a) => (
            <View key={a.id} style={{ gap: 4 }}>
              <Txt variant="label" color={colors.muted}>{a.question}</Txt>
              {a.answer ? (
                <>
                  <Txt variant="body" style={{ fontSize: 14.5, lineHeight: 21 }}>{a.answer.answer}</Txt>
                  {a.answer.points.map((p, i) => (
                    <Txt key={i} variant="body" color={colors.inkSoft} style={{ fontSize: 14, lineHeight: 20 }}>• {p}</Txt>
                  ))}
                </>
              ) : a.error ? <Txt variant="caption" color={colors.danger}>{a.error}</Txt> : (
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={colors.muted} />
                  <Txt variant="caption">Menghitung…</Txt>
                </View>
              )}
            </View>
          ))}
        </View>
      )}
      </>
      ) : null}
    </View>
  );
}

/** Label di sekeliling donat cukup kata pertama ("Kebutuhan Rumah" → "Kebutuhan"); nama lengkap ada di daftar. */
/** Buka Transaksi yang sudah difilter ke kategori & bulan ini. `at` memaksa filter diterapkan ulang. */
function openCategory(cat: string, month: Date, scope: Scope) {
  router.navigate({
    pathname: '/transactions',
    params: { cat, month: monthParam(month), wallet: scope === 'all' ? undefined : scope, at: String(Date.now()) },
  });
}

const shortName = (slug: string, name: string) => (slug === OTHER_GROUP ? 'Lainnya' : name.split(/[\s&]+/)[0]);

/** Warna irisan donat: palet kategorikal tervalidasi untuk latar gelap (aman buta warna), urutan tetap. */
const SLICE_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'];
const OTHER_COLOR = '#5E584D';

const styles = StyleSheet.create({
  donutCard: {
    gap: space.lg, backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: space.lg,
    paddingHorizontal: space.sm, borderWidth: 1, borderColor: colors.border,
  },
  donutTotal: { fontFamily: fonts.displayHeavy, fontSize: 24, lineHeight: 30, letterSpacing: -0.9 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingHorizontal: space.sm, borderRadius: radius.md },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  monthRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  seeCat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, marginTop: space.xs },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: {
    flex: 1, gap: 2, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
  trend: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 170, paddingTop: space.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  trendCol: { alignItems: 'center', gap: 6, width: 72, justifyContent: 'flex-end' },
  trendBar: { width: 34, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  split: { flexDirection: 'row', gap: space.sm },
  person: {
    flex: 1, alignItems: 'center', gap: 2, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
  topIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 4 },
  ai: {
    gap: space.md, padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.scrim,
  },
  aiHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  aiBtn: { height: 50, borderRadius: radius.pill, backgroundColor: colors.primary, borderWidth: 1.5, borderColor: colors.primaryEdge, alignItems: 'center', justifyContent: 'center' },
  point: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  pointDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 8 },
  askRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  askInput: {
    minWidth: 0,
    flex: 1, height: 44, borderRadius: radius.pill, backgroundColor: colors.bg, paddingHorizontal: space.lg,
    fontFamily: fonts.medium, fontSize: 14.5, color: colors.ink, borderWidth: 1, borderColor: colors.border,
  },
  askSend: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, borderWidth: 1.5, borderColor: colors.primaryEdge, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: radius.pill, paddingHorizontal: 12, minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
});
