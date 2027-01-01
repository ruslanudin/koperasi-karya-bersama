-- Memperkuat pendaftaran, lalu memeriksa keamanan database. Boleh dijalankan kapan saja.
begin;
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
revoke all on public.pendaftaran, public.data, public.akun from anon;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
commit;
notify pgrst, 'reload schema';

with t as (select c.oid, c.relname, c.relrowsecurity from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')),
f as (select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype not in ('trigger'::regtype, 'event_trigger'::regtype)),
h(no, pemeriksaan, masalah) as (
  select 1, 'Semua tabel terkunci (RLS)', (select string_agg(relname, ', ') from t where not relrowsecurity)
  union all select 2, 'Umum tidak bisa membuka tabel', (select string_agg(relname, ', ') from t where has_table_privilege('anon', oid, 'select, insert, update, delete'))
  union all select 3, 'Umum hanya bisa mendaftar', (select string_agg(proname, ', ') from f where has_function_privilege('anon', oid, 'execute') and proname not in ('daftar', 'detak'))
  union all select 4, 'Tidak ada aturan akses asing', (select string_agg(policyname, ', ') from pg_policies where schemaname = 'public' and policyname not in (
      'lihat akun sendiri atau pengurus', 'pengurus mengelola data', 'pengurus melihat pendaftaran', 'pengurus menghapus pendaftaran',
      'semua anggota melihat laporan', 'pengurus menambah laporan', 'pengurus memperbarui laporan', 'pengurus menarik laporan', 'pengurus membaca riwayat', 'lihat pengajuan sendiri atau pengurus', 'lihat bukti sendiri atau pengurus'))
  union all select 5, 'Pengurus tepat tiga orang', (select case when count(*) <> 3 then count(*) || ' orang' end from public.akun where peran = 'pengurus')
  union all select 6, 'Tidak ada akun login tak dikenal', (select string_agg(u.email::text, ', ') from auth.users u where not exists (select 1 from public.akun a where a.user_id = u.id))
  union all select 7, 'Riwayat perubahan mencatat', (select case when count(*) = 0 then 'belum dipasang, jalankan 8-riwayat.sql' end from pg_trigger where tgname = 'data_riwayat' and tgenabled <> 'D')
  union all select 9, 'Semua pengurus memakai kode', (select string_agg(a.login, ', ') from public.akun a where a.peran = 'pengurus'
      and not exists (select 1 from auth.mfa_factors m where m.user_id = a.user_id and m.status = 'verified'))
  union all select 8, 'Tidak ada iklan judi atau tautan di data', (select string_agg(kol || ' ' || id, ', ') from public.data where isi::text ~* '(slot|gacor|togel|maxwin|judi online|sbobet|casino|https?:|www[.]|<script)')
)
select pemeriksaan, case when masalah is null then 'AMAN' else 'PERIKSA' end as hasil, coalesce(masalah, '') as keterangan from h
union all select 'Pengurus: ' || coalesce(d.isi->>'nama', '-'), a.login, '' from public.akun a left join public.data d on d.kol = 'anggota' and d.id = a.anggota_id where a.peran = 'pengurus';
