import { Ph } from '@/components/Icon';
import { StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useAmountHistory } from '@/features/data';
import { amountWarning } from '@/lib/amountCheck';
import { colors, space } from '@/theme/tokens';

/**
 * Baris peringatan di bawah nominal saat jumlahnya jauh di atas kebiasaan kategori itu.
 * Tidak memblokir simpan: hanya mengajak cek ulang jumlah nol.
 */
export function AmountWarning({ amount, slug, kind, ignoreId }: {
  amount: number | null; slug: string; kind: 'expense' | 'income'; ignoreId?: string;
}) {
  const history = useAmountHistory();
  const msg = amountWarning(amount, slug, kind, ignoreId ? history.filter((t) => t.id !== ignoreId) : history);
  if (!msg) return null;
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <View style={{ marginTop: 1 }}><Ph name="warning-circle" size={16} weight="fill" color={colors.danger as string} /></View>
      <Txt variant="caption" color={colors.ink} style={{ flex: 1 }}>{msg}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs + 2, alignItems: 'flex-start' },
});
