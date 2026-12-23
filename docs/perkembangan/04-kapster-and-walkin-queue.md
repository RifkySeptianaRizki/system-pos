# 04 — Assign Kapster per Item Keranjang & Papan Antrean Walk-in

- **Commit:** `3ffaa47` (`feat: assign kapster per cart item and walk-in queue board`)
- **Status:**  Selesai & sudah di-push ke `origin/main` (`RifkySeptianaRizki/system-pos`)

---

## 1. Tujuan Perubahan
Menambahkan 2 fitur operasional inti Barbershop:
1. Pemilihan **Kapster** di setiap item layanan pada keranjang kasir agar setiap transaksi tercatat siapa Kapster yang mengerjakan (siap untuk perhitungan komisi).
2. Papan **Antrean Walk-in & Kursi Kapster** terintegrasi yang ringan, tahan offline, tidak bentrok dengan `Matriks Janji Temu`, dan mendukung **1 klik "Masuk Kasir"**.

---

## 2. Yang Diubah

1. **Skema Database (`therapist_id` pada `transaction_items`):**
   - Menambahkan migrasi aman & idempotent `supabase/migrations/20261223000002_add_therapist_id_to_transaction_items.sql` (kolom `therapist_id UUID NULL REFERENCES therapists(id) ON DELETE SET NULL` + partial index) dan memperbarui `supabase/schema.sql`.
2. **Dropdown Pilih Kapster per Item (`CartPanel.tsx`, `POSTerminalView.tsx`, `ReceiptModal.tsx`):**
   - Menambahkan `therapist_id` & `therapist_name` pada `CartItem` dan `OfflineTransactionItem` (`src/types.ts`).
   - Setiap item di `CartPanel.tsx` kini menampilkan dropdown sentuh (`min-h-[38px]`) berisi daftar Kapster aktif dari tabel `therapists`.
   - `POSTerminalView.tsx` (online), `syncEngine.js` (offline sync), dan `src/sw.js` ikut mengirim `therapist_id` saat menyisipkan `transaction_items`.
   - `ReceiptModal.tsx` menampilkan baris `Kapster: <nama>` secara ringkas di bawah nama layanan pada struk bila dipilih.
3. **Papan Antrean Walk-in (`WalkInQueueView.tsx`, `Sidebar.tsx`, `App.tsx`):**
   - Membuat komponen `WalkInQueueView.tsx` dengan palet **Fenina Barbershop** (`#000000`, `#E6E2D3`, `#EEEEEE`, `#FFFFFF`) dan tombol ramah sentuh (`min-h-[44px]`).
   - Menampilkan ringkasan status kursi tiap Kapster (`Tersedia` vs `Sibuk`), form tambah antrean cepat (nama default `Walk-in`, layanan opsional, kapster opsional / `Otomatis`), filter status (`Menunggu` → `Sedang Dilayani` → `Selesai`), dan tombol **1 klik "Masuk Kasir"** yang mengisi keranjang POS beserta layanan & Kapster terpilih.
   - Data antrean disimpan lokal di `localStorage` (`fenina_walkin_queue_v1`) agar terpisah bersih dari tabel `appointments` dan tidak bentrok dengan trigger overlap `Matriks Janji Temu`.

---

## 3. File Terdampak
- `supabase/migrations/20261223000002_add_therapist_id_to_transaction_items.sql` *(baru)*, `supabase/schema.sql`
- `src/types.ts`, `src/App.tsx`, `src/sw.js`, `src/utils/syncEngine.js`
- `src/components/WalkInQueueView.tsx` *(baru)*, `src/components/Sidebar.tsx`, `src/components/POSTerminalView.tsx`
- `src/components/pos/CartPanel.tsx`, `src/components/pos/ReceiptModal.tsx`

---

## 4. Hasil Uji
- `npx tsc --noEmit` & `npm run build` dijalankan untuk memastikan kompilasi TypeScript dan bundle PWA bebas error.

---

## 5. Catatan / Kendala
- Wajib menjalankan migrasi `supabase/migrations/20261223000002_add_therapist_id_to_transaction_items.sql` di **Supabase SQL Editor** sebelum mengetes checkout dengan Kapster terpilih.
- Antrean Walk-in saat ini tersimpan di `localStorage` per perangkat kasir (siap ditingkatkan ke tabel Supabase terpisah bila ke depan memakai multi-tablet bersamaan).
