import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui';
import { colors, DOCK_GAP, DOCK_HEIGHT, fonts, radius, shadow, space } from '@/theme/tokens';

const ITEMS: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; iconActive: keyof typeof Ionicons.glyphMap }> = {
  index: { label: 'Beranda', icon: 'home-outline', iconActive: 'home' },
  transactions: { label: 'Transaksi', icon: 'receipt-outline', iconActive: 'receipt' },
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
  const routes = state.routes.filter((r) => r.name in ITEMS);
  const activeName = state.routes[state.index]?.name;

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
        <Txt variant="caption" color={active ? colors.accent : colors.muted} style={styles.tabLabel}>{item.label}</Txt>
        <View style={[styles.dot, { opacity: active ? 1 : 0 }]} />
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, DOCK_GAP) + 4 }]}>
      <View style={styles.dock}>
        {tab('index')}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi"
          onPress={() => { tap(); router.push('/quick-add'); }}
          onLongPress={() => { tap(); router.push({ pathname: '/quick-add', params: { mode: 'keypad' } }); }}
          style={({ pressed }) => [styles.add, pressed && { transform: [{ scale: 0.95 }] }]}>
          <Ionicons name="add" size={22} color={colors.onInk} />
          <Txt style={styles.addLabel} color={colors.onInk}>Catat</Txt>
        </Pressable>
        {tab('transactions')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space.xl, right: space.xl, alignItems: 'center' },
  dock: {
    height: DOCK_HEIGHT, width: '100%', maxWidth: 420, borderRadius: radius.pill, backgroundColor: colors.dock,
    borderWidth: 1, borderColor: 'rgba(212,175,97,0.28)',
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, ...shadow.dock,
  },
  tab: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 1 },
  tabLabel: { fontSize: 11, lineHeight: 14 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent, marginTop: 2 },
  add: {
    height: 48, paddingHorizontal: 22, borderRadius: radius.pill, backgroundColor: colors.shared,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  addLabel: { fontFamily: fonts.bold, fontSize: 16 },
});
