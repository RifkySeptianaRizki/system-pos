# Tahap 11 — Quick Wins (Edit Layanan, Keamanan Audit Logs, Toggle Struk 58mm/80mm & UI/UX Polish)

- **Commit Kode:** `0f7e299`
- **Tanggal:** 29 Desember 2026
- **Gap Terkait:** `F-17`, `G-09`, `G-11`, `G-13`

---

## 1. Tujuan & Masalah yang Diselesaikan

1. **Katalog Layanan (`F-17`):** Sebelumnya layanan hanya bisa ditambah atau dinonaktifkan; belum ada tombol edit untuk memperbarui nama, kategori, harga, durasi, maupun deskripsi.
2. **Keamanan & Akses Kasir (`G-09`, `G-11`):**
   - Tab `Antrean & Sinkronisasi` (`QueueInspector`) di Pengaturan masih dapat dibuka oleh akun Kasir.
   - Tabel `audit_logs` masih memiliki policy `FOR ALL` untuk `Owner/Manager` sehingga belum terkunci secara ketat sebagai *append-only*.
3. **Sisa Warna di Luar Palet (`G-13`):** Masih terdapat beberapa kelas `rose-*` dan `#FFF0F2` di `QueueInspector.tsx`, `AppointmentsView.tsx`, dan `DashboardView.tsx`.
4. **Struk Thermal & Validasi Checkout:**
   - Belum ada pilihan ukuran kertas `58mm` / `80mm`, dan masih ada duplikasi `@media print` di `POSTerminalView.tsx`.
   - Item layanan di keranjang POS masih bisa di-checkout tanpa memilih **Kapster**.
   - Tampilan kartu POS di tablet (`1280×800`), kartu **Metode Pembayaran**, serta **Aktivitas Pendapatan** di Dashboard masih mengalami overflow/clipping.

---

## 2. Perubahan yang Dilakukan

### A. Edit Layanan di Katalog (`F-17`)
- **`src/App.tsx`:** Menambahkan handler `handleUpdateTreatment` (jalur online via `supabase.from('services').update(...)` + pembaruan `LOCAL_SERVICE_CACHE`, serta jalur offline melalui antrean `UPDATE_SERVICE`), sekaligus menyertakan field `duration_minutes` pada `handleAddTreatment` dan `handleUpdateTreatment`.
- **`src/utils/syncEngine.js` & `src/sw.js`:** Mendukung tipe mutasi `UPDATE_SERVICE` (bersama `CREATE_SERVICE`) dengan payload `duration_minutes`.
- **`src/components/ServiceCatalogView.tsx`:** Menambahkan tombol **Edit Layanan** (`min-h-[48px]`) di panel detail desktop maupun modal detail tablet/mobile, dan menggunakan ulang drawer form untuk mode tambah & edit.

### B. Sembunyikan `QueueInspector` dari Kasir & Hapus Sisa Warna Pink (`G-09`, `G-13`)
- **`src/App.tsx`:** Membatasi tab `Antrean & Sinkronisasi` serta render `<QueueInspector />` hanya untuk peran `Owner/Manager`.
- **`src/components/QueueInspector.tsx`, `src/components/AppointmentsView.tsx`, `src/components/DashboardView.tsx`:** Mengganti seluruh sisa kelas `rose-*` dan `#FFF0F2` ke palet Fenina Barbershop (`#E6E2D3`, `#EEEEEE`, dan `red-*` standar untuk status error/alert).

### C. Migrasi SQL Kunci `audit_logs` Append-Only (`G-11`)
- **`supabase/migrations/20261229000001_lock_audit_logs_append_only.sql`:**
  - Mengganti policy `FOR ALL` menjadi `FOR SELECT` khusus `Owner/Manager`.
  - Mencabut hak `UPDATE, DELETE, TRUNCATE` pada tabel `audit_logs` dari peran `anon` dan `authenticated`.
  - Menambahkan trigger `trg_lock_audit_logs_append_only` (`BEFORE UPDATE OR DELETE`) dengan `ERRCODE = '42501'` untuk memastikan integritas *append-only* di level database.

### D. Toggle Struk `58mm` / `80mm`, Redesign Struk & Polish UI/UX POS/Dashboard
- **`src/components/pos/ReceiptModal.tsx` & `src/components/POSTerminalView.tsx`:**
  - Menambahkan toggle ukuran kertas **`58mm` / `80mm`** (tersimpan di `localStorage` `fenina_receipt_paper_size`) dengan CSS `@media print` dinamis dan menghapus `@media print` statis duplikat di `POSTerminalView.tsx`.
  - Merombak tampilan struk menjadi format modern bernomor (`1. Nama Layanan`, `qty × harga`, `Kapster`, `Total QTY`, `Sub Total`, `Total`, `Bayar`, `Kembali`), merapikan panel kontrol kanan, dan menyamakan font nominal Rupiah ke `Plus Jakarta Sans` (`tabular-nums`).
- **`src/components/pos/ProductCatalog.tsx`:** Memperbaiki lebar tombol **Tambah**, stepper inline, serta mengganti `ring-2` & shadow tebal dengan border-2 inward + shadow halus agar kartu POS di tablet (`1280×800`) tidak meluber atau terpotong di sisi kiri.
- **`src/components/POSTerminalView.tsx` & `src/components/pos/CartPanel.tsx`:** Mewajibkan pemilihan **Kapster** untuk setiap item di keranjang sebelum tombol **Checkout & Print Struk** aktif (`hasMissingTherapist`), menandai dropdown yang belum dipilih, dan menghilangkan double-caret native pada `<select>`.
- **`src/components/DashboardView.tsx`:** Menyusun ulang layout kartu **Metode Pembayaran** (gauge di atas, daftar persentase penuh di bawah) agar tidak meluber keluar kartu, serta menambah ruang atas/kanan pada SVG chart **Aktivitas Pendapatan** (`viewBox="0 0 520 172"`) agar callout puncak tidak menimpa titik grafik.

---

## 3. Verifikasi

- `npx tsc --noEmit`: **PASS** (0 error).
- `npm run build`: **PASS** (Vite + PWA service worker build bersih).
- Pencarian regex sisa warna pink (`pink-`, `rose-`, `#FFF0F2`, dll.) di `src/`: **0 match**.
- Catatan deployment: Jalankan `supabase/migrations/20261229000001_lock_audit_logs_append_only.sql` pada **Supabase SQL Editor**.
