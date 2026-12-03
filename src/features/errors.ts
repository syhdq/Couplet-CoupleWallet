const MESSAGES: [RegExp, string][] = [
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

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  return MESSAGES.find(([re]) => re.test(msg))?.[1] ?? `Terjadi kesalahan: ${msg}`;
}
