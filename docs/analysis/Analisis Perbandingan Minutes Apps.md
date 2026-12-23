# Analisis & Perbandingan: Minutes Apps, `system-pos`, dan `openfront-barbershop`

## 1. Mengenai Minutes Apps

**Minutes Apps** adalah aplikasi kasir dan manajemen bisnis **berbayar (sistem langganan/SaaS)** asal Indonesia yang sudah berjalan sejak 2015. Aplikasi ini memang dibuat khusus untuk bisnis jasa seperti **barbershop, salon, spa, dan klinik kecantikan**.

Fokus utama:

* **Jadwal & antrean yang berantakan** — pencatatan manual rawan bikin jadwal bentrok, janji temu terlewat, dan pelanggan susah booking di luar jam buka.
* **Data pelanggan tidak rapi** — riwayat kunjungan hilang sehingga susah mengirim promo atau pengingat balik lagi.
* **Hitung komisi capster masih manual** — memakan waktu, rawan salah hitung, dan sering memicu salah paham antara pemilik dan karyawan saat gajian.
* **Program loyalitas masih dicatat manual** — poin, hadiah, dan sisa kuota paket pelanggan sering keliru dihitung.

## 2. Fitur Utama & Paket Harga Minutes Apps

Secara garis besar, Minutes Apps punya **4 pilar fitur inti**:

1. **Janji Temu, Booking & Antrean:** Pelanggan bisa pesan jadwal sendiri lewat aplikasi (*mobile booking*), ditambah pengaturan antrean supaya waktu tunggu di tempat lebih tertib.
2. **Sistem Kasir (POS):** Melayani transaksi jasa sekaligus jual produk (seperti pomade/tonic), dan setiap transaksi langsung terhubung ke stok barang, catatan pelanggan, dan hitungan komisi capster.
3. **Program Loyalitas:** Mengatur poin kunjungan, kuota paket cukur, keanggotaan (*membership*), sampai layanan langganan (*subscription*).
4. **Laporan & Analisa:** Menampilkan data penjualan, layanan favorit pelanggan, dan performa kerja tiap staf secara langsung. Dari testimoni pemilik barbershop yang memakainya (*Di Bawah Pohon Barbershop* dan *Keluncum Barbershop*), Minutes juga membantu **pencatatan pengeluaran (*expense management*)**, **tarik data komisi gajian dengan cepat**, dan **pantau banyak cabang sekaligus**.

### Paket Harga Langganan

| Paket | Harga Bulanan | Harga Tahunan | Fitur yang Didapat |
| :--- | :---: | :---: | :--- |
| **Basic** | Rp 150.000 | Rp 1.500.000 | Mobile Booking, POS (Kasir), Laporan Lanjutan (*Advanced Reporting*) |
| **Loyalty** | Rp 250.000 | Rp 2.500.000 | Semua fitur Basic + CRM (Data Pelanggan), Hitung Komisi (*Commission Management*), Program Loyalitas |
| **FULL** | Rp 350.000 | Rp 3.500.000 | Semua fitur Loyalty + Manajemen Membership & Layanan Langganan (*Subscription*) |

## 3. Perbandingan 3 Aplikasi

| Aspek Perbandingan                       | **Minutes Apps**                                                                           | **System-pos / AuraDesk**                                                                                     | **Openfront-Barbershop**                                                                             |
| :--------------------------------------- | :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------- |
| **Sifat Aplikasi**                       | Aplikasi jadi berbayar (langganan per bulan/tahun, kode tertutup)                          | *Open-source* (gratis, kode bisa kita ubah bebas)                                                             | *Open-source* (gratis, kode bisa kita ubah bebas)                                                    |
| **Kecocokan untuk Barbershop Indonesia** | **Sangat cocok.** Sudah dipakai ribuan bisnis lokal termasuk barbershop ternama            | **Kurang cocok langsung pakai.** Aslinya dibuat untuk salon & refleksi (*Fenina Salon*)                       | **Cocok secara konsep, tapi gaya luar negeri.** Perlu penyesuaian untuk kebiasaan kasir di Indonesia |
| **Antrean *Walk-in* & Booking**          | **Ada keduanya:** booking dari HP + pengaturan antrean                                     | **Hanya jadwal booking** (09.00–17.00). Belum ada antrean datang langsung (*walk-in*)                         | **Ada keduanya:** papan antrean *walk-in*, booking online, dan status kursi capster                  |
| **Hitung Komisi Capster**                | **Ada & jadi unggulan** (mulai paket Loyalty). Dipuji cepat saat gajian meski staf puluhan | **Belum ada.** Nama capster bahkan tidak tercatat saat transaksi kasir                                        | **Ada.** Sudah punya modul komisi dan penggajian (*payroll*)                                         |
| **Jual Produk & Stok Barang**            | **Ada.** Kasir menangani jasa sekaligus produk dan melacak stok                            | **Belum ada.** Hanya bisa jual daftar layanan/jasa saja                                                       | **Ada lengkap.** Mencakup produk retail, stok barang, hingga data *supplier*                         |
| **Loyalitas, Paket & Membership**        | **Sangat lengkap:** poin, kuota paket, *membership*, dan langganan bulanan                 | **Dasar:** naik-turun level member otomatis (Silver/Gold/Platinum), tapi fitur diskonnya bermasalah           | **Lengkap:** ada paket *combo*, *membership*, *plans*, dan *gift card*                               |
| **Laporan Owner & Cabang**               | Lengkap: omset, performa staf, catatan pengeluaran (*expense*), dan **multi-cabang**       | Terbatas: grafik omset & tutup shift, tapi belum ada ekspor laporan, catatan pengeluaran, maupun multi-cabang | Cukup lengkap: laporan transaksi, *payroll*, dan pengaturan kebijakan toko                           |
| **Saat Internet Mati (*Offline*)**       | **Tidak ada info dukungan offline** (mengandalkan koneksi internet/cloud)                  | **Paling unggul.** Transaksi tetap jalan saat Wi-Fi mati dan otomatis terkirim saat internet nyala lagi       | **Harus online.** Bergantung pada server, tidak dirancang untuk mode offline                         |
| **Kontrol Uang Laci (Shift Kasir)**      | Tidak dijelaskan secara khusus di halaman produk                                           | **Ada.** Wajib input modal awal & hitung uang fisik saat tutup toko (*blind count*)                           | Tidak difokuskan ke kontrol tutup shift kasir fisik                                                  |
| **Kemudahan Pakai di Tablet**            | **Mudah.** Klien menyebut UI-nya gampang dipahami kasir/barber tanpa perlu banyak training | **Perlu perbaikan.** Di tablet posisi tegak (portrait), menu samping terlalu lebar dan tombol terlalu kecil   | Tampilan web modern, tapi belum dirancang khusus untuk kecepatan tap kasir di tablet Android         |

## 4. Perbedaan Paling Terasa

Kalau dilihat dari sudut pandang **pemilik dan kasir barbershop sehari-hari**, ada 4 perbedaan besar antara Minutes Apps dengan 2 aplikasi kemarin:

1. **Minutes Apps sudah "matang" untuk pasar Indonesia**
   `system-pos` masih terasa seperti aplikasi salon yang harus dirombak banyak hal, sedangkan `openfront-barbershop` terasa seperti sistem barbershop luar negeri yang fiturnya terlalu berat di sisi web. Minutes Apps justru langsung menyentuh hal yang paling dicari owner lokal: **antrean rapi, komisi capster tinggal tarik pas gajian, catat pengeluaran harian, dan kelola banyak cabang**.
2. **Minutes Apps berbayar & tertutup, sedangkan 2 app kemarin bisa kita bangun sendiri**
   Memakai Minutes Apps berarti langsung jadi tanpa ribet coding, tetapi harus bayar tiap bulan (Rp 150 ribu – Rp 350 ribu per paket) dan tidak bisa mengubah alur aplikasinya sesuai keinginan sendiri. Sebaliknya, `system-pos` dan `openfront-barbershop` sifatnya terbuka sehingga bisa dijadikan referensi atau pondasi untuk membangun produk sendiri.
3. **Fitur *Offline* dan Tutup Shift Kasir adalah kelebihan utama `system-pos`**
   Di halaman resminya, Minutes Apps tidak menonjolkan fitur jalan tanpa internet. Padahal di banyak barbershop Indonesia, Wi-Fi ruko sering tidak stabil. Di sinilah `system-pos` punya keunggulan besar: transaksi tetap bisa jalan saat offline, ditambah sistem buka-tutup shift untuk mencegah selisih uang di laci kasir.

## 5. Kesimpulan

Secara teknis dan bisnis, ketiga referensi tersebut punya peran yang berbeda dan tidak bisa diperlakukan sama:

- **`system-pos` (Pondasi Konsep Teknis):** Bukan basis kode yang ideal untuk langsung dirombak karena domain aslinya salon dan masih memiliki banyak masalah teknis. Sebagai programmer, lebih efektif merancang dan membangun aplikasi sendiri sesuai kebutuhan—sambil tetap mengadopsi konsep unggulnya yang sudah terbukti, yaitu **mode _offline-first_** (aman saat internet ruko mati) dan **kontrol buka/tutup shift kasir**.
- **`openfront-barbershop` (Acuan Struktur Bisnis & Data):** Paling pas dijadikan referensi kerangka fitur dan alur data barbershop, terutama pemisahan yang jelas antara **kursi & capster**, **jasa vs produk retail beserta stok**, serta **paket layanan**. Namun, tetap perlu pelokalan bahasa dan penyesuaian alur agar mudah dipakai kasir maupun pelanggan di Indonesia.
- **`Minutes Apps` (Tolak Ukur Pasar Lokal):** Berada di ranah layanan SaaS berbayar (_closed-source_), sehingga tidak relevan dijadikan basis kode. Perannya cukup sebagai tolok ukur fitur yang benar-benar dibutuhkan pemilik barbershop lokal, tampilan kasir yang simpel, **antrean + booking**, **komisi capster otomatis** yang cepat ditarik saat gajian, **pencatatan pengeluaran (_expense_)**, **kuota paket/loyalitas**, dan kesiapan **multi-cabang**.

Jadi dapat saya simpulkan, bangun aplikasi **POS Barbershop di Tablet Android** dengan kode yang bersih sejak awal, menggabungkan **ketangguhan _offline-first_ & shift kasir** ala `system-pos`, **kelengkapan fitur bisnis lokal** ala `Minutes Apps`, serta **struktur data barbershop** ala `openfront-barbershop`.