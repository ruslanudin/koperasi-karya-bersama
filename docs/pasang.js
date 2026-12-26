/* Pemasangan sebagai aplikasi di HP dan pemberitahuan versi baru. */
(()=>{
const el=document.getElementById('pasang'),bar=document.getElementById('versi'),V0=window.VERSI||{no:'',baru:[]};
const amb=k=>{try{return localStorage.getItem(k)}catch{return null}},sim=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const aman=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- pasang ---------- */
const terpasang=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),hp=matchMedia('(pointer: coarse)').matches;
const HARI=864e5,ditunda=()=>Date.now()-(+amb('pasang-nanti')||0)<30*HARI;
const G={bagikan:'<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>',tambah:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',titik:'<circle cx="12" cy="5" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="12" cy="19" r="1.500"/>',cek:'<path d="M5 12l5 5 9-10"/>'};
const gb=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${G[k]}</svg>`;
let ajakan=null;const dl=document.createElement('dialog');dl.className='ps';dl.setAttribute('aria-labelledby','ps_j');document.body.append(dl);
const cara=()=>ios?[['bagikan','Tekan tombol <b>Bagikan</b> di Safari'],['tambah','Pilih <b>Tambah ke Layar Utama</b>'],['cek','Tekan <b>Tambah</b>']]:[['titik','Tekan <b>titik tiga</b> di kanan atas Chrome'],['tambah','Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>'],['cek','Tekan <b>Instal</b>']];
function isiLembar(){dl.innerHTML=`<div class="ps_at"><img src="ikon-192.png" alt="" width="76" height="76"><h2 id="ps_j">Koperasi di layar HP Anda</h2><p>Pasang sekali, lalu buka langsung dari ikonnya.</p></div><div class="ps_is">${ajakan?`<ul>${['Cek simpanan, iuran, dan pinjaman','Tidak perlu mengetik alamat web','Ringan, tanpa Play Store'].map(x=>`<li>${gb('cek')}<span>${x}</span></li>`).join('')}</ul><button class="u" id="ps_go">Pasang sekarang</button>`:`<ol>${cara().map(x=>`<li>${gb(x[0])}<span>${x[1]}</span></li>`).join('')}</ol>`}<button id="ps_tu">${ajakan?'Nanti saja':'Mengerti'}</button></div>`;
 dl.querySelector('#ps_tu').onclick=()=>dl.close();const g=dl.querySelector('#ps_go');if(g)g.onclick=pasang}
async function pasang(){const a=ajakan;if(!a)return bukaLembar();ajakan=null;if(dl.open)dl.close();el.hidden=true;a.prompt();const{outcome}=await a.userChoice;if(outcome==='accepted')sim('terpasang','1');else sim('pasang-nanti',Date.now())}
function bukaLembar(){isiLembar();if(!dl.open)dl.showModal()}
dl.addEventListener('close',()=>{if(!terpasang()&&amb('terpasang')!=='1')baris()});
function baris(){if(terpasang()||ditunda()||!(ajakan||hp))return;el.innerHTML='<div><p><b>Pasang aplikasi koperasi di layar utama</b></p><div class="row"><button class="u" id="ps_ya">Pasang</button><button id="ps_no">Nanti saja</button></div></div>';el.hidden=false;
 document.getElementById('ps_ya').onclick=pasang;document.getElementById('ps_no').onclick=()=>{sim('pasang-nanti',Date.now());el.hidden=true}}
/* lembar besar hanya sekali, saat pertama dibuka di HP, dan tidak memotong orang yang sedang masuk atau mendaftar */
function sapa(){if(terpasang()||amb('terpasang')==='1')return;if(!hp||amb('pasang-sapa')||/^#(masuk|daftar)/.test(location.hash)||document.querySelector('dialog[open]'))return baris();sim('pasang-sapa','1');bukaLembar()}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ajakan=e;sim('terpasang','0');if(dl.open)isiLembar();else if(siapSapa)sapa()});
addEventListener('appinstalled',()=>{ajakan=null;sim('terpasang','1');el.hidden=true;if(dl.open)dl.close()});
let siapSapa=false;setTimeout(()=>{siapSapa=true;sapa()},1800);
document.addEventListener('click',e=>{if(e.target.closest('#ps_buka'))ajakan?pasang():bukaLembar()});

/* ---------- versi baru ---------- */
function kabar(judul,isi,tombol,f){bar.innerHTML=`<div><div><b>${judul}</b>${isi.length?`<ul>${isi.map(x=>`<li>${aman(x)}</li>`).join('')}</ul>`:''}</div><div class="row"><button class="u" id="vs_ya">${tombol}</button>${f?'<button id="vs_no">Nanti</button>':''}</div></div>`;bar.hidden=false;
 document.getElementById('vs_ya').onclick=()=>{bar.hidden=true;f?.()};if(f)document.getElementById('vs_no').onclick=()=>{bar.hidden=true}}
let kabarNo='',cekAkhir=Date.now();
async function cekVersi(){if(!V0.no||document.hidden)return;cekAkhir=Date.now();try{const r=await fetch('versi.js',{cache:'no-store'});if(!r.ok)return;const t=await r.text(),no=t.match(/no:'([^']+)'/)?.[1];if(!no||no===V0.no||no===kabarNo)return;kabarNo=no;
  kabar('Versi baru aplikasi tersedia',[...(t.match(/baru:\[(.*)\]/)?.[1]||'').matchAll(/'([^']+)'/g)].map(x=>x[1]),'Perbarui sekarang',()=>location.reload())}catch{}}
const lama=amb('versi');if(V0.no){if(lama&&lama!==V0.no)kabar('Aplikasi sudah diperbarui',V0.baru,'Mengerti');sim('versi',V0.no)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-cekAkhir>6e4)cekVersi()});setInterval(cekVersi,18e5);addEventListener('online',cekVersi);window.cekVersi=cekVersi;

if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{}));
})();
