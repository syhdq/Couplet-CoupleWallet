// Harus sinkron dengan supabase/migrations/20261203000002_categories.sql
export type CategorySlug =
  | 'makan' | 'kopi' | 'belanja' | 'rumah' | 'transport' | 'tagihan' | 'kesehatan'
  | 'hiburan' | 'fashion' | 'anak' | 'hadiah' | 'pemasukan' | 'lainnya' | 'transfer';

export type Category = { slug: CategorySlug; name: string; emoji: string; color: string };

export const CATEGORIES: Category[] = [
  { slug: 'makan', name: 'Makan', emoji: '🍜', color: '#F4A261' },
  { slug: 'kopi', name: 'Kopi & Jajan', emoji: '☕', color: '#B5838D' },
  { slug: 'belanja', name: 'Belanja Harian', emoji: '🛒', color: '#2A9D8F' },
  { slug: 'rumah', name: 'Kebutuhan Rumah', emoji: '🏠', color: '#8AB17D' },
  { slug: 'transport', name: 'Transport', emoji: '🛵', color: '#457B9D' },
  { slug: 'tagihan', name: 'Tagihan', emoji: '🧾', color: '#6D597A' },
  { slug: 'kesehatan', name: 'Kesehatan', emoji: '💊', color: '#E76F51' },
  { slug: 'hiburan', name: 'Hiburan', emoji: '🎬', color: '#9B5DE5' },
  { slug: 'fashion', name: 'Fashion & Perawatan', emoji: '👗', color: '#F15BB5' },
  { slug: 'anak', name: 'Anak', emoji: '🧸', color: '#FFB703' },
  { slug: 'hadiah', name: 'Hadiah & Sosial', emoji: '🎁', color: '#E63946' },
  { slug: 'pemasukan', name: 'Pemasukan', emoji: '💰', color: '#2D6A4F' },
  { slug: 'lainnya', name: 'Lainnya', emoji: '✨', color: '#8D99AE' },
  // Pindah saldo antar dompet: bukan pengeluaran/pemasukan, tidak bisa dipilih manual
  { slug: 'transfer', name: 'Pindah saldo', emoji: '🔁', color: '#8D99AE' },
];

/** Kategori yang boleh dipilih pengguna saat mencatat. */
export const PICKABLE_CATEGORIES = CATEGORIES.filter((c) => c.slug !== 'transfer');

const BY_SLUG = new Map(CATEGORIES.map((c) => [c.slug, c]));

export function getCategory(slug: string | null | undefined): Category {
  return BY_SLUG.get(slug as CategorySlug) ?? BY_SLUG.get('lainnya')!;
}

export function isCategorySlug(slug: unknown): slug is CategorySlug {
  return typeof slug === 'string' && BY_SLUG.has(slug as CategorySlug);
}
