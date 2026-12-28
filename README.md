# AuraDesk — Offline-First POS & Salon Management System (PWA)

<div align="center">

![React 19](https://img.shields.io/badge/React-19.0.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PWA Ready](https://img.shields.io/badge/PWA-Standalone_App-D98897?style=for-the-badge&logo=pwa&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-Unit_Tested-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.style=for-the-badge)

<p align="center">
  <b>AuraDesk</b> is an enterprise-grade, offline-first Point of Sale (POS) and appointment scheduling Progressive Web Application custom-designed for <i>Fenina Salon & Reflexology</i>.
</p>

</div>

---

## 🌟 Key Features

### 🛒 1. Smart POS Terminal
- **Fast Cart Management**: Instant service and product selection with real-time Rupiah calculations.
- **Loyalty Tier Discounts**: Automatic discount application based on customer tiers (Silver, Gold 5%, Platinum 10%).
- **Split Payment Methods**: Supports cash, QRIS, debit/credit cards, and manual bank transfer proof.
- **Thermal Receipt Printing**: Instant print preview formatted for standard 58mm/80mm thermal receipt printers.

### 📶 2. Reliable Offline-First Architecture
- **Local Cache & Queue**: All operational transactions, appointments, and customer modifications are instantly persisted locally using **IndexedDB**.
- **AES-GCM Encryption**: Encrypted queue storage ensuring zero sensitive data exposure during offline periods.
- **FIFO Auto-Sync**: Automatic background synchronization to Supabase cloud as soon as network connectivity is restored.

### 📱 3. Native Progressive Web App (PWA)
- **Installable Desktop & Mobile App**: Built-in PWA configuration allowing one-click installation to Windows, macOS, Android, and iOS home screens.
- **Dedicated Install Interface**: Integrated settings panel detecting standalone execution mode, native install prompts, and step-by-step iOS Safari guides.
- **Service Worker Cache**: Fast app loading and offline static asset serving via `vite-plugin-pwa`.

### 📅 4. Booking & Appointment Matrix
- **Visual Therapist Matrix**: Real-time daily timeline tracking slots across all active therapists.
- **Status Workflow**: Seamless lifecycle management (`Scheduled` ➔ `In Progress` ➔ `Done` / `Cancelled`).
- **One-Click Checkout Transfer**: Move appointment details straight to the POS cart for immediate settlement.

### 👥 5. Customer Database & Staff RBAC
- **Customer CRM**: Comprehensive tracking of customer visits, total spend, and automated tier upgrades via Supabase database triggers.
- **Role-Based Access Control (RBAC)**: Strict role boundaries for `Owner/Manager`, `Kasir/Front Desk`, and `Terapis`.

---

## 🏗️ System Architecture

```
                               ┌────────────────────────────────┐
                               │     AuraDesk React 19 PWA      │
                               └───────────────┬────────────────┘
                                               │
                                 ┌─────────────┴─────────────┐
                                 ▼                           ▼
                     ┌───────────────────────┐   ┌───────────────────────┐
                     │ IndexedDB Local Queue │   │   React Query Cache   │
                     │  (AES-GCM Encrypted)  │   │  (Offline-First Store)│
                     └───────────┬───────────┘   └───────────┬───────────┘
                                 │                           │
                                 │ (Network Status Check)    │
                                 ├─────────── Offline ───────┤ (Reads from local DB)
                                 │                           │
                                 ▼ (FIFO Sync when Online)   │
                     ┌───────────────────────────────────────▼───┐
                     │          Supabase Cloud Backend           │
                     │  (PostgreSQL, Row-Level Security, Auth)   │
                     └───────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack & Dependencies

- **Frontend Core**: React 19, TypeScript ~5.8, Vite 6.2
- **Styling**: Tailwind CSS v4, Lucide React Icons, Motion (Framer Motion)
- **Database & Sync**: Supabase JS SDK, `idb` (IndexedDB Wrapper), TanStack Query v5
- **Testing**: Vitest (Unit Tests), Playwright (E2E Tests)
- **Deployment**: Vercel / Netlify / Nginx PWA Ready

---

## 📋 Progres Pengembangan

Transformasi aplikasi menjadi **Fenina Barbershop POS** dicatat per commit di [docs/perkembangan/README.md](docs/perkembangan/README.md):

| Tahap / Commit | Status | Ringkasan |
| :--- | :---: | :--- |
| Commit 1 (`310d34f`) | ✅ | Setup Fork, komentar RLS `schema.sql`, & penerusan token sesi `useAuth.ts` |
| Commit 2 (`30a7fbd`) | ✅ | Rebrand UI **Fenina Barbershop**, logo WebP (`6.1 KB`), & terminologi Barbershop |
| Commit 3 (`ddb2b6d`) | ✅ | Fix `shift_id`, sync offline, `No. Nota` unik (`INV-XXXXXXXX`), `expected_cash`, Dashboard Owner, total `price * quantity`, & proteksi Void Owner |
| Commit 4 (`3ffaa47`) | ✅ | Dropdown **Pilih Kapster** per item keranjang (`transaction_items.therapist_id`) & papan **Antrean Walk-in** 1-klik masuk kasir |
| Commit 5 (`061e953`) | ✅ | Redesign Bento-grid, collapsible sidebar, floating pill navbar, layout tablet Android (`<=1024px`), POS overhaul, & kirim struk WhatsApp (`wa.me`) |
| Commit 6 (`6a0853d`) | ✅ | Tabel **Riwayat Transaksi** + pagination (`Max 10/25/50`), cetak ulang struk, kirim WA, & fix status `Voided`/FK `audit_logs` |
| Commit 7 (`e82b611`) | ✅ | Redesign kartu layanan POS (foto dummy, `3×3` tablet, stepper inline), sticky cart, navbar ramping, & polish sidebar |

### Yang Diperbaiki & Ditambahkan
- Komentar RLS `storage.objects` di `supabase/schema.sql` dan penerusan `refresh_token` / `setSession` di `useAuth.ts` (`310d34f`).
- Rebrand penuh menjadi **Fenina Barbershop** dengan logo WebP (`6.1 KB`), palet **Black / Ivory / Off-White / White**, dan terminologi Barbershop (`30a7fbd`).
- Pelacakan `shift_id` pada transaksi online & offline, perbaikan alur sinkronisasi offline (`App.tsx`, `syncEngine.js`, `src/sw.js`), dan pembersihan data shift dummy `bbbbbbbb-...`.
- Perbaikan `No. Nota` unik di `ReceiptModal.tsx` (`INV-XXXXXXXX`), perhitungan ulang `expected_cash` saat tutup shift (`starting_cash + transaksi Tunai shift aktif`), agregasi Dashboard Owner seluruh toko berbasis WIB, rumus total server `price * quantity`, serta proteksi tombol **Void** dengan otorisasi akun/PIN Owner + perbaikan *Rules of Hooks* (`ddb2b6d`).
- Penambahan dropdown **Pilih Kapster** per item di keranjang kasir (tersimpan ke `transaction_items.therapist_id` & tampil di struk) serta halaman **Antrean Walk-in & Kursi Kapster** dengan tombol 1-klik **Masuk Kasir** (`3ffaa47`).
- Redesign UI **Bento-grid** berpalet Fenina (collapsible sidebar `#000000`, floating pill navbar dengan dropdown notifikasi & profil, kartu `rounded-3xl`, dark card **Grafik Pendapatan**), layout responsif **tablet Android (`<=1024px`)** tanpa duplikasi navigasi, overhaul POS (filter kategori pill, kartu keranjang 2 baris, bottom sheet `z-[60]`), *touch target* minimal `48px`, serta modal struk 2 kolom dengan tombol **Kirim Struk via WhatsApp (`wa.me`)** (`061e953`).
- Penambahan halaman **Riwayat Transaksi** (`TransactionHistoryView.tsx`) berbentuk tabel rapi dengan pagination (`Max 10/25/50/Semua`), filter tanggal WIB & status, pencarian nota/pelanggan/kapster, aksi **Cetak Ulang Struk**, **Kirim WA**, **Void Otorisasi Owner**, serta perbaikan bug FK `audit_logs` & status `Voided` (`6a0853d`).
- Redesign kartu layanan POS (`3×3` tablet, foto dummy dengan fallback SVG offline-safe, stepper inline), thumbnail keranjang & sticky cart (`overflow-x-clip`), kartu metode bayar 3 kolom, navbar ramping `44px`, tombol **Selesai** di `ReceiptModal`, serta perampingan Sidebar (`e82b611`).

### Yang Belum Selesai
- Laporan komisi / bagi hasil **Kapster** dari `transaction_items.therapist_id`.
- *Split payment* dan manajemen stok produk retail (pomade, hair tonic, dll.).

### Penggunaan AI
- Dibantu AI assistant (Antigravity) untuk audit kode awal, dokumentasi (`docs/analysis/`, `docs/perkembangan/`), rebrand UI, perbaikan bug kritis (`ddb2b6d`), fitur **Pilih Kapster & Antrean Walk-in** (`3ffaa47`), serta redesign Bento-grid responsif tablet Android & kirim struk WhatsApp.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and `npm`

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/lan090/system-pos.git
   cd system-pos
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env.local` file in the root directory:
   ```env
   VITE_SUPABASE_URL=https://your-supabase-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

4. **Start Development Server:**
   ```bash
   npm run dev
   ```
   The application will be accessible at `http://localhost:3000`.

---

## 📦 Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Runs the development server with HMR on port 3000 |
| `npm run build` | Builds the production bundle & PWA service worker |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs TypeScript type-checking without emitting files |
| `npx vitest run` | Executes all unit test suites using Vitest |
| `npm run test:e2e` | Runs end-to-end integration tests using Playwright |

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
