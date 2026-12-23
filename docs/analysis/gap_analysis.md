# 3. Gap Analysis — `lan090/system-pos` untuk POS Barbershop

> Perbandingan kondisi aplikasi saat ini dengan kebutuhan operasional **Barbershop** di **tablet Android**.

---

## 3.1 Ringkasan Pembanding (Salon vs Barbershop)

| Aspek | Kondisi `system-pos` Saat Ini | Kebutuhan Barbershop Kita |
| :--- | :--- | :--- |
| **Kedatangan Pelanggan** | Fokus pada **jadwal booking** (`09:00–17:00`). | Mayoritas pelanggan datang langsung (**walk-in**), perlu papan antrean bernomor urut. |
| **Capster & Komisi** | `therapists` hanya untuk jadwal, tidak dipilih saat bayar. | Wajib **pilih capster per layanan** di kasir & **hitung komisi otomatis**. |
| **Produk & Stok** | Hanya melayani jasa (`services`). | Butuh jual **produk retail** (pomade, tonic, dll.) + pengurangan stok otomatis. |
| **Pembayaran** | 1 metode bayar saja per nota. | Butuh **split payment** (mis. Tunai + QRIS), **open bill**, dan diskon manual. |
| **Keunggulan Bawaan** | Ringan, gratis di-hosting, dan **bisa jalan saat internet mati**. | **Wajib dipertahankan** karena Wi-Fi barbershop sering tidak stabil. |

---

## 3.2 Daftar Kesenjangan (Gap) Utama

| ID | Kategori | Kondisi Saat Ini | Yang Dibutuhkan Barbershop | Dampak Bisnis / UX | Prioritas |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **G-01** | **Branding & Bahasa** | Nama & struk masih *Fenina Salon & Reflexology*, warna pink, istilah `therapist` & `patientName`. | Tema barbershop yang tegas, istilah `capster`, serta nama/alamat/WA toko yang bisa diatur. | Belum siap pakai untuk identitas barbershop. | **High** |
| **G-02** | **Antrean Walk-In** | Belum ada antrean bernomor urut & status kursi capster. | Papan antrean *walk-in* (*Menunggu → Dicukur → Selesai*) yang 1-klik lanjut ke kasir. | Kasir masih harus mencatat antrean manual di buku saat ramai. | **Critical** |
| **G-03** | **Komisi & Tips Capster** | Transaksi tidak mencatat capster; tidak ada hitungan komisi & tips. | Pilih capster di setiap layanan, aturan komisi (% / nominal), & catat tips terpisah. | Owner harus hitung komisi manual tiap minggu/bulan (rawan salah). | **Critical** |
| **G-04** | **Stok Produk Retail** | Tidak ada fitur stok barang atau produk fisik. | Katalog produk retail (pomade, wax, tonic) dengan stok yang otomatis berkurang saat terjual. | Stok barang tidak terkontrol & omset jasa tercampur produk. | **High** |
| **G-05** | **Pembayaran & Open Bill** | Hanya 1 metode bayar; tidak ada *split payment*, *open bill*, atau diskon manual. | Bisa bayar campur (Tunai + QRIS), simpan tagihan sementara (*open bill*), & beri diskon/voucher. | Menyulitkan kasir saat pelanggan bayar campuran atau tambah layanan di kursi. | **High** |
| **G-06** | **Keamanan & Bug Hitung** | Kasir bisa tekan **Void** tanpa PIN Owner; `shift_id` tidak terkirim; trigger DB lupa mengalikan `quantity`; tombol checkout rawan *double-tap*. | Tombol Void/Refund wajib **PIN Owner**, transaksi terikat ke shift, hitung total akurat, & tombol terkunci saat proses simpan. | Rawan kecurangan kasir & salah hitung omset. | **Critical** |
| **G-07** | **Printer Bluetooth & WA** | Cetak masih pakai dialog browser (banyak bug CSS, nota pakai UUID, label selalu Tunai); belum ada kirim struk WA. | Cetak langsung ke **printer thermal Bluetooth** (58mm/80mm) & tombol **Kirim Struk ke WhatsApp**. | Antrean kasir melambat & boros kertas struk. | **Critical** |
| **G-08** | **UX Tablet Android** | Menu samping `260px` bikin tablet portrait `800px` sempit; tombol `+` kecil (`32px`); `isMobile` lupa dikirim ke POS; ikon PWA hilang. | Tampilan khusus tablet landscape & portrait, tombol sentuh besar (`≥48px`), & ikon PWA lengkap. | Kasir mudah salah pencet saat toko sedang ramai. | **Critical** |
| **G-09** | **Laporan Owner** | Belum ada laporan komisi capster, selisih shift kas (*Z-report*), pengeluaran kas, & ekspor Excel/CSV. | Dashboard ringkas (omset, metode bayar, komisi capster, selisih kas) + tombol **Download CSV/Excel**. | Owner sulit memantau profit bersih dan kinerja masing-masing capster. | **High** |
| **G-10** | **Kerumitan Kode** | Banyak kode diagnostik IT yang terlalu rumit (telemetry, anomaly, replay) dan `App.tsx` sangat panjang (`1.893` baris). | Kode yang lebih ringkas, dipecah per fitur, dengan tombol *"Sync Ulang"* yang mudah dipahami. | Biaya & waktu pengembangan lebih lama jika tidak dirapikan. | **High** |

---

## 3.3 Rangkuman Sederhana

1. **Modal Awal Sudah Ada:** Aplikasi ini sudah ringan, tampilannya rapi, dan sudah punya fitur tahan offline + buka/tutup shift.
2. **Kekurangan Terbesar (Wajib Dibereskan Dulu):** Belum ada **antrean walk-in**, **komisi capster**, **cetak Bluetooth / kirim WA**, serta masih ada celah keamanan (**Void tanpa PIN Owner**) dan tampilan **tablet Android** yang masih sempit.
