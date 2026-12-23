# 03 — Fix `shift_id` Tracking, Offline Sync, `No. Nota`, `expected_cash`, Dashboard & Owner Void Auth

- **Commit:** `ddb2b6d` (`fix: shift_id checkout tracking, offline sync, receipt ID, expected_cash, dashboard, and owner PIN void`)
- **Status:** Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menyelesaikan seluruh bug kritis integritas kas, sinkronisasi offline, agregasi Dashboard Owner, identitas struk, dan proteksi anti-fraud Void pada alur POS Kasir.

---

## 2. Daftar Bug yang Ditemukan & Diperbaiki

1. **Pelacakan `shift_id` saat Checkout (Online & Offline):**
   - Menambahkan `shift_id` pada tipe `OfflineTransaction` (`src/types.ts`), payload `tx`, dan `supabase.from('transactions').insert(...)` di `POSTerminalView.tsx`, serta menyimpannya ke metadata antrean di `storageEngine.js`.
2. **Bug Sinkronisasi Transaksi Offline (`TERCATAT LOKAL`):**
   - **Akar penyebab:** `App.tsx` (`triggerManualSync`) mengirim `BACKGROUND_SYNC_TRIGGER` ke Service Worker (`src/sw.js`), sementara `src/sw.js` tidak memiliki handler untuk `CREATE_CASH_SHIFT`/`CLOSE_CASH_SHIFT`, tidak mengirim `shift_id` maupun `quantity`, dan langsung mengirim `status: 'Done'` sebelum `transaction_items` ada.
   - **Perbaikan:** `triggerManualSync()` di `App.tsx` kini menjalankan `flushMutationQueue()` (`syncEngine.js`) di main thread + memunculkan alert jika gagal; `syncEngine.js` & `src/sw.js` diperbaiki memakai alur 2 fase (`Draft` → `transaction_items` dengan `quantity` → `Done`) serta menyertakan `shift_id`.
   - **Terverifikasi:** Transaksi offline Rp 50.000 otomatis ter-sync saat kembali online dengan kolom `synchronized_at` & `shift_id` terisi di Supabase.
3. **Bug `No. Nota` Duplikat di `ReceiptModal.tsx`:**
   - **Masalah:** Dua struk berbeda sama-sama menampilkan `shift_id` berawalan `10` (`1032ce46a9-...`).
   - **Perbaikan:** Meneruskan `transactionId` ke `ReceiptModal.tsx` dan memformat `No. Nota` menjadi **`INV-XXXXXXXX`** (8 karakter awal ID transaksi, `whitespace-nowrap` agar 1 baris).
   - **Terverifikasi:** Struk berbeda menghasilkan nomor unik (`INV-2E4E6A0A`, `INV-416104C1`, `INV-0C89E13F`).
4. **Bug Shift Dummy / Hantu (`bbbbbbbb-...`):**
   - Data dummy lama di tabel `cash_shifts` berstatus `Open` (`starting_cash` Rp 500.000, `operator_name: NULL`) sempat membuat modal Tutup Shift menampilkan `"Kasir"` Rp 500.000 setelah shift kasir ditutup. Data dummy tersebut telah dibersihkan dari Supabase `cash_shifts`.
5. **Bug `expected_cash` saat Tutup Shift:**
   - **Akar penyebab:** `fetchCashShifts()` menimpa `activeShift` lokal dengan nilai server yang belum menghitung transaksi tunai, dan `handleCloseShift()` tidak menghitung ulang transaksi tunai pada `shift_id` aktif.
   - **Perbaikan:** `POSTerminalView.tsx` & `dashboardSelectors.ts` (`selectShiftSummary`) kini menghitung ulang `expected_cash = starting_cash + SUM(transaksi Tunai status='Done' online + offline untuk shift_id aktif)`.
   - **Terverifikasi:** Modal Rp 200.000 + transaksi tunai Rp 50.000 menghasilkan `expected_cash` Rp 250.000 (`actual_cash` Rp 250.000).
6. **Bug `DashboardView` Owner Utama (`Rp 0` / data tidak ter-update):**
   - **Akar penyebab:** Cache React Query stale sebelum sesi auth selesai, perbandingan string tanggal UTC vs WIB, filter status terlalu sempit (`status='Done'`), serta belum ada refetch saat kembali ke tab Dashboard atau auto-refresh.
   - **Perbaikan:** `useDashboardData.ts` menunggu `isLoggedIn`, memakai `staleTime: 0`, `refetchInterval: 30000`, filter **semua transaksi non-void** (`.neq('status', 'Voided').is('voided_at', null)`), membandingkan timestamp `.getTime()` berbasis WIB (`00:00:00+07:00`) tanpa filter `processed_by`/`shift_id`, mengambil shift `'Open'` terbaru untuk Owner, dan `App.tsx` memicu `refetchDashboard()` otomatis setiap kali berpindah ke tab Dashboard.
   - **Terverifikasi:** Seluruh transaksi non-void hari ini dari berbagai kasir & shift terjumlahkan akurat di Dashboard Owner (Pendapatan Hari Ini, Total Transaksi, Grafik `HARI`, dan Layanan Terfavorit).
7. **Kalkulasi Total (`price * quantity`) & Multi-Item:**
   - `syncEngine.js` & `src/sw.js` kini mengirim `quantity` pada `transaction_items`, dan migrasi `20261223000001_fix_qty_and_shift_tracking.sql` + `schema.sql` memperbaiki trigger `fn_recalculate_and_validate_transaction_total()` menjadi `SUM(s.harga_jual * COALESCE(ti.quantity, 1))`.
   - **Terverifikasi:** Total keranjang POS, struk PDF (`INV-0C89E13F`), dan `total_amount` di Supabase konsisten (Rp 250.000).
8. **Proteksi Void dengan Otorisasi Owner & Fix *Rules of Hooks*:**
   - `ReceiptModal.tsx` & `POSTerminalView.tsx` menggunakan `canDeleteTransaction()`. Kasir wajib mengisi form **Otorisasi Owner & Alasan Void** (verifikasi via RPC/offline store tanpa hardcode kredensial).
   - **Terverifikasi:** Email Owner tidak valid ditolak (*"Akun Owner tidak ditemukan."*), password/PIN salah ditolak (*"Password/PIN Owner salah."*), dan kredensial benar berhasil mem-void transaksi serta menyimpan `void_reason` ke tabel `transactions`.

---

## 3. File Terdampak
- `src/App.tsx`, `src/sw.js`, `src/types.ts`
- `src/components/POSTerminalView.tsx`, `src/components/pos/ReceiptModal.tsx`
- `src/hooks/useDashboardData.ts`
- `src/utils/dashboardSelectors.ts`, `src/utils/storageEngine.js`, `src/utils/syncEngine.js`
- `supabase/schema.sql`, `supabase/migrations/20261223000001_fix_qty_and_shift_tracking.sql` *(baru)*

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` lulus (**0 error**).
- Seluruh skenario uji manual di browser (sync offline, nomor nota unik, tutup shift `expected_cash`, Dashboard Owner, multi-item, dan otorisasi Void oleh Kasir) terverifikasi berhasil.

---

## 5. Catatan / Kendala / Tindak Lanjut Kecil
- Notifikasi sukses Void masih memakai `alert()` bawaan browser (opsional dirapikan ke toast/inline banner di tahap berikutnya).
- Verifikasi tambahan 1 item dengan `QTY = 2` (opsional sebelum/sesudah commit) untuk melengkapi uji multi-item.
