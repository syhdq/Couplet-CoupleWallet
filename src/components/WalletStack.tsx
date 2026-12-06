import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate, interpolateColor, Extrapolation, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Ph, ProviderIcon } from '@/components/Icon';
import { Avatar, Txt } from '@/components/ui';
import type { Profile, WalletType } from '@/features/types';
import type { SafeToSpend } from '@/lib/budget';
import { formatCompact, formatRupiah } from '@/lib/money';
import type { ProviderInfo } from '@/lib/providers';
import { fonts, space } from '@/theme/tokens';

export const CARD_HEIGHT = 172;
/** Seberapa banyak tiap kartu belakang mengintip di atas kartu depan, menurut jumlah lapis. */
const STEPS = [0, 46, 38, 32];
const MAX_LAYERS = 3;
const CARD_RADIUS = 44;
const SWIPE_DISTANCE = 70;
const SWIPE_VELOCITY = 600;
const SPRING = { damping: 18, stiffness: 190, mass: 0.9 };

/** Kartu utama (Bersama/Pribadi, menampilkan jatah aman) atau dompet tambahan (GoPay, DANA, … menampilkan saldo). */
export type StackCard =
  | { key: string; kind: 'main'; type: WalletType; safe: SafeToSpend; members: (Profile | null | undefined)[] }
  | { key: string; kind: 'extra'; type: WalletType; name: string; provider: ProviderInfo; balance: number };

/**
 * Palet tumpukan "harbor": kartu depan paling terang, tiap lapis di belakangnya makin gelap.
 * Warna mengikuti posisi di tumpukan, bukan dompetnya; identitas dompet ada di nama & ikonnya.
 */
const DEPTH_FILL = ['#B6BEC1', '#9BA8AB', '#4A5C6A', '#253745', '#11212D'];
const DEPTH_STOPS = DEPTH_FILL.map((_, i) => i);
/** Teks nama di strip yang mengintip: gelap di kartu terang, terang di kartu gelap. */
const NAME_INK = ['#06141B', '#06141B', '#E3E7E6', '#B6BEC1', '#9BA8AB'];
const INK = '#06141B';
const INK_SOFT = 'rgba(6,20,27,0.72)';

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
  const layers = Math.min(n - 1, MAX_LAYERS);
  const step = STEPS[layers];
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
        { scale: 1 - 0.02 * Math.min(v, layers + 1) },
      ],
    };
  });
  // Warna kartu & nama ikut beranimasi saat kartu maju/mundur di tumpukan
  const fill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(d.get(), DEPTH_STOPS, DEPTH_FILL),
  }));
  const nameInk = useAnimatedStyle(() => ({
    color: interpolateColor(d.get(), DEPTH_STOPS, NAME_INK),
  }));
  // Ikon dompet hanya terbaca di atas kartu terang (depan): ciut dan pudar saat kartu mundur
  const iconSlot = useAnimatedStyle(() => ({
    width: interpolate(d.get(), [0, 0.6], [22, 0], Extrapolation.CLAMP),
    opacity: interpolate(d.get(), [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  const name = cardLabel(card);
  const extra = card.kind === 'extra';
  // Isi kartu hanya terbaca saat di depan (kartu paling terang), jadi tintanya selalu gelap
  const ink = INK;
  const soft = INK_SOFT;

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
          ? `${name}, ${label} ${formatRupiah(big)}. Ketuk untuk ${extra ? 'detail' : 'rincian dan riwayat'}`
          : `Pindah ke ${name}`}
        style={({ pressed }) => [{ flex: 1 }, pressed && front && { transform: [{ scale: 0.985 }] }]}>
        <Animated.View style={[styles.card, fill]}>
          {/* Cahaya lembut dari atas, seperti permukaan matte */}
          <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.6 }} style={StyleSheet.absoluteFill} />

          <View style={styles.top}>
            <View style={styles.nameRow}>
              <Animated.View style={[styles.iconSlot, iconSlot]}>
                {card.kind === 'main'
                  ? <Ph name={card.type === 'shared' ? 'heart' : 'lock-simple'} size={16} weight="fill" color={INK} />
                  : <ProviderIcon provider={card.provider.id} size={17} weight="fill" color={INK} />}
              </Animated.View>
              <Animated.Text style={[styles.name, nameInk]} numberOfLines={1}>{name}</Animated.Text>
            </View>
            {card.kind === 'main' && card.type === 'shared' ? (
              <View style={{ flexDirection: 'row' }}>
                {card.members.filter(Boolean).map((m, i) => (
                  <View key={m!.id} style={{ marginLeft: i ? -9 : 0 }}>
                    <Avatar value={m!.avatar_emoji} size={24} bg="rgba(255,255,255,0.6)" ring="rgba(6,20,27,0.14)" color="#10202B" />
                  </View>
                ))}
              </View>
            ) : (
              <Animated.Text style={[styles.tag, nameInk]}>
                {card.kind === 'main' ? 'Hanya kamu' : card.type === 'shared' ? 'Bersama' : 'Pribadi'}
              </Animated.Text>
            )}
          </View>

          <View>
            <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }}>{label}</Txt>
            <Text maxFontSizeMultiplier={1.2} style={[styles.amount, { color: ink }, over && { color: '#8A2A1C' }]}
              numberOfLines={1} adjustsFontSizeToFit>
              {big < 0 ? '−' : ''}{formatRupiah(Math.abs(big))}
            </Text>
          </View>

          <View style={styles.bottom}>
            <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }} numberOfLines={1}>{foot[0]}</Txt>
            <Txt variant="caption" color={soft} style={{ fontFamily: fonts.semibold }} numberOfLines={1}>{foot[1]}</Txt>
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    position: 'absolute', left: 0, right: 0, top: 0, height: CARD_HEIGHT, borderRadius: CARD_RADIUS,
    // Tiap kartu menjatuhkan bayangan lembut ke kartu di belakangnya
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: -6 }, elevation: 10,
  },
  card: {
    flex: 1, borderRadius: CARD_RADIUS, paddingHorizontal: 30, paddingTop: 11, paddingBottom: space.lg,
    justifyContent: 'space-between', overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 24 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  iconSlot: { overflow: 'hidden', justifyContent: 'center' },
  name: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14 },
  tag: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 17, opacity: 0.72 },
  amount: { fontFamily: fonts.display, fontSize: 34, lineHeight: 42, letterSpacing: -1.3 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
