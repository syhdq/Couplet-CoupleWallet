import { describe, expect, it } from 'vitest';
import { monthParam, parseMonthParam, searchMatcher } from './search';

const tx = (note: string, amount: number, category_slug = 'lainnya') => ({ note, amount, category_slug, raw_input: null });

describe('searchMatcher', () => {
  const rows = [tx('Bensin', 5000, 'transport'), tx('Kopi kenangan', 35000, 'kopi'), tx('Martabak', 45000, 'makan')];
  const find = (q: string, name = '') => rows.filter(searchMatcher(q, () => name)).map((t) => t.note);

  it('kosong = semua', () => expect(find('  ')).toHaveLength(3));
  it('teks di catatan, tanpa beda huruf besar', () => expect(find('KOPI')).toEqual(['Kopi kenangan']));
  it('nama kategori', () => expect(find('transport')).toEqual(['Bensin']));
  it('nominal gaya sehari-hari', () => {
    expect(find('35rb')).toEqual(['Kopi kenangan']);
    expect(find('goceng')).toEqual(['Bensin']);
  });
  it('gabungan kata harus cocok semua', () => {
    expect(find('kopi 45rb')).toEqual([]);
    expect(find('martabak 45rb')).toEqual(['Martabak']);
  });
  it('nama dompet tambahan', () => expect(find('gopay', 'GoPay')).toHaveLength(3));
});

describe('parseMonthParam', () => {
  it('format YYYY-MM', () => {
    expect(parseMonthParam('2026-12')?.getMonth()).toBe(11);
    expect(parseMonthParam('2026-13')).toBeNull();
    expect(parseMonthParam(undefined)).toBeNull();
    expect(monthParam(new Date(2027, 0, 5))).toBe('2027-01');
  });
});
