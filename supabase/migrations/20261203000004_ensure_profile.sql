-- Perbaikan otomatis: user yang mendaftar SEBELUM migration 0001 dijalankan tidak punya
-- profile & dompet pribadi (trigger belum ada saat itu). App memanggil RPC ini bila profil
-- tidak ditemukan. Aman dipanggil berkali-kali (idempotent) dan hanya untuk diri sendiri.
create function public.ensure_my_profile()
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_name text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select coalesce(u.raw_user_meta_data ->> 'display_name', '') into v_name
    from auth.users u where u.id = v_uid;
  insert into public.profiles (id, display_name) values (v_uid, coalesce(v_name, ''))
    on conflict (id) do nothing;
  if not exists (select 1 from public.wallets w where w.type = 'private' and w.owner_id = v_uid) then
    insert into public.wallets (type, owner_id, name, emoji) values ('private', v_uid, 'Dompet Pribadi', '🔒');
  end if;
end $$;
revoke execute on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;
