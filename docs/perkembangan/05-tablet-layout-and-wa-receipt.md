# 05 — Layout Responsif Tablet Android, Redesign Bento-Grid & Kirim Struk WhatsApp

- **Commit:** `061e953` (`feat: android tablet responsive layout and WhatsApp receipt share`)
- **Status:** Selesai & sudah di-commit di `main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
1. Merapikan tampilan antarmuka aplikasi menjadi **Bento-grid modern yang clean & elegan** dengan tetap menjaga palet khas **Fenina Barbershop** (Black `#000000`, Ivory `#E6E2D3`, Off-White `#EEEEEE`, White `#FFFFFF`).
2. Membuat aplikasi nyaman digunakan di **tablet Android** (baik portrait `800×1280` / `1024×768` maupun landscape `1280×800`) tanpa duplikasi navigasi atau konten terpotong horizontal (`overflow-x-hidden`).
3. Memperbesar area sentuh (*touch target*) tombol dan input inti menjadi minimal **`48px`** (`min-h-[48px]`).
4. Menambahkan tombol **Kirim Struk via WhatsApp (`wa.me`)** pada modal struk (`ReceiptModal.tsx`) dengan normalisasi nomor HP otomatis (`08...` → `628...`) serta merombak layout modal struk menjadi 2 kolom yang ringkas.

---

## 2. Yang Diubah

1. **Redesign Bento-Grid, Collapsible Sidebar & Floating Pill Navbar (`Sidebar.tsx`, `App.tsx`, `DashboardView.tsx`, `dashboardSelectors.ts`):**
   - **Collapsible Sidebar:** Sidebar kiri solid `#000000` dengan pengelompokan menu (`OPERASIONAL`, `MANAJEMEN`, `SISTEM`), item aktif putih (`#FFFFFF`, teks `#000000`), badge Ivory (`#E6E2D3`), dan mode **expand (`248px`) ↔ icon-rail (`80px`)** yang tersimpan di `localStorage`.
   - **Floating Transparent Pill Navbar:** Navbar melayang transparan (`bg-white/95 backdrop-blur-md`) tanpa strip latar belakang, berisi tombol collapse sidebar (desktop) / logo + judul halaman (tablet portrait & HP) di kiri, serta search POS, **dropdown notifikasi**, dan **ikon profil bulat (dropdown Pengaturan & Sistem Keluar)** yang sejajar rapi di sisi kanan.
   - **Dashboard Bento-Grid:** Menghapus pembungkus `bg-[#FAFAFA]` sehingga kartu KPI putih (`rounded-3xl`, border `#E5E5E5`) mengambang langsung di atas kanvas `#EEEEEE`, ditambah dark hero card **Grafik Pendapatan** (`#000000` + aksen `#E6E2D3`). Sisa warna pink pada grafik donut di `dashboardSelectors.ts` diganti ke `#000000`, `#E6E2D3`, dan `#A3A3A3`.
2. **Layout Responsif Tablet Portrait (`<= 1024px`) & POS Overhaul (`App.tsx`, `POSTerminalView.tsx`, `ProductCatalog.tsx`, `CartPanel.tsx`):**
   - Breakpoint `isMobile` diperbarui ke `<= 1024px`, prop `isMobile={isMobile}` diteruskan ke `<POSTerminalView />`, dan `z-0` pada `<main>` dihapus agar modal/bottom sheet (`z-[60]`/`z-[70]`) tampil penuh di atas **Bottom Bar (`z-40`)**.
   - **Nol duplikasi navigasi:** Desktop/tablet landscape (`> 1024px`) memakai Sidebar; tablet portrait/HP (`<= 1024px`) memakai Bottom Bar (`POS`, `Antrean`, `Pelanggan`, `Lainnya` → drawer).
   - **Katalog & Keranjang POS:** Menambahkan **filter kategori pill** di `ProductCatalog.tsx`, border hitam tebal + centang Ivory untuk item terpilih, kartu item keranjang 2 baris ringkas (stepper `- 1 +` sejajar dengan dropdown **Pilih Kapster**), header tunggal dropdown **Pilih Pelanggan** + tombol `✕` di Bottom Sheet, custom `ChevronDown` (`appearance-none`), serta footer sticky **Grand Total + Metode Pembayaran + Checkout**.
3. **Touch Target Ramah Tablet (`ProductCatalog.tsx`, `CartPanel.tsx`, `PaymentSelector.tsx`, `WalkInQueueView.tsx`, `POSTerminalView.tsx`):**
   - Memperbesar seluruh tombol aksi utama (`POS Cepat`, tombol `+` katalog, dropdown Kapster, tab `Tunai`/`QRIS`/`Transfer`, `Checkout & Print Struk`, tombol aksi & filter di **Antrean Walk-in**, serta kontrol modal struk) menjadi minimal `min-h-[48px]`.
4. **Modal Struk 2 Kolom & Kirim Struk via WhatsApp (`ReceiptModal.tsx`):**
   - Merombak modal struk menjadi **2 kolom responsif (`max-w-4xl`, `z-[70]`)** — kiri preview thermal 58mm, kanan kartu hitam **Total Bayar & Kembalian**, input uang diterima + nominal cepat, baris 1-baris **Input No. WA + tombol Kirim WA**, tombol **Cetak Struk** & **Transaksi Baru**, serta tombol **Void** merah solid (`bg-red-600`).
   - Normalisasi nomor HP otomatis (`08...` → `628...`) dan format pesan teks struk lengkap (termasuk nama **Kapster** per item) ke `https://wa.me/...`.

---

## 3. File Terdampak
- `src/App.tsx`, `src/components/Sidebar.tsx`, `src/components/DashboardView.tsx`, `src/utils/dashboardSelectors.ts`
- `src/components/POSTerminalView.tsx`, `src/components/pos/ProductCatalog.tsx`, `src/components/pos/CartPanel.tsx`, `src/components/pos/PaymentSelector.tsx`, `src/components/pos/ReceiptModal.tsx`
- `src/components/WalkInQueueView.tsx`

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus tanpa error (0 error TypeScript & build PWA sukses).
- Terverifikasi langsung di browser pada Desktop (`1536×864`), Tablet (`1024×768` iPad mini), dan Mobile (`414×896` iPhone 11): navigasi bebas duplikasi, modal keranjang & struk 2 kolom utuh di atas Bottom Bar, serta transaksi tersinkronisasi bersih (`Active Buffer: 0`, `DLQ Quarantine: 0`).

---

## 5. Catatan / Kendala
- Tidak ada migrasi SQL baru pada tahap ini; seluruh logika bisnis Commit 3 & 4 (`shift_id`, offline sync, `expected_cash`, agregasi Dashboard Owner, otorisasi Void Owner, `therapist_id`, dan Antrean Walk-in) tetap utuh.
