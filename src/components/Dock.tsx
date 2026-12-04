import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui';
import { getActiveWallet } from '@/features/activeWallet';
import { colors, DOCK_GAP, DOCK_HEIGHT, edge, fonts, radius, shadow, space } from '@/theme/tokens';

const ITEMS: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; iconActive: keyof typeof Ionicons.glyphMap }> = {
  index: { label: 'Beranda', icon: 'home-outline', iconActive: 'home' },
  transactions: { label: 'Transaksi', icon: 'receipt-outline', iconActive: 'receipt' },
  report: { label: 'Laporan', icon: 'pie-chart-outline', iconActive: 'pie-chart' },
  plan: { label: 'Rencana', icon: 'flag-outline', iconActive: 'flag' },
};

const tap = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
};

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
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={item.label}
        onPress={() => { tap(); navigateToTab(route.key); }}
        style={styles.tab}>
        <Ionicons name={active ? item.iconActive : item.icon} size={22} color={(active ? colors.accent : colors.muted) as string} />
        <Txt variant="caption" maxFontSizeMultiplier={1.15} color={active ? colors.accent : colors.muted} style={styles.tabLabel}>{item.label}</Txt>
        <View style={[styles.dot, { opacity: active ? 1 : 0 }]} />
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, DOCK_GAP) + 4 }]}>
      <View style={styles.dock}>
        {tab('index')}
        {tab('transactions')}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi"
          accessibilityHint="Tekan lama untuk langsung membuka keypad"
          onPress={() => add()}
          onLongPress={() => add({ mode: 'keypad' })}
          style={({ pressed }) => [styles.add, !wide && styles.addRound, pressed && { transform: [{ scale: 0.95 }] }]}>
          <LinearGradient pointerEvents="none" colors={[colors.primaryTop, colors.primary]}
            style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]} />
          <Ionicons name="add" size={wide ? 22 : 28} color={colors.onPrimary} />
          {wide ? <Txt maxFontSizeMultiplier={1.15} style={styles.addLabel} color={colors.onPrimary}>Catat</Txt> : null}
        </Pressable>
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
