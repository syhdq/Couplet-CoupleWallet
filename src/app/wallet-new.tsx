import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProviderIcon, readableOn } from '@/components/Icon';
import { BackButton, Button, ErrorText, Field, MoneyField, Pills, Screen, Txt } from '@/components/ui';
import { useCouple, useCreateWallet } from '@/features/data';
import { friendlyError, isRetryable } from '@/features/errors';
import type { WalletType } from '@/features/types';
import { PROVIDERS, type Provider } from '@/lib/providers';
import { colors, fonts, radius, space } from '@/theme/tokens';

export default function NewWallet() {
  const params = useLocalSearchParams<{ type?: WalletType }>();
  const couple = useCouple();
  const create = useCreateWallet();
  const [provider, setProvider] = useState<Provider>('gopay');
  const [name, setName] = useState('GoPay');
  const [nameTouched, setNameTouched] = useState(false);
  const [type, setType] = useState<WalletType>(params.type === 'shared' ? 'shared' : 'private');
  const [balance, setBalance] = useState(0);
  const hasPartner = !!couple.data?.partner;

  const pick = (id: Provider) => {
    setProvider(id);
    if (!nameTouched) setName(PROVIDERS.find((p) => p.id === id)!.name);
  };

  const [tried, setTried] = useState(false);
  const missingName = !name.trim();
  const submit = () => {
    setTried(true);
    if (missingName) return;
    const p = PROVIDERS.find((x) => x.id === provider)!;
    create.mutate(
      { type, name: name.trim(), emoji: p.emoji, provider, openingBalance: balance },
      { onSuccess: (id) => router.replace({ pathname: '/wallet/[id]', params: { id } }) },
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="title">Tambah dompet</Txt>
      </View>

      <Txt variant="body" color={colors.inkSoft}>
        Catat saldo e-wallet atau rekening supaya tahu sisa uang di mana saja.
      </Txt>

      <View style={styles.grid}>
        {PROVIDERS.map((p) => {
          const on = p.id === provider;
          return (
            <Pressable key={p.id} onPress={() => pick(p.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              accessibilityLabel={p.name}
              style={[styles.tile, on && { borderColor: colors.accent, backgroundColor: colors.selectedSoft }]}>
              <View style={[styles.badge, { backgroundColor: p.color + '2E' }]}>
                <ProviderIcon provider={p.id} size={22} weight="fill" color={readableOn(p.color)} />
              </View>
              <Txt variant="caption" numberOfLines={1} color={on ? colors.selectedInk : colors.inkSoft}
                style={{ fontFamily: fonts.semibold }}>{p.name}</Txt>
            </Pressable>
          );
        })}
      </View>

      <Field label="Nama dompet" value={name} maxLength={40}
        onChangeText={(t) => { setName(t); setNameTouched(true); }} placeholder="mis. GoPay Istri, BCA Gaji" />
      {tried && missingName ? <Txt variant="caption" color={colors.danger}>Nama dompet belum diisi.</Txt> : null}

      <MoneyField label="Saldo sekarang" value={balance} onChange={setBalance}
        hint="Lihat saldonya di aplikasi e-wallet atau m-banking. Bisa disesuaikan nanti." />

      <View style={{ gap: space.sm }}>
        <Txt variant="label">Siapa yang bisa melihat</Txt>
        <Pills<WalletType>
          value={type}
          onChange={setType}
          options={[
            { value: 'private', label: 'Hanya aku', icon: 'lock-simple' },
            { value: 'shared', label: 'Kami berdua', icon: 'heart' },
          ]}
        />
        <Txt variant="caption" style={{ fontSize: 13, lineHeight: 19 }}>
          {type === 'private'
            ? 'Dompet ini, saldonya, dan transaksinya tidak bisa dilihat pasanganmu.'
            : hasPartner
              ? 'Kalian berdua bisa melihat saldo dan mencatat dari dompet ini.'
              : 'Pasanganmu akan melihatnya setelah bergabung.'}
        </Txt>
      </View>

      <ErrorText onRetry={isRetryable(create.error) ? submit : undefined}>{create.error ? friendlyError(create.error) : null}</ErrorText>
      <Button title="Simpan dompet" loading={create.isPending} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    width: '23%', flexGrow: 1, height: 84, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4,
  },
  badge: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
