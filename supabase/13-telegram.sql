-- Pemberitahuan gratis lewat Telegram: pengurus diberi tahu kalau ada bukti bayar baru, anggota diberi tahu hasilnya.
-- Jalankan sesudah 12-bukti-bayar.sql. Boleh dijalankan ulang.
-- Kunci bot TIDAK ditulis di sini: pengurus mengisinya di web, menu Setelan, bagian Telegram.
create extension if not exists pg_net with schema extensions;
create extension if not exists http with schema extensions;
begin;
-- Ketiga tabel ini tidak bisa dibuka lewat web sama sekali, hanya dipakai fungsi di bawah.
create table if not exists public.telegram_bot (
  satu   boolean primary key default true check (satu),
  kunci  text not null,
  nama   text not null,
  urutan bigint not null default 0
);
create table if not exists public.telegram_kode (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kode    text not null unique,
  waktu   timestamptz not null default now()
);
create table if not exists public.telegram_orang (
  user_id uuid primary key references auth.users(id) on delete cascade,
  chat    bigint not null,
  waktu   timestamptz not null default now()
);
alter table public.telegram_bot enable row level security;
alter table public.telegram_kode enable row level security;
alter table public.telegram_orang enable row level security;
revoke all on public.telegram_bot, public.telegram_kode, public.telegram_orang from anon, authenticated;

-- Mengirim di belakang layar. Kalau Telegram sedang bermasalah, pencatatan koperasi tetap jalan.
create or replace function public.telegram_kirim(p_chat bigint, p_teks text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare k text;
begin
  select kunci into k from public.telegram_bot;
  if k is null or p_chat is null then return; end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || k || '/sendMessage',
    body := jsonb_build_object('chat_id', p_chat, 'text', left(p_teks, 4000), 'link_preview_options', jsonb_build_object('is_disabled', true)),
    timeout_milliseconds := 10000);
exception when others then raise warning 'Telegram: pesan tidak terkirim';
end $$;

-- Hanya akun yang punya hak: anggota, atau pengurus yang sudah memasukkan kode Authenticator.
create or replace function public.telegram_berhak() returns boolean
language sql stable security definer set search_path = '' as $$ select public.anggota_saya() is not null or public.adalah_pengurus() $$;

create or replace function public.telegram_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.telegram_berhak() then jsonb_build_object('bot', (select nama from public.telegram_bot),
    'sambung', exists (select 1 from public.telegram_orang where user_id = auth.uid())) end
$$;

-- Pengurus memasang kunci dari BotFather. Kuncinya diperiksa dulu ke Telegram.
create or replace function public.telegram_pasang(p_kunci text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare r record; b text; k text := trim(coalesce(p_kunci, ''));
begin
  if not public.adalah_pengurus() then return 'bukan_pengurus'; end if;
  if k !~ '^[0-9]{5,15}:[A-Za-z0-9_-]{30,60}$' then return 'kunci_salah'; end if;
  begin
    select status, content into r from extensions.http_get('https://api.telegram.org/bot' || k || '/getMe');
  exception when others then return 'telegram_putus';
  end;
  if r.status <> 200 then return 'kunci_salah'; end if;
  b := r.content::jsonb->'result'->>'username';
  if b is null or b !~ '^[A-Za-z0-9_]{3,40}$' then return 'kunci_salah'; end if;
  -- bot yang berbeda berarti semua orang harus menyambungkan lagi
  if exists (select 1 from public.telegram_bot where nama <> b) then delete from public.telegram_orang where true; delete from public.telegram_bot where true; end if;
  insert into public.telegram_bot (kunci, nama) values (k, b) on conflict (satu) do update set kunci = excluded.kunci;
  return 'tersimpan';
end $$;

-- Membuat kode sekali pakai. Orangnya membuka tautan bot dengan kode ini lalu menekan Start.
create or replace function public.telegram_mulai() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare k text := replace(gen_random_uuid()::text, '-', '');
begin
  if not public.telegram_berhak() or not exists (select 1 from public.telegram_bot) then return null; end if;
  insert into public.telegram_kode (user_id, kode) values (auth.uid(), k) on conflict (user_id) do update set kode = excluded.kode, waktu = now();
  return k;
end $$;

-- Membaca pesan baru di bot dan mencocokkan kodenya.
create or replace function public.telegram_periksa() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare t public.telegram_bot; r record; u jsonb; s uuid;
begin
  if not public.telegram_berhak() then return 'belum'; end if;
  select * into t from public.telegram_bot for update;
  if t.kunci is null then return 'belum'; end if;
  begin
    select status, content into r from extensions.http_get('https://api.telegram.org/bot' || t.kunci || '/getUpdates?limit=100&timeout=0&offset=' || t.urutan);
  exception when others then return 'telegram_putus';
  end;
  if r.status <> 200 then return 'telegram_putus'; end if;
  for u in select * from jsonb_array_elements(r.content::jsonb->'result') loop
    t.urutan := greatest(t.urutan, (u->>'update_id')::bigint + 1);
    if u->'message'->'chat'->>'type' = 'private' and u->'message'->>'text' ~ '^/start [0-9a-f]{32}$' then
      delete from public.telegram_kode where kode = substr(u->'message'->>'text', 8) and waktu > now() - interval '1 hour' returning user_id into s;
      if s is not null then
        insert into public.telegram_orang (user_id, chat) values (s, (u->'message'->'chat'->>'id')::bigint) on conflict (user_id) do update set chat = excluded.chat, waktu = now();
        perform public.telegram_kirim((u->'message'->'chat'->>'id')::bigint, 'Telegram sudah tersambung dengan Koperasi Karya Bersama. Pemberitahuan pembayaran akan dikirim ke sini.');
      end if;
    end if;
  end loop;
  update public.telegram_bot set urutan = t.urutan where true;
  return case when exists (select 1 from public.telegram_orang where user_id = auth.uid()) then 'tersambung' else 'belum' end;
end $$;

create or replace function public.telegram_putus() returns text
language plpgsql volatile security definer set search_path = '' as $$
begin delete from public.telegram_orang where user_id = auth.uid(); return 'tersimpan'; end $$;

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
drop trigger if exists bukti_kabar on public.bukti;
create trigger bukti_kabar after insert or update on public.bukti for each row execute function public.bukti_kabar();

revoke execute on function public.telegram_kirim(bigint, text), public.telegram_berhak(), public.telegram_status(), public.telegram_pasang(text), public.telegram_mulai(),
  public.telegram_periksa(), public.telegram_putus(), public.bukti_kabar() from public, anon, authenticated;
grant execute on function public.telegram_status(), public.telegram_pasang(text), public.telegram_mulai(), public.telegram_periksa(), public.telegram_putus() to authenticated;
commit;
notify pgrst, 'reload schema';
select 'Telegram siap dipasang di menu Setelan' as hasil, count(*) || ' orang tersambung' as isi from public.telegram_orang;
