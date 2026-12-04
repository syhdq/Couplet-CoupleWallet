# Couplet 💑 — Expense Wallet for Couple

Dompet pengeluaran untuk berdua: **Dompet Bersama** yang sinkron real-time dan **Dompet Pribadi** yang 100% privat (dijamin Row Level Security di database).

Stack: Expo SDK 58 (React Native + TypeScript + Expo Router) · Supabase (Auth, Postgres + RLS, Realtime, Edge Functions) · Gemini Flash (via Edge Function, key tidak pernah ada di app).

Arsitektur lengkap: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

---

## 1. Setup Supabase (sekali saja)

### a. Matikan konfirmasi email (untuk MVP)
Dashboard Supabase → **Authentication → Sign In / Providers → Email** → matikan **Confirm email** → Save.
(Supaya bisa langsung masuk setelah daftar. Aktifkan lagi sebelum rilis publik.)

### b. Jalankan migration database
Pilih salah satu:

**Opsi A — tanpa install apa pun (paling cepat):**
Dashboard → **SQL Editor** → New query → tempel isi file berikut **berurutan**, klik **Run** untuk masing-masing:
1. `supabase/migrations/20261203000001_init.sql`
2. `supabase/migrations/20261203000002_categories.sql`
3. `supabase/migrations/20261203000003_ai_usage.sql`
4. `supabase/migrations/20261203000004_ensure_profile.sql`
5. `supabase/migrations/20261203000005_explicit_grants.sql`

**Opsi B — Supabase CLI:**
```bash
npx supabase login
```
```bash
npx supabase link --project-ref mvarkdkvxlfxmssfgtfb
```
```bash
npx supabase db push
```

### c. Deploy AI: parser kalimat & scan struk (Gemini)
Ambil API key di Google AI Studio, lalu (butuh `login` + `link` dari Opsi B):
```bash
npx supabase functions deploy parse-expense
```
```bash
npx supabase functions deploy scan-receipt
```
```bash
npx supabase secrets set GEMINI_API_KEY=isi_key_kamu_di_sini
```
Opsional ganti model: `npx supabase secrets set GEMINI_MODEL=gemini-3.8-flash`

> Tanpa langkah c pun app tetap jalan: parser lokal menangani kalimat umum ("kopi 35rb", "galon 22rb"), AI hanya dipanggil untuk kalimat yang ambigu. Scan struk butuh `scan-receipt` + `GEMINI_API_KEY`; foto struk hanya dikirim ke Gemini untuk dibaca, tidak disimpan.
> Batas pemakaian AI: 200 per orang per hari; satu scan struk dihitung 3.

---

## 2. Jalankan di simulator Mac

Prasyarat: Node.js 20+, **Xcode** (iOS Simulator) dan/atau **Android Studio** (emulator).

```bash
npm install
```
```bash
cp .env.example .env
```
```bash
npx expo start
```
Lalu tekan **`i`** (iOS Simulator) atau **`a`** (Android Emulator). Expo Go akan terpasang otomatis di simulator.

**Tes berdua:** buka iOS Simulator sebagai akun suami dan Android Emulator sebagai akun istri. Satu orang pilih *Buat Couple Workspace*, salin kodenya, yang lain pilih *Masukkan kode*. Catat transaksi di Dompet Bersama → muncul real-time di HP satunya. Transaksi Dompet Pribadi tidak akan pernah terlihat oleh pasangan.

**Di HP asli:** install **Expo Go** dari App Store / Play Store, lalu scan QR yang muncul di terminal (HP & Mac harus di Wi-Fi yang sama).

---

## 3. Cara pakai singkat

- **Tombol + / “Catat cepat”** → ketik seperti chat: `kopi kenangan 35rb`, `beli galon 22rb`, `bensin 50rb pribadi`, `gajian 8jt`.
  Nominal yang dikenali: `35rb`, `35k`, `35 ribu`, `1,5jt`, `Rp35.000`, `goceng`, `ceban`, `1jt 250rb`.
- Kartu konfirmasi → **1 tap** di **💑 Bersama** atau **🔒 Pribadi**. Ketuk emoji untuk ganti kategori, ketuk nominal untuk ubah.
- **Keypad** (tombol 🔢 Keypad di layar Catat, atau tekan lama **+ Catat** di dock) → ketik nominal, bisa dihitung (`70000 ÷ 2`), tombol `000`, pilih kategori, 1 tap simpan. Tombol "Hari ini/Kemarin" untuk transaksi kemarin. Layar Catat mengingat mode terakhir.
- **Scan struk** (ikon kamera di layar Catat, atau aksi cepat di Beranda) → foto struk, nama toko + total + tanggal + kategori terisi otomatis, tinggal 1 tap.
- **Beranda** → kartu dompet bertumpuk: geser kartu atau ketuk kartu belakang untuk ganti dompet. Jatah Aman Hari Ini = (budget − terpakai sebelum hari ini) ÷ sisa hari, dikurangi pengeluaran hari ini.
- **Transaksi** → filter Semua / Bersama / Pribadi per bulan. Tekan lama untuk hapus (hanya transaksi yang kamu catat).
- **Kalender keuangan** (ikon kalender di Transaksi) → tanggal makin emas = makin boros, daftar 3 hari paling boros, ketuk tanggal untuk lihat isinya.
- **Avatar di kanan atas** → Pengaturan: budget bulanan, profil, tombol dompet utama, kode undangan.

---

## 4. Kalau ada masalah

- **"Failed to download remote update" di Expo Go** → HP tidak bisa menjangkau Mac. Sambungkan Mac ke hotspot HP, lalu `npx expo start -c`. Atau `npx expo start --tunnel`.
- **"ConfigError: package.json does not exist"** → Terminal belum di folder proyek: `cd ~/couplet` dulu.
- **"permission denied for table ..."** → migration `20261203000005_explicit_grants.sql` belum dijalankan.
- **"Gagal memuat data"** → baca baris *Detail* di layar. Umumnya migration belum dijalankan semua (lihat langkah 1b).

## 5. Pengujian

```bash
npm test             # unit test parser, Safe-to-Spend, kalkulator keypad, kalender (vitest)
```
```bash
npm run typecheck && npx eslint .
```
```bash
npm run test:db      # uji privasi RLS di Postgres lokal (set PGHOST/PGPORT/PGUSER)
```

## 6. Struktur

```
src/app/            layar (Expo Router): (auth) · (onboarding) · (tabs) · quick-add · settings
src/features/       data (TanStack Query + Supabase), sesi, AI, realtime
src/parser/         parser kalimat lokal + kamus kategori
src/lib/            supabase client, budget/Safe-to-Spend, format Rupiah & tanggal
supabase/           migrations (skema + RLS), Edge Function parse-expense & scan-receipt, uji RLS
```

## Keamanan

- Di app hanya ada **URL + publishable key** Supabase (memang publik). Jangan pernah menaruh `service_role`/secret key atau `GEMINI_API_KEY` di `.env` app.
- Semua aturan privasi ada di `supabase/migrations/20261203000001_init.sql` dan diuji oleh `supabase/tests/rls_privacy_test.sql`.
