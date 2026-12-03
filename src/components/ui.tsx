import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, fonts, radius, shadow, space } from '@/theme/tokens';

// ───────────────────────── Text ─────────────────────────
const variants = {
  display: { fontFamily: fonts.extrabold, fontSize: 34, letterSpacing: -1, color: colors.ink },
  title: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.5, color: colors.ink },
  heading: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  body: { fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.inkSoft },
  caption: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
} satisfies Record<string, TextStyle>;

export type TxtVariant = keyof typeof variants;

export function Txt({
  variant = 'body', color, style, ...rest
}: TextProps & { variant?: TxtVariant; color?: string }) {
  return <Text {...rest} style={[variants[variant], color ? { color } : null, style]} />;
}

// ───────────────────────── Screen ───────────────────────
export function Screen({
  children, scroll = true, edges = ['top'], contentStyle,
}: { children: ReactNode; scroll?: boolean; edges?: Edge[]; contentStyle?: StyleProp<ViewStyle> }) {
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screenContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, { flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

// ───────────────────────── Card ─────────────────────────
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// ───────────────────────── Button ───────────────────────
type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  color?: string;
};

export function Button({ title, variant = 'primary', loading, icon, style, color, disabled, ...rest }: ButtonProps) {
  const bg = {
    primary: color ?? colors.ink,
    secondary: colors.surfaceAlt,
    ghost: 'transparent',
    danger: colors.dangerSoft,
  }[variant];
  const fg = { primary: '#fff', secondary: colors.ink, ghost: colors.inkSoft, danger: colors.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        pressed && { transform: [{ scale: 0.98 }] }, style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Txt variant="heading" color={fg} style={{ fontSize: 16 }}>
          {icon ? `${icon}  ` : ''}{title}
        </Txt>
      )}
    </Pressable>
  );
}

// ───────────────────────── Field ────────────────────────
export function Field({ label, hint, style, ...rest }: TextInputProps & { label?: string; hint?: string }) {
    return (
      <View style={{ gap: space.xs + 2 }}>
        {label ? <Txt variant="label">{label}</Txt> : null}
        <TextInput
          placeholderTextColor={colors.muted}
          style={[styles.field, style]}
          {...rest}
        />
        {hint ? <Txt variant="caption">{hint}</Txt> : null}
      </View>
    );
}

// ───────────────────────── Segmented ────────────────────
export function Segmented<T extends string>({
  value, options, onChange,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}>
            <Txt variant="label" color={active ? colors.ink : colors.muted}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ───────────────────────── Avatar ───────────────────────
export function Avatar({ emoji, size = 36, bg = colors.surfaceAlt }: { emoji: string; size?: number; bg?: string }) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, backgroundColor: bg,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <View style={styles.error}>
      <Txt variant="label" color={colors.danger}>{children}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: space.xl, gap: space.lg, paddingBottom: 140 },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, ...shadow.card,
  },
  button: {
    height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: space.xl, flexDirection: 'row',
  },
  field: {
    height: 52, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: space.lg,
    fontFamily: fonts.medium, fontSize: 16, color: colors.ink, borderWidth: 1, borderColor: colors.border,
  },
  segmented: {
    flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4,
  },
  segment: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm + 2 },
  segmentActive: { backgroundColor: colors.surface, ...shadow.card },
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.sm, padding: space.md },
});
