/* Menyimpan berkas tampilan supaya aplikasi cepat terbuka. Data koperasi dari Supabase tidak pernah disimpan di sini. */
const CADANGAN='koperasi-v1',AWALAN='koperasi-';
const BERKAS=['./','gaya.css','konfigurasi.js','aplikasi.js','pinjam.js','bayar.js','masuk.js','versi.js','pasang.js','manifest.webmanifest','ikon-192.png','vendor/supabase-2.120.0.js','vendor/plus-jakarta-sans.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CADANGAN).then(c=>c.addAll(BERKAS.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(AWALAN)&&x!==CADANGAN).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);
 if(q.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
 const kunci=q.mode==='navigate'?self.registration.scope:u.origin+u.pathname;
 const ambil=async()=>{const r=await fetch(q.mode==='navigate'?q.url:q,{cache:'no-cache'});if(r.ok&&r.type==='basic'&&!r.redirected){const c=await caches.open(CADANGAN);await c.put(kunci,r.clone())}return r};
 /* berkas vendor memakai nomor versi, jadi cukup diambil sekali */
 if(u.pathname.includes('/vendor/'))return e.respondWith(caches.match(kunci).then(r=>r||ambil()));
 /* lainnya: versi terbaru dulu, simpanan hanya kalau internet putus */
 e.respondWith(ambil().catch(async x=>{const r=await caches.match(kunci);if(r)return r;throw x}))});
