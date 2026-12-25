-- Menjadikan tiga akun ini pengurus.
-- Sebelumnya: buat ketiga akun di Authentication > Users > Add user (centang Auto Confirm User).
-- Ganti tiga alamat email di bawah, lalu jalankan di SQL Editor. Jalankan setelah data awal masuk.
do $$
declare d record; u uuid;
begin
  for d in select * from (values
      ('ISI-EMAIL-KETUA',      'm002'),
      ('ISI-EMAIL-BENDAHARA',  'm003'),
      ('ISI-EMAIL-SEKRETARIS', 'm004') 
    ) as t(email, anggota)
  loop
    select id into u from auth.users where lower(email) = lower(d.email);
    if u is null then raise exception 'Akun % belum dibuat di Authentication > Users', d.email; end if;
    insert into public.akun (user_id, anggota_id, peran, login) values (u, d.anggota, 'pengurus', lower(d.email))
      on conflict (user_id) do update set peran = 'pengurus', anggota_id = excluded.anggota_id, login = excluded.login;
  end loop;
end $$;
select login, peran, anggota_id from public.akun where peran = 'pengurus';
