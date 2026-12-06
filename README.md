# Couplet 💑 — Expense Wallet for Couple

Dompet pengeluaran untuk berdua: **Dompet Bersama** yang sinkron real-time dan **Dompet Pribadi** yang 100% privat (dijamin Row Level Security di database).

Stack: Expo SDK 58 (React Native + TypeScript + Expo Router) · Supabase (Auth, Postgres + RLS, Realtime, Edge Functions) · Gemini Flash (via Edge Function, key tidak pernah ada di app).

Arsitektur lengkap: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

---

## 1. Setup Supabase (sekali saja)

### a. Matikan konfirmasi email (untuk MVP)
Dashboard Supabase → **Authentication → Sign In / Providers → Email** → matikan **Confirm email** → Save.
(Supaya bisa langsung masuk setelah daftar. Aktifkan lagi sebelum rilis publik.)

### a2. Email "Lupa password" (kode 6 angka)
Layar **Lupa password?** mengirim kode ke email, bukan tautan, jadi tidak perlu deep link. Supaya kodenya ikut terkirim:
Dashboard Supabase → **Authentication → Emails → Templates → Reset Password**, ubah isinya jadi misalnya:

```html
<h2>Kode atur ulang password Couplet</h2>
<p>Masukkan kode ini di aplikasi: <b>{{ .Token }}</b></p>
<p>Kode berlaku sebentar dan hanya bisa dipakai sekali. Abaikan email ini jika bukan kamu yang meminta.</p>
```

Catatan: pengiriman email bawaan Supabase dibatasi sangat ketat (hanya beberapa email per jam) dan hanya ke anggota tim proyek.
Untuk dipakai orang lain, pasang SMTP sendiri di **Authentication → Emails → SMTP Settings**.

### b. Jalankan migration database
Pilih salah satu:

**Opsi A — tanpa install apa pun (paling cepat):**
Dashboard → **SQL Editor** → New query → tempel isi file berikut **berurutan**, klik **Run** untuk masing-masing:
1. `supabase/migrations/20261203000001_init.sql`
2. `supabase/migrations/20261203000002_categories.sql`
3. `supabase/migrations/20261203000003_ai_usage.sql`
4. `supabase/migrations/20261203000004_ensure_profile.sql`
5. `supabase/migrations/20261203000005_explicit_grants.sql`
6. `supabase/migrations/20261205000006_phase3.sql` (dompet tambahan, pindah saldo, tabungan, tagihan rutin)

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

### c. Deploy AI: parser kalimat, scan struk, catat suara & asisten (Gemini)
Ambil API key di Google AI Studio, lalu (butuh `login` + `link` dari Opsi B):
```bash
npx supabase functions deploy parse-expense
```
```bash
npx supabase functions deploy scan-receipt
```
```bash
npx supabase functions deploy ask-couplet
```
```bash
npx supabase functions deploy voice-expense
```
```bash
npx supabase secrets set GEMINI_API_KEY=isi_key_kamu_di_sini
```
Opsional ganti model: `npx supabase secrets set GEMINI_MODEL=gemini-3.8-flash`
Scan struk & catat suara memakai model cepat dulu (`gemini-3.5-flash-lite`), lalu `GEMINI_MODEL` sebagai cadangan. Ganti yang cepat dengan `GEMINI_FAST_MODEL`.

> Tanpa langkah c pun app tetap jalan: parser lokal menangani kalimat umum ("kopi 35rb", "galon 22rb"), AI hanya dipanggil untuk kalimat yang ambigu. Scan struk butuh `scan-receipt` + `GEMINI_API_KEY`; foto struk hanya dikirim ke Gemini untuk dibaca, tidak disimpan.
> Asisten (`ask-couplet`) hanya menerima ringkasan angka yang dihitung di HP dari data yang boleh dilihat penggunanya, bukan isi database.
> Catat suara (`voice-expense`): rekaman maks. 30 detik dikirim ke Gemini untuk ditranskrip, tidak disimpan.
> Batas pemakaian AI: 200 per orang per hari; scan struk dihitung 3, catat suara 2, ringkasan bulanan 2, pertanyaan 1.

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

- **Tombol + / “Catat cepat”** → ketik catatan seperti chat: `kopi kenangan 35rb`, `beli galon 22rb`, `bensin 50rb pribadi`, `gajian 8jt`.
- **Catat suara** → kolom ketik kosong, ketuk ikon mikrofon, bicara (mis. "bensin lima puluh ribu sama kopi dua lima pakai gopay"), ketuk ■. AI memecahnya jadi satu kartu per transaksi. Maks. 30 detik; ikon tong sampah membatalkan. Perlu izin mikrofon.
  Nominal yang dikenali: `35rb`, `35k`, `35 ribu`, `1,5jt`, `Rp35.000`, `goceng`, `ceban`, `1jt 250rb`.
- **Catat lagi** → saat layar Catat masih kosong, 3 catatan terakhirmu muncul sebagai tombol. Ketuk sekali untuk mengulangnya (nominal, kategori, dompet sama).
- Kartu konfirmasi → **1 tap** di **Bersama** (ikon hati) atau **Pribadi** (ikon gembok). Ketuk ikon kategori untuk menggantinya, ketuk nominal untuk ubah.
- **Keypad** (tombol 🔢 Keypad di layar Catat, atau tekan lama **+ Catat** di dock) → ketik nominal, bisa dihitung (`70000 ÷ 2`), tombol `000`, pilih kategori, 1 tap simpan. Tombol "Hari ini/Kemarin" untuk transaksi kemarin. Layar Catat mengingat mode terakhir.
- **Scan struk** (ikon kamera di layar Catat, atau aksi cepat di Beranda) → foto struk, nama toko + total + tanggal + kategori terisi otomatis, tinggal 1 tap.
- **Beranda** → kartu dompet bertumpuk: Bersama, Pribadi, lalu dompet lain (GoPay, DANA, …). Geser kartu, ketuk kartu yang mengintip, atau ketuk titik di bawahnya untuk ganti. Aksi cepat (Pemasukan, Scan struk, Pindah saldo, Tagihan), tombol **+** di dock, dan daftar Terbaru mengikuti kartu di depan. Tagihan yang hampir jatuh tempo bisa langsung **Bayar** dari Beranda. Jatah Aman Hari Ini = (budget − terpakai sebelum hari ini − tagihan bulan ini yang belum dibayar) ÷ sisa hari, dikurangi pengeluaran hari ini. Ketuk kartu dompet utama untuk melihat rincian hitungannya.
- **Transaksi** → filter Semua / Bersama / Pribadi per bulan, **cari** (catatan, kategori, dompet, atau nominal seperti `35rb`), dan chip kategori. Dari Laporan, ketuk kategori lalu *Lihat transaksi …* untuk langsung ke daftar yang sudah tersaring. **Ketuk transaksi** untuk mengubah nominal, kategori, catatan, dompet, atau tanggal, atau menghapusnya. Hanya pencatatnya yang bisa mengubah; transaksi pasangan tampil sebagai detail saja.
- **Kalender keuangan** (ikon kalender di Transaksi) → tanggal makin krem pekat = makin boros, daftar 3 hari paling boros, ketuk tanggal untuk lihat isinya.
- **Dompet lain** (tombol **+ Dompet** di bawah kartu Beranda) → tambah GoPay, OVO, DANA, ShopeePay, LinkAja, rekening bank, atau tunai, dengan saldo awal. Pilih *Hanya aku* (privat) atau *Kami berdua*. Dompetnya jadi kartu di tumpukan; ketuk kartu depannya untuk lihat saldo, riwayat, **Pindah saldo** (top up / tarik, tidak dihitung pengeluaran), atau samakan saldo.
- Saat mencatat, sebut dompetnya di kalimat: `martabak 45rb pakai gopay` → otomatis ke GoPay. Atau pilih di baris *Atau pakai* di bawah tombol Bersama/Pribadi.
- **Rencana** (tab) → **Tagihan rutin**: listrik, internet, cicilan; diingatkan di Beranda menjelang jatuh tempo, bayar 1 tap, atau *Catat otomatis*. Ketuk tagihan untuk membayar, melewati bulan ini, atau menghapusnya. **Tabungan**: target bersama/pribadi dengan progres dan saran setoran per bulan.
- **Laporan** (tab) → diagram donat pengeluaran per kategori dengan label di sekeliling cincin (ketuk irisan, label, atau barisnya untuk melihat detail; kategori kecil digabung jadi *Kategori lain*), dibanding bulan lalu di tanggal yang sama, tren 3 bulan, siapa bayar berapa, transaksi terbesar. **Couplet AI** (ketuk untuk membuka): ringkasan bulan ini dan tanya-jawab.
- Bertanya juga bisa langsung di layar Catat: `berapa total kopi bulan ini?`, `bulan ini paling boros di mana?`
- **Avatar di kanan atas** → Pengaturan: budget bulanan, profil, tombol dompet utama, kode undangan, dan **Bantuan → Cara mencatat**.
- **Hapus, Bayar, Lewati** → muncul pesan di bawah layar dengan **Urungkan** selama 5 detik.
- **Nominal janggal** → kalau nominal ≥10× kebiasaan kategori itu (mis. kopi `350rb` padahal biasanya 35rb), muncul peringatan kecil di bawah angkanya. Tetap bisa disimpan.
- **Tanpa sinyal** → catatan baru disimpan di HP (“Disimpan di HP untuk …”), tampil di daftar dengan tanda *Menunggu*, dan terkirim otomatis saat koneksi kembali. Tidak akan dobel. Catatan: app perlu sudah terbuka saat sinyal hilang; membuka app dari nol tanpa internet belum bisa memuat data.
- **Mode terang/gelap** → mengikuti setelan HP saat app dibuka. Kalau setelan diganti saat app masih berjalan, tutup lalu buka lagi app-nya.

---

## 4. Kalau ada masalah

- **"Failed to download remote update" di Expo Go** → HP tidak bisa menjangkau Mac. Sambungkan Mac ke hotspot HP, lalu `npx expo start -c`. Atau `npx expo start --tunnel`.
- **"ConfigError: package.json does not exist"** → Terminal belum di folder proyek: `cd ~/couplet` dulu.
- **"Fitur ini butuh pembaruan database Fase 3"** → jalankan `npx supabase db push`, atau file `20261205000006_phase3.sql` di SQL Editor.
- **"Asisten AI belum aktif"** → `npx supabase functions deploy ask-couplet` (dan `GEMINI_API_KEY` sudah di-set).
- **"Catat suara belum aktif"** → `npx supabase functions deploy voice-expense`. Kalau izin mikrofon pernah ditolak, aktifkan lagi di Pengaturan HP → Expo Go/Couplet → Mikrofon.
- **"permission denied for table ..."** → migration `20261203000005_explicit_grants.sql` belum dijalankan.
- **"Gagal memuat data"** → baca baris *Detail* di layar. Umumnya migration belum dijalankan semua (lihat langkah 1b).

## 5. Pengujian

```bash
npm test             # unit test parser, Safe-to-Spend, kalkulator, kalender, tagihan, laporan (vitest)
```
```bash
npm run typecheck && npx eslint .
```
```bash
npm run test:db      # uji privasi RLS di Postgres lokal (set PGHOST/PGPORT/PGUSER)
```

## 6. Struktur

```
src/app/            layar (Expo Router): (auth) · (onboarding) · (tabs: beranda, transaksi, laporan, rencana) · quick-add · wallet · goal · bill · settings
src/features/       data (TanStack Query + Supabase), sesi, AI, asisten, realtime
src/parser/         parser kalimat lokal + kamus kategori
src/lib/            supabase client, budget/Safe-to-Spend, laporan & konteks AI, tagihan, format Rupiah & tanggal
supabase/           migrations (skema + RLS), Edge Function parse-expense, scan-receipt, voice-expense & ask-couplet, uji RLS
scripts/            gen-icons.mjs: membuat src/components/phosphor.generated.ts
```

**Gerak & getaran.** Umpan tekan lewat `PressScale` (`src/components/PressScale.tsx`: mengecil 90ms, kembali 180ms, transisi CSS Reanimated di thread UI,
hormati setelan "kurangi gerak"). Preset masuk/keluar daftar ada di `src/lib/motion.ts`, getaran satu pintu di `src/lib/haptics.ts` (satu getaran
per kejadian: pilih pil, simpan, bayar tagihan, hapus). Pindah tab sengaja tanpa animasi geser karena dipakai puluhan kali sehari.

**Logo.** "Split C": huruf C tebal yang dibelah satu celah diagonal, busur atas krem (Bersama) dan bawah baja (Pribadi), di atas slate. Sumber vektornya
`assets/images/logo.svg`; semua aset (`icon.png`, ikon adaptif & monokrom Android, `splash-icon.png`, `favicon.png`, lapisan `assets/expo.icon` untuk iOS)
dibuat ulang dengan `npm run logo` (`scripts/gen-logo.mjs`, geometri dan warnanya di bagian atas skrip). Ikon & splash hanya berubah setelah build
native baru (`eas build` / `expo prebuild`); Expo Go tetap memakai ikonnya sendiri.

**Ikon.** App memakai [Phosphor Icons](https://phosphoricons.com) (MIT), digambar dengan `react-native-svg` lewat komponen `Ph`
di `src/components/Icon.tsx`. Hanya ikon yang tercantum di `scripts/gen-icons.mjs` yang ikut ke app. Mau ikon baru: cari namanya di
phosphoricons.com, tambahkan ke daftar `NAMES`, lalu jalankan `npm run icons`. Ikon kategori dan jenis dompet dipetakan di `Icon.tsx`
(`CATEGORY_ICON`, `PROVIDER_ICON`). Avatar profil juga ikon Phosphor tanpa wajah (daftar di `src/lib/avatar.ts`), disimpan di `profiles.avatar_emoji` sebagai `ph:<nama>`; emoji lama tetap terbaca (dipetakan ke ikon terdekat, wajah/orang jadi ikon orang). Emoji hanya tersisa untuk pilihan sendiri di target tabungan.

## Keamanan

- Di app hanya ada **URL + publishable key** Supabase (memang publik). Jangan pernah menaruh `service_role`/secret key atau `GEMINI_API_KEY` di `.env` app.
- Semua aturan privasi ada di `supabase/migrations/20261203000001_init.sql` dan diuji oleh `supabase/tests/rls_privacy_test.sql` dan `rls_phase3_test.sql`.
