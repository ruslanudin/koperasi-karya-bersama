-- Pengurus juga bisa mengirim bukti bayar miliknya sendiri, lalu diperiksa pengurus lain.
-- Jalankan sesudah 12 dan 13. Boleh dijalankan ulang. Tidak mengubah data yang sudah ada.
-- Larangan memeriksa bukti sendiri sudah ada di putuskan_bukti (berkas 12).
begin;
create or replace function public.anggota_saya() returns text
language sql stable security definer set search_path = '' as $$
  select anggota_id from public.akun where user_id = auth.uid() and (peran = 'anggota' or public.adalah_pengurus())
$$;

-- Kabar bukti baru tidak dikirim ke pemiliknya, dan hasilnya juga sampai ke pengurus yang mengirim.
create or replace function public.bukti_kabar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nama text; isi text; o record; rp text := 'Rp' || replace(to_char(coalesce(new.ok_jumlah, new.jumlah), 'FM999,999,999'), ',', '.');
        web text := 'https://ruslanudin.github.io/koperasi-karya-bersama/';
begin
  select d.isi->>'nama' into nama from public.data d where d.kol = 'anggota' and d.id = new.anggota_id;
  if tg_op = 'INSERT' then
    select string_agg(distinct case e->>'k' when 'wajib' then 'uang wajib' when 'kdd' then 'Kadeudeuh' when 'sosial' then 'dana sosial' when 'pokok' then 'uang pokok'
             when 'angsur' then 'angsuran pinjaman' else 'profisi' end, ', ') into isi from jsonb_array_elements(new.rincian) e;
    for o in select t.chat from public.telegram_orang t join public.akun a on a.user_id = t.user_id and a.peran = 'pengurus' and a.anggota_id is distinct from new.anggota_id loop
      perform public.telegram_kirim(o.chat, 'Bukti bayar baru' || chr(10) || nama || chr(10) || rp || ', ' || new.cara || chr(10) || isi || chr(10) || chr(10) || 'Periksa di menu Bukti bayar: ' || web);
    end loop;
  elsif new.status is distinct from old.status and new.status in ('diterima','ditolak') then
    for o in select t.chat from public.telegram_orang t join public.akun a on a.user_id = t.user_id where a.anggota_id = new.anggota_id loop
      perform public.telegram_kirim(o.chat, case new.status when 'diterima' then 'Pembayaran Anda ' || rp || ' sudah diterima dan dicatat. Terima kasih.'
        else 'Bukti bayar Anda ' || rp || ' belum bisa diterima.' || chr(10) || 'Alasan: ' || new.alasan end || chr(10) || chr(10) || web);
    end loop;
  end if;
  return null;
exception when others then raise warning 'Telegram: kabar tidak terkirim'; return null;
end $$;
revoke execute on function public.anggota_saya(), public.bukti_kabar() from public, anon, authenticated;
grant execute on function public.anggota_saya() to authenticated;
commit;
notify pgrst, 'reload schema';
select coalesce(d.isi->>'nama', a.login) as pengurus, case when d.id is null then 'BELUM tersambung ke data anggota' else 'Siap mengirim bukti' end as status
  from public.akun a left join public.data d on d.kol = 'anggota' and d.id = a.anggota_id where a.peran = 'pengurus' order by 1;
