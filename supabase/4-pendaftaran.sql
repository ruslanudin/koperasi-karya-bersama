-- Boleh dijalankan ulang. Permohonan pendaftaran dari halaman depan. Pengurus yang memutuskan diterima atau tidak.
create table if not exists public.pendaftaran (
  id      uuid primary key default gen_random_uuid(),
  nama    text not null check (length(nama) between 3 and 100),
  telp    text not null check (telp ~ '^[0-9]{9,15}$'),
  alamat  text not null default '' check (length(alamat) <= 200),
  tipe    text not null check (tipe in ('koperasi','sosial')),
  waktu   timestamptz not null default now()
);
create unique index if not exists pendaftaran_telp on public.pendaftaran (telp);
alter table public.pendaftaran enable row level security;
revoke all on public.pendaftaran from anon, authenticated;
grant select, delete on public.pendaftaran to authenticated;
drop policy if exists "pengurus melihat pendaftaran" on public.pendaftaran;
drop policy if exists "pengurus menghapus pendaftaran" on public.pendaftaran;
create policy "pengurus melihat pendaftaran" on public.pendaftaran for select to authenticated using ((select public.adalah_pengurus()));
create policy "pengurus menghapus pendaftaran" on public.pendaftaran for delete to authenticated using ((select public.adalah_pengurus()));

-- Satu-satunya jalan masuk dari umum: hanya menambah, tidak bisa membaca.
create or replace function public.daftar(p_nama text, p_telp text, p_alamat text, p_tipe text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare t text := regexp_replace(coalesce(p_telp, ''), '[^0-9]', '', 'g');
begin
  if length(trim(coalesce(p_nama, ''))) not between 3 and 100 or t !~ '^[0-9]{9,15}$'
     or length(coalesce(p_alamat, '')) > 200 or coalesce(p_tipe, '') not in ('koperasi','sosial') then return 'tidak_lengkap'; end if;
  -- tolak tautan dan nama berisi angka atau simbol (iklan judi, tautan palsu)
  if trim(p_nama) !~ '^[[:alpha:] .,''’`-]+$' or coalesce(p_alamat, '') ~* '(https?:|www\.|\.(com|net|org|xyz|info|site|online|top|vip|club|link|me|io|co|id)([^a-z]|$))'
     or p_nama || ' ' || coalesce(p_alamat, '') ~* '(slot|gacor|togel|maxwin|judi online|sbobet|casino)' then return 'tidak_lengkap'; end if;
  if (select count(*) from public.pendaftaran where waktu > now() - interval '1 hour') >= 30
     or (select count(*) from public.pendaftaran) >= 500 then return 'penuh'; end if;
  insert into public.pendaftaran (nama, telp, alamat, tipe) values (trim(p_nama), t, trim(coalesce(p_alamat, '')), p_tipe)
    on conflict (telp) do nothing;
  return 'terkirim'; -- jawaban sama walau nomor sudah ada, supaya tidak bisa dipakai mengecek nomor orang
end $$;
revoke execute on function public.daftar(text, text, text, text) from public;
grant execute on function public.daftar(text, text, text, text) to anon, authenticated;
notify pgrst, 'reload schema';
select 'Pendaftaran online' as fitur, 'Sudah aktif' as status
union all select 'Akun pengurus', count(*) || ' orang' from public.akun where peran = 'pengurus'
union all select 'Akun anggota', count(*) || ' orang' from public.akun where peran = 'anggota'
union all select 'Pendaftaran menunggu', count(*) || ' orang' from public.pendaftaran;
