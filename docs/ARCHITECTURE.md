# Couplet — Rencana Arsitektur (Fase 1)

## 1. Stack & alasannya

| Lapisan | Pilihan | Catatan |
|---|---|---|
| App | **Expo SDK 58** (React Native 0.88, TypeScript, Expo Router) | Satu codebase iOS + Android; Fase 1 bisa jalan di **Expo Go** / simulator tanpa build native. |
| Data/server state | **TanStack Query v5** + Supabase Realtime | Realtime cukup meng-*invalidate* query → UI selalu sinkron. |
| Backend | **Supabase** (Auth, Postgres + RLS, Realtime, Edge Functions) | Privasi dijamin di database, bukan di app. |
| AI | **Gemini Flash** dipanggil dari **Supabase Edge Function** | API key tidak pernah ada di HP. Model diatur via env `GEMINI_MODEL`. |
| Font/UI | Plus Jakarta Sans, palet krem hangat, kartu membulat, emoji kategori | Gaya ala savvr: ringan, tidak "akuntansi". |

Stack yang Anda usulkan sudah tepat; tidak ada alasan kuat untuk ganti. Flutter juga stabil, tapi Expo memberi iterasi lebih cepat (Expo Go, OTA update) dan ekosistem Supabase JS yang matang.

## 2. Struktur folder

```
couplet/
├── src/
│   ├── app/                         # Expo Router (file = layar)
│   │   ├── _layout.tsx              # font, Query, sesi, realtime + gerbang Stack.Protected
│   │   ├── (auth)/                  # welcome · sign-in · sign-up
│   │   ├── (onboarding)/            # profile (nama + emoji) · pair (buat / masukkan kode)
│   │   ├── (tabs)/                  # index (Beranda) · [+] · transactions
│   │   ├── quick-add.tsx            # modal Quick Chat Input
│   │   └── settings.tsx             # budget, profil, dompet utama, undangan (dari avatar)
│   ├── components/                  # ui.tsx (Txt, Card, Button, Field, Segmented…), TxRow, InviteCard
│   ├── features/                    # data.ts (query/mutasi/realtime), session, ai, errors, types
│   ├── parser/                      # parseQuickInput + keywords + categories (+ test)
│   ├── lib/                         # supabase, budget (Safe-to-Spend, + test), money, dates
│   └── theme/tokens.ts              # warna, spacing, font
├── supabase/
│   ├── migrations/                  # 0001 skema+RLS+RPC · 0002 kategori · 0003 rate limit AI
│   ├── functions/_shared/ai.ts      # verifikasi user, batas harian, panggilan Gemini
│   ├── functions/parse-expense/     # Edge Function: kalimat → transaksi
│   ├── functions/scan-receipt/      # Edge Function: foto struk → transaksi (gambar tidak disimpan)
│   ├── functions/ask-couplet/       # Edge Function: ringkasan bulanan & tanya-jawab (input = ringkasan angka)
│   ├── functions/voice-expense/     # Edge Function: rekaman suara → transkrip + transaksi (audio tidak disimpan)
│   └── tests/                       # uji privasi RLS (22 skenario) + runner
├── docs/ARCHITECTURE.md
└── .env.example                     # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_KEY
```

## 3. Skema database

```
auth.users ──1:1── profiles (display_name, avatar_emoji, default_wallet)
                      │
                      ├──1:1── wallets[type=private, owner_id]      ← dibuat otomatis saat sign-up
                      │
couples (invite_code, expires_at) ──1:2── couple_members (user_id UNIQUE)
   └──1:1── wallets[type=shared, couple_id]                          ← dibuat saat create_couple()

wallets ──1:N── transactions (amount bigint Rupiah, kind expense|income,
                              category_slug, note, raw_input, source,
                              created_by → profiles, occurred_at)
categories (slug, name, emoji, color) — global, read-only
```

Keputusan penting:
- **Nominal disimpan sebagai `bigint` Rupiah** (tanpa desimal) → tidak ada error pembulatan float.
- Satu tabel `wallets` dengan `CHECK` ketat: private ⇒ punya `owner_id` & tanpa `couple_id`; shared ⇒ sebaliknya. Dompet pribadi **tidak pernah** punya `couple_id`, jadi secara struktur tidak bisa "nyasar" ke pasangan.
- `kind = income` disiapkan agar "saldo" bisa dihitung (pemasukan − pengeluaran); UI Fase 1 fokus ke pengeluaran, tapi parser mengenali "gajian 8jt" sebagai pemasukan.

## 4. Aturan privasi (RLS) — ringkas

| Tabel | Baca | Tulis |
|---|---|---|
| `wallets` | private: `owner_id = auth.uid()` · shared: `couple_id = my_couple_id()` | hanya kolom `name, emoji, monthly_budget` |
| `transactions` | `can_access_wallet(wallet_id)` | insert: `created_by = auth.uid()` + akses wallet · update/delete: **hanya pencatatnya** |
| `profiles` | diri sendiri + pasangan (untuk label "dicatat oleh") | hanya profil sendiri |
| `couples`, `couple_members` | hanya couple sendiri | **hanya via RPC** `create_couple()`, `join_couple(code)`, `regenerate_invite_code()` |
| semua | `anon` tidak bisa apa-apa | — |

Pairing:
- Kode 6 karakter tanpa karakter ambigu (tanpa 0/O/1/I/L), berlaku 7 hari, **hangus otomatis** begitu pasangan bergabung.
- `join_couple` mengunci baris (`FOR UPDATE`) → tidak mungkin ada orang ketiga yang masuk bersamaan.

Realtime: `postgres_changes` di Supabase mengevaluasi RLS per subscriber, jadi partner hanya menerima event dompet bersama.

**Terbukti:** `supabase/tests/rls_privacy_test.sql` mensimulasikan Suami, Istri, dan orang asing — 22/22 skenario lulus (termasuk: istri tidak bisa melihat/menyisipkan ke dompet pribadi suami, tidak bisa memalsukan `created_by`, orang asing tidak bisa join couple yang penuh).

## 5. Alur Quick Chat + Gemini (API key aman)

```
[HP] ketik "kopi kenangan 35rb"
  │
  ├─① parser lokal (instan, offline)  → amount=35000, kategori=☕ kopi, conf=tinggi
  │      jika nominal + kategori ketemu → langsung tampilkan kartu konfirmasi (0 ms, tanpa jaringan)
  │
  └─② jika ragu (mis. "bayar arisan bu RT sama titip beli obat 120k")
        supabase.functions.invoke('parse-expense', { text })   ← membawa JWT user
              │
        [Edge Function]  verifikasi JWT → rate limit per user → panggil Gemini
              │          GEMINI_API_KEY dibaca dari Supabase Secrets (bukan dari app)
              │          structured output (JSON schema): amount, kind, category_slug, note
              ▼
        hasil divalidasi (slug harus ada di daftar kategori; amount > 0)
  │
[HP] kartu konfirmasi:  ☕ Kopi kenangan · Rp35.000
                         [ 💑 Bersama ]   [ 🔒 Pribadi ]      ← 1 tap = tersimpan
```

- Function memverifikasi JWT user sendiri (`auth.getUser`) dan membatasi 200 panggilan/user/hari (`bump_ai_usage`).
- Key disetel sekali lewat CLI: `supabase secrets set GEMINI_API_KEY=...` — **tidak pernah** ada di repo, `.env` app, atau bundle JS.
- Yang ada di app hanya `SUPABASE_URL` + `anon key` (memang publik; keamanannya dijamin RLS).
- Jika Gemini gagal/timeout → tetap pakai hasil parser lokal, kategori default ✨ Lainnya. App **tidak pernah macet** karena AI.
- Tombol dompet bawaan (yang disorot) mengikuti `profiles.default_wallet`, atau kata kunci di kalimat ("pribadi", "pakai uangku").

## 6. Logika dashboard

- **Total bersama bulan ini** = Σ expense dompet bersama, bulan berjalan (zona waktu HP).
- **Kartu pribadi** = Σ expense pribadi bulan ini + sisa budget (hanya Anda yang melihat; dijamin RLS).
- **Daily Safe-to-Spend** = `max(0, budget − terpakai) ÷ sisa hari (termasuk hari ini)`, dihitung per dompet. Bila pengeluaran hari ini sudah melebihi jatah → kartu berubah warna + "lebih Rp X hari ini".
- Volume data sepasang suami istri kecil (ratusan baris/bulan) → agregasi di client cukup untuk Fase 1.

## 7. Auth

Fase 1: **email + password** (paling mudah dites di simulator, tanpa deep link/SMTP). Rencana sebelum rilis publik: Sign in with Apple + Google, dan email konfirmasi aktif.

## 8. Status Fase 1

1. ✅ Skema + RLS + RPC pairing + uji privasi (22/22)
2. ✅ Scaffold Expo SDK 58 + tema + klien Supabase
3. ✅ Auth → profil → pairing (buat/masukkan kode, kode hangus setelah dipakai)
4. ✅ Parser lokal (36 unit test) + Edge Function `parse-expense`
5. ✅ Quick Chat modal + konfirmasi 1-tap + batalkan
6. ✅ Home dashboard (Safe-to-Spend, ringkasan 2 dompet) + realtime
7. ✅ Daftar transaksi + filter Bersama/Pribadi/Bulan + hapus
8. ✅ Panduan setup di Mac (README)

## 9. Status Fase 2

1. ✅ Scan struk: kamera/galeri → Edge Function `scan-receipt` (Gemini) → toko, total, tanggal, kategori → 1 tap
2. ✅ Speed keypad + kalkulator (tanpa `eval`, 19 unit test), tombol `000`, Hari ini/Kemarin
3. ✅ Kalender keuangan: heatmap pengeluaran harian, hari paling boros, detail per tanggal

## 10. Status Fase 3

1. ✅ Dompet tambahan (GoPay, OVO, DANA, ShopeePay, LinkAja, bank, tunai) bertipe pribadi/bersama → RLS dompet lama langsung berlaku.
   Dompet Pribadi/Bersama lama = `is_main`. Dibuat lewat RPC `create_wallet` (pemilik diisi dari sesi), dihapus lewat `delete_wallet` (diarsipkan bila sudah ada transaksi).
2. ✅ Saldo = `opening_balance` + pemasukan − pengeluaran (`wallet_balances()`, security invoker → RLS).
3. ✅ Pindah saldo (`transfer_funds`): dua baris dengan `transfer_id` sama, kategori `transfer`, tidak dihitung di budget/laporan.
   Pindah dari dompet pribadi ke bersama menulis "Setoran ke dompet bersama", tanpa nama dompet pribadi.
4. ✅ Tagihan rutin (`bills`): diingatkan di Beranda ≤3 hari sebelum jatuh tempo, `pay_bill` 1 tap, atau `run_auto_bills` (dipanggil saat app dibuka, `FOR UPDATE SKIP LOCKED` → tidak dobel walau berdua membuka bersamaan).
5. ✅ Tabungan (`goals` + `goal_entries`): bersama/pribadi, progres, saran setoran per bulan.
6. ✅ Laporan: per kategori vs bulan lalu di tanggal yang sama, tren 3 bulan, siapa bayar berapa, transaksi terbesar.
7. ✅ Couplet AI (`ask-couplet`): ringkasan bulanan + tanya-jawab, juga dari kotak Catat. HP mengirim ringkasan angka
   (`buildAiContext`, tanpa id) dari data yang sudah disaring RLS; tidak ada data pasangan yang privat ikut terkirim.
8. ✅ Uji privasi Fase 3: `supabase/tests/rls_phase3_test.sql` (dompet, saldo, transfer, tabungan, tagihan, orang asing, anon).

### Pembaruan setelah Fase 3
- Layar Catat tanpa contoh isian; tombol 🎙️ merekam suara (expo-audio, maks. 30 detik: WAV 16 kHz di iOS, AAC di Android)
  → `voice-expense` → satu kartu konfirmasi per transaksi, atau dijawab Couplet AI kalau isinya pertanyaan.
- Beranda: dompet tambahan menjadi kartu di tumpukan yang sama (kartu lebih kecil, 172 px); aksi cepat & Terbaru mengikuti kartu depan.
- Laporan: diagram donat per kategori (react-native-svg), maks. 6 irisan, sisanya digabung "Kategori lain";
  palet kategorikal tervalidasi untuk latar gelap (aman buta warna).
