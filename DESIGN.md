# Cakepin Design System (`DESIGN.md`)

**Produk:** Cakepin (karya Padepokan 79, Bandung)
**Tagline:** "Kasir buat yang bikin orang cakep."
**Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 1`

## 1. Identitas Visual & Logo
- **Emblem CKPN:** Perisai geometris dengan siluet atap Gedung Sate, bintang kilau di atas, dan garis barber biru-merah pada huruf K.
  - **Sidebar Gelap / Dark Panel:** `/black.png` (latar `#121212`, emblem putih dengan garis barber biru-merah utuh).
  - **Permukaan Terang / Favicon / App Icon:** `/white.png` (latar warm cream dengan emblem `#121212` dan garis barber biru-merah).
  - **Struk Thermal 58/80mm:** `/white.png` dengan filter monokrom hitam solid 1-warna (`grayscale(1) contrast(1000%)` saat cetak).

## 2. Color Tokens
| Token | Hex | Peran |
| :--- | :--- | :--- |
| `--color-primary` | `#121212` | Charcoal / Hitam utama (sidebar, CTA utama, teks utama, kartu hero) |
| `--color-background` | `#F6F1EA` | Warm Cream (kanvas utama aplikasi & permukaan sekunder hangat) |
| `--color-surface` | `#FFFFFF` | Putih bersih (kartu data, input, modal) |
| `--color-sage` | `#6E8874` | Muted Sage Green (aksen merek, status Sync Sehat / Online, indikator aktif) |
| `--color-peach` | `#F2C9B8` | Soft Peach (highlight lembut, badge aktif, aksen sekunder hangat) |
| `--color-border` | `#E4DDD3` | Border tipis hangat yang selaras dengan Warm Cream |
| `--color-success` | `#2F6F4E` | Status sukses / kas sesuai |
| `--color-warning` | `#B45309` | Peringatan plafon diskon / antrean sync tertunda |
| `--color-danger` | `#DC2626` | Void, selisih kas defisit, error kritis |

## 3. Tipografi
- **Font Family:** `"Garet", "Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif`
- **Angka & Nominal:** Wajib menggunakan `font-variant-numeric: tabular-nums` (`tabular-nums`) untuk seluruh nominal Rupiah, persentase komisi, durasi, dan waktu.
- **Hirarki:** Judul halaman tegas (`extrabold`, `tracking-tight`), label metadata ringkas (`text-xs`), tanpa uppercase tracking ekstrem yang mengganggu keterbacaan.

## 4. Komponen & Aturan Interaksi
- **Radius:** Kartu utama `rounded-2xl` / `rounded-3xl`, input `rounded-xl`, tombol aksi utama `rounded-xl` atau `rounded-full` secara konsisten.
- **Kontras:** Minimal WCAG AA (4.5:1 untuk teks normal, 3:1 untuk teks besar).
- **Aksesibilitas:** Target sentuh minimal `44px`, `cursor: pointer` pada kontrol aktif, `focus-visible` ring jelas, dan hormati `prefers-reduced-motion: reduce`.
