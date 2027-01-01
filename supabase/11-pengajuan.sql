-- Pengajuan pinjaman lewat akun anggota. Sistem menyarankan urutannya, pengurus yang memutuskan.
-- Boleh dijalankan ulang. Tidak mengubah data koperasi yang sudah ada.
begin;
create table if not exists public.pengajuan (
  id         uuid primary key default gen_random_uuid(),
  anggota_id text not null,
  jumlah     integer not null check (jumlah between 100000 and 100000000),
  kali       integer not null check (kali between 1 and 60),
  perlu      text not null check (length(perlu) between 3 and 200),
  darurat    boolean not null default false,
  waktu      timestamptz not null default now(),
  diisi_oleh uuid,
  status     text not null default 'menunggu' check (status in ('menunggu','disetujui','ditolak','dibatalkan')),
  ok_jumlah  integer,
  ok_kali    integer,
  alasan     text not null default '' check (length(alasan) <= 300),
  putus      timestamptz,
  oleh       uuid,
  oleh_nama  text
);
create unique index if not exists pengajuan_satu on public.pengajuan (anggota_id) where status = 'menunggu';
alter table public.pengajuan enable row level security;
revoke all on public.pengajuan from anon, authenticated;
grant select on public.pengajuan to authenticated;
drop policy if exists "lihat pengajuan sendiri atau pengurus" on public.pengajuan;
create policy "lihat pengajuan sendiri atau pengurus" on public.pengajuan for select to authenticated
  using ((select public.adalah_pengurus()) or anggota_id = (select a.anggota_id from public.akun a where a.user_id = (select auth.uid()) and a.peran = 'anggota'));

-- Anggota mengajukan untuk dirinya sendiri. Pengurus boleh mengisikan untuk anggota yang tidak memakai web.
create or replace function public.ajukan_pinjaman(p_jumlah integer, p_kali integer, p_perlu text, p_darurat boolean, p_anggota text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare a text; s jsonb; d jsonb; maks numeric; perlu text := trim(coalesce(p_perlu, ''));
begin
  if public.adalah_pengurus() then a := p_anggota;
  else
    select anggota_id into a from public.akun where user_id = auth.uid() and peran = 'anggota';
    if p_anggota is not null and p_anggota is distinct from a then return 'bukan_anggota'; end if;
  end if;
  select isi into d from public.data where kol = 'anggota' and id = a for update;
  if d is null or coalesce(d->>'tipe', 'koperasi') = 'sosial' or coalesce(d->>'aktif', 'true') = 'false' then return 'bukan_anggota'; end if;
  select isi into s from public.data where kol = 'setelan' and id = 'umum';
  maks := case when coalesce(p_darurat, false) then coalesce((s->>'daruratMaks')::numeric, 500000) else coalesce((s->>'maksPinjam')::numeric, 5000000) end;
  if p_jumlah is null or p_jumlah < 100000 or p_kali is null or p_kali not between 1 and 60 or length(perlu) not between 3 and 200
     or perlu ~* '(https?:|www\.|slot|gacor|togel|maxwin|judi online|sbobet|casino)' then return 'tidak_lengkap'; end if;
  if maks > 0 and p_jumlah > maks then return 'terlalu_besar'; end if;
  if exists (select 1 from public.pengajuan p where p.anggota_id = a and (p.status = 'menunggu' or (p.status = 'disetujui'
       and not exists (select 1 from public.data x where x.kol = 'pinjaman' and x.isi->>'pengajuan' = p.id::text)))) then return 'masih_ada'; end if;
  if (select count(*) from public.pengajuan p where p.anggota_id = a and p.waktu > now() - interval '1 day') >= 5 then return 'terlalu_sering'; end if;
  insert into public.pengajuan (anggota_id, jumlah, kali, perlu, darurat, diisi_oleh) values (a, p_jumlah, p_kali, perlu, coalesce(p_darurat, false), auth.uid());
  return 'terkirim';
end $$;

create or replace function public.batal_pengajuan() returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.pengajuan set status = 'dibatalkan', putus = now(), oleh = auth.uid(), oleh_nama = 'Dibatalkan sendiri'
   where status = 'menunggu' and anggota_id = (select anggota_id from public.akun where user_id = auth.uid() and peran = 'anggota');
  return case when found then 'batal' else 'tidak_ada' end;
end $$;

-- Keputusan pengurus. Tidak ada pengurus yang bisa memutuskan pengajuannya sendiri.
create or replace function public.putuskan_pengajuan(p_id uuid, p_status text, p_jumlah integer, p_kali integer, p_alasan text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare p public.pengajuan; saya text; ket text := trim(coalesce(p_alasan, '')); nama text;
begin
  if not public.adalah_pengurus() then return 'bukan_pengurus'; end if;
  select * into p from public.pengajuan where id = p_id for update;
  if p.id is null then return 'tidak_ada'; end if;
  select anggota_id into saya from public.akun where user_id = auth.uid();
  if p.anggota_id = saya then return 'milik_sendiri'; end if;
  if length(ket) > 300 then return 'tidak_lengkap'; end if;
  select coalesce(d.isi->>'nama', a.login) into nama from public.akun a left join public.data d on d.kol = 'anggota' and d.id = a.anggota_id where a.user_id = auth.uid();
  if p_status = 'menunggu' then -- membatalkan persetujuan yang belum dicairkan
    if p.status <> 'disetujui' then return 'sudah_diputus'; end if;
    if exists (select 1 from public.data x where x.kol = 'pinjaman' and x.isi->>'pengajuan' = p_id::text) then return 'sudah_cair'; end if;
    update public.pengajuan set status = 'menunggu', ok_jumlah = null, ok_kali = null, alasan = '', putus = null, oleh = null, oleh_nama = null where id = p_id;
    return 'tersimpan';
  end if;
  if p.status <> 'menunggu' then return 'sudah_diputus'; end if;
  if p_status = 'disetujui' then
    if p_jumlah is null or p_jumlah < 100000 or p_jumlah > p.jumlah or p_kali is null or p_kali not between 1 and 60 then return 'tidak_lengkap'; end if;
    update public.pengajuan set status = 'disetujui', ok_jumlah = p_jumlah, ok_kali = p_kali, alasan = ket, putus = now(), oleh = auth.uid(), oleh_nama = nama where id = p_id;
  elsif p_status = 'ditolak' then
    if length(ket) < 3 then return 'tidak_lengkap'; end if;
    update public.pengajuan set status = 'ditolak', alasan = ket, putus = now(), oleh = auth.uid(), oleh_nama = nama where id = p_id;
  else return 'tidak_lengkap'; end if;
  return 'tersimpan';
end $$;
revoke execute on function public.ajukan_pinjaman(integer, integer, text, boolean, text), public.batal_pengajuan(), public.putuskan_pengajuan(uuid, text, integer, integer, text) from public, anon;
grant execute on function public.ajukan_pinjaman(integer, integer, text, boolean, text), public.batal_pengajuan(), public.putuskan_pengajuan(uuid, text, integer, integer, text) to authenticated;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pengajuan') then
    alter publication supabase_realtime add table public.pengajuan;
  end if;
end $$;
commit;
notify pgrst, 'reload schema';
select 'Pengajuan pinjaman sudah aktif' as hasil, count(*) || ' pengajuan' as isi from public.pengajuan;
