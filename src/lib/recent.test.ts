import { describe, expect, it } from 'vitest';

import { recentRepeats, type RepeatSource } from './recent';

const tx = (id: string, note: string, amount: number, extra: Partial<RepeatSource> = {}): RepeatSource => ({
  id, note, amount, kind: 'expense', category_slug: 'makan', wallet_id: 'w1', transfer_id: null, ...extra,
});

describe('recentRepeats', () => {
  it('mengambil 3 catatan terbaru yang berbeda', () => {
    const rows = [tx('1', 'Kopi', 25000), tx('2', 'kopi ', 25000), tx('3', 'Bensin', 50000), tx('4', 'Parkir', 5000), tx('5', 'Makan', 40000)];
    expect(recentRepeats(rows).map((r) => r.id)).toEqual(['1', '3', '4']);
  });
  it('melewati pindah saldo', () => {
    const rows = [tx('1', 'Ke GoPay', 100000, { transfer_id: 'x', category_slug: 'transfer' }), tx('2', 'Kopi', 25000)];
    expect(recentRepeats(rows).map((r) => r.id)).toEqual(['2']);
  });
  it('nominal beda dihitung catatan lain', () => {
    expect(recentRepeats([tx('1', 'Kopi', 25000), tx('2', 'Kopi', 30000)]).length).toBe(2);
  });
});
