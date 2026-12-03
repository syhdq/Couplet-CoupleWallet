/** Rp35.000 */
export function formatRupiah(n: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(Math.round(n));
  const body = 'Rp' + abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (n < 0) return '−' + body;
  if (opts.sign && n > 0) return '+' + body;
  return body;
}

/** 35rb · 1,5jt · 12jt — untuk label ringkas */
export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  const trim = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
  if (abs >= 1e6) return `${sign}${trim(abs / 1e6)}jt`;
  if (abs >= 1e3) return `${sign}${trim(abs / 1e3)}rb`;
  return `${sign}${abs}`;
}

/** Ambil angka dari input bebas ("35.000" → 35000) */
export function digitsToNumber(s: string): number {
  const n = Number(s.replace(/\D/g, ''));
  return Number.isFinite(n) ? n : 0;
}
