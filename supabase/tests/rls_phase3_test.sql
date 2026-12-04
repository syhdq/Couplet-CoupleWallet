-- Uji privasi Fase 3: dompet tambahan, pindah saldo, tabungan, tagihan rutin.
-- Dijalankan SETELAH rls_privacy_test.sql (memakai user A, B, C dan couple A+B dari sana).
\set ON_ERROR_STOP on

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p::text, false);
$$;
create or replace function pg_temp.check(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'GAGAL: %', msg; end if;
  raise notice 'OK  : %', msg;
end $$;

create temp table ctx (k text primary key, v text);
grant all on ctx to authenticated;
set role authenticated;

-- ── Dompet tambahan ──
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into ctx select 'a_gopay', public.create_wallet('private', 'GoPay', '🟢', 'gopay', 100000);
insert into ctx select 'a_main', id from public.wallets where type = 'private' and is_main;
insert into ctx select 'shared', id from public.wallets where type = 'shared' and is_main;
select pg_temp.check((select count(*) from public.wallets where type = 'private') = 2, 'A punya 2 dompet pribadi (utama + GoPay)');
select pg_temp.check(not (select is_main from public.wallets where id = (select v::uuid from ctx where k = 'a_gopay')),
  'Dompet GoPay bukan dompet utama');
do $$ begin
  perform public.delete_wallet((select v::uuid from ctx where k = 'a_main'));
  raise exception 'GAGAL: dompet utama bisa dihapus';
exception when raise_exception then
  if sqlerrm = 'main_wallet' then raise notice 'OK  : dompet utama tidak bisa dihapus'; else raise; end if;
end $$;
do $$ begin
  insert into public.wallets (type, owner_id, name, emoji) values ('private', auth.uid(), 'x', 'x');
  raise exception 'GAGAL: client bisa insert dompet langsung';
exception when insufficient_privilege then raise notice 'OK  : dompet hanya bisa dibuat lewat create_wallet';
end $$;

-- Pindah saldo pribadi → bersama: B hanya melihat sisi bersama, tanpa nama dompet pribadi A
select public.transfer_funds((select v::uuid from ctx where k = 'a_gopay'), (select v::uuid from ctx where k = 'shared'), 40000);
select pg_temp.check((select balance from public.wallet_balances() where wallet_id = (select v::uuid from ctx where k = 'a_gopay')) = 60000,
  'Saldo GoPay A = 100.000 − 40.000');

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check(not exists (select 1 from public.wallets where name = 'GoPay'), 'B TIDAK melihat dompet GoPay pribadi A');
select pg_temp.check(not exists (select 1 from public.wallet_balances() where wallet_id = (select v::uuid from ctx where k = 'a_gopay')),
  'B TIDAK bisa membaca saldo GoPay A');
select pg_temp.check((select count(*) from public.transactions where category_slug = 'transfer') = 1,
  'B hanya melihat sisi masuk transfer di dompet bersama');
select pg_temp.check(not exists (select 1 from public.transactions where note ilike '%gopay%'),
  'Nama dompet pribadi A tidak bocor ke catatan dompet bersama');
do $$ begin
  perform public.transfer_funds((select v::uuid from ctx where k = 'a_gopay'), (select v::uuid from ctx where k = 'shared'), 1000);
  raise exception 'GAGAL: B bisa memindah saldo dari GoPay A';
exception when raise_exception then
  if sqlerrm = 'not_found' then raise notice 'OK  : B ditolak memindah saldo dari dompet pribadi A'; else raise; end if;
end $$;
do $$ begin
  perform public.delete_wallet((select v::uuid from ctx where k = 'a_gopay'));
  raise exception 'GAGAL: B bisa menghapus GoPay A';
exception when raise_exception then
  if sqlerrm = 'not_found' then raise notice 'OK  : B ditolak menghapus dompet pribadi A'; else raise; end if;
end $$;
insert into ctx select 'dana_shared', public.create_wallet('shared', 'DANA Rumah', '🔵', 'dana', 0);

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check(exists (select 1 from public.wallets where name = 'DANA Rumah'), 'A melihat dompet bersama DANA buatan B');

select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.check((select count(*) from public.wallets) = 1, 'C tetap hanya melihat dompetnya sendiri');
do $$ begin
  perform public.create_wallet('shared', 'Nyusup', '🦊', 'other', 0);
  raise exception 'GAGAL: C (tanpa pasangan) bisa membuat dompet bersama';
exception when raise_exception then
  if sqlerrm = 'not_paired' then raise notice 'OK  : dompet bersama butuh pasangan'; else raise; end if;
end $$;

-- ── Tabungan ──
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into public.goals (type, owner_id, name, target) values ('private', auth.uid(), 'Kado ultah istri', 2000000);
insert into public.goals (type, couple_id, name, target) values ('shared', public.my_couple_id(), 'Liburan Bali', 10000000);
insert into ctx select 'goal_private', id from public.goals where type = 'private';
insert into ctx select 'goal_shared', id from public.goals where type = 'shared';
insert into public.goal_entries (goal_id, amount) values ((select v::uuid from ctx where k = 'goal_private'), 500000);

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from public.goals) = 1, 'B hanya melihat tabungan bersama');
select pg_temp.check(not exists (select 1 from public.goal_entries), 'B TIDAK melihat setoran tabungan pribadi A');
insert into public.goal_entries (goal_id, amount) values ((select v::uuid from ctx where k = 'goal_shared'), 750000);
do $$ begin
  insert into public.goal_entries (goal_id, amount) values ((select v::uuid from ctx where k = 'goal_private'), 1);
  raise exception 'GAGAL: B bisa menyetor ke tabungan pribadi A';
exception when insufficient_privilege then raise notice 'OK  : B ditolak menyetor ke tabungan pribadi A';
end $$;
do $$ begin
  insert into public.goals (type, owner_id, name, target)
    values ('private', 'aaaaaaaa-0000-0000-0000-000000000001', 'Palsu', 1);
  raise exception 'GAGAL: B bisa membuat tabungan atas nama A';
exception when insufficient_privilege then raise notice 'OK  : B ditolak membuat tabungan atas nama A';
end $$;
with d as (delete from public.goals returning 1)
select pg_temp.check((select count(*) from d) = 0, 'B tidak bisa menghapus tabungan bersama yang dibuat A');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((select sum(amount) from public.goal_entries where goal_id = (select v::uuid from ctx where k = 'goal_shared')) = 750000,
  'A melihat setoran B di tabungan bersama');

select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.check(not exists (select 1 from public.goals) and not exists (select 1 from public.goal_entries),
  'C tidak melihat tabungan siapa pun');

-- ── Tagihan rutin ──
select pg_temp.check(public.next_bill_due('2026-01-31', 31) = '2026-02-28', 'Jatuh tempo tgl 31 → 28 Feb');
select pg_temp.check(public.next_bill_due('2026-02-28', 31) = '2026-03-31', 'Lalu kembali ke 31 Mar');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into public.bills (wallet_id, name, amount, day_of_month, next_due)
  values ((select v::uuid from ctx where k = 'a_main'), 'Cicilan motor', 900000, 5, current_date - 40);
insert into public.bills (wallet_id, name, amount, day_of_month, next_due, auto_record)
  values ((select v::uuid from ctx where k = 'shared'), 'Internet', 350000, 1, current_date - 1, true);
insert into ctx select 'bill_private', id from public.bills where name = 'Cicilan motor';
insert into ctx select 'bill_shared', id from public.bills where name = 'Internet';

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from public.bills) = 1, 'B hanya melihat tagihan bersama');
do $$ begin
  perform public.pay_bill((select v::uuid from ctx where k = 'bill_private'));
  raise exception 'GAGAL: B bisa membayar tagihan pribadi A';
exception when raise_exception then
  if sqlerrm = 'not_found' then raise notice 'OK  : B ditolak membayar tagihan pribadi A'; else raise; end if;
end $$;
select pg_temp.check(public.run_auto_bills(current_date) = 1, 'Tagihan otomatis bersama tercatat satu kali');
select pg_temp.check(public.run_auto_bills(current_date) = 0, 'Dijalankan ulang tidak mencatat dobel');
select pg_temp.check((select next_due from public.bills) > current_date, 'Jatuh tempo maju ke bulan berikutnya');
select pg_temp.check(exists (select 1 from public.transactions where source = 'bill' and note = 'Internet'),
  'Transaksi tagihan Internet muncul di dompet bersama');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check(public.run_auto_bills(current_date) = 0, 'Tagihan manual A tidak dicatat otomatis');
select public.pay_bill((select v::uuid from ctx where k = 'bill_private'), 925000);
select pg_temp.check((select amount from public.transactions where note = 'Cicilan motor') = 925000,
  'Bayar tagihan memakai nominal yang diketik');
select pg_temp.check((select next_due from public.bills where name = 'Cicilan motor') > current_date - 40,
  'Jatuh tempo cicilan maju setelah dibayar');

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check(not exists (select 1 from public.transactions where note = 'Cicilan motor'),
  'B TIDAK melihat pembayaran tagihan pribadi A');

reset role; set role anon;
do $$ begin
  perform 1 from public.goals;
  raise exception 'GAGAL: anon bisa membaca goals';
exception when insufficient_privilege then raise notice 'OK  : anon ditolak membaca goals';
end $$;
do $$ begin
  perform 1 from public.bills;
  raise exception 'GAGAL: anon bisa membaca bills';
exception when insufficient_privilege then raise notice 'OK  : anon ditolak membaca bills';
end $$;
reset role;
\echo 'SEMUA UJI RLS FASE 3 LULUS'
