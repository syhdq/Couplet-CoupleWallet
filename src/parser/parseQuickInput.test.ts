import { describe, expect, it } from 'vitest';
import { parseAmount, parseQuickInput } from './parseQuickInput';

describe('parseAmount', () => {
  it.each([
    ['35rb', 35000],
    ['35 rb', 35000],
    ['35ribu', 35000],
    ['35 ribu', 35000],
    ['35k', 35000],
    ['35K', 35000],
    ['22.5rb', 22500],
    ['1,5jt', 1500000],
    ['1.5 juta', 1500000],
    ['2jt', 2000000],
    ['1.500rb', 1500000],
    ['Rp35.000', 35000],
    ['rp 35.000', 35000],
    ['35.000', 35000],
    ['1.250.000', 1250000],
    ['35000', 35000],
    ['1jt 250rb', 1250000],
    ['goceng', 5000],
    ['ceban', 10000],
    ['2 ceban', 20000],
  ])('%s → %d', (text, expected) => {
    expect(parseAmount(text)?.amount).toBe(expected);
  });

  it('mengabaikan jumlah barang kecil tanpa satuan', () => {
    expect(parseAmount('beli 2 galon 22rb')?.amount).toBe(22000);
  });

  it('angka kecil tunggal tanpa satuan dianggap ribuan (ditandai)', () => {
    const r = parseAmount('parkir 5');
    expect(r?.amount).toBe(5000);
    expect(r?.assumedThousands).toBe(true);
  });

  it('tidak ada angka → null', () => {
    expect(parseAmount('kopi kenangan')).toBeNull();
  });
});

describe('parseQuickInput', () => {
  it('kopi kenangan 35rb', () => {
    const r = parseQuickInput('kopi kenangan 35rb');
    expect(r).toMatchObject({
      amount: 35000, kind: 'expense', categorySlug: 'kopi', note: 'Kopi kenangan',
      walletHint: null, confidence: 'high',
    });
  });

  it('beli galon 22rb', () => {
    expect(parseQuickInput('beli galon 22rb')).toMatchObject({
      amount: 22000, categorySlug: 'rumah', note: 'Beli galon', confidence: 'high',
    });
  });

  it('kata kunci paling awal menang: nasi padang + es teh → makan', () => {
    expect(parseQuickInput('nasi padang sama es teh 40rb').categorySlug).toBe('makan');
  });

  it('frasa lebih panjang menang di posisi sama: susu formula → anak', () => {
    expect(parseQuickInput('susu formula 120rb').categorySlug).toBe('anak');
  });

  it('kata kunci tidak cocok di tengah kata (tas ≠ pertashop)', () => {
    expect(parseQuickInput('pertashop 30rb').categorySlug).not.toBe('fashion');
  });

  it('petunjuk dompet pribadi dibuang dari catatan', () => {
    expect(parseQuickInput('skincare 150rb pribadi')).toMatchObject({
      amount: 150000, categorySlug: 'fashion', walletHint: 'private', note: 'Skincare',
    });
  });

  it('petunjuk dompet bersama', () => {
    expect(parseQuickInput('belanja bulanan superindo 850rb berdua').walletHint).toBe('shared');
  });

  it('pemasukan: gajian 8jt', () => {
    expect(parseQuickInput('gajian 8jt')).toMatchObject({
      amount: 8000000, kind: 'income', categorySlug: 'pemasukan',
    });
  });

  it('tanda + berarti pemasukan', () => {
    expect(parseQuickInput('+500rb dari ibu').kind).toBe('income');
  });

  it('kategori tidak dikenal → lainnya, confidence low (perlu AI)', () => {
    expect(parseQuickInput('bayar arisan bu RT sama titip beli kerupuk 120k').confidence).toBe('high');
    expect(parseQuickInput('beli kerupuk 12rb')).toMatchObject({ categorySlug: 'lainnya', confidence: 'low' });
  });

  it('tanpa nominal → confidence low', () => {
    expect(parseQuickInput('kopi kenangan')).toMatchObject({ amount: null, confidence: 'low' });
  });

  it('nominal ribuan yang diasumsikan → confidence low', () => {
    expect(parseQuickInput('parkir 5')).toMatchObject({ amount: 5000, confidence: 'low' });
  });

  it('catatan kosong memakai nama kategori', () => {
    expect(parseQuickInput('35rb').note).toBe('');
  });
});
