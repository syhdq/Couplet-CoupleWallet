import { describe, expect, it } from 'vitest';

import { daysUntil, dueLabel, firstDue, monthlyNeeded, nextDue } from './bills';
import { computeSafeToSpend, sumExpenses } from './budget';
import { dailyExpenseTotals } from './calendar';
import {
  buildAiContext, categoryBreakdown, categoryGroups, changeText, OTHER_GROUP, isQuestion, percentChange, sameDayCutoff, totalEarned, totalSpent, type ReportTx,
} from './insights';
import { matchWallet, stripWalletName } from './walletMatch';

const tx = (p: Partial<ReportTx>): ReportTx => ({
  amount: 10000, kind: 'expense', category_slug: 'makan', note: '', occurred_at: '2026-12-02T05:00:00.000Z',
  wallet_id: 'w1', created_by: 'u1', ...p,
});

describe('pindah saldo tidak dihitung sebagai pengeluaran', () => {
  const txs = [
    tx({ amount: 30000 }),
    tx({ amount: 100000, category_slug: 'transfer' }),
    tx({ amount: 100000, kind: 'income', category_slug: 'transfer' }),
    tx({ amount: 5000000, kind: 'income', category_slug: 'pemasukan' }),
  ];
  it('sumExpenses & budget', () => {
    expect(sumExpenses(txs)).toBe(30000);
    expect(computeSafeToSpend(1000000, txs, new Date(2026, 11, 4)).spentThisMonth).toBe(30000);
  });
  it('kalender & laporan', () => {
    expect(dailyExpenseTotals(txs).get(2)).toBe(30000);
    expect(totalSpent(txs)).toBe(30000);
    expect(totalEarned(txs)).toBe(5000000);
    expect(categoryBreakdown(txs).map((r) => r.slug)).toEqual(['makan']);
  });
});

describe('tagihan rutin', () => {
  it('nextDue menjaga tanggal 31 di bulan pendek', () => {
    expect(nextDue('2026-01-31', 31)).toBe('2026-02-28');
    expect(nextDue('2026-02-28', 31)).toBe('2026-03-31');
    expect(nextDue('2026-12-05', 5)).toBe('2027-01-05');
  });
  it('firstDue: bulan ini kalau belum lewat', () => {
    const today = new Date(2026, 11, 4);
    expect(firstDue(10, today)).toBe('2026-12-10');
    expect(firstDue(4, today)).toBe('2026-12-04');
    expect(firstDue(1, today)).toBe('2027-01-01');
    expect(firstDue(31, new Date(2027, 1, 10))).toBe('2027-02-28');
  });
  it('label jatuh tempo', () => {
    const today = new Date(2026, 11, 4);
    expect(daysUntil('2026-12-07', today)).toBe(3);
    expect(dueLabel('2026-12-04', today)).toBe('Jatuh tempo hari ini');
    expect(dueLabel('2026-12-05', today)).toBe('Besok');
    expect(dueLabel('2026-12-02', today)).toBe('Telat 2 hari');
  });
  it('monthlyNeeded', () => {
    const today = new Date(2026, 11, 4);
    expect(monthlyNeeded(10_000_000, 1_000_000, '2027-06-01', today)).toBe(1_500_000);
    expect(monthlyNeeded(10_000_000, 12_000_000, '2027-06-01', today)).toBe(0);
    expect(monthlyNeeded(10_000_000, 0, null, today)).toBeNull();
    expect(monthlyNeeded(900_000, 0, '2026-12-20', today)).toBe(900_000);
  });
});

describe('dompet disebut di chat', () => {
  const wallets = [{ id: 'g', name: 'GoPay' }, { id: 'd', name: 'DANA' }, { id: 'dr', name: 'DANA Rumah' }];
  it('mencocokkan nama utuh, terpanjang menang', () => {
    expect(matchWallet('kopi 25rb pakai gopay', wallets)?.id).toBe('g');
    expect(matchWallet('listrik 300rb dana rumah', wallets)?.id).toBe('dr');
    expect(matchWallet('bayar pake DANA ya', wallets)?.id).toBe('d');
    expect(matchWallet('danau toba 100rb', wallets)).toBeNull();
  });
  it('membuang nama dompet dari catatan', () => {
    expect(stripWalletName('kopi pakai gopay', 'GoPay')).toBe('kopi');
    expect(stripWalletName('listrik dana rumah', 'DANA Rumah')).toBe('listrik');
    expect(stripWalletName('gopay martabak', 'GoPay')).toBe('martabak');
  });
});

describe('pertanyaan vs catatan', () => {
  it.each([
    ['berapa total kopi bulan ini?', true],
    ['bulan ini paling boros di mana', true],
    ['kenapa pengeluaran naik', true],
    ['rangkum 3 bulan terakhir', true],
    ['kopi kenangan 35rb', false],
    ['beli galon 22rb?', false],
    ['makan siang 30000', false],
    ['apa', false],
  ])('%s → %s', (text, expected) => expect(isQuestion(text)).toBe(expected));
});

describe('laporan', () => {
  it('perbandingan kategori & persen', () => {
    const rows = categoryBreakdown(
      [tx({ amount: 60000 }), tx({ amount: 40000, category_slug: 'kopi' })],
      [tx({ amount: 30000 })],
    );
    expect(rows[0]).toMatchObject({ slug: 'makan', total: 60000, prev: 30000, share: 0.6 });
    expect(percentChange(60000, 30000)).toBe(100);
    expect(percentChange(1, 0)).toBeNull();
  });
  it('bulan lalu dipotong ke tanggal yang sama', () => {
    const prev = [tx({ occurred_at: '2026-11-03T05:00:00.000Z' }), tx({ occurred_at: '2026-11-20T05:00:00.000Z' })];
    expect(sameDayCutoff(prev, 4)).toHaveLength(1);
  });
  it('konteks AI berisi angka yang sudah dijumlah, tanpa id', () => {
    const ctx = buildAiContext({
      today: new Date(2026, 11, 4),
      scopeLabel: 'Semua dompet',
      months: [
        { label: 'Desember 2026', txs: [tx({ note: 'Kopi', category_slug: 'kopi', amount: 25000 }), tx({ note: 'kopi', category_slug: 'kopi', amount: 20000 })] },
        { label: 'November 2026', txs: [tx({ occurred_at: '2026-11-02T05:00:00.000Z', amount: 90000 })] },
      ],
      walletName: () => 'Dompet Bersama',
      personName: () => 'Kamu',
      budgets: [{ name: 'Dompet Bersama', budget: 5000000, spent: 45000 }],
      goals: [], bills: [],
    });
    expect(ctx.ringkasan_per_bulan[0].pengeluaran).toBe(45000);
    expect(ctx.bulan_ini?.sering_dibeli[0]).toEqual({ catatan: 'kopi', kali: 2, total: 45000 });
    expect(ctx.bulan_sebelumnya_sampai_tanggal_yang_sama?.pengeluaran).toBe(90000);
    expect(JSON.stringify(ctx)).not.toContain('w1');
  });
});

describe('categoryGroups', () => {
  const row = (slug: string, total: number) => ({ slug, total, count: 1, share: total / 100, prev: 0 });
  it('tetap apa adanya bila kategori ≤ max', () => {
    const g = categoryGroups([row('makan', 60), row('kopi', 40)], 6);
    expect(g.map((x) => x.slug)).toEqual(['makan', 'kopi']);
  });
  it('menggabungkan ekor jadi satu irisan', () => {
    const rows = [row('a', 30), row('b', 20), row('c', 15), row('d', 12), row('e', 10), row('f', 8), row('g', 5)];
    const g = categoryGroups(rows, 6);
    expect(g).toHaveLength(6);
    expect(g[5]).toMatchObject({ slug: OTHER_GROUP, total: 13, count: 2, slugs: ['f', 'g'] });
    expect(g[5].share).toBeCloseTo(0.13);
  });
});

describe('changeText', () => {
  it('memakai persen untuk perubahan kecil', () => {
    expect(changeText(12)).toBe('12% lebih banyak dari');
    expect(changeText(-30)).toBe('30% lebih hemat dari');
    expect(changeText(0)).toBe('Sama dengan');
  });
  it('memakai "× lipat" kalau naik 100% atau lebih', () => {
    expect(changeText(100)).toBe('2× lipat dari');
    expect(changeText(336)).toBe('4,4× lipat dari');
  });
});
