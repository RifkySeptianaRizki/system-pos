# 1. Business Process Flow — `lan090/system-pos`

> Alur kerja aplikasi dari buka kasir sampai tutup shift berdasarkan kode sumber saat ini.

---

## 1.1 Peran Pengguna (Aktor)

| Aktor | Hak Akses di Aplikasi | Catatan Penting |
| :--- | :--- | :--- |
| **Owner / Manager** | Akses penuh: Dashboard laporan, POS Kasir, Data Pelanggan, Katalog Layanan, Jadwal, Manajemen Staf, & Pengaturan. | Belum ada laporan komisi capster. |
| **Kasir / Front Desk** | Buka/tutup shift, transaksi POS, kelola pelanggan & jadwal, unggah bukti transfer offline. | Tombol **Void** (batal nota) masih bisa ditekan Kasir tanpa izin Owner (`ReceiptModal.tsx`), dan tombol tambah/hapus katalog masih terlihat oleh Kasir (`ServiceCatalogView.tsx`). |
| **Terapis (Calon Capster)** | **Tidak punya akun login** — hanya daftar nama untuk jadwal booking. | Belum dipilih saat transaksi kasir (*walk-in*), sehingga komisi capster tidak bisa dihitung. |
| **Pelanggan** | Tersimpan di database pelanggan (atau tamu *walk-in*). Tier loyalitas naik otomatis setelah bayar. | Belum ada kirim struk ke WhatsApp & catatan gaya rambut favorit. |

---

## 1.2 Alur Bisnis End-to-End

```mermaid
flowchart TD
    subgraph S1["1. Akses & Shift"]
        A(["Login Kasir"]) --> B{"Online?"}
        B -- "Ya" --> C["Verifikasi Server"]
        B -- "Tidak" --> D["Verifikasi Lokal"]
        C --> E{"Shift Aktif?"}
        D --> E
        E -- "Belum" --> F["Buka Shift & Modal Awal"]
        F --> G["POS Siap Transaksi"]
        E -- "Sudah" --> G
    end

    subgraph S2["2. Transaksi & Pembayaran"]
        G --> H["Pilih Layanan & Metode Bayar<br/>(Walk-in / dari Booking)"]
        H --> I{"Offline & Non-Tunai?"}
        I -- "Ya" --> J["Input Bukti Transfer / Pengirim"]
        I -- "Tidak" --> K["Checkout"]
        J --> K
        K --> L{"Online?"}
        L -- "Ya" --> M["Simpan ke Server"]
        L -- "Tidak / Gagal" --> N["Masuk Antrean Offline"]
        M --> O["Cetak Struk 58mm"]
        N --> O
    end

    subgraph S3["3. Void & Tutup Shift"]
        O --> P{"Perlu Void?"}
        P -- "Ya (Online)" --> Q["Transaksi Dibatalkan"]
        P -- "Ya (Offline)" --> R["Ditolak — Wajib Online"]
        P -- "Tidak" --> S["Tutup Shift & Hitung Kas"]
    end

    subgraph S4["4. Sinkronisasi Data"]
        N --> T["Auto-Sync saat Online"]
        S --> T
        T -- "Sukses" --> U(["Data Masuk Dashboard Owner"])
        T -- "Gagal Fatal" --> V(["Masuk Karantina / Cek Manual"])
    end
```

---

## 1.3 Siklus Status

### A. Siklus Booking (`Appointment`)
```mermaid
flowchart LR
    S((Start)) --> A(["Scheduled"])
    A -- "Lanjut ke kasir" --> B(["InProgress"])
    B -- "Checkout selesai" --> C(["Done"])
    A -- "Batal / No-show" --> D(["Cancelled"])
    B -- "Batal" --> D
    C --> E((End))
    D --> E
```

### B. Siklus Transaksi & Antrean Offline
```mermaid
flowchart TD
    subgraph S1["1. Keranjang & Checkout"]
        A(["Edit Keranjang"]) --> B{"Koneksi?"}
        B -- "Online" --> C["Draft Online"]
        C -- "Berhasil" --> D(["Selesai / Done"])
        C -- "Gagal" --> E["Antrean Offline"]
        B -- "Offline" --> E
    end

    subgraph S2["2. Sinkronisasi Offline"]
        E --> F["Proses Sync"]
        F -- "Sukses" --> D
        F -- "Gagal Sementara" --> E
        F -- "Gagal Fatal" --> G["Karantina"]
        G -- "Coba Ulang" --> E
        G -- "Hapus" --> H(["Dibuang"])
    end

    subgraph S3["3. Pembatalan"]
        D -- "Void Online" --> I(["Dibatalkan / Voided"])
    end
```

---

## 1.4 Rangkuman Alur & Temuan Penting

1. **Login Bisa Offline:** Kasir/Owner yang sudah pernah login saat online bisa tetap masuk saat internet mati.
2. **Wajib Buka Shift:** Kasir harus isi nama petugas dan uang modal awal di laci sebelum bisa melayani transaksi. Saat tutup toko, kasir menghitung uang fisik laci.
3. **Transaksi Tahan Offline:** Kalau internet putus, transaksi disimpan sementara di memori browser dan otomatis dikirim ke server saat internet menyala lagi. Khusus QRIS/Transfer saat offline, wajib isi nama pengirim atau foto struk.
4. **Celah Utama yang Perlu Diperbaiki:**
   - Transaksi belum mencatat **capster** dan **ID shift** (`POSTerminalView.tsx`).
   - Tombol **Void** (pembatalan) belum dikunci khusus Owner (`ReceiptModal.tsx`).
   - Tombol bayar belum dikunci saat ditekan cepat 2 kali (*double-tap*).
