-- Couplet — skema awal + RLS
-- Prinsip: dompet PRIBADI hanya bisa diakses pemiliknya (dijamin di DB, bukan di app).
--          dompet BERSAMA bisa diakses kedua anggota couple.

-- ───────────────────────── Types ─────────────────────────
create type public.wallet_type as enum ('private', 'shared');
create type public.tx_kind     as enum ('expense', 'income');

-- ───────────────────────── Tables ────────────────────────
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  display_name    text not null default '',
  avatar_emoji    text not null default '🙂',
  default_wallet  public.wallet_type not null default 'shared',
  created_at      timestamptz not null default now()
);

create table public.couples (
  id                      uuid primary key default gen_random_uuid(),
  invite_code             text unique,               -- null setelah couple penuh (2 orang)
  invite_code_expires_at  timestamptz,
  created_by              uuid not null references public.profiles (id),
  created_at              timestamptz not null default now()
);

create table public.couple_members (
  couple_id  uuid not null references public.couples (id) on delete cascade,
  user_id    uuid not null unique references public.profiles (id) on delete cascade, -- 1 user = max 1 couple
  joined_at  timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create table public.wallets (
  id              uuid primary key default gen_random_uuid(),
  type            public.wallet_type not null,
  owner_id        uuid references public.profiles (id) on delete cascade,  -- hanya untuk private
  couple_id       uuid references public.couples (id) on delete cascade,   -- hanya untuk shared
  name            text not null,
  emoji           text not null,
  monthly_budget  bigint not null default 0 check (monthly_budget >= 0),   -- Rupiah, integer
  created_at      timestamptz not null default now(),
  constraint wallet_owner_xor check (
    (type = 'private' and owner_id is not null and couple_id is null) or
    (type = 'shared'  and couple_id is not null and owner_id is null)
  )
);
create unique index wallets_one_private_per_user  on public.wallets (owner_id)  where type = 'private';
create unique index wallets_one_shared_per_couple on public.wallets (couple_id) where type = 'shared';

create table public.categories (
  slug   text primary key,
  name   text not null,
  emoji  text not null,
  color  text not null,
  sort   int  not null default 0
);

create table public.transactions (
  id             uuid primary key default gen_random_uuid(),
  wallet_id      uuid not null references public.wallets (id) on delete cascade,
  created_by     uuid not null default auth.uid() references public.profiles (id),
  kind           public.tx_kind not null default 'expense',
  amount         bigint not null check (amount > 0),                       -- Rupiah, integer
  category_slug  text not null default 'lainnya' references public.categories (slug),
  note           text not null default '',
  raw_input      text,                                                     -- teks asli dari Quick Chat
  source         text not null default 'chat' check (source in ('chat', 'manual', 'receipt')),
  occurred_at    timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index transactions_wallet_time on public.transactions (wallet_id, occurred_at desc);

-- ───────────────────── Helper functions ──────────────────
-- SECURITY DEFINER agar policy tidak rekursif; search_path dikosongkan agar aman.
create function public.my_couple_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select couple_id from public.couple_members where user_id = auth.uid()
$$;

create function public.can_access_wallet(p_wallet uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.wallets w
    where w.id = p_wallet
      and (
        (w.type = 'private' and w.owner_id = auth.uid()) or
        (w.type = 'shared'  and w.couple_id = public.my_couple_id())
      )
  )
$$;

-- ───────────────────────── RLS ───────────────────────────
alter table public.profiles       enable row level security;
alter table public.couples        enable row level security;
alter table public.couple_members enable row level security;
alter table public.wallets        enable row level security;
alter table public.categories     enable row level security;
alter table public.transactions   enable row level security;

-- profiles: diri sendiri + pasangan (untuk label "dicatat oleh")
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or id in (
    select cm.user_id from public.couple_members cm where cm.couple_id = public.my_couple_id()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- couples & members: hanya baca couple sendiri. Tulis HANYA lewat RPC.
create policy couples_select on public.couples for select to authenticated
  using (id = public.my_couple_id());
create policy members_select on public.couple_members for select to authenticated
  using (couple_id = public.my_couple_id());

-- wallets: private milik sendiri ATAU shared milik couple sendiri
create policy wallets_select on public.wallets for select to authenticated
  using ((type = 'private' and owner_id = auth.uid()) or
         (type = 'shared'  and couple_id = public.my_couple_id()));
create policy wallets_update on public.wallets for update to authenticated
  using ((type = 'private' and owner_id = auth.uid()) or
         (type = 'shared'  and couple_id = public.my_couple_id()))
  with check ((type = 'private' and owner_id = auth.uid()) or
              (type = 'shared'  and couple_id = public.my_couple_id()));

create policy categories_select on public.categories for select to authenticated using (true);

-- transactions: baca = punya akses ke wallet; ubah/hapus = hanya pencatatnya
create policy tx_select on public.transactions for select to authenticated
  using (public.can_access_wallet(wallet_id));
create policy tx_insert on public.transactions for insert to authenticated
  with check (created_by = auth.uid() and public.can_access_wallet(wallet_id));
create policy tx_update on public.transactions for update to authenticated
  using (created_by = auth.uid() and public.can_access_wallet(wallet_id))
  with check (created_by = auth.uid() and public.can_access_wallet(wallet_id));
create policy tx_delete on public.transactions for delete to authenticated
  using (created_by = auth.uid() and public.can_access_wallet(wallet_id));

-- ───────────── Grants (defense in depth di atas RLS) ─────────────
revoke all on all tables in schema public from anon;
revoke insert, update, delete on public.couples, public.couple_members, public.categories from authenticated;
revoke insert, delete on public.profiles, public.wallets from authenticated;
revoke update on public.profiles, public.wallets, public.transactions from authenticated;
grant update (display_name, avatar_emoji, default_wallet) on public.profiles to authenticated;
grant update (name, emoji, monthly_budget)                on public.wallets  to authenticated;
grant update (wallet_id, kind, amount, category_slug, note, occurred_at) on public.transactions to authenticated;

-- ───────────────────────── Triggers ──────────────────────
-- User baru → profile + dompet pribadi otomatis
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  insert into public.wallets (type, owner_id, name, emoji)
  values ('private', new.id, 'Dompet Pribadi', '🔒');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger transactions_touch before update on public.transactions
  for each row execute function public.touch_updated_at();

-- ───────────────────────── RPC: pairing ──────────────────
-- Kode 6 karakter tanpa huruf/angka ambigu (0/O, 1/I/L)
create function public.gen_invite_code()
returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6)
$$;

create function public.create_couple()
returns table (couple_id uuid, invite_code text)
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_couple uuid; v_code text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.couple_members m where m.user_id = v_uid) then
    raise exception 'already_paired';
  end if;
  loop
    v_code := public.gen_invite_code();
    exit when not exists (select 1 from public.couples c where c.invite_code = v_code);
  end loop;
  insert into public.couples (invite_code, invite_code_expires_at, created_by)
    values (v_code, now() + interval '7 days', v_uid) returning id into v_couple;
  insert into public.couple_members (couple_id, user_id) values (v_couple, v_uid);
  insert into public.wallets (type, couple_id, name, emoji)
    values ('shared', v_couple, 'Dompet Bersama', '💑');
  return query select v_couple, v_code;
end $$;

create function public.join_couple(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_couple public.couples%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.couple_members m where m.user_id = v_uid) then
    raise exception 'already_paired';
  end if;
  select * into v_couple from public.couples c
    where c.invite_code = upper(trim(p_code)) and c.invite_code_expires_at > now()
    for update;  -- kunci baris: cegah 2 orang join bersamaan
  if not found then raise exception 'invalid_code'; end if;
  if (select count(*) from public.couple_members m where m.couple_id = v_couple.id) >= 2 then
    raise exception 'couple_full';
  end if;
  insert into public.couple_members (couple_id, user_id) values (v_couple.id, v_uid);
  update public.couples set invite_code = null, invite_code_expires_at = null where id = v_couple.id;
  return v_couple.id;
end $$;

-- Pemilik couple bisa membuat ulang kode (mis. kode lama kadaluarsa)
create function public.regenerate_invite_code()
returns text language plpgsql security definer set search_path = '' as $$
declare v_couple uuid := public.my_couple_id(); v_code text;
begin
  if v_couple is null then raise exception 'not_paired'; end if;
  if (select count(*) from public.couple_members m where m.couple_id = v_couple) >= 2 then
    raise exception 'couple_full';
  end if;
  loop
    v_code := public.gen_invite_code();
    exit when not exists (select 1 from public.couples c where c.invite_code = v_code);
  end loop;
  update public.couples set invite_code = v_code, invite_code_expires_at = now() + interval '7 days'
    where id = v_couple;
  return v_code;
end $$;

revoke execute on function public.create_couple(), public.join_couple(text),
  public.regenerate_invite_code(), public.gen_invite_code() from public, anon;
grant execute on function public.create_couple(), public.join_couple(text),
  public.regenerate_invite_code() to authenticated;

-- ───────────────────────── Realtime ──────────────────────
-- Realtime postgres_changes menghormati RLS → partner hanya menerima event dompet bersama.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.transactions;
  end if;
end $$;
