# Laporan Pengembangan — Fenina Barbershop POS

Transformasi sistem Point of Sale (POS) offline-first berbasis PWA dari repositori `lan090/system-pos` menjadi **Fenina Barbershop POS** yang dioptimalkan untuk operasional barbershop di **tablet Android**, mengacu pada analisis kebutuhan operasional barbershop.

- **Repository Fork:** `https://github.com/RifkySeptianaRizki/system-pos`
- **Periode / Tanggal:** `23 – 29 Desember 2026`
- **Pengembang:** `Rifky Septiana Rizki`
- **Status:** `Selesai (Siap Review)`

---

## 1. Progres Pengembangan

| Tahap / Commit | Hash      | Ringkasan Perubahan                                                                                                                                                                                                                                                                 | Status |
| :------------- | :-------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: |
| Tahap 1        | `310d34f` | Setup Fork, komentar RLS `schema.sql`, & penerusan token sesi `useAuth.ts` ([01-fix-supabase-auth.md](01-fix-supabase-auth.md))                                                                                                                                                     |  [x]   |
| Tahap 2        | `30a7fbd` | Rebrand UI, logo `/fenina-logo.webp`, palet Black/Ivory/Off-White, & terminologi Barbershop ([02-rebrand-barbershop.md](02-rebrand-barbershop.md))                                                                                                                                  |  [x]   |
| Tahap 3        | `ddb2b6d` | Fix `shift_id`, sync offline, `No. Nota` unik, `expected_cash`, Dashboard Owner, total `price * quantity`, & proteksi Void Owner ([03-fix-pos-bugs.md](03-fix-pos-bugs.md))                                                                                                         |  [x]   |
| Tahap 4        | `3ffaa47` | Pilih **Kapster** per item keranjang & papan **Antrean Walk-in** 1-klik masuk kasir ([04-kapster-and-walkin-queue.md](04-kapster-and-walkin-queue.md))                                                                                                                              |  [x]   |
| Tahap 5        | `061e953` | Redesign Bento-grid, collapsible sidebar, floating pill navbar, layout tablet Android (`<=1024px`), POS overhaul, & kirim struk WhatsApp (`wa.me`) ([05-tablet-layout-and-wa-receipt.md](05-tablet-layout-and-wa-receipt.md))                                                       |  [x]   |
| Tahap 6        | `6a0853d` | Tabel **Riwayat Transaksi** + pagination (`Max 10/25/50`), cetak ulang struk, kirim WA, & fix status `Voided`/FK `audit_logs` ([06-transaction-history.md](06-transaction-history.md))                                                                                              |  [x]   |
| Tahap 7        | `e82b611` | Redesign kartu layanan POS (foto dummy, `3×3` tablet, stepper inline), sticky cart, navbar ramping, & polish sidebar ([07-pos-ui-polish.md](07-pos-ui-polish.md))                                                                                                                   |  [x]   |
| Tahap 8        | `5447365` | **Rekap Komisi Kapster + Unduh CSV**, redesign Dashboard Bento 4-Card, & penyeragaman desain tabel ([08-kapster-commission-and-dashboard-redesign.md](08-kapster-commission-and-dashboard-redesign.md))                                                                             |  [x]   |
| Tahap 9        | `e50aa70` | Fix **double-tap tombol bayar** di `3G Slow` (*idempotent lock* & loading state) + polish rasio Metode Pembayaran ([09-fix-double-checkout-idempotency.md](09-fix-double-checkout-idempotency.md))                                                                                  |  [x]   |
| Tahap 10       | `13211b4` | Redesign **Pelanggan**, **Staf & Kapster**, **Katalog Layanan**, **Antrean Walk-in**, **Janji Temu**, **Pengaturan**, tipografi `tabular-nums`, & fix sync `PGRST204` ([10-ui-redesign-and-customer-sync-fix.md](10-ui-redesign-and-customer-sync-fix.md))                          |  [x]   |
| Tahap 11       | `0f7e299` | **Quick Wins:** Edit Layanan di Katalog, sembunyikan `QueueInspector` dari Kasir, hapus sisa warna pink, kunci `audit_logs` append-only, toggle struk `58mm`/`80mm`, wajib pilih Kapster, & polish POS/Dashboard ([11-quick-wins-and-ui-polish.md](11-quick-wins-and-ui-polish.md)) |  [x]   |
| Tahap 12       | `7be8ebb` | **Diskon Manual & Tip Kapster:** Input diskon `Rp`/`%` + catatan & tip kapster (non-omset), modal ringkas, UI keranjang ramping (`Bayar Sekarang`), migrasi SQL trigger, tampil di struk/WA/riwayat, & fix JSDoc ([12-manual-discount-and-tip.md](12-manual-discount-and-tip.md)) |  [x]   |

---

## 2. Yang Diperbaiki

- **Error RLS & Sesi Auth Supabase (`310d34f`):** Memperbaiki error `42501` pada `storage.objects` di `supabase/schema.sql` dan meneruskan `refresh_token` / `setSession` pada `useAuth.ts` agar query terautentikasi tidak terkena `401`.
- **Pelacakan `shift_id`, Sync Offline, `No. Nota`, `expected_cash`, & Dashboard Owner (`ddb2b6d`):** Memastikan `shift_id` terkirim saat online maupun offline, memperbaiki sinkronisasi antrean IndexedDB, mengubah `No. Nota` menjadi unik (`INV-XXXXXXXX`), memperbaiki rumus server `price * quantity`, memperbaiki hitungan `expected_cash` saat tutup shift, memperbaiki agregasi Dashboard Owner berbasis WIB, serta menambahkan proteksi **Void** dengan otorisasi akun/PIN Owner.
- **Bug `audit_logs_performed_by_fkey` & Overwrite Status `Voided` (`6a0853d`):** Membuat migrasi `20261228000001_fix_audit_log_operator_fk.sql`, memperbaiki checkout pelanggan Walk-in (`customer_id: null`), dan mencegah `syncEngine.js` / `src/sw.js` menimpa status `Voided` kembali ke `Draft`.
- **Bug Double-Tap Tombol Bayar di Jaringan Lambat (`e50aa70`):** Menambahkan guard sinkron `isSubmittingRef`, state loading `isCheckingOut`, dan `txId`/`sessionId` idempotent per sesi keranjang pada `POSTerminalView.tsx` & `CartPanel.tsx` sehingga ketukan ganda di `3G Slow` selalu menghasilkan tepat 1 nota (terbukti dari +29 nota duplikat menjadi +1 nota) dan tombol otomatis terbuka kembali jika gagal.
- **Error Sync Pelanggan `PGRST204` & Timezone Janji Temu (`13211b4`):** Menghapus field `email` yang tidak ada di skema tabel `customers` Supabase pada `syncEngine.js`, memperbaiki dropdown aksi tabel agar tidak terpotong `overflow-x-auto`, serta membangun `appointmentTs` dari waktu lokal WIB agar tidak bergeser +7 jam.
- **Keamanan `audit_logs`, Akses `QueueInspector`, & Overflow UI Tablet (`0f7e299`):** Mengunci tabel `audit_logs` menjadi *append-only* (`20261229000001_lock_audit_logs_append_only.sql`), menyembunyikan `QueueInspector` dari akun Kasir, menghapus seluruh sisa warna pink/rose, mewajibkan pemilihan Kapster sebelum checkout, serta memperbaiki overflow pada kartu POS tablet, kartu Metode Pembayaran, dan chart Aktivitas Pendapatan.

---

## 3. Yang Ditambahkan / Diubah

- **Rebrand Penuh Fenina Barbershop (`30a7fbd`):** Palet warna khusus barbershop (`#000000`, `#E6E2D3`, `#EEEEEE`, `#FFFFFF`), logo WebP ringan (`6.1 KB`), dan penyesuaian istilah UI (`Kapster`, `Pelanggan`, `Layanan`).
- **Pilih Kapster per Item & Papan Antrean Walk-in (`3ffaa47`):** Dropdown kapster per item keranjang tersimpan ke `transaction_items.therapist_id` & tercetak di struk, plus papan antrean walk-in dengan aksi 1-klik **Masuk Kasir**.
- **Layout Responsif Tablet Android & Kirim Struk WhatsApp (`061e953`, `e82b611`):** Redesign Bento-grid, sidebar ramping, floating navbar, katalog POS `3×3` tablet dengan keranjang sticky & bottom sheet, touch target ramah sentuh (`>= 44–48px`), serta kirim struk digital via `wa.me`.
- **Riwayat Transaksi & Laporan Komisi Kapster + CSV (`6a0853d`, `5447365`):** Halaman tabel Riwayat Transaksi (pagination, cetak ulang, WA, Void Owner) serta kartu **Rekap Komisi Kapster** di Dashboard Owner dengan rate komisi fleksibel dan ekspor CSV (UTF-8 BOM).
- **Diskon Manual (`Rp`/`%`) & Tip Kapster (`7be8ebb`):** 2 pill ringkas + modal terpisah di keranjang POS untuk input diskon manual + catatan dan tip kapster non-omset, UI keranjang & `PaymentSelector` lebih ramping (`Bayar Sekarang`), migrasi trigger `20261229000002_add_manual_discount_and_tip.sql`, tampilan struk/WA, badge di Riwayat Transaksi, serta fix JSDoc `ts(2339)` di `storageEngine.js`.

---

## 4. Yang Belum Selesai / Rencana Berikutnya

- Pembayaran ganda (*split payment*, misalnya sebagian Tunai dan sebagian QRIS dalam 1 nota).
- Manajemen stok produk retail barbershop (pomade, hair tonic, clay) beserta pengurangan stok otomatis saat checkout.
- Pengaturan persentase komisi kapster yang tersimpan di database Supabase (saat ini tersimpan per perangkat di `localStorage`) serta dukungan persentase berbeda per kapster.
- Penggantian gambar dummy katalog layanan dengan foto asli layanan Fenina Barbershop.

---

## 5. Cara Menjalankan di Lokal

1. Clone repositori fork (`git clone https://github.com/RifkySeptianaRizki/system-pos.git`) dan install dependency (`npm install`).
2. Buat file `.env.local` berisi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` milik project Supabase kamu *(jangan pernah di-commit)*.
3. Jalankan `supabase/schema.sql` beserta file migrasi terbaru (`20261223000001`, `20261223000002`, `20261228000001`, `20261229000001`) di Supabase SQL Editor, lalu deploy Edge Function `authenticate`.
4. Jalankan `npm run dev` dan buka `http://localhost:3000`.

---

## 6. Penggunaan AI

- **Peran AI:** Digunakan sebagai alat bantu diskusi ketika menemui kebingungan pada struktur proyek, membantu menelusuri akar penyebab saat muncul masalah kritis (error RLS, auth session, offline sync, `expected_cash`, dan FK `audit_logs`), serta memberikan rekomendasi perbaikan.
- **Eksekusi & Validasi:** Seluruh eksekusi perubahan, penerapan migrasi SQL/Edge Function di Supabase, pengecekan build (`npx tsc --noEmit`, `npm run build`), pengujian langsung di browser & simulasi tablet Android, serta commit bertahap tetap dijalankan dan dipastikan sendiri oleh pengembang.
