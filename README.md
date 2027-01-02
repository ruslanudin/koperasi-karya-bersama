# Koperasi Karya Bersama

Web app simpan pinjam: pengurus mencatat, anggota melihat datanya sendiri.

# Cara memasang

Yang dipakai: **Supabase** untuk login dan database, **GitHub Pages** untuk alamat webnya.
Nama menu Supabase kadang berubah sedikit; cari yang paling mirip.

## 1. Siapkan database

1. Buat proyek baru di supabase.com. Pilih wilayah Singapura supaya dekat.
2. Buka **SQL Editor**, tempel isi `supabase/1-skema.sql`, lalu **Run**.
3. Dengan cara yang sama, jalankan `RAHASIA-data-awal.sql` (berkas terpisah, tidak disimpan di repo ini). Hasil akhirnya harus: anggota 149, pinjaman 14, setelan 1, transaksi 99.

## 2. Buat akun tiga pengurus

1. Buka **Authentication > Users > Add user**. Buat akun untuk ketua, bendahara, dan sekretaris dengan email dan kata sandi masing-masing. Centang **Auto Confirm User**.
2. Buka `supabase/2-pengurus.sql`, ganti tiga tulisan `ISI-EMAIL-...` dengan email mereka, lalu jalankan di **SQL Editor**.
3. Di pengaturan **Authentication**, matikan pendaftaran umum (**Allow new users to sign up**). Akun anggota dibuat pengurus dari dalam aplikasi.

## 3. Pasang fungsi pembuat akun anggota

1. Buka **Edge Functions**, buat fungsi baru lewat editor di dashboard.
2. Beri nama persis `kelola-akun`.
3. Ganti isinya dengan `supabase/functions/kelola-akun/index.ts`, lalu **Deploy**. Biarkan pemeriksaan JWT tetap menyala.

Supaya tombol **Daftar** di halaman depan berfungsi, jalankan juga `supabase/4-pendaftaran.sql`. Permohonan muncul di menu **Akun anggota** dan baru menjadi anggota setelah pengurus menekan **Terima**.

Lalu jalankan `supabase/5-aturan-provisi.sql` untuk aturan profisi 1%.

## 4. Sambungkan dan terbitkan webnya

1. Di Supabase, salin alamat proyek dan kunci **publishable** (tombol **Connect** atau **Project Settings > API Keys**).
2. Isi keduanya di `docs/konfigurasi.js`. Jangan pernah memasukkan kunci **secret**.
3. GitHub Pages paket gratis hanya melayani repo publik. Ubah lewat **Settings > General > Change visibility**. Repo ini tidak berisi data anggota, jadi aman dibuka.
4. Buka **Settings > Pages**, bagian **Source** pilih **GitHub Actions**. Workflow **Terbitkan web** menerbitkan folder `docs` setiap ada perubahan.

Untuk riwayat siapa mengubah apa, jalankan `supabase/8-riwayat.sql`. Hasilnya ada di menu **Riwayat**.

Supaya anggota bisa mengajukan pinjaman dari akunnya, jalankan `supabase/11-pengajuan.sql`. Urutannya ada di menu **Pengajuan pinjaman**, dan aturannya bisa diubah di **Setelan**.

Supaya anggota bisa mengirim bukti bayar dari akunnya, jalankan `supabase/12-bukti-bayar.sql`. Pengurus memeriksanya di menu **Bukti bayar**; setelah diterima, iuran dan angsurannya tercatat sendiri. Isi nomor rekening di **Setelan** supaya tampil di halaman anggota.

Untuk pemberitahuan gratis lewat Telegram, jalankan `supabase/13-telegram.sql`, lalu buka **Setelan**, bagian **Pemberitahuan Telegram**, dan ikuti petunjuknya. Kunci bot hanya diisi di sana, jangan pernah di GitHub.

Jalankan `supabase/14-foto-lama.sql` supaya pengurus bisa menghapus foto bukti yang lebih dari 18 bulan dari menu **Bukti bayar**. Catatan pembayarannya tetap ada.

Pengurus mengirim bukti miliknya sendiri di menu **Iuran saya** setelah `supabase/15-bukti-pengurus.sql` dijalankan. Buktinya harus diperiksa pengurus lain.

Untuk laporan bulanan yang dilihat semua anggota, jalankan `supabase/7-laporan-tanggal-28.sql`. Laporan tampil otomatis setiap tanggal 28. Pengingat pembayaran ada di menu **Pengingat** mulai tanggal 16.

## 5. Buka untuk anggota

1. Masuk dengan email pengurus. Pastikan saldo kas sama dengan catatan.
2. Buka **Akun anggota > Buat akun**. Coba satu orang dulu, baru semuanya.
3. Unduh daftar kata sandinya dan bagikan satu per satu, jangan di grup. Kata sandi hanya tampil sekali.
4. Anggota masuk dengan nomor anggota (misalnya `044`) dan kata sandinya, lalu bisa menggantinya sendiri.

Supaya ada ikon di layar HP, buka alamatnya di Chrome atau Safari lalu pilih **Tambahkan ke layar utama**.

## Yang perlu dijaga

- `RAHASIA-data-awal.sql` dan daftar kata sandi berisi data pribadi. Jangan diunggah ke GitHub.
- Pemilik proyek Supabase bisa melihat dan mengubah semua data. Simpan akunnya baik-baik dan nyalakan verifikasi dua langkah.
- Paket gratis Supabase berhenti sementara kalau jarang dipakai. Jalankan `supabase/3-detak.sql` sekali, lalu workflow **Jaga Supabase tetap aktif** memanggil database setiap hari. GitHub mematikan jadwal ini kalau repo tidak berubah selama 60 hari; nyalakan lagi di tab **Actions**.
- Pengurus masuk dengan kata sandi dan kode Authenticator. Aturannya di `supabase/10-kode-pengurus.sql`, termasuk cara mengganti HP yang hilang.
- Unduh cadangan data sebulan sekali dari menu **Setelan**.
- Jalankan `supabase/9-keamanan.sql` kapan saja untuk memeriksa keamanan database. Workflow **Periksa keamanan** memeriksa web setiap hari dan mengirim email kalau ada yang berubah tanpa izin.
- Setelah versi ini dipakai, berhenti mencatat di versi Claude supaya datanya tidak bercabang.

## Isi folder

| Berkas | Isi |
|---|---|
| `docs/aplikasi.js` | pembukuan, laporan, dan formulir |
| `docs/masuk.js` | login, tampilan anggota, dan akun |
| `docs/pinjam.js` | pengajuan pinjaman dan urutannya |
| `docs/bayar.js` | bukti bayar dan sambungan Telegram |
| `docs/konfigurasi.js` | alamat dan kunci Supabase |
| `supabase/1-skema.sql` | tabel dan aturan siapa boleh melihat apa |
| `supabase/2-pengurus.sql` | penunjukan tiga pengurus |
| `supabase/functions/kelola-akun` | pembuat akun anggota |

## Versi aplikasi

Web ini bisa dipasang di HP (PWA). Setelah mengubah tampilan atau fitur, naikkan `no` dan ganti `baru` di `docs/versi.js`, supaya pengguna mendapat pemberitahuan versi baru.
