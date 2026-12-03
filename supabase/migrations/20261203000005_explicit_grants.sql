-- Izin tabel eksplisit untuk role `authenticated`.
-- Project Supabase baru TIDAK lagi otomatis memberi GRANT ke anon/authenticated untuk tabel
-- di schema public (sebelumnya otomatis). Tanpa ini muncul "permission denied for table ...".
-- GRANT hanya membuka akses ke TABEL; baris mana yang boleh dilihat tetap disaring RLS
-- (lihat migration 0001). anon sengaja tidak diberi apa pun.

grant usage on schema public to authenticated;

-- Baca: semua tabel aplikasi (RLS membatasi ke data milik sendiri/couple sendiri)
grant select on
  public.profiles, public.couples, public.couple_members,
  public.wallets, public.categories, public.transactions
to authenticated;

-- Tulis: hanya yang memang dibutuhkan app
grant insert, delete on public.transactions to authenticated;
grant update (display_name, avatar_emoji, default_wallet)                on public.profiles     to authenticated;
grant update (name, emoji, monthly_budget)                                on public.wallets      to authenticated;
grant update (wallet_id, kind, amount, category_slug, note, occurred_at) on public.transactions to authenticated;

-- Fungsi yang dipakai di dalam policy RLS & RPC yang dipanggil app
grant execute on function
  public.my_couple_id(), public.can_access_wallet(uuid),
  public.create_couple(), public.join_couple(text), public.regenerate_invite_code(),
  public.bump_ai_usage(), public.ensure_my_profile()
to authenticated;
