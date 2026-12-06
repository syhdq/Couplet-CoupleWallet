import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ph, type PhName } from '@/components/Icon';
import { Button, Grain, Txt } from '@/components/ui';
import { colors, radius, space } from '@/theme/tokens';

const POINTS = [
  { icon: 'chat-circle-text' as PhName, fg: colors.kunyit, bg: colors.kunyitSoft, title: 'Catat seperti chat', body: 'Tulis “kopi 35rb”, kategorinya terisi sendiri.' },
  { icon: 'heart' as PhName, fg: colors.sharedDeep, bg: colors.sharedSoft, title: 'Satu dompet untuk berdua', body: 'Kalian melihat catatan yang sama, langsung tersinkron.' },
  { icon: 'lock-simple' as PhName, fg: colors.privateDeep, bg: colors.privateSoft, title: 'Dompet pribadi tetap rahasia', body: 'Pasanganmu tidak bisa melihat transaksi pribadimu.' },
];

export default function Welcome() {
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <Grain />
      <View style={styles.hero}>
        {/* Dua lingkaran yang saling menumpuk: kamu & pasangan */}
        <View style={styles.pair}>
          <View style={[styles.dot, { backgroundColor: colors.shared }]} />
          <View style={[styles.dot, styles.dotRight, { backgroundColor: colors.private }]} />
        </View>
        <Txt variant="hero" style={{ fontSize: 44, lineHeight: 50 }}>Satu dompet,{'\n'}dua orang.</Txt>
        <Txt variant="body" color={colors.inkSoft} style={{ fontSize: 16, lineHeight: 23 }}>
          Couplet mencatat pengeluaran rumah tangga kalian, dan tetap menjaga yang pribadi.
        </Txt>
      </View>

      <View style={{ gap: space.lg }}>
        {POINTS.map((p) => (
          <View key={p.title} style={styles.point}>
            <View style={[styles.tile, { backgroundColor: p.bg }]}>
              <Ph name={p.icon} size={24} weight="fill" color={p.fg} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Txt variant="heading">{p.title}</Txt>
              <Txt variant="caption" style={{ fontSize: 13.5, lineHeight: 19 }}>{p.body}</Txt>
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: space.xs }}>
        <Button title="Buat akun" onPress={() => router.push('/sign-up')} />
        <Button title="Saya sudah punya akun" variant="ghost" onPress={() => router.push('/sign-in')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.xl, paddingTop: space.xl,
    paddingBottom: space.md, justifyContent: 'space-between', gap: space.xl,
  },
  hero: { gap: space.md, marginTop: space.xl },
  pair: { flexDirection: 'row', marginBottom: space.md },
  dot: { width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: colors.bg },
  dotRight: { marginLeft: -18 },
  point: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  tile: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
