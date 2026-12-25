/* Login, sambungan ke Supabase, tampilan anggota, dan pengelolaan akun.
   Pembatasan akses yang sebenarnya ada di database (supabase/1-skema.sql), bukan di berkas ini. */
{
const K=window.KONFIG||{},siap=/^https:\/\//.test(K.url||'')&&!/ISI/.test(K.kunci||'ISI');
const sb=siap?window.supabase.createClient(K.url,K.kunci):null;
let saya=null,jalan=false,AK=[],HASIL=[];

/* ---------- halaman masuk ---------- */
function halamanMasuk(ket=''){
 $('nav').innerHTML='';$('akunku').innerHTML='';$('info').innerHTML='';$('judul').textContent='Koperasi Karya Bersama';$('sub').textContent='Simpanan, pinjaman, dan laporan keuangan';$('urus').textContent='';
 $('main').innerHTML=siap?`<form id="fmasuk" class="zone masuk"><h2>Masuk</h2><label>Nomor anggota atau email pengurus<input id="m_login" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Kata sandi<input id="m_sandi" type="password" autocomplete="current-password" required></label><p id="m_galat" class="bad" role="alert">${esc(ket)}</p><button class="u">Masuk</button><p class="mut">Belum punya akun atau lupa kata sandi? Hubungi pengurus koperasi.</p></form>`
 :`<div class="zone"><h2>Aplikasi belum disambungkan</h2><p>Isi alamat proyek dan kunci publishable di berkas konfigurasi.js, seperti petunjuk di PETUNJUK.md.</p><div><button class="u" id="cobaContoh">Lihat dengan data contoh</button></div></div>`;
 if(!siap){$('cobaContoh').onclick=()=>{status='nihil';mulai();X.demo()};return}
 $('fmasuk').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button'),g=$('m_galat'),l=val('m_login').toLowerCase();g.textContent='';
  if(!l||!$('m_sandi').value){g.textContent='Isi nomor anggota dan kata sandi.';return}
  b.disabled=true;const{error}=await sb.auth.signInWithPassword({email:l.includes('@')?l:l+'@'+K.domain,password:$('m_sandi').value}).catch(x=>({error:x}));
  if(error){g.textContent=error.code==='invalid_credentials'?'Nomor anggota atau kata sandi salah.':error.status===429?'Terlalu banyak percobaan. Tunggu beberapa menit.':'Belum bisa masuk. Periksa koneksi lalu coba lagi.';b.disabled=false}
  else masuk()}}

async function masuk(){if(jalan)return;const{data:{session}}=await sb.auth.getSession();if(!session)return halamanMasuk();
 $('main').innerHTML='<p>Memuat data…</p>';
 const{data,error}=await sb.from('akun').select('peran,anggota_id,login').eq('user_id',session.user.id).maybeSingle();
 if(error){$('main').innerHTML='<div class="zone"><p>Data belum bisa dibuka. Periksa koneksi.</p><div><button class="u" id="ulang">Coba lagi</button></div></div>';$('ulang').onclick=masuk;return}
 if(!data){await sb.auth.signOut();return halamanMasuk('Akun ini belum disambungkan ke data koperasi. Hubungi pengurus.')}
 saya=data;jalan=true;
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
 const s=V.setelan;delete V.setelan;V.akun='Akun anggota';V.setelan=s;T.akun=tampilAkun;const ke=X.ke;X.ke=a=>{ke(a);if(a==='akun')muatAkun()};
 mulai();
 let j;sb.channel('data-koperasi').on('postgres_changes',{event:'*',schema:'public',table:'data'},()=>{clearTimeout(j);j=setTimeout(muatDiam,400)}).subscribe();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&jalan)muatDiam()})}

/* ---------- pengurus: akun anggota ---------- */
async function muatAkun(){const{data,error}=await sb.from('akun').select('anggota_id,peran,login');if(error)return pesan('Daftar akun belum bisa dibuka.');AK=data;if(view==='akun')render()}
function tampilAkun(){const punya=Object.fromEntries(AK.map(a=>[a.anggota_id,a])),o=[...S.anggota].filter(a=>a.aktif!==false||punya[a.id]).sort((a,b)=>a.nama.localeCompare(b.nama)),blm=o.filter(a=>!punya[a.id]);
 return kepala('Akun anggota',blm.length?`<button class="u" data-f="buatSemua">Buat akun untuk ${blm.length} orang</button>`:'')+`<p class="mut">Anggota masuk dengan nomor anggota dan kata sandi, lalu hanya melihat simpanan, iuran, dan pinjamannya sendiri.</p>`+
 (HASIL.length?`<section class="zone"><h3>Kata sandi baru</h3><p>Catat atau unduh sekarang. Kata sandi ini tidak bisa ditampilkan lagi.</p><table><thead><tr><th>Nama</th><th>Nomor</th><th>Kata sandi</th></tr></thead><tbody>${HASIL.map(h=>`<tr><td>${esc(h.nama)}</td><td>${esc(h.login||'')}</td><td>${h.galat?`<span class="bad">${esc(h.galat)}</span>`:`<code>${esc(h.sandi)}</code>`}</td></tr>`).join('')}</tbody></table><div class="row"><button class="u" data-f="unduhSandi">Unduh daftar</button><button data-f="tutupSandi">Sudah dicatat</button></div></section>`:'')+
 `<table class="stack"><thead><tr><th>Nama</th><th>Nomor</th><th>Akun</th><th></th></tr></thead><tbody>${o.map(a=>{const k=punya[a.id];return`<tr><td>${esc(a.nama)}</td><td>${esc(k?.login||a.no)}</td><td>${k?k.peran==='pengurus'?'Pengurus':'Aktif':'<span class="mut">Belum ada</span>'}</td><td class="n">${!k?`<button class="l" data-f="buatAkun" data-a="${esc(a.id)}">Buat akun</button>`:k.peran==='pengurus'?'':`<button class="l" data-f="resetAkun" data-a="${esc(a.id)}">Ganti kata sandi</button><button class="l x" data-f="cabutAkun" data-a="${esc(a.id)}">Cabut</button>`}</td></tr>`}).join('')}</tbody></table>`}
async function kelola(aksi,ids,b){if(b)b.disabled=true;const h=[];try{for(let i=0;i<ids.length;i+=10){if(ids.length>10)pesan('Memproses '+Math.min(i+10,ids.length)+' dari '+ids.length+' akun.');
  const{data,error}=await sb.functions.invoke('kelola-akun',{body:{aksi,ids:ids.slice(i,i+10)}});if(error)throw error;h.push(...data.hasil)}}
 catch{pesan('Sebagian atau semua akun belum diproses. Pastikan fungsi kelola-akun sudah dipasang, lalu coba lagi.')}
 if(aksi==='cabut'){if(h[0]?.dicabut)pesan('Akun dicabut.');else if(h[0]?.galat)pesan(h[0].galat)}else HASIL=[...h,...HASIL];if(b)b.disabled=false;await muatAkun();if(h.length&&aksi!=='cabut')scrollTo(0,0)}
Object.assign(X,{buatAkun:(a,b)=>kelola('buat',[a],b),resetAkun:(a,b)=>kelola('reset',[a],b),
 cabutAkun(a){rincian('Cabut akun '+nm(a),'<p>Orang ini tidak bisa masuk lagi. Catatan simpanan dan pinjamannya tetap ada.</p>',`<button class="x" data-f="cabutYa" data-a="${esc(a)}">Cabut akun</button>`)},
 cabutYa(a){tutup();kelola('cabut',[a])},
 buatSemua(_,b){const p=new Set(AK.map(a=>a.anggota_id));kelola('buat',S.anggota.filter(a=>a.aktif!==false&&!p.has(a.id)).map(a=>a.id),b)},
 unduhSandi(){const c=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';unduh({filename:'Akun anggota koperasi.csv',data:'\ufeffNama;Nomor anggota;Kata sandi\r\n'+HASIL.filter(h=>h.sandi).map(h=>[h.nama,h.login,h.sandi].map(c).join(';')).join('\r\n')})},
 tutupSandi(){HASIL=[];render()},
 async keluarAkun(){await sb.auth.signOut({scope:'local'}).catch(()=>{});location.reload()},
 gantiSandi(){rincian('Ganti kata sandi','<form id="fsandi" class="bd" style="padding:0"><label>Kata sandi baru<input id="g_1" type="password" autocomplete="new-password" minlength="8"><small>Paling sedikit 8 huruf atau angka.</small></label><label>Ulangi kata sandi baru<input id="g_2" type="password" autocomplete="new-password"></label><p id="g_g" class="bad" role="alert"></p><div><button class="u">Simpan kata sandi</button></div></form>','');
  $('fsandi').onsubmit=async e=>{e.preventDefault();const a=$('g_1').value,g=$('g_g');g.textContent='';if(a.length<8){g.textContent='Kata sandi paling sedikit 8 huruf atau angka.';return}if(a!==$('g_2').value){g.textContent='Kedua kata sandi tidak sama.';return}
   const b=e.target.querySelector('button');b.disabled=true;const{error}=await sb.auth.updateUser({password:a}).catch(x=>({error:x}));if(error){g.textContent=error.code==='same_password'?'Pakai kata sandi yang berbeda dari sebelumnya.':error.code==='weak_password'?'Kata sandi terlalu mudah ditebak.':'Belum tersimpan. Coba keluar, masuk lagi, lalu ulangi.';b.disabled=false}else{tutup();pesan('Kata sandi diganti.')}}}});

/* ---------- anggota: hanya data sendiri ---------- */
async function bukaAnggota(){boleh=false;window.PESAN_TAMU='Ini data Anda sendiri. Kalau ada yang keliru, hubungi bendahara.';for(const k in V)delete V[k];V.beranda='Data saya';view='beranda';T.beranda=tampilSaya;
 const ambil=async()=>{const{data,error}=await sb.rpc('data_saya');if(error)throw error;if(!data?.anggota){$('main').innerHTML='<div class="zone"><p>Data Anda belum ditemukan. Hubungi pengurus koperasi.</p></div>';return}
  S={anggota:[data.anggota],pinjaman:data.pinjaman,transaksi:data.transaksi,setelan:data.setelan};status='siap';render()};
 const coba=()=>ambil().catch(()=>{$('main').innerHTML='<div class="zone"><p>Data belum bisa dibuka. Periksa koneksi.</p><div><button class="u" id="ulang">Coba lagi</button></div></div>';$('ulang').onclick=coba});
 await coba();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dlg.open)ambil().catch(()=>{})})}
function tampilSaya(){const a=S.anggota[0],s=simpanan(a.id),pj=S.pinjaman.map(p=>[p,stat(p)]).sort((x,y)=>(y[1].sisa>0)-(x[1].sisa>0)||(x[0].tgl<y[0].tgl?1:-1)),jn=kop(a)?BULANAN:['sosial'];P={dari:kini().slice(0,4)+'-01-01',sampai:kini()};
 const rk=jn.map(k=>[k,L.rekap(k)]).map(([k,d])=>[k,d.kol,d.bag[0][0]]),bln=[...new Set(rk.flatMap(x=>x[1].slice(1,-2)))].sort((x,y)=>BLN.indexOf(x)-BLN.indexOf(y)),tg=jml(rk,x=>x[2]?.at(-1)),pk=kop(a)&&!s.pokok?st('pokok')||0:0;
 return`<h2>${esc(a.nama)}</h2><p class="mut">${kop(a)?'Anggota koperasi':'Peserta dana sosial, non-koperasi'}, nomor ${esc(a.no||'-')}</p>
 <div class="fig">${[...(kop(a)?[['Simpanan saya',tot3(s)]]:[['Iuran dana sosial saya',s.sosial]]),['Sisa pokok pinjaman',jml(pj,x=>x[1].sisa)],['Iuran belum dibayar',tg+num(pk)]].map(x=>`<div><span class="mut">${x[0]}</span><div class="big">${rp(x[1])}</div></div>`).join('')}</div>
 ${pk?`<p class="bad">Uang pokok ${rp(pk)} belum tercatat dibayar.</p>`:''}
 <div class="two"><section><h3>Iuran ${kini().slice(0,4)}</h3>${bln.length?tabel(['Bulan',...jn.map(k=>({wajib:'Wajib',kdd:'Kadeudeuh',sosial:'Dana sosial'})[k])],bln.map(b=>['r',b,...rk.map(x=>{const i=x[1].indexOf(b);return i<0?'':x[2]?.[i+1]??''})])):kosong('Belum ada iuran tahun ini.')}</section>
 <section><h3>Total yang sudah dibayar</h3>${tabel(['Jenis','Jumlah (Rp)'],Object.keys(NS).filter(k=>s[k]||(kop(a)?k!=='sukarela':k==='sosial')).map(k=>['r',NS[k],s[k]]))}</section></div>
 <section><h3>Pinjaman saya</h3>${pj.length?`<table class="stack"><thead><tr><th>Dicairkan</th><th class="n">Pinjaman</th><th class="n">Sisa pokok</th><th>Status</th><th></th></tr></thead><tbody>${pj.map(([p,x])=>`<tr><td>${tgl(p.tgl)}</td><td class="n">${rp(p.pokok)}</td><td class="n">${rp(x.sisa)}</td><td>${x.sisa<=0?'<span class="mut">Lunas</span>':x.telat?`<span class="bad">Terlambat ${x.telat} angsuran</span>`:x.next?.tgl?'Jatuh tempo '+tgl(x.next.tgl):'Berjalan'}</td><td class="n">${aksi('lihatPinjaman','Lihat rincian','l',p.id)}</td></tr>`).join('')}</tbody></table>`:kosong('Tidak ada pinjaman.')}</section>
 <section><h3>Mutasi</h3>${mutasi(a.id)}</section>`}

sb?.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'&&jalan)location.reload()});
siap?masuk().catch(()=>halamanMasuk('Belum bisa tersambung. Periksa koneksi.')):halamanMasuk();
}
