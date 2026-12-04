import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { BackButton, Button, Card, Screen, SectionTitle, Txt } from '@/components/ui';
import { MAX_VOICE_SECONDS } from '@/features/voice';
import { getCategory } from '@/parser/categories';
import { colors, fonts, radius, space } from '@/theme/tokens';

// Contoh di bawah adalah hasil parser sungguhan (lihat parseQuickInput.test.ts), bukan karangan.
const EXAMPLES: { input: string; amount: string; slug: string; extra?: string }[] = [
  { input: 'kopi 35rb', amount: 'Rp35.000', slug: 'kopi' },
  { input: 'bensin goceng', amount: 'Rp5.000', slug: 'transport' },
  { input: 'listrik 1,5jt', amount: 'Rp1.500.000', slug: 'tagihan' },
  { input: 'makan siang 25rb pribadi', amount: 'Rp25.000', slug: 'makan', extra: 'ke Dompet Pribadi' },
  { input: 'martabak 45rb pakai gopay', amount: 'Rp45.000', slug: 'makan', extra: 'ke dompet GoPay' },
  { input: 'gaji 8jt', amount: 'Rp8.000.000', slug: 'pemasukan', extra: 'sebagai pemasukan' },
];

const SLANG = 'rb, ribu, k · jt, juta · seceng 1rb · goceng 5rb · ceban 10rb';

/** "Cara mencatat": satu halaman bacaan singkat, dibuka dari Pengaturan. */
export default function Help() {
  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="title">Cara mencatat</Txt>
      </View>

      <Txt color={colors.inkSoft} style={styles.lead}>
        Tulis seperti chat ke teman. Couplet membaca nominal, kategori, dan dompetnya, lalu kamu cukup memilih dompet untuk menyimpan.
      </Txt>

      <SectionTitle>Tulis bebas</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: space.xs }}>
        {EXAMPLES.map((e, i) => {
          const c = getCategory(e.slug);
          return (
            <View key={e.input} style={[styles.example, i > 0 && styles.rule]}>
              <View style={styles.bubble}><Txt color={colors.onInverse} numberOfLines={1}>{e.input}</Txt></View>
              <View style={styles.result}>
                <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 16 }}>{c.emoji}</Text>
                <Txt variant="label" color={colors.ink} style={{ fontFamily: fonts.semibold }}>{e.amount}</Txt>
                <Txt variant="caption" style={{ flexShrink: 1 }}>{c.name}{e.extra ? `, ${e.extra}` : ''}</Txt>
              </View>
            </View>
          );
        })}
      </Card>
      <Txt variant="caption" style={styles.note}>
        Satuan yang dikenali: {SLANG}. Angka tanpa satuan seperti “martabak 45” dibaca 45 ribu, dan Couplet akan bertanya dulu.
        Sebut nama dompet tambahan (“pakai gopay”) atau kata “pribadi” untuk memilih dompet.
      </Txt>

      <SectionTitle>Cara lain</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Way icon="mic" title={`Suara, maks. ${MAX_VOICE_SECONDS} detik`}>
          Ketuk mikrofon di kolom Catat. Boleh beberapa sekaligus: “kopi dua puluh ribu, terus parkir lima ribu”.
        </Way>
        <Way icon="camera-outline" title="Foto struk">
          Ketuk kamera. Total, nama toko, dan tanggal struk dibaca otomatis. Cek dulu sebelum memilih dompet.
        </Way>
        <Way icon="keypad-outline" title="Keypad">
          Ganti ke 🔢 Keypad untuk mengetik angka. Bisa menghitung langsung, misalnya 120000÷3. Tekan lama tombol + untuk langsung ke sini.
        </Way>
        <Way icon="repeat" title="Catat lagi">
          Catatan yang sering kamu ulang muncul di atas kolom Catat. Satu ketukan untuk mengisi lagi.
        </Way>
      </Card>

      <SectionTitle>Jatah aman hari ini</SectionTitle>
      <Card style={{ gap: space.sm }}>
        <View style={styles.formula}>
          <Txt variant="label" color={colors.ink}>Budget bulan ini</Txt>
          <Txt variant="label" color={colors.inkSoft}>− terpakai sebelum hari ini</Txt>
          <Txt variant="label" color={colors.inkSoft}>− tagihan bulan ini yang belum dibayar</Txt>
          <View style={styles.formulaRule} />
          <Txt variant="label" color={colors.ink} style={{ fontFamily: fonts.semibold }}>÷ sisa hari, termasuk hari ini</Txt>
        </View>
        <Txt variant="caption" style={{ lineHeight: 18 }}>
          Pemasukan tidak menambah budget. Ketuk kartu dompet utama di Beranda untuk melihat rinciannya dengan angkamu sendiri.
        </Txt>
      </Card>

      <SectionTitle>Yang dibaca Couplet AI</SectionTitle>
      <Card style={{ gap: space.sm }}>
        <Txt color={colors.inkSoft} style={{ fontSize: 14, lineHeight: 20 }}>
          Ringkasan 3 bulan terakhir dari dompet yang bisa kamu buka: total per kategori, catatan yang sering muncul, budget, target tabungan, dan tagihan.
        </Txt>
        <View style={styles.lock}>
          <Ionicons name="lock-closed" size={15} color={colors.privateDeep} style={{ marginTop: 2 }} />
          <Txt variant="caption" color={colors.privateDeep} style={{ flex: 1, lineHeight: 18 }}>
            Dompet Pribadi pasanganmu tidak pernah ikut terbaca, karena database tidak memberikannya ke akunmu.
          </Txt>
        </View>
        <Txt variant="caption" style={{ lineHeight: 18 }}>
          Tanya langsung di kolom Catat, misalnya “berapa total kopi bulan ini?”, atau di bagian Couplet AI di Laporan.
        </Txt>
      </Card>

      <Button title="Coba catat sekarang" onPress={() => router.push('/quick-add')} style={{ marginTop: space.md }} />
    </Screen>
  );
}

function Way({ icon, title, children }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; children: string }) {
  return (
    <View style={styles.way}>
      <View style={styles.wayIcon}><Ionicons name={icon} size={18} color={colors.accent} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="heading">{title}</Txt>
        <Txt variant="caption" style={{ lineHeight: 18 }}>{children}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lead: { fontSize: 15, lineHeight: 22, maxWidth: 520 },
  example: { gap: space.xs + 2, paddingVertical: space.md },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  bubble: {
    alignSelf: 'flex-start', backgroundColor: colors.ink, borderRadius: radius.lg, borderBottomLeftRadius: radius.xs,
    paddingHorizontal: space.md, paddingVertical: space.xs + 2, maxWidth: '100%',
  },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs },
  note: { lineHeight: 18, marginTop: space.sm },
  way: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  wayIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.selectedSoft, alignItems: 'center', justifyContent: 'center',
  },
  formula: { gap: 4, paddingLeft: space.md, borderLeftWidth: 2, borderLeftColor: colors.accent },
  formulaRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 2 },
  lock: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.privateSoft, borderRadius: radius.md, padding: space.md },
});
