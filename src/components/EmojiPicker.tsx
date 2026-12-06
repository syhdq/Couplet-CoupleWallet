import { Pressable, StyleSheet, View } from 'react-native';

import { Glyph, GOAL_GLYPH } from '@/components/Icon';
import { colors, radius } from '@/theme/tokens';

export const AVATAR_EMOJIS = ['🙂', '😎', '🥰', '🧔', '👩', '👨', '👩‍🦱', '🧕', '🐻', '🐱', '🦊', '🌻', '☀️', '🌙', '🍓', '🍵'];

export function EmojiPicker({ value, onChange, emojis = AVATAR_EMOJIS, size = 54 }: {
  value: string; onChange: (e: string) => void; emojis?: string[]; size?: number;
}) {
  return (
    <View style={styles.grid}>
      {emojis.map((e) => (
        <Pressable
          key={e}
          onPress={() => onChange(e)}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === e }}
          accessibilityLabel={GOAL_GLYPH[e] ? `Ikon ${GOAL_GLYPH[e].replace(/-/g, ' ')}` : `Emoji ${e}`}
          style={[styles.cell, { width: size, height: size }, value === e && styles.active]}>
          <Glyph value={e} size={size * 0.5} color={value === e ? colors.kunyit : colors.inkSoft} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    width: 54, height: 54, borderRadius: radius.pill, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'transparent',
  },
  active: { borderColor: colors.ink, backgroundColor: colors.kunyitSoft },
});
