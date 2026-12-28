# 08 — Laporan Komisi Kapster + Ekspor CSV, Redesign Dashboard 4-Card & Penyeragaman Tabel

- **Commit:** `5447365` (`feat: add kapster commission report with CSV export and redesign dashboard & history tables`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menambahkan fitur **Rekap Komisi Kapster + Unduh CSV** di Dashboard Owner agar owner dapat langsung menghitung bagi hasil kapster berdasarkan transaksi lunas (`transaction_items.therapist_id`), sekaligus merapikan tampilan **Dashboard Owner** menjadi layout Bento 4-card yang lebih bersih dan menyeragamkan desain tabel **Rekap Komisi Kapster** & **Riwayat Transaksi**.

---

## 2. Yang Diubah

1. **Laporan Komisi Kapster + Ekspor CSV (`src/components/KapsterCommissionCard.tsx`, `src/App.tsx`):**
   - Mengagregasi data transaksi lunas non-void (`status = 'Done'`, `voided_at IS NULL`) beserta `transaction_items` (`therapist_id`, `price_at_sale`, `quantity`) dari Supabase secara otomatis (di-chunk per 150 ID transaksi + auto-refresh pada event `global-sync-complete`).
   - Filter periode berbasis WIB (`Asia/Jakarta`): **Hari Ini**, **7 Hari**, **Bulan Ini** *(default)*, dan **Semua**, lengkap dengan badge jumlah transaksi di tiap tab.
   - Input persentase komisi (`0–100%`, default `40%`) yang otomatis tersimpan di `localStorage` (`fenina_kapster_commission_rate`).
   - Menampilkan kolom **Kapster** (bisa diurutkan naik/turun), **Status** (pill bertitik), **Kontribusi Omset** (progress bar horizontal + persentase), **Total Omset · Rate**, **Jumlah Layanan**, dan **Estimasi Komisi**. Item transaksi lama tanpa pilihan kapster tetap tampil di baris **"Belum Ditentukan"** (`0%` komisi) agar total omset rekonsiliasi 100%.
   - Tombol **Unduh CSV** menghasilkan file UTF-8 BOM (`komisi-kapster-fenina-<periode>-<YYYY-MM-DD>.csv`) siap buka di Microsoft Excel / Google Sheets lengkap dengan baris `TOTAL`.
   - Meneruskan prop `therapists` dan `isAuthReady` dari `App.tsx` ke `DashboardView.tsx`.
2. **Redesign Dashboard Owner Bento 4-Card (`src/components/DashboardView.tsx`):**
   - Menjadikan baris KPI simetris **4 kartu** (`Pendapatan Hari Ini`, kartu gelap sorotan **Total Transaksi**, `Rata-rata Nota`, dan `Shift Aktif`).
   - Metrik ke-5 (**Antrean Sync**) dipromosikan menjadi **pill status interaktif di kanan header** (`Sync Sehat · 0 Antrean`, bisa diklik untuk trigger sync saat ada antrean) sejajar dengan pill tanggal, serta tetap tampil lengkap di kartu operasional bawah sehingga tidak ada informasi yang hilang.
   - Baris tengah (`5 : 7`): **Metode Pembayaran** dengan **semi-circle gauge arc** + breakdown `Tunai / QRIS / Transfer Bank` & total member, berdampingan dengan **Aktivitas Pendapatan** bergaya combo soft Ivory bars + kurva halus hitam (`#000000`) dan tooltip puncak otomatis.
   - Baris bawah (`5 : 7`): daftar **Layanan Terfavorit** bernomor (`#1`–`#4`) berdampingan dengan kartu gelap **Operasional Hari Ini** (`#000000`) berisi ringkasan **Shift Kasir + tombol Tutup Shift**, **Reservasi & Janji Temu**, dan **Queue Sync Health**.
3. **Penyeragaman Desain Tabel (`src/components/TransactionHistoryView.tsx`, `src/components/KapsterCommissionCard.tsx`):**
   - Menyatukan **Riwayat Transaksi** ke dalam 1 kartu putih bersih (`rounded-3xl`) tanpa 3 kotak KPI terpisah di atas.
   - Menata toolbar pencarian, filter tanggal, dan tombol aksi tepat di bawah judul & deskripsi dalam satu baris penuh agar tidak patah pada layar tablet.
   - Menyeragamkan baris filter status dengan badge jumlah, ringkasan inline beraksen Ivory `#E6E2D3`, header tabel putih bersih, badge status bertitik, dan footer **Baris per halaman** + navigasi `Prev / Next`.

---

## 3. File Terdampak
- `src/components/KapsterCommissionCard.tsx` *(baru)*
- `src/components/DashboardView.tsx`
- `src/components/TransactionHistoryView.tsx`
- `src/App.tsx`

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus **0 error**.
- Terverifikasi di browser (`http://localhost:3000/`):
  - Dashboard tampil rapi 4 KPI card sejajar, pill `Sync Sehat` di header, semi-circle gauge Metode Pembayaran, grafik combo Aktivitas Pendapatan, dan dark card Operasional Hari Ini.
  - Rekap Komisi Kapster menghitung omset & komisi sesuai rate yang diubah, filter periode WIB bekerja, dan file CSV terunduh rapi.
  - Riwayat Transaksi & Rekap Komisi Kapster memiliki layout header, filter, tabel, dan pagination yang seragam tanpa teks/tombol terpotong.

---

## 5. Catatan / Kendala
- Rate komisi saat ini disimpan per perangkat di `localStorage` (bisa dipindahkan ke tabel konfigurasi Supabase di pengembangan tahap lanjut bila dibutuhkan sinkronisasi lintas perangkat).
