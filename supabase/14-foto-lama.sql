-- Foto bukti bayar yang lebih dari 18 bulan boleh dihapus pengurus dari web. Catatan pembayarannya tetap ada.
-- Jalankan sesudah 12-bukti-bayar.sql. Boleh dijalankan ulang. Tidak menghapus apa pun saat dijalankan.
begin;
-- Batasnya dijaga di sini: foto yang lebih baru, atau yang masih menunggu diperiksa, tidak bisa dihapus.
create or replace function public.foto_bukti_lama(p_nama text, p_dibuat timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.adalah_pengurus() and p_dibuat < now() - interval '18 months'
     and not exists (select 1 from public.bukti b where b.foto = p_nama and b.status = 'menunggu'), false)
$$;
drop policy if exists "pengurus menghapus foto bukti lama" on storage.objects;
create policy "pengurus menghapus foto bukti lama" on storage.objects for delete to authenticated
  using (bucket_id = 'bukti' and public.foto_bukti_lama(name, created_at));

create or replace function public.info_foto_bukti() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.adalah_pengurus() then (
    select jsonb_build_object('jumlah', count(*), 'ukuran', coalesce(sum((o.metadata->>'size')::bigint), 0),
             'jumlah_lama', count(*) filter (where l.ya), 'lama', coalesce(to_jsonb((array_agg(o.name order by o.created_at) filter (where l.ya))[1:500]), '[]'::jsonb))
      from storage.objects o cross join lateral (select o.created_at < now() - interval '18 months'
             and not exists (select 1 from public.bukti b where b.foto = o.name and b.status = 'menunggu') as ya) l
     where o.bucket_id = 'bukti') end
$$;
revoke execute on function public.foto_bukti_lama(text, timestamptz), public.info_foto_bukti() from public, anon, authenticated;
grant execute on function public.foto_bukti_lama(text, timestamptz), public.info_foto_bukti() to authenticated;
commit;
notify pgrst, 'reload schema';
select 'Hapus foto lama sudah aktif' as hasil, count(*) || ' foto tersimpan' as isi from storage.objects where bucket_id = 'bukti';
