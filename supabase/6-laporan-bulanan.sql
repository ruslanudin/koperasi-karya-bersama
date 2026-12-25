-- Laporan bulanan yang diterbitkan pengurus dan bisa dilihat semua anggota yang login.
-- Isinya angka gabungan koperasi, tanpa nama atau keuangan perorangan.
create table public.laporan (
  bulan  text primary key check (bulan ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  isi    jsonb not null check (jsonb_typeof(isi) = 'object'),
  terbit timestamptz not null default now()
);
create function public.punya_akun() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.akun where user_id = auth.uid())
$$;
revoke execute on function public.punya_akun() from public, anon;
grant execute on function public.punya_akun() to authenticated;

alter table public.laporan enable row level security;
revoke all on public.laporan from anon, authenticated;
grant select, insert, update, delete on public.laporan to authenticated;
create policy "semua anggota melihat laporan" on public.laporan for select to authenticated using ((select public.punya_akun()));
create policy "pengurus menambah laporan" on public.laporan for insert to authenticated with check ((select public.adalah_pengurus()));
create policy "pengurus memperbarui laporan" on public.laporan for update to authenticated using ((select public.adalah_pengurus())) with check ((select public.adalah_pengurus()));
create policy "pengurus menarik laporan" on public.laporan for delete to authenticated using ((select public.adalah_pengurus()));
notify pgrst, 'reload schema';
