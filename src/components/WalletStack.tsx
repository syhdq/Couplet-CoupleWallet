import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePanGesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar, Txt } from '@/components/ui';
import type { Profile, WalletType } from '@/features/types';
import type { SafeToSpend } from '@/lib/budget';
import { formatCompact, formatRupiah } from '@/lib/money';
import { colors, fonts, radius, space } from '@/theme/tokens';

export const CARD_HEIGHT = 196;
/** Seberapa banyak kartu belakang mengintip di atas kartu depan. */
const PEEK = 54;
const SWIPE_DISTANCE = 70;
const SWIPE_VELOCITY = 600;
const SPRING = { damping: 18, stiffness: 190, mass: 0.9 };

export type WalletCardData = {
  type: WalletType;
  safe: SafeToSpend;
  members: (Profile | null | undefined)[];
};

const GRADIENT: Record<WalletType, [string, string, string]> = {
  shared: ['#EBCF8A', '#D4AF61', '#A9843A'],
  private: ['#E2E7EE', '#BCC5D1', '#8E99A8'],
};

const tick = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync();
};

/**
 * Dua kartu dompet bertumpuk. Geser kartu depan ke samping, atau ketuk kartu yang
 * mengintip di belakang, untuk berpindah dompet. Animasi jalan di UI thread.
 */
export function WalletStack({ cards, active, onChange, onPressFront }: {
  cards: Record<WalletType, WalletCardData>;
  active: WalletType;
  onChange: (w: WalletType) => void;
  onPressFront: (w: WalletType) => void;
}) {
  // pos: 1 = di depan, 0 = di belakang. x: geseran horizontal.
  const sharedPos = useSharedValue(active === 'shared' ? 1 : 0);
  const privatePos = useSharedValue(active === 'private' ? 1 : 0);
  const sharedX = useSharedValue(0);
  const privateX = useSharedValue(0);
  const other: WalletType = active === 'shared' ? 'private' : 'shared';

  // Sinkronkan animasi dengan dompet aktif (dari geser, ketuk, atau pil di bawah)
  useEffect(() => {
    const [inPos, outPos] = active === 'shared' ? [sharedPos, privatePos] : [privatePos, sharedPos];
    inPos.set(withSpring(1, SPRING));
    outPos.set(withDelay(60, withSpring(0, SPRING)));
  }, [active, sharedPos, privatePos]);

  const switchTo = (w: WalletType, dir: 1 | -1) => {
    if (w === active) return;
    tick();
    // Kartu yang keluar terlempar ke samping lalu kembali ke belakang tumpukan
    const outX = active === 'shared' ? sharedX : privateX;
    outX.set(withSequence(withTiming(dir * 150, { duration: 140 }), withSpring(0, SPRING)));
    onChange(w);
  };

  // Lepas jari setelah menggeser tidak boleh ikut terbaca sebagai ketukan kartu
  const dragging = useRef(false);
  const markDrag = (on: boolean) => {
    if (on) dragging.current = true;
    else setTimeout(() => { dragging.current = false; }, 350);
  };
  const press = (type: WalletType) => {
    if (dragging.current) return;
    if (type === active) onPressFront(type);
    else switchTo(type, 1);
  };

  const frontX = active === 'shared' ? sharedX : privateX;
  const pan = usePanGesture({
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
      frontX.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      const go = Math.abs(e.translationX) > SWIPE_DISTANCE || Math.abs(e.velocityX) > SWIPE_VELOCITY;
      if (go) {
        scheduleOnRN(switchTo, other, e.translationX < 0 ? -1 : 1);
      } else {
        frontX.set(withSpring(0, SPRING));
      }
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.stack}>
        {(['shared', 'private'] as const).map((type) => (
          <WalletCard
            key={type}
            data={cards[type]}
            pos={type === 'shared' ? sharedPos : privatePos}
            x={type === 'shared' ? sharedX : privateX}
            front={type === active}
            onPress={() => press(type)}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

function WalletCard({ data, pos, x, front, onPress }: {
  data: WalletCardData;
  pos: SharedValue<number>;
  x: SharedValue<number>;
  front: boolean;
  onPress: () => void;
}) {
  const { type, safe, members } = data;
  const shared = type === 'shared';

  const style = useAnimatedStyle(() => ({
    zIndex: pos.get() > 0.5 ? 2 : 1,
    transform: [
      { translateY: interpolate(pos.get(), [0, 1], [0, PEEK]) },
      { translateX: x.get() },
      { rotateZ: `${x.get() / 28}deg` },
      { scale: interpolate(pos.get(), [0, 1], [0.9, 1]) },
    ],
  }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(pos.get(), [0, 1], [0.45, 0]) }));

  const over = safe.hasBudget && safe.remainingToday < 0;
  const label = !safe.hasBudget ? 'Terpakai bulan ini' : over ? 'Lewat jatah hari ini' : 'Aman dipakai hari ini';
  const big = !safe.hasBudget ? safe.spentThisMonth : Math.abs(safe.remainingToday);

  return (
    <Animated.View style={[styles.cardWrap, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={front
          ? `${shared ? 'Dompet Bersama' : 'Dompet Pribadi'}, ${label} ${formatRupiah(big)}. Ketuk untuk lihat riwayat`
          : `Pindah ke ${shared ? 'Dompet Bersama' : 'Dompet Pribadi'}`}
        style={({ pressed }) => [{ flex: 1 }, pressed && front && { transform: [{ scale: 0.985 }] }]}>
        <LinearGradient colors={GRADIENT[type]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
          {/* Kilau tipis diagonal, seperti kartu logam */}
          <View style={styles.sheen} />

          <View style={styles.top}>
            <Text style={styles.name}>{shared ? '💑  Dompet Bersama' : '🔒  Dompet Pribadi'}</Text>
            {shared ? (
              <View style={{ flexDirection: 'row' }}>
                {members.filter(Boolean).map((m, i) => (
                  <View key={m!.id} style={{ marginLeft: i ? -10 : 0 }}>
                    <Avatar emoji={m!.avatar_emoji} size={28} bg="rgba(255,255,255,0.55)" ring="rgba(21,19,15,0.15)" />
                  </View>
                ))}
              </View>
            ) : (
              <Txt variant="caption" color="rgba(21,19,15,0.6)" style={{ fontFamily: fonts.semibold }}>Hanya kamu</Txt>
            )}
          </View>

          <View>
            <Txt variant="caption" color="rgba(21,19,15,0.62)" style={{ fontFamily: fonts.semibold }}>{label}</Txt>
            <Text style={[styles.amount, over && { color: '#7A2418' }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupiah(big)}
            </Text>
          </View>

          <View style={styles.bottom}>
            <Txt variant="caption" color="rgba(21,19,15,0.7)" style={{ fontFamily: fonts.semibold }}>
              {safe.hasBudget ? `Jatah harian ${formatCompact(safe.dailyAllowance)}` : 'Budget belum diatur'}
            </Txt>
            <Txt variant="caption" color="rgba(21,19,15,0.7)" style={{ fontFamily: fonts.semibold }}>
              {safe.hasBudget
                ? `Sisa ${formatCompact(Math.max(0, safe.remainingMonth))} dari ${formatCompact(safe.budget)}`
                : `${safe.daysLeft} hari lagi`}
            </Txt>
          </View>
        </LinearGradient>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stack: { height: CARD_HEIGHT + PEEK, marginTop: space.xs },
  cardWrap: { position: 'absolute', left: 0, right: 0, top: 0, height: CARD_HEIGHT },
  card: {
    flex: 1, borderRadius: radius.xl, padding: space.xl, justifyContent: 'space-between', overflow: 'hidden',
  },
  sheen: {
    position: 'absolute', width: 220, height: 420, top: -120, right: -40, borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.14)', transform: [{ rotateZ: '35deg' }],
  },
  shade: { backgroundColor: colors.bg, borderRadius: radius.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.onInk },
  amount: { fontFamily: fonts.display, fontSize: 44, lineHeight: 50, color: colors.onInk, letterSpacing: -0.5 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between' },
});
