# Panduan Instalasi — Monitoring Raw Material PBVM v2.2.0

Aplikasi ini terdiri dari dua bagian:

| Bagian | Isi | Dipasang di |
|---|---|---|
| **Backend** | 7 berkas: `appsscript.json`, `Kode.gs`, `Logika_1_Inti.gs`, `Logika_2_Sinkron.gs`, `Logika_3_Model.gs`, `Logika_4_Aksi.gs`, `Logika_5_Pengadaan.gs` | Google Apps Script (akun Google pemilik aplikasi) |
| **Frontend** | Isi berkas `pbvm-rawmat.zip` (folder ini) | GitHub Pages |

Perkiraan waktu: 45–60 menit. Kerjakan di laptop.

> **Sudah memasang versi sebelumnya (Tahap A)?** Langsung ke bagian **E. Memperbarui dari versi sebelumnya**.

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

### A3. Tempel 7 berkas backend (urutan ini wajib)
| No | Berkas | Cara |
|---|---|---|
| 1 | `appsscript.json` | Sudah ada. Ganti seluruh isinya. |
| 2 | `Kode.gs` | Sudah ada (Inggris: `Code.gs` → ganti nama jadi `Kode`). Ganti seluruh isinya. |
| 3 | `Logika_1_Inti.gs` | **+ → Skrip**, nama `Logika_1_Inti`, tempel isi. |
| 4 | `Logika_2_Sinkron.gs` | idem |
| 5 | `Logika_3_Model.gs` | idem |
| 6 | `Logika_4_Aksi.gs` | idem |
| 7 | `Logika_5_Pengadaan.gs` | idem |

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
git commit -m "Monitoring RawMat PBVM v2.2.0"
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
8. **Project & Production Order → Kebutuhan per tahap**: aplikasi sudah memuat template bawaan dari aplikasi trial (TC75, TC225, DME 1L, NaHCO3, FBS, CF1, Triple Select, PBS 1L, MEDIA, DME 20L, M-199E 1L). Periksa angkanya dan ubah bila berbeda.

### C2. Item Request & PR
Halaman **Item Request & PR** membaca tab Item Request, PR, dan Grant dari spreadsheet Transaksi (baca saja). Agar Item Request tampil di project yang benar, tambahkan kolom **Project** di tab Item Request (isi nama project persis seperti di aplikasi). Status kosong ditampilkan "Belum diisi"; anomali tanggal ditandai, nilai aslinya tidak diubah.

### C3. Pengadaan Medium (opsional)
Modul ini tidak menghalangi fitur lain. Bila ingin dipakai:
1. **Pengadaan Medium → Master kebutuhan → Muat master contoh dari aplikasi trial** (nPOL2, 1 bets = 400 L), atau **Master tipe lain** untuk membuat tabel sendiri. Setiap perubahan lewat **Buat revisi** menjadi versi baru; versi lama tetap tersimpan.
2. Buka project aplikasi → tab **Item Request & Medium** → per Production Order pilih master dan jumlah bets → **Hitung & tinjau** → **Simpan perhitungan**.
3. **Pengadaan Medium → Kebutuhan PO → Jadikan rencana pengadaan**. Item rencana dikelola di **Ringkasan & daftar** (status, jumlah dipesan, perkiraan datang, penerimaan). Petakan setiap item ke kode material agar bisa dibandingkan dengan stok dan dicatat masuk stok.
4. Rencana dan pesanan **tidak pernah** dihitung sebagai stok. Stok hanya bertambah dari penerimaan yang dicentang **Catat sebagai transaksi masuk stok**.
5. Tab **Impor Excel bulanan** menunggu berkas contoh dari client; pembacanya dibuat setelah susunan kolom berkas diketahui.

### C4. Ekspor & laporan
Setiap tabel utama punya tombol **Excel** dan **PDF** (semua baris sesuai filter). Di Detail Project, **Laporan PDF** bisa diunduh atau **disimpan ke Google Drive** (folder **Monitoring RawMat/Laporan**, dibuat otomatis saat pertama dipakai).

## D. Pasang di HP (PWA)
Android/Chrome: menu ⋮ → **Instal aplikasi**. iPhone/Safari: **Bagikan → Tambahkan ke Layar Utama**.

---

## Keamanan & rahasia
- Rahasia (`TOKEN_KEY`, `PIN_PEPPER`), `SPREADSHEET_ID`, folder, dan status sinkron disimpan di **Script Properties** (⚙ Setelan proyek). Dibuat otomatis oleh setup; jangan diketik manual.
- PIN disimpan sebagai hash bergaram; tidak pernah bisa dibaca ulang. 5× salah → akun terkunci 15 menit (diatur di Pengaturan).
- Tab `Pengguna`, `Setting`, `Riwayat` dilindungi. **Jangan bagikan spreadsheet database** ke pengguna aplikasi, dan jangan menambah editor proyek Apps Script sembarangan (editor bisa melihat Script Properties).
- Unduhan cadangan JSON tidak memuat kolom PIN.
- Bila curiga token bocor: jalankan `rotasiKunciToken` (semua pengguna login ulang).
- ID folder Laporan (`FOLDER_LAPORAN_ID`) juga disimpan di Script Properties. Laporan PDF tidak memuat PIN atau rahasia apa pun.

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

## E. Memperbarui dari versi sebelumnya (Tahap A → v2.2.0)
1. **Backend:** ganti isi `Kode.gs` dan `Logika_1` sampai `Logika_4` dengan berkas baru, lalu tambah skrip baru **`Logika_5_Pengadaan`** dan tempel isinya. `appsscript.json` tidak berubah.
2. **Deploy → Kelola deployment → ✏ → Versi: Versi baru → Deploy** (URL `/exec` tetap sama).
3. Tab baru (`Medium_*`) dan kolom baru di `Project_Batch` dibuat otomatis saat pertama dipakai. Bila ingin langsung terlihat di spreadsheet database, jalankan `setupAplikasi` (aman diulang; data dan rahasia tidak ditimpa).
4. **Frontend:** salin isi ZIP baru ke folder repository Anda, **kecuali `js/config.js`** (biarkan berkas lama yang sudah berisi URL `/exec`). Lalu `git add .` → `git commit -m "v2.2.0"` → `git push`.
5. Buka aplikasi dan tekan **Ctrl+Shift+R**. Versi di kiri bawah sidebar harus **v2.2.0**.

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
| "Simpan ke Drive tidak tersedia di mode demo" | Wajar di mode demo. Setelah tersambung ke backend, laporan tersimpan di folder Monitoring RawMat/Laporan. Unduh PDF tetap bisa di mode demo. |
| Item Request tidak muncul di project | Kolom **Project** belum ada di tab Item Request, atau namanya berbeda dari nama project di aplikasi (kolom Project di tabel menandai "tidak dikenal"). |
| Kebutuhan Medium PO tidak dihitung | PO belum punya tipe/master medium. Atur di Detail Project → tab Item Request & Medium. |
