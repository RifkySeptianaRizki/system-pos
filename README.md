# Fenina Barbershop POS — Offline-First Barbershop Management System (PWA)

<div align="center">

![React 19](https://img.shields.io/badge/React-19.0.1-000000?style=for-the-badge&logo=react&logoColor=E6E2D3)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-000000?style=for-the-badge&logo=typescript&logoColor=E6E2D3)
![Vite](https://img.shields.io/badge/Vite-6.4-000000?style=for-the-badge&logo=vite&logoColor=E6E2D3)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-000000?style=for-the-badge&logo=tailwind-css&logoColor=E6E2D3)
![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-000000?style=for-the-badge&logo=supabase&logoColor=3ECF8E)
![PWA Ready](https://img.shields.io/badge/PWA-Android_Tablet_Ready-000000?style=for-the-badge&logo=pwa&logoColor=E6E2D3)

<p align="center">
  <b>Fenina Barbershop POS</b> adalah aplikasi Point of Sale (POS) <i>offline-first</i> berbasis Progressive Web App (PWA) yang dikembangkan dari fork <code>lan090/system-pos</code> khusus untuk operasional barbershop pada <b>tablet Android</b>.
</p>

</div>

---

## Fitur Utama

### 1. Terminal POS Ramah Tablet Android
- **Katalog Layanan Visual (`3×3` Tablet):** Kartu layanan dengan foto barbershop (fallback SVG *offline-safe*), filter kategori ringkas, dan stepper inline `[- qty +]`.
- **Pilih Kapster per Item:** Setiap item layanan di keranjang dapat dipasangkan ke **Kapster** pelaksana dan tersimpan di `transaction_items.therapist_id` (mendukung mode online maupun offline).
- **Keranjang Sticky & Bottom Sheet:** Panel keranjang menempel (*sticky*) di layar lebar dan berubah menjadi bottom sheet + pill melayang di tablet portrait/HP dengan area sentuh minimal `48px`.
- **Struk Cetak Thermal & Kirim WhatsApp (`wa.me`):** Modal struk 2 kolom dengan `No. Nota` unik (`INV-XXXXXXXX`), nama kapster per layanan, hitung kembalian cepat, cetak struk 58mm/80mm, serta kirim struk digital ke WhatsApp pelanggan.

### 2. Papan Antrean Walk-in & Matriks Janji Temu
- **Antrean Walk-in Cepat:** Input nama pelanggan, layanan opsional, dan pilihan kapster dengan status `Menunggu` → `Sedang Dilayani` → `Selesai`.
- **1-Klik Masuk Kasir:** Memindahkan data pelanggan, layanan, dan kapster dari kartu antrean langsung ke keranjang Terminal POS.
- **Matriks Janji Temu:** Penjadwalan slot harian per kapster dengan alur status terstruktur.

### 3. Dashboard Owner & Laporan Komisi Kapster (CSV)
- **Dashboard Bento 4-Card:** Ringkasan `Pendapatan Hari Ini`, `Total Transaksi`, `Rata-rata Nota`, `Shift Aktif`, serta pill status `Sync Sehat` di header.
- **Analitik Visual:** Semi-circle gauge **Metode Pembayaran** (`Tunai / QRIS / Transfer Bank`), grafik **Aktivitas Pendapatan** (`Semua / Hari / Minggu / Bulan / Tahun`), daftar **Layanan Terfavorit**, dan panel **Operasional & Tutup Shift**.
- **Rekap Komisi Kapster + Unduh CSV:** Menghitung jumlah transaksi, jumlah layanan, total omset jasa, dan estimasi komisi per kapster dari transaksi lunas (non-void) berdasarkan periode WIB (`Hari Ini / 7 Hari / Bulan Ini / Semua`) dengan persentase komisi yang bisa diubah dan ekspor `.csv` (UTF-8 BOM).

### 4. Riwayat Transaksi & Keamanan Void Owner
- **Tabel Riwayat Terpadu:** Pencarian No. Nota / pelanggan / kapster, filter tanggal WIB & status (`Semua / Selesai / Void`), serta pagination (`10 / 25 / 50 / Semua`).
- **Cetak Ulang, Kirim Ulang WA & Proteksi Void:** Pembatalan transaksi (*Void*) oleh kasir wajib melalui otorisasi **Email + Password/PIN Owner** beserta alasan pembatalan yang tercatat di database.

### 5. Arsitektur Offline-First (IndexedDB + Auto-Sync)
- Transaksi dan shift saat koneksi terputus tersimpan terenkripsi (AES-GCM) di **IndexedDB** dan otomatis tersinkronisasi ke Supabase begitu koneksi kembali online.

---

## Arsitektur Sistem

```
                               ┌────────────────────────────────┐
                               │   Fenina Barbershop React PWA  │
                               └───────────────┬────────────────┘
                                               │
                                 ┌─────────────┴─────────────┐
                                 ▼                           ▼
                     ┌───────────────────────┐   ┌───────────────────────┐
                     │ IndexedDB Local Queue │   │   React Query Cache   │
                     │  (AES-GCM Encrypted)  │   │  (Offline-First Store)│
                     └───────────┬───────────┘   └───────────┬───────────┘
                                 │                           │
                                 │ (Network Status Check)    │
                                 ├─────────── Offline ───────┤ (Reads from local DB)
                                 │                           │
                                 ▼ (FIFO Sync when Online)   │
                     ┌───────────────────────────────────────▼───┐
                     │          Supabase Cloud Backend           │
                     │ (PostgreSQL, RLS, Edge Function Auth)     │
                     └───────────────────────────────────────────┘
```

---

## Progres Pengembangan

Riwayat pengembangan bertahap per commit terdokumentasi lengkap di [docs/perkembangan/README.md](docs/perkembangan/README.md):

| Tahap / Commit | Status | Ringkasan |
| :--- | :---: | :--- |
| Commit 1 (`310d34f`) | Selesai | Setup Fork, komentar RLS `schema.sql`, & penerusan token sesi `useAuth.ts` |
| Commit 2 (`30a7fbd`) | Selesai | Rebrand UI **Fenina Barbershop**, logo WebP (`6.1 KB`), & terminologi Barbershop |
| Commit 3 (`ddb2b6d`) | Selesai | Fix `shift_id`, sync offline, `No. Nota` unik (`INV-XXXXXXXX`), `expected_cash`, Dashboard Owner, total `price * quantity`, & proteksi Void Owner |
| Commit 4 (`3ffaa47`) | Selesai | Dropdown **Pilih Kapster** per item keranjang (`transaction_items.therapist_id`) & papan **Antrean Walk-in** 1-klik masuk kasir |
| Commit 5 (`061e953`) | Selesai | Redesign Bento-grid, collapsible sidebar, floating pill navbar, layout tablet Android (`<=1024px`), POS overhaul, & kirim struk WhatsApp (`wa.me`) |
| Commit 6 (`6a0853d`) | Selesai | Tabel **Riwayat Transaksi** + pagination (`Max 10/25/50`), cetak ulang struk, kirim WA, & fix status `Voided`/FK `audit_logs` |
| Commit 7 (`e82b611`) | Selesai | Redesign kartu layanan POS (foto dummy, `3×3` tablet, stepper inline), sticky cart, navbar ramping, & polish sidebar |
| Commit 8 (`5447365`) | Selesai | **Rekap Komisi Kapster + Unduh CSV**, redesign Dashboard Bento 4-Card, & penyeragaman desain tabel |
| Commit 9 (`e50aa70`) | Selesai | Fix **double-tap tombol bayar** (*idempotent lock* & loading state) + polish rasio Metode Pembayaran |
| Commit 10 (`13211b4`) | Selesai | Redesign **Pelanggan**, **Staf & Kapster**, **Katalog Layanan**, **Antrean Walk-in**, **Janji Temu**, **Pengaturan**, & fix sync `PGRST204` |
| Commit 11 (`0f7e299`) | Selesai | **Quick Wins:** Edit Layanan di Katalog, sembunyikan `QueueInspector` dari Kasir, hapus sisa warna pink, kunci `audit_logs` append-only, toggle struk `58mm`/`80mm`, wajib pilih Kapster, & polish POS/Dashboard |
| Commit 12 (`7be8ebb`) | Selesai | **Diskon Manual & Tip Kapster:** Input diskon `Rp`/`%` + catatan & tip kapster (non-omset), modal ringkas, keranjang ramping (`Bayar Sekarang`), migrasi SQL trigger, & struk/WA/riwayat |

---

## Yang Diperbaiki

1. **Error RLS `42501` & Auth `401` di Supabase (`310d34f`):** Mengomentari statement `ALTER TABLE storage.objects` yang memerlukan superuser pada `supabase/schema.sql`, serta meneruskan `refresh_token` / `setSession` pada `useAuth.ts` dan Edge Function `authenticate` agar sesi Supabase aktif.
2. **Pelacakan `shift_id` & Sinkronisasi Offline (`ddb2b6d`):** Memastikan `shift_id` aktif ikut tersimpan pada checkout online maupun antrean offline (`IndexedDB`), memperbaiki trigger event `online` dan penanganan error di `syncEngine.js` & `src/sw.js`, serta membersihkan data shift dummy `bbbbbbbb-...`.
3. **`No. Nota` Duplikat, Rumus `price * quantity`, `expected_cash`, & Dashboard Owner (`ddb2b6d`):** Memperbaiki `No. Nota` di `ReceiptModal.tsx` agar unik per transaksi (`INV-XXXXXXXX`), memperbaiki rumus kalkulasi server (`20261223000001_fix_qty_and_shift_tracking.sql`), memastikan `expected_cash` saat tutup shift menjumlahkan modal awal + transaksi tunai non-void pada shift aktif, serta memperbaiki agregasi Dashboard Owner seluruh kasir berbasis tanggal lokal WIB.
4. **Proteksi Tombol Void & Rules of Hooks (`ddb2b6d`):** Menambahkan otorisasi Email + Password/PIN Owner & alasan pembatalan untuk aksi Void dari akun Kasir, serta memindahkan hook `useMemo` di atas early-return di `App.tsx`.
5. **Bug FK `audit_logs` & Status `Voided` Kembali ke `Draft` (`6a0853d`):** Menambahkan migrasi `20261228000001_fix_audit_log_operator_fk.sql` untuk menangani operator shared-terminal, memperbaiki payload Walk-in (`customer_id: null`), dan mencegah `syncEngine.js` / `src/sw.js` menimpa transaksi yang sudah `Voided`.
6. **Bug Double-Tap Tombol Bayar di Jaringan Lambat (`e50aa70`):** Sebelumnya mengetuk tombol bayar berulang kali saat `3G Slow` memicu nota duplikat (terbukti 29 nota kembar dalam 4,2 detik dengan `session_id` berbeda). Diperbaiki dengan guard sinkron `isSubmittingRef`, state loading `Memproses Pembayaran...`, dan `txId`/`sessionId` idempotent per sesi keranjang + pelepasan lock di blok `finally` bila gagal, serta perbaikan format persentase **Metode Pembayaran** di Dashboard.
7. **Error Sync Pelanggan `PGRST204`, Dropdown Terpotong & Timezone Janji Temu (`13211b4`):** Menghapus field `email` yang tidak ada di skema tabel `customers` Supabase pada `syncEngine.js`, mengubah menu aksi tabel ke posisi `fixed`, serta memperbaiki `appointmentTs` agar dibangun dari waktu lokal WIB (tidak bergeser +7 jam).
8. **Keamanan `audit_logs`, Akses `QueueInspector`, Validasi Kapster & Overflow UI (`0f7e299`):** Mengunci tabel `audit_logs` agar strictly *append-only* (`20261229000001_lock_audit_logs_append_only.sql`), menyembunyikan `QueueInspector` dari Kasir, menghapus sisa warna pink/rose, mewajibkan pilihan Kapster sebelum checkout, serta memperbaiki overflow kartu POS tablet, kartu Metode Pembayaran, dan chart Aktivitas Pendapatan.

---

## Yang Ditambahkan

1. **Rebrand Penuh Fenina Barbershop (`30a7fbd`):** Identitas visual barbershop berpalet **Black (`#000000`)**, **Ivory (`#E6E2D3`)**, **Off-White (`#EEEEEE`)**, dan **White (`#FFFFFF`)**, logo WebP (`public/fenina-logo.webp`), serta penggantian istilah UI (`Terapis → Kapster`, `Pasien → Pelanggan`, `Treatment → Layanan`).
2. **Pilih Kapster per Item & Papan Antrean Walk-in (`3ffaa47`):** Dropdown kapster per item keranjang (`20261223000002_add_therapist_id_to_transaction_items.sql`) yang juga tampil pada struk, serta halaman `WalkInQueueView.tsx` dengan tombol 1-klik **Masuk Kasir**.
3. **Layout Responsif Tablet Android & Kirim Struk WhatsApp (`061e953`, `e82b611`):** Sidebar collapsible, floating pill navbar, katalog POS `3×3` tablet dengan foto dummy & fallback SVG offline, keranjang sticky & bottom sheet, touch target `>= 48px`, serta tombol **Kirim Struk via WhatsApp (`wa.me`)** dengan normalisasi nomor `08... → 628...`.
4. **Halaman Riwayat Transaksi (`6a0853d`, `5447365`):** Tabel terpadu dengan pencarian, filter tanggal WIB & status, pagination (`10 / 25 / 50 / Semua`), cetak ulang struk, kirim ulang WhatsApp, dan aksi Void berotorisasi Owner.
5. **Dashboard Bento 4-Card & Laporan Komisi Kapster + CSV (`5447365`):** Redesign Dashboard Owner (4 KPI card + pill `Sync Sehat` di header, semi-circle gauge metode bayar, combo chart pendapatan, dark card operasional) dan kartu `KapsterCommissionCard.tsx` untuk menghitung omset & estimasi komisi per kapster lengkap dengan ekspor CSV (UTF-8 BOM).
6. **Penyeragaman Halaman Manajemen, Katalog `3×3`, & Kursi Kapster Carousel (`13211b4`):** Redesign halaman **Pelanggan**, **Staf & Kapster**, **Katalog Layanan** (`3×3` + sticky inspector / modal layar kecil), **Antrean Walk-in** (Spotlight Carousel maks. 5 kartu GPU-composited + tabel antrean), **Janji Temu**, **Pengaturan**, serta penyeragaman tipografi angka `tabular-nums`.
7. **Edit Layanan, Toggle Kertas Struk `58mm`/`80mm` & Struk Modern (`0f7e299`):** Menambahkan aksi Edit Layanan di Katalog (online & offline sync), toggle ukuran kertas thermal `58mm` / `80mm`, serta pembaruan tata letak struk thermal bernomor yang lebih ringkas dan rapi.
8. **Diskon Manual (`Rp`/`%`) & Tip Kapster (`7be8ebb`):** Menambahkan 2 pill ringkas + modal input terpisah di keranjang POS untuk diskon manual (nominal/`%` + catatan) dan tip kapster terpisah dari omset (`20261229000002_add_manual_discount_and_tip.sql`), merampingkan keranjang & `PaymentSelector` (`Bayar Sekarang`), rincian di struk thermal/WA, badge di Riwayat Transaksi, serta fix JSDoc `ts(2339)` di `storageEngine.js`.

---

## Yang Belum Selesai

- **Split Payment:** Pembayaran campuran dalam 1 nota (misalnya sebagian Tunai dan sebagian QRIS).
- **Manajemen Stok Produk Retail:** Pencatatan stok produk fisik barbershop (pomade, hair tonic, clay) dan pengurangan stok otomatis saat checkout.
- **Konfigurasi Komisi di Database:** Saat ini persentase komisi disimpan per perangkat di `localStorage` dan berlaku seragam; dukungan penyimpanan di Supabase & rate berbeda per kapster direncanakan pada tahap berikutnya.
- **Foto Layanan Asli:** Kartu katalog POS saat ini masih menggunakan gambar dummy bertema barbershop (`src/utils/serviceThumbnails.ts`).

---

## Penggunaan AI

- **Alat yang digunakan:** AI coding assistant (**Antigravity**).
- **Peran AI:** Digunakan sebagai pendamping diskusi saat menemui kebingungan pada alur kode eksisting, membantu mendiagnosis masalah kritis (seperti error RLS Supabase `42501`, sesi auth `401`, sinkronisasi offline, perhitungan `expected_cash`, serta constraint FK `audit_logs`), dan memberikan rekomendasi perbaikan maupun referensi struktur UI/dokumentasi.
- **Eksekusi & Validasi:** Seluruh keputusan prioritas, penyesuaian kode, eksekusi migrasi SQL/Edge Function di Supabase, pengujian langsung di browser desktop & simulasi tablet Android (`http://localhost:3000`), hingga proses verifikasi build (`npx tsc --noEmit`, `npm run build`) dan commit bertahap tetap dijalankan dan dikendalikan secara langsung oleh pengembang.

---

## Cara Menjalankan di Lokal

### Prasyarat
- **Node.js 18+** dan **npm**
- Akun & project **Supabase** sendiri

### 1. Clone Repositori & Install Dependency
```bash
git clone https://github.com/RifkySeptianaRizki/system-pos.git
cd system-pos
npm install
```

### 2. Konfigurasi Environment Variable
Buat file `.env.local` di root proyek *(sudah masuk `.gitignore`, jangan pernah di-commit)*:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Setup Database Supabase & Migrasi
Buka **Supabase Dashboard → SQL Editor**, lalu jalankan secara berurutan:
1. `supabase/schema.sql` *(skema awal & seed data dasar)*
2. `supabase/migrations/20261223000001_fix_qty_and_shift_tracking.sql` *(perbaikan kalkulasi `price * quantity` & pelacakan `shift_id`)*
3. `supabase/migrations/20261223000002_add_therapist_id_to_transaction_items.sql` *(kolom `therapist_id` pada `transaction_items`)*
4. `supabase/migrations/20261228000001_fix_audit_log_operator_fk.sql` *(perbaikan trigger `audit_logs` untuk shared terminal)*
5. `supabase/migrations/20261229000001_lock_audit_logs_append_only.sql` *(penguncian tabel `audit_logs` agar strictly append-only)*
6. `supabase/migrations/20261229000002_add_manual_discount_and_tip.sql` *(kolom & trigger diskon manual `Rp`/`%` dan tip kapster non-omset)*

### 4. Deploy Edge Function `authenticate`
Pastikan Edge Function `authenticate` sudah ter-deploy ke project Supabase kamu agar login berbasis database + session token berjalan normal:
```bash
npx supabase functions deploy authenticate
```

### 5. Jalankan Aplikasi
```bash
npm run dev
```
Buka **`http://localhost:3000`** di browser (atau gunakan DevTools Device Mode untuk simulasi tablet Android `1024×768` / `1280×800`).

---

## Tech Stack & Scripts

- **Frontend:** React 19, TypeScript 5.8, Vite 6.4, Tailwind CSS v4, Lucide React
- **Backend & Offline Sync:** Supabase (PostgreSQL, RLS, Edge Functions), IndexedDB (`idb`), TanStack Query v5, `vite-plugin-pwa`

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server development lokal di port `3000` |
| `npm run build` | Build produksi + PWA service worker |
| `npm run preview` | Pratinjau hasil build produksi secara lokal |
| `npx tsc --noEmit` | Pengecekan tipe TypeScript tanpa menghasilkan file output |
| `npx vitest run` | Menjalankan unit test dengan Vitest |

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
