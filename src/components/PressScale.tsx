import { useState } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const APressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Skala saat ditekan. Tombol kecil 0.94–0.97, baris/kartu lebar 0.98–0.99. */
  scale?: number;
  /** Redup saat ditekan; 1 = tidak redup. */
  dim?: number;
  /** Properti lain yang ikut bertransisi saat nilainya berganti (mis. warna pil terpilih). */
  also?: ('backgroundColor' | 'borderColor')[];
};

/**
 * Pressable dengan umpan tekan yang mulus: mengecil cepat saat jari turun (90ms), kembali pelan saat lepas (180ms).
 * Memakai transisi CSS Reanimated, jadi berjalan di thread UI. Setelan "kurangi gerak" menghilangkan skala, redup tetap.
 */
export function PressScale({ style, scale = 0.97, dim = 0.9, also = [], onPressIn, onPressOut, ...rest }: Props) {
  const [down, setDown] = useState(false);
  const reduced = useReducedMotion();
  // Opasitas dasar (mis. tombol nonaktif 0.4) dihormati; redup tekan dikalikan di atasnya
  const base = StyleSheet.flatten(style)?.opacity ?? 1;
  return (
    <APressable
      {...rest}
      onPressIn={(e) => { setDown(true); onPressIn?.(e); }}
      onPressOut={(e) => { setDown(false); onPressOut?.(e); }}
      style={[
        style,
        {
          transform: [{ scale: down && !reduced ? scale : 1 }],
          opacity: down ? Number(base) * dim : Number(base),
          transitionProperty: ['transform', 'opacity', ...also],
          transitionDuration: down ? 90 : 180,
          transitionTimingFunction: 'ease-out',
        },
      ]}
    />
  );
}
