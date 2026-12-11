# Monitoring Raw Material PBVM v2 — Frontend

Frontend statis (HTML, CSS, JavaScript murni) untuk GitHub Pages. Backend: Google Apps Script sebagai REST API (berkas `.gs` diserahkan terpisah, tidak ada di repository ini).

- `index.html` — kerangka & layar pembuka
- `js/config.js` — **satu-satunya pengaturan**: alamat Web App `/exec`
- `js/responsif.js`, `js/data.js`, `js/ui.js`, `js/app.js` — mesin tampilan, lapisan data (cache SWR, batch, prefetch), komponen, shell
- `js/hal-*.js` — halaman
- `js/mode.js` + `js/logika-*.js` + `js/demo*.js` — mode demo (hanya dimuat bila `config.js` belum diisi atau alamat memuat `?demo=1`); logika sama persis dengan backend
- `sw.js`, `manifest.webmanifest`, `assets/` — PWA (service worker hanya menyimpan berkas aplikasi, tidak pernah data atau token)
- `vendor/xlsx.mini.min.js` — SheetJS (Apache-2.0), dimuat hanya saat impor/unduh Excel
- `vendor/jspdf.umd.min.js` + `vendor/jspdf.plugin.autotable.min.js` — jsPDF & jsPDF-AutoTable (MIT), dimuat hanya saat unduh PDF
- Ikon: Lucide (ISC)

Setiap rilis: samakan `?v=` di `index.html` dengan `VERSI` di `sw.js`.

Panduan lengkap: `PANDUAN-INSTALASI.md`.
