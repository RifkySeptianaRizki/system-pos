# 4. Recommendation & Improvement — Roadmap POS Barbershop

> Rekomendasi langkah pengembangan yang paling efisien untuk mengubah `system-pos` menjadi **POS Barbershop** di **tablet Android**.

---

## 4.1 Strategi Utama: Ambil Fondasinya, Sederhanakan, Lalu Sesuaikan

Daripada membangun ulang 100% dari nol (lama) atau memaksakan tampilan salon apa adanya (tidak cocok), langkah paling aman adalah:
1. **Pertahankan yang sudah bagus:** Struktur React + Supabase + sistem antrean offline + buka/tutup shift kasir.
2. **Buang/sederhanakan yang terlalu rumit:** Fitur diagnostik IT yang berlebih cukup diganti indikator sederhana (*"2 transaksi menunggu dikirim"* + tombol **Sync Ulang**).
3. **Bangun fitur inti barbershop:** Antrean *walk-in*, pilih capster & hitung komisi, cetak Bluetooth + WA, dan rapikan tampilan untuk tablet Android.

---

## 4.2 Matriks Keputusan Fitur (Keep / Adapt / Drop)

| Bagian Aplikasi | Keputusan | Alasan Singkat |
| :--- | :---: | :--- |
| Stack utama (React + Vite + Tailwind + Supabase) | **PERTAHANKAN** | Ringan, cepat, dan mudah dirawat tim kecil. |
| Buka/Tutup Shift & Mode Offline | **PERTAHANKAN + PERBAIKI** | Sangat penting untuk outlet; tinggal perbaiki agar `shift_id` ikut tersimpan di transaksi. |
| Katalog, Pelanggan, & Jadwal | **SESUAIKAN** | Ubah istilah *Terapis* → *Capster*, tambah produk retail, & jadikan antrean *walk-in* menu utama. |
| Login & Hak Akses | **PERBAIKI** | Tambah PIN cepat 4–6 digit untuk ganti kasir & wajibkan PIN Owner untuk **Void**/diskon. |
| Tampilan Salon (*Pink*) & `App.tsx` (1.893 baris) | **GANTI / PECAH** | Ganti warna & logo ke tema barbershop, lalu pecah file besar agar mudah dikembangkan. |
| Modul Diagnostik IT Berlebih | **HAPUS / SEDERHANAKAN** | Terlalu rumit untuk kasir/owner barbershop; cukup sisakan tombol *Sync Ulang*. |

---

## 4.3 Roadmap Pengembangan (Bertahap)

| Tahap | Prioritas | Yang Dikerjakan | Manfaat Utama |
| :--- | :---: | :--- | :--- |
| **Tahap 1 — MVP (Wajib Jalan Dulu)** | **Must Have** | 1. Perbaiki bug kritis (hitung total `× quantity`, `shift_id`, kunci *double-tap*, & PIN Owner untuk Void).<br/>2. Rebranding Barbershop + tambah **pilih capster** & **laporan komisi dasar**.<br/>3. Buat **papan antrean *walk-in*** + **open bill**.<br/>4. Rapikan UI **tablet Android** (tombol ≥48px) + **cetak Bluetooth 58/80mm** + **kirim struk WhatsApp**. | Barbershop langsung bisa buka dan melayani pelanggan dengan cepat, aman, dan komisi capster terhitung otomatis. |
| **Tahap 2 — Kontrol Bisnis** | **Should Have** | 1. **Split payment** (Tunai + QRIS) & kartu Debit/EDC.<br/>2. **Stok produk retail** (pomade, tonic, dll.) & catat tips capster.<br/>3. Diskon manual/paket *combo*, pengeluaran kas (*petty cash*), & **ekspor Excel/CSV**. | Stok barang terkontrol, rekonsiliasi uang kas vs QRIS akurat, dan laporan siap pakai untuk Owner. |
| **Tahap 3 — Ekspansi** | **Could Have** | Booking online mandiri untuk pelanggan, membership/voucher, & dukungan banyak cabang (*multi-outlet*). | Siap berkembang jika barbershop membuka cabang baru. |

---

## 4.4 Saran Tampilan Khusus Tablet Android

* **Untuk Kasir (Disarankan Tablet 10–11 Inci Landscape `1280×800`):**
  * Menu kiri dibuat tipis (hanya ikon) agar layar kasir lega.
  * **Kiri:** tombol kategori (`Semua`, `Potong Rambut`, `Paket`, `Produk`, `Antrean`) + kartu layanan besar yang mudah disentuh.
  * **Kanan:** keranjang belanja, tombol **Open Bill**, pilihan **Capster** sekali tap, tombol `- / +` besar, pilihan uang pas (`50K`, `100K`), dan tombol **Bayar & Cetak**.
  * Jika memakai tablet **8 Inci Portrait (`800×1280`)**, keranjang diletakkan di bar bawah layar yang bisa digeser ke atas (*bottom sheet*).
* **Untuk Owner:**
  * Layar depan cukup 4 angka utama: **Omset Hari Ini (Tunai vs QRIS)**, **Jumlah Pelanggan**, **Total Komisi Capster**, dan **Status Shift / Selisih Kas**, plus tombol **Download Excel/CSV**.

---

## 4.5 Rangkuman Sederhana

1. **Jangan buat dari nol:** Pakai mesin offline & database dari `system-pos`, buang fitur teknis yang tidak perlu.
2. **Prioritas Tahap 1:** Bereskan bug keamanan & hitung uang, lalu tambahkan 4 fitur wajib barbershop (**antrean walk-in, komisi capster, cetak Bluetooth/WA, dan tampilan tablet yang lega**).
3. **Langkah berikutnya:** Jawab **7 pertanyaan di poin 4.5** dalam rapat tim agar developer langsung bisa mulai mengerjakan Tahap 1.
