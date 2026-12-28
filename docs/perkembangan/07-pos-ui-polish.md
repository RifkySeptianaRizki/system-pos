# 07 — Redesign Kartu Layanan POS, Sticky Cart, Navbar Ramping & Polish Sidebar

- **Commit:** `e82b611` (`feat: redesign POS catalog cards, sticky cart, compact navbar, and sidebar polish`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menyempurnakan pengalaman kasir di Terminal POS agar lebih visual, responsif di layar tablet (`3×3` grid), nyaman dipakai dalam waktu lama (area konten lebih lebar, navbar lebih ramping, keranjang sticky saat scroll), dan tombol aksi pada modal struk lebih aman dari salah klik.

---

## 2. Yang Diubah

1. **Redesign Katalog Layanan POS (`src/components/pos/ProductCatalog.tsx`, `src/utils/serviceThumbnails.ts`):**
   - Menambahkan foto dummy bertema barbershop pada setiap kartu layanan (`aspect-[16/10]`) dengan fallback SVG offline-safe bila offline.
   - Grid katalog tampil `3×3` mulai layar tablet (`grid-cols-1 sm:grid-cols-2 md:grid-cols-3`) dengan tombol **Tambah Layanan** yang berubah menjadi stepper inline `[- qty +]` saat item ada di keranjang.
   - Filter kategori diringkas menjadi pill horizontal simpel tanpa ikon berisi nama kategori + jumlah layanan.
2. **Keranjang Sticky, Thumbnail & Metode Bayar (`src/components/pos/CartPanel.tsx`, `src/components/pos/PaymentSelector.tsx`, `src/components/POSTerminalView.tsx`):**
   - Mengganti `overflow-x-hidden` menjadi `overflow-x-clip` pada `#pos-terminal-view` agar panel keranjang kanan menempel (*sticky*) saat katalog di-scroll.
   - Menambahkan thumbnail `48×48px` di setiap item keranjang serta memperbaiki panah `<select>` (`[-webkit-appearance:none]`) agar tidak ganda.
   - Mengubah pemilih metode bayar menjadi 3 kartu ikon vertikal (`Tunai`, `QRIS`, `Transfer`).
   - Pada tablet portrait/HP, menghapus gap whitespace di atas Bottom Bar (`pb-20` pada `<main>` dihapus) dan mengganti tombol keranjang melayang menjadi **white pill kontras tinggi** bertuliskan **Keranjang Belanja + Total Rp + tombol Bayar ›**.
3. **Navbar Ramping, Sidebar Lebih Bersih & Tombol Selesai Struk (`src/App.tsx`, `src/components/Sidebar.tsx`, `src/components/pos/ReceiptModal.tsx`):**
   - Merampingkan tinggi floating navbar menjadi `44px` (`w-9 h-9`), melebarkan area konten (`max-w-[1600px]`), dan merampingkan sidebar (`216px` / `72px` collapsed).
   - Menghapus tombol `+ POS CEPAT` yang duplikat di Sidebar serta mengubah tombol **Sistem Keluar** ke merah lembut (`bg-red-950/60 text-red-400`).
   - Mengubah tombol **Transaksi Baru** pada `ReceiptModal.tsx` menjadi **Selesai** tepat di atas tombol **Void** agar tidak mudah salah klik.

---

## 3. File Terdampak
- `src/utils/serviceThumbnails.ts` *(baru)*
- `src/components/pos/ProductCatalog.tsx`, `src/components/pos/CartPanel.tsx`, `src/components/pos/PaymentSelector.tsx`, `src/components/pos/ReceiptModal.tsx`
- `src/components/POSTerminalView.tsx`, `src/components/Sidebar.tsx`, `src/App.tsx`

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus 0 error.
- Terverifikasi di browser Desktop, Tablet (`1024×768` / `1280×800`), dan Mobile: grid `3×3`, panel keranjang sticky saat scroll, tanpa gap whitespace di atas Bottom Bar, dan dropdown rapi.

---

## 5. Catatan / Kendala
- Foto layanan saat ini menggunakan gambar dummy bertema barbershop (siap diganti URL foto asli toko jika diperlukan di tahap berikutnya).
