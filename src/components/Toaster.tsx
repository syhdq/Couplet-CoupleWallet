import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui';
import { hideToast, useToast } from '@/features/toast';
import { colors, DOCK_GAP, DOCK_HEIGHT, edge, fonts, radius, shadow, space } from '@/theme/tokens';

/** Satu toast global, melayang di atas dock. Dipasang sekali di layout akar. */
export function Toaster() {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (toast) AccessibilityInfo.announceForAccessibility(toast.action ? `${toast.message}. ${toast.action.label} tersedia.` : toast.message);
  }, [toast]);

  if (!toast) return null;
  const bottom = Math.max(insets.bottom, DOCK_GAP) + DOCK_HEIGHT + space.lg;

  const run = async () => {
    if (!toast.action || busy) return;
    setBusy(true);
    try {
      await toast.action.run();
    } finally {
      setBusy(false);
      hideToast();
    }
  };

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
      <Animated.View key={toast.id} entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(160)}
        style={[styles.toast, { marginBottom: bottom }]} accessibilityLiveRegion="polite">
        <Txt variant="label" color={colors.ink} style={{ flex: 1 }} numberOfLines={2}>{toast.message}</Txt>
        {toast.action ? (
          <Pressable onPress={run} accessibilityRole="button" accessibilityLabel={toast.action.label} hitSlop={6}
            style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
            {busy ? <ActivityIndicator size="small" color={colors.accent} />
              : <Txt variant="label" color={colors.accent} style={{ fontFamily: fonts.bold }}>{toast.action.label}</Txt>}
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    marginHorizontal: space.lg, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md,
    paddingLeft: space.lg, paddingRight: space.xs, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt,
    ...edge, ...shadow.card,
  },
  action: { minHeight: 44, minWidth: 44, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center' },
});
