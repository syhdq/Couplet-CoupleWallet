import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Ph, type PhName } from '@/components/Icon';
import { Txt } from '@/components/ui';
import { colors, edge, fonts, radius, shadow, space } from '@/theme/tokens';

const KEY = 'couplet.privacyIntro.seen';

const ROWS = [
  { icon: 'heart' as PhName, fg: colors.sharedDeep, title: 'Dompet Bersama', body: 'Kalian berdua melihat dan mencatat di sini, lengkap dengan siapa yang mencatat.' },
  { icon: 'lock-simple' as PhName, fg: colors.privateDeep, title: 'Dompet Pribadi', body: 'Hanya kamu. Pasanganmu tidak bisa membukanya: aturannya dijaga di database, bukan sekadar disembunyikan di layar.' },
];

/**
 * Penjelasan sekali tampil: siapa melihat apa. Muncul di Beranda sampai ditutup,
 * karena privasi Pribadi adalah janji utama Couplet dan tidak terlihat dari UI saja.
 */
export function PrivacyIntro() {
  // null = belum tahu (jangan berkedip), true = sudah pernah ditutup
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setSeen(v === '1'))
      .catch(() => setSeen(false));
  }, []);

  if (seen !== false) return null;

  const close = () => {
    setSeen(true);
    AsyncStorage.setItem(KEY, '1').catch(() => {});
  };

  return (
    <View style={styles.card} accessibilityRole="summary">
      <Txt variant="heading">Siapa melihat apa</Txt>
      {ROWS.map((r) => (
        <View key={r.title} style={styles.row}>
          <View style={styles.icon}><Ph name={r.icon} size={22} weight="fill" color={r.fg} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label" color={colors.ink} style={{ fontFamily: fonts.semibold }}>{r.title}</Txt>
            <Txt variant="caption" color={colors.inkSoft} style={{ lineHeight: 18 }}>{r.body}</Txt>
          </View>
        </View>
      ))}
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Mengerti, tutup penjelasan"
        style={({ pressed }) => [styles.ok, pressed && { opacity: 0.7 }]}>
        <Txt variant="label" color={colors.accent} style={{ fontFamily: fonts.semibold }}>Mengerti</Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.lg, gap: space.md,
    ...edge, ...shadow.soft,
  },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  icon: { width: 28, alignItems: 'center', paddingTop: 1 },
  ok: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm, marginBottom: -space.sm },
});
