const MESSAGES: [RegExp, string][] = [
  [/ensure_my_profile/i, 'Database perlu diperbarui: jalankan file supabase/migrations/20261203000004_ensure_profile.sql di Supabase SQL Editor.'],
  [/does not exist|could not find the (table|function)|schema cache/i, 'Database belum disiapkan: jalankan semua file di folder supabase/migrations (berurutan) di Supabase SQL Editor.'],
  [/profile_missing/, 'Profil tidak ditemukan. Coba keluar lalu masuk lagi.'],
  [/invalid api key|no api ?key|jwt|unauthorized/i, 'Kunci Supabase di file .env salah atau belum terbaca. Cek .env lalu jalankan ulang: npx expo start -c'],
  [/invalid login credentials/i, 'Email atau password salah.'],
  [/user already registered/i, 'Email ini sudah terdaftar. Coba masuk saja.'],
  [/password should be at least/i, 'Password minimal 6 karakter.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Cek kotak masuk email kamu.'],
  [/unable to validate email|invalid email/i, 'Format email tidak valid.'],
  [/rate limit|too many requests/i, 'Terlalu banyak percobaan. Tunggu sebentar ya.'],
  [/already_paired/, 'Kamu sudah terhubung dengan pasangan.'],
  [/invalid_code/, 'Kode tidak ditemukan atau sudah kedaluwarsa.'],
  [/couple_full/, 'Workspace ini sudah berisi 2 orang.'],
  [/network request failed|failed to fetch/i, 'Tidak ada koneksi internet.'],
];

/** Pesan teknis asli (untuk ditampilkan kecil sebagai bahan diagnosis). */
export function rawError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'object' && e && 'message' in e) {
    const o = e as { message: unknown; code?: unknown };
    return `${o.code ? `[${String(o.code)}] ` : ''}${String(o.message)}`;
  }
  return String(e);
}

export function friendlyError(e: unknown): string {
  const msg = rawError(e);
  return MESSAGES.find(([re]) => re.test(msg))?.[1] ?? `Terjadi kesalahan: ${msg}`;
}
