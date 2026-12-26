// Membuat, mengganti kata sandi, dan mencabut akun login anggota. Hanya pengurus yang bisa memanggilnya.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// Harus sama dengan "domain" di docs/konfigurasi.js. Alamat ini tidak pernah dikirimi email.
const DOMAIN = "anggota.karyabersama.internal";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const jawab = (isi: unknown, status = 200) =>
  new Response(JSON.stringify(isi), { status, headers: { ...cors, "Content-Type": "application/json" } });

function kunciRahasia(): string {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (k.default) return k.default;
  } catch { /* pakai kunci lama */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

function sandiAcak(): string {
  const huruf = "abcdefghjkmnpqrstuvwxyz23456789"; // tanpa i, l, o, 0, 1 supaya tidak tertukar
  let s = "";
  while (s.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(20))) {
      if (b < 248 && s.length < 10) s += huruf[b % 31];
    }
  }
  return s;
}

// Tingkat login di dalam token. Tokennya sudah diperiksa getUser sebelum ini dipakai.
function tingkat(token: string): string {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal ?? "";
  } catch {
    return "";
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, kunciRahasia(), { auth: { persistSession: false, autoRefreshToken: false } });
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(token);
    if (!user) return jawab({ galat: "Silakan masuk lagi." }, 401);
    const { data: saya } = await sb.from("akun").select("peran").eq("user_id", user.id).maybeSingle();
    if (saya?.peran !== "pengurus") return jawab({ galat: "Hanya pengurus yang bisa mengelola akun." }, 403);
    if (tingkat(token) !== "aal2") return jawab({ galat: "Keluar, lalu masuk lagi dengan kode dari aplikasi Authenticator." }, 403);

    const { aksi, ids } = await req.json();
    if (!["buat", "reset", "cabut"].includes(aksi) || !Array.isArray(ids) || !ids.length || ids.length > 20 || ids.some((i) => typeof i !== "string")) {
      return jawab({ galat: "Permintaan tidak dikenali." }, 400);
    }
    const { data: orang, error: g1 } = await sb.from("data").select("id, isi").eq("kol", "anggota").in("id", ids);
    const { data: akun, error: g2 } = await sb.from("akun").select("user_id, anggota_id, peran, login").in("anggota_id", ids);
    if (g1 || g2) throw g1 ?? g2;

    const hasil = [];
    for (const id of ids) {
      const a = orang!.find((o) => o.id === id)?.isi, k = akun!.find((o) => o.anggota_id === id);
      const lapor = (x: Record<string, unknown>) => hasil.push({ id, nama: a?.nama ?? id, ...x });
      if (k?.peran === "pengurus") { lapor({ galat: "Akun pengurus diatur lewat Supabase." }); continue; }
      if (aksi === "buat") {
        const login = String(a?.no ?? "").trim().toLowerCase();
        if (k) { lapor({ galat: "Sudah punya akun." }); continue; }
        if (!/^[a-z0-9-]{1,30}$/.test(login)) { lapor({ galat: "Nomor anggota kosong atau memakai tanda baca." }); continue; }
        const sandi = sandiAcak();
        const { data: baru, error } = await sb.auth.admin.createUser({ email: `${login}@${DOMAIN}`, password: sandi, email_confirm: true });
        if (error || !baru.user) { lapor({ galat: "Akun gagal dibuat: " + (error?.message ?? "tidak diketahui") }); continue; }
        const { error: g } = await sb.from("akun").insert({ user_id: baru.user.id, anggota_id: id, peran: "anggota", login });
        if (g) { await sb.auth.admin.deleteUser(baru.user.id); lapor({ galat: "Akun gagal disambungkan ke data anggota." }); continue; }
        lapor({ login, sandi });
      } else if (!k) lapor({ galat: "Belum punya akun." });
      else if (aksi === "reset") {
        const sandi = sandiAcak();
        const { error } = await sb.auth.admin.updateUserById(k.user_id, { password: sandi });
        lapor(error ? { galat: error.message } : { login: k.login, sandi });
      } else {
        const { error } = await sb.auth.admin.deleteUser(k.user_id);
        lapor(error ? { galat: error.message } : { dicabut: true });
      }
    }
    return jawab({ hasil });
  } catch (e) {
    console.error(e);
    return jawab({ galat: "Akun belum bisa diproses. Coba lagi." }, 500);
  }
});
