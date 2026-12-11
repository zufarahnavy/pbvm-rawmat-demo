/* =====================================================================
 * Monitoring Raw Material PBVM v2 — LOGIKA INTI (dipakai bersama)
 * Berkas ini identik di:  backend/Logika_1_Inti.gs  dan  js/logika-inti.js
 * Tidak memanggil SpreadsheetApp/window secara langsung: semua lewat CC.env
 * (adaptor server di Kode.gs, adaptor demo di js/demo.js, adaptor uji Node).
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};
CC.VERSI = '2.2.0';
CC.A = CC.A || {};

/* ------------------------------------------------------------------ */
/* 1. SKEMA DATABASE (DB_Monitoring_RawMat)                            */
/* ------------------------------------------------------------------ */
CC.SKEMA = {
  Pengguna: { key: 'username', kolom: ['username', 'email', 'nama', 'peran', 'aktif', 'pin_hash', 'salt', 'gagal_berturut', 'terkunci_sampai', 'wajib_ganti_pin', 'login_terakhir', 'wa', 'dibuat'] },
  Setting: { key: 'kunci', kolom: ['kunci', 'nilai', 'keterangan', 'diubah_oleh', 'diubah_waktu'] },
  Master_Gedung: { key: 'kode', kolom: ['kode', 'label', 'kategori', 'lantai', 'pola_nama', 'urutan', 'aktif'] },
  Aturan: { key: 'id', kolom: ['id', 'jenis', 'pola', 'nilai', 'keterangan', 'aktif', 'dibuat_oleh', 'waktu'] },
  Master_Project: { key: 'project_id', kolom: ['project_id', 'nama', 'gedung', 'status', 'sumber', 'tab_jadwal', 'tgl_mulai', 'tgl_selesai', 'target_qty', 'target_satuan', 'target_catatan', 'jarak_tahap', 'ditutup_pada', 'alasan_tutup', 'catatan', 'dibuat_oleh', 'waktu'] },
  Project_Batch: { key: 'id', kolom: ['id', 'project_id', 'po_label', 'kode_batch', 'jalur', 'tanggal_r', 'medium_tipe', 'medium_bets', 'aktif', 'status', 'target', 'tanggal_tahap'] },
  Project_Template: { key: 'id', kolom: ['id', 'project_id', 'nama_di_jadwal', 'tahap', 'jumlah', 'aktif'] },
  Master_Material: { key: 'kode', kolom: ['kode', 'nama_erp', 'satuan_baku', 'kategori', 'stok_min', 'alias_jadwal', 'aktif', 'catatan', 'waktu'] },
  Alias_Material: { key: 'id', kolom: ['id', 'project_id', 'nama_di_jadwal', 'kode_material', 'aktif'] },
  Stok_Awal: { key: 'id', kolom: ['id', 'gedung', 'kode_material', 'jumlah', 'satuan', 'tanggal_hitung', 'arr', 'lokasi', 'rak', 'sumber', 'sesi_opname_id', 'aktif', 'dicatat_oleh', 'waktu'] },
  Saldo_Cepat: { key: 'id', kolom: ['id', 'gedung', 'nama_di_jadwal', 'kode_barang', 'nama_barang', 'jumlah', 'satuan', 'minimum', 'arr', 'lokasi', 'rak', 'tanggal_saldo', 'sumber', 'aktif', 'oleh', 'waktu'] },
  Kebutuhan_Project: { key: 'id', kolom: ['id', 'project_id', 'po_label', 'tanggal', 'nama_di_jadwal', 'jumlah', 'tahap', 'sumber'] },
  Jadwal_Tahap: { key: 'id', kolom: ['id', 'project_id', 'po_label', 'kode_batch', 'jalur', 'tanggal', 'tahap', 'teks_asli', 'sumber'] },
  Agenda_Harian: { key: 'id', kolom: ['id', 'tanggal', 'gedung', 'kegiatan', 'kode_batch', 'personil', 'sumber'] },
  Masalah_Jadwal: { key: 'id', kolom: ['id', 'project_id', 'tab', 'jenis', 'detail', 'baris'] },
  Cache_Transaksi: { key: 'tx_key', kolom: ['tx_key', 'sumber_tab', 'no', 'jenis', 'kategori', 'tanggal', 'tanggal_teks', 'tanggal_status', 'kode', 'nama', 'jumlah', 'jumlah_teks', 'satuan', 'lokasi', 'no_gin', 'lot', 'letak_rak', 'keterangan', 'konfirmasi_email', 'item_group', 'movement', 'kolom_tambahan', 'lokasi_rinci', 'project_kolom', 'urutan', 'label_bulan', 'hash_baris', 'status_sinkron', 'pertama_dilihat', 'terakhir_berubah'] },
  Versi_Transaksi: { key: 'id', kolom: ['id', 'tx_key', 'waktu', 'hash_lama', 'data_lama'] },
  Item_Request: { key: 'id', kolom: ['id', 'no', 'status', 'jenis_item_request', 'gudang_asal', 'gudang_tujuan', 'kode', 'nama', 'kebutuhan_user', 'nomor_ir', 'tanggal_submit_erp', 'tanggal_submit_teks', 'journal_number', 'item_group', 'item_journal', 'tanggal_penerimaan', 'tanggal_penerimaan_teks', 'jumlah_penerimaan', 'satuan', 'project_kolom', 'hash_baris', 'status_sinkron'] },
  PR: { key: 'id', kolom: ['id', 'no', 'rkap_non_rkap', 'tahun', 'tanggal_pengajuan', 'tanggal_teks', 'kode', 'nama', 'kebutuhan_user', 'pr', 'po', 'eta', 'status', 'note', 'hash_baris', 'status_sinkron'] },
  Grant: { key: 'id', kolom: ['id', 'no', 'kode', 'nama', 'jumlah', 'nomor_ir', 'tanggal', 'tanggal_teks', 'tanggal_status', 'hash_baris', 'status_sinkron'] },
  Persediaan_ARR: { key: 'id', kolom: ['id', 'arr', 'item_group', 'kode', 'item_number_ax', 'nama', 'satuan', 'warehouse', 'kode_lokasi', 'gedung', 'lantai', 'koridor', 'rak', 'posisi', 'on_hand', 'saldo_31des2025', 'saldo_so_10mar2026', 'tanggal_pemakaian', 'jumlah_pemakaian', 'hash_baris', 'status_sinkron'] },
  Transaksi_Aplikasi: { key: 'tx_key', kolom: ['tx_key', 'jenis', 'tanggal', 'kode', 'nama', 'jumlah', 'satuan', 'lokasi', 'rak', 'gedung_stok', 'gedung_tujuan', 'arr', 'no_gin', 'lot', 'keperluan', 'project_id', 'po_label', 'status', 'sesi_opname_id', 'alasan_batal', 'dibuat_oleh', 'waktu'] },
  Opname_Sesi: { key: 'sesi_id', kolom: ['sesi_id', 'gedung', 'tanggal_hitung', 'cakupan', 'status', 'dibuat_oleh', 'dibuat_waktu', 'diajukan_oleh', 'diajukan_waktu', 'diputuskan_oleh', 'diputuskan_waktu', 'catatan'] },
  Opname_Detail: { key: 'id', kolom: ['id', 'sesi_id', 'kode_material', 'nama', 'satuan', 'arr', 'lokasi', 'rak', 'stok_buku', 'jumlah_fisik', 'selisih', 'keputusan', 'alasan', 'tx_key_penyesuaian', 'baru', 'punya_buku', 'urutan'] },
  Tautan_Transaksi: { key: 'id', kolom: ['id', 'tx_key', 'project_id', 'po_label', 'sumber', 'status', 'oleh', 'waktu', 'alasan'] },
  Koreksi_Transaksi: { key: 'id', kolom: ['id', 'tx_key', 'kolom', 'nilai_asli', 'nilai_koreksi', 'status', 'alasan', 'oleh', 'waktu', 'aktif'] },
  Riwayat: { key: 'id', kolom: ['id', 'waktu', 'username', 'aksi', 'entitas', 'entitas_id', 'sebelum', 'sesudah', 'alasan'] },
  Log_Sinkron: { key: 'id', kolom: ['id', 'waktu', 'sumber', 'baris_dibaca', 'baru', 'berubah', 'hilang', 'kembali', 'durasi_ms', 'status', 'pesan', 'oleh', 'dry_run'] },
  Cadangan_Log: { key: 'id', kolom: ['id', 'waktu', 'jenis', 'berkas_id', 'berkas_nama', 'oleh', 'hasil'] }
};
/* Tab yang perubahannya TIDAK memengaruhi hasil hitung (tidak membuang cache data) */
CC.TANPA_BUMP = { Riwayat: 1, Log_Sinkron: 1, Cadangan_Log: 1, Versi_Transaksi: 1 };
/* Tab yang dilindungi (hanya pemilik skrip) */
CC.TAB_DILINDUNGI = ['Riwayat', 'Setting', 'Pengguna'];

/* ------------------------------------------------------------------ */
/* 2. SETTING BAWAAN                                                   */
/* ------------------------------------------------------------------ */
CC.SETTING_BAWAAN = [
  ['mode', 'trial', 'trial atau golive'],
  ['input_aplikasi', 'aktif', 'Input Transaksi di aplikasi: aktif atau nonaktif'],
  ['tanggal_acuan', '', 'Kosong = hari ini (yyyy-mm-dd)'],
  ['tahun_data', '2026', 'Tahun berkas transaksi sumber'],
  ['id_sumber_transaksi', '', 'ID/URL spreadsheet TRANSAKSI BARANG MASUK & KELUAR PBVM'],
  ['id_sumber_jadwal', '', 'ID/URL spreadsheet Jadwal Preparasi'],
  ['interval_sinkron', '30', 'Menit antar sinkron otomatis'],
  ['ambang_masuk_tertinggal', '31', 'Hari: peringatan barang masuk tertinggal dari keluar'],
  ['ambang_ir_hari', '60', 'Hari: Item Request In Review/Hold dianggap perlu perhatian'],
  ['jendela_dashboard', '7', 'Hari jendela kesiapan di Dashboard'],
  ['aturan_alokasi', 'tanggal_kebutuhan', 'Alokasi stok bersama: urut tanggal kebutuhan, lalu tanggal mulai project'],
  ['sesi_jam', '8', 'Masa berlaku sesi login (jam)'],
  ['pin_maks_gagal', '5', 'Batas PIN salah berturut-turut'],
  ['pin_kunci_menit', '15', 'Lama akun terkunci (menit)'],
  ['jam_kerja', '07-18', 'Jam kerja pemicu hangat (WIB)'],
  ['alias_tab', '{}', 'JSON alias nama tab sumber, mis. {"keluar":["TRANSAKSI KELUAR 2026"]}'],
  ['tanggal_ambigu', 'otomatis', 'otomatis = ikuti pola tab & label bulan; tandai = selalu tandai ambigu'],
  ['wa_supervisor', '', 'Nomor WA supervisor untuk draf pesan (opsional)'],
  ['nama_instansi', 'Dept. PBVM', 'Nama unit'],
  ['jarak_tahap_bawaan', '', 'JSON offset hari per tahap dari R; kosong = pola Jadwal FBS GAMMA'],
  ['template_tahap_bawaan', '{"TC75":{"R":1},"TC225":{"R":2},"DME 1L":{"R":1,"P1":1,"P2":1,"P3":1,"P4":2,"P5":3},"NaHCO3":{"R":1,"P1":1,"P2":1,"P3":1,"P4":1,"P5":1},"FBS":{"R":1,"P1":1,"P2":1,"P3":1,"P4":1,"P5":1},"CF1":{"P1":2,"P2":2,"P3":2,"P4":2,"P5":3},"Triple Select":{"P1":1,"P2":1,"P3":1,"P4":1,"P5":1,"I":1},"PBS 1L":{"P1":1,"P2":1,"P3":1,"P4":1,"P5":1,"I":1},"MEDIA":{"P5":3},"DME 20L":{"P5":1},"M-199E 1L":{"I":4,"H":1}}', 'JSON jumlah RawMat per batch per tahap untuk isian awal form Buat Project (pola FBS GAMMA, sama dengan aplikasi trial)']
];

CC.GEDUNG_BAWAAN = [
  { kode: 'GD36L1', label: 'Gd 36 Lt.1', kategori: 'dikelola', lantai: '1', pola_nama: '\\b(gd|gedung|ged|g)\\.?\\s*36\\b', urutan: 1, aktif: 'TRUE' },
  { kode: 'GD43L3', label: 'Gd 43 Lt.3', kategori: 'dikelola', lantai: '3', pola_nama: '\\b(gd|gedung|ged|g)\\.?\\s*43\\b', urutan: 2, aktif: 'TRUE' },
  { kode: 'GD37', label: 'Gd 37', kategori: 'luar', lantai: '', pola_nama: '\\b(gd|gedung|ged|g)\\.?\\s*37\\b', urutan: 3, aktif: 'TRUE' },
  { kode: 'GD42', label: 'Gd 42', kategori: 'luar', lantai: '', pola_nama: '\\b(gd|gedung|ged|g)\\.?\\s*42\\b', urutan: 4, aktif: 'TRUE' },
  { kode: 'CCEL03', label: 'Ccel-03', kategori: 'luar', lantai: '', pola_nama: 'c\\s*cel', urutan: 5, aktif: 'TRUE' },
  { kode: 'GUDANG', label: 'Gudang lain', kategori: 'luar', lantai: '', pola_nama: '\\bgudang\\b|\\bwh[a-z]?-', urutan: 6, aktif: 'TRUE' }
];

CC.ATURAN_BAWAAN = [
  ['lokasi_gedung', '^\\s*36\\s*L\\s*1', 'GD36L1', 'Kode lokasi 36L1…'],
  ['lokasi_gedung', '^\\s*43\\s*L\\s*3', 'GD43L3', 'Kode lokasi 43L3…'],
  ['lokasi_gedung', '\\bp\\s*-?\\s*3[0-1]\\d', 'GD36L1', 'Ruang P-31x (Coldroom/Koridor P-311)'],
  ['lokasi_gedung', 'c\\s*cel', 'CCEL03', 'Ccel -03'],
  ['lokasi_gedung', '\\b(gd|gedung|ged|g)\\.?\\s*43\\b', 'GD43L3', 'Teks Gd 43'],
  ['lokasi_gedung', '\\b(gd|gedung|ged|g)\\.?\\s*36\\b', 'GD36L1', 'Teks Gd 36'],
  ['lokasi_gedung', '\\b(gd|gedung|ged|g)\\.?\\s*42\\b', 'GD42', 'Teks Gd 42'],
  ['lokasi_gedung', '\\b(gd|gedung|ged|g)\\.?\\s*37\\b', 'GD37', 'Teks Gd 37 (dianggap luar)'],
  ['satuan', 'pcs|pc|piece|pieces|buah|bh', 'pcs', ''],
  ['satuan', 'btl|botol|bottle', 'botol', ''],
  ['satuan', 'l|liter|ltr|lt', 'L', ''],
  ['satuan', 'ml|mililiter', 'mL', ''],
  ['satuan', 'g|gr|gram', 'g', ''],
  ['satuan', 'kg|kilogram', 'kg', ''],
  ['satuan', 'pack|pak|pck|pk', 'pack', ''],
  ['satuan', 'box|dus|kotak|bx', 'box', ''],
  ['satuan', 'vial|vl', 'vial', ''],
  ['satuan', 'roll|rol', 'roll', ''],
  ['satuan', 'unit|set', 'unit', ''],
  ['pola_project', 'fbs\\s*gam+a|gam+a\\s*ir+adiasi', 'FBS-GAMMA-GD36L1', 'Contoh: "Studi FBS Gamma Iradiasi"']
];

CC.TAHAP = ['R', 'P1', 'P2', 'P3', 'P4', 'P5', 'I', 'H'];
CC.TAHAP_LABEL = { R: 'Revival', P1: 'Pasase 1', P2: 'Pasase 2', P3: 'Pasase 3', P4: 'Pasase 4', P5: 'Pasase 5', I: 'Inokulasi', H: 'Harvest' };
CC.JARAK_BAWAAN = { R: 0, P1: 2, P2: 4, P3: 6, P4: 8, P5: 10, I: 12, H: 14 };
CC.PERAN = ['admin', 'operator', 'viewer'];
CC.PERAN_LABEL = { admin: 'Admin', operator: 'Operator', viewer: 'Viewer' };

/* ------------------------------------------------------------------ */
/* 3. UTILITAS MURNI                                                   */
/* ------------------------------------------------------------------ */
CC.u = (function () {
  var BULAN = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, peb: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, ags: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, nopember: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };
  var NAMA_BULAN = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function s(v) { return v === null || v === undefined ? '' : String(v); }
  function t(v) { return s(v).replace(/\s+/g, ' ').trim(); }
  function low(v) { return t(v).toLowerCase(); }
  function kunci(v) { return low(v).replace(/[^a-z0-9]+/g, ' ').trim(); }
  function bool(v) { if (v === true || v === 1) return true; var x = low(v); return x === 'true' || x === 'ya' || x === '1' || x === 'aktif' || x === 'yes'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function validTgl(y, m, d) { if (m < 1 || m > 12 || d < 1) return false; var dim = new Date(Date.UTC(y, m, 0)).getUTCDate(); return d <= dim; }
  function keUTC(isoStr) { var p = String(isoStr).slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function dariUTC(ms) { var d = new Date(ms); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  function tambahHari(isoStr, n) { return dariUTC(keUTC(isoStr) + n * 86400000); }
  function selisihHari(a, b) { return Math.round((keUTC(b) - keUTC(a)) / 86400000); }
  function bulanDari(teks) {
    var k = low(teks).replace(/[^a-z]/g, ' ').trim().split(' ')[0];
    return BULAN[k] || 0;
  }
  /* Angka format Indonesia: 253.260 → 253260 ; 1,5 → 1.5 ; 1.250,75 → 1250.75 */
  function angka(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var x = t(v).replace(/[^0-9.,\-]/g, '');
    if (!x || x === '-' || x === '.' || x === ',') return null;
    var neg = x.charAt(0) === '-'; x = x.replace(/-/g, '');
    var titik = x.indexOf('.') > -1, koma = x.indexOf(',') > -1;
    if (titik && koma) { x = x.lastIndexOf(',') > x.lastIndexOf('.') ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, ''); }
    else if (koma) { x = /^\d{1,3}(,\d{3})+$/.test(x) && x.split(',').length > 2 ? x.replace(/,/g, '') : x.replace(',', '.'); }
    else if (titik) { if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ''); }
    var n = parseFloat(x);
    return isFinite(n) ? (neg ? -n : n) : null;
  }
  /* Kandidat tanggal dari teks tampil. Mengembalikan {iso, status, a, b, y, pola}
     status: pasti | ambigu | tidak_valid | kosong ; pola: 'dm' | 'md' | 'ymd' | 'nama' | 'serial' */
  function tanggalKandidat(v) {
    var x = t(v);
    if (!x) return { status: 'kosong' };
    if (/^\d{5}(\.\d+)?$/.test(x)) { var ser = Math.floor(+x); if (ser > 30000 && ser < 80000) { return { iso: dariUTC(Date.UTC(1899, 11, 30) + ser * 86400000), status: 'pasti', pola: 'serial' }; } }
    var m = x.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
    if (m) { var y0 = +m[1], mo0 = +m[2], d0 = +m[3]; return validTgl(y0, mo0, d0) ? { iso: iso(y0, mo0, d0), status: 'pasti', pola: 'ymd', y: y0 } : { status: 'tidak_valid' }; }
    m = x.match(/(\d{1,2})[\s\-\/.]+([A-Za-z]{3,})[\s\-\/.,]+(\d{2,4})/);
    if (m && BULAN[m[2].toLowerCase()]) { var yy = +m[3]; if (yy < 100) yy += 2000; var mm = BULAN[m[2].toLowerCase()], dd = +m[1]; return validTgl(yy, mm, dd) ? { iso: iso(yy, mm, dd), status: 'pasti', pola: 'nama', y: yy } : { status: 'tidak_valid' }; }
    m = x.match(/([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{2,4})/);
    if (m && BULAN[m[1].toLowerCase()]) { var y2 = +m[3]; if (y2 < 100) y2 += 2000; var m2 = BULAN[m[1].toLowerCase()], d2 = +m[2]; return validTgl(y2, m2, d2) ? { iso: iso(y2, m2, d2), status: 'pasti', pola: 'nama', y: y2 } : { status: 'tidak_valid' }; }
    m = x.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
    if (m) {
      var a = +m[1], b = +m[2], y = +m[3]; if (m[3].length === 2) y += 2000;
      var dm = validTgl(y, b, a), md = validTgl(y, a, b);
      if (dm && !md) return { iso: iso(y, b, a), status: 'pasti', pola: 'dm', a: a, b: b, y: y };
      if (md && !dm) return { iso: iso(y, a, b), status: 'pasti', pola: 'md', a: a, b: b, y: y };
      if (dm && md) return a === b ? { iso: iso(y, b, a), status: 'pasti', pola: 'dm', a: a, b: b, y: y } : { iso: iso(y, b, a), status: 'ambigu', pola: 'dm?', a: a, b: b, y: y, isoMd: iso(y, a, b) };
      return { status: 'tidak_valid', y: y };
    }
    return { status: 'tidak_valid' };
  }
  /* Selesaikan kandidat dengan konteks: pola tab (dm/md/campur), petunjuk bulan, tahun yang diharapkan */
  function tanggalSelesai(k, ctx) {
    ctx = ctx || {};
    var r = { iso: k.iso || '', status: k.status };
    if (k.status === 'ambigu') {
      if (ctx.bulan) {
        if (k.b === ctx.bulan) { r.iso = iso(k.y, k.b, k.a); r.status = 'pasti'; }
        else if (k.a === ctx.bulan) { r.iso = iso(k.y, k.a, k.b); r.status = 'pasti'; }
      }
      if (r.status === 'ambigu' && ctx.mode !== 'tandai') {
        if (ctx.pola === 'dm') { r.iso = iso(k.y, k.b, k.a); r.status = 'pasti'; }
        else if (ctx.pola === 'md') { r.iso = iso(k.y, k.a, k.b); r.status = 'pasti'; }
      }
    }
    if (r.iso && (r.status === 'pasti' || r.status === 'ambigu')) {
      var y = +r.iso.slice(0, 4);
      if (ctx.tahunMin && y < ctx.tahunMin) r.status = 'tidak_valid';
      if (ctx.tahunMaks && y > ctx.tahunMaks) r.status = 'tidak_valid';
    }
    return r;
  }
  /* Pola mayoritas tab dari kandidat yang tidak ambigu */
  function polaTab(kandidat) {
    var dm = 0, md = 0;
    kandidat.forEach(function (k) { if (k && k.status === 'pasti') { if (k.pola === 'dm') dm++; else if (k.pola === 'md') md++; } });
    if (dm && !md) return 'dm'; if (md && !dm) return 'md'; if (!dm && !md) return 'dm';
    return dm >= md * 9 ? 'dm' : md >= dm * 9 ? 'md' : 'campur';
  }
  /* hash cepat 53-bit (cyrb53) */
  function hash(str) {
    str = s(str); var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function slug(v) { return t(v).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function json(v, d) { if (v === null || v === undefined || v === '') return d; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return d; } }
  /* Angka dari DATABASE aplikasi (ditulis oleh aplikasi sendiri, titik = desimal) */
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var x = String(v).trim(); if (/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(x)) return parseFloat(x);
    return angka(x);
  }
  function bulat(n, k) { var f = Math.pow(10, k === undefined ? 3 : k); return Math.round((+n || 0) * f) / f; }
  function kelompok(arr, fn) { var o = {}; arr.forEach(function (x) { var k = fn(x); (o[k] = o[k] || []).push(x); }); return o; }
  function unik(arr) { var o = {}, r = []; arr.forEach(function (x) { if (!o[x]) { o[x] = 1; r.push(x); } }); return r; }
  function regex(pola) { try { return new RegExp(pola, 'i'); } catch (e) { return null; } }
  function labelBulan(isoBln) { var p = s(isoBln).split('-'); return NAMA_BULAN[+p[1]] + ' ' + p[0]; }
  function tglIndo(isoStr) { if (!isoStr) return ''; var p = s(isoStr).slice(0, 10).split('-'); return +p[2] + ' ' + NAMA_BULAN[+p[1]] + ' ' + p[0]; }
  return { s: s, t: t, low: low, kunci: kunci, bool: bool, pad: pad, iso: iso, validTgl: validTgl, keUTC: keUTC, dariUTC: dariUTC, tambahHari: tambahHari, selisihHari: selisihHari, bulanDari: bulanDari, angka: angka, num: num, tanggalKandidat: tanggalKandidat, tanggalSelesai: tanggalSelesai, polaTab: polaTab, hash: hash, slug: slug, json: json, bulat: bulat, kelompok: kelompok, unik: unik, regex: regex, labelBulan: labelBulan, tglIndo: tglIndo, NAMA_BULAN: NAMA_BULAN, BULAN: BULAN };
})();

/* ------------------------------------------------------------------ */
/* 4. GALAT, KONTEKS, RIWAYAT                                          */
/* ------------------------------------------------------------------ */
CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; };
CC.wajib = function (obj, daftar) {
  var f = {}, ada = false;
  daftar.forEach(function (k) { var v = obj[k[0]]; if (v === undefined || v === null || CC.u.t(v) === '') { f[k[0]] = k[1] + ' wajib diisi.'; ada = true; } });
  if (ada) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
};
CC.id = function (awalan) { return awalan + '-' + CC.env.uuid().replace(/-/g, '').slice(0, 10).toUpperCase(); };
CC.sekarang = function () { return CC.env.nowIso(); };
CC.hariIni = function () { return CC.env.today(); };
CC.riwayat = function (ctx, aksi, entitas, id, sebelum, sesudah, alasan) {
  CC.env.db.insert('Riwayat', [{ id: CC.id('RW'), waktu: CC.sekarang(), username: (ctx && ctx.user && ctx.user.username) || (ctx && ctx.pelaku) || 'sistem', aksi: aksi, entitas: entitas || '', entitas_id: id || '', sebelum: CC.ringkasJson(sebelum), sesudah: CC.ringkasJson(sesudah), alasan: alasan || '' }]);
};
CC.RAHASIA = /(pin|hash|salt|token|secret|pepper|password|sandi)/i;
CC.redaksi = function (o) {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(CC.redaksi);
  var r = {}; Object.keys(o).forEach(function (k) { r[k] = CC.RAHASIA.test(k) ? '[disamarkan]' : CC.redaksi(o[k]); }); return r;
};
CC.ringkasJson = function (o) { if (o === undefined || o === null || o === '') return ''; if (typeof o !== 'object') return String(o).slice(0, 2000); var s = JSON.stringify(CC.redaksi(o)); return s.length > 2000 ? s.slice(0, 1997) + '…' : s; };

/* ------------------------------------------------------------------ */
/* 5. SETTING                                                          */
/* ------------------------------------------------------------------ */
CC.setting = function () {
  var m = {}; CC.SETTING_BAWAAN.forEach(function (r) { m[r[0]] = r[1]; });
  CC.env.db.all('Setting').forEach(function (r) { if (r.kunci) m[r.kunci] = CC.u.s(r.nilai); });
  return m;
};
CC.setSetting = function (ctx, kunci, nilai) {
  var db = CC.env.db, lama = db.get('Setting', kunci);
  if (lama) { if (CC.u.s(lama.nilai) === CC.u.s(nilai)) return false; db.update('Setting', kunci, { nilai: nilai, diubah_oleh: ctx.user ? ctx.user.username : 'sistem', diubah_waktu: CC.sekarang() }); }
  else db.insert('Setting', [{ kunci: kunci, nilai: nilai, keterangan: '', diubah_oleh: ctx.user ? ctx.user.username : 'sistem', diubah_waktu: CC.sekarang() }]);
  return true;
};
CC.tanggalAcuan = function (S, p) {
  var t = (p && p.acuan) || S.tanggal_acuan;
  return /^\d{4}-\d{2}-\d{2}$/.test(t || '') ? t : CC.hariIni();
};

/* ------------------------------------------------------------------ */
/* 6. AUTENTIKASI: PIN bergaram + token HMAC                           */
/* ------------------------------------------------------------------ */
CC.auth = {
  hashPin: function (pin, salt) {
    var pepper = CC.env.prop('PIN_PEPPER') || 'pepper-belum-diatur', h = String(pin);
    for (var i = 0; i < 300; i++) h = CC.env.hmac(salt + pepper, h + salt);
    return h;
  },
  sama: function (a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; },
  kunciToken: function () { var k = CC.env.prop('TOKEN_KEY'); if (!k) throw CC.galat('SERVER', 'Kunci token belum dibuat. Jalankan setupAplikasi() sekali.'); return k; },
  buatToken: function (u, jam) {
    var now = Date.now(), p = { u: u.username, r: u.peran, i: now, x: now + (jam || 8) * 3600000 };
    var body = CC.env.b64e(JSON.stringify(p));
    return body + '.' + CC.env.hmac(CC.auth.kunciToken(), body);
  },
  verifikasi: function (token) {
    try {
      var bag = String(token || '').split('.');
      if (bag.length !== 2) return null;
      if (!CC.auth.sama(CC.env.hmac(CC.auth.kunciToken(), bag[0]), bag[1])) return null;
      var p = JSON.parse(CC.env.b64d(bag[0]));
      if (!p.x || p.x < Date.now()) return null;
      var rev = +(CC.env.prop('REV_' + p.u) || 0);
      if (p.i < rev) return null;
      return p;
    } catch (e) { return null; }
  },
  cabut: function (username) { CC.env.setProp('REV_' + username, String(Date.now())); },
  validasiPin: function (pin) { return /^\d{6,12}$/.test(String(pin || '')); },
  pinAcak: function () { var s = ''; var h = CC.env.uuid().replace(/[^0-9]/g, '') + String(Date.now()); for (var i = 0; s.length < 6 && i < h.length; i++) s += h.charAt(h.length - 1 - i); while (s.length < 6) s += String(Math.floor(Math.random() * 10)); return s.slice(0, 6); }
};
CC.cariPengguna = function (id) {
  var x = CC.u.low(id); if (!x) return null;
  var r = CC.env.db.get('Pengguna', x);
  if (r && !r.__kosong) return r;
  var all = CC.env.db.all('Pengguna');
  for (var i = 0; i < all.length; i++) { if (CC.u.low(all[i].username) === x || CC.u.low(all[i].email) === x) return all[i]; }
  return null;
};
CC.publikPengguna = function (u) { return { username: u.username, email: u.email, nama: u.nama, peran: u.peran, aktif: CC.u.bool(u.aktif), wajib_ganti_pin: CC.u.bool(u.wajib_ganti_pin), wa: u.wa || '' }; };

/* ------------------------------------------------------------------ */
/* 7. ROUTER AKSI                                                      */
/* ------------------------------------------------------------------ */
CC.SIMPAN_TAPI_GAGAL = function (code, message, extra) { return { __gagal: true, code: code, message: message, extra: extra }; };
CC.aksi = function (nama, def) { CC.A[nama] = def; };
CC.handle = function (req) {
  var env = CC.env;
  try {
    var a = CC.A[req.action];
    if (!a) throw CC.galat('VALIDATION', 'Aksi tidak dikenal: ' + req.action);
    var ctx = { env: env, user: null, sesi: {} };
    if (!a.publik) {
      var p = CC.auth.verifikasi(req.token);
      if (!p) throw CC.galat('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk lagi.');
      var u = env.db.get('Pengguna', p.u);
      if (!u || !CC.u.bool(u.aktif) || u.peran !== p.r) throw CC.galat('AUTH_REQUIRED', 'Akun tidak aktif atau peran berubah. Silakan masuk lagi.');
      ctx.user = CC.publikPengguna(u);
      if (ctx.user.wajib_ganti_pin && !a.bolehSaatGantiPin) throw CC.galat('GANTI_PIN', 'Ganti PIN terlebih dahulu.');
      if (a.roles && a.roles.indexOf(u.peran) === -1) throw CC.galat('FORBIDDEN', 'Peran Anda tidak diizinkan untuk aksi ini.');
      var S = CC.setting(), jam = +S.sesi_jam || 8;
      if (Date.now() - p.i > jam * 3600000 / 2) ctx.sesi.tokenBaru = CC.auth.buatToken(u, jam);
    }
    var hasil = a.tulis ? env.lock(function () { return a.fn(ctx, req.payload || {}); }) : a.fn(ctx, req.payload || {});
    if (hasil && hasil.__gagal) return { ok: false, error: { code: hasil.code, message: hasil.message, extra: hasil.extra } };
    var res = { ok: true, data: hasil === undefined ? null : hasil };
    if (ctx.sesi.tokenBaru) res.tokenBaru = ctx.sesi.tokenBaru;
    return res;
  } catch (e) {
    var code = e.code || 'SERVER';
    if (code === 'SERVER' && env.log) env.log('GALAT ' + req.action + ': ' + (e.stack || e.message));
    return { ok: false, error: { code: code, message: e.message || 'Terjadi kesalahan.', fields: e.fields || null } };
  }
};
CC.SEMUA = ['admin', 'operator', 'viewer'];
CC.PENULIS = ['admin', 'operator'];
CC.ADMIN = ['admin'];
