# 01 — Setup Fork & Fix Supabase Auth/RLS

- **Commit:** `310d34f` (`fix: supabase schema RLS comment & pass auth session token`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menyiapkan fork repositori `lan090/system-pos`, mengonfigurasi lingkungan lokal (`.env.local` + Supabase baru), dan memperbaiki 2 kendala awal agar login serta operasi database langsung berjalan tanpa error RLS.

---

## 2. Masalah yang Ditemukan
1. **Error `42501: must be owner of table objects`** saat menjalankan `supabase/schema.sql` di Supabase SQL Editor karena baris `ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;` (tabel sistem `storage.objects` pada managed Supabase sudah mengaktifkan RLS secara default).
2. **Error `401` RLS (`new row violates row-level security policy`)** saat menambah layanan atau membaca tabel tertentu setelah login:
   - Edge Function `authenticate` hanya mengembalikan `access_token` (tanpa `refresh_token`).
   - `useAuth.ts` hanya menyimpan token ke `localStorage` dan `IndexedDB` (untuk `syncEngine.js`), tetapi tidak memanggil `supabase.auth.setSession(...)` pada client `supabase`. Akibatnya query langsung dianggap `anon`.

---

## 3. File yang Diubah & Cara Perbaikannya
1. **`supabase/schema.sql` (baris 456–458):** Mengomentari `ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;` dengan catatan penjelasan untuk managed Supabase.
2. **`supabase/functions/authenticate/index.ts` (baris 118–124):** Menambahkan `refresh_token: authData.session.refresh_token` pada JSON response login terminal.
3. **`src/hooks/useAuth.ts` (baris 116–125 & 246–275):** Memanggil `supabase.auth.setSession({ access_token, refresh_token })` baik saat login (`handleLogin`) maupun saat restore sesi di awal (`validateSession`), serta menyimpan `refresh_token` di sesi terenkripsi.

---

## 4. Hasil Pengujian di Lokal
- `npx tsc --noEmit` lulus (**0 error**).
- Edge Function `authenticate` berhasil di-deploy ke proyek Supabase (`tpnvchghrziwdkfaigvv`).
- `.env.local` terverifikasi aman ter-ignore oleh `.gitignore:7` (`.env*`).

---

## 5. Catatan / Kendala
- Sebelum commit ini, terdapat juga commit dokumentasi `b7ac843` (`docs: add barbershop POS analysis`) yang menyimpan hasil analisis awal di `docs/analysis/`.
