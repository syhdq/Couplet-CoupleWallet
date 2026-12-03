import { Share, View } from 'react-native';

import { Button, Card, Txt } from '@/components/ui';
import { useRegenerateInvite } from '@/features/data';
import type { CoupleInfo } from '@/features/types';
import { colors, fonts, space } from '@/theme/tokens';

/** Ditampilkan selama pasangan belum bergabung. */
export function InviteCard({ couple }: { couple: CoupleInfo }) {
  const regen = useRegenerateInvite();
  const expired = !couple.inviteCode || (couple.inviteExpiresAt && new Date(couple.inviteExpiresAt) < new Date());

  const share = () =>
    Share.share({
      message: `Yuk gabung di Couplet 💑 — dompet pengeluaran kita berdua.\nKode undangan: ${couple.inviteCode}`,
    });

  return (
    <Card style={{ gap: space.md, backgroundColor: colors.sharedSoft }}>
      <Txt variant="heading">⏳ Menunggu pasangan bergabung</Txt>
      {expired ? (
        <>
          <Txt variant="caption" style={{ fontSize: 13 }}>Kode lama sudah kedaluwarsa.</Txt>
          <Button title="Buat kode baru" color={colors.shared} loading={regen.isPending} onPress={() => regen.mutate()} />
        </>
      ) : (
        <>
          <Txt variant="caption" style={{ fontSize: 13 }}>
            Minta pasanganmu daftar di Couplet, lalu pilih “Masukkan kode”.
          </Txt>
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, paddingVertical: space.md, alignItems: 'center' }}>
            <Txt selectable style={{ fontFamily: fonts.extrabold, fontSize: 32, letterSpacing: 8, color: colors.shared }}>
              {couple.inviteCode}
            </Txt>
          </View>
          <Button title="Bagikan kode" icon="📤" color={colors.shared} onPress={share} />
        </>
      )}
    </Card>
  );
}
