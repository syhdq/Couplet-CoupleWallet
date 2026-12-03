-- Rate limit pemanggilan AI per user per hari (dipakai Edge Function parse-expense)
create table public.ai_usage (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  day      date not null default current_date,
  count    int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;   -- tanpa policy: tidak bisa diakses langsung
revoke all on public.ai_usage from anon, authenticated;

-- Menambah hitungan hari ini dan mengembalikan totalnya
create function public.bump_ai_usage()
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.ai_usage (user_id, day, count) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into v_count;
  return v_count;
end $$;
revoke execute on function public.bump_ai_usage() from public, anon;
grant execute on function public.bump_ai_usage() to authenticated;
