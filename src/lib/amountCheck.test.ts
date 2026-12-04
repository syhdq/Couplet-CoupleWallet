import { describe, expect, it } from 'vitest';
import { amountWarning } from './amountCheck';

const kopi = (amount: number) => ({ amount, kind: 'expense' as const, category_slug: 'kopi' });
const hist = [kopi(30_000), kopi(35_000), kopi(28_000), kopi(40_000)];

describe('amountWarning', () => {
  it('nol kebanyakan di kategori yang biasanya kecil', () => {
    expect(amountWarning(350_000, 'kopi', 'expense', hist)).toMatch(/sekitar Rp32\.500/);
  });
  it('nominal wajar tidak diperingatkan', () => {
    expect(amountWarning(60_000, 'kopi', 'expense', hist)).toBeNull();
  });
  it('kategori kecil: selisih di bawah 100rb diabaikan', () => {
    const parkir = [2_000, 2_000, 3_000].map((amount) => ({ amount, kind: 'expense' as const, category_slug: 'parkir' }));
    expect(amountWarning(50_000, 'parkir', 'expense', parkir)).toBeNull();
  });
  it('tanpa riwayat: hanya nominal yang sangat besar', () => {
    expect(amountWarning(5_000_000, 'belanja', 'expense', [])).toBeNull();
    expect(amountWarning(25_000_000, 'belanja', 'expense', [])).toMatch(/besar sekali/);
  });
  it('pemasukan tidak dicek', () => {
    expect(amountWarning(80_000_000, 'pemasukan', 'income', [])).toBeNull();
  });
});
