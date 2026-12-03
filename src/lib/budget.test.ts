import { describe, expect, it } from 'vitest';
import { computeSafeToSpend, daysLeftIncludingToday } from './budget';
import { formatCompact, formatRupiah } from './money';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();

describe('computeSafeToSpend', () => {
  const now = new Date(2026, 11, 3, 15); // 3 Des 2026, 29 hari tersisa termasuk hari ini

  it('menghitung jatah harian dari sisa budget sebelum hari ini', () => {
    const txs = [
      { amount: 100_000, kind: 'expense' as const, occurred_at: at(2026, 12, 1) },
      { amount: 45_000, kind: 'expense' as const, occurred_at: at(2026, 12, 3, 9) },
      { amount: 999_000, kind: 'income' as const, occurred_at: at(2026, 12, 2) },
      { amount: 500_000, kind: 'expense' as const, occurred_at: at(2026, 11, 30) }, // bulan lalu
    ];
    const s = computeSafeToSpend(3_000_000, txs, now);
    expect(s.daysLeft).toBe(29);
    expect(s.dailyAllowance).toBe(Math.floor(2_900_000 / 29)); // 100.000
    expect(s.spentToday).toBe(45_000);
    expect(s.remainingToday).toBe(55_000);
    expect(s.spentThisMonth).toBe(145_000);
    expect(s.remainingMonth).toBe(2_855_000);
  });

  it('remainingToday negatif saat lewat jatah', () => {
    const s = computeSafeToSpend(2_900_000, [
      { amount: 150_000, kind: 'expense', occurred_at: at(2026, 12, 3, 10) },
    ], now);
    expect(s.dailyAllowance).toBe(100_000);
    expect(s.remainingToday).toBe(-50_000);
  });

  it('tanpa budget', () => {
    expect(computeSafeToSpend(0, [], now)).toMatchObject({ hasBudget: false, dailyAllowance: 0 });
  });

  it('hari terakhir bulan = 1 hari tersisa', () => {
    expect(daysLeftIncludingToday(new Date(2026, 11, 31))).toBe(1);
    expect(daysLeftIncludingToday(new Date(2026, 1, 1))).toBe(28);
  });
});

describe('format', () => {
  it('formatRupiah', () => {
    expect(formatRupiah(35000)).toBe('Rp35.000');
    expect(formatRupiah(1250000)).toBe('Rp1.250.000');
    expect(formatRupiah(-50000)).toBe('−Rp50.000');
    expect(formatRupiah(500, { sign: true })).toBe('+Rp500');
  });
  it('formatCompact', () => {
    expect(formatCompact(35000)).toBe('35rb');
    expect(formatCompact(1500000)).toBe('1,5jt');
    expect(formatCompact(800)).toBe('800');
  });
});
