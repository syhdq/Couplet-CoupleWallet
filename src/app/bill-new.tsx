import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { CATEGORY_ICON, IconLabel, readableOn, WalletGlyph } from '@/components/Icon';
import { BackButton, Button, ErrorText, Field, MoneyField, Screen, Txt } from '@/components/ui';
import { useCreateBill, useWallets, walletLabel } from '@/features/data';
import { friendlyError, isRetryable } from '@/features/errors';
import { firstDue, fromYmd } from '@/lib/bills';
import { dayLabel } from '@/lib/dates';
import { type CategorySlug, getCategory } from '@/parser/categories';
import { colors, fonts, radius, space } from '@/theme/tokens';

const PRESETS: { name: string; category: CategorySlug }[] = [
  { name: 'Listrik', category: 'tagihan' },
  { name: 'Internet', category: 'tagihan' },
  { name: 'Air PDAM', category: 'tagihan' },
  { name: 'Cicilan', category: 'tagihan' },
  { name: 'Sewa / kos', category: 'rumah' },
  { name: 'BPJS', category: 'kesehatan' },
  { name: 'Pulsa & data', category: 'tagihan' },
  { name: 'Langganan streaming', category: 'hiburan' },
  { name: 'Sekolah anak', category: 'anak' },
];
const CATS: CategorySlug[] = ['tagihan', 'rumah', 'transport', 'kesehatan', 'hiburan', 'anak', 'lainnya'];

export default function NewBill() {
  const wallets = useWallets();
  const create = useCreateBill();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategorySlug>('tagihan');
  const [amount, setAmount] = useState(0);
  const [day, setDay] = useState(new Date().getDate());
  const [walletId, setWalletId] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [tried, setTried] = useState(false);

  const all = (wallets.data?.all ?? []).filter((w) => !w.archived);
  const chosen = walletId ?? wallets.data?.shared?.id ?? all[0]?.id ?? null;
  const due = firstDue(day);

  const missingName = !name.trim();
  const missingAmount = amount <= 0;
  const submit = () => {
    setTried(true);
    if (!chosen || missingName || missingAmount) return;
    create.mutate(
      { wallet_id: chosen, name: name.trim(), amount, category_slug: category, day_of_month: day, next_due: due, auto_record: auto },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Txt variant="title">Tagihan rutin</Txt>
      </View>

      <View style={{ gap: space.sm }}>
        <Field label="Nama tagihan" value={name} onChangeText={setName} maxLength={40} placeholder="mis. Listrik rumah" />
        {tried && missingName ? <Txt variant="caption" color={colors.danger}>Beri nama tagihannya dulu.</Txt> : null}
        <View style={styles.wrap}>
          {PRESETS.map((p) => (
            <Pressable key={p.name} onPress={() => { setName(p.name); setCategory(p.category); }}
              style={[styles.chip, name === p.name && styles.chipOn]}>
              <Txt variant="caption" color={name === p.name ? colors.selectedInk : colors.inkSoft}>{p.name}</Txt>
            </Pressable>
          ))}
        </View>
      </View>

      <MoneyField label="Perkiraan per bulan" value={amount} onChange={setAmount}
        hint="Kalau jumlahnya berubah-ubah (mis. listrik), isi kira-kira. Bisa diubah saat membayar." />
      {tried && missingAmount ? <Txt variant="caption" color={colors.danger}>Isi perkiraan nominalnya dulu.</Txt> : null}

      <View style={{ gap: space.sm }}>
        <Txt variant="label">Jatuh tempo tiap tanggal</Txt>
        <View style={styles.days}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <Pressable key={d} onPress={() => setDay(d)} accessibilityRole="radio" accessibilityState={{ selected: d === day }}
              accessibilityLabel={`Tanggal ${d}`} style={[styles.day, d === day && { backgroundColor: colors.accent }]}>
              <Txt variant="label" color={d === day ? colors.onAccent : colors.inkSoft}>{d}</Txt>
            </Pressable>
          ))}
        </View>
        <Txt variant="caption">
          Pertama kali: {dayLabel(fromYmd(due))}{day > 28 ? '. Di bulan yang lebih pendek jatuh di tanggal terakhir.' : ''}
        </Txt>
      </View>

      <View style={{ gap: space.sm }}>
        <Txt variant="label">Kategori</Txt>
        <View style={styles.wrap}>
          {CATS.map((c) => {
            const cat = getCategory(c);
            return (
              <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipOn]}>
                <IconLabel icon={CATEGORY_ICON[cat.slug]} size={15} gap={6} color={category === c ? colors.selectedInk : readableOn(cat.color)}>
                  <Txt variant="caption" color={category === c ? colors.selectedInk : colors.inkSoft}>{cat.name}</Txt>
                </IconLabel>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Txt variant="label">Dibayar dari</Txt>
        <View style={styles.wrap}>
          {all.map((w) => (
            <Pressable key={w.id} onPress={() => setWalletId(w.id)} style={[styles.chip, chosen === w.id && styles.chipOn]}>
              <WalletGlyph wallet={w} size={15} color={chosen === w.id ? colors.selectedInk : colors.inkSoft} />
              <Txt variant="caption" color={chosen === w.id ? colors.selectedInk : colors.inkSoft} style={{ fontFamily: fonts.semibold }}>
                {w.is_main ? walletLabel(w.type) : w.name}
              </Txt>
            </Pressable>
          ))}
        </View>
        <Txt variant="caption">Tagihan di dompet pribadi tidak terlihat oleh pasangan.</Txt>
      </View>

      <View style={styles.autoRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="heading">Catat otomatis</Txt>
          <Txt variant="caption" style={{ lineHeight: 17 }}>
            {auto
              ? 'Saat jatuh tempo, pengeluaran langsung tercatat waktu aplikasi dibuka. Cocok untuk yang jumlahnya tetap.'
              : 'Kamu diingatkan di Beranda menjelang jatuh tempo, lalu bayar dengan satu ketukan.'}
          </Txt>
        </View>
        <Switch value={auto} onValueChange={setAuto} trackColor={{ true: colors.primary, false: colors.trackOff }} ios_backgroundColor={colors.trackOff}
          thumbColor={colors.onPrimary} accessibilityLabel="Catat otomatis" />
      </View>

      <ErrorText onRetry={isRetryable(create.error) ? submit : undefined}>{create.error ? friendlyError(create.error) : null}</ErrorText>
      <Button title="Simpan tagihan" loading={create.isPending} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: 12, minHeight: 40,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.selectedSoft },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  autoRow: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
});
