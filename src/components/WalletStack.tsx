import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate, Extrapolation, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar, Txt } from '@/components/ui';
import type { Profile, WalletType } from '@/features/types';
import type { SafeToSpend } from '@/lib/budget';
import { formatCompact, formatRupiah } from '@/lib/money';
import type { ProviderInfo } from '@/lib/providers';
import { colors, fonts, radius, space } from '@/theme/tokens';

export const CARD_HEIGHT = 172;
/** Seberapa banyak tiap kartu belakang mengintip di atas kartu depan (1 lapis vs 2 lapis). */
const STEP_ONE = 44;
const STEP_TWO = 34;
const SWIPE_DISTANCE = 70;
const SWIPE_VELOCITY = 600;
const SPRING = { damping: 18, stiffness: 190, mass: 0.9 };

/** Kartu utama (Bersama/Pribadi, menampilkan jatah aman) atau dompet tambahan (GoPay, DANA, … menampilkan saldo). */
export type StackCard =
  | { key: string; kind: 'main'; type: WalletType; safe: SafeToSpend; members: (Profile | null | undefined)[] }
  | { key: string; kind: 'extra'; type: WalletType; name: string; emoji: string; provider: ProviderInfo; balance: number };

const METAL: Record<WalletType, [string, string, string]> = {
  shared: ['#EBCF8A', '#D4AF61', '#A9843A'],
  private: ['#E2E7EE', '#BCC5D1', '#8E99A8'],
};

/** Campur dua warna hex; t = 0 → a, t = 1 → b. */
function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** Dompet tambahan: kartu gelap berwarna khas penyedianya, supaya beda jelas dari kartu logam utama. */
const tinted = (c: string): [string, string, string] => [mix(c, '#1A1815', 0.42), mix(c, '#1A1815', 0.62), mix(c, '#100F0D', 0.8)];

const tick = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync();
};

export const cardLabel = (c: StackCard) =>
  c.kind === 'extra' ? c.name : c.type === 'shared' ? 'Dompet Bersama' : 'Dompet Pribadi';

/**
 * Kartu dompet bertumpuk. Geser kartu depan ke kiri/kanan, atau ketuk kartu yang
 * mengintip di belakang, untuk berpindah dompet. Animasi jalan di UI thread.
 */
export function WalletStack({ cards, activeKey, onChange, onPressFront }: {
  cards: StackCard[];
  activeKey: string;
  onChange: (key: string) => void;
  onPressFront: (key: string) => void;
}) {
  const n = cards.length;
  const activeIndex = Math.max(0, cards.findIndex((c) => c.key === activeKey));
  const layers = Math.min(n - 1, 2);
  const step = layers === 1 ? STEP_ONE : STEP_TWO;
  const dragX = useSharedValue(0);
  // Arah & posisi lepas jari, untuk animasi kartu lama yang "terlempar" ke belakang
  const [toss, setToss] = useState({ dir: 1, fromX: 0 });

  const switchTo = (index: number, dir: 1 | -1, fromX = 0) => {
    const target = cards[((index % n) + n) % n];
    if (!target || target.key === activeKey) return;
    tick();
    setToss({ dir, fromX });
    dragX.set(0);
    onChange(target.key);
  };

  // Lepas jari setelah menggeser tidak boleh ikut terbaca sebagai ketukan kartu
  const dragging = useRef(false);
  const markDrag = (on: boolean) => {
    if (on) dragging.current = true;
    else setTimeout(() => { dragging.current = false; }, 350);
  };
  const press = (index: number) => {
    if (dragging.current) return;
    if (index === activeIndex) onPressFront(cards[index].key);
    else switchTo(index, 1);
  };

  const pan = usePanGesture({
    enabled: n > 1,
    activeOffsetX: [-12, 12],
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet';
      scheduleOnRN(markDrag, true);
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(markDrag, false);
    },
    onUpdate: (e) => {
      'worklet';
      dragX.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      const go = Math.abs(e.translationX) > SWIPE_DISTANCE || Math.abs(e.velocityX) > SWIPE_VELOCITY;
      if (go) {
        // Geser ke kiri → kartu berikutnya, ke kanan → kartu sebelumnya
        const left = e.translationX < 0;
        scheduleOnRN(switchTo, activeIndex + (left ? 1 : -1), left ? -1 : 1, e.translationX);
      } else {
        dragX.set(withSpring(0, SPRING));
      }
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={{ height: CARD_HEIGHT + layers * step, marginTop: space.xs }}>
        {cards.map((card, i) => (
          <WalletCard
            key={card.key}
            card={card}
            depth={(i - activeIndex + n) % n}
            layers={layers}
            step={step}
            dragX={dragX}
            toss={toss}
            onPress={() => press(i)}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

function WalletCard({ card, depth, layers, step, dragX, toss, onPress }: {
  card: StackCard;
  /** 0 = depan, 1..layers = mengintip, lebih dari itu = tersembunyi di belakang */
  depth: number;
  layers: number;
  step: number;
  dragX: SharedValue<number>;
  toss: { dir: number; fromX: number };
  onPress: () => void;
}) {
  const d = useSharedValue(depth);
  const x = useSharedValue(0);
  const prev = useRef(depth);
  const front = depth === 0;
  const hidden = depth > layers;

  useEffect(() => {
    if (prev.current === 0 && depth !== 0) {
      // Kartu yang keluar terlempar ke samping lalu kembali ke belakang tumpukan
      x.set(toss.fromX);
      x.set(withSequence(withTiming(toss.dir * 150, { duration: 140 }), withSpring(0, SPRING)));
    }
    prev.current = depth;
    d.set(withSpring(depth, SPRING));
  }, [depth, d, x, toss]);

  const style = useAnimatedStyle(() => {
    const v = Math.min(d.get(), layers + 1);
    const tx = x.get() + (front ? dragX.get() : 0);
    return {
      zIndex: Math.round(100 - d.get() * 10),
      opacity: interpolate(v, [layers, layers + 1], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: Math.max(0, layers - v) * step },
        { translateX: tx },
        { rotateZ: `${tx / 28}deg` },
        { scale: 1 - 0.05 * Math.min(v, layers + 1) },
      ],
    };
  });
  const shade = useAnimatedStyle(() => ({
    opacity: interpolate(d.get(), [0, 1, 2], [0, 0.4, 0.6], Extrapolation.CLAMP),
  }));

  const name = cardLabel(card);
  const extra = card.kind === 'extra';
  // Kartu logam: teks gelap. Kartu dompet tambahan (gelap): teks gading.
  const ink = extra ? colors.ink : colors.onInk;
  const soft = extra ? 'rgba(243,237,225,0.66)' : 'rgba(21,19,15,0.64)';

  let label: string;
  let big: number;
  let over = false;
  let foot: [string, string];
  if (card.kind === 'main') {
    const { safe } = card;
    over = safe.hasBudget && safe.remainingToday < 0;
    label = !safe.hasBudget ? 'Terpakai bulan ini' : over ? 'Lewat jatah hari ini' : 'Aman dipakai hari ini';
    big = !safe.hasBudget ? safe.spentThisMonth : Math.abs(safe.remainingToday);
    foot = [
      safe.hasBudget ? `Jatah harian ${formatCompact(safe.dailyAllowance)}` : 'Budget belum diatur',
      safe.hasBudget ? `Sisa ${formatCompact(Math.max(0, safe.remainingMonth))} dari ${formatCompact(card.safe.budget)}` : `${safe.daysLeft} hari lagi`,
    ];
  } else {
    label = 'Saldo';
    big = card.balance;
    over = card.balance < 0;
    foot = [card.provider.name, card.type === 'shared' ? 'Ikut hitungan Bersama' : 'Ikut hitungan Pribadi'];
  }

  return (
    <Animated.View style={[styles.cardWrap, style]} pointerEvents={hidden ? 'none' : 'auto'}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityElementsHidden={hidden}
        importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
        accessibilityLabel={front
          ? `${name}, ${label} ${formatRupiah(big)}. Ketuk untuk ${extra ? 'detail' : 'lihat riwayat'}`
          : `Pindah ke ${name}`}
        style={({ pressed }) => [{ flex: 1 }, pressed && front && { transform: [{ scale: 0.985 }] }]}>
        <LinearGradient colors={extra ? tinted(card.provider.color) : METAL[card.type]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, extra && styles.cardExtra]}>
          {/* Kilau tipis diagonal, seperti kartu logam */}
          <View style={[styles.sheen, extra && { backgroundColor: 'rgba(255,255,255,0.05)' }]} />
          {extra ? <View style={[styles.stripe, { backgroundColor: card.provider.color }]} /> : null}

          <View style={styles.top}>
            <Text style={[styles.name, { color: ink }]} numberOfLines={1}>
              {card.kind === 'main' ? (card.type === 'shared' ? '💑  ' : '🔒  ') : `${card.emoji || card.provider.emoji}  `}
              {name}
            </Text>
            {card.kind === 'main' && card.type === 'shared' ? (
              <View style={{ flexDirection: 'row' }}>
                {card.members.filter(Boolean).map((m, i) => (
                  <View key={m!.id} style={{ marginLeft: i ? -9 : 0 }}>
                    <Avatar emoji={m!.avatar_emoji} size={24} bg="rgba(255,255,255,0.55)" ring="rgba(21,19,15,0.15)" />
                  </View>
                ))}
              </View>
            ) : (
              <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }}>
                {card.kind === 'main' ? 'Hanya kamu' : card.type === 'shared' ? '💑 Bersama' : '🔒 Pribadi'}
              </Txt>
            )}
          </View>

          <View>
            <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }}>{label}</Txt>
            <Text style={[styles.amount, { color: ink }, over && { color: extra ? colors.danger : '#7A2418' }]}
              numberOfLines={1} adjustsFontSizeToFit>
              {big < 0 ? '−' : ''}{formatRupiah(Math.abs(big))}
            </Text>
          </View>

          <View style={styles.bottom}>
            <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }} numberOfLines={1}>{foot[0]}</Txt>
            <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }} numberOfLines={1}>{foot[1]}</Txt>
          </View>
        </LinearGradient>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardWrap: { position: 'absolute', left: 0, right: 0, top: 0, height: CARD_HEIGHT },
  card: {
    flex: 1, borderRadius: radius.xl, paddingHorizontal: space.xl, paddingTop: 12, paddingBottom: space.lg,
    justifyContent: 'space-between', overflow: 'hidden',
  },
  cardExtra: { borderWidth: 1, borderColor: 'rgba(243,237,225,0.08)' },
  sheen: {
    position: 'absolute', width: 200, height: 380, top: -120, right: -40, borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.14)', transform: [{ rotateZ: '35deg' }],
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  shade: { backgroundColor: colors.bg, borderRadius: radius.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 24 },
  name: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14 },
  amount: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, letterSpacing: -0.4 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
