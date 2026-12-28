# 06 — Tabel Riwayat Transaksi, Cetak Ulang Struk, Kirim WA & Perbaikan Void/Audit FK

- **Commit:** `6a0853d` (`feat: add transaction history table with reprint, WA share, and void fix`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menutup celah kritis **G-08** dari acuan analisis Barbershop (`@Amanda Listiana`): menyediakan halaman **Riwayat Transaksi** agar kasir maupun Owner dapat mencari nota lama, mencetak ulang struk, mengirim ulang nota via WhatsApp, atau melakukan pembatalan (**Void**) dengan otorisasi Owner, sekaligus memperbaiki bug status `Voided` yang sempat tertimpa saat background sync.

---

## 2. Yang Diubah

1. **Halaman Baru Riwayat Transaksi (`src/components/TransactionHistoryView.tsx`):**
   - Memuat daftar transaksi (`Done` & `Voided`) beserta detail item (`transaction_items`, nama layanan, dan nama **Kapster** dari `therapist_id`) langsung dari Supabase, menunggu `isAuthReady === true` serta otomatis me-refresh saat event `global-sync-complete`.
   - Menampilkan 3 kartu ringkasan Bento (**Omset Bersih**, **Transaksi Selesai**, **Dibatalkan / Void**) yang mengikuti filter aktif.
   - Menyediakan toolbar filter menyatu dalam 1 kartu putih `rounded-3xl`: pencarian cepat (`INV-XXXXXXXX`, nama pelanggan, kapster, layanan, metode bayar), filter tanggal WIB (**Hari Ini**, **7 Hari**, **Semua**), filter status (**Semua**, **Selesai**, **Void**), serta pilihan limit tampilan (**Max 10**, **Max 25**, **Max 50**, **Semua**) lengkap dengan navigasi halaman (`‹ Prev` / `Next ›`).
   - Menyajikan data dalam **tabel rapi** (kolom `No. Nota & Waktu`, `Pelanggan & Layanan`, `Metode`, `Status`, `Total`, `Aksi`) dengan tombol **Struk** untuk **Cetak Ulang Struk**, **Kirim WA**, atau **Void** (wajib otorisasi akun/PIN Owner + alasan Void, notifikasi banner inline tanpa `alert()`).
2. **Dukungan Cetak Ulang & Status Void di `src/components/pos/ReceiptModal.tsx`:**
   - Menambahkan prop opsional `transactionDate`, `isVoided`, dan `voidReasonDisplay` agar tanggal/jam struk menampilkan waktu asli transaksi dan transaksi yang sudah `Voided` tampil dengan indikator jelas (tanpa tombol Void ganda).
   - Menyematkan stylesheet `@media print` 58mm langsung di dalam `ReceiptModal.tsx` sehingga cetak thermal bekerja konsisten baik dari **Terminal POS** maupun dari **Riwayat Transaksi**.
3. **Navigasi (`src/components/Sidebar.tsx` & `src/App.tsx`):**
   - Menambahkan menu **Riwayat Transaksi** (`id: 'history'`, ikon `Receipt`) di kelompok `OPERASIONAL` Sidebar (untuk Owner & Kasir) serta di Drawer `Lainnya` untuk tablet portrait & HP.
4. **Fix Bug Kritis Status `Voided` Tertimpa Menjadi `Draft` & FK `audit_logs` (`POSTerminalView.tsx`, `syncEngine.js`, `src/sw.js`, `20261228000001_fix_audit_log_operator_fk.sql`):**
   - **Akar Penyebab:** Saat checkout memakai sesi terminal bersama (`owner-terminal@fenina.com`), promosi transaksi ke `Done` memicu `trg_on_transaction_finished` → `UPDATE customers` → `trg_audit_customers`. Trigger audit memakai `auth.uid()` (UUID akun terminal di `auth.users` yang tidak ada di `public.users`), sehingga gagal FK `audit_logs_performed_by_fkey` dan jatuh ke `offlineQueue`. Saat transaksi tersebut langsung di-Void, background sync 30 detik kemudian menimpa `status: 'Voided'` kembali menjadi `'Draft'` sehingga hilang dari daftar Riwayat.
   - **Perbaikan:** Mengirim `customer_id: null` untuk Walk-in Guest (`00000000-...`), memanggil `set_current_operator` sebelum promosi `Done`, menambahkan guard di `syncEngine.js` & `src/sw.js` agar tidak pernah menimpa transaksi yang sudah `Voided`, serta menyiapkan migrasi SQL aman `20261228000001_fix_audit_log_operator_fk.sql`.

---

## 3. File Terdampak
- `src/components/TransactionHistoryView.tsx` *(baru)*
- `src/components/pos/ReceiptModal.tsx`, `src/components/POSTerminalView.tsx`
- `src/utils/syncEngine.js`, `src/sw.js`
- `src/components/Sidebar.tsx`, `src/App.tsx`
- `supabase/migrations/20261228000001_fix_audit_log_operator_fk.sql` *(baru)*

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus tanpa error (0 error TypeScript & build PWA sukses).
- Terverifikasi langsung di browser: filter tanggal/status/limit (`Max 10 / 25 / 50 / Semua`), cetak ulang struk sesuai tanggal/jam asli, kirim nota ke WhatsApp, dan proses Void tetap tersimpan permanen sebagai `VOIDED` setelah refresh.

---

## 5. Catatan / Kendala
- Wajib menjalankan migrasi `supabase/migrations/20261228000001_fix_audit_log_operator_fk.sql` di **Supabase SQL Editor** agar trigger `fn_log_table_activity()` aman secara permanen di database.
