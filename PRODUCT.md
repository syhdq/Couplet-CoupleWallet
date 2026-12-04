# Product

<!-- impeccable:product-schema 1 -->

> Ditulis dari isi repo dan percakapan pembuatan Couplet, tanpa sesi wawancara terpisah (pemilik meminta file langsung dibuat). Baris bertanda *(dugaan)* belum dikonfirmasi pemilik; koreksi bila salah.

## Platform

adaptive

Satu aplikasi Expo/React Native untuk iOS dan Android, dengan satu bahasa visual sendiri, bukan meniru gaya bawaan iOS atau Android. Yang tetap native: Alert sistem, haptics, izin kamera dan mikrofon, inset area aman (home indicator iPhone, navigation bar Android). Build web hanya dipakai untuk pengujian, bukan target rilis *(dugaan)*.

## Users

- **Pengguna utama:** pasangan suami-istri di Indonesia, yaitu pemilik proyek dan istrinya. Masing-masing memakai HP sendiri dan terhubung lewat kode undangan.
- **Situasinya:** mencatat pengeluaran sesaat setelah membayar, biasanya sambil jalan, di kasir, atau setelah belanja. Sesekali membuka laporan bulanan berdua.
- **Pekerjaannya:**
  - mencatat cepat ke dompet bersama atau pribadi;
  - melihat sisa jatah aman hari ini;
  - membayar tagihan rutin tepat waktu;
  - menabung untuk target bersama;
  - memahami ke mana uang pergi bulan ini.

## Product Purpose

Couplet adalah dompet pengeluaran untuk berdua.

- **Dompet Bersama** tersinkron real-time dan terlihat oleh keduanya.
- **Dompet Pribadi** benar-benar privat: pasangan tidak bisa membacanya, bahkan lewat API.

Berhasil berarti mencatat terasa lebih cepat daripada membuka aplikasi catatan biasa, sehingga kebiasaan mencatat bertahan, dan keduanya punya gambaran keuangan bersama tanpa kehilangan privasi pribadi.

## Positioning

Privasi dompet pribadi dijamin di database (Row Level Security Postgres), bukan sekadar disembunyikan di UI. Pencatatan memakai bahasa sehari-hari Indonesia, contohnya:

- `kopi kenangan 35rb`
- `goceng`
- `1jt 250rb`
- `martabak 45rb pakai gopay`

Kalimat itu dibaca oleh parser lokal dan dibantu Gemini bila perlu. Catatan juga bisa dibuat lewat suara dan foto struk, lalu disimpan dengan satu ketukan ke Bersama atau Pribadi.

## Operating Context

- **Dipakai di HP**, sering dengan satu tangan dan dalam waktu singkat. Layar Catat dibuka dari tombol + di dock.
- **Ruang dompet:**
  - *Bersama*: terlihat berdua, setiap transaksi menampilkan siapa yang mencatat.
  - *Pribadi*: hanya pemiliknya yang bisa melihat.
  - *Dompet tambahan* (GoPay, OVO, DANA, ShopeePay, LinkAja, rekening bank, tunai) mengikuti salah satu ruang di atas.
- **Ritme bulanan:** budget per bulan, jatah aman harian, tagihan rutin per tanggal jatuh tempo, perbandingan dengan bulan lalu di tanggal yang sama.
- **Mata uang:** Rupiah saja. Penulisannya Rp35.000; bentuk ringkasnya 1,6jt dan 664,5rb.
- **Bahasa:** seluruh UI berbahasa Indonesia sehari-hari.

## Capabilities and Constraints

**Fitur yang sudah ada**
- Catat lewat chat (kalimat bebas), keypad dengan kalkulator, suara (maks. 30 detik), dan scan struk.
- Chip "Catat lagi" untuk mengulang catatan terakhir.
- Bertanya ke Couplet AI langsung dari layar Catat.
- Beranda dengan tumpukan kartu dompet, jatah aman hari ini, pengingat tagihan, dan pembagian siapa bayar berapa.
- Transaksi:
  - daftar per bulan dan kalender keuangan;
  - ketuk transaksi untuk mengubah atau menghapus;
  - hanya pencatatnya yang boleh mengubah.
- Pindah saldo antar-dompet, yang tidak dihitung sebagai pengeluaran.
- Rencana:
  - tagihan rutin: bayar, lewati, atau catat otomatis;
  - target tabungan bersama atau pribadi.
- Laporan:
  - donat per kategori;
  - tren 3 bulan;
  - siapa bayar berapa;
  - transaksi terbesar;
  - ringkasan dan tanya-jawab Couplet AI.

**Batasan teknis**
- Stack: Expo SDK 58, Expo Router, Supabase (Auth, Postgres dengan RLS, Realtime, Edge Functions), dan Gemini Flash lewat Edge Function.
- Kunci Gemini dan service role tidak pernah ada di aplikasi.
- AI hanya menerima ringkasan angka atau teks yang diketik, bukan seluruh catatan, dan pemakaiannya dibatasi kuota.
- Transfer selalu tersimpan sebagai pasangan transaksi. Mengubahnya berarti hapus lalu buat ulang.

**Istilah tetap:** Dompet Bersama, Dompet Pribadi, dompet lain, Catat, Pindah saldo, Tagihan rutin, Tabungan, Jatah aman hari ini, Couplet AI.

**Belum diputuskan**
- Rilis ke publik di luar pasangan ini, termasuk konfirmasi email yang saat ini dimatikan untuk MVP.
- Monetisasi.
- Dukungan lebih dari dua anggota.

## Brand Commitments

- Nama **Couplet** dengan emoji 💑 untuk ruang bersama dan 🔒 untuk ruang pribadi.
- Nada bicara: hangat, singkat, seperti teman yang membantu, dalam bahasa Indonesia sehari-hari. Pesan galat menjelaskan apa yang harus dilakukan dan tidak meminta maaf berlebihan.
- Referensi yang pernah diberikan pemilik untuk arah tampilan: savvr.app (minimal, modern, hangat, emoji kategori yang ekspresif, pencatatan cepat). Pemilik juga menolak tampilan yang terasa seperti template.

## Evidence on Hand

- **Data nyata belum ada di repo.** Contoh nama dan angka di skrip uji (Dika, Nisa, Liburan Bali, dan lainnya) hanyalah data tiruan.
- **Tidak ada** testimoni, pengguna lain, angka penggunaan, atau klaim keamanan pihak ketiga. Jangan mengarang hal-hal tersebut.
- **Dokumentasi:** `README.md` (setup dan cara pakai) dan `docs/ARCHITECTURE.md`.
- **Aset:** `assets/` (ikon aplikasi dan gambar).

## Product Principles

1. **Mencatat harus secepat membayar.** Satu ketukan ke dompet yang tepat lebih penting daripada formulir lengkap. Setiap layar tambahan harus membuktikan nilainya.
2. **Privasi ditegakkan oleh sistem, lalu diperlihatkan.** Yang pribadi tidak pernah bocor, dan UI selalu jelas menunjukkan apa yang terlihat oleh pasangan, terutama saat transaksi dipindah antar ruang.
3. **Transparan berdua tanpa saling menghakimi.** Data bersama menunjukkan siapa mencatat dan siapa bayar sebagai informasi, bukan skor.
4. **Semua aksi terlihat.** Ubah, hapus, dan bayar dapat ditemukan tanpa gestur tersembunyi. Tekan lama hanya jalan pintas.
5. **AI membantu, tidak memaksa.** AI dipakai saat parser lokal ragu atau saat diminta, hemat kuota, dan selalu bisa dikoreksi manual.

## Accessibility & Inclusion

- Target sentuh minimal 44pt di iOS dan 48dp di Android.
- Setiap kontrol punya label aksesibilitas dalam bahasa Indonesia.
- Status tidak hanya dibedakan lewat warna: ada ikon atau teks pendamping.
- Palet kategori aman untuk buta warna di latar gelap.
- Belum ada standar formal yang ditetapkan, misalnya WCAG level tertentu *(dugaan: ikuti WCAG 2.2 AA untuk kontras)*.
