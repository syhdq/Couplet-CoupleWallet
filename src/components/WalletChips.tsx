import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Ph, ProviderIcon, readableOn } from '@/components/Icon';
import { Txt } from '@/components/ui';
import type { Wallet } from '@/features/types';
import { formatCompact } from '@/lib/money';
import { getProvider } from '@/lib/providers';
import { colors, fonts, radius, space } from '@/theme/tokens';

/**
 * Baris dompet tambahan (GoPay, DANA, …) di bawah tombol Bersama/Pribadi.
 * Satu ketukan = simpan ke dompet itu.
 */
export function WalletChips({
  wallets, balances, highlightId, savingId, disabled, dimmed, onPick, label = 'Atau pakai',
}: {
  wallets: Wallet[];
  balances?: Map<string, number>;
  highlightId?: string | null;
  savingId?: string | null;
  disabled?: boolean;
  /** Tampak redup tapi tetap bisa diketuk (mis. supaya bisa menjelaskan kenapa belum bisa simpan). */
  dimmed?: boolean;
  onPick: (w: Wallet) => void;
  label?: string;
}) {
  if (!wallets.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="caption">{label}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
        {wallets.map((w) => {
          const on = w.id === highlightId;
          const p = getProvider(w.provider);
          const bal = balances?.get(w.id);
          return (
            <Pressable
              key={w.id}
              disabled={disabled}
              onPress={() => onPick(w)}
              accessibilityRole="button"
              accessibilityLabel={`Simpan ke ${w.name}${w.type === 'shared' ? ', bersama' : ', pribadi'}`}
              style={({ pressed }) => [
                styles.chip,
                on && { backgroundColor: colors.accent, borderColor: colors.accent },
                (disabled || dimmed) && { opacity: 0.4 },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}>
              {savingId === w.id ? (
                <ActivityIndicator size="small" color={on ? colors.onAccent : colors.accent} />
              ) : (
                <>
                  <ProviderIcon provider={p.id} size={17} weight="fill" color={on ? colors.onAccent : readableOn(p.color)} />
                  <Txt variant="label" style={{ fontFamily: fonts.bold }} color={on ? colors.onAccent : colors.ink}>{w.name}</Txt>
                  {bal !== undefined ? (
                    <Txt variant="caption" color={on ? colors.onAccentMuted : colors.muted}>{formatCompact(bal)}</Txt>
                  ) : null}
                  <Ph name={w.type === 'private' ? 'lock-simple' : 'heart'} size={12} weight="fill" color={on ? colors.onAccentMuted : colors.muted} />
                </>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, minWidth: 64, justifyContent: 'center',
  },
});
