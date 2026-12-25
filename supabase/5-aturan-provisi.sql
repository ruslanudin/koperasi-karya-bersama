-- Provisi 1% dari pinjaman, Rp10.000 sampai Rp100.000, pinjaman paling besar Rp5.000.000.
-- Mengganti angka lama yang tersimpan di Setelan. Pinjaman yang sudah tercatat tidak berubah.
update public.data
   set isi = isi || '{"provPersen": 1, "provMin": 10000, "provMax": 100000, "maksPinjam": 5000000}'::jsonb
 where kol = 'setelan' and id = 'umum'
returning isi->'provPersen' as persen, isi->'provMin' as paling_sedikit, isi->'provMax' as paling_banyak, isi->'maksPinjam' as pinjaman_maksimal;
