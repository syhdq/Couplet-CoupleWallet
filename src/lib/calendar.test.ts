import { describe, expect, it } from 'vitest';

import { dailyExpenseTotals, intensity, monthGrid, topDays } from './calendar';

describe('monthGrid (Senin di kolom pertama)', () => {
  it('Desember 2026 mulai Selasa: satu sel kosong di depan', () => {
    const weeks = monthGrid(new Date(2026, 11, 1));
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toBe(1);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter((d) => d !== null)).toHaveLength(31);
  });
  it('Februari 2027 mulai Senin: tanpa sel kosong di depan', () => {
    expect(monthGrid(new Date(2027, 1, 1))[0][0]).toBe(1);
  });
});

describe('dailyExpenseTotals', () => {
  const tx = (day: number, amount: number, kind: 'expense' | 'income' = 'expense') =>
    ({ amount, kind, occurred_at: new Date(2026, 11, day, 10).toISOString() });
  it('menjumlah pengeluaran per tanggal, pemasukan diabaikan', () => {
    const m = dailyExpenseTotals([tx(3, 35000), tx(3, 22000), tx(4, 50000), tx(4, 8000000, 'income')]);
    expect(m.get(3)).toBe(57000);
    expect(m.get(4)).toBe(50000);
    expect(m.has(5)).toBe(false);
  });
});

describe('intensity', () => {
  it('0 untuk hari tanpa pengeluaran', () => expect(intensity(0, 100)).toBe(0));
  it('hari terboros level 4', () => expect(intensity(100, 100)).toBe(4));
  it('pengeluaran kecil tetap terlihat (level 1)', () => expect(intensity(1, 100)).toBe(1));
  it('tengah-tengah', () => expect(intensity(50, 100)).toBe(2));
});

describe('topDays', () => {
  it('urut dari terbesar, maksimal n', () => {
    const m = new Map([[1, 10], [2, 50], [3, 30], [4, 40]]);
    expect(topDays(m, 3)).toEqual([[2, 50], [4, 40], [3, 30]]);
  });
});
