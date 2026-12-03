-- Uji privasi RLS. Jalankan sebagai superuser; tiap skenario "menyamar" jadi user
-- lewat role `authenticated` + klaim JWT (persis cara Supabase mengevaluasi auth.uid()).
\set ON_ERROR_STOP on

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p::text, false);
$$;
create or replace function pg_temp.check(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'GAGAL: %', msg; end if;
  raise notice 'OK  : %', msg;
end $$;

-- 3 user: A (suami), B (istri), C (orang asing)
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '{"display_name":"Suami"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '{"display_name":"Istri"}'),
  ('cccccccc-0000-0000-0000-000000000003', '{"display_name":"Asing"}');

create temp table ctx (k text primary key, v text);
grant all on ctx to authenticated;

set role authenticated;

-- A membuat couple
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into ctx select 'code', invite_code from public.create_couple();
select pg_temp.check((select count(*) from public.wallets) = 2, 'A melihat 2 dompet (pribadi + bersama)');
insert into ctx select 'a_private', id from public.wallets where type = 'private';
insert into ctx select 'shared',    id from public.wallets where type = 'shared';
insert into public.transactions (wallet_id, amount, category_slug, note)
  values ((select v::uuid from ctx where k = 'a_private'), 500000, 'hadiah', 'kado rahasia buat istri');
insert into public.transactions (wallet_id, amount, category_slug, note)
  values ((select v::uuid from ctx where k = 'shared'), 22000, 'rumah', 'galon');

-- B join pakai kode (huruf kecil + spasi tetap diterima)
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select public.join_couple('  ' || lower((select v from ctx where k = 'code')) || ' ');
insert into ctx select 'b_private', id from public.wallets where type = 'private';
select pg_temp.check((select count(*) from public.wallets) = 2, 'B melihat 2 dompet: pribadinya sendiri + bersama');
select pg_temp.check(not exists (select 1 from public.wallets where id = (select v::uuid from ctx where k = 'a_private')),
  'B TIDAK bisa melihat dompet pribadi A');
select pg_temp.check((select count(*) from public.transactions) = 1, 'B hanya melihat 1 transaksi (galon di dompet bersama)');
select pg_temp.check(not exists (select 1 from public.transactions where note like '%rahasia%'),
  'B TIDAK bisa melihat transaksi pribadi A');
select pg_temp.check((select count(*) from public.profiles) = 2, 'B melihat profil dirinya + A (untuk label pencatat)');
insert into public.transactions (wallet_id, amount, category_slug, note)
  values ((select v::uuid from ctx where k = 'shared'), 35000, 'kopi', 'kopi kenangan');
insert into public.transactions (wallet_id, amount, note)
  values ((select v::uuid from ctx where k = 'b_private'), 150000, 'skincare');

-- B mencoba menyusup ke dompet pribadi A
do $$ begin
  insert into public.transactions (wallet_id, amount) values
    ((select v::uuid from ctx where k = 'a_private'), 1000);
  raise exception 'GAGAL: B bisa insert ke dompet pribadi A';
exception when insufficient_privilege then raise notice 'OK  : B ditolak insert ke dompet pribadi A';
end $$;
do $$ begin
  insert into public.transactions (wallet_id, amount, created_by) values
    ((select v::uuid from ctx where k = 'shared'), 1000, 'aaaaaaaa-0000-0000-0000-000000000001');
  raise exception 'GAGAL: B bisa memalsukan created_by';
exception when insufficient_privilege then raise notice 'OK  : B ditolak memalsukan pencatat (created_by)';
end $$;
-- B mencoba mengubah/hapus transaksi galon milik A (0 baris terdampak = ditolak RLS)
with u as (update public.transactions set amount = 1 where note = 'galon' returning 1)
select pg_temp.check((select count(*) from u) = 0, 'B tidak bisa mengubah transaksi bersama yang dicatat A');
with d as (delete from public.transactions where note = 'galon' returning 1)
select pg_temp.check((select count(*) from d) = 0, 'B tidak bisa menghapus transaksi bersama yang dicatat A');
do $$ begin
  update public.wallets set owner_id = 'bbbbbbbb-0000-0000-0000-000000000002';
  raise exception 'GAGAL: kolom owner_id bisa diubah';
exception when insufficient_privilege then raise notice 'OK  : kolom owner_id dompet tidak bisa diubah';
end $$;
update public.wallets set monthly_budget = 6000000 where type = 'shared';
select pg_temp.check((select monthly_budget from public.wallets where type = 'shared') = 6000000,
  'B bisa set budget bulanan dompet bersama');

-- A kembali: lihat semua bersama, tapi tidak lihat pribadi B
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((select count(*) from public.transactions) = 3, 'A melihat 3 transaksi (1 pribadinya + 2 bersama)');
select pg_temp.check(not exists (select 1 from public.transactions where note = 'skincare'),
  'A TIDAK bisa melihat transaksi pribadi B');
select pg_temp.check((select string_agg(p.display_name, ',' order by p.display_name)
  from public.transactions t join public.profiles p on p.id = t.created_by
  join public.wallets w on w.id = t.wallet_id where w.type = 'shared') = 'Istri,Suami',
  'Label pencatat di dompet bersama terbaca (Istri, Suami)');

-- C (orang asing) tidak bisa melihat apa pun & couple sudah penuh / kode hangus
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.check((select count(*) from public.transactions) = 0, 'C tidak melihat transaksi siapa pun');
select pg_temp.check((select count(*) from public.wallets) = 1, 'C hanya melihat dompet pribadinya sendiri');
select pg_temp.check((select count(*) from public.couples) = 0, 'C tidak melihat couple mana pun');
do $$ begin
  perform public.join_couple((select v from ctx where k = 'code'));
  raise exception 'GAGAL: C bisa join couple yang sudah penuh';
exception when raise_exception then
  if sqlerrm = 'invalid_code' then raise notice 'OK  : kode undangan hangus setelah pasangan bergabung';
  else raise; end if;
end $$;

-- D mendaftar "sebelum migration": profil & dompetnya tidak ada → ensure_my_profile memperbaiki
reset role;
insert into auth.users (id, raw_user_meta_data) values ('dddddddd-0000-0000-0000-000000000004', '{"display_name":"Telat"}');
delete from public.profiles where id = 'dddddddd-0000-0000-0000-000000000004';  -- cascade ke dompet
set role authenticated;
select pg_temp.as_user('dddddddd-0000-0000-0000-000000000004');
select pg_temp.check((select count(*) from public.profiles) = 0, 'D awalnya tidak punya profil');
select public.ensure_my_profile();
select public.ensure_my_profile();  -- idempotent
select pg_temp.check((select display_name from public.profiles) = 'Telat', 'ensure_my_profile membuat profil D dari metadata');
select pg_temp.check((select count(*) from public.wallets where type = 'private') = 1, 'ensure_my_profile membuat tepat 1 dompet pribadi');
select pg_temp.check((select count(*) from public.transactions) = 0, 'D tetap tidak melihat transaksi orang lain');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');

-- Rate limit AI: hitungan per user, tabelnya tidak bisa dibaca langsung
select public.bump_ai_usage();
select pg_temp.check(public.bump_ai_usage() = 2, 'bump_ai_usage menghitung per user per hari');
do $$ begin
  perform 1 from public.ai_usage;
  raise exception 'GAGAL: ai_usage bisa dibaca langsung';
exception when insufficient_privilege then raise notice 'OK  : tabel ai_usage tidak bisa dibaca client';
end $$;

-- anon tidak bisa membaca apa pun
reset role; set role anon;
do $$ begin
  perform 1 from public.transactions;
  raise exception 'GAGAL: anon bisa membaca transactions';
exception when insufficient_privilege then raise notice 'OK  : anon ditolak membaca transactions';
end $$;
reset role;
\echo 'SEMUA UJI RLS LULUS'
