/* =====================================================================
 * Mode demo: adaptor CC.env di peramban. Logika bisnis yang dipakai SAMA
 * dengan backend (js/logika-*.js = Logika_*.gs). Data contoh disimpan di
 * localStorage peramban ini saja. Tidak ada data yang dikirim ke mana pun.
 * ===================================================================== */
(function (W) {
  'use strict';
  var CC = W.CC, KUNCI = 'pbvm_demo_db_v2', DEMO_ID = { T: 'DEMO-SPREADSHEET-TRANSAKSI-PBVM-2026', J: 'DEMO-SPREADSHEET-JADWAL-PREPARASI-2026' };

  /* ---------- SHA-256 & HMAC sinkron (WebCrypto async tidak cocok untuk logika sinkron) ---------- */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) { return new TextEncoder().encode(String(s)); }
  function sha256(b) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n), w = new Int32Array(64), i, j;
    m.set(b); m[l] = 0x80; var bits = l * 8; m[n - 4] = bits >>> 24; m[n - 3] = (bits >>> 16) & 255; m[n - 2] = (bits >>> 8) & 255; m[n - 1] = bits & 255; m[n - 5] = Math.floor(bits / 0x100000000) & 255;
    for (i = 0; i < n; i += 64) {
      for (j = 0; j < 16; j++) w[j] = (m[i + j * 4] << 24) | (m[i + j * 4 + 1] << 16) | (m[i + j * 4 + 2] << 8) | m[i + j * 4 + 3];
      for (j = 16; j < 64; j++) { var a0 = w[j - 15], a1 = w[j - 2]; w[j] = (((a0 >>> 7) | (a0 << 25)) ^ ((a0 >>> 18) | (a0 << 14)) ^ (a0 >>> 3)) + w[j - 7] + (((a1 >>> 17) | (a1 << 15)) ^ ((a1 >>> 19) | (a1 << 13)) ^ (a1 >>> 10)) + w[j - 16] | 0; }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        var t1 = h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[j] + w[j] | 0;
        var t2 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & bb) ^ (a & c) ^ (bb & c)) | 0;
        h = g; g = f; f = e; e = d + t1 | 0; d = c; c = bb; bb = a; a = t1 + t2 | 0;
      }
      H[0] = H[0] + a | 0; H[1] = H[1] + bb | 0; H[2] = H[2] + c | 0; H[3] = H[3] + d | 0; H[4] = H[4] + e | 0; H[5] = H[5] + f | 0; H[6] = H[6] + g | 0; H[7] = H[7] + h | 0;
    }
    var out = new Uint8Array(32); for (i = 0; i < 8; i++) { out[i * 4] = H[i] >>> 24; out[i * 4 + 1] = (H[i] >>> 16) & 255; out[i * 4 + 2] = (H[i] >>> 8) & 255; out[i * 4 + 3] = H[i] & 255; } return out;
  }
  function hmac(key, msg) {
    var k = utf8(key); if (k.length > 64) k = sha256(k);
    var ip = new Uint8Array(64), op = new Uint8Array(64), i; for (i = 0; i < 64; i++) { ip[i] = (k[i] || 0) ^ 0x36; op[i] = (k[i] || 0) ^ 0x5c; }
    var mb = utf8(msg), in1 = new Uint8Array(64 + mb.length); in1.set(ip); in1.set(mb, 64);
    var h1 = sha256(in1), in2 = new Uint8Array(96); in2.set(op); in2.set(h1, 64); return sha256(in2);
  }
  function b64u(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function acak(n) { var a = new Uint8Array(n); (W.crypto || W.msCrypto).getRandomValues(a); return b64u(a); }

  /* ---------- Waktu (Asia/Jakarta) ---------- */
  function wib() { return new Date(Date.now() + 7 * 3600000).toISOString(); }

  /* ---------- DB di memori + simpan ke localStorage (padat: kolom × baris) ---------- */
  var T = {}, IDX = {}, PROPS = {}, CACHE = {}, staging = null, dalamKunci = false, penyimpanAktif = true;
  function kunciTabel(t) { return (CC.SKEMA[t] && CC.SKEMA[t].key) || 'id'; }
  function rapikan(t, r) { var o = {}; (CC.SKEMA[t] ? CC.SKEMA[t].kolom : Object.keys(r)).forEach(function (k) { var v = r[k]; o[k] = v === undefined || v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); }); return o; }
  function tabel(t) { if (staging && staging[t]) return staging[t]; if (!T[t]) T[t] = []; return T[t]; }
  function tulisTabel(t) { if (!dalamKunci) return T[t] = T[t] || []; if (!staging[t]) staging[t] = (T[t] || []).map(function (r) { return Object.assign({}, r); }); return staging[t]; }
  function indeks(t, rows) { var k = (staging && staging[t] ? 's:' : '') + t; if (!IDX[k] || IDX[k].n !== rows.length || IDX[k].rows !== rows) { var m = {}, kk = kunciTabel(t); rows.forEach(function (r, i) { m[String(r[kk])] = i; }); IDX[k] = { m: m, n: rows.length, rows: rows }; } return IDX[k].m; }
  function bumper(t) { if (!CC.TANPA_BUMP[t]) CC.model.reset(); }
  var DB = {
    all: function (t) { return tabel(t); },
    get: function (t, id) { var rows = tabel(t), i = indeks(t, rows)[String(id)]; return i === undefined ? null : rows[i]; },
    insert: function (t, rows) { if (!rows || !rows.length) return; var d = tulisTabel(t); rows.forEach(function (r) { d.push(rapikan(t, r)); }); bumper(t); if (!dalamKunci) simpanNanti(); },
    update: function (t, id, patch) { var d = tulisTabel(t), i = indeks(t, d)[String(id)]; if (i === undefined) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.'); Object.keys(patch).forEach(function (k) { var v = patch[k]; d[i][k] = v === undefined || v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); }); bumper(t); if (!dalamKunci) simpanNanti(); },
    replace: function (t, rows) { var r2 = rows.map(function (r) { return rapikan(t, r); }); if (dalamKunci) staging[t] = r2; else T[t] = r2; bumper(t); if (!dalamKunci) simpanNanti(); }
  };
  function kunci(fn) {
    if (dalamKunci) return fn();                                // masuk ulang (sinkron memanggil lock di dalam aksi)
    dalamKunci = true; staging = {}; var propLama = Object.assign({}, PROPS);
    try { var r = fn(); Object.keys(staging).forEach(function (t) { T[t] = staging[t]; }); return r; }
    catch (e) { PROPS = propLama; CC.model.reset(); throw e; }   // gagal = tidak ada yang tertulis
    finally { staging = null; dalamKunci = false; IDX = {}; simpanNanti(); }
  }
  var tSimpan = null;
  function simpanNanti() { clearTimeout(tSimpan); tSimpan = setTimeout(simpan, 250); }
  function simpan() {
    if (!penyimpanAktif) return;
    try {
      var pad = {}; Object.keys(T).forEach(function (t) { var kol = CC.SKEMA[t] ? CC.SKEMA[t].kolom : null; if (!kol) return; pad[t] = T[t].map(function (r) { return kol.map(function (k) { return r[k]; }); }); });
      localStorage.setItem(KUNCI, JSON.stringify({ v: CC.VERSI, t: pad, p: PROPS }));
    } catch (e) { penyimpanAktif = false; if (W.MR && MR.UI) MR.UI.toast('Penyimpanan peramban penuh: perubahan demo hanya bertahan sampai tab ditutup.', 'warn'); }
  }
  function muat() {
    try {
      var s = JSON.parse(localStorage.getItem(KUNCI) || 'null'); if (!s || s.v !== CC.VERSI || !s.t) return false;
      T = {}; Object.keys(s.t).forEach(function (t) { var kol = CC.SKEMA[t] ? CC.SKEMA[t].kolom : null; if (!kol) return; T[t] = s.t[t].map(function (a) { var o = {}; kol.forEach(function (k, i) { o[k] = a[i] === null || a[i] === undefined ? '' : a[i]; }); return o; }); });
      PROPS = s.p || {}; return true;
    } catch (e) { return false; }
  }

  /* ---------- Adaptor CC.env ---------- */
  CC.env = {
    __demo: true, db: DB, lock: kunci,
    uuid: function () { return W.crypto && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); },
    nowIso: function () { return wib().slice(0, 19).replace('T', ' '); },
    today: function () { return wib().slice(0, 10); },
    hmac: function (key, msg) { return b64u(hmac(key, msg)); },
    b64e: function (s) { return b64u(utf8(s)); },
    b64d: function (s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); },
    prop: function (k) { var v = PROPS[k]; return v === undefined || v === null ? '' : v; },
    setProp: function (k, v) { PROPS[k] = String(v); simpanNanti(); },
    cacheGet: function (k) { var c = CACHE[k]; if (!c || c.s < Date.now()) return null; return c.v; },
    cachePut: function (k, v, ttl) { CACHE[k] = { v: String(v), s: Date.now() + (ttl || 600) * 1000 }; },
    log: function (m) { if (W.console) console.warn('[demo] ' + m); },
    sumber: { baca: function (id, saring) { var src = id === DEMO_ID.T ? W.DEMO_SUMBER.transaksi : id === DEMO_ID.J ? W.DEMO_SUMBER.jadwal : null; if (!src) throw new Error('Spreadsheet tidak ditemukan atau tidak bisa dibuka.'); return { nama: src.nama, tabs: src.tabs.filter(function (t) { return !saring || saring(t.nama); }) }; } }
  };

  /* ---------- Tiruan doPost: batch, _sesudah, ms, v ---------- */
  function jalankan(req) { var p = req.payload || {}; delete p._fresh; return CC.handle({ action: req.action, token: req.token, payload: p }); }
  function proses(req) {
    var t0 = performance.now(), res;
    try {
      if (req.action === 'batch') {
        res = { ok: true, data: ((req.payload || {}).calls || []).slice(0, 10).map(function (c) { var a = CC.A[c.action]; if (!a || a.tulis || c.action === 'sinkron.jalankan') return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return jalankan({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
      } else {
        var ses = req.payload && req.payload._sesudah; if (ses) delete req.payload._sesudah;
        res = jalankan(req);
        if (res.ok && ses) { var tok = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = ses.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } }; return jalankan({ action: c[0], token: tok, payload: c[1] || {} }); }); }
      }
    } catch (e) { res = { ok: false, error: { code: 'SERVER', message: e.message } }; if (W.console) console.error(e); }
    res.ms = Math.round(performance.now() - t0); res.v = CC.VERSI + '-demo';
    return JSON.parse(JSON.stringify(res));                        // salinan, seperti lewat jaringan
  }
  function latensi(action) { return action === 'sinkron.jalankan' ? 900 + Math.random() * 600 : 84 + Math.random() * 56; }

  /* ---------- Data contoh awal ---------- */
  function seed() {
    T = {}; PROPS = { TOKEN_KEY: acak(32), PIN_PEPPER: acak(24) }; CC.model.reset();
    Object.keys(CC.SKEMA).forEach(function (t) { T[t] = []; });
    var w = CC.env.nowIso();
    DB.insert('Setting', CC.SETTING_BAWAAN.map(function (r) { return { kunci: r[0], nilai: r[1], keterangan: r[2], diubah_oleh: 'setup', diubah_waktu: w }; }));
    DB.insert('Master_Gedung', CC.GEDUNG_BAWAAN.map(function (g) { return Object.assign({}, g); }));
    DB.insert('Aturan', CC.ATURAN_BAWAAN.map(function (a, i) { return { id: 'AT-' + (i + 1), jenis: a[0], pola: a[1], nilai: a[2], keterangan: a[3], aktif: 'TRUE', dibuat_oleh: 'setup', waktu: w }; }));
    [['supervisor', 'supervisor@pbvm.demo', 'Rina Supervisor', 'admin', '081234560001'], ['staf1', 'staf1@pbvm.demo', 'Dimas (Staf Gudang)', 'operator', '081234560002'], ['staf2', 'staf2@pbvm.demo', 'Sari (Staf Produksi)', 'operator', '081234560003'], ['manajemen', 'manajemen@pbvm.demo', 'Manajemen', 'viewer', '']].forEach(function (u) {
      var salt = CC.env.uuid(); DB.insert('Pengguna', [{ username: u[0], email: u[1], nama: u[2], peran: u[3], aktif: 'TRUE', pin_hash: CC.auth.hashPin('123456', salt), salt: salt, gagal_berturut: 0, terkunci_sampai: '', wajib_ganti_pin: 'FALSE', login_terakhir: '', wa: u[4], dibuat: w }]);
    });
    var setS = function (k, v) { var r = DB.get('Setting', k); if (r) DB.update('Setting', k, { nilai: v }); };
    setS('id_sumber_transaksi', DEMO_ID.T); setS('id_sumber_jadwal', DEMO_ID.J); setS('wa_supervisor', '081234560001'); setS('nama_instansi', 'Dept. PBVM (demo)');
    if (CC.env.today() > '2026-12-31') setS('tanggal_acuan', '2026-12-10');   // data contoh berpusat di Desember 2026
    function login(u) { var r = CC.handle({ action: 'auth.login', payload: { id: u, pin: '123456' } }); if (!r.ok) throw new Error('Demo: login ' + u + ' gagal: ' + r.error.message); return r.data.token; }
    function aksi(tok, a, p) { var r = CC.handle({ action: a, token: tok, payload: p }); if (!r.ok && !(r.error && r.error.code === 'SERUPA')) throw new Error('Demo: ' + a + ' gagal: ' + r.error.message); return r.data; }
    var SPV = login('supervisor'), STAF = login('staf1');
    aksi(SPV, 'material.impor', { rows: W.DEMO_SUMBER.material.map(function (m) { return { kode: m[0], nama_erp: m[1], satuan_baku: m[2], kategori: 'RawMat', alias_jadwal: m[3], stok_min: m[4] || '' }; }) });
    aksi(SPV, 'alias.simpan', { project_id: 'FBS-GAMMA-GD36L1', nama_di_jadwal: 'FBS', kode_material: 'PBM-RM-0203' });
    aksi(STAF, 'sinkron.jalankan', {});
    var SA = [['PBM-RM-0101', 60], ['PBM-RM-0104', 30], ['PBM-RM-0105', 20], ['PBM-RM-0201', 63], ['PBM-RM-0202', 50], ['PBM-RM-0203', 40], ['PBM-RM-0204', 25], ['PBM-RM-0205', 60], ['PBM-RM-0206', 55], ['PBM-RM-0207', 40], ['PBM-RM-0102', 6], ['PBM-RM-0103', 1], ['PBM-RM-0208', 10]];
    aksi(STAF, 'stokawal.impor', { rows: SA.map(function (x, i) { return { gedung: 'GD36L1', kode: x[0], jumlah: x[1], tanggal_hitung: '2026-11-30', arr: 'ARR-26-' + x[0].slice(-3), lokasi: i % 3 ? 'Coldroom P-311' : 'Koridor Utara P-311', rak: ['A-1', 'A-2', 'B-1'][i % 3] }; }) });
    aksi(STAF, 'stokawal.impor', { rows: [{ gedung: 'GD43L3', kode: 'PBM-RM-0206', jumlah: 8, tanggal_hitung: '2026-12-01', arr: 'ARR-26-206', lokasi: 'Gd 43 Lt.3 R-301', rak: 'C-1' }] });
    aksi(STAF, 'saldo.simpan', { gedung: 'GD43L3', nama_di_jadwal: 'DME 1L', kode_barang: 'PBM-RM-0201', jumlah: 12, satuan: 'botol', minimum: 5, arr: 'ARR-26-201', lokasi: 'Gd 43 Lt.3 R-301', rak: 'B-2', tanggal_saldo: '2026-12-08' });
    // contoh input dari aplikasi (jalur kedua) + konfirmasi sebagian saran penautan
    aksi(STAF, 'trx.simpan', { jenis: 'keluar', gedung: 'GD36L1', tanggal: '2026-12-10', kode: 'PBM-RM-0101', jumlah: 4, arr: 'ARR-26-101', lokasi: 'Coldroom P-311', rak: 'A-1', project_id: 'FBS-GAMMA-GD36L1', keperluan: 'P2 batch nPSH-B0126 GC', lanjut: true });
    aksi(STAF, 'trx.simpan', { jenis: 'masuk', gedung: 'GD36L1', tanggal: '2026-12-09', kode: 'PBM-RM-0204', jumlah: 10, arr: 'ARR-26-904', no_gin: 'GIN/26/12090', lokasi: 'Coldroom P-311', rak: 'A-2', keperluan: 'Penerimaan Desember', lanjut: true });
    var v = aksi(STAF, 'validasi.data', {}), sar = v.antrean.filter(function (t) { return t.sar && t.st === 'menunggu'; }).slice(0, 20);
    if (sar.length) aksi(STAF, 'tautan.putuskan', { items: sar.map(function (t) { return { k: t.k, pid: t.sar[0], po: t.sar[1] }; }), aksi: 'konfirmasi' });
    // sesi opname yang menunggu persetujuan supervisor
    var op = aksi(STAF, 'opname.buka', { gedung: 'GD36L1', tanggal: CC.env.today() > '2026-12-31' ? '2026-12-10' : CC.env.today(), cakupan: 'semua', catatan: 'Opname contoh (demo)' });
    var det = aksi(STAF, 'opname.detail', { id: op.id }).baris, fisik = {};
    det.forEach(function (b, i) { if (b.buku !== null && i < 9) fisik[b.id] = Math.max(0, b.buku + (i % 4 === 1 ? -2 : i % 4 === 3 ? 1 : 0)); });
    aksi(STAF, 'opname.simpan', { id: op.id, baris: Object.keys(fisik).map(function (k) { return { id: k, fisik: fisik[k] }; }) });
    aksi(STAF, 'opname.ajukan', { id: op.id });
    // Tahap 2 — Pengadaan Medium: master contoh (dari aplikasi trial), project aplikasi dengan kebutuhan medium per PO, dan rencana pengadaan
    try {
      aksi(SPV, 'medium.master.simpan', { contoh: true });
      var acu = CC.tanggalAcuan(CC.setting(), {}), tpl = CC.u.json(CC.setting().template_tahap_bawaan, {}), template = [];
      Object.keys(tpl).forEach(function (n) { Object.keys(tpl[n]).forEach(function (t) { template.push({ nama_di_jadwal: n, tahap: t, jumlah: tpl[n][t] }); }); });
      var pj = aksi(SPV, 'project.simpan', { nama: 'nPOL2 Uji 400 L', gedung: 'GD36L1', status: 'aktif', target_qty: 2, target_satuan: 'batch', target_catatan: 'contoh demo', batch: [{ kode_batch: 'nPOL2-B0127', tanggal_r: CC.u.tambahHari(acu, 2) }, { kode_batch: 'nPOL2-B0227', tanggal_r: CC.u.tambahHari(acu, 9) }], template: template });
      aksi(SPV, 'project.detail', { id: pj.id }).batch.forEach(function (b) { aksi(SPV, 'medium.kebutuhan.hitung', { project_id: pj.id, batch_id: b.id, master_id: 'nPOL2-400L', n_bets: 1, simpan: true }); });
      var md = aksi(STAF, 'medium.data', {}); aksi(STAF, 'medium.rencana.dariKeb', { id: md.keb[0].id });
      md = aksi(STAF, 'medium.data', {});
      var cari = function (nm, km) { return md.items.filter(function (i) { return i.nm === nm && (km === undefined || i.kemasan === km); })[0]; };
      var x1 = cari('DME', '1 L'); if (x1) { aksi(STAF, 'medium.item.simpan', { id: x1.id, kode: 'PBM-RM-0201', status: 'ordered', qty_pesan: 10, tgl_perkiraan: CC.u.tambahHari(acu, 2), supplier: 'Distributor contoh' }); aksi(STAF, 'medium.terima.simpan', { item_id: x1.id, jumlah: 4, tanggal: acu, gedung: 'GD36L1', lokasi: 'Coldroom P-311', rak: 'A-1', arr: 'ARR-26-MED1' }); }
      var x2 = cari('Fetal Bovine Serum (FBS)'); if (x2) aksi(STAF, 'medium.item.simpan', { id: x2.id, status: 'review' });
      var x3 = cari('Tryple Select'); if (x3) aksi(STAF, 'medium.item.simpan', { id: x3.id, status: 'approved' });
      var x4 = cari('CF1'); if (x4) aksi(STAF, 'medium.item.simpan', { id: x4.id, kode: 'PBM-RM-0101', status: 'ordered', qty_pesan: 18, tgl_perkiraan: CC.u.tambahHari(acu, -1) });
    } catch (e2) { if (W.console) console.warn('[demo] contoh medium dilewati: ' + e2.message); }
    CACHE = {}; CC.model.reset(); simpan();
  }

  W.DEMO = {
    siapkan: function () {
      return new Promise(function (ok) {
        if (muat()) { ok(); return; }
        if (W.MR && MR.Layar) MR.Layar.tampil('Menyiapkan data demo', 'Membaca spreadsheet contoh dan menghitung kesiapan…');
        setTimeout(function () { try { seed(); } catch (e) { if (W.console) console.error(e); } ok(); }, 60);
      });
    },
    kirim: function (req) { return new Promise(function (ok) { setTimeout(function () { ok(proses(req)); }, latensi(req.action)); }); },
    atulUlang: function () { try { localStorage.removeItem(KUNCI); Object.keys(sessionStorage).forEach(function (k) { if (/^(pbvm_|swr_)/.test(k)) sessionStorage.removeItem(k); }); } catch (e) { } location.hash = ''; location.reload(); },
    _sha256hex: function (s) { return Array.prototype.map.call(sha256(utf8(s)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  };
})(window);
