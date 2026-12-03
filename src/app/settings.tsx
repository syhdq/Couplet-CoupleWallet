import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { EmojiPicker } from '@/components/EmojiPicker';
import { InviteCard } from '@/components/InviteCard';
import { Avatar, Button, Card, ErrorText, Field, Screen, Segmented, Txt } from '@/components/ui';
import { useCouple, useProfile, useUpdateBudget, useUpdateProfile, useWallets } from '@/features/data';
import { friendlyError } from '@/features/errors';
import { useSession } from '@/features/session';
import type { Wallet, WalletType } from '@/features/types';
import { supabase } from '@/lib/supabase';
import { digitsToNumber, formatRupiah } from '@/lib/money';
import { colors, space, walletColor } from '@/theme/tokens';

export default function Settings() {
  const { session } = useSession();
  const profile = useProfile();
  const couple = useCouple();
  const wallets = useWallets();
  const updateProfile = useUpdateProfile();
  const [name, setName] = useState(() => profile.data?.display_name ?? '');
  const [emoji, setEmoji] = useState(() => profile.data?.avatar_emoji ?? '🙂');
  const [editingProfile, setEditingProfile] = useState(false);

  const partner = couple.data?.partner;

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back} accessibilityLabel="Kembali">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Txt variant="title">Pengaturan</Txt>
      </View>

      {/* Profil */}
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar emoji={emoji} size={52} bg={colors.sharedSoft} />
          <View style={{ flex: 1 }}>
            <Txt variant="heading">{profile.data?.display_name}</Txt>
            <Txt variant="caption">{session?.user.email}</Txt>
          </View>
          <Pressable onPress={() => setEditingProfile((v) => !v)} hitSlop={10}>
            <Txt variant="label" color={colors.shared}>{editingProfile ? 'Tutup' : 'Ubah'}</Txt>
          </Pressable>
        </View>
        {editingProfile ? (
          <>
            <Field label="Nama panggilan" value={name} onChangeText={setName} />
            <EmojiPicker value={emoji} onChange={setEmoji} />
            <ErrorText>{updateProfile.error ? friendlyError(updateProfile.error) : null}</ErrorText>
            <Button title="Simpan profil" loading={updateProfile.isPending} disabled={!name.trim()}
              onPress={() => updateProfile.mutate({ display_name: name.trim(), avatar_emoji: emoji }, { onSuccess: () => setEditingProfile(false) })} />
          </>
        ) : null}
      </Card>

      {/* Budget */}
      <Txt variant="label" style={styles.section}>BUDGET BULANAN</Txt>
      {wallets.data?.shared ? <BudgetCard wallet={wallets.data.shared} hint="Dilihat & bisa diubah berdua." /> : null}
      {wallets.data?.private ? <BudgetCard wallet={wallets.data.private} hint="Hanya kamu yang bisa melihat." /> : null}

      {/* Dompet default */}
      <Txt variant="label" style={styles.section}>TOMBOL UTAMA SAAT MENCATAT</Txt>
      <Card style={{ gap: space.sm }}>
        <Segmented<WalletType>
          value={profile.data?.default_wallet ?? 'shared'}
          onChange={(v) => updateProfile.mutate({ default_wallet: v })}
          options={[{ value: 'shared', label: '💑 Bersama' }, { value: 'private', label: '🔒 Pribadi' }]}
        />
        <Txt variant="caption">Tombol ini yang disorot di kartu konfirmasi. Kamu tetap bisa pilih yang lain dengan 1 tap, atau ketik “pribadi”/“bersama” di kalimat.</Txt>
      </Card>

      {/* Pasangan */}
      <Txt variant="label" style={styles.section}>PASANGAN</Txt>
      {partner ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar emoji={partner.avatar_emoji} size={44} bg={colors.sharedSoft} />
          <View style={{ flex: 1 }}>
            <Txt variant="heading">{partner.display_name}</Txt>
            <Txt variant="caption">Terhubung di Dompet Bersama 💑</Txt>
          </View>
        </Card>
      ) : couple.data ? (
        <InviteCard couple={couple.data} />
      ) : null}

      <Card style={{ gap: space.xs, backgroundColor: colors.privateSoft }}>
        <Txt variant="label" color={colors.private}>🔒 Soal privasi</Txt>
        <Txt variant="caption" style={{ fontSize: 13, lineHeight: 19 }}>
          Transaksi & budget Dompet Pribadi dikunci di level database (Row Level Security). Pasanganmu secara teknis tidak bisa membacanya — bahkan lewat API.
        </Txt>
      </Card>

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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="heading" color={c.fg}>{wallet.emoji} {wallet.name}</Txt>
        <Txt variant="caption">{wallet.monthly_budget ? formatRupiah(wallet.monthly_budget) : 'Belum diatur'}</Txt>
      </View>
      <Field
        value={value ? formatRupiah(digitsToNumber(value)) : ''}
        onChangeText={(t) => setValue(String(digitsToNumber(t) || ''))}
        keyboardType="number-pad"
        placeholder="Rp0"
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
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: space.sm, letterSpacing: 0.5, color: colors.muted },
});
