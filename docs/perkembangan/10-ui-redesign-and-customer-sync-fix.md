# 10 — Redesign Halaman Manajemen, Pengaturan, Janji Temu, Tipografi & Fix Sync `PGRST204`

- **Commit:** `13211b4` (`feat: redesign management views, settings, appointments, and fix customer sync`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menyeragamkan seluruh halaman manajemen & operasional (**Pelanggan**, **Staf & Kapster**, **Katalog Layanan**, **Antrean Walk-in**, **Janji Temu**, dan **Pengaturan**) ke palet **Fenina Barbershop** (`#000000`, `#E6E2D3`, `#EEEEEE`, `#FFFFFF`), merapikan tipografi angka (`tabular-nums`), memperbaiki bug timezone `appointmentTs` (+7 jam), serta memperbaiki bug sinkronisasi `PGRST204` pada tabel `customers`.

---

## 2. Yang Diubah

1. **Redesign Halaman Pelanggan (`src/components/CustomerDBView.tsx`):**
   - Baris atas dengan judul + tombol **`+ Tambah Pelanggan`** di kiri dan **3 kartu KPI** (`Total Pelanggan`, `Pelanggan Aktif`, `Member VIP`) di kanan, diikuti tabel penuh (pencarian, filter tier, pagination `10` baris/halaman).
   - Dropdown aksi (`Edit Pelanggan` / `Hapus Pelanggan`) memakai posisi `fixed` (`z-50`) agar tidak terpotong `overflow-x-auto`.
2. **Redesign Halaman Staf & Kapster (`src/components/UserManagementView.tsx`):**
   - Menyeragamkan layout (header + CTA di kiri, 3 kartu KPI di kanan, tabel dengan tab `Akun Staf` / `Daftar Kapster`, filter role, pagination, dan dropdown aksi `fixed`).
   - Membersihkan seluruh sisa teks lama (`Add Staff Account`, `Nama Terapis`, `Simpan Terapis`, `layanan salon`).
3. **Redesign Halaman Katalog Layanan (`src/components/ServiceCatalogView.tsx`):**
   - Tampilan **Product Library `3×3`** memakai foto dummy yang sama seperti Terminal POS (`getServiceDummyImage` + fallback SVG), filter kategori dinamis dengan jumlah item, urutkan (`Nama A–Z / Termurah / Termahal`), dan pagination (`9` item/halaman).
   - Layar besar (`>= 1280px`) menampilkan panel detail menempel (*sticky*) di kanan; layar kecil (`< 1280px`) langsung membuka **Modal Detail Layanan** (`z-[60]`).
4. **Redesign Halaman Antrean Walk-in (`src/components/WalkInQueueView.tsx`):**
   - Ringkasan status & tombol **`+ Tambah Antrean`** tepat di bawah judul, **Spotlight Carousel Kapster** maks. 5 kartu beranimasi GPU-composited (`translate3d` + `scale` + `opacity`, `relative isolate z-0` agar tidak menembus navbar), serta tabel daftar antrean dengan aksi `Layani / Selesai`, **`Masuk Kasir`**, dan modal tambah antrean.
5. **Redesign Pengaturan, Janji Temu & Fix Timezone (`src/App.tsx`, `src/components/AppointmentsView.tsx`):**
   - Merapikan tampilan tab **Pengaturan** (sub-tab `Umum` / `Antrean`, pill status koneksi) dan memperbaiki `appointmentTs` agar dibangun dari waktu lokal WIB (tidak bergeser +7 jam karena suffix `'Z'`).
   - Menghapus warna pastel/pink lama pada kartu kategori **Janji Temu** (`AppointmentsView.tsx`) ke palet `#E6E2D3` / `#000000`.
6. **Penyeragaman Tipografi Angka (`tabular-nums`):**
   - Mengganti `font-mono` pada angka nominal/statistik menjadi `tabular-nums` di `DashboardView.tsx`, `KapsterCommissionCard.tsx`, `POSTerminalView.tsx`, `TransactionHistoryView.tsx`, `CartPanel.tsx`, `ProductCatalog.tsx`, `App.tsx`, dan `AppointmentsView.tsx`.
7. **Perbaikan Error Sinkronisasi Pelanggan `PGRST204` (`src/utils/syncEngine.js`):**
   - Menghapus field `email` yang tidak ada di skema tabel `public.customers` Supabase dari payload `CREATE_CUSTOMER` dan `UPDATE_CUSTOMER`.

---

## 3. File Terdampak
- `src/App.tsx`
- `src/components/AppointmentsView.tsx`
- `src/components/CustomerDBView.tsx`
- `src/components/DashboardView.tsx`
- `src/components/KapsterCommissionCard.tsx`
- `src/components/POSTerminalView.tsx`
- `src/components/ServiceCatalogView.tsx`
- `src/components/TransactionHistoryView.tsx`
- `src/components/UserManagementView.tsx`
- `src/components/WalkInQueueView.tsx`
- `src/components/pos/CartPanel.tsx`
- `src/components/pos/ProductCatalog.tsx`
- `src/utils/syncEngine.js`

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus **0 error**.
- Semua file `.env*` tetap aman di `.gitignore` (`git ls-files .env*` kosong).
