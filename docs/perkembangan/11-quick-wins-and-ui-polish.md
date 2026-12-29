# 11 — Quick Wins (Edit Layanan, Keamanan Audit Logs, Toggle Struk 58mm/80mm & UI/UX Polish)

- **Commit:** `0f7e299` (`feat: quick wins (edit service, hide queue inspector, append-only audit_logs, 58mm/80mm receipt & UI polish)`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menyelesaikan item **Quick Wins** (`F-17`, `G-09`, `G-11`, `G-13`) agar pengelola dapat mengedit layanan di katalog, akses `QueueInspector` hanya terbuka untuk `Owner/Manager`, tabel `audit_logs` terkunci *append-only*, pilihan kertas struk `58mm`/`80mm` tersedia, pilihan **Kapster** wajib diisi sebelum checkout, serta merapikan tampilan kartu POS tablet, struk thermal, dan grafik Dashboard.

---

## 2. Yang Diubah

1. **Tombol Edit Layanan di Katalog (`src/components/ServiceCatalogView.tsx`, `src/App.tsx`, `src/utils/syncEngine.js`, `src/sw.js`):**
   - Menambahkan tombol **Edit Layanan** (`min-h-[48px]`) pada panel detail desktop maupun modal detail tablet/mobile untuk `Owner/Manager` / `Kasir`, menggunakan ulang drawer form untuk mode tambah & edit.
   - Menambahkan handler `handleUpdateTreatment` di `App.tsx` (jalur online via `supabase.from('services').update(...)` + `LOCAL_SERVICE_CACHE`, serta jalur offline via antrean `UPDATE_SERVICE`) dan menyertakan `duration_minutes` saat tambah/ubah layanan.
2. **Sembunyikan `QueueInspector` dari Kasir & Hapus Sisa Warna Pink (`src/App.tsx`, `src/components/QueueInspector.tsx`, `src/components/AppointmentsView.tsx`, `src/components/DashboardView.tsx`):**
   - Membatasi tab **Antrean & Sinkronisasi** dan komponen `<QueueInspector />` di Pengaturan hanya untuk akun `Owner/Manager`.
   - Menghapus seluruh sisa kelas `rose-*` dan `#FFF0F2` agar konsisten dengan palet **Fenina Barbershop** (`#000000`, `#E6E2D3`, `#EEEEEE`, `#FFFFFF`) serta warna `red-*` standar untuk status error.
3. **Migrasi SQL Kunci `audit_logs` Append-Only (`supabase/migrations/20261229000001_lock_audit_logs_append_only.sql`):**
   - Mengganti policy `FOR ALL` menjadi `FOR SELECT` khusus `Owner/Manager`, mencabut hak `UPDATE, DELETE, TRUNCATE` dari peran `anon` dan `authenticated`, serta memasang trigger `trg_lock_audit_logs_append_only` (`BEFORE UPDATE OR DELETE`, `ERRCODE = '42501'`) agar riwayat audit tidak dapat diubah atau dihapus.
4. **Toggle Kertas Struk `58mm`/`80mm`, Redesign Struk & Font Rupiah (`src/components/pos/ReceiptModal.tsx`, `src/components/POSTerminalView.tsx`):**
   - Menambahkan toggle ukuran kertas thermal **`58mm` / `80mm`** (tersimpan di `localStorage` `fenina_receipt_paper_size`) dengan CSS `@media print` dinamis dan menghapus `@media print` statis duplikat di `POSTerminalView.tsx`.
   - Merombak tampilan struk menjadi format bernomor yang lebih bersih (header logo & info toko terpusat, metadata 2 kolom, item bernomor dengan `Kapster`, ringkasan `Total QTY` & pembayaran), merapikan kartu kontrol kanan, dan menyamakan font nominal Rupiah ke `Plus Jakarta Sans` (`tabular-nums`).
5. **Validasi Wajib Pilih Kapster & Polish Kartu POS Tablet (`src/components/POSTerminalView.tsx`, `src/components/pos/CartPanel.tsx`, `src/components/pos/ProductCatalog.tsx`):**
   - Menambahkan validasi `hasMissingTherapist`: tombol **Checkout & Print Struk** dinonaktifkan selama ada layanan di keranjang yang belum memiliki **Kapster**, dengan highlight border amber pada dropdown terkait serta penghapusan double-caret native pada `<select>`.
   - Merapikan ukuran tombol **Tambah**, stepper inline, border inward (`border-2`), dan shadow halus di `ProductCatalog.tsx` agar kartu POS pada tablet (`1280×800`) tidak meluber atau terpotong di sisi kiri.
6. **Perbaikan Overflow Metode Pembayaran & Chart Dashboard (`src/components/DashboardView.tsx`):**
   - Menumpuk gauge semi-circle **Metode Pembayaran** di atas daftar persentase agar bar dan angka tidak meluber keluar kartu, serta menyesuaikan `viewBox="0 0 520 172"` dan posisi callout puncak pada SVG chart **Aktivitas Pendapatan**.

---

## 3. File Terdampak
- `.gitignore` *(mengabaikan `docs/timeline/`)*
- `src/App.tsx`
- `src/components/AppointmentsView.tsx`
- `src/components/DashboardView.tsx`
- `src/components/POSTerminalView.tsx`
- `src/components/QueueInspector.tsx`
- `src/components/ServiceCatalogView.tsx`
- `src/components/pos/CartPanel.tsx`
- `src/components/pos/ProductCatalog.tsx`
- `src/components/pos/ReceiptModal.tsx`
- `src/sw.js`
- `src/utils/syncEngine.js`
- `supabase/migrations/20261229000001_lock_audit_logs_append_only.sql` *(baru)*

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus **0 error**.
- Pencarian regex sisa warna pink (`pink-`, `rose-`, `#FFF0F2`) di `src/` menghasilkan **0 match**.
- Semua file `.env*` tetap aman di `.gitignore` (`git ls-files .env*` kosong).
