-- Dipanggil GitHub Actions setiap hari supaya database tetap aktif.
-- Hanya menjawab true; tidak membuka data apa pun.
create or replace function public.detak() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 0 from public.data
$$;
revoke execute on function public.detak() from public;
grant execute on function public.detak() to anon, authenticated;
notify pgrst, 'reload schema';
