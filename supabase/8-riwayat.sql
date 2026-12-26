-- Riwayat perubahan: database mencatat sendiri siapa menambah, mengubah, atau menghapus apa, dan kapan.
-- Pengurus hanya bisa membaca. Tidak ada yang bisa mengubah atau menghapusnya lewat web. Boleh dijalankan ulang.
begin;
create table if not exists public.riwayat (
  no      bigint generated always as identity primary key,
  waktu   timestamptz not null default clock_timestamp(),
  oleh    uuid,
  nama    text not null,
  aksi    text not null check (aksi in ('tambah','ubah','hapus','awal')),
  kol     text not null,
  data_id text not null,
  lama    jsonb,
  baru    jsonb
);
create index if not exists riwayat_data on public.riwayat (kol, data_id);
alter table public.riwayat enable row level security;
revoke all on public.riwayat from anon, authenticated, service_role;
grant select on public.riwayat to authenticated;
drop policy if exists "pengurus membaca riwayat" on public.riwayat;
create policy "pengurus membaca riwayat" on public.riwayat for select to authenticated using ((select public.adalah_pengurus()));

create or replace function public.nama_pelaku(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when u is null then 'Supabase (SQL Editor)' else coalesce(
    (select d.isi->>'nama' from public.akun a join public.data d on d.kol = 'anggota' and d.id = a.anggota_id where a.user_id = u),
    (select login from public.akun where user_id = u), 'Akun yang sudah dihapus') end
$$;
create or replace function public.catat_riwayat() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text := case when tg_op = 'DELETE' then old.kol else new.kol end;
        i text := case when tg_op = 'DELETE' then old.id else new.id end;
begin
  if k = 'setelan' and i like 'ingat-%' then return null; end if; -- tanda pengingat terkirim, bukan data keuangan
  if tg_op = 'UPDATE' and old.isi = new.isi then return null; end if;
  insert into public.riwayat (oleh, nama, aksi, kol, data_id, lama, baru) values (
    auth.uid(), public.nama_pelaku(auth.uid()),
    case tg_op when 'INSERT' then 'tambah' when 'UPDATE' then 'ubah' else 'hapus' end, k, i,
    case when tg_op <> 'INSERT' then old.isi end, case when tg_op <> 'DELETE' then new.isi end);
  return null;
end $$;
drop trigger if exists data_riwayat on public.data;
create trigger data_riwayat after insert or update or delete on public.data
  for each row execute function public.catat_riwayat();

-- Yang masih diketahui dari sebelum riwayat dipasang: pengubah terakhir tiap catatan yang diisi lewat web.
insert into public.riwayat (waktu, oleh, nama, aksi, kol, data_id, baru)
  select diubah, diubah_oleh, public.nama_pelaku(diubah_oleh), 'awal', kol, id, isi from public.data
   where diubah_oleh is not null and not (kol = 'setelan' and id like 'ingat-%')
     and not exists (select 1 from public.riwayat)
   order by diubah;

create or replace function public.riwayat_baca(p_sebelum bigint, p_nama text, p_orang text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'pelaku', (select coalesce(jsonb_agg(n order by n), '[]'::jsonb) from (select distinct nama as n from public.riwayat) x),
    'baris', (select coalesce(jsonb_agg(to_jsonb(y) order by y.no desc), '[]'::jsonb) from (
      select no, waktu, nama, aksi, kol, data_id, lama, baru from public.riwayat
       where (p_sebelum is null or no < p_sebelum) and (p_nama is null or nama = p_nama)
         and (p_orang is null or (kol = 'anggota' and data_id = p_orang) or lama->>'anggota' = p_orang or baru->>'anggota' = p_orang
              or lama->'rincian' @> jsonb_build_array(jsonb_build_object('anggota', p_orang))
              or baru->'rincian' @> jsonb_build_array(jsonb_build_object('anggota', p_orang)))
       order by no desc limit 50) y))
$$;
revoke execute on function public.nama_pelaku(uuid), public.catat_riwayat(), public.riwayat_baca(bigint, text, text) from public, anon, authenticated;
grant execute on function public.riwayat_baca(bigint, text, text) to authenticated;
commit;
notify pgrst, 'reload schema';
select 'Riwayat perubahan sudah aktif' as hasil, count(*) || ' catatan' as isi from public.riwayat;
