import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { colors } from '@/theme/tokens';

export type DonutSegment = { key: string; value: number; color: string; label: string };

/**
 * Diagram donat: tiap segmen satu kategori, dipisah celah 2px warna latar.
 * Ketuk segmen untuk memilihnya; segmen lain diredupkan. Isi tengah lewat `children`.
 */
export function DonutChart({ segments, selected, onSelect, size = 184, thickness = 24, children }: {
  segments: DonutSegment[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  size?: number;
  thickness?: number;
  children?: React.ReactNode;
}) {
  // Ruang 4px di tepi untuk irisan terpilih yang menebal
  const r = (size - thickness - 8) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const gap = segments.length > 1 ? 2 : 0;

  const lens = segments.map((s) => (total > 0 ? (s.value / total) * c : 0));
  const arcs = segments.map((s, i) => ({
    ...s,
    dash: Math.max(0.5, lens[i] - gap),
    offset: -lens.slice(0, i).reduce((a, b) => a + b, 0),
  }));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={thickness} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          {arcs.map((a) => (
            <Circle
              key={a.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={a.color}
              strokeWidth={selected === a.key ? thickness + 6 : thickness}
              strokeDasharray={[a.dash, c - a.dash]}
              strokeDashoffset={a.offset}
              opacity={selected && selected !== a.key ? 0.3 : 1}
              onPress={() => onSelect(selected === a.key ? null : a.key)}
            />
          ))}
        </G>
      </Svg>
      <View style={{ width: size - thickness * 2 - 16, alignItems: 'center' }} pointerEvents="none">{children}</View>
    </View>
  );
}
