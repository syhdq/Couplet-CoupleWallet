import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';

export const AVATAR_EMOJIS = ['🙂', '😎', '🥰', '🧔', '👩', '👨', '👩‍🦱', '🧕', '🐻', '🐱', '🦊', '🌻', '☀️', '🌙', '🍓', '🍵'];

export function EmojiPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <View style={styles.grid}>
      {AVATAR_EMOJIS.map((e) => (
        <Pressable
          key={e}
          onPress={() => onChange(e)}
          accessibilityLabel={`Avatar ${e}`}
          style={[styles.cell, value === e && styles.active]}>
          <Text style={{ fontSize: 26 }}>{e}</Text>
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
