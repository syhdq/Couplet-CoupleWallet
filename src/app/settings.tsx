import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconLabel, Ph, WalletGlyph } from '@/components/Icon';
import { AvatarPicker } from '@/components/AvatarPicker';
import { InviteCard } from '@/components/InviteCard';
import { Avatar, BackButton, Button, Card, ErrorText, Field, Pills, Screen, SectionTitle, Txt } from '@/components/ui';
import { useCouple, useProfile, useUpdateBudget, useUpdateProfile, useWallets } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { useSession } from '@/features/session';
import type { Wallet, WalletType } from '@/features/types';
import { DEFAULT_AVATAR } from '@/lib/avatar';
import { supabase } from '@/lib/supabase';
import { digitsToNumber, formatRupiah } from '@/lib/money';
import { colors, edge, radius, space, walletColor } from '@/theme/tokens';

export default function Settings() {
  const { session } = useSession();
  const profile = useProfile();
  const couple = useCouple();
  const wallets = useWallets();
  const updateProfile = useUpdateProfile();
  const [name, setName] = useState(() => profile.data?.display_name ?? '');
  const [emoji, setEmoji] = useState(() => profile.data?.avatar_emoji ?? DEFAULT_AVATAR);
  const [editingProfile, setEditingProfile] = useState(false);

  const partner = couple.data?.partner;

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="title">Pengaturan</Txt>
      </View>

      {/* Profil */}
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar value={emoji} size={56} bg={colors.kunyitSoft} color={colors.kunyit} />
          <View style={{ flex: 1 }}>
            <Txt variant="subtitle">{profile.data?.display_name}</Txt>
            <Txt variant="caption">{session?.user.email}</Txt>
          </View>
          <Pressable onPress={() => setEditingProfile((v) => !v)} hitSlop={10}>
            <Txt variant="label" color={colors.accent}>{editingProfile ? 'Tutup' : 'Ubah profil'}</Txt>
          </Pressable>
        </View>
        {editingProfile ? (
          <>
            <Field label="Username" value={name} onChangeText={setName} maxLength={24} autoCapitalize="none" autoCorrect={false} />
            <AvatarPicker value={emoji} onChange={setEmoji} />
            <ErrorText>{updateProfile.error ? friendlyError(updateProfile.error) : null}</ErrorText>
            <Button title="Simpan profil" loading={updateProfile.isPending} disabled={!name.trim()}
              onPress={() => updateProfile.mutate({ display_name: name.trim(), avatar_emoji: emoji }, { onSuccess: () => setEditingProfile(false) })} />
          </>
        ) : null}
      </Card>

      {/* Budget */}
      <SectionTitle>Budget bulanan</SectionTitle>
      {wallets.data?.shared ? <BudgetCard wallet={wallets.data.shared} hint="Kalian berdua bisa melihat dan mengubahnya." /> : null}
      {wallets.data?.private ? <BudgetCard wallet={wallets.data.private} hint="Hanya kamu yang bisa melihat." /> : null}

      {/* Dompet default */}
      <SectionTitle>Simpan ke mana biasanya</SectionTitle>
      <View style={{ gap: space.sm }}>
        <Pills<WalletType>
          value={profile.data?.default_wallet ?? 'shared'}
          onChange={(v) => updateProfile.mutate({ default_wallet: v })}
          options={[
            { value: 'shared', label: 'Bersama', icon: 'heart' },
            { value: 'private', label: 'Pribadi', icon: 'lock-simple' },
          ]}
        />
        <Txt variant="caption" style={{ fontSize: 13, lineHeight: 19 }}>
          Dompet ini jadi tombol utama saat mencatat. Yang lain tetap bisa dipilih dengan satu ketukan, atau tulis “pribadi” di kalimatnya.
        </Txt>
      </View>

      {/* Pasangan */}
      <SectionTitle>Pasangan</SectionTitle>
      {partner ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar value={partner.avatar_emoji} size={44} bg={colors.sharedSoft} color={colors.sharedDeep} />
          <View style={{ flex: 1 }}>
            <Txt variant="heading">{partner.display_name}</Txt>
            <Txt variant="caption">Terhubung di dompet bersama</Txt>
          </View>
        </Card>
      ) : couple.data ? (
        <InviteCard couple={couple.data} />
      ) : null}

      <View style={styles.privacy}>
        <IconLabel icon="lock-simple" weight="fill" size={16} gap={7} color={colors.privateDeep}>
          <Txt variant="heading" color={colors.privateDeep}>Dompet pribadi tetap rahasia</Txt>
        </IconLabel>
        <Txt variant="body" color={colors.inkSoft} style={{ fontSize: 14, lineHeight: 20 }}>
          Transaksi dan budget pribadi dikunci langsung di database. Pasanganmu tidak bisa membacanya, termasuk lewat API.
        </Txt>
      </View>

      <SectionTitle>Bantuan</SectionTitle>
      <Pressable onPress={() => router.push('/help')} accessibilityRole="link"
        style={({ pressed }) => [styles.helpRow, pressed && { opacity: 0.8 }]}>
        <Ph name="chat-circle-text" size={22} color={colors.accent as string} />
        <View style={{ flex: 1, gap: 1 }}>
          <Txt variant="heading">Cara mencatat</Txt>
          <Txt variant="caption">Contoh kalimat, suara, struk, dan cara jatah aman dihitung</Txt>
        </View>
        <Ph name="caret-right" size={18} weight="bold" color={colors.muted as string} />
      </Pressable>

      <Button title="Keluar" variant="danger" onPress={() => supabase.auth.signOut()} style={{ marginTop: space.md }} />
    </Screen>
  );
}

function BudgetCard({ wallet, hint }: { wallet: Wallet; hint: string }) {
  const update = useUpdateBudget();
  const [value, setValue] = useState(wallet.monthly_budget ? String(wallet.monthly_budget) : '');
  const c = walletColor(wallet.type);
  const dirty = digitsToNumber(value) !== wallet.monthly_budget;

  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <WalletGlyph wallet={wallet} size={16} color={c.deep} />
        <Txt variant="heading" color={c.deep}>{wallet.name}</Txt>
      </View>
      <Field
        value={value ? formatRupiah(digitsToNumber(value)) : ''}
        onChangeText={(t) => setValue(String(digitsToNumber(t) || ''))}
        keyboardType="number-pad"
        placeholder="Belum diatur"
        hint={hint}
      />
      {dirty ? (
        <Button title="Simpan budget" color={c.fg} loading={update.isPending}
          onPress={() => update.mutate({ walletId: wallet.id, amount: digitsToNumber(value) })} />
      ) : null}
      <ErrorText>{update.error ? friendlyError(update.error) : null}</ErrorText>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  helpRow: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface,
    borderRadius: radius.lg, padding: space.lg, ...edge,
  },
  privacy: { gap: space.xs, backgroundColor: colors.privateSoft, borderRadius: radius.lg, padding: space.lg },
});
