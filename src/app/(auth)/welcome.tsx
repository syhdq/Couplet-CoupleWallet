import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Txt } from '@/components/ui';
import { colors, radius, shadow, space } from '@/theme/tokens';

const POINTS = [
  { emoji: '💬', title: 'Catat secepat chat', body: 'Ketik "kopi 35rb" — selesai. Kategori terisi otomatis.' },
  { emoji: '💑', title: 'Dompet bersama, real-time', body: 'Kalian berdua lihat pengeluaran rumah tangga yang sama, langsung sinkron.' },
  { emoji: '🔒', title: 'Dompet pribadi tetap privat', body: 'Pasanganmu tidak bisa melihat saldo maupun transaksi pribadimu. Dijamin di database.' },
];

export default function Welcome() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Text style={{ fontSize: 40 }}>💑</Text>
        </View>
        <Txt variant="display" style={{ textAlign: 'center' }}>Couplet</Txt>
        <Txt variant="body" color={colors.muted} style={{ textAlign: 'center' }}>
          Dompet pengeluaran untuk berdua.
        </Txt>
      </View>

      <View style={{ gap: space.md }}>
        {POINTS.map((p) => (
          <View key={p.title} style={styles.point}>
            <Text style={{ fontSize: 26 }}>{p.emoji}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="heading">{p.title}</Txt>
              <Txt variant="caption" style={{ fontSize: 13, lineHeight: 18 }}>{p.body}</Txt>
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: space.sm }}>
        <Button title="Mulai — buat akun" onPress={() => router.push('/sign-up')} />
        <Button title="Saya sudah punya akun" variant="ghost" onPress={() => router.push('/sign-in')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: space.sm, marginTop: space.xxl },
  logo: {
    width: 84, height: 84, borderRadius: 28, backgroundColor: colors.sharedSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: space.sm,
  },
  point: {
    flexDirection: 'row', gap: space.lg, alignItems: 'center', backgroundColor: colors.surface,
    padding: space.lg, borderRadius: radius.lg, ...shadow.card,
  },
});
