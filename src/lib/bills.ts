// Tanggal jatuh tempo tagihan rutin. Sama dengan public.next_bill_due di database.

/** Date lokal → "YYYY-MM-DD" */
export const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "YYYY-MM-DD" → Date lokal jam 00.00 */
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const lastDay = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** Tanggal `day` di bulan (y, m); tanggal 31 jadi hari terakhir di bulan pendek. */
const clampDay = (y: number, m: number, day: number) => new Date(y, m, Math.min(day, lastDay(y, m)));

/** Jatuh tempo bulan berikutnya setelah `due`. */
export function nextDue(due: string, day: number): string {
  const d = fromYmd(due);
  return toYmd(clampDay(d.getFullYear(), d.getMonth() + 1, day));
}

/** Jatuh tempo pertama untuk tagihan baru: bulan ini kalau belum lewat, kalau sudah lewat bulan depan. */
export function firstDue(day: number, today = new Date()): string {
  const thisMonth = clampDay(today.getFullYear(), today.getMonth(), day);
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return toYmd(thisMonth >= t0 ? thisMonth : clampDay(today.getFullYear(), today.getMonth() + 1, day));
}

/** Selisih hari dari hari ini ke jatuh tempo (negatif = telat). */
export function daysUntil(due: string, today = new Date()): number {
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((fromYmd(due).getTime() - t0.getTime()) / 86_400_000);
}

export function dueLabel(due: string, today = new Date()): string {
  const n = daysUntil(due, today);
  if (n < 0) return `Telat ${-n} hari`;
  if (n === 0) return 'Jatuh tempo hari ini';
  if (n === 1) return 'Besok';
  return `${n} hari lagi`;
}

/** Berapa yang perlu ditabung per bulan supaya target tercapai di `targetDate`. null kalau tanpa tenggat. */
export function monthlyNeeded(target: number, saved: number, targetDate: string | null, today = new Date()): number | null {
  if (!targetDate) return null;
  const left = Math.max(0, target - saved);
  if (left === 0) return 0;
  const end = fromYmd(targetDate);
  const months = (end.getFullYear() - today.getFullYear()) * 12 + (end.getMonth() - today.getMonth());
  return Math.ceil(left / Math.max(1, months));
}
