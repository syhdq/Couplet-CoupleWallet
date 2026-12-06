import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputInstance, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { AvatarGlyph, IconLabel, Ph, type PhName } from '@/components/Icon';
import { PressScale } from '@/components/PressScale';
import { hapticSelect } from '@/lib/haptics';
import { flush, useOffline } from '@/features/offline';
import { colors, isLight, DOCK_GAP, DOCK_HEIGHT, edge, fonts, radius, shadow, space } from '@/theme/tokens';

const GRAIN = require('../../assets/images/grain.png');

// ───────────────────────── Text ─────────────────────────
// Skala ~1.25: 12 · 13 · 15 · 16 · 20 · 28 · 40 · 52. Inter dirapatkan makin besar ukurannya.
const variants = {
  hero: { fontFamily: fonts.displayHeavy, fontSize: 52, lineHeight: 60, letterSpacing: -2, color: colors.ink },
  display: { fontFamily: fonts.displayHeavy, fontSize: 38, lineHeight: 46, letterSpacing: -1.3, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, color: colors.ink },
  subtitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  heading: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, letterSpacing: -0.15, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  caption: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17, color: colors.muted },
  amount: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.2, color: colors.ink, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export type TxtVariant = keyof typeof variants;

/**
 * Batas skala ukuran huruf sistem (Dynamic Type / Font size Android). Teks ikut membesar,
 * tapi angka besar dan judul dibatasi lebih ketat supaya tata letak tidak pecah.
 */
const FONT_SCALE_CAP: Record<TxtVariant, number> = {
  hero: 1.15, display: 1.15, title: 1.25, subtitle: 1.3, heading: 1.35, body: 1.4, label: 1.35, caption: 1.35, amount: 1.3,
};
/** Untuk kolom input dan teks bebas di luar Txt. */
export const INPUT_FONT_CAP = 1.35;

export function Txt({
  variant = 'body', color, style, ...rest
}: TextProps & { variant?: TxtVariant; color?: string }) {
  return <Text maxFontSizeMultiplier={FONT_SCALE_CAP[variant]} {...rest}
    style={[variants[variant], color ? { color } : null, style]} />;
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
      <Grain />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screenContent, { paddingBottom: bottom }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <OfflineBanner />
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, { flex: 1, paddingBottom: bottom }, contentStyle]}><OfflineBanner />{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Status koneksi satu baris di atas layar. Tidak muncul saat semuanya normal. */
export function OfflineBanner() {
  const { offline, items, sending } = useOffline();
  const n = items.length;
  if (!offline && !n) return null;
  const text = sending ? `Mengirim ${n} catatan…`
    : offline ? n ? `Sedang offline. ${n} catatan menunggu dikirim.` : 'Sedang offline. Catatan baru disimpan di HP dulu.'
    : `${n} catatan menunggu dikirim.`;
  return (
    <View style={styles.offline} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {sending ? <ActivityIndicator size="small" color={colors.muted} />
        : <Ph name={offline ? 'cloud-slash' : 'cloud-arrow-up'} size={18} color={colors.inkSoft} />}
      <Txt variant="caption" color={colors.ink} style={{ flex: 1 }}>{text}</Txt>
      {!offline && n > 0 && !sending ? (
        <Pressable onPress={() => void flush()} hitSlop={10} accessibilityRole="button">
          <Txt variant="caption" color={colors.accent} style={{ fontFamily: fonts.semibold }}>Kirim sekarang</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Tekstur butiran halus di latar, seperti permukaan matte di referensi. */
export function Grain() {
  return <Image source={GRAIN} resizeMode="repeat" style={styles.grain} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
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
  // Utama tanpa warna khusus: tombol biru baja bergradasi dengan tepi bercahaya
  const glossy = variant === 'primary' && !color;
  const bg = {
    primary: color ?? colors.primary,
    secondary: colors.surface,
    ghost: 'transparent',
    danger: colors.dangerSoft,
  }[variant];
  const fg = {
    primary: glossy ? colors.onPrimary : colors.onInk, secondary: colors.ink, ghost: color ?? colors.inkSoft, danger: colors.danger,
  }[variant];
  return (
    <PressScale
      accessibilityRole="button"
      disabled={disabled || loading}
      dim={0.92}
      style={[
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1 },
        variant === 'primary' && styles.buttonRaised,
        glossy && styles.buttonGlossy,
        variant === 'secondary' && styles.buttonOutline,
        style,
      ]}
      {...rest}>
      {glossy ? (
        <LinearGradient pointerEvents="none" colors={[colors.primaryTop, colors.primary]}
          style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]} />
      ) : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Txt variant="heading" color={fg} style={{ fontSize: 16 }}>
          {icon ? `${icon}  ` : ''}{title}
        </Txt>
      )}
    </PressScale>
  );
}

/** Tombol kembali bulat, dipakai di layar non-tab. */
export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <PressScale onPress={onPress} hitSlop={12} scale={0.92} style={styles.back} accessibilityRole="button" accessibilityLabel="Kembali">
      <Ph name="caret-left" size={22} color={colors.ink as string} weight="bold" />
    </PressScale>
  );
}

// ───────────────────────── Field ────────────────────────
type FieldProps = TextInputProps & { label?: string; hint?: string; error?: string | null; ref?: Ref<TextInputInstance>; trailing?: ReactNode };

export function Field({ label, hint, error, trailing, style, onFocus, onBlur, ...rest }: FieldProps) {
  // Kolom aktif: cincin fokus biru yang lembut dan selalu terlihat
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: space.sm }}>
      {label ? <Txt variant="label">{label}</Txt> : null}
      <View>
        <TextInput placeholderTextColor={colors.muted} maxFontSizeMultiplier={INPUT_FONT_CAP}
          style={[styles.field, focus && styles.fieldFocus, !!error && styles.fieldError, trailing ? { paddingRight: 52 } : null, style]}
          accessibilityHint={error ?? undefined}
          onFocus={(e) => { setFocus(true); onFocus?.(e); }}
          onBlur={(e) => { setFocus(false); onBlur?.(e); }} {...rest} />
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
      {error ? <Txt variant="caption" color={colors.danger} accessibilityLiveRegion="polite">{error}</Txt>
        : hint ? <Txt variant="caption">{hint}</Txt> : null}
    </View>
  );
}

/** Kolom password dengan tombol lihat/sembunyikan. Sembunyi adalah keadaan awal. */
export function PasswordField(props: Omit<FieldProps, 'secureTextEntry' | 'trailing'>) {
  const [show, setShow] = useState(false);
  return (
    <Field
      {...props}
      secureTextEntry={!show}
      autoCapitalize="none"
      autoCorrect={false}
      trailing={(
        <Pressable onPress={() => setShow((v) => !v)} hitSlop={6} accessibilityRole="button"
          accessibilityLabel={show ? 'Sembunyikan password' : 'Tampilkan password'} style={styles.eye}>
          <Ph name={show ? 'eye-slash' : 'eye'} size={22} color={colors.muted as string} />
        </Pressable>
      )}
    />
  );
}

/**
 * Cincin fokus yang sama dengan Field, untuk TextInput buatan sendiri (chat, catatan, tanya AI).
 * Pakai: `const f = useFocusRing();` lalu `<TextInput {...f.props} style={[gaya, f.ring]} />`.
 */
export function useFocusRing() {
  const [on, setOn] = useState(false);
  return {
    ring: on ? styles.fieldFocus : null,
    props: { onFocus: () => setOn(true), onBlur: () => setOn(false) },
  };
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
}: { value: T; options: { value: T; label: string; tint?: string; icon?: PhName }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.pills}>
      {options.map((o) => {
        const active = o.value === value;
        // Tanpa warna khusus: pil aktif biru baja (teks putih); dengan warna: isian terang (teks gelap)
        const tint = o.tint ?? colors.primary;
        return (
          <PressScale
            key={o.value}
            onPress={() => { if (!active) hapticSelect(); onChange(o.value); }}
            scale={0.95} dim={1} also={['backgroundColor', 'borderColor']}
            style={[styles.pill, active ? [{ backgroundColor: tint }, styles.pillOn, !o.tint && { borderColor: colors.primaryEdge }] : null]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}>
            {(() => {
              const ink = active ? (o.tint ? colors.onInk : colors.onPrimary) : colors.inkSoft;
              const label = <Txt variant="label" color={ink} style={active ? { fontFamily: fonts.semibold } : null}>{o.label}</Txt>;
              return o.icon ? <IconLabel icon={o.icon} color={ink} weight={active ? 'fill' : 'regular'} size={16} gap={6}>{label}</IconLabel> : label;
            })()}
          </PressScale>
        );
      })}
    </View>
  );
}

/** Kompatibilitas lama: Segmented = Pills. */
export const Segmented = Pills;

// ───────────────────────── Avatar ───────────────────────
export function Avatar({ value, icon, size = 36, bg = colors.surfaceAlt, ring, color = colors.ink }: {
  value?: string | null; /** Ikon bebas (mis. tanda + untuk pasangan yang belum bergabung); menggantikan `value`. */ icon?: PhName;
  size?: number; bg?: string; ring?: string; color?: string;
}) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, backgroundColor: bg,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: ring ? 2.5 : 0, borderColor: ring,
    }}>
      {icon
        ? <Ph name={icon} size={Math.round(size * 0.5)} color={color} weight="bold" />
        : <AvatarGlyph value={value} size={Math.round(size * 0.55)} color={color} />}
    </View>
  );
}

/** Kotak galat. Dengan `onRetry`, ada tombol "Coba lagi" (untuk galat jaringan/server). */
export function ErrorText({ children, onRetry }: { children?: string | null; onRetry?: () => void }) {
  if (!children) return null;
  return (
    <View style={[styles.error, onRetry && styles.errorRetry]} accessibilityLiveRegion="polite">
      <Txt variant="label" color={colors.danger} style={{ flex: 1 }}>{children}</Txt>
      {onRetry ? (
        <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Coba lagi" hitSlop={6}
          style={({ pressed }) => [styles.retry, pressed && { opacity: 0.7 }]}>
          <Txt variant="label" color={colors.ink} style={{ fontFamily: fonts.semibold }}>Coba lagi</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  grain: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: isLight ? 0.18 : 0.5 },
  offline: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 40,
  },
  screenContent: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.lg },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, ...edge, ...shadow.soft,
  },
  sectionTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.sm },
  button: {
    height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: space.xxl, flexDirection: 'row',
  },
  buttonRaised: { ...edge, ...shadow.soft },
  buttonGlossy: {
    borderWidth: 1.5, borderColor: colors.primaryEdge,
    shadowColor: colors.accent, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  buttonOutline: { ...edge },
  field: {
    height: 52, borderRadius: radius.md, backgroundColor: colors.inset, paddingHorizontal: space.lg,
    fontFamily: fonts.regular, fontSize: 16, color: colors.ink, borderWidth: 1, borderColor: colors.border,
    borderTopColor: 'rgba(0,0,0,0.35)',
  },
  trailing: { position: 'absolute', right: 0, top: 0, height: 52, width: 52, alignItems: 'center', justifyContent: 'center' },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fieldError: { borderColor: colors.danger, borderTopColor: colors.danger },
  fieldFocus: {
    borderColor: colors.accent, borderTopColor: colors.accent,
    shadowColor: colors.accent, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 0 },
  },
  pills: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  pill: {
    height: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, justifyContent: 'center',
    backgroundColor: colors.surface, ...edge,
  },
  pillOn: { borderColor: 'transparent', ...shadow.soft },
  back: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    ...edge, ...shadow.soft,
  },
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md },
  errorRetry: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs, paddingRight: space.xs },
  retry: {
    minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.pill, justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(242,144,127,0.45)',
  },
});
