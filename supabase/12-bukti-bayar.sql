-- Bukti bayar: anggota mengirim foto bukti dari akunnya, pengurus memeriksa, lalu iuran dan angsurannya tercatat sendiri.
-- Boleh dijalankan ulang. Tidak mengubah data koperasi yang sudah ada.
begin;
create table if not exists public.bukti (
  id         uuid primary key default gen_random_uuid(),
  anggota_id text not null,
  rincian    jsonb not null check (jsonb_typeof(rincian) = 'array'),
  jumlah     integer not null check (jumlah > 0),
  tgl        text not null check (tgl ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  cara       text not null check (cara in ('transfer','tunai')),
  catatan    text not null default '' check (length(catatan) <= 200),
  foto       text unique,
  sidik      text not null default '' check (length(sidik) <= 64),
  waktu      timestamptz not null default now(),
  dikirim_oleh uuid,
  status     text not null default 'menunggu' check (status in ('menunggu','diterima','ditolak','dibatalkan')),
  ok_rincian jsonb,
  ok_jumlah  integer,
  alasan     text not null default '' check (length(alasan) <= 300),
  putus      timestamptz,
  oleh       uuid,
  oleh_nama  text
);
create index if not exists bukti_orang on public.bukti (anggota_id, waktu);
alter table public.bukti enable row level security;
revoke all on public.bukti from anon, authenticated;
grant select on public.bukti to authenticated;

-- Nomor data anggota milik akun yang sedang login. Pengurus hanya setelah memasukkan kode Authenticator.
create or replace function public.anggota_saya() returns text
language sql stable security definer set search_path = '' as $$
  select anggota_id from public.akun where user_id = auth.uid() and (peran = 'anggota' or public.adalah_pengurus())
$$;
drop policy if exists "lihat bukti sendiri atau pengurus" on public.bukti;
create policy "lihat bukti sendiri atau pengurus" on public.bukti for select to authenticated
  using ((select public.adalah_pengurus()) or anggota_id = (select public.anggota_saya()));

-- Tempat foto: tertutup untuk umum, hanya JPG, paling besar 1 MB (web sudah mengecilkannya lebih dulu).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('bukti', 'bukti', false, 1048576, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Anggota hanya bisa menaruh foto di foldernya sendiri, paling banyak 15 foto sehari.
create or replace function public.boleh_unggah_bukti(p_nama text) returns boolean
language sql volatile security definer set search_path = '' as $$
  select coalesce(split_part(p_nama, '/', 1) = public.anggota_saya()
     and split_part(p_nama, '/', 2) ~ '^[0-9a-f-]{36}[.]jpg$' and split_part(p_nama, '/', 3) = ''
     and (select count(*) from storage.objects o where o.bucket_id = 'bukti' and split_part(o.name, '/', 1) = public.anggota_saya()
            and o.created_at > now() - interval '1 day') < 15, false)
$$;
drop policy if exists "anggota menaruh foto bukti" on storage.objects;
drop policy if exists "lihat foto bukti sendiri atau pengurus" on storage.objects;
create policy "anggota menaruh foto bukti" on storage.objects for insert to authenticated
  with check (bucket_id = 'bukti' and public.boleh_unggah_bukti(name));
create policy "lihat foto bukti sendiri atau pengurus" on storage.objects for select to authenticated
  using (bucket_id = 'bukti' and ((select public.adalah_pengurus()) or split_part(name, '/', 1) = (select public.anggota_saya())));

-- Memeriksa dan merapikan rincian pembayaran terhadap catatan koperasi.
-- Isi tiap baris: k (wajib, kdd, sosial, pokok, angsur, provisi), n (rupiah), bulan atau pinjaman.
-- Saat diterima (p_terima), angsuran wajib dipecah menjadi pokok, jasa, dan denda.
create or replace function public.bukti_susun(p_a text, p_r jsonb, p_terima boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare x jsonb; d jsonb; p jsonb; k text; b text; i text; kunci text; semua text[] := '{}'; hasil jsonb := '[]'; n integer; total bigint := 0;
        po integer; ja integer; de integer; sisa numeric; bunga numeric; kini text := to_char(now() at time zone 'Asia/Jakarta' + interval '12 months', 'YYYY-MM');
begin
  select isi into d from public.data where kol = 'anggota' and id = p_a;
  if d is null then return '{"galat":"bukan_anggota"}'; end if;
  if p_r is null or jsonb_typeof(p_r) <> 'array' or jsonb_array_length(p_r) not between 1 and 100 then return '{"galat":"tidak_lengkap"}'; end if;
  for x in select * from jsonb_array_elements(p_r) loop
    k := x->>'k'; b := x->>'bulan'; i := x->>'pinjaman';
    if jsonb_typeof(x) <> 'object' or coalesce(x->>'n', '') !~ '^[1-9][0-9]{0,7}$' then return '{"galat":"tidak_lengkap"}'; end if;
    n := (x->>'n')::integer;
    if coalesce(d->>'tipe', 'koperasi') = 'sosial' and k in ('wajib','kdd','pokok') then return '{"galat":"tidak_lengkap"}'; end if;
    if k in ('wajib','kdd','sosial') then
      if coalesce(b, '') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' or b > kini then return '{"galat":"tidak_lengkap"}'; end if;
      if exists (select 1 from public.data t where t.kol = 'transaksi' and coalesce(nullif(t.isi->>'bulan', ''), left(t.isi->>'tgl', 7)) = b
           and ((t.isi->>'jenis' = 'setor' and t.isi->>'anggota' = p_a and t.isi->>'simp' = k)
             or (t.isi->>'jenis' = 'massal' and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(t.isi->'rincian') = 'array' then t.isi->'rincian' else '[]' end) e
                   where e->>'anggota' = p_a and coalesce((e->>k)::numeric, 0) > 0)))) then return jsonb_build_object('galat', 'sudah_tercatat'); end if;
      kunci := k || '|' || b; x := jsonb_build_object('k', k, 'bulan', b, 'n', n);
    elsif k = 'pokok' then
      if exists (select 1 from public.data t where t.kol = 'transaksi' and t.isi->>'jenis' = 'setor' and t.isi->>'anggota' = p_a and t.isi->>'simp' = 'pokok') then return '{"galat":"sudah_tercatat"}'; end if;
      kunci := k; x := jsonb_build_object('k', k, 'n', n);
    elsif k in ('angsur','provisi') then
      select isi into p from public.data where kol = 'pinjaman' and id = i and isi->>'anggota' = p_a;
      if p is null then return '{"galat":"tidak_lengkap"}'; end if;
      kunci := k || '|' || i;
      if k = 'provisi' then
        sisa := coalesce((p->>'provUtang')::numeric, 0) - (select coalesce(sum((t.isi->>'jumlah')::numeric), 0) from public.data t where t.kol = 'transaksi' and t.isi->>'jenis' = 'provisi' and t.isi->>'pinjaman' = i);
        if n > sisa then return '{"galat":"melebihi_sisa"}'; end if;
        x := jsonb_build_object('k', k, 'pinjaman', i, 'n', n);
      else
        select (p->>'pokok')::numeric - coalesce(sum(coalesce((t.isi->>'pokok')::numeric, 0)), 0),
               round((p->>'pokok')::numeric * coalesce((p->>'bunga')::numeric, 0) / 100) - coalesce(sum(coalesce((t.isi->>'jasa')::numeric, 0)), 0)
          into sisa, bunga from public.data t where t.kol = 'transaksi' and t.isi->>'jenis' = 'angsur' and t.isi->>'pinjaman' = i;
        x := jsonb_build_object('k', k, 'pinjaman', i, 'n', n) || case when p_terima then jsonb_build_object('pokok', x->'pokok', 'jasa', x->'jasa', 'denda', x->'denda') else '{}' end;
        if p_terima then
          if coalesce(x->>'pokok', '') !~ '^[0-9]{1,8}$' or coalesce(x->>'jasa', '') !~ '^[0-9]{1,8}$' or coalesce(x->>'denda', '') !~ '^[0-9]{1,8}$' then return '{"galat":"tidak_lengkap"}'; end if;
          po := (x->>'pokok')::integer; ja := (x->>'jasa')::integer; de := (x->>'denda')::integer;
          if po + ja + de <> n then return '{"galat":"tidak_lengkap"}'; end if;
          if po > sisa then return '{"galat":"melebihi_sisa"}'; end if;
        elsif n > sisa + greatest(bunga, 0) then return '{"galat":"melebihi_sisa"}'; end if;
      end if;
    else return '{"galat":"tidak_lengkap"}'; end if;
    if kunci = any (semua) then return '{"galat":"tidak_lengkap"}'; end if;
    semua := semua || kunci; hasil := hasil || jsonb_build_array(x); total := total + n;
  end loop;
  if total > 100000000 then return '{"galat":"tidak_lengkap"}'; end if;
  return jsonb_build_object('r', hasil, 'n', total, 'kunci', to_jsonb(semua));
end $$;

create or replace function public.kirim_bukti(p_rincian jsonb, p_tgl text, p_cara text, p_catatan text, p_foto text, p_sidik text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare a text := public.anggota_saya(); h jsonb; cat text := trim(coalesce(p_catatan, ''));
begin
  if a is null then return 'bukan_anggota'; end if;
  perform 1 from public.data where kol = 'anggota' and id = a for update;
  if coalesce(p_tgl, '') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' or p_tgl > to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD')
     or coalesce(p_cara, '') not in ('transfer','tunai') or length(cat) > 200 or length(coalesce(p_sidik, '')) > 64
     or cat ~* '(https?:|www\.|slot|gacor|togel|maxwin|judi online|sbobet|casino)' then return 'tidak_lengkap'; end if;
  if p_cara = 'transfer' and p_foto is null then return 'tanpa_foto'; end if;
  if p_foto is not null and (split_part(p_foto, '/', 1) <> a or not exists (select 1 from storage.objects o where o.bucket_id = 'bukti' and o.name = p_foto)
     or exists (select 1 from public.bukti where foto = p_foto)) then return 'tanpa_foto'; end if;
  h := public.bukti_susun(a, p_rincian, false);
  if h ? 'galat' then return h->>'galat'; end if;
  if exists (select 1 from public.bukti q, jsonb_array_elements(q.rincian) e where q.anggota_id = a and q.status = 'menunggu'
       and (h->'kunci') ? concat_ws('|', e->>'k', e->>'bulan', e->>'pinjaman')) then return 'masih_diperiksa'; end if;
  if (select count(*) from public.bukti where anggota_id = a and waktu > now() - interval '1 day') >= 10 then return 'terlalu_sering'; end if;
  insert into public.bukti (anggota_id, rincian, jumlah, tgl, cara, catatan, foto, sidik, dikirim_oleh)
    values (a, h->'r', (h->>'n')::integer, p_tgl, p_cara, cat, p_foto, coalesce(p_sidik, ''), auth.uid());
  return 'terkirim';
end $$;

create or replace function public.batal_bukti(p_id uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.bukti set status = 'dibatalkan', putus = now(), oleh = auth.uid(), oleh_nama = 'Dibatalkan sendiri'
   where id = p_id and status = 'menunggu' and anggota_id = public.anggota_saya();
  return case when found then 'batal' else 'sudah_diputus' end;
end $$;

-- Keputusan pengurus. "diterima" langsung menulis transaksinya; "menunggu" membatalkan penerimaan dan menghapus transaksi itu lagi.
create or replace function public.putuskan_bukti(p_id uuid, p_status text, p_rincian jsonb, p_kas integer, p_tgl text, p_alasan text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare q public.bukti; h jsonb; x record; nama text; ket text := trim(coalesce(p_alasan, '')); ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint; i integer := 0; awal text;
begin
  if not public.adalah_pengurus() then return 'bukan_pengurus'; end if;
  select * into q from public.bukti where id = p_id for update;
  if q.id is null then return 'tidak_ada'; end if;
  if q.anggota_id = (select anggota_id from public.akun where user_id = auth.uid()) then return 'milik_sendiri'; end if;
  if length(ket) > 300 then return 'tidak_lengkap'; end if;
  select coalesce(d.isi->>'nama', a.login) into nama from public.akun a left join public.data d on d.kol = 'anggota' and d.id = a.anggota_id where a.user_id = auth.uid();
  if p_status = 'menunggu' then
    if q.status <> 'diterima' then return 'sudah_diputus'; end if;
    delete from public.data where kol = 'transaksi' and isi->>'bukti' = p_id::text;
    update public.bukti set status = 'menunggu', ok_rincian = null, ok_jumlah = null, alasan = '', putus = null, oleh = null, oleh_nama = null where id = p_id;
    return 'tersimpan';
  end if;
  if q.status <> 'menunggu' then return 'sudah_diputus'; end if;
  if p_status = 'ditolak' then
    if length(ket) < 3 then return 'tidak_lengkap'; end if;
    update public.bukti set status = 'ditolak', alasan = ket, putus = now(), oleh = auth.uid(), oleh_nama = nama where id = p_id;
    return 'tersimpan';
  end if;
  if p_status is distinct from 'diterima' or p_kas is null or p_kas not in (101,102,103) or coalesce(p_tgl, '') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
     or p_tgl > to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD') then return 'tidak_lengkap'; end if;
  perform 1 from public.data where kol = 'anggota' and id = q.anggota_id for update;
  h := public.bukti_susun(q.anggota_id, p_rincian, true);
  if h ? 'galat' then return h->>'galat'; end if;
  if exists (select 1 from jsonb_array_elements(h->'r') e join public.data p on p.kol = 'pinjaman' and p.id = e->>'pinjaman' where e->>'k' = 'angsur' and p_tgl < p.isi->>'tgl') then return 'sebelum_cair'; end if;
  awal := 'b' || left(replace(p_id::text, '-', ''), 12) || '-' || ms || '-';
  for x in
    select jsonb_build_object('jenis', 'massal', 'bulan', e->>'bulan', 'rincian',
             jsonb_build_array(jsonb_build_object('anggota', q.anggota_id) || jsonb_object_agg(e->>'k', e->'n'))) as isi, e->>'bulan' as u
      from jsonb_array_elements(h->'r') e where e->>'k' in ('wajib','kdd','sosial') group by e->>'bulan'
    union all
    select case e->>'k'
             when 'pokok' then jsonb_build_object('jenis', 'setor', 'anggota', q.anggota_id, 'simp', 'pokok', 'jumlah', e->'n', 'bulan', left(p_tgl, 7))
             when 'angsur' then jsonb_build_object('jenis', 'angsur', 'pinjaman', e->>'pinjaman', 'anggota', q.anggota_id, 'pokok', e->'pokok', 'jasa', e->'jasa', 'denda', e->'denda')
             else jsonb_build_object('jenis', 'provisi', 'pinjaman', e->>'pinjaman', 'anggota', q.anggota_id, 'jumlah', e->'n') end, '~' || (e->>'k')
      from jsonb_array_elements(h->'r') e where e->>'k' in ('pokok','angsur','provisi')
    order by 2
  loop
    i := i + 1;
    insert into public.data (kol, id, isi) values ('transaksi', awal || i, x.isi || jsonb_build_object('tgl', p_tgl, 'kas', p_kas, 'ket', '', 'dibuat', ms + i, 'bukti', p_id));
  end loop;
  update public.bukti set status = 'diterima', ok_rincian = h->'r', ok_jumlah = (h->>'n')::integer, alasan = ket, putus = now(), oleh = auth.uid(), oleh_nama = nama where id = p_id;
  return 'tersimpan';
end $$;

revoke execute on function public.anggota_saya(), public.boleh_unggah_bukti(text), public.bukti_susun(text, jsonb, boolean), public.kirim_bukti(jsonb, text, text, text, text, text),
  public.batal_bukti(uuid), public.putuskan_bukti(uuid, text, jsonb, integer, text, text) from public, anon, authenticated;
grant execute on function public.anggota_saya(), public.boleh_unggah_bukti(text), public.kirim_bukti(jsonb, text, text, text, text, text),
  public.batal_bukti(uuid), public.putuskan_bukti(uuid, text, jsonb, integer, text, text) to authenticated;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bukti') then
    alter publication supabase_realtime add table public.bukti;
  end if;
end $$;
commit;
notify pgrst, 'reload schema';
select 'Bukti bayar sudah aktif' as hasil, count(*) || ' bukti' as isi from public.bukti;
