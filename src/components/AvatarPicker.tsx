import { Pressable, StyleSheet, View } from 'react-native';

import { Ph } from '@/components/Icon';
import { AVATAR_KEYS, avatarKey, toAvatarValue } from '@/lib/avatar';
import { colors, radius } from '@/theme/tokens';

const NAMA: Record<(typeof AVATAR_KEYS)[number], string> = {
  user: 'Orang', leaf: 'Daun', 'flower-lotus': 'Teratai', sun: 'Matahari', moon: 'Bulan', star: 'Bintang',
  mountains: 'Gunung', planet: 'Planet', butterfly: 'Kupu-kupu', anchor: 'Jangkar', 'paw-print': 'Jejak kaki', coffee: 'Kopi',
};

/** Pilihan avatar: ikon minimalis tanpa wajah. `value` boleh emoji lama; yang terpilih mengikuti padanannya. */
export function AvatarPicker({ value, onChange, size = 54 }: { value: string; onChange: (v: string) => void; size?: number }) {
  const current = avatarKey(value);
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {AVATAR_KEYS.map((k) => {
        const on = current === k;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(toAvatarValue(k))}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Avatar ${NAMA[k]}`}
            style={[styles.cell, { width: size, height: size }, on && styles.active]}>
            <Ph name={k} size={Math.round(size * 0.5)} weight={on ? 'fill' : 'regular'} color={on ? colors.kunyit : colors.inkSoft} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    borderRadius: radius.pill, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'transparent',
  },
  active: { borderColor: colors.ink, backgroundColor: colors.kunyitSoft },
});
