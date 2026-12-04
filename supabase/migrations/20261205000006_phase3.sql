-- Fase 3: dompet tambahan (GoPay, DANA, bank, …), pindah saldo, tabungan, tagihan rutin.
-- Privasi tetap sama: semua yang bertipe 'private' hanya milik satu orang, 'shared' milik couple.

-- ───────────────── 1. Dompet tambahan ─────────────────
-- Dompet Pribadi & Dompet Bersama yang lama = dompet utama (is_main). Dompet tambahan
-- tetap bertipe private/shared, jadi semua aturan RLS dompet yang sudah ada langsung berlaku.
alter table public.wallets
  add column is_main boolean not null default true,
  add column provider text not null default 'main'
    check (provider in ('main', 'gopay', 'ovo', 'dana', 'shopeepay', 'linkaja', 'bank', 'cash', 'other')),
  add column opening_balance bigint not null default 0,
  add column archived boolean not null default false,
  add constraint wallet_main_never_archived check (not (is_main and archived)),
  add constraint wallet_name_length check (char_length(name) between 1 and 40);

drop index public.wallets_one_private_per_user;
drop index public.wallets_one_shared_per_couple;
create unique index wallets_one_private_per_user  on public.wallets (owner_id)  where type = 'private' and is_main;
create unique index wallets_one_shared_per_couple on public.wallets (couple_id) where type = 'shared'  and is_main;

-- Pindah saldo: dua baris (keluar di dompet asal, masuk di dompet tujuan) dengan transfer_id yang sama.
-- Kategori 'transfer' tidak dihitung sebagai pengeluaran/pemasukan di budget & laporan.
insert into public.categories (slug, name, emoji, color, sort)
  values ('transfer', 'Pindah saldo', '🔁', '#8D99AE', 130)
  on conflict (slug) do nothing;
alter table public.transactions
  add column transfer_id uuid,
  drop constraint transactions_source_check,
  add constraint transactions_source_check
    check (source in ('chat', 'manual', 'receipt', 'transfer', 'bill'));
create index transactions_transfer on public.transactions (transfer_id) where transfer_id is not null;

-- Dompet utama dibuat dengan is_main = true (default kolom); fungsi lama tetap benar.
create or replace function public.ensure_my_profile()
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_name text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select coalesce(u.raw_user_meta_data ->> 'display_name', '') into v_name
    from auth.users u where u.id = v_uid;
  insert into public.profiles (id, display_name) values (v_uid, coalesce(v_name, ''))
    on conflict (id) do nothing;
  if not exists (select 1 from public.wallets w where w.type = 'private' and w.owner_id = v_uid and w.is_main) then
    insert into public.wallets (type, owner_id, name, emoji) values ('private', v_uid, 'Dompet Pribadi', '🔒');
  end if;
end $$;

-- Membuat dompet tambahan. Pemilik/couple diisi dari sesi, bukan dari client.
create function public.create_wallet(
  p_type public.wallet_type, p_name text, p_emoji text, p_provider text, p_opening_balance bigint default 0
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_couple uuid; v_id uuid; v_name text := trim(coalesce(p_name, ''));
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if v_name = '' or char_length(v_name) > 40 then raise exception 'invalid_name'; end if;
  if p_provider is null or p_provider = 'main' then raise exception 'invalid_provider'; end if;
  if p_type = 'shared' then
    v_couple := public.my_couple_id();
    if v_couple is null then raise exception 'not_paired'; end if;
    if (select count(*) from public.wallets w where w.couple_id = v_couple and not w.is_main and not w.archived) >= 12 then
      raise exception 'too_many_wallets';
    end if;
    insert into public.wallets (type, couple_id, name, emoji, provider, opening_balance, is_main)
      values ('shared', v_couple, v_name, coalesce(nullif(p_emoji, ''), '👛'), p_provider, coalesce(p_opening_balance, 0), false)
      returning id into v_id;
  else
    if (select count(*) from public.wallets w where w.owner_id = v_uid and not w.is_main and not w.archived) >= 12 then
      raise exception 'too_many_wallets';
    end if;
    insert into public.wallets (type, owner_id, name, emoji, provider, opening_balance, is_main)
      values ('private', v_uid, v_name, coalesce(nullif(p_emoji, ''), '👛'), p_provider, coalesce(p_opening_balance, 0), false)
      returning id into v_id;
  end if;
  return v_id;
end $$;

-- Hapus dompet tambahan. Kalau sudah ada transaksinya, dompet diarsipkan supaya riwayat tetap utuh.
create function public.delete_wallet(p_wallet uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_main boolean;
begin
  if not public.can_access_wallet(p_wallet) then raise exception 'not_found'; end if;
  select w.is_main into v_main from public.wallets w where w.id = p_wallet;
  if v_main then raise exception 'main_wallet'; end if;
  if exists (select 1 from public.transactions t where t.wallet_id = p_wallet) then
    update public.wallets set archived = true where id = p_wallet;
    return 'archived';
  end if;
  delete from public.wallets where id = p_wallet;
  return 'deleted';
end $$;

-- Saldo tiap dompet yang boleh dilihat pemanggil (security invoker → RLS tetap berlaku).
create function public.wallet_balances()
returns table (wallet_id uuid, balance bigint)
language sql stable security invoker set search_path = '' as $$
  select w.id,
         w.opening_balance + coalesce(sum(case when t.kind = 'income' then t.amount else -t.amount end), 0)::bigint
  from public.wallets w
  left join public.transactions t on t.wallet_id = w.id
  group by w.id
$$;

-- Pindah saldo antar dompet yang bisa diakses pemanggil (security invoker → RLS memeriksa keduanya).
-- Nama dompet pribadi tidak pernah ditulis ke dompet bersama.
create function public.transfer_funds(
  p_from uuid, p_to uuid, p_amount bigint, p_note text default null, p_at timestamptz default now()
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_from public.wallets%rowtype;
  v_to public.wallets%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  if p_from = p_to then raise exception 'same_wallet'; end if;
  select * into v_from from public.wallets where id = p_from;
  select * into v_to from public.wallets where id = p_to;
  if v_from.id is null or v_to.id is null then raise exception 'not_found'; end if;
  insert into public.transactions (wallet_id, kind, amount, category_slug, note, source, transfer_id, occurred_at)
    values (p_from, 'expense', p_amount, 'transfer', coalesce(v_note, 'Ke ' || v_to.name), 'transfer', v_id, coalesce(p_at, now()));
  insert into public.transactions (wallet_id, kind, amount, category_slug, note, source, transfer_id, occurred_at)
    values (p_to, 'income', p_amount, 'transfer',
      coalesce(v_note, case when v_from.type = 'private' and v_to.type = 'shared' then 'Setoran ke dompet bersama'
                            else 'Dari ' || v_from.name end),
      'transfer', v_id, coalesce(p_at, now()));
  return v_id;
end $$;

-- ───────────────── 2. Tabungan (target) ─────────────────
create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  type         public.wallet_type not null,
  owner_id     uuid references public.profiles (id) on delete cascade,
  couple_id    uuid references public.couples (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 40),
  emoji        text not null default '🎯',
  target       bigint not null check (target > 0),
  target_date  date,
  archived     boolean not null default false,
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  constraint goal_owner_xor check (
    (type = 'private' and owner_id is not null and couple_id is null) or
    (type = 'shared'  and couple_id is not null and owner_id is null)
  )
);

create table public.goal_entries (
  id           uuid primary key default gen_random_uuid(),
  goal_id      uuid not null references public.goals (id) on delete cascade,
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  amount       bigint not null check (amount <> 0),   -- negatif = diambil dari tabungan
  note         text not null default '',
  occurred_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index goal_entries_goal on public.goal_entries (goal_id, occurred_at desc);

create function public.can_access_goal(p_goal uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.goals g
    where g.id = p_goal
      and ((g.type = 'private' and g.owner_id = auth.uid()) or
           (g.type = 'shared'  and g.couple_id = public.my_couple_id()))
  )
$$;

alter table public.goals        enable row level security;
alter table public.goal_entries enable row level security;

create policy goals_select on public.goals for select to authenticated
  using ((type = 'private' and owner_id = auth.uid()) or (type = 'shared' and couple_id = public.my_couple_id()));
create policy goals_insert on public.goals for insert to authenticated
  with check (created_by = auth.uid() and
    ((type = 'private' and owner_id = auth.uid()) or (type = 'shared' and couple_id = public.my_couple_id())));
create policy goals_update on public.goals for update to authenticated
  using ((type = 'private' and owner_id = auth.uid()) or (type = 'shared' and couple_id = public.my_couple_id()))
  with check ((type = 'private' and owner_id = auth.uid()) or (type = 'shared' and couple_id = public.my_couple_id()));
create policy goals_delete on public.goals for delete to authenticated
  using (created_by = auth.uid() and
    ((type = 'private' and owner_id = auth.uid()) or (type = 'shared' and couple_id = public.my_couple_id())));

create policy goal_entries_select on public.goal_entries for select to authenticated
  using (public.can_access_goal(goal_id));
create policy goal_entries_insert on public.goal_entries for insert to authenticated
  with check (created_by = auth.uid() and public.can_access_goal(goal_id));
create policy goal_entries_delete on public.goal_entries for delete to authenticated
  using (created_by = auth.uid() and public.can_access_goal(goal_id));

-- ───────────────── 3. Tagihan rutin ─────────────────
create table public.bills (
  id             uuid primary key default gen_random_uuid(),
  wallet_id      uuid not null references public.wallets (id) on delete cascade,
  created_by     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 40),
  amount         bigint not null check (amount > 0),     -- perkiraan; bisa diubah saat membayar
  category_slug  text not null default 'tagihan' references public.categories (slug),
  day_of_month   int not null check (day_of_month between 1 and 31),
  next_due       date not null,
  auto_record    boolean not null default false,         -- true = dicatat otomatis saat jatuh tempo
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index bills_wallet on public.bills (wallet_id);

alter table public.bills enable row level security;
create policy bills_select on public.bills for select to authenticated
  using (public.can_access_wallet(wallet_id));
create policy bills_insert on public.bills for insert to authenticated
  with check (created_by = auth.uid() and public.can_access_wallet(wallet_id));
create policy bills_update on public.bills for update to authenticated
  using (public.can_access_wallet(wallet_id)) with check (public.can_access_wallet(wallet_id));
create policy bills_delete on public.bills for delete to authenticated
  using (public.can_access_wallet(wallet_id));

-- Jatuh tempo bulan berikutnya; tanggal 31 jadi tanggal terakhir di bulan pendek.
create function public.next_bill_due(p_due date, p_day int)
returns date language sql immutable set search_path = '' as $$
  select (m + (least(p_day, extract(day from (m + interval '1 month' - interval '1 day'))::int) - 1))::date
  from (select (date_trunc('month', p_due) + interval '1 month')::date as m) s
$$;

-- Bayar tagihan: catat transaksi lalu majukan jatuh tempo. Security invoker → RLS berlaku.
create function public.pay_bill(p_bill uuid, p_amount bigint default null, p_paid_at timestamptz default now())
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_bill public.bills%rowtype; v_tx uuid;
begin
  select * into v_bill from public.bills where id = p_bill for update;
  if v_bill.id is null then raise exception 'not_found'; end if;
  insert into public.transactions (wallet_id, kind, amount, category_slug, note, source, occurred_at)
    values (v_bill.wallet_id, 'expense', coalesce(nullif(p_amount, 0), v_bill.amount), v_bill.category_slug,
            v_bill.name, 'bill', coalesce(p_paid_at, now()))
    returning id into v_tx;
  update public.bills set next_due = public.next_bill_due(v_bill.next_due, v_bill.day_of_month) where id = p_bill;
  return v_tx;
end $$;

-- Dipanggil app saat dibuka: catat tagihan otomatis yang sudah jatuh tempo.
-- p_today = tanggal lokal di HP (dibatasi ±1 hari dari server), p_tz = zona waktu HP.
create function public.run_auto_bills(p_today date, p_tz text default 'Asia/Jakarta')
returns int language plpgsql security invoker set search_path = '' as $$
declare
  v_today date := least(greatest(p_today, current_date - 1), current_date + 1);
  v_tz text := coalesce(nullif(p_tz, ''), 'Asia/Jakarta');
  v_count int := 0;
  v_due date;
  v_guard int;
  b record;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then v_tz := 'Asia/Jakarta'; end if;
  for b in
    select * from public.bills
    where active and auto_record and next_due <= v_today
    for update skip locked
  loop
    v_due := b.next_due;
    v_guard := 0;
    while v_due <= v_today and v_guard < 12 loop
      insert into public.transactions (wallet_id, kind, amount, category_slug, note, source, occurred_at)
        values (b.wallet_id, 'expense', b.amount, b.category_slug, b.name, 'bill',
                (v_due + time '09:00') at time zone v_tz);
      v_due := public.next_bill_due(v_due, b.day_of_month);
      v_guard := v_guard + 1;
      v_count := v_count + 1;
    end loop;
    update public.bills set next_due = v_due where id = b.id;
  end loop;
  return v_count;
end $$;

-- ───────────── Grants (sama pola dengan migration 0005) ─────────────
revoke all on public.goals, public.goal_entries, public.bills from anon, authenticated;
grant select, insert, delete on public.goals, public.goal_entries, public.bills to authenticated;
grant update (name, emoji, target, target_date, archived) on public.goals to authenticated;
grant update (wallet_id, name, amount, category_slug, day_of_month, next_due, auto_record, active) on public.bills to authenticated;
revoke update on public.wallets from authenticated;
grant update (name, emoji, monthly_budget, provider, opening_balance, archived) on public.wallets to authenticated;

revoke execute on function
  public.create_wallet(public.wallet_type, text, text, text, bigint), public.delete_wallet(uuid),
  public.wallet_balances(), public.transfer_funds(uuid, uuid, bigint, text, timestamptz),
  public.can_access_goal(uuid), public.next_bill_due(date, int),
  public.pay_bill(uuid, bigint, timestamptz), public.run_auto_bills(date, text)
from public, anon;
grant execute on function
  public.create_wallet(public.wallet_type, text, text, text, bigint), public.delete_wallet(uuid),
  public.wallet_balances(), public.transfer_funds(uuid, uuid, bigint, text, timestamptz),
  public.can_access_goal(uuid), public.next_bill_due(date, int),
  public.pay_bill(uuid, bigint, timestamptz), public.run_auto_bills(date, text)
to authenticated;

-- ───────────────── Realtime ─────────────────
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.wallets, public.goals, public.goal_entries, public.bills;
  end if;
end $$;
