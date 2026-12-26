/* Login, sambungan ke Supabase, tampilan anggota, dan pengelolaan akun.
   Pembatasan akses yang sebenarnya ada di database (supabase/1-skema.sql), bukan di berkas ini. */
{
const K=window.KONFIG||{},siap=/^https:\/\//.test(K.url||'')&&!/ISI/.test(K.kunci||'ISI');
const sb=siap?window.supabase.createClient(K.url,K.kunci):null;
let saya=null,jalan=false,AK=[],HASIL=[],DF=[],LP=null,lpBuka='';

/* ---------- halaman depan ---------- */
const D=window.DEPAN,MENU=[['beranda','Beranda'],['layanan','Layanan'],['simulasi','Simulasi pinjaman'],['bergabung','Cara bergabung']];
let tampil='',ketMasuk='';
function depan(){if(jalan)return;document.body.className='depan';const h=location.hash.slice(1),v=siap&&(h==='masuk'||h==='daftar')?h:'depan';
 $('info').innerHTML='';$('judul').textContent='Koperasi Karya Bersama';$('sub').textContent='Simpan pinjam dan dana sosial';$('urus').textContent='';
 $('akunku').innerHTML=siap?`<a href="#masuk"${v==='masuk'?' aria-current="page"':''}>Masuk</a><a href="#daftar" class="isi"${v==='daftar'?' aria-current="page"':''}>Daftar</a>`:'';
 $('nav').innerHTML=MENU.map(([k,n])=>`<a href="#${k}"${v==='depan'&&k===(h||'beranda')?' aria-current="page"':''}>${n}</a>`).join('');
 if(v!==tampil){tampil=v;v==='masuk'?halamanMasuk(ketMasuk):v==='daftar'?halamanDaftar():beranda();ketMasuk=''}
 if(v==='depan'&&h&&h!=='beranda')$(h)?.scrollIntoView();else scrollTo(0,0)}
addEventListener('hashchange',depan);
function beranda(){const G=(a,b)=>`<svg viewBox="0 0 52 52" aria-hidden="true"><rect width="52" height="52" rx="14" fill="var(--zone)"/><g fill="var(--cob)">${a}</g><g fill="var(--kun)">${b}</g></svg>`;
 const L4=[['Simpanan','Uang pokok sekali di awal, lalu uang wajib setiap bulan. Saldonya bisa dilihat kapan saja.',G('<rect x="12" y="32" width="7" height="8" rx="2"/><rect x="22.500" y="25" width="7" height="15" rx="2"/>','<rect x="33" y="14" width="7" height="26" rx="2"/>')],['Pinjaman',`Bunga ${D.bunga}% dari total pinjaman, sama besar berapa kali pun angsurannya.`,G('<path d="M12 17h20v-5l9 8-9 8v-5H12z"/>','<path d="M40 33H20v-4l-8 7 8 7v-4h20z"/>')],['Dana sosial','Bantuan untuk anggota dan keluarga saat sakit, berduka, atau menikah. Terbuka juga untuk non-anggota koperasi.',G('<path d="M26 41C10 31 10 17 19 14c4-1 7 3 7 6z"/>','<path d="M26 41c16-10 16-24 7-27-4-1-7 3-7 6z"/>')],['Dana Kadeudeuh','Iuran bulanan khusus anggota koperasi, dicatat terpisah dari simpanan.',G('<ellipse cx="19.500" cy="19.500" rx="9" ry="4" transform="rotate(45 19.500 19.500)"/><ellipse cx="32.500" cy="32.500" rx="9" ry="4" transform="rotate(45 32.500 32.500)"/>','<ellipse cx="32.500" cy="19.500" rx="9" ry="4" transform="rotate(-45 32.500 19.500)"/><ellipse cx="19.500" cy="32.500" rx="9" ry="4" transform="rotate(-45 19.500 32.500)"/>')]];
 const li=a=>a.map(x=>`<li><span>${x[0]}</span><b>${rp(x[1])}</b></li>`).join('');
 $('main').innerHTML=`<div class="buka" id="simulasi"><div><h2>Simpan bersama, pinjam dengan hitungan jelas</h2><p>Hitung angsuran sebelum meminjam. Setelah masuk, lihat simpanan dan pinjaman Anda sendiri dari HP.</p>${siap?'<div class="row"><a class="tb kuning" href="#daftar">Daftar sekarang</a><a class="tb" href="#masuk">Masuk</a></div>':''}</div>
 <form id="fsim" class="kartu"><h3>Simulasi pinjaman</h3><label>Jumlah pinjaman (Rp)<input id="sm_p" data-uang inputmode="numeric" autocomplete="off" value="5.000.000"></label><label><span>Dibayar <output id="sm_o">3 kali</output></span><input id="sm_n" type="range" min="1" max="12" value="3" aria-label="Berapa kali angsuran"></label><div id="sm_h" aria-live="polite"></div></form></div>
 <section id="layanan"><h2>Empat layanan dalam satu koperasi</h2><div class="empat">${L4.map(x=>`<div>${x[2]}<h3>${x[0]}</h3><p>${x[1]}</p></div>`).join('')}</div></section>
 <div class="layar"><div><h2>Catatan Anda, terbuka untuk Anda</h2><p>Setiap iuran dan angsuran yang dicatat pengurus langsung terlihat di akun Anda. Anggota lain tidak bisa melihatnya.</p><p class="mut">Angka di layar hanya contoh.</p></div><div class="hp" aria-hidden="true"><div><div class="at">Simpanan saya<div class="big">Rp800.000</div></div><div class="br"><span>Sisa pinjaman</span><b>Rp2.000.000</b></div><div class="br"><span>Jatuh tempo</span><b>25 Feb</b></div><div class="br"><span>Iuran bulan ini</span><b>Lunas</b></div><div class="br"><span>Angsuran</span><b>Rp1.100.000</b></div></div></div></div>
 <section id="bergabung"><h2>Cara bergabung</h2><ol class="langkah"><li>Tekan Daftar, lalu isi nama dan nomor WhatsApp.</li><li>Pengurus memeriksa pendaftaran Anda.</li><li>Terima nomor anggota dan kata sandi dari pengurus.</li><li>Masuk, lalu ganti kata sandinya.</li></ol>
 <div class="pilih"><div><h3>Anggota koperasi</h3><div><div class="big">${rp(D.wajib+D.kadeudeuh+D.sosial)}</div><span class="mut">per bulan, ditambah uang pokok ${rp(D.pokok)} sekali di awal</span></div><ul>${li([['Uang wajib',D.wajib],['Dana Kadeudeuh',D.kadeudeuh],['Dana sosial',D.sosial]])}</ul>${siap?'<a class="tb kuning" href="#daftar">Daftar sebagai anggota</a>':''}</div><div><h3>Dana sosial saja</h3><div><div class="big">${rp(D.sosial)}</div><span class="mut">per bulan, tanpa uang pokok</span></div><ul>${li([['Dana sosial',D.sosial]])}</ul>${siap?'<a class="tb biru" href="#daftar">Ikut dana sosial</a>':'<button class="u" id="cobaContoh">Lihat aplikasi dengan data contoh</button>'}</div></div></section>
 <footer class="kaki"><span class="merek">Koperasi Karya Bersama</span><a href="#layanan">Layanan</a><a href="#bergabung">Cara bergabung</a>${siap?'<a href="#masuk">Masuk</a>':''}</footer>`;
 const hit=()=>{const po=uang('sm_p'),n=+$('sm_n').value,b=num(po*D.bunga/100),pv=Math.min(D.provMax,Math.max(D.provMin,num(po*D.provPersen/100000)*1000));$('sm_o').textContent=n+' kali';$('sm_h').innerHTML=po>D.maksPinjam?`<p class="bad">Pinjaman paling besar ${rp(D.maksPinjam)}.</p>`:po&&po<=pv?`<p class="bad">Jumlahnya terlalu kecil. Profisi paling sedikit ${rp(D.provMin)}.</p>`:po?`<div class="mut">Bayar tiap bulan</div><div class="big">${rp(Math.ceil((po+b)/n))}</div><div class="balok"><i style="width:${100/(1+D.bunga/100)}%"></i><b></b></div><div class="row sp"><span>Pokok ${rp(po)}</span><span>Bunga ${rp(b)}</span></div><p class="mut">Total kembali ${rp(po+b)}. Profisi ${D.provPersen}% dipotong di awal: ${rp(pv)}, jadi uang yang diterima ${rp(Math.max(0,po-pv))}. Profisi paling sedikit ${rp(D.provMin)} dan paling banyak ${rp(D.provMax)}.</p>`:'<p class="mut">Isi jumlah pinjaman.</p>'};
 $('fsim').oninput=()=>setTimeout(hit);$('fsim').onsubmit=e=>e.preventDefault();hit();
 if(!siap)$('cobaContoh').onclick=()=>{status='nihil';mulai();X.demo()}}

/* ---------- daftar: permohonan yang disetujui pengurus ---------- */
function halamanDaftar(){$('main').innerHTML=`<form id="fdaftar" class="zone masuk"><h2>Daftar</h2><label>Nama lengkap<input id="d_nama" autocomplete="name" maxlength="100"></label><label>Nomor WhatsApp<input id="d_telp" type="tel" autocomplete="tel" maxlength="20"><small>Pengurus mengirim nomor anggota dan kata sandi ke nomor ini.</small></label><label>Alamat atau tempat bertugas<input id="d_alamat" maxlength="200"></label><label>Ikut sebagai<select id="d_tipe"><option value="koperasi">Anggota koperasi</option><option value="sosial">Peserta dana sosial saja</option></select></label><p class="mut">Data ini hanya dilihat pengurus untuk memproses pendaftaran.</p><p id="d_g" class="bad" role="alert"></p><button class="u">Kirim pendaftaran</button><p>Sudah punya akun? <a href="#masuk">Masuk</a></p></form>`;
 $('fdaftar').onsubmit=async e=>{e.preventDefault();const g=$('d_g'),b=e.target.querySelector('button'),t=val('d_telp').replace(/\D/g,'');g.textContent='';
  if(val('d_nama').length<3){g.textContent='Isi nama lengkap.';return}if(!/^\d{9,15}$/.test(t)){g.textContent='Isi nomor WhatsApp yang benar, misalnya 081234567890.';return}
  b.disabled=true;const{data,error}=await sb.rpc('daftar',{p_nama:val('d_nama'),p_telp:t,p_alamat:val('d_alamat'),p_tipe:val('d_tipe')}).then(x=>x,x=>({error:x}));
  if(error||data!=='terkirim'){g.textContent=error?.code==='PGRST202'?'Pendaftaran online belum dibuka. Hubungi pengurus koperasi.':data==='penuh'?'Pendaftaran sedang ramai. Coba lagi satu jam lagi.':'Pendaftaran belum terkirim. Periksa isian dan koneksi, lalu coba lagi.';b.disabled=false;return}
  $('main').innerHTML='<div class="zone masuk"><h2>Pendaftaran terkirim</h2><p>Pengurus akan memeriksa data Anda, lalu mengirim nomor anggota dan kata sandi lewat WhatsApp.</p><div><a class="tb biru" href="#beranda">Kembali ke beranda</a></div></div>'}}

/* ---------- halaman masuk ---------- */
function halamanMasuk(ket=''){
 $('main').innerHTML=`<form id="fmasuk" class="zone masuk"><h2>Masuk</h2><label>Nomor anggota atau email pengurus<input id="m_login" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Kata sandi<input id="m_sandi" type="password" autocomplete="current-password" required></label><p id="m_galat" class="bad" role="alert">${esc(ket)}</p><button class="u">Masuk</button><p>Belum punya akun? <a href="#daftar">Daftar</a></p><p class="mut">Lupa kata sandi? Hubungi pengurus koperasi.</p></form>`;
 $('fmasuk').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button'),g=$('m_galat'),l=val('m_login').toLowerCase();g.textContent='';
  if(!l||!$('m_sandi').value){g.textContent='Isi nomor anggota dan kata sandi.';return}
  b.disabled=true;const{error}=await sb.auth.signInWithPassword({email:l.includes('@')?l:l+'@'+K.domain,password:$('m_sandi').value}).catch(x=>({error:x}));
  if(error){g.textContent=error.code==='invalid_credentials'?'Nomor anggota atau kata sandi salah.':error.status===429?'Terlalu banyak percobaan. Tunggu beberapa menit.':'Belum bisa masuk. Periksa koneksi lalu coba lagi.';b.disabled=false}
  else masuk()}}

async function masuk(){if(jalan)return;const{data:{session}}=await sb.auth.getSession();if(!session)return depan();
 $('main').innerHTML='<p>Memuat data…</p>';
 const{data,error}=await sb.from('akun').select('peran,anggota_id,login').eq('user_id',session.user.id).maybeSingle();
 if(error){$('main').innerHTML='<div class="zone"><p>Data belum bisa dibuka. Periksa koneksi.</p><div><button class="u" id="ulang">Coba lagi</button></div></div>';$('ulang').onclick=masuk;return}
 if(!data){await sb.auth.signOut();ketMasuk='Akun ini belum disambungkan ke data koperasi. Hubungi pengurus.';tampil='';location.hash==='#masuk'?depan():location.hash='masuk';return}
 saya=data;jalan=true;history.replaceState(null,'',location.pathname);
 $('akunku').innerHTML='<button data-f="gantiSandi">Ganti kata sandi</button><button data-f="keluarAkun">Keluar</button>';
 saya.peran==='pengurus'?bukaPengurus():bukaAnggota()}

/* ---------- pengurus: penyimpanan Supabase untuk aplikasi pembukuan ---------- */
const KOL=['awal','anggota','pinjaman','transaksi','setelan'],dengar={},tanda={};let isiDb={},nomor=0;
async function muat(){const n=++nomor,r=[];for(let i=0;;i+=1000){const{data,error}=await sb.from('data').select('kol,id,isi,diubah').order('kol').order('id').range(i,i+999);if(error)throw error;r.push(...data);if(data.length<1000)break}
 if(n!==nomor)return;isiDb=Object.fromEntries(KOL.map(k=>[k,[]]));for(const x of r)isiDb[x.kol]?.push(x);
 for(const k of KOL){const t=isiDb[k].map(x=>x.id+x.diubah).join();if(tanda[k]!==t&&dengar[k]){tanda[k]=t;dengar[k].next({docs:isiDb[k].map(x=>({id:x.id,data:()=>x.isi})),metadata:{fromCache:false}})}}}
const muatDiam=()=>muat().catch(()=>pesan('Data terbaru belum bisa diambil. Periksa koneksi.'));
const gagalDb=e=>({code:e.code==='42501'?'invalid_argument':'unavailable'});
const simpanan2={collection:k=>({onSnapshot(next,err){dengar[k]={next,err};if(KOL.every(x=>dengar[x]))muat().catch(e=>{for(const x of KOL)dengar[x].err(e)})}}),
 doc:p=>{const[kol,id]=p.split('/');return{
  async set(isi){const{error}=await sb.from('data').upsert({kol,id,isi});if(error)throw gagalDb(error);await muat().catch(()=>{})},
  async delete(){const{error}=await sb.from('data').delete().eq('kol',kol).eq('id',id);if(error)throw gagalDb(error);await muat().catch(()=>{})}}}};
function unduh({filename,data}){const u=URL.createObjectURL(new Blob([data])),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);return Promise.resolve({status:'saved'})}
function bukaPengurus(){window.claude={use:async n=>n==='db'?simpanan2:n==='downloads'?{save:unduh}:n==='user'?{canEdit:async()=>true}:null};
 const s=V.setelan;delete V.setelan;V.terbit='Laporan anggota';V.akun='Akun anggota';V.setelan=s;T.akun=tampilAkun;T.terbit=tampilTerbit;window.PERINGATAN=()=>{const b=bulanSelesai()[0];return LP?.isi&&b&&!LP.isi.some(x=>x.bulan===b)?['Laporan '+bulanNama(b)+' belum diterbitkan untuk anggota. Buka menu Laporan anggota.']:[]};const ke=X.ke;X.ke=a=>{lpBuka='';ke(a);if(a==='akun')muatAkun();if(a==='terbit')muatLaporan()};
 mulai();muatLaporan();
 let j;sb.channel('data-koperasi').on('postgres_changes',{event:'*',schema:'public',table:'data'},()=>{clearTimeout(j);j=setTimeout(muatDiam,400)}).subscribe();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&jalan)muatDiam()})}

/* ---------- pengurus: akun anggota ---------- */
async function muatAkun(){const{data,error}=await sb.from('akun').select('anggota_id,peran,login');if(error)return pesan('Daftar akun belum bisa dibuka.');AK=data;DF=(await sb.from('pendaftaran').select('id,nama,telp,alamat,tipe,waktu').order('waktu')).data||[];if(view==='akun')render()}
function tampilAkun(){const punya=Object.fromEntries(AK.map(a=>[a.anggota_id,a])),o=[...S.anggota].filter(a=>a.aktif!==false||punya[a.id]).sort((a,b)=>a.nama.localeCompare(b.nama)),blm=o.filter(a=>!punya[a.id]);
 return kepala('Akun anggota',blm.length?`<button class="u" data-f="buatSemua">Buat akun untuk ${blm.length} orang</button>`:'')+`<p class="mut">Anggota masuk dengan nomor anggota dan kata sandi, lalu hanya melihat simpanan, iuran, dan pinjamannya sendiri.</p>`+
 (DF.length?`<section class="zone"><h3>${DF.length} pendaftaran baru</h3><table class="stack"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Alamat</th><th>Ikut sebagai</th><th></th></tr></thead><tbody>${DF.map(d=>`<tr><td>${esc(d.nama)}</td><td>${esc(d.telp)}</td><td>${esc(d.alamat)}</td><td>${d.tipe==='koperasi'?'Anggota koperasi':'Dana sosial saja'}</td><td class="n"><button class="u" data-f="terima" data-a="${esc(d.id)}">Terima</button> <button class="l x" data-f="tolak" data-a="${esc(d.id)}">Tolak</button></td></tr>`).join('')}</tbody></table><p class="mut">Terima akan menambahkan orang ini ke daftar anggota dan membuat akunnya. Periksa dulu apakah namanya sudah ada.</p></section>`:'')+
 (HASIL.length?`<section class="zone"><h3>Kata sandi baru</h3><p>Catat atau unduh sekarang. Kata sandi ini tidak bisa ditampilkan lagi.</p><table><thead><tr><th>Nama</th><th>Nomor</th><th>Kata sandi</th></tr></thead><tbody>${HASIL.map(h=>`<tr><td>${esc(h.nama)}</td><td>${esc(h.login||'')}</td><td>${h.galat?`<span class="bad">${esc(h.galat)}</span>`:`<code>${esc(h.sandi)}</code>`}</td></tr>`).join('')}</tbody></table><div class="row"><button class="u" data-f="unduhSandi">Unduh daftar</button><button data-f="tutupSandi">Sudah dicatat</button></div></section>`:'')+
 `<table class="stack"><thead><tr><th>Nama</th><th>Nomor</th><th>Akun</th><th></th></tr></thead><tbody>${o.map(a=>{const k=punya[a.id];return`<tr><td>${esc(a.nama)}</td><td>${esc(k?.login||a.no)}</td><td>${k?k.peran==='pengurus'?'Pengurus':'Aktif':'<span class="mut">Belum ada</span>'}</td><td class="n">${!k?`<button class="l" data-f="buatAkun" data-a="${esc(a.id)}">Buat akun</button>`:k.peran==='pengurus'?'':`<button class="l" data-f="resetAkun" data-a="${esc(a.id)}">Ganti kata sandi</button><button class="l x" data-f="cabutAkun" data-a="${esc(a.id)}">Cabut</button>`}</td></tr>`}).join('')}</tbody></table>`}
async function kelola(aksi,ids,b){if(b)b.disabled=true;const h=[];try{for(let i=0;i<ids.length;i+=10){if(ids.length>10)pesan('Memproses '+Math.min(i+10,ids.length)+' dari '+ids.length+' akun.');
  const{data,error}=await sb.functions.invoke('kelola-akun',{body:{aksi,ids:ids.slice(i,i+10)}});if(error)throw error;h.push(...data.hasil)}}
 catch{pesan('Sebagian atau semua akun belum diproses. Pastikan fungsi kelola-akun sudah dipasang, lalu coba lagi.')}
 if(aksi==='cabut'){if(h[0]?.dicabut)pesan('Akun dicabut.');else if(h[0]?.galat)pesan(h[0].galat)}else HASIL=[...h,...HASIL];if(b)b.disabled=false;await muatAkun();if(h.length&&aksi!=='cabut')scrollTo(0,0)}
const hapusDf=id=>sb.from('pendaftaran').delete().eq('id',id);
Object.assign(X,{
 async terima(id,b){const d=DF.find(x=>x.id===id);if(!d)return;b.disabled=true;const a='d'+id.replace(/-/g,'').slice(0,16),no=String(Math.max(0,...S.anggota.map(x=>+x.no||0))+1).padStart(3,'0');
  try{if(!angg(a))await tulis('anggota',a,{nama:d.nama,no,tipe:d.tipe,telp:d.telp,alamat:d.alamat,tgl:kini(),aktif:true,belum:false,dibuat:Date.now()});const{error}=await hapusDf(id);if(error)throw error;await kelola('buat',[a])}catch(e){gagal(e);b.disabled=false}},
 tolak(id){const d=DF.find(x=>x.id===id);rincian('Tolak pendaftaran '+d.nama,'<p>Data pendaftaran ini dihapus dan orangnya tidak menjadi anggota.</p>',`<button class="x" data-f="tolakYa" data-a="${esc(id)}">Tolak dan hapus</button>`)},
 async tolakYa(id){tutup();const{error}=await hapusDf(id);error?pesan('Belum terhapus. Coba lagi.'):pesan('Pendaftaran ditolak.');muatAkun()},
 buatAkun:(a,b)=>kelola('buat',[a],b),resetAkun:(a,b)=>kelola('reset',[a],b),
 cabutAkun(a){rincian('Cabut akun '+nm(a),'<p>Orang ini tidak bisa masuk lagi. Catatan simpanan dan pinjamannya tetap ada.</p>',`<button class="x" data-f="cabutYa" data-a="${esc(a)}">Cabut akun</button>`)},
 cabutYa(a){tutup();kelola('cabut',[a])},
 buatSemua(_,b){const p=new Set(AK.map(a=>a.anggota_id));kelola('buat',S.anggota.filter(a=>a.aktif!==false&&!p.has(a.id)).map(a=>a.id),b)},
 unduhSandi(){const c=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';unduh({filename:'Akun anggota koperasi.csv',data:'\ufeffNama;Nomor anggota;Kata sandi\r\n'+HASIL.filter(h=>h.sandi).map(h=>[h.nama,h.login,h.sandi].map(c).join(';')).join('\r\n')})},
 tutupSandi(){HASIL=[];render()},
 async keluarAkun(){await sb.auth.signOut({scope:'local'}).catch(()=>{});location.reload()},
 gantiSandi(){rincian('Ganti kata sandi','<form id="fsandi" class="bd" style="padding:0"><label>Kata sandi baru<input id="g_1" type="password" autocomplete="new-password" minlength="8"><small>Paling sedikit 8 huruf atau angka.</small></label><label>Ulangi kata sandi baru<input id="g_2" type="password" autocomplete="new-password"></label><p id="g_g" class="bad" role="alert"></p><div><button class="u">Simpan kata sandi</button></div></form>','');
  $('fsandi').onsubmit=async e=>{e.preventDefault();const a=$('g_1').value,g=$('g_g');g.textContent='';if(a.length<8){g.textContent='Kata sandi paling sedikit 8 huruf atau angka.';return}if(a!==$('g_2').value){g.textContent='Kedua kata sandi tidak sama.';return}
   const b=e.target.querySelector('button');b.disabled=true;const{error}=await sb.auth.updateUser({password:a}).catch(x=>({error:x}));if(error){g.textContent=error.code==='same_password'?'Pakai kata sandi yang berbeda dari sebelumnya.':error.code==='weak_password'?'Kata sandi terlalu mudah ditebak.':'Belum tersimpan. Coba keluar, masuk lagi, lalu ulangi.';b.disabled=false}else{tutup();pesan('Kata sandi diganti.')}}}});

/* ---------- laporan bulanan untuk semua anggota ---------- */
const NB=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],bulanNama=b=>NB[+b.slice(5)-1]+' '+b.slice(0,4),akhirBulan=b=>tambahHari(tambahBulan(b+'-01',1),-1);
/* hanya angka gabungan; jangan pernah menambahkan nama orang atau keterangan transaksi di sini */
function susunLaporan(b){const lama=P;P={dari:b+'-01',sampai:akhirBulan(b)};try{const A=P.sampai,s=saldo(A),pj=S.pinjaman.filter(p=>p.tgl<=A),ik=a=>a.aktif!==false&&(a.tgl||'')<=A;
 return{nama:st('nama'),pengurus:URUS.map(u=>[u[1],st(u[0])||'']),anggota:S.anggota.filter(a=>kop(a)&&ik(a)).length,peserta:S.anggota.filter(a=>!kop(a)&&ik(a)).length,peminjam:pj.filter(p=>stat(p,A).sisa>0).length,
 angka:{kas:(s[101]||0)+(s[102]||0)+(s[103]||0),simpanan:-(s[301]||0)-(s[302]||0)-(s[201]||0),pinjaman:s[110]||0,sosial:-(s[230]||0),kdd:-(s[231]||0),shu:laba(saldo(A,awalBuku(bukuTh(A))))},
 shuSah:S.transaksi.filter(t=>t.jenis==='shu'&&t.tgl>=P.dari&&t.tgl<=A).map(t=>({tahun:t.nb||t.tahun,tgl:t.tgl,bag:[...Object.keys(ALOK).filter(k=>t.pos[k]).map(k=>['r',ALOK[k][0]+' '+String(t.persen[k]).replace('.',',')+'%',t.pos[k]]),['t','Jumlah SHU '+(t.nb||t.tahun),t.total]]})),kas:L.kas().bag.slice(0,3),usaha:L.phu().bag,sosial:[dana('sosial').bag[0]],kdd:[dana('kdd').bag[0]],neraca:L.neraca().bag}}finally{P=lama}}
const kotak=a=>`<div class="fig">${a.map(x=>`<div><span class="mut">${x[0]}</span><div class="big">${x[1]}</div></div>`).join('')}</div>`;
function tampilLaporan(b,i,terbit){const K=['Uraian','Jumlah (Rp)'],bg=(t,x)=>`<section><h3>${t}</h3><div class="${x.length>1?'two':''}">${x.map(y=>tabel(K,y)).join('')}</div></section>`;
 return`<p class="mut">${num(i.anggota)} anggota koperasi, ${num(i.peserta)} peserta dana sosial, ${num(i.peminjam)} pinjaman berjalan.${terbit?' Diterbitkan '+tgl(iso(new Date(terbit)))+'.':''}</p>${kotak([['Kas akhir bulan',rp(i.angka.kas)],['Simpanan seluruh anggota',rp(i.angka.simpanan)],['Pinjaman beredar',rp(i.angka.pinjaman)],['Dana sosial',rp(i.angka.sosial)],['Dana Kadeudeuh',rp(i.angka.kdd)],['SHU tahun buku berjalan',rp(i.angka.shu)]])}
 ${bg('Arus kas '+bulanNama(b),i.kas)}<div class="two">${bg('Dana sosial',i.sosial)}${bg('Dana Kadeudeuh',i.kdd)}</div>${bg('Hasil usaha '+bulanNama(b),i.usaha)}${(i.shuSah||[]).map(x=>bg('Pembagian SHU '+esc(x.tahun)+', disahkan '+tgl(x.tgl),[x.bag])).join('')}${bg('Neraca akhir bulan',i.neraca)}<p class="mut">${i.pengurus.filter(x=>x[1]).map(x=>esc(x[0]+' '+x[1])).join(' · ')}</p>`}
async function muatLaporan(){const{data,error}=await sb.from('laporan').select('bulan,isi,terbit').order('bulan',{ascending:false});LP=error?{galat:error}:{isi:data};if(status!=='muat')render()}
const pilihBulan=()=>LP.isi.length>1?`<label style="max-width:260px">Bulan<select id="lpb">${LP.isi.map(x=>`<option value="${x.bulan}"${x.bulan===lpBuka?' selected':''}>${bulanNama(x.bulan)}</option>`).join('')}</select></label>`:'';
document.addEventListener('change',e=>{if(e.target.id==='lpb'){lpBuka=e.target.value;render()}});
function laporanAnggota(){if(!LP)return'<h2>Laporan bulanan</h2><p>Memuat laporan…</p>';if(LP.galat||!LP.isi.length)return'<h2>Laporan bulanan</h2>'+kosong('Belum ada laporan yang diterbitkan. Pengurus menerbitkannya setiap akhir bulan.');
 const x=LP.isi.find(y=>y.bulan===lpBuka)||LP.isi[0];lpBuka=x.bulan;return kepala('Laporan '+bulanNama(x.bulan),pilihBulan())+tampilLaporan(x.bulan,x.isi,x.terbit)}
/* bulan yang sudah berakhir dan punya catatan */
const bulanSelesai=()=>[...new Set(J.map(t=>t.tgl.slice(0,7)))].filter(b=>akhirBulan(b)<=kini()).sort().reverse();
function tampilTerbit(){if(lpBuka)return kepala('Pratinjau laporan '+bulanNama(lpBuka),`<button data-f="lpTutup">Kembali</button><button class="u" data-f="lpTerbit" data-a="${lpBuka}">Terbitkan ke anggota</button>`)+'<p class="mut">Seperti ini yang dilihat anggota. Nama dan keuangan perorangan tidak ikut.</p>'+tampilLaporan(lpBuka,susunLaporan(lpBuka));
 if(!LP)return'<h2>Laporan untuk anggota</h2><p>Memuat…</p>';if(LP.galat)return'<h2>Laporan untuk anggota</h2>'+kosong('Fitur ini belum aktif. Jalankan supabase/6-laporan-bulanan.sql di SQL Editor, lalu muat ulang halaman.');
 const t=Object.fromEntries(LP.isi.map(x=>[x.bulan,x]));return kepala('Laporan untuk anggota','')+`<p class="mut">Laporan bisa diterbitkan mulai hari terakhir bulan itu. Kalau catatan lama diperbaiki, terbitkan ulang supaya anggota melihat angka yang baru.</p>`+(bulanSelesai().length?`<table class="stack"><thead><tr><th>Bulan</th><th>Status</th><th></th></tr></thead><tbody>${bulanSelesai().map(b=>`<tr><td>${bulanNama(b)}</td><td>${t[b]?'Terbit '+tgl(iso(new Date(t[b].terbit))):'<span class="mut">Belum terbit</span>'}</td><td class="n"><button class="l" data-f="lpLihat" data-a="${b}">${t[b]?'Lihat atau perbarui':'Periksa dan terbitkan'}</button>${t[b]?`<button class="l x" data-f="lpTarik" data-a="${b}">Tarik</button>`:''}</td></tr>`).join('')}</tbody></table>`:kosong('Belum ada bulan yang selesai.'))}
Object.assign(X,{lpLihat(b){lpBuka=b;render();scrollTo(0,0)},lpTutup(){lpBuka='';render()},
 async lpTerbit(b,k){k.disabled=true;const{error}=await sb.from('laporan').upsert({bulan:b,isi:JSON.parse(JSON.stringify(susunLaporan(b))),terbit:new Date().toISOString()});if(error){pesan('Laporan belum terbit. Periksa koneksi lalu coba lagi.');k.disabled=false;return}lpBuka='';pesan('Laporan '+bulanNama(b)+' sudah bisa dilihat anggota.');muatLaporan()},
 async lpTarik(b){const{error}=await sb.from('laporan').delete().eq('bulan',b);pesan(error?'Laporan belum ditarik. Coba lagi.':'Laporan ditarik. Anggota tidak melihatnya lagi.');muatLaporan()}});

/* ---------- anggota: hanya data sendiri ---------- */
async function bukaAnggota(){boleh=false;window.PESAN_TAMU='Data pribadi di sini hanya terlihat oleh Anda dan pengurus. Kalau ada yang keliru, hubungi bendahara.';for(const k in V)delete V[k];V.beranda='Data saya';V.laporan='Laporan bulanan';view='beranda';T.beranda=tampilSaya;T.laporan=laporanAnggota;const ke=X.ke;X.ke=a=>{ke(a);if(a==='laporan')muatLaporan()};
 const ambil=async()=>{const{data,error}=await sb.rpc('data_saya');if(error)throw error;if(!data?.anggota){$('main').innerHTML='<div class="zone"><p>Data Anda belum ditemukan. Hubungi pengurus koperasi.</p></div>';return}
  S={anggota:[data.anggota],pinjaman:data.pinjaman,transaksi:data.transaksi,setelan:data.setelan};status='siap';render()};
 const coba=()=>ambil().catch(()=>{$('main').innerHTML='<div class="zone"><p>Data belum bisa dibuka. Periksa koneksi.</p><div><button class="u" id="ulang">Coba lagi</button></div></div>';$('ulang').onclick=coba});
 await coba();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dlg.open)ambil().catch(()=>{})})}
function tampilSaya(){const a=S.anggota[0],s=simpanan(a.id),pj=S.pinjaman.map(p=>[p,stat(p)]).sort((x,y)=>(y[1].sisa>0)-(x[1].sisa>0)||(x[0].tgl<y[0].tgl?1:-1)),jn=kop(a)?BULANAN:['sosial'];P={dari:kini().slice(0,4)+'-01-01',sampai:kini()};
 const rk=jn.map(k=>[k,L.rekap(k)]).map(([k,d])=>[k,d.kol,d.bag[0][0]]),bln=[...new Set(rk.flatMap(x=>x[1].slice(1,-2)))].sort((x,y)=>BLN.indexOf(x)-BLN.indexOf(y)),tg=jml(rk,x=>x[2]?.at(-1)),bs=pj.map(([p,x])=>x.sisa>0?Math.max(0,jml(x.jd,r=>r.jasa)-jml(x.by,t=>t.jasa)):0),telat=pj.some(x=>x[1].sisa>0&&x[1].telat),pk=kop(a)&&!s.pokok?st('pokok')||0:0;
 return`<h2>${esc(a.nama)}</h2><p class="mut">${kop(a)?'Anggota koperasi':'Peserta dana sosial, non-koperasi'}, nomor ${esc(a.no||'-')}</p>
 <div class="fig">${[...(kop(a)?[['Simpanan saya',tot3(s)]]:[['Iuran dana sosial saya',s.sosial]]),['Sisa pinjaman dan bunga',jml(pj,x=>x[1].sisa)+jml(bs,x=>x)],['Iuran belum dibayar',tg+num(pk)],['Status',telat||tg||pk?'Ada tunggakan':pj.some(x=>x[1].sisa>0&&!x[0].tenor&&!x[0].jt)?'Berjalan':'Lancar']].map(x=>`<div><span class="mut">${x[0]}</span><div class="big">${typeof x[1]==='number'?rp(x[1]):x[1]}</div></div>`).join('')}</div>
 ${pk?`<p class="bad">Uang pokok ${rp(pk)} belum tercatat dibayar.</p>`:''}
 ${jml(S.pinjaman,sisaProv)?`<p class="bad">Profisi pinjaman ${rp(jml(S.pinjaman,sisaProv))} belum dibayar.</p>`:''}
 <div class="two"><section><h3>Iuran ${kini().slice(0,4)}</h3>${bln.length?tabel(['Bulan',...jn.map(k=>({wajib:'Wajib',kdd:'Kadeudeuh',sosial:'Dana sosial'})[k])],bln.map(b=>['r',b,...rk.map(x=>{const i=x[1].indexOf(b);return i<0?'':x[2]?.[i+1]??''})])):kosong('Belum ada iuran tahun ini.')}</section>
 <section><h3>Total yang sudah dibayar</h3>${tabel(['Jenis','Jumlah (Rp)'],Object.keys(NS).filter(k=>s[k]||(kop(a)?k!=='sukarela':k==='sosial')).map(k=>['r',NS[k],s[k]]))}</section></div>
 <section><h3>Pinjaman saya</h3>${pj.length?`<table class="stack"><thead><tr><th>Dicairkan</th><th class="n">Pinjaman</th><th class="n">Sisa pokok</th><th class="n">Sisa bunga</th><th class="n">Angsuran berikutnya</th><th>Status</th><th></th></tr></thead><tbody>${pj.map(([p,x],i)=>`<tr><td>${tgl(p.tgl)}</td><td class="n">${rp(p.pokok)}</td><td class="n">${rp(x.sisa)}</td><td class="n">${rp(bs[i])}</td><td class="n">${x.sisa>0&&(x.next?.tgl||p.sisaKali===1)?rp(p.sisaKali===1?x.sisa+bs[i]:x.next.kum-x.bayar+x.next.jasa):'–'}</td><td>${x.sisa<=0?'<span class="mut">Lunas</span>':x.telat?`<span class="bad">Terlambat ${x.telat} angsuran</span>`:x.next?.tgl?'Jatuh tempo '+tgl(x.next.tgl):p.sisaKali===1?'Tinggal 1 angsuran':'Berjalan'}${sisaProv(p)?`<br><span class="bad">Profisi ${rp(sisaProv(p))}</span>`:''}</td><td class="n">${aksi('lihatPinjaman','Lihat rincian','l',p.id)}</td></tr>`).join('')}</tbody></table>`:kosong('Tidak ada pinjaman.')}</section>
 ${S.transaksi.filter(t=>t.jenis==='shu'&&t.rincian?.[0]?.d).sort((x,y)=>x.tahun<y.tahun?1:-1).map(t=>{const x=t.rincian[0];return`<section><h3>SHU saya ${esc(x.d.nb||t.tahun)}</h3><p class="mut">Disahkan di rapat anggota ${tgl(t.tgl)}${x.d.ba?', berita acara '+esc(x.d.ba):''}. Hanya Anda dan pengurus yang bisa melihat rincian ini.</p><p class="big">${rp(x.modal+x.usaha)}</p>${hitungSHU(x,t.tahun,'saya')}</section>`}).join('')}
 <section><h3>Mutasi</h3>${mutasi(a.id)}</section>`}

sb?.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'&&jalan)location.reload()});
siap?masuk().catch(depan):depan();
}
