import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIcon, Ph } from '@/components/Icon';
import { Txt } from '@/components/ui';
import { useOffline } from '@/features/offline';
import { showToast } from '@/features/toast';
import type { Profile, Transaction, WalletType } from '@/features/types';
import { timeLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { getCategory } from '@/parser/categories';
import { colors, space, walletColor } from '@/theme/tokens';

type Props = {
  tx: Transaction;
  walletType: WalletType;
  author?: Profile | null;
  isMine: boolean;
  /** Jalan pintas: tekan lama untuk hapus. Ketuk biasa selalu membuka layar Ubah/Detail. */
  onLongPress?: () => void;
  /** Nama dompet tambahan (GoPay, DANA, …), kosong untuk dompet utama */
  walletName?: string;
};

export function TxRow({ tx, walletType, author, isMine, onLongPress, walletName }: Props) {
  const pending = useOffline().items.some((i) => i.id === tx.id);
  const cat = getCategory(tx.category_slug);
  const income = tx.kind === 'income';
  const transfer = tx.category_slug === 'transfer';
  const wc = walletColor(walletType);
  // Lencana kecil di pojok ikon: siapa yang mencatat (bersama) atau gembok (pribadi)
  const badge = author?.avatar_emoji ?? '🙂';
  const who = walletType === 'private' ? 'Pribadi' : isMine ? 'Kamu' : author?.display_name ?? 'Pasangan';

  return (
    <Pressable
      onPress={() => (pending
        ? showToast('Catatan ini menunggu sinyal. Bisa diubah setelah terkirim, atau tekan lama untuk menghapus.')
        : router.push({ pathname: '/tx/[id]', params: { id: tx.id } }))}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${tx.note || cat.name}, ${formatRupiah(tx.amount)}, ${who}${pending ? ', menunggu dikirim' : ''}`}
      accessibilityHint={isMine && !transfer ? 'Ketuk untuk mengubah atau menghapus' : 'Ketuk untuk melihat detail'}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={[styles.icon, { backgroundColor: cat.color + '24' }]}>
        <CategoryIcon slug={cat.slug} color={cat.color} size={24} />
        <View style={[styles.badge, { backgroundColor: wc.bg }]}>
          {walletType === 'private'
            ? <Ph name="lock-simple" size={12} weight="fill" color={colors.privateDeep} />
            : <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 11 }}>{badge}</Text>}
        </View>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="heading" numberOfLines={1}>{tx.note || cat.name}</Txt>
        <Txt variant="caption" numberOfLines={1}>
          {walletName ? `${walletName}, ` : ''}{cat.name}{walletType === 'shared' ? `, dicatat ${who}` : ''}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Txt variant="amount" color={transfer ? colors.muted : income ? colors.success : colors.ink}>
          {income ? '+' : '−'}{formatRupiah(tx.amount)}
        </Txt>
        {pending ? (
          <View style={styles.pending}>
            <Ph name="cloud-arrow-up" size={14} color={colors.muted} />
            <Txt variant="caption">Menunggu</Txt>
          </View>
        ) : <Txt variant="caption">{timeLabel(new Date(tx.occurred_at))}</Txt>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pending: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', right: -5, bottom: -5, width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg,
  },
});
