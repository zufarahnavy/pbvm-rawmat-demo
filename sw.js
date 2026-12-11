/* Service worker: HANYA berkas aplikasi (HTML, CSS, JS, gambar).
 * Permintaan ke Apps Script (API), token, dan data TIDAK PERNAH disimpan di sini.
 * Naikkan VERSI bersamaan dengan ?v= di index.html setiap rilis. */
var AWALAN = 'pbvm-rawmat-';
var VERSI = AWALAN + '2.2.0';
var V = '?v=2.2.0';
var INTI = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css' + V, 'assets/logo.svg', 'assets/favicon.svg', 'assets/icon-192.png'].concat(
  ['ikon', 'config', 'mode', 'responsif', 'data', 'ui', 'hal-dashboard', 'hal-kesiapan', 'hal-transaksi', 'hal-validasi', 'hal-jadwal', 'hal-project', 'hal-stok', 'hal-opname', 'hal-sistem', 'hal-pengadaan', 'app'].map(function (n) { return 'js/' + n + '.js' + V; }));

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(INTI).catch(function () { }); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf(AWALAN) === 0 && k !== VERSI; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;          // Apps Script, font, dll. → langsung ke jaringan
  if (req.mode === 'navigate' || /\/js\/config\.js$/.test(url.pathname)) {        // halaman & alamat backend: jaringan dulu, cache saat offline
    var kunci = req.mode === 'navigate' ? 'index.html' : req;
    e.respondWith(fetch(req).then(function (r) { if (r && r.ok) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put(kunci, k); }); } return r; }).catch(function () { return caches.match(kunci); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) { if (r && r.ok) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put(req, k); }); } return r; }).catch(function () { return hit; });
    return hit || net;
  }));
});
