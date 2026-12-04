import { describe, expect, it } from 'vitest';

import { evaluate, formatExpr, hasOperator, pressKey } from './calc';

const type = (keys: string[], start = '') => keys.reduce(pressKey, start);

describe('evaluate', () => {
  it('angka tunggal', () => expect(evaluate('35000')).toBe(35000));
  it('kosong → null', () => expect(evaluate('')).toBeNull());
  it('penjumlahan dan pengurangan', () => expect(evaluate('25000+12500-2500')).toBe(35000));
  it('kali dan bagi didahulukan', () => expect(evaluate('10000+3×5000')).toBe(25000));
  it('patungan dibagi dua dibulatkan', () => expect(evaluate('35001÷2')).toBe(17501));
  it('operator di ujung diabaikan', () => expect(evaluate('20000+')).toBe(20000));
  it('bagi nol → null', () => expect(evaluate('5000÷0')).toBeNull());
});

describe('pressKey', () => {
  it('menyusun angka dan 000', () => expect(type(['3', '5', '000'])).toBe('35000'));
  it('tidak menerima nol di depan', () => expect(type(['0', '0', '7'])).toBe('7'));
  it('000 di awal diabaikan', () => expect(type(['000'])).toBe(''));
  it('operator di awal diabaikan', () => expect(type(['+', '5'])).toBe('5'));
  it('operator ganda diganti yang terakhir', () => expect(type(['5', '+', '×', '2'])).toBe('5×2'));
  it('hapus satu karakter', () => expect(type(['5', '0', '+', '⌫', '⌫'])).toBe('5'));
  it('= menghitung hasil', () => expect(type(['1', '000', '0', '+', '5', '000', '='])).toBe('15000'));
  it('= dengan hasil tidak valid membiarkan ekspresi', () => expect(type(['5', '÷', '0', '='])).toBe('5÷0'));
  it('C mengosongkan', () => expect(type(['9', '+', '1', 'C'])).toBe(''));
  it('maksimal 12 digit per angka', () => expect(type(Array(15).fill('9'))).toBe('999999999999'));
});

describe('format & helper', () => {
  it('ribuan dengan titik dan operator berspasi', () => expect(formatExpr('25000+12500×2')).toBe('25.000 + 12.500 × 2'));
  it('hasOperator', () => {
    expect(hasOperator('2500')).toBe(false);
    expect(hasOperator('2500+1')).toBe(true);
  });
});
