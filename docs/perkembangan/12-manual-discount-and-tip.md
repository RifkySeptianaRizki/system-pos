# 12 — Diskon Manual (`Rp` / `%`) & Tip Kapster (Terpisah dari Omset)

- **Commit:** `7be8ebb` (`feat: manual discount (Rp/%), kapster tip (non-omset), compact cart UI & fix JSDoc type`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menambahkan input **Diskon Manual (`Rp` / `%`)** dan **Tip Kapster** langsung di keranjang Terminal POS (`G-04`, `G-07`) agar kasir dapat memberikan potongan harga fleksibel dan mencatat uang tip kapster secara terpisah dari omset (`total_amount`), tersimpan ke database Supabase (online maupun offline sync), tampil jelas di struk thermal & WhatsApp, serta terbaca di **Riwayat Transaksi**.

---

## 2. Yang Diubah

1. **Migrasi SQL Kolom Diskon Manual & Tip (`supabase/migrations/20261229000002_add_manual_discount_and_tip.sql`):**
   - Menambahkan kolom `discount_amount`, `manual_discount_type` (`'fixed'` | `'percentage'`), `manual_discount_value`, `discount_note`, dan `tip_amount` pada tabel `public.transactions` lengkap dengan CHECK constraint non-negatif.
   - Memperbarui trigger server `fn_recalculate_and_validate_transaction_total()` agar diskon manual diprioritaskan dan tidak di-reset ke `0` saat transaksi menjadi `Done`, sambil menjaga `total_amount` (omset) tetap `subtotal - discount_amount` (**tip terpisah dari omset**).
   - Memperbarui RPC `upsert_transaction()` agar kolom diskon manual & tip tetap utuh saat *offline replay*.
2. **Tipe Data & Offline Sync (`src/types.ts`, `src/utils/syncEngine.js`, `src/sw.js`):**
   - Menambahkan field `manual_discount_type`, `manual_discount_value`, `discount_note`, dan `tip_amount` pada interface `OfflineTransaction` serta payload mutasi `CREATE_TRANSACTION` / `UPDATE_TRANSACTION`.
3. **UI Keranjang Ringkas, Modal Diskon/Tip & Alur Checkout (`src/components/pos/CartPanel.tsx`, `src/components/pos/PaymentSelector.tsx`, `src/components/POSTerminalView.tsx`):**
   - Menambahkan **2 pill ringkas** (`Diskon` dan `Tip Kapster`) yang membuka **modal tengah lega** (`z-[80]`, `max-w-sm`, input `min-h-[48px]`, tombol **Hapus** & **Terapkan**) sehingga daftar item keranjang tidak terhimpit.
   - Mode **Diskon** mendukung toggle `Rp` / `%` (dibatasi maks. `100%` atau `subtotal`) dan catatan opsional; mode **Tip Kapster** mendukung nominal bebas dan tombol cepat `10rb / 20rb / 50rb`.
   - Merampingkan kartu item keranjang (thumbnail `w-10 h-10`, stepper `w-7 h-7`, dropdown Kapster `h-[34px]` tanpa double-caret), ringkasan harga (`Omset`, chip `-Rp`/`+Tip`, **`Total Bayar`**), `PaymentSelector` menjadi segmented pill horizontal, serta mempersingkat tombol `#checkout-btn` menjadi **`Bayar Sekarang`** (dengan peringatan ringkas di dalam tombol saat Kapster belum dipilih).
   - Input diskon & tip otomatis di-reset saat struk ditutup.
4. **Struk Thermal, WhatsApp, Riwayat Transaksi & Fix Tipe JSDoc (`src/components/pos/ReceiptModal.tsx`, `src/components/TransactionHistoryView.tsx`, `src/utils/storageEngine.js`):**
   - Struk cetak, pesan WhatsApp, dan panel hitung kembalian kini menampilkan `Sub Total`, `Diskon` beserta catatan/persentasenya, `Total Layanan`, `Tip Kapster`, `Total Bayar`, `Bayar`, dan `Kembali`.
   - Tabel **Riwayat Transaksi** menambahkan badge ringkas `-Rp ...` (diskon) dan `+Tip ...` di bawah nominal serta meneruskannya saat cetak ulang struk.
   - Memperbaiki anotasi JSDoc `verifyOfflineCredential` di `src/utils/storageEngine.js` (`profile: { id, role, ... } | null`) untuk menghilangkan error `ts(2339)` pada editor VS Code.

---

## 3. File Terdampak
- `supabase/migrations/20261229000002_add_manual_discount_and_tip.sql` *(baru)*
- `src/types.ts`
- `src/utils/syncEngine.js`
- `src/sw.js`
- `src/components/POSTerminalView.tsx`
- `src/components/pos/CartPanel.tsx`
- `src/components/pos/PaymentSelector.tsx`
- `src/components/pos/ReceiptModal.tsx`
- `src/components/TransactionHistoryView.tsx`
- `src/utils/storageEngine.js`

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus **0 error**.
- Terverifikasi di browser (`http://localhost:3000/`, transaksi `INV-7BE8BD5D`, status `Cloud Synced`):
  - `Subtotal Layanan Rp 30.000` − `Diskon (pelanggan setia) Rp 10.000` = `Total Layanan (Omset) Rp 20.000` + `Tip Kapster (Non-omset) Rp 10.000` = **`Total Bayar Rp 30.000`**.
  - Tunai `Rp 50.000` → **`Kembalian Rp 20.000`**, tercetak rapi di PDF thermal `58mm`.
  - Di **Dashboard Owner → Rekap Komisi Kapster**, **Tip (`Rp 10.000`) tidak ikut masuk** ke omset maupun komisi **Alex** (`Rp 30.000`, komisi `10%` = `Rp 3.000`, dihitung dari harga jasa kotor `price_at_sale × quantity` sebelum diskon toko).
- Semua file `.env*` tetap aman di `.gitignore` (`git ls-files .env*` kosong).
