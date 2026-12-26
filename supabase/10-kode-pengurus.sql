-- Pengurus wajib memakai kode 6 angka dari aplikasi Authenticator. Tanpa kode, kata sandi saja tidak bisa membuka atau mengubah data koperasi.
-- Boleh dijalankan ulang. Kode dipasang masing-masing pengurus saat masuk ke web.
-- HP pengurus hilang? Hapus kodenya, lalu ia memasang lagi saat masuk (ganti alamat emailnya):
--   delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'email-pengurus');
begin;
create or replace function public.adalah_pengurus() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2'
     and exists (select 1 from public.akun where user_id = auth.uid() and peran = 'pengurus')
$$;
create or replace function public.kode_wajib() returns boolean language sql immutable set search_path = '' as $$ select true $$;
revoke execute on function public.adalah_pengurus(), public.kode_wajib() from public, anon;
grant execute on function public.adalah_pengurus(), public.kode_wajib() to authenticated;
commit;
notify pgrst, 'reload schema';
select coalesce(d.isi->>'nama', a.login) as pengurus,
       case when exists (select 1 from auth.mfa_factors m where m.user_id = a.user_id and m.status = 'verified') then 'Sudah memasang kode' else 'BELUM memasang kode' end as status
  from public.akun a left join public.data d on d.kol = 'anggota' and d.id = a.anggota_id where a.peran = 'pengurus' order by 1;
