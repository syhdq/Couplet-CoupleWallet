// Laporan & bahan untuk AI. Semua dihitung di HP dari data yang memang boleh dilihat pengguna (RLS).
import { isEarning, isSpending } from './budget';
import { getCategory } from '../parser/categories';

export type ReportTx = {
  amount: number;
  kind: 'expense' | 'income';
  category_slug: string;
  note: string;
  occurred_at: string;
  wallet_id: string;
  created_by: string;
};

export type CategoryRow = { slug: string; total: number; count: number; share: number; prev: number };

export const totalSpent = (txs: ReportTx[]) => txs.reduce((s, t) => (isSpending(t) ? s + t.amount : s), 0);
export const totalEarned = (txs: ReportTx[]) => txs.reduce((s, t) => (isEarning(t) ? s + t.amount : s), 0);

/** Pengeluaran per kategori bulan ini, diurutkan terbesar, dengan pembanding bulan lalu. */
export function categoryBreakdown(cur: ReportTx[], prev: ReportTx[] = []): CategoryRow[] {
  const sum = (txs: ReportTx[]) => {
    const m = new Map<string, { total: number; count: number }>();
    for (const t of txs) {
      if (!isSpending(t)) continue;
      const r = m.get(t.category_slug) ?? { total: 0, count: 0 };
      r.total += t.amount;
      r.count += 1;
      m.set(t.category_slug, r);
    }
    return m;
  };
  const now = sum(cur);
  const before = sum(prev);
  const all = totalSpent(cur);
  return [...now.entries()]
    .map(([slug, r]) => ({ slug, ...r, share: all ? r.total / all : 0, prev: before.get(slug)?.total ?? 0 }))
    .sort((a, b) => b.total - a.total);
}

export const OTHER_GROUP = '__other';
export type CategoryGroup = CategoryRow & { slugs: string[] };

/**
 * Untuk diagram donat: paling banyak `max` irisan. Kalau kategorinya lebih banyak,
 * ambil `max - 1` terbesar dan gabungkan sisanya jadi satu irisan "kategori lain".
 */
export function categoryGroups(rows: CategoryRow[], max = 6): CategoryGroup[] {
  if (rows.length <= max) return rows.map((r) => ({ ...r, slugs: [r.slug] }));
  const head = rows.slice(0, max - 1).map((r) => ({ ...r, slugs: [r.slug] }));
  const tail = rows.slice(max - 1);
  const other = tail.reduce<CategoryGroup>(
    (o, r) => ({ ...o, total: o.total + r.total, count: o.count + r.count, share: o.share + r.share, prev: o.prev + r.prev, slugs: [...o.slugs, r.slug] }),
    { slug: OTHER_GROUP, total: 0, count: 0, share: 0, prev: 0, slugs: [] },
  );
  return [...head, other];
}

/** Perubahan persen; null kalau bulan lalu kosong. */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}

export function biggest(txs: ReportTx[], n = 5): ReportTx[] {
  return txs.filter(isSpending).sort((a, b) => b.amount - a.amount).slice(0, n);
}

/** Pengeluaran yang dibandingkan secara adil: bulan lalu dipotong ke tanggal yang sama dengan hari ini. */
export function sameDayCutoff(prev: ReportTx[], dayOfMonth: number): ReportTx[] {
  return prev.filter((t) => new Date(t.occurred_at).getDate() <= dayOfMonth);
}

// ───────────────────────── Pertanyaan ─────────────────────────
const QUESTION_WORDS =
  /^(berapa|brp|apa|apakah|kapan|siapa|gimana|bagaimana|mana|kenapa|mengapa|knp|tolong|rangkum|ringkas|analisis|analisa|saran|tips|bandingkan|cek|kasih tau|kasih tahu|aku boros|kita boros|bulan ini)\b/i;
const STRONG_AMOUNT = /\d+\s*(rb|ribu|k|jt|juta)(?![a-z])|\d{4,}|\d{1,3}([.,]\d{3})+/i;

/** Kalimat di kotak Catat yang sebenarnya pertanyaan, mis. "berapa total kopi bulan ini?" */
export function isQuestion(text: string): boolean {
  const t = text.trim();
  if (t.length < 4) return false;
  if (STRONG_AMOUNT.test(t)) return false;
  return t.endsWith('?') || QUESTION_WORDS.test(t);
}

// ───────────────────────── Konteks AI ─────────────────────────
export type AiMonth = { label: string; txs: ReportTx[] };

export type AiContextInput = {
  today: Date;
  scopeLabel: string;
  /** Bulan berjalan dulu, lalu bulan-bulan sebelumnya */
  months: AiMonth[];
  walletName: (walletId: string) => string;
  personName: (userId: string) => string;
  budgets: { name: string; budget: number; spent: number }[];
  goals: { name: string; target: number; saved: number; targetDate: string | null }[];
  bills: { name: string; amount: number; nextDue: string; auto: boolean }[];
};

const round = (n: number) => Math.round(n);
const ymd = (iso: string) => iso.slice(0, 10);

/**
 * Ringkasan padat yang dikirim ke Gemini (bukan seluruh transaksi):
 * angka sudah dijumlahkan di sini supaya AI tidak salah hitung.
 */
export function buildAiContext(input: AiContextInput) {
  const [cur, ...older] = input.months;
  const perMonth = input.months.map((m) => ({
    bulan: m.label,
    pengeluaran: totalSpent(m.txs),
    pemasukan: totalEarned(m.txs),
    per_kategori: Object.fromEntries(categoryBreakdown(m.txs).map((r) => [getCategory(r.slug).name, r.total])),
  }));

  const by = <K extends string>(txs: ReportTx[], key: (t: ReportTx) => K) => {
    const m: Record<string, number> = {};
    for (const t of txs) if (isSpending(t)) m[key(t)] = (m[key(t)] ?? 0) + t.amount;
    return m;
  };

  const daily: Record<string, number> = {};
  for (const t of cur?.txs ?? []) {
    if (!isSpending(t)) continue;
    const d = String(new Date(t.occurred_at).getDate());
    daily[d] = (daily[d] ?? 0) + t.amount;
  }

  // Catatan yang sering muncul bulan ini (mis. "kopi kenangan" 9x)
  const notes = new Map<string, { n: number; total: number }>();
  for (const t of cur?.txs ?? []) {
    if (!isSpending(t)) continue;
    const k = t.note.trim().toLowerCase().slice(0, 30) || getCategory(t.category_slug).name.toLowerCase();
    const r = notes.get(k) ?? { n: 0, total: 0 };
    r.n += 1;
    r.total += t.amount;
    notes.set(k, r);
  }

  return {
    hari_ini: ymd(new Date(input.today.getTime() - input.today.getTimezoneOffset() * 60000).toISOString()),
    tanggal_ke: input.today.getDate(),
    hari_dalam_bulan: new Date(input.today.getFullYear(), input.today.getMonth() + 1, 0).getDate(),
    cakupan: input.scopeLabel,
    ringkasan_per_bulan: perMonth,
    bulan_ini: cur ? {
      per_dompet: by(cur.txs, (t) => input.walletName(t.wallet_id)),
      per_orang: by(cur.txs, (t) => input.personName(t.created_by)),
      per_tanggal: daily,
      pengeluaran_terbesar: biggest(cur.txs, 8).map((t) => ({
        tanggal: new Date(t.occurred_at).getDate(), catatan: t.note.slice(0, 40), kategori: getCategory(t.category_slug).name,
        jumlah: t.amount, dompet: input.walletName(t.wallet_id),
      })),
      sering_dibeli: [...notes.entries()].filter(([, r]) => r.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 8)
        .map(([catatan, r]) => ({ catatan, kali: r.n, total: r.total })),
      jumlah_transaksi: cur.txs.filter(isSpending).length,
    } : null,
    bulan_sebelumnya_sampai_tanggal_yang_sama: older[0] ? {
      bulan: older[0].label,
      pengeluaran: totalSpent(sameDayCutoff(older[0].txs, input.today.getDate())),
    } : null,
    budget: input.budgets.filter((b) => b.budget > 0).map((b) => ({ dompet: b.name, budget: b.budget, terpakai: b.spent })),
    tabungan: input.goals.map((g) => ({ nama: g.name, target: g.target, terkumpul: round(g.saved), tenggat: g.targetDate })),
    tagihan_rutin: input.bills.map((b) => ({ nama: b.name, jumlah: b.amount, jatuh_tempo: b.nextDue, otomatis: b.auto })),
  };
}

/** "12% lebih banyak dari", atau "4,4× lipat dari" kalau naiknya 100% lebih (lebih mudah dibaca). */
export function changeText(change: number) {
  if (change === 0) return 'Sama dengan';
  if (change >= 100) {
    const x = Math.round((1 + change / 100) * 10) / 10;
    return `${String(x).replace('.', ',')}× lipat dari`;
  }
  return `${Math.abs(change)}% ${change > 0 ? 'lebih banyak' : 'lebih hemat'} dari`;
}
