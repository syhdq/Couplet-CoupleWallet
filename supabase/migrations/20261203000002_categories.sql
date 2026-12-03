-- Kategori default (global, read-only untuk client). Harus sinkron dengan src/parser/categories.ts
insert into public.categories (slug, name, emoji, color, sort) values
  ('makan',      'Makan',            '🍜', '#F4A261', 10),
  ('kopi',       'Kopi & Jajan',     '☕', '#B5838D', 20),
  ('belanja',    'Belanja Harian',   '🛒', '#2A9D8F', 30),
  ('rumah',      'Kebutuhan Rumah',  '🏠', '#8AB17D', 40),
  ('transport',  'Transport',        '🛵', '#457B9D', 50),
  ('tagihan',    'Tagihan',          '🧾', '#6D597A', 60),
  ('kesehatan',  'Kesehatan',        '💊', '#E76F51', 70),
  ('hiburan',    'Hiburan',          '🎬', '#9B5DE5', 80),
  ('fashion',    'Fashion & Perawatan', '👗', '#F15BB5', 90),
  ('anak',       'Anak',             '🧸', '#FFB703', 100),
  ('hadiah',     'Hadiah & Sosial',  '🎁', '#E63946', 110),
  ('pemasukan',  'Pemasukan',        '💰', '#2D6A4F', 120),
  ('lainnya',    'Lainnya',          '✨', '#8D99AE', 999)
on conflict (slug) do nothing;
