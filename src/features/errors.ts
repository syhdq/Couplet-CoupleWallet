const MESSAGES: [RegExp, string][] = [
  [/create_wallet|delete_wallet|wallet_balances|transfer_funds|pay_bill|run_auto_bills|goal_entries|public\.goals|public\.bills|'goals'|'bills'|is_main/i,
    'Fitur ini butuh pembaruan database Fase 3: jalankan npx supabase db push (atau file 20261205000006_phase3.sql di SQL Editor).'],
  [/ensure_my_profile/i, 'Database perlu diperbarui: jalankan file supabase/migrations/20261203000004_ensure_profile.sql di Supabase SQL Editor.'],
  [/does not exist|could not find the (table|function)|schema cache/i, 'Database belum disiapkan: jalankan semua file di folder supabase/migrations (berurutan) di Supabase SQL Editor.'],
  [/profile_missing/, 'Profil tidak ditemukan. Coba keluar lalu masuk lagi.'],
  [/invalid api key|no api ?key|jwt|unauthorized/i, 'Kunci Supabase di file .env salah atau belum terbaca. Cek .env lalu jalankan ulang: npx expo start -c'],
  [/invalid login credentials/i, 'Email atau password salah.'],
  [/user already registered/i, 'Email ini sudah terdaftar. Coba masuk saja.'],
  [/password should be at least/i, 'Password minimal 6 karakter.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Cek kotak masuk email kamu.'],
  [/unable to validate email|invalid email/i, 'Format email tidak valid.'],
  [/token has expired|otp.*(expired|invalid)|invalid.*(token|otp)|expired.*token/i, 'Kode salah atau sudah kedaluwarsa. Minta kode baru bila perlu.'],
  [/same_password|different from the old password/i, 'Password baru harus berbeda dari yang lama.'],
  [/only request this after|for security purposes/i, 'Tunggu sebentar sebelum meminta kode lagi.'],
  [/rate limit|too many requests/i, 'Terlalu banyak percobaan. Tunggu sebentar ya.'],
  [/already_paired/, 'Kamu sudah terhubung dengan pasangan.'],
  [/invalid_code/, 'Kode tidak ditemukan atau sudah kedaluwarsa.'],
  [/couple_full/, 'Workspace ini sudah berisi 2 orang.'],
  [/main_wallet/, 'Dompet utama tidak bisa dihapus.'],
  [/too_many_wallets/, 'Maksimal 12 dompet tambahan per ruang.'],
  [/not_paired/, 'Dompet bersama butuh pasangan yang sudah terhubung.'],
  [/invalid_name/, 'Nama dompet 1 sampai 40 huruf.'],
  [/same_wallet/, 'Dompet asal dan tujuan harus berbeda.'],
  [/invalid_amount/, 'Nominal harus lebih dari 0.'],
  [/not_owner/, 'Hanya pembuatnya yang bisa menghapus ini.'],
  [/violates check constraint .*(name|goals_name|bills_name)/i, 'Nama terlalu panjang (maksimal 40 huruf).'],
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

/** Galat sementara (jaringan/server) yang layak dicoba ulang; galat validasi tidak. */
export function isRetryable(e: unknown): boolean {
  if (!e) return false;
  return /network request failed|failed to fetch|network ?error|timeout|timed out|fetch failed|\b50[0234]\b|bad gateway|service unavailable/i
    .test(rawError(e));
}

export function friendlyError(e: unknown): string {
  const msg = rawError(e);
  return MESSAGES.find(([re]) => re.test(msg))?.[1] ?? `Terjadi kesalahan: ${msg}`;
}
