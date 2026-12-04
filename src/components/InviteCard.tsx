import { Share, StyleSheet, View } from 'react-native';

import { Button, Txt } from '@/components/ui';
import { useRegenerateInvite } from '@/features/data';
import type { CoupleInfo } from '@/features/types';
import { colors, fonts, radius, space } from '@/theme/tokens';

/** Ditampilkan selama pasangan belum bergabung. */
export function InviteCard({ couple }: { couple: CoupleInfo }) {
  const regen = useRegenerateInvite();
  const expired = !couple.inviteCode || (couple.inviteExpiresAt && new Date(couple.inviteExpiresAt) < new Date());

  const share = () =>
    Share.share({
      message: `Yuk pakai Couplet bareng, dompet pengeluaran kita berdua.\nDaftar, pilih "Masukkan kode", lalu ketik: ${couple.inviteCode}`,
    });

  return (
    <View style={styles.ticket}>
      <Txt variant="subtitle">Ajak pasanganmu</Txt>
      {expired ? (
        <>
          <Txt variant="body" color={colors.inkSoft}>Kode undangan sudah kedaluwarsa. Buat kode baru untuk dikirim.</Txt>
          <Button title="Buat kode baru" color={colors.shared} loading={regen.isPending} onPress={() => regen.mutate()} />
        </>
      ) : (
        <>
          <Txt variant="body" color={colors.inkSoft}>
            Setelah daftar, pasanganmu memilih “Masukkan kode” dan mengetik kode ini.
          </Txt>
          <View style={styles.code} accessibilityLabel={`Kode undangan ${couple.inviteCode?.split('').join(' ')}`}>
            {(couple.inviteCode ?? '').split('').map((ch, i) => (
              <View key={i} style={styles.cell}>
                <Txt selectable style={styles.char}>{ch}</Txt>
              </View>
            ))}
          </View>
          <Button title="Kirim kode" color={colors.shared} onPress={share} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: {
    gap: space.md, padding: space.xl, borderRadius: radius.lg, backgroundColor: colors.surface,
    borderWidth: 2, borderStyle: 'dashed', borderColor: colors.shared,
  },
  code: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  cell: {
    flex: 1, maxWidth: 50, aspectRatio: 0.82, borderRadius: radius.md, backgroundColor: colors.sharedSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  char: { fontFamily: fonts.displayHeavy, fontSize: 28, color: colors.sharedDeep },
});
