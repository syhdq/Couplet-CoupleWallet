import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { colors, DOCK_GAP, DOCK_HEIGHT, fonts, radius, shadow, space } from '@/theme/tokens';

// ───────────────────────── Text ─────────────────────────
// Skala ~1.25: 12 · 13 · 15 · 17 · 22 · 28 · 44 · 56
const variants = {
  hero: { fontFamily: fonts.displayHeavy, fontSize: 58, lineHeight: 64, letterSpacing: -1, color: colors.ink },
  display: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 46, letterSpacing: -0.5, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.3, color: colors.ink },
  subtitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, color: colors.ink },
  heading: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.ink },
  body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.ink },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, color: colors.inkSoft },
  caption: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.muted },
  amount: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 20, color: colors.ink, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export type TxtVariant = keyof typeof variants;

export function Txt({
  variant = 'body', color, style, ...rest
}: TextProps & { variant?: TxtVariant; color?: string }) {
  return <Text {...rest} style={[variants[variant], color ? { color } : null, style]} />;
}

/** Ruang bawah supaya konten tidak tertutup dock mengambang + navigation bar sistem. */
export function useDockSpace() {
  const insets = useSafeAreaInsets();
  return DOCK_HEIGHT + DOCK_GAP + Math.max(insets.bottom, DOCK_GAP) + space.xl;
}

// ───────────────────────── Screen ───────────────────────
export function Screen({
  children, scroll = true, edges = ['top'], contentStyle, withDock = false,
}: {
  children: ReactNode; scroll?: boolean; edges?: Edge[]; contentStyle?: StyleProp<ViewStyle>; withDock?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const dockSpace = useDockSpace();
  const bottom = withDock ? dockSpace : insets.bottom + space.xxl;
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screenContent, { paddingBottom: bottom }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, { flex: 1, paddingBottom: bottom }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

// ───────────────────────── Surfaces ─────────────────────
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Judul bagian: teks biasa ukuran kecil-tegas, tanpa huruf kapital semua. */
export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Txt variant="subtitle">{children}</Txt>
      {right}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: inset }} />;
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
    primary: color ?? colors.accent,
    secondary: colors.surface,
    ghost: 'transparent',
    danger: colors.dangerSoft,
  }[variant];
  const fg = { primary: colors.onInk, secondary: colors.ink, ghost: colors.inkSoft, danger: colors.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1 },
        variant === 'secondary' && styles.buttonOutline,
        pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 },
        style,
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

/** Tombol kembali bulat, dipakai di layar non-tab. */
export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Kembali">
      <Ionicons name="chevron-back" size={22} color={colors.ink as string} />
    </Pressable>
  );
}

// ───────────────────────── Field ────────────────────────
export function Field({ label, hint, style, ...rest }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={{ gap: space.sm }}>
      {label ? <Txt variant="label">{label}</Txt> : null}
      <TextInput placeholderTextColor={colors.muted} style={[styles.field, style]} {...rest} />
      {hint ? <Txt variant="caption">{hint}</Txt> : null}
    </View>
  );
}

/** Input nominal Rupiah: ketik angka, tampil "Rp35.000". value = angka (0 = kosong). */
export function MoneyField({ value, onChange, allowNegative, ...rest }: Omit<TextInputProps, 'value' | 'onChangeText' | 'onChange'> & {
  label?: string; hint?: string; value: number; onChange: (n: number) => void; allowNegative?: boolean;
}) {
  const neg = allowNegative && value < 0;
  return (
    <Field
      {...rest}
      value={value ? (neg ? '−' : '') + 'Rp' + Math.abs(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''}
      onChangeText={(t) => {
        const n = Number(t.replace(/\D/g, '')) || 0;
        onChange(allowNegative && /^[-−]/.test(t.trim()) ? -n : n);
      }}
      keyboardType={allowNegative ? 'numbers-and-punctuation' : 'number-pad'}
      placeholder={rest.placeholder ?? 'Rp0'}
    />
  );
}

// ───────────────────────── Pills (filter) ───────────────
export function Pills<T extends string>({
  value, options, onChange,
}: { value: T; options: { value: T; label: string; tint?: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.pills}>
      {options.map((o) => {
        const active = o.value === value;
        const tint = o.tint ?? colors.ink;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.pill, active ? { backgroundColor: tint, borderColor: tint } : null]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}>
            <Txt variant="label" color={active ? colors.onInk : colors.inkSoft}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Kompatibilitas lama: Segmented = Pills. */
export const Segmented = Pills;

// ───────────────────────── Avatar ───────────────────────
export function Avatar({ emoji, size = 36, bg = colors.surfaceAlt, ring }: {
  emoji: string; size?: number; bg?: string; ring?: string;
}) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, backgroundColor: bg,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: ring ? 2.5 : 0, borderColor: ring,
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
  screenContent: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.lg },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
  sectionTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.sm },
  button: {
    height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: space.xxl, flexDirection: 'row',
  },
  buttonOutline: { borderWidth: 1, borderColor: colors.border },
  field: {
    height: 54, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: space.lg,
    fontFamily: fonts.medium, fontSize: 16, color: colors.ink, borderWidth: 1, borderColor: colors.border,
  },
  pills: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  pill: {
    height: 38, paddingHorizontal: space.lg, borderRadius: radius.pill, justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  back: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    ...shadow.card,
  },
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md },
});
