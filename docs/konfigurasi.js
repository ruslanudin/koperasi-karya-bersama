// Tolak ditampilkan di dalam web lain (cara yang sering dipakai web tiruan).
if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href; } catch { /* tetap tersembunyi */ } }

// Isi dua baris pertama dari Supabase: Project Settings > API Keys (atau tombol Connect).
// Kunci "publishable" memang boleh terlihat umum. JANGAN PERNAH menaruh kunci "secret" di sini.
// Kalau alamat ini diganti, ganti juga connect-src di docs/index.html.
window.KONFIG = {
  url: 'https://pyhafbigvcccnxcctyio.supabase.co',        // contoh: https://abcdefgh.supabase.co
  kunci: 'sb_publishable_PZni5Vr5FP-lIoPSZLTPtw_W03TffDc',  // contoh: sb_publishable_...
  domain: 'anggota.karyabersama.internal'
};

// Angka yang tampil di halaman depan. Kalau iuran berubah, ubah juga di menu Setelan aplikasi.
window.DEPAN = { pokok: 200000, wajib: 100000, kadeudeuh: 15000, sosial: 15000, bunga: 10, provPersen: 1, provMin: 10000, provMax: 100000, maksPinjam: 5000000 };
