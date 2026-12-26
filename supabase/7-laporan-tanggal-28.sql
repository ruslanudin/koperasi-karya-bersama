-- Laporan bulanan tampil otomatis untuk anggota mulai tanggal 28 (waktu Indonesia Barat).
-- Boleh dijalankan ulang. Sudah mencakup isi 6-laporan-bulanan.sql.
begin;
create table if not exists public.laporan (
  bulan  text primary key check (bulan ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  isi    jsonb not null check (jsonb_typeof(isi) = 'object'),
  terbit timestamptz not null default now()
);
-- pengurus bisa menahan satu laporan supaya tidak tampil
alter table public.laporan add column if not exists tahan boolean not null default false;

create or replace function public.punya_akun() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.akun where user_id = auth.uid())
$$;
revoke execute on function public.punya_akun() from public, anon;
grant execute on function public.punya_akun() to authenticated;

alter table public.laporan enable row level security;
revoke all on public.laporan from anon, authenticated;
grant select, insert, update, delete on public.laporan to authenticated;
drop policy if exists "semua anggota melihat laporan" on public.laporan;
drop policy if exists "pengurus menambah laporan" on public.laporan;
drop policy if exists "pengurus memperbarui laporan" on public.laporan;
drop policy if exists "pengurus menarik laporan" on public.laporan;
create policy "semua anggota melihat laporan" on public.laporan for select to authenticated using (
  (select public.adalah_pengurus())
  or ((select public.punya_akun()) and not tahan and (now() at time zone 'Asia/Jakarta')::date >= (bulan || '-28')::date));
create policy "pengurus menambah laporan" on public.laporan for insert to authenticated with check ((select public.adalah_pengurus()));
create policy "pengurus memperbarui laporan" on public.laporan for update to authenticated using ((select public.adalah_pengurus())) with check ((select public.adalah_pengurus()));
create policy "pengurus menarik laporan" on public.laporan for delete to authenticated using ((select public.adalah_pengurus()));
commit;
notify pgrst, 'reload schema';
select 'Laporan otomatis tanggal 28 sudah aktif' as hasil;
