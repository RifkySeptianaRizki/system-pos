# 09 — Fix Double-Tap Tombol Bayar (Idempotent Checkout Lock) & Polish Metode Pembayaran

- **Commit:** `e50aa70` (`fix: prevent duplicate transactions on double-tap checkout with idempotent lock`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menindaklanjuti skenario uji lapangan (**tombol bayar ditekan dua kali / berulang cepat pada jaringan lambat `3G Slow`**) agar setiap sesi checkout selalu menghasilkan **tepat 1 nota** di database `transactions`, tombol terkunci selama proses berlangsung, dan otomatis terbuka kembali bila pembayaran gagal.

---

## 2. Bukti Uji *Before Fix* (Reproduksi Masalah di `3G Slow`)

Pengujian dilakukan di `http://localhost:3000/` dengan Chrome DevTools Network disetel ke **`3G Slow`**:

- **Kondisi Awal:** Shift `Owner Utama` memiliki Modal Awal **Rp 10.000** dan Ekspektasi Kas **Rp 10.000**. Keranjang berisi 1 layanan (`Kid's Haircut (Short/Min)` **Rp 75.000**, Kapster `Dewi`, Metode `Tunai`).
- **Perilaku Sebelum Perbaikan:**
  - Tombol `CHECKOUT & PRINT STRUK` tetap aktif saat request masih `(pending)`, sehingga ketukan cepat memicu banyak panggilan `handleCheckout()` paralel (terlihat tumpukan request `set_current_operator (pending)` di Network tab).
  - Modal struk sempat menampilkan **`INV-D4A52F1B`** lalu beberapa detik kemudian **tertimpa sendiri** menjadi **`INV-1114179B`**.
  - **Tabel `public.transactions` Supabase:** Masuk **29 baris duplikat** (`75000.00`, `shift_id: f4d8c6c9-...`) hanya dalam **4,2 detik** (`07:22:28.302` s/d `07:22:32.511 UTC`), masing-masing dengan **`session_id` UUID berbeda** (`8a89a06e-...`, `92e37b44-...`, `df1fd6b2-...`, dst.).
  - **Dampak di Aplikasi:** Nota selesai di Riwayat Transaksi melonjak dari `3` menjadi **`32 Nota`**, dan Ekspektasi Kas di Dashboard meledak dari **Rp 10.000** menjadi **Rp 2.185.000** (`10.000 + 29 × 75.000`).

### Lampiran Screenshot *Before Fix*
| Tahap | Bukti Visual |
| :--- | :--- |
| **1. Kondisi Awal (Shift Rp 10.000, 3G)** | ![Before 1 - Dashboard Awal](evidence/09-double-tap-checkout/before-01-dashboard-initial.jpg) |
| **2. Double-Tap di `3G Slow` (Tombol Tidak Terkunci)** | ![Before 2 - Double Tap Pending](evidence/09-double-tap-checkout/before-02-pos-double-tap-pending.jpg) |
| **3. Struk Awal (`INV-D4A52F1B`)** | ![Before 3 - Struk Pertama](evidence/09-double-tap-checkout/before-03-receipt-first-inv.jpg) |
| **4. Struk Tertimpa (`INV-1114179B`)** | ![Before 4 - Struk Tertimpa](evidence/09-double-tap-checkout/before-04-receipt-overwritten-inv.jpg) |
| **5. Ekspektasi Kas Meledak (Rp 2.185.000)** | ![Before 5 - Dashboard Kas Meledak](evidence/09-double-tap-checkout/before-05-dashboard-exploded-cash.jpg) |
| **6. Riwayat Transaksi Penuh Nota Kembar** | ![Before 6 - Riwayat Duplikat](evidence/09-double-tap-checkout/before-06-history-duplicate-rows.jpg) |
| **7. Supabase `public.transactions` (+29 Baris Duplikat)** | ![Before 7 - Supabase 29 Duplikat](evidence/09-double-tap-checkout/before-07-supabase-29-duplicates.jpg) |

### Akar Penyebab
1. `POSTerminalView.tsx`: `txId` dan `sessionId` dibuat baru (`crypto.randomUUID()`) pada setiap pemanggilan `handleCheckout()` tanpa *in-flight lock* sinkron, sehingga proteksi *idempotency* database tidak dapat mencegah duplikasi.
2. `CartPanel.tsx`: Tombol `#checkout-btn` tidak memiliki state `isCheckingOut` untuk men-`disabled` tombol selama request masih berjalan.

---

## 3. Yang Diubah

1. **Lock Sinkron & Idempotent Session ID (`src/components/POSTerminalView.tsx`):**
   - Menambahkan guard sinkron `isSubmittingRef.current` + state `isCheckingOut` di baris pertama `handleCheckout()` sehingga ketukan ke-2 dst. langsung diabaikan sebelum React sempat re-render.
   - Menyimpan pasangan `txId` & `sessionId` di `pendingCheckoutIdsRef` (1 pasang UUID per sesi keranjang) yang baru di-reset setelah transaksi selesai atau keranjang dikosongkan.
   - Menangani error `23505` (*unique violation*) secara *idempotent* bila terjadi retry dengan ID yang sama.
   - Membungkus seluruh alur dalam `try / catch / finally` agar lock selalu dilepas (`isSubmittingRef.current = false`, `setIsCheckingOut(false)`) jika pembayaran gagal, sehingga tombol bayar bisa langsung dipakai kembali.
2. **State Loading Tombol Bayar (`src/components/pos/CartPanel.tsx`):**
   - Menambahkan prop `isCheckingOut` pada `#checkout-btn` (`disabled`, `aria-busy="true"`) dengan ikon spinner + teks **`Memproses Pembayaran...`**, serta menyembunyikan teks peringatan verifikasi offline saat sedang memproses (`!isCheckingOut`).
3. **Bonus Perbaikan Tampilan Metode Pembayaran (`src/components/DashboardView.tsx`):**
   - Memperbaiki legenda kartu **Metode Pembayaran** agar menampilkan bar rasio + persentase (`97%`, `3%`, `0%`) sesuai bentuk data `paymentMethodSplits` (sebelumnya sempat tercetak dengan prefiks `Rp`).

---

## 4. Bukti Uji *After Fix* (Verifikasi Ulang di `3G Slow`)

Pengujian ulang dilakukan kembali pada **`3G Slow`** dengan 1 item (`Pony / Bangs (Long/Max)` **Rp 50.000**, Metode `Tunai`) sambil mengetuk tombol bayar berulang cepat:

| Aspek Pengujian | Sebelum Perbaikan (*Before*) | Sesudah Perbaikan (*After*) |
| :--- | :--- | :--- |
| **Perilaku Tombol Bayar** | Tetap aktif saat `(pending)`, bisa ditekan berkali-kali | Langsung terkunci (`disabled`) + spinner **`MEMPROSES PEMBAYARAN...`** |
| **Request Network (`3G Slow`)** | Banyak `POST transactions` & `set_current_operator` paralel | Tepat **1× `POST transactions` (`201`)** & **1× `POST transaction_items` (`201`)** |
| **Struk yang Muncul** | Berubah sendiri (`INV-D4A52F1B` → `INV-1114179B`) | **1 struk stabil** (`INV-694EA2EE`, 14:35 WIB, `CLOUD SYNCED`) |
| **Baris Baru di `public.transactions`** | **+29 baris** dalam 4,2 detik (29 `session_id` berbeda) | **+1 baris saja** (`64` → **`65 records`**, `session_id: 41e57dbe-...`) |
| **Riwayat Transaksi** | Melonjak `3` → `32 Nota` | Bertambah tepat **+1 nota** (`32` → **`33 Nota`**, Omset `+Rp 50.000`) |

### Lampiran Screenshot *After Fix*
| Tahap | Bukti Visual |
| :--- | :--- |
| **1. Tombol Terkunci `MEMPROSES PEMBAYARAN...` + 1× POST `201`** | ![After 1 - Tombol Terkunci](evidence/09-double-tap-checkout/after-01-button-locked-single-post.jpg) |
| **2. 1 Struk Stabil (`INV-694EA2EE`, Rp 50.000)** | ![After 2 - Struk Tunggal](evidence/09-double-tap-checkout/after-02-single-receipt-inv.jpg) |
| **3. Supabase `public.transactions` (+1 Baris: `64 → 65 records`)** | ![After 3 - Supabase 1 Baris](evidence/09-double-tap-checkout/after-03-supabase-single-row.jpg) |
| **4. Riwayat Transaksi (+1 Nota: `32 → 33 Nota`)** | ![After 4 - Riwayat 1 Nota](evidence/09-double-tap-checkout/after-04-history-single-row.jpg) |

---

## 5. File Terdampak
- `src/components/POSTerminalView.tsx`
- `src/components/pos/CartPanel.tsx`
- `src/components/DashboardView.tsx`

---

## 6. Hasil Build
- `npx tsc --noEmit` & `npm run build` lulus **0 error**.
