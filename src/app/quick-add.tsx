import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type ScrollViewInstance,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CATEGORY_ICON, CategoryIcon, IconLabel, Ph, readableOn } from '@/components/Icon';
import { PressScale } from '@/components/PressScale';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { enterUp, leave, reflow, swapIn } from '@/lib/motion';
import { AmountWarning } from '@/components/AmountWarning';
import { SpeedKeypad } from '@/components/SpeedKeypad';
import { WalletChips } from '@/components/WalletChips';
import { Grain, OfflineBanner, Pills, Txt, useFocusRing } from '@/components/ui';
import { mergeParse, parseWithAi } from '@/features/ai';
import { askCouplet, assistantErrorMessage, useAssistantContext, type AiAnswer } from '@/features/assistant';
import {
  useAddTransaction, useDeleteTransaction, useMyRecentTransactions, useProfile, useWalletBalances, useWallets, walletLabel,
} from '@/features/data';
import { friendlyError } from '@/features/errors';
import {
  pickReceiptPhoto, receiptDateToIso, receiptErrorMessage, scanReceipt, type ReceiptSource,
} from '@/features/receipt';
import type { Transaction, Wallet, WalletType } from '@/features/types';
import { dayLabel } from '@/lib/dates';
import { useVoiceRecorder } from '@/features/useVoiceRecorder';
import { transcribeVoice, voiceErrorMessage, MAX_VOICE_SECONDS } from '@/features/voice';
import { isQuestion } from '@/lib/insights';
import { digitsToNumber, formatRupiah } from '@/lib/money';
import { recentRepeats } from '@/lib/recent';
import { matchWallet, stripWalletName } from '@/lib/walletMatch';
import { PICKABLE_CATEGORIES as CATEGORIES, getCategory } from '@/parser/categories';
import { parseQuickInput, type ParsedInput } from '@/parser/parseQuickInput';
import { useOffline } from '@/features/offline';
import { showToast } from '@/features/toast';
import { colors, fonts, radius, space, walletColor } from '@/theme/tokens';

type Draft = {
  id: string;
  raw: string;
  parsed: ParsedInput;
  aiLoading: boolean;
  touched: boolean;           // user sudah mengubah manual → jangan ditimpa AI
  /** id dompet yang sedang disimpan */
  saving: string | null;
  saved: { wallet: WalletType; txId: string; name: string } | null;
  /** Dompet tambahan yang disebut di kalimat ("pakai gopay") atau dipilih dari layar dompet */
  walletId?: string | null;
  error: string | null;
  /** Ada kalau kalimatnya pertanyaan ("berapa total kopi bulan ini?") → dijawab Couplet AI */
  qa?: { answer?: AiAnswer; error?: string };
  /** Dari rekaman suara: pending = sedang didengarkan AI, follow = transaksi ke-2 dst dari rekaman yang sama */
  voice?: 'pending' | 'done' | 'follow';
  /** Ada kalau draft berasal dari foto struk */
  receipt?: { uri: string; date: string | null };
};

type Mode = 'chat' | 'keypad';
const MODE_KEY = 'couplet.addMode';

const EMPTY: ParsedInput = {
  amount: null, kind: 'expense', categorySlug: 'lainnya', note: '', walletHint: null, confidence: 'low', assumedThousands: false,
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const haptic = (kind: 'success' | 'light') => (kind === 'success' ? hapticSuccess() : hapticTap());

/** Contoh kalimat untuk layar Catat yang masih kosong: mengajarkan format tanpa tutorial. */
const EXPENSE_EXAMPLES = ['kopi 35rb', 'martabak 45rb pakai gopay', 'bensin goceng'];
const INCOME_EXAMPLES = ['gaji 8jt', 'bonus 1,5jt'];

export default function QuickAdd() {
  // Dibuka dari aksi cepat di kartu dompet: dompet & jenis sudah terpilih
  const params = useLocalSearchParams<{ wallet?: WalletType; walletId?: string; kind?: 'income'; mode?: Mode; scan?: ReceiptSource }>();
  const incomeMode = params.kind === 'income';
  // Chat atau keypad: dari parameter, kalau tidak ada pakai pilihan terakhir
  const [mode, setModeState] = useState<Mode | null>(() =>
    params.mode === 'chat' || params.mode === 'keypad' ? params.mode : null);
  useEffect(() => {
    if (mode) return;
    AsyncStorage.getItem(MODE_KEY)
      .then((v) => setModeState(v === 'keypad' ? 'keypad' : 'chat'))
      .catch(() => setModeState('chat'));
  }, [mode]);
  const setMode = (m: Mode) => {
    setModeState(m);
    AsyncStorage.setItem(MODE_KEY, m).catch(() => {});
  };
  const profile = useProfile();
  const wallets = useWallets();
  const balances = useWalletBalances();
  const extras = wallets.data?.extras ?? [];
  const add = useAddTransaction();
  const del = useDeleteTransaction();
  const [text, setText] = useState('');
  const inputFocus = useFocusRing();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const scroll = useRef<ScrollViewInstance>(null);
  const seq = useRef(0);
  const [thisMonth] = useState(() => new Date());
  const assistant = useAssistantContext(thisMonth, 'all');
  const mineRecent = useMyRecentTransactions();
  // Dari layar Pemasukan hanya tampilkan pemasukan, selain itu pengeluaran
  const repeats = recentRepeats((mineRecent.data ?? []).filter((t) => t.kind === (incomeMode ? 'income' : 'expense')));

  /** Satu ketukan: buat draft dari catatan lama (nominal, kategori, catatan & dompet sama). */
  const repeat = (t: Transaction) => {
    const w = wallets.data?.byId.get(t.wallet_id);
    const id = String(++seq.current);
    const parsed: ParsedInput = {
      ...EMPTY, amount: t.amount, kind: t.kind, categorySlug: t.category_slug, note: t.note, confidence: 'high',
      walletHint: w?.is_main ? w.type : null,
    };
    setDrafts((ds) => [...ds, {
      id, raw: t.note || getCategory(t.category_slug).name, parsed, aiLoading: false, touched: true,
      saving: null, saved: null, error: null, walletId: w && !w.is_main ? w.id : null,
    }]);
  };

  const patch = (id: string, p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) =>
    setDrafts((ds) => ds.map((d) => (d.id === id ? { ...d, ...(typeof p === 'function' ? p(d) : p) } : d)));

  const submit = (value = text) => {
    const raw = value.trim();
    if (!raw) return;
    const parsed = parseQuickInput(raw);
    // Pertanyaan, bukan catatan → tanya Couplet AI
    if (!incomeMode && isQuestion(raw)) {
      const id = String(++seq.current);
      setDrafts((ds) => [...ds, {
        id, raw, parsed, aiLoading: true, touched: false, saving: null, saved: null, error: null, qa: {},
      }]);
      setText('');
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
      askCouplet({ mode: 'question', question: raw, context: assistant.build() })
        .then((answer) => patch(id, { aiLoading: false, qa: { answer } }))
        .catch((e) => patch(id, { aiLoading: false, qa: { error: assistantErrorMessage(e) } }));
      return;
    }
    if (incomeMode && parsed.kind === 'expense') {
      parsed.kind = 'income';
      parsed.categorySlug = 'pemasukan';
    }
    const id = String(++seq.current);
    const needsAi = parsed.confidence === 'low' && /[a-z]/i.test(raw);
    // "kopi 25rb pakai gopay" → simpan ke GoPay, catatan tanpa nama dompet
    const named = matchWallet(raw, extras);
    if (named) parsed.note = stripWalletName(parsed.note, named.name);
    const walletId = named?.id ?? params.walletId ?? null;
    setDrafts((ds) => [...ds, { id, raw, parsed, aiLoading: needsAi, touched: false, saving: null, saved: null, error: null, walletId }]);
    setText('');
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    if (needsAi) {
      parseWithAi(raw).then((ai) =>
        patch(id, (d) => {
          if (d.touched || d.saved) return { aiLoading: false };
          const merged = mergeParse(d.parsed, ai);
          const w = extras.find((x) => x.id === d.walletId);
          return { aiLoading: false, parsed: w ? { ...merged, note: stripWalletName(merged.note, w.name) } : merged };
        }),
      );
    }
  };

  // ── Scan struk ──
  const startScan = async (source: ReceiptSource) => {
    let photo: Awaited<ReturnType<typeof pickReceiptPhoto>>;
    try {
      photo = await pickReceiptPhoto(source);
    } catch (e) {
      showToast(receiptErrorMessage(e));
      return;
    }
    if (!photo) return;
    const id = String(++seq.current);
    setDrafts((ds) => [...ds, {
      id, raw: 'Foto struk', parsed: EMPTY, aiLoading: true, touched: false, saving: null, saved: null, error: null,
      walletId: params.walletId ?? null,
      receipt: { uri: photo.uri, date: null },
    }]);
    try {
      const r = await scanReceipt(photo);
      patch(id, (d) => ({
        aiLoading: false,
        receipt: { uri: photo.uri, date: r.date },
        ...(d.touched || d.saved ? {} : {
          parsed: { ...d.parsed, amount: r.total, categorySlug: r.categorySlug, note: r.merchant, confidence: r.total ? 'high' : 'low' },
        }),
        error: !r.isReceipt ? 'Foto ini sepertinya bukan struk. Isi manual atau foto ulang.'
          : r.total ? null : 'Total belum terbaca. Isi nominalnya manual.',
      }));
    } catch (e) {
      patch(id, { aiLoading: false, error: receiptErrorMessage(e) });
    }
  };

  const askScan = () => {
    if (Platform.OS === 'web') return void startScan('library');
    Alert.alert('Scan struk', 'Ambil foto struk dari mana?', [
      { text: 'Kamera', onPress: () => startScan('camera') },
      { text: 'Galeri', onPress: () => startScan('library') },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  // Dibuka dari tombol "Scan struk" di Beranda: langsung buka kamera
  const autoScan = useRef(false);
  useEffect(() => {
    if (autoScan.current || (params.scan !== 'camera' && params.scan !== 'library')) return;
    autoScan.current = true;
    startScan(Platform.OS === 'web' ? 'library' : params.scan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.scan]);

  // ── Catat lewat suara ──
  const handleVoice = async (uri: string, ms: number) => {
    const id = String(++seq.current);
    const label = `Rekaman ${clock(Math.max(1, Math.round(ms / 1000)))}`;
    setDrafts((ds) => [...ds, {
      id, raw: label, parsed: EMPTY, aiLoading: true, touched: false, saving: null, saved: null, error: null,
      voice: 'pending', walletId: params.walletId ?? null,
    }]);
    try {
      const r = await transcribeVoice(uri, extras.map((w) => w.name));
      if (r.intent === 'question' && !incomeMode) {
        patch(id, { raw: r.transcript, voice: 'done', qa: {} });
        askCouplet({ mode: 'question', question: r.transcript, context: assistant.build() })
          .then((answer) => patch(id, { aiLoading: false, qa: { answer } }))
          .catch((e) => patch(id, { aiLoading: false, qa: { error: assistantErrorMessage(e) } }));
        return;
      }
      // Tidak ada transaksi yang tertangkap AI → coba parser lokal atas transkripnya
      const items = r.items.length ? r.items : [null];
      const next: Draft[] = items.map((it, i) => {
        const parsed: ParsedInput = it
          ? { amount: it.amount, kind: it.kind, categorySlug: it.categorySlug, note: it.note, walletHint: it.walletHint,
            confidence: it.amount ? 'high' : 'low', assumedThousands: false }
          : parseQuickInput(r.transcript);
        if (incomeMode && parsed.kind === 'expense') {
          parsed.kind = 'income';
          parsed.categorySlug = 'pemasukan';
        }
        const named = it ? extras.find((w) => w.name === it.wallet) ?? null : matchWallet(r.transcript, extras);
        if (named) parsed.note = stripWalletName(parsed.note, named.name);
        return {
          id: i === 0 ? id : String(++seq.current), raw: r.transcript, parsed, aiLoading: false, touched: false,
          saving: null, saved: null, error: null, walletId: named?.id ?? params.walletId ?? null, voice: i === 0 ? 'done' : 'follow',
        };
      });
      setDrafts((ds) => ds.flatMap((d) => (d.id === id ? next : [d])));
    } catch (e) {
      patch(id, { aiLoading: false, voice: 'done', qa: { error: voiceErrorMessage(e) } });
    }
  };
  const voice = useVoiceRecorder(
    (uri, ms) => { void handleVoice(uri, ms); },
    (e) => showToast(voiceErrorMessage(e)),
  );

  const save = (d: Draft, w: Wallet | null | undefined) => {
    if (!w || !d.parsed.amount) return;
    patch(d.id, { saving: w.id, error: null });
    add.mutate(
      {
        wallet_id: w.id,
        amount: d.parsed.amount,
        kind: d.parsed.kind,
        category_slug: d.parsed.categorySlug,
        note: d.parsed.note || getCategory(d.parsed.categorySlug).name,
        raw_input: d.receipt ? undefined : d.raw,
        source: d.receipt ? 'receipt' : 'chat',
        occurred_at: d.receipt?.date ? receiptDateToIso(d.receipt.date) : undefined,
      },
      {
        onSuccess: (tx) => {
          haptic('success');
          patch(d.id, { saving: null, saved: { wallet: w.type, txId: tx.id, name: w.is_main === false ? w.name : walletLabel(w.type) } });
        },
        onError: (e) => patch(d.id, { saving: null, error: friendlyError(e) }),
      },
    );
  };

  const undo = (d: Draft) => {
    if (!d.saved) return;
    del.mutate(d.saved.txId, { onSuccess: () => patch(d.id, { saved: null }) });
  };

  const defaultWallet: WalletType =
    params.wallet === 'shared' || params.wallet === 'private' ? params.wallet : profile.data?.default_wallet ?? 'shared';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Grain />
      <View style={styles.header}>
        <Txt variant="title">{incomeMode ? 'Catat pemasukan' : 'Catat'}</Txt>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.close} accessibilityLabel="Tutup">
          <Ph name="x" size={22} color={colors.ink} />
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <Pills<Mode>
          value={mode ?? 'chat'}
          onChange={setMode}
          options={[{ value: 'chat', label: 'Chat', icon: 'chat-circle-text' }, { value: 'keypad', label: 'Keypad', icon: 'calculator' }]}
        />
        <View style={{ marginTop: space.sm }}><OfflineBanner /></View>
      </View>

      {mode === null ? <View style={{ flex: 1 }} /> : mode === 'keypad' ? (
        <SpeedKeypad defaultWallet={defaultWallet} initialKind={incomeMode ? 'income' : 'expense'} presetWalletId={params.walletId} />
      ) : (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={{ padding: space.lg, gap: space.md, flexGrow: 1, justifyContent: 'flex-end' }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
          {drafts.length === 0 && !text ? (
            <View style={{ gap: space.sm }}>
              <Txt variant="label">Tulis bebas, misalnya</Txt>
              <View style={styles.repeatWrap}>
                {(incomeMode ? INCOME_EXAMPLES : EXPENSE_EXAMPLES).map((e) => (
                  <Pressable key={e} onPress={() => setText(e)} accessibilityRole="button"
                    accessibilityLabel={`Contoh: ${e}. Ketuk untuk mengisi kolom`}
                    style={({ pressed }) => [styles.repeatChip, styles.exampleChip, pressed && { borderColor: colors.accent }]}>
                    <Txt variant="label" color={colors.inkSoft} numberOfLines={1}>{e}</Txt>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {drafts.length === 0 && repeats.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <Txt variant="label">Catat lagi</Txt>
              <View style={styles.repeatWrap}>
                {repeats.map((t) => {
                  const c = getCategory(t.category_slug);
                  return (
                    <Pressable key={t.id} onPress={() => repeat(t)} accessibilityRole="button"
                      accessibilityLabel={`Catat lagi ${t.note || c.name}, ${formatRupiah(t.amount)}`}
                      style={({ pressed }) => [styles.repeatChip, pressed && { borderColor: colors.accent }]}>
                      <CategoryIcon slug={c.slug} color={c.color} size={18} />
                      <Txt variant="label" color={colors.ink} numberOfLines={1} style={{ flexShrink: 1 }}>{t.note || c.name}</Txt>
                      <Txt variant="label" color={colors.inkSoft}>{formatRupiah(t.amount)}</Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {drafts.map((d) => (
            <Animated.View key={d.id} entering={enterUp} exiting={leave} layout={reflow} style={{ gap: space.sm }}>
              {d.voice === 'follow' ? null : d.receipt ? (
                <Image source={{ uri: d.receipt.uri }} style={styles.receiptThumb} accessibilityLabel="Foto struk" />
              ) : d.voice ? (
                <View style={[styles.userBubble, styles.voiceBubble]}>
                  <Ph name="microphone" size={16} weight="fill" color={colors.onInverse as string} />
                  <Txt color={colors.onInverse} style={{ flexShrink: 1 }}>{d.voice === 'pending' ? d.raw : `“${d.raw}”`}</Txt>
                </View>
              ) : (
                <View style={styles.userBubble}>
                  <Txt color={colors.onInverse}>{d.raw}</Txt>
                </View>
              )}
              {d.voice === 'pending' ? (
                <View style={[styles.botBubble, { flexDirection: 'row', alignItems: 'center', gap: space.sm }]}>
                  <ActivityIndicator size="small" color={colors.muted} />
                  <Txt>Sebentar, aku dengarkan dulu…</Txt>
                </View>
              ) : d.qa ? (
                <BotBubble>
                  {d.qa.answer ? (
                    <>
                      {d.qa.answer.answer}
                      {d.qa.answer.points.map((p) => `\n• ${p}`).join('')}
                    </>
                  ) : d.qa.error ? (
                    <Text maxFontSizeMultiplier={1.2} style={{ color: colors.danger }}>{d.qa.error}</Text>
                  ) : 'Sebentar, aku hitung dulu…'}
                </BotBubble>
              ) : (
              <DraftCard
                draft={d}
                defaultWallet={d.parsed.walletHint ?? defaultWallet}
                extras={extras}
                balances={balances.data}
                mainIds={{ shared: wallets.data?.shared?.id, private: wallets.data?.private?.id }}
                onChange={(p) => patch(d.id, (cur) => ({ touched: true, parsed: { ...cur.parsed, ...p } }))}
                onSave={(w) => save(d, w === 'shared' ? wallets.data?.shared : w === 'private' ? wallets.data?.private : w)}
                onUndo={() => undo(d)}
              />
              )}
            </Animated.View>
          ))}
        </ScrollView>

        {voice.active ? (
          <View style={styles.inputBar}>
            <Pressable onPress={voice.cancel} style={styles.camera} accessibilityRole="button" accessibilityLabel="Batalkan rekaman">
              <Ph name="trash" size={22} color={colors.danger as string} />
            </Pressable>
            <View style={[styles.input, styles.recording]} accessibilityLiveRegion="polite">
              <View style={styles.recDot} />
              <Txt variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{clock(voice.seconds)}</Txt>
              <Txt variant="caption" style={{ flex: 1 }} numberOfLines={1}>Merekam, maks. {clock(MAX_VOICE_SECONDS)}</Txt>
            </View>
            <Pressable onPress={voice.stop} style={styles.send} accessibilityRole="button" accessibilityLabel="Selesai merekam">
              <Ph name="stop" size={20} weight="fill" color={colors.onPrimary as string} />
            </Pressable>
          </View>
        ) : (
        <View style={styles.inputBar}>
          <Pressable onPress={askScan} style={styles.camera} accessibilityRole="button" accessibilityLabel="Scan struk">
            <Ph name="camera" size={24} color={colors.accent as string} />
          </Pressable>
          <TextInput maxFontSizeMultiplier={1.35}
            value={text}
            onChangeText={setText}
            placeholder={incomeMode ? 'Catat pemasukan' : 'Catat pengeluaran'}
            placeholderTextColor={colors.muted}
            {...inputFocus.props}
            style={[styles.input, inputFocus.ring]}
            autoFocus
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={() => submit()}
            autoCorrect={false}
          />
          {text.trim() ? (
            <Pressable onPress={() => submit()} style={styles.send} accessibilityRole="button" accessibilityLabel="Kirim">
              <Ph name="arrow-up" size={22} weight="bold" color={colors.onPrimary as string} />
            </Pressable>
          ) : (
            <Pressable onPress={voice.start} disabled={voice.starting} style={[styles.send, voice.starting && { opacity: 0.5 }]}
              accessibilityRole="button" accessibilityLabel="Catat lewat suara">
              <Ph name="microphone" size={22} weight="fill" color={colors.onPrimary as string} />
            </Pressable>
          )}
        </View>
        )}
      </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function BotBubble({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.botBubble}>
      <Txt style={{ lineHeight: 21 }}>{children}</Txt>
    </View>
  );
}

function DraftCard({ draft, defaultWallet, extras, balances, mainIds, onChange, onSave, onUndo }: {
  draft: Draft;
  mainIds: Record<WalletType, string | undefined>;
  defaultWallet: WalletType;
  extras: Wallet[];
  balances?: Map<string, number>;
  onChange: (p: Partial<ParsedInput>) => void;
  onSave: (w: WalletType | Wallet) => void;
  onUndo: () => void;
}) {
  const [pickCategory, setPickCategory] = useState(false);
  const pendingIds = new Set(useOffline().items.map((i) => i.id));
  const [editAmount, setEditAmount] = useState(false);
  const { parsed } = draft;
  const cat = getCategory(parsed.categorySlug);

  if (draft.saved) {
    const c = walletColor(draft.saved.wallet);
    const queued = pendingIds.has(draft.saved.txId);
    return (
      <Animated.View key="saved" entering={swapIn} style={[styles.savedCard, { backgroundColor: c.bg }]}>
        <Ph name="check-circle" size={22} weight="fill" color={c.deep} />
        <View style={{ flex: 1 }}>
          <Txt variant="heading" color={c.deep}>{queued ? `Disimpan di HP untuk ${draft.saved.name}` : `Tersimpan di ${draft.saved.name}`}</Txt>
          <Txt variant="caption">{parsed.note || cat.name}, {formatRupiah(parsed.amount ?? 0)}</Txt>
        </View>
        <Pressable onPress={onUndo} hitSlop={10}><Txt variant="label" color={colors.accent}>Urungkan</Txt></Pressable>
      </Animated.View>
    );
  }

  return (
    <View key="card" style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Pressable onPress={() => setPickCategory((v) => !v)} style={[styles.catIcon, { backgroundColor: cat.color + '22' }]}
          accessibilityLabel="Ganti kategori">
          <CategoryIcon slug={cat.slug} color={cat.color} size={28} />
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <TextInput maxFontSizeMultiplier={1.35}
            value={parsed.note}
            onChangeText={(note) => onChange({ note })}
            placeholder={cat.name}
            placeholderTextColor={colors.muted}
            style={styles.noteInput}
          />
          <Pressable onPress={() => setPickCategory((v) => !v)} hitSlop={6} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Txt variant="caption" color={colors.accent} numberOfLines={1} style={{ flexShrink: 0 }}>{cat.name} ▾</Txt>
            {draft.aiLoading ? (
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1, minWidth: 0 }}>
                <ActivityIndicator size="small" color={colors.muted} />
                <Txt variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>Membaca…</Txt>
              </View>
            ) : null}
          </Pressable>
        </View>
        <Pressable
          onPress={() => onChange({ kind: parsed.kind === 'expense' ? 'income' : 'expense', categorySlug: parsed.kind === 'expense' ? 'pemasukan' : parsed.categorySlug === 'pemasukan' ? 'lainnya' : parsed.categorySlug })}
          accessibilityRole="button" accessibilityLabel={`${parsed.kind === 'income' ? 'Pemasukan' : 'Pengeluaran'}, ketuk untuk ganti`}
          style={[styles.kindChip, parsed.kind === 'income' && { backgroundColor: colors.successSoft }]}>
          <Txt variant="caption" color={parsed.kind === 'income' ? colors.success : colors.inkSoft}>
            {parsed.kind === 'income' ? 'Pemasukan' : 'Pengeluaran'}
          </Txt>
          <Ph name="arrows-left-right" size={14} color={(parsed.kind === 'income' ? colors.success : colors.muted) as string} />
        </Pressable>
      </View>

      {pickCategory ? (
        <View style={styles.catGrid}>
          {CATEGORIES.map((c) => (
            <Pressable key={c.slug}
              onPress={() => { onChange({ categorySlug: c.slug, kind: c.slug === 'pemasukan' ? 'income' : 'expense' }); setPickCategory(false); }}
              style={[styles.catChip, c.slug === parsed.categorySlug && { borderColor: colors.accent, backgroundColor: colors.selectedSoft }]}>
              <IconLabel icon={CATEGORY_ICON[c.slug]} color={readableOn(c.color)} size={15} gap={6}>
                <Txt variant="caption" color={colors.ink}>{c.name}</Txt>
              </IconLabel>
            </Pressable>
          ))}
        </View>
      ) : null}

      {editAmount || parsed.amount === null ? (
        <View style={styles.amountEdit}>
          <Txt variant="title" color={colors.muted}>Rp</Txt>
          <TextInput maxFontSizeMultiplier={1.35}
            autoFocus={editAmount}
            keyboardType="number-pad"
            value={parsed.amount ? String(parsed.amount) : ''}
            onChangeText={(t) => onChange({ amount: digitsToNumber(t) || null, assumedThousands: false })}
            onBlur={() => setEditAmount(false)}
            placeholder="Berapa?"
            placeholderTextColor={colors.muted}
            style={styles.amountInput}
          />
        </View>
      ) : (
        <Pressable onPress={() => setEditAmount(true)} accessibilityLabel="Ubah nominal">
          <Txt variant="display" style={{ fontSize: 32 }} color={parsed.kind === 'income' ? colors.success : colors.ink}>
            {formatRupiah(parsed.amount)}
          </Txt>
          {parsed.assumedThousands ? (
            <Txt variant="caption" color={colors.accent}>Maksudnya {formatRupiah(parsed.amount)}? Ketuk angkanya untuk mengubah.</Txt>
          ) : null}
        </Pressable>
      )}
      {parsed.assumedThousands ? null : (
        <AmountWarning amount={parsed.amount} slug={parsed.categorySlug} kind={parsed.kind} />
      )}

      {draft.receipt?.date ? (
        <View style={styles.dateChip}>
          <Ph name="calendar-blank" size={15} color={colors.accent as string} />
          <Txt variant="caption" color={colors.selectedInk}>Tanggal struk: {dayLabel(new Date(receiptDateToIso(draft.receipt.date)))}</Txt>
        </View>
      ) : null}
      {draft.error ? <Txt variant="caption" color={colors.danger}>{draft.error}</Txt> : null}

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {(['shared', 'private'] as const).map((w) => {
          const c = walletColor(w);
          const primary = w === defaultWallet && !draft.walletId;
          return (
            <PressScale
              key={w}
              disabled={!parsed.amount || !!draft.saving}
              onPress={() => onSave(w)}
              style={[
                styles.walletBtn,
                primary ? { backgroundColor: c.fg } : { backgroundColor: c.bg },
                (!parsed.amount) && { opacity: 0.4 },
              ]}>
              {draft.saving && draft.saving === mainIds[w] ? (
                <ActivityIndicator color={primary ? colors.onInk : c.fg} />
              ) : (
                <IconLabel icon={w === 'shared' ? 'heart' : 'lock-simple'} weight="fill" size={16} gap={7} color={primary ? colors.onInk : c.deep}>
                  <Txt variant="heading" style={{ fontSize: 15 }} color={primary ? colors.onInk : c.deep}>
                    {w === 'shared' ? 'Bersama' : 'Pribadi'}
                  </Txt>
                </IconLabel>
              )}
            </PressScale>
          );
        })}
      </View>
      <WalletChips
        wallets={extras}
        balances={balances}
        highlightId={draft.walletId}
        savingId={draft.saving}
        disabled={!parsed.amount || !!draft.saving}
        onPick={onSave}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: space.lg, paddingVertical: space.md,
  },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  botBubble: {
    alignSelf: 'flex-start', maxWidth: '88%', backgroundColor: colors.surface, padding: space.md + 2,
    borderRadius: radius.lg, borderBottomLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
  userBubble: {
    alignSelf: 'flex-end', maxWidth: '80%', backgroundColor: colors.ink, paddingHorizontal: space.lg,
    paddingVertical: space.md, borderRadius: radius.lg, borderBottomRightRadius: 6,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.xl, gap: space.lg,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
  savedCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md + 2 },
  catIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  noteInput: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink, padding: 0 },
  kindChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill, paddingHorizontal: 10,
  },
  repeatWrap: { gap: space.sm, alignItems: 'flex-start' },
  exampleChip: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  repeatChip: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, maxWidth: '100%', paddingHorizontal: 14,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    borderRadius: radius.pill, paddingHorizontal: 10, minHeight: 40, justifyContent: 'center', borderWidth: 1.5,
    borderColor: colors.border, backgroundColor: colors.surface,
  },
  amountEdit: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  amountInput: { flex: 1, fontFamily: fonts.display, fontSize: 34, color: colors.ink, padding: 0 },
  walletBtn: { flex: 1, height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  voiceBubble: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recording: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderColor: colors.danger },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  inputBar: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg,
    paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  input: {
    minWidth: 0,
    flex: 1, height: 50, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: space.lg,
    fontFamily: fonts.medium, fontSize: 16, color: colors.ink, borderWidth: 1, borderColor: colors.border,
  },
  camera: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  receiptThumb: {
    alignSelf: 'flex-end', width: 132, height: 176, borderRadius: radius.lg, borderBottomRightRadius: 6,
    backgroundColor: colors.surface,
  },
  dateChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.selectedSoft,
    borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5,
  },
  send: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.primaryEdge,
  },
});
