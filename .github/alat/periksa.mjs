// Mencari isi yang tidak semestinya di folder docs dan di web yang sedang tayang.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const D='docs',WEB=process.env.WEB,masalah=[];
const berkas=fs.readdirSync(D,{recursive:true}).filter(f=>fs.statSync(path.join(D,f)).isFile()).map(f=>f.split(path.sep).join('/')).sort();
const IZIN=new Set(['.nojekyll','aplikasi.js','bayar.js','gaya.css','ikon-180.png','ikon-192.png','ikon-512.png','ikon-maskable-512.png','index.html','konfigurasi.js','manifest.webmanifest','masuk.js','pasang.js','pinjam.js','pratinjau-tautan.jpg','sw.js','versi.js','vendor/plus-jakarta-sans.woff2','vendor/supabase-2.120.0.js','vendor/xlsx-0.18.5.full.min.js']);
const VENDOR={'vendor/supabase-2.120.0.js':'41d8bb734a812c41b876a55beb410fe817b5f3910effa2c0cae5199efdd1e474','vendor/xlsx-0.18.5.full.min.js':'c9506197caf809a075b6dee1da0d36fb19da7158ffe8a88e7b0c96c5d8623c99'};
const HOST=new Set(['ruslanudin.github.io','pyhafbigvcccnxcctyio.supabase.co','wa.me','t.me','www.w3.org','abcdefgh.supabase.co']);
const JUDOL=/\b(slot|gacor|judi|togel|maxwin|scatter|pragmatic|sbobet|casino|kasino|poker|rtp|jackpot|deposit pulsa|bandar|taruhan)\b/i;
const sha=b=>createHash('sha256').update(b).digest('hex');
for(const f of berkas){const b=fs.readFileSync(path.join(D,f));if(!IZIN.has(f))masalah.push('Berkas tidak dikenal: '+f);if(VENDOR[f]&&sha(b)!==VENDOR[f])masalah.push('Pustaka berubah: '+f);
 if(!/\.(js|html|css|webmanifest)$/.test(f)||f.startsWith('vendor/'))continue;const t=b.toString();
 const j=t.match(JUDOL);if(j)masalah.push(f+': kata mencurigakan "'+j[0]+'"');
 for(const m of t.matchAll(/(?:https?|wss?):\/\/([a-z0-9.-]+)/gi))if(!HOST.has(m[1].toLowerCase()))masalah.push(f+': alamat luar '+m[1]);
 if(/\beval\(|new Function|document\.write\(|atob\(|fromCharCode/.test(t))masalah.push(f+': kode tersembunyi');
 if(/sb_secret_|eyJhbGci|service_role/.test(t))masalah.push(f+': kunci rahasia');}
for(const f of IZIN)if(!berkas.includes(f))masalah.push('Berkas hilang: '+f);
const html=fs.readFileSync(D+'/index.html','utf8');if(!/script-src 'self';/.test(html)||!/connect-src 'self' https:\/\/pyhafbigvcccnxcctyio/.test(html))masalah.push('Pelindung halaman (CSP) berubah');
if(/<script(?![^>]*\bsrc=)/i.test(html)||/<iframe|http-equiv="refresh"/i.test(html))masalah.push('index.html berisi skrip atau pengalihan');
if(WEB)for(const f of berkas.filter(f=>f!=='.nojekyll')){const r=await fetch(WEB+f+'?periksa='+Date.now(),{redirect:'manual'});if(!r.ok){masalah.push(f+' di web: status '+r.status);continue}if(sha(Buffer.from(await r.arrayBuffer()))!==sha(fs.readFileSync(path.join(D,f))))masalah.push(f+' di web berbeda dengan di GitHub')}
if(masalah.length){console.error('PERLU DIPERIKSA:\n- '+masalah.join('\n- '));process.exit(1)}console.log('Aman: '+berkas.length+' berkas diperiksa'+(WEB?', web sama dengan GitHub':''));
