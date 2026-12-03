import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Txt } from '@/components/ui';
import type { Profile, Transaction, WalletType } from '@/features/types';
import { timeLabel } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { getCategory } from '@/parser/categories';
import { colors, space } from '@/theme/tokens';

type Props = {
  tx: Transaction;
  walletType: WalletType;
  author?: Profile | null;
  isMine: boolean;
  onLongPress?: () => void;
};

export function TxRow({ tx, walletType, author, isMine, onLongPress }: Props) {
  const cat = getCategory(tx.category_slug);
  const income = tx.kind === 'income';
  const who = walletType === 'private' ? '🔒 Pribadi' : `💑 ${isMine ? 'Kamu' : author?.display_name ?? 'Pasangan'}`;

  return (
    <Pressable onLongPress={onLongPress} delayLongPress={350} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={[styles.icon, { backgroundColor: cat.color + '22' }]}>
        <Text style={{ fontSize: 20 }}>{cat.emoji}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="heading" numberOfLines={1} style={{ fontSize: 15 }}>{tx.note || cat.name}</Txt>
        <Txt variant="caption" numberOfLines={1}>{cat.name} · {who}</Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Txt variant="heading" style={{ fontSize: 15 }} color={income ? colors.success : colors.ink}>
          {income ? '+' : '−'}{formatRupiah(tx.amount)}
        </Txt>
        <Txt variant="caption">{timeLabel(new Date(tx.occurred_at))}</Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
