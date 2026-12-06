import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { PH_PATHS, type PhName, type PhWeight } from '@/components/phosphor.generated';
import type { CategorySlug } from '@/parser/categories';
import { avatarKey } from '@/lib/avatar';
import { getProvider, type Provider } from '@/lib/providers';
import { colors, isLight } from '@/theme/tokens';

export type { PhName, PhWeight };

/**
 * Ikon Phosphor (phosphoricons.com), digambar langsung dengan react-native-svg.
 * Hanya ikon di scripts/gen-icons.mjs yang tersedia; tambah di sana lalu `npm run icons`.
 * Ikon bersifat dekoratif: nama aksesibilitas ada di tombol/teks di sekitarnya.
 */
export function Ph({ name, size = 20, color = colors.ink, weight = 'regular' }: {
  name: PhName; size?: number; color?: string; weight?: PhWeight;
}) {
  const paths = PH_PATHS[name][weight];
  return (
    // position: relative → di web, <svg> polos tidak ikut urutan tumpukan View (tertutup sibling absolute, mis. gradasi tombol)
    <Svg width={size} height={size} viewBox="0 0 256 256" fill={color} style={styles.svg}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {paths.map((d, i) => <Path key={i} d={d} />)}
    </Svg>
  );
}

/** Ikon + teks sebaris (chip, label pil, baris keterangan). */
export function IconLabel({ icon, weight, size = 16, color = colors.inkSoft, gap = 6, style, children }: {
  icon: PhName; weight?: PhWeight; size?: number; color?: string; gap?: number; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  return (
    <View style={[styles.inline, { gap }, style]}>
      <Ph name={icon} size={size} color={color} weight={weight} />
      {children}
    </View>
  );
}

// ───────────────────────── Kategori ─────────────────────────
export const CATEGORY_ICON: Record<CategorySlug, PhName> = {
  makan: 'bowl-food',
  kopi: 'coffee',
  belanja: 'shopping-cart',
  rumah: 'house',
  transport: 'moped',
  tagihan: 'receipt',
  kesehatan: 'pill',
  hiburan: 'film-slate',
  fashion: 'dress',
  anak: 'baby',
  hadiah: 'gift',
  pemasukan: 'hand-coins',
  lainnya: 'sparkle',
  transfer: 'arrows-left-right',
};

const luminance = (r: number, g: number, b: number) => {
  const f = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/**
 * Warna kategori yang cukup kontras untuk ikon (rasio ≥ ~4:1 di atas permukaan kartu):
 * mode gelap → warna redup dicerahkan, mode terang → warna pucat digelapkan. Warna yang sudah cukup tidak berubah.
 */
export function readableOn(color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const n = parseInt(color.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const toward = isLight ? 0 : 255;
  for (let i = 0; i < 12; i++) {
    const l = luminance(r, g, b);
    if (isLight ? l <= 0.17 : l >= 0.3) break;
    r += (toward - r) * 0.1; g += (toward - g) * 0.1; b += (toward - b) * 0.1;
  }
  const h = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Ikon kategori berwarna kategori. Bungkus dalam kotak berlatar `color + '24'` bila perlu. */
export function CategoryIcon({ slug, color, size = 22, weight = 'regular' }: {
  slug: CategorySlug; color: string; size?: number; weight?: PhWeight;
}) {
  return <Ph name={CATEGORY_ICON[slug]} size={size} color={readableOn(color)} weight={weight} />;
}

// ───────────────────────── Ruang dompet ─────────────────────
export const SPACE_ICON = { shared: 'heart', private: 'lock-simple' } as const;

/** Bersama = hati, Pribadi = gembok. Satu bahasa di seluruh app. */
export function SpaceIcon({ type, size = 14, color, weight = 'fill' }: {
  type: 'shared' | 'private'; size?: number; color?: string; weight?: PhWeight;
}) {
  return <Ph name={SPACE_ICON[type]} size={size} weight={weight}
    color={color ?? (type === 'shared' ? colors.sharedDeep : colors.privateDeep)} />;
}

// ───────────────────────── Jenis dompet ─────────────────────
export const PROVIDER_ICON: Record<Provider, PhName> = {
  gopay: 'device-mobile',
  ovo: 'device-mobile',
  dana: 'device-mobile',
  shopeepay: 'device-mobile',
  linkaja: 'device-mobile',
  bank: 'bank',
  cash: 'money',
  other: 'coins',
};

export function ProviderIcon({ provider, size = 20, color = colors.ink, weight = 'regular' }: {
  provider: Provider; size?: number; color?: string; weight?: PhWeight;
}) {
  return <Ph name={PROVIDER_ICON[provider]} size={size} color={color} weight={weight} />;
}

/** Ikon sebuah dompet: dompet tambahan = jenisnya (GoPay, bank, …), dompet utama = hati/gembok. */
export function WalletGlyph({ wallet, size = 16, color = colors.ink, weight = 'fill' }: {
  wallet: { is_main?: boolean | null; type: 'shared' | 'private'; provider?: string | null };
  size?: number; color?: string; weight?: PhWeight;
}) {
  return wallet.is_main === false
    ? <ProviderIcon provider={getProvider(wallet.provider).id} size={size} color={color} weight={weight} />
    : <Ph name={SPACE_ICON[wallet.type]} size={size} color={color} weight={weight} />;
}

// ───────────────────────── Target tabungan ──────────────────
/** Emoji pilihan lama pada target tabungan → ikon. Emoji lain (pilihan sendiri) tetap tampil sebagai emoji. */
export const GOAL_GLYPH: Record<string, PhName> = {
  '🎯': 'target', '🛟': 'lifebuoy', '✈️': 'airplane-tilt', '🏡': 'house-line', '🛵': 'moped', '🚗': 'car',
  '📱': 'device-mobile', '💻': 'laptop', '🎓': 'graduation-cap', '💍': 'diamond', '👶': 'baby', '🕋': 'mosque',
  '🏖️': 'umbrella-simple', '🎁': 'gift',
};

export function Glyph({ value, size = 22, color = colors.ink }: { value: string; size?: number; color?: string }) {
  const icon = GOAL_GLYPH[value];
  if (icon) return <Ph name={icon} size={size} color={color} />;
  return <Text maxFontSizeMultiplier={1.2} style={{ fontSize: size * 0.9 }}>{value}</Text>;
}

// ───────────────────────── Avatar profil ────────────────────
/** Avatar tersimpan (ikon baru atau emoji lama) → ikon minimalis tanpa wajah. */
export function AvatarGlyph({ value, size = 20, color = colors.ink, weight = 'fill' }: {
  value: string | null | undefined; size?: number; color?: string; weight?: PhWeight;
}) {
  return <Ph name={avatarKey(value)} size={size} color={color} weight={weight} />;
}

const styles = StyleSheet.create({
  svg: { position: 'relative' },
  inline: { flexDirection: 'row', alignItems: 'center' },
});
