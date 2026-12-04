import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { Txt } from '@/components/ui';
import { donutArcs, placeLabels } from '@/lib/donut';
import { colors, fonts, radius } from '@/theme/tokens';

export type DonutSegment = { key: string; value: number; color: string; label: string };

const HEIGHT = 248;
const R = 64;
const THICKNESS = 22;
const GAP = 5;
const LABEL_RADIUS = R + THICKNESS / 2 + 18;
const ROW = 28;
/** Label boleh mendekat ke cincin sejauh ini (tetap ada celah ±6px) supaya nama tidak terpotong di layar sempit. */
const LABEL_SLACK = 12;

/**
 * Diagram donat: irisan terpisah berujung bulat (irisan kecil jadi titik), label
 * kategori melayang di sekeliling cincin, isi tengah lewat `children`.
 * Ketuk irisan atau labelnya untuk memilih; yang lain diredupkan.
 */
export function DonutChart({ segments, selected, onSelect, children }: {
  segments: DonutSegment[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  children?: React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const cx = width / 2;
  const cy = HEIGHT / 2;
  const c = 2 * Math.PI * R;
  const arcs = width ? donutArcs(segments.map((s) => s.value), { cx, cy, r: R, thickness: THICKNESS, gap: GAP }) : [];
  const spots = placeLabels(arcs.map((a) => ({ index: a.index, mid: a.mid })), {
    cx, cy, radius: LABEL_RADIUS, height: HEIGHT, rowGap: ROW,
  });
  const toggle = (key: string) => onSelect(selected === key ? null : key);
  const dim = (key: string) => (selected && selected !== key ? 0.3 : 1);

  return (
    <View style={{ width: '100%', height: HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width ? (
        <>
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
            <G rotation={-90} origin={`${cx}, ${cy}`}>
              {arcs.map((a) => {
                const s = segments[a.index];
                const on = selected === s.key;
                return a.kind === 'arc' ? (
                  <Circle key={s.key} cx={cx} cy={cy} r={R} fill="none" stroke={s.color}
                    strokeWidth={on ? THICKNESS + 6 : THICKNESS} strokeLinecap="round"
                    strokeDasharray={[a.dash, c]} strokeDashoffset={a.offset}
                    opacity={dim(s.key)} onPress={() => toggle(s.key)} />
                ) : null;
              })}
            </G>
            {arcs.map((a) => {
              const s = segments[a.index];
              return a.kind === 'dot' ? (
                <Circle key={s.key} cx={a.x} cy={a.y} r={selected === s.key ? a.radius + 3 : a.radius} fill={s.color}
                  opacity={dim(s.key)} onPress={() => toggle(s.key)} />
              ) : null;
            })}
          </Svg>

          <View style={[styles.center, { left: cx - (R - THICKNESS / 2) + 4, top: cy - (R - THICKNESS / 2) + 4 }]}
            pointerEvents="none">
            {children}
          </View>

          {spots.map((p) => {
            const s = segments[p.index];
            const on = selected === s.key;
            // Kotak label membentang dari titik jangkar ke tepi kanvas, supaya teks tidak keluar
            const box = p.side === 'center'
              ? { left: Math.max(0, Math.min(width - 150, p.x - 75)), width: 150, alignItems: 'center' as const }
              : p.side === 'right'
                ? { left: p.x - LABEL_SLACK, width: Math.max(0, width - p.x + LABEL_SLACK), alignItems: 'flex-start' as const }
                : { left: 0, width: Math.max(0, p.x + LABEL_SLACK), alignItems: 'flex-end' as const };
            return (
              <View key={s.key} style={[styles.labelBox, box, { top: p.y - 12 }]} pointerEvents="box-none">
                <Pressable onPress={() => toggle(s.key)} hitSlop={6} accessibilityRole="button" accessibilityLabel={s.label}
                  style={[styles.label, on && styles.labelOn, { opacity: dim(s.key) }]}>
                  <View style={[styles.swatch, { backgroundColor: s.color }]} />
                  <Txt variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.1} color={on ? colors.ink : colors.inkSoft}
                    style={styles.labelText}>{s.label}</Txt>
                </Pressable>
              </View>
            );
          })}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute', width: (R - THICKNESS / 2) * 2 - 8, height: (R - THICKNESS / 2) * 2 - 8,
    alignItems: 'center', justifyContent: 'center',
  },
  labelBox: { position: 'absolute', height: 24 },
  label: {
    flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, maxWidth: '100%', paddingHorizontal: 8,
    borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
  },
  labelOn: { borderColor: colors.inkSoft },
  swatch: { width: 7, height: 7, borderRadius: 4 },
  labelText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 15, flexShrink: 1 },
});
