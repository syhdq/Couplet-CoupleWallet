import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import type { Transaction } from '@/features/types';
import { dailyExpenseTotals, intensity, monthGrid, topDays } from '@/lib/calendar';
import { formatCompact, formatRupiah } from '@/lib/money';
import { colors, fonts, radius, space } from '@/theme/tokens';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
// Emas makin pekat = makin boros
const HEAT = ['transparent', 'rgba(227,203,146,0.14)', 'rgba(227,203,146,0.30)', 'rgba(227,203,146,0.55)', 'rgba(227,203,146,0.92)'];

/** Kalender bulanan: tiap tanggal diwarnai sesuai besar pengeluarannya. */
export function FinanceCalendar({ month, txs, selected, onSelect, today }: {
  month: Date;
  txs: Transaction[];
  selected: number | null;
  onSelect: (day: number) => void;
  today: number | null;
}) {
  const totals = dailyExpenseTotals(txs);
  const max = Math.max(0, ...totals.values());
  const top = topDays(totals, 3);
  const spentDays = totals.size;
  const totalOut = [...totals.values()].reduce((s, v) => s + v, 0);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const elapsed = today ?? daysInMonth;
  const dayName = (d: number) => DAY_NAMES[new Date(month.getFullYear(), month.getMonth(), d).getDay()];

  return (
    <View style={{ gap: space.lg }}>
      <View>
        <View style={styles.week}>
          {WEEKDAYS.map((w, i) => (
            <Txt key={w} variant="caption" style={[styles.weekday, i >= 5 && { color: colors.sharedDeep }]}>{w}</Txt>
          ))}
        </View>
        {monthGrid(month).map((week, wi) => (
          <View key={wi} style={styles.week}>
            {week.map((day, di) => {
              if (day === null) return <View key={di} style={styles.cell} />;
              const value = totals.get(day) ?? 0;
              const level = intensity(value, max);
              const isSel = day === selected;
              const future = today !== null && day > today;
              return (
                <Pressable
                  key={di}
                  onPress={() => onSelect(day)}
                  disabled={future}
                  accessibilityLabel={`${dayName(day)} ${day}, pengeluaran ${formatRupiah(value)}`}
                  accessibilityState={{ selected: isSel }}
                  style={[
                    styles.cell, styles.day, { backgroundColor: HEAT[level] },
                    day === today && styles.today, isSel && styles.selected, future && { opacity: 0.35 },
                  ]}>
                  <Txt style={[styles.num, level === 4 && { color: colors.onInk }]}>{day}</Txt>
                  <Txt style={[styles.val, level === 4 && { color: colors.onInk }]} numberOfLines={1}>
                    {value > 0 ? formatCompact(value) : ''}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {top.length ? (
        <View style={{ gap: space.sm }}>
          <Txt variant="subtitle">Hari paling boros</Txt>
          {top.map(([day, value], i) => (
            <Pressable key={day} onPress={() => onSelect(day)} style={styles.topRow} accessibilityRole="button">
              <View style={[styles.rank, i === 0 && { backgroundColor: colors.accent }]}>
                <Txt style={[styles.rankText, i === 0 && { color: colors.onInk }]}>{i + 1}</Txt>
              </View>
              <Txt variant="heading" style={{ flex: 1 }}>{dayName(day)}, {day}</Txt>
              <Txt variant="amount">{formatRupiah(value)}</Txt>
            </Pressable>
          ))}
          <Txt variant="caption" style={{ fontSize: 13 }}>
            Ada pengeluaran di {spentDays} dari {elapsed} hari. Rata-rata {formatRupiah(Math.round(totalOut / Math.max(1, elapsed)))} per hari.
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 4, marginBottom: 4 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, paddingBottom: 4 },
  cell: { flex: 1, aspectRatio: 0.82 },
  day: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', gap: 1, borderWidth: 1.5, borderColor: 'transparent' },
  today: { borderColor: colors.border },
  selected: { borderColor: colors.ink },
  num: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  val: { fontFamily: fonts.medium, fontSize: 9.5, color: colors.inkSoft },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 },
  rank: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
});
