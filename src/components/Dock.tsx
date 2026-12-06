import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ph, type PhName } from '@/components/Icon';
import { PressScale } from '@/components/PressScale';
import { Txt } from '@/components/ui';
import { getActiveWallet } from '@/features/activeWallet';
import { hapticTap } from '@/lib/haptics';
import { colors, DOCK_GAP, DOCK_HEIGHT, edge, fonts, radius, shadow, space } from '@/theme/tokens';

// Aktif = bobot fill, tidak aktif = regular: pasangan Phosphor yang memang dirancang untuk ini
const ITEMS: Record<string, { label: string; icon: PhName }> = {
  index: { label: 'Beranda', icon: 'house' },
  transactions: { label: 'Transaksi', icon: 'receipt' },
  report: { label: 'Laporan', icon: 'chart-pie' },
  plan: { label: 'Rencana', icon: 'flag' },
};

const tap = hapticTap;

/**
 * Dock mengambang. Jaraknya dari bawah mengikuti inset sistem, jadi tidak tertutup
 * navigation bar Android (3 tombol maupun gesture) atau home indicator iPhone.
 */
export function Dock({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  // Di layar sempit tombol tengah cukup ikon "+" supaya 4 tab tetap muat
  const wide = useWindowDimensions().width >= 400;
  const routes = state.routes.filter((r) => r.name in ITEMS);
  const activeName = state.routes[state.index]?.name;
  // Dari Beranda: catat ke kartu yang sedang di depan (sama dengan tombol di kartu)
  const add = (extra?: { mode: 'keypad' }) => {
    tap();
    const target = activeName === 'index' ? getActiveWallet() : null;
    router.push({ pathname: '/quick-add', params: { ...(target ?? {}), ...(extra ?? {}) } });
  };

  const tab = (name: string) => {
    const route = routes.find((r) => r.name === name);
    if (!route) return null;
    const item = ITEMS[name];
    const active = activeName === name;
    return (
      <PressScale
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={item.label}
        onPress={() => { tap(); navigateToTab(route.key); }}
        scale={0.92} dim={1}
        style={styles.tab}>
        <Ph name={item.icon} size={24} weight={active ? 'fill' : 'regular'} color={(active ? colors.accent : colors.muted) as string} />
        <Txt variant="caption" maxFontSizeMultiplier={1.15} color={active ? colors.accent : colors.muted} style={styles.tabLabel}>{item.label}</Txt>
        <Animated.View style={[styles.dot, { opacity: active ? 1 : 0, transform: [{ scale: active ? 1 : 0.4 }], transitionProperty: ['opacity', 'transform'], transitionDuration: 180, transitionTimingFunction: 'ease-out' }]} />
      </PressScale>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, DOCK_GAP) + 4 }]}>
      <View style={styles.dock}>
        {tab('index')}
        {tab('transactions')}
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi"
          accessibilityHint="Tekan lama untuk langsung membuka keypad"
          onPress={() => add()}
          onLongPress={() => add({ mode: 'keypad' })}
          scale={0.94} dim={1}
          style={[styles.add, !wide && styles.addRound]}>
          <LinearGradient pointerEvents="none" colors={[colors.primaryTop, colors.primary]}
            style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]} />
          <Ph name="plus" size={wide ? 20 : 26} weight="bold" color={colors.onPrimary} />
          {wide ? <Txt maxFontSizeMultiplier={1.15} style={styles.addLabel} color={colors.onPrimary}>Catat</Txt> : null}
        </PressScale>
        {tab('report')}
        {tab('plan')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  dock: {
    height: DOCK_HEIGHT, width: '100%', maxWidth: 420, borderRadius: radius.pill, backgroundColor: colors.dock,
    ...edge,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, ...shadow.dock,
  },
  tab: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 1 },
  tabLabel: { fontSize: 10.5, lineHeight: 14 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent, marginTop: 2 },
  add: {
    height: 48, paddingHorizontal: 22, borderRadius: radius.pill, backgroundColor: colors.primary,
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: colors.primaryEdge,
    shadowColor: colors.accent, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 3 }, elevation: 6,
  },
  addRound: { width: 52, height: 52, paddingHorizontal: 0, justifyContent: 'center', borderRadius: 26, marginHorizontal: 2 },
  addLabel: { fontFamily: fonts.bold, fontSize: 16 },
});
