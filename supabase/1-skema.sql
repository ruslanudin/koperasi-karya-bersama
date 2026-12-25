-- Koperasi Karya Bersama: tabel dan aturan akses.
-- Jalankan sekali di Supabase, menu SQL Editor.

-- Siapa pemilik akun login: pengurus (boleh mengubah) atau anggota (hanya melihat miliknya).
create table public.akun (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  anggota_id text unique,
  peran      text not null default 'anggota' check (peran in ('pengurus','anggota')),
  login      text,
  dibuat     timestamptz not null default now()
);

-- Semua catatan koperasi. kol = anggota, pinjaman, transaksi, atau setelan.
create table public.data (
  kol         text not null check (kol in ('anggota','pinjaman','transaksi','setelan')),
  id          text not null,
  isi         jsonb not null check (jsonb_typeof(isi) = 'object'),
  diubah      timestamptz not null default now(),
  diubah_oleh uuid,
  primary key (kol, id)
);

create function public.catat_pengubah() returns trigger language plpgsql set search_path = '' as $$
begin
  new.diubah := clock_timestamp();
  new.diubah_oleh := auth.uid();
  return new;
end $$;
create trigger data_pengubah before insert or update on public.data
  for each row execute function public.catat_pengubah();

create function public.adalah_pengurus() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.akun where user_id = auth.uid() and peran = 'pengurus')
$$;

-- Data untuk anggota yang sedang login: hanya baris miliknya sendiri.
create function public.data_saya() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a text; hasil jsonb;
begin
  select anggota_id into a from public.akun where user_id = auth.uid();
  if a is null then return null; end if;
  select jsonb_build_object(
    'anggota',  (select isi || jsonb_build_object('id', id) from public.data where kol = 'anggota' and id = a),
    'pinjaman', coalesce((select jsonb_agg(isi || jsonb_build_object('id', id)) from public.data
                          where kol = 'pinjaman' and isi->>'anggota' = a), '[]'::jsonb),
    'transaksi', coalesce((select jsonb_agg(b) from (
        select isi || jsonb_build_object('id', id) as b from public.data
          where kol = 'transaksi' and isi->>'anggota' = a
        union all
        select jsonb_build_object('id', d.id, 'jenis', d.isi->'jenis', 'tgl', d.isi->'tgl', 'bulan', d.isi->'bulan',
                 'tahun', d.isi->'tahun', 'kas', d.isi->'kas', 'dibuat', d.isi->'dibuat', 'rincian', jsonb_agg(r))
          from public.data d, jsonb_array_elements(d.isi->'rincian') r
          where d.kol = 'transaksi' and jsonb_typeof(d.isi->'rincian') = 'array' and r->>'anggota' = a
          group by d.kol, d.id
      ) x), '[]'::jsonb),
    'setelan',  coalesce((select isi - 'alokasi' from public.data where kol = 'setelan' and id = 'umum'), '{}'::jsonb)
  ) into hasil;
  return hasil;
end $$;

alter table public.akun enable row level security;
alter table public.data enable row level security;

revoke all on public.akun, public.data from anon, authenticated;
grant select on public.akun to authenticated;
grant select, insert, update, delete on public.data to authenticated;
grant all on public.akun, public.data to service_role;
revoke execute on function public.adalah_pengurus(), public.data_saya(), public.catat_pengubah() from public, anon;
grant execute on function public.adalah_pengurus(), public.data_saya() to authenticated;

create policy "lihat akun sendiri atau pengurus" on public.akun for select to authenticated
  using (user_id = (select auth.uid()) or (select public.adalah_pengurus()));
create policy "pengurus mengelola data" on public.data for all to authenticated
  using ((select public.adalah_pengurus())) with check ((select public.adalah_pengurus()));

-- Perubahan dari satu pengurus langsung muncul di layar pengurus lain.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.data;
  end if;
end $$;
