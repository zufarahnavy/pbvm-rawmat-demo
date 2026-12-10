# Panduan Instalasi — Monitoring Raw Material PBVM v2 (Tahap A)

Aplikasi ini terdiri dari dua bagian:

| Bagian | Isi | Dipasang di |
|---|---|---|
| **Backend** | 6 berkas: `appsscript.json`, `Kode.gs`, `Logika_1_Inti.gs`, `Logika_2_Sinkron.gs`, `Logika_3_Model.gs`, `Logika_4_Aksi.gs` | Google Apps Script (akun Google pemilik aplikasi) |
| **Frontend** | Isi berkas `pbvm-rawmat.zip` (folder ini) | GitHub Pages |

Perkiraan waktu: 45–60 menit. Kerjakan di laptop.

> **Mode demo.** Selama `js/config.js` belum diisi alamat backend, aplikasi berjalan dalam mode demo dengan data contoh di peramban. Akun demo: `supervisor`, `staf1`, `manajemen`, semuanya dengan PIN `123456`. Anda juga bisa membuka mode demo kapan saja dengan menambahkan `?demo=1` di alamat.

---

## A. Backend (Google Apps Script)

### A1. Siapkan spreadsheet sumber
1. Pastikan kedua spreadsheet client (**Transaksi Barang Masuk & Keluar PBVM 2026** dan **Jadwal Preparasi 2026**) berbentuk **Google Sheets**, bukan berkas `.xlsx` yang hanya diunggah ke Drive. Bila masih `.xlsx`: buka berkasnya → **File → Simpan sebagai Google Spreadsheet**.
2. Akun Google pemilik aplikasi minimal punya akses **Lihat** ke kedua spreadsheet. Aplikasi hanya membaca; tidak pernah menulis ke spreadsheet client.
3. (Disarankan, PRD Tahap 0) Tambahkan kolom **Project** (dropdown) di tab Keluar dan Item Request.

### A2. Buat proyek Apps Script
1. Masuk dengan akun Google pemilik aplikasi, buka <https://script.google.com/home/projects/create>.
2. Ganti nama proyek menjadi **Monitoring RawMat PBVM Backend**.
3. **⚙ Setelan proyek** → centang **Tampilkan file manifes "appsscript.json" di editor**.

### A3. Tempel 6 berkas backend (urutan ini wajib)
| No | Berkas | Cara |
|---|---|---|
| 1 | `appsscript.json` | Sudah ada. Ganti seluruh isinya. |
| 2 | `Kode.gs` | Sudah ada (Inggris: `Code.gs` → ganti nama jadi `Kode`). Ganti seluruh isinya. |
| 3 | `Logika_1_Inti.gs` | **+ → Skrip**, nama `Logika_1_Inti`, tempel isi. |
| 4 | `Logika_2_Sinkron.gs` | idem |
| 5 | `Logika_3_Model.gs` | idem |
| 6 | `Logika_4_Aksi.gs` | idem |

Simpan setiap berkas (**Ctrl+S**). Nomor di nama berkas menjaga urutan muat yang benar; jangan diganti.

### A4. Jalankan `setupAplikasi` sekali
1. Buka `Kode.gs`, pilih fungsi **setupAplikasi**, klik **▷ Jalankan**, lalu izinkan akses (Tinjau izin → Lanjutan → Buka … (tidak aman) → Izinkan). Peringatan "Google belum memverifikasi" wajar untuk aplikasi buatan sendiri.
2. Setup membuat folder **Monitoring RawMat**, spreadsheet **DB_Monitoring_RawMat**, semua tab, perlindungan tab sensitif, data awal (pengaturan, gedung, aturan), dan pemicu waktu.
3. **Catat PIN admin pertama** dari Log eksekusi:
   ```
   🔐 AKUN ADMIN PERTAMA (catat sekarang — PIN hanya tampil sekali):
      Username : supervisor
      PIN      : ••••••
   ```
   PIN hanya tampil sekali dan wajib diganti saat login pertama. Lupa? Jalankan `resetPinAdmin`.

Setup aman dijalankan ulang: data dan rahasia yang sudah ada tidak ditimpa.

### A5. Terbitkan sebagai Aplikasi Web
**Deploy → Deployment baru → Aplikasi web**: Jalankan sebagai **Saya**, akses **Siapa saja**. Salin URL yang berakhiran `/exec`. Uji dengan membukanya di tab baru: harus tampil `{"ok":true,"data":{"aplikasi":"Monitoring Raw Material PBVM"…`.

> Akses harus **Siapa saja**, karena aplikasi memakai login sendiri (username/email + PIN). Data tetap terlindungi: setiap permintaan diperiksa token bertanda tangan dan peran di server, dan tidak ada data yang dikirim sebelum login.

---

## B. Frontend (GitHub Pages)

### B1. Isi alamat backend
Folder hasil ekstrak **`pbvm-rawmat`** adalah folder frontend (di dalamnya langsung ada `index.html`, `css`, `js`). Buka `js/config.js` dengan Notepad, ganti isinya:
```js
window.CONFIG = {
  GAS_API_URL: 'https://script.google.com/macros/s/ID_DEPLOYMENT_ANDA/exec'
};
```
Hanya URL ini yang ada di frontend. Tidak ada token, PIN, atau ID spreadsheet.

### B2. Kirim ke GitHub (dari folder `pbvm-rawmat`)
Buat repository **Public** di <https://github.com/new> tanpa README. Buka PowerShell **di folder `pbvm-rawmat`** (bukan folder di atasnya) lalu jalankan satu per satu:
```bash
git init
git add .
git commit -m "Monitoring RawMat PBVM v2.0.0-A"
git branch -M main
git remote add origin https://github.com/USERNAME/pbvm-rawmat.git
git push -u origin main
```
Bila diminta password, pakai **Personal Access Token** (centang scope `repo`), bukan kata sandi akun. Layar tidak menampilkan apa pun saat token ditempel; tekan Enter.

### B3. Aktifkan GitHub Pages
Repository → **Settings → Pages** → Source **Deploy from a branch** → Branch **main** · **/ (root)** → **Save**. Centang **Enforce HTTPS**. Situs tampil di `https://USERNAME.github.io/pbvm-rawmat/` dalam 1–2 menit.

---

## C. Masuk pertama & setelan awal (Admin)
1. Buka situs, masuk dengan `supervisor` (atau email akun pemilik) dan PIN dari A4, lalu buat PIN baru (6 digit, bukan angka berurutan/sama).
2. **Pengaturan → Pengguna & PIN → Tambah pengguna**: buat akun 2 staf (peran Operator) dan, bila perlu, Viewer. PIN sementara tampil **sekali**; salin atau kirim lewat **Draf WA**.
3. **Koneksi & Sinkron → Sumber data**: tempel URL kedua spreadsheet sumber → **Simpan sumber data** → **Pindai dulu** (pratinjau tanpa menyimpan) → **Sinkron sekarang**.
4. **Master Data → Material → Impor Excel** (templat tersedia): kode, nama ERP, satuan baku, kategori, stok minimum, alias di jadwal. Lalu **Alias per project** untuk nama yang berbeda arti per project (mis. "FBS" = FBS Gamma Irradiated di FBS GAMMA).
5. **Material & Stok → Stok awal → Impor stok awal dari Excel** (atau mulai sesi **Stok Opname** pertama). Tanpa stok awal, status material = "Data stok belum ada".
6. **Pengaturan → Aturan aplikasi**: isi **WA supervisor** (untuk draf WA), cek ambang hari dan jam kerja.
7. Tuntaskan **Validasi Data** (masalah Penting) dan **Penautan Project** sebelum go-live. Go-live di **Koneksi & Sinkron** (ketik GO-LIVE).

## D. Pasang di HP (PWA)
Android/Chrome: menu ⋮ → **Instal aplikasi**. iPhone/Safari: **Bagikan → Tambahkan ke Layar Utama**.

---

## Keamanan & rahasia
- Rahasia (`TOKEN_KEY`, `PIN_PEPPER`), `SPREADSHEET_ID`, folder, dan status sinkron disimpan di **Script Properties** (⚙ Setelan proyek). Dibuat otomatis oleh setup; jangan diketik manual.
- PIN disimpan sebagai hash bergaram; tidak pernah bisa dibaca ulang. 5× salah → akun terkunci 15 menit (diatur di Pengaturan).
- Tab `Pengguna`, `Setting`, `Riwayat` dilindungi. **Jangan bagikan spreadsheet database** ke pengguna aplikasi, dan jangan menambah editor proyek Apps Script sembarangan (editor bisa melihat Script Properties).
- Unduhan cadangan JSON tidak memuat kolom PIN.
- Bila curiga token bocor: jalankan `rotasiKunciToken` (semua pengguna login ulang).

## Fungsi editor (Apps Script → pilih fungsi → ▷ Jalankan)
| Fungsi | Kegunaan |
|---|---|
| `setupAplikasi` | Setup awal / tambah kolom baru setelah pembaruan (aman diulang) |
| `resetPinAdmin` | Admin lupa PIN atau terkunci; PIN baru tampil di log |
| `bersihkanCache` | Setelah mengedit spreadsheet database secara langsung (tanpa ini perubahan terlihat ≤ 1 jam) |
| `pasangPemicu` | Pasang ulang pemicu sinkron 30 menit, hangat 1 menit (jam kerja), cadangan mingguan |
| `matikanPemicuHangat` / `nyalakanPemicuHangat` | Hemat kuota pemicu (akun gratis ±90 menit/hari) |
| `rotasiKunciToken` | Keluarkan semua sesi |
| `cekPerforma` | Ringkasan cache & versi data |

## Memperbarui aplikasi
- **Backend berubah:** tempel isi baru → **Deploy → Kelola deployment → ✏ → Versi: Versi baru → Deploy** (URL tetap). Jalankan `setupAplikasi` bila ada tab/kolom baru.
- **Frontend berubah:** `git add .` → `git commit -m "…"` → `git push`. Bila tampilan masih lama: **Ctrl+Shift+R**.

## Jika ada masalah
| Gejala | Penyebab & solusi |
|---|---|
| Banner "Mode demo" masih tampil | `js/config.js` masih alamat contoh. Isi URL `/exec`, push ulang. |
| "Tidak dapat terhubung ke server" | URL salah, atau deployment bukan akses **Siapa saja**. |
| Sinkron: "Tidak bisa dibuka" | Spreadsheet sumber masih `.xlsx`, atau akun pemilik tidak punya akses lihat. |
| Sinkron: "Tab tidak ditemukan" | Nama tab berubah. Isi **Alias nama tab (JSON)** di Koneksi & Sinkron, mis. `{"keluar_medium":"TRANSASKSI PENGELUARAN MEDIUM"}`. Baris lama tidak ditandai hilang. |
| Error `… is not defined` saat Jalankan | Ada berkas backend yang belum ditempel/disimpan, atau nama berkas berbeda. |
| "Akun terkunci sementara" | Tunggu 15 menit atau Admin **Reset PIN**. Admin sendiri: `resetPinAdmin`. |
| Data yang diedit langsung di spreadsheet database belum tampil | Jalankan `bersihkanCache`. |
| Kuota pemicu habis | `matikanPemicuHangat`; sinkron otomatis saat aplikasi dibuka tetap berjalan. |
