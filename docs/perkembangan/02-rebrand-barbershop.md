# 02 — Rebrand UI & Terminologi untuk Fenina Barbershop

- **Target Commit:** `feat: rebrand UI and terminology for barbershop`
- **Status:** Selesai di working tree (siap di-commit setelah verifikasi visual di browser)

---

## 1. Tujuan Perubahan
Mengubah identitas aplikasi dari *Fenina Salon & Reflexology (AuraDesk)* menjadi **Fenina Barbershop POS** dengan palet warna maskulin ber-kontras tinggi serta istilah UI yang sesuai operasional barbershop, tanpa mengubah nama tabel/kolom database maupun variabel state internal (`therapist`, `treatment`, dll.).

---

## 2. Yang Diubah

### A. Nama Brand & Logo
- Mengganti nama brand menjadi **Fenina Barbershop** / **Fenina Barbershop POS** di `index.html`, `vite.config.ts` (PWA manifest), `LoginView.tsx`, `Sidebar.tsx`, dan `ReceiptModal.tsx`.
- Menyalin dan mengonversi logo ke format ringan **`public/fenina-logo.webp`** (`512×512`, `6.1 KB` — turun 99,8% dari `2.9 MB` PNG) dan memasangnya di:
  - Favicon (`index.html`) & ikon PWA (`vite.config.ts`)
  - Halaman **Login** (form header & panel showcase hitam di kanan)
  - **Sidebar** (header brand)
  - **Struk Cetak** (`ReceiptModal.tsx`, dengan `grayscale contrast-200` hitam di atas putih)

### B. Tema Warna Barbershop (Menghapus Nuansa Pink/Rose)
- Mengganti seluruh hex & class pink/rose di `src/index.css` dan seluruh komponen menjadi palet resmi **Fenina Barbershop**:
  - **Black (`#000000`)** — sidebar, header, dan tombol aksi utama
  - **Ivory (`#E6E2D3`)** — aksen utama, highlight menu aktif, badge kategori/role
  - **Off-White (`#EEEEEE`)** — latar belakang netral & permukaan sekunder
  - **White (`#FFFFFF`)** — teks kontras di atas hitam, kartu konten, & area struk cetak

### C. Istilah UI (Salon → Barbershop)
- `Terapis` / `terapis` → `Kapster` / `kapster`
- `Pasien` / `Klien` → `Pelanggan`
- `Treatment` / `treatment` → `Layanan` / `layanan` (khusus teks UI)
- `Salon` → `Barbershop`
- `Reflexology` / `Refleksi` → `Grooming` / `Barbershop`

---

## 3. File Terdampak
- **Aset & Konfigurasi:** `public/fenina-logo.webp` *(baru, 6.1 KB)*, `index.html`, `vite.config.ts`, `src/index.css`, `src/utils/typography.ts`, `src/App.tsx`
- **Komponen Utama:** `LoginView.tsx`, `Sidebar.tsx`, `DashboardView.tsx`, `POSTerminalView.tsx`, `AppointmentsView.tsx`, `CustomerDBView.tsx`, `ServiceCatalogView.tsx`, `UserManagementView.tsx`, `QueueInspector.tsx`, `Skeletons.tsx`, `UpdateNotificationBanner.tsx`
- **Subkomponen POS:** `CartPanel.tsx`, `CustomerSelector.tsx`, `PaymentSelector.tsx`, `ProductCatalog.tsx`, `ReceiptModal.tsx`

---

## 4. Hasil Uji
- `npx tsc --noEmit` lulus (**0 error**).
- `npm run build` lulus (bundle produksi & `dist/sw.js` terbentuk bersih).
- Pengecekan grep memastikan tidak ada sisa warna pink/rose maupun teks `Salon`, `Reflexology`, `Pasien`, atau `AuraDesk` di UI.

---

## 5. Catatan / Kendala
- Logo dikonversi dari PNG (`2.9 MB`) ke WebP `512×512` (`6.1 KB`) sehingga masuk dalam precache Workbox tanpa perlu menaikkan batas ukuran cache.
- Nama variabel internal & skema DB (`therapists`, `patientName`, `treatment`) sengaja dipertahankan agar tidak memutus kompatibilitas backend sebelum tahap refactor skema.
