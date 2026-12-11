/* =====================================================================
 * Monitoring Raw Material PBVM v2 — LOGIKA PENGADAAN (Tahap 2)
 * Item Request & PR (FR-19), Pengadaan Medium (FR-20), laporan ke Drive (FR-22).
 * Identik di backend/Logika_5_Pengadaan.gs dan js/logika-pengadaan.js
 * Konsep Medium yang TIDAK dicampur (sama dengan aplikasi trial):
 *   kebutuhan produksi (teoretis) ≠ rencana pengadaan ≠ dipesan ≠ diterima ≠ stok.
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};

/* ------------------------------------------------------------------ */
/* 1. Skema & setting tambahan (tab dibuat otomatis saat pertama dipakai) */
/* ------------------------------------------------------------------ */
CC.SKEMA.Medium_Master = { key: 'id', kolom: ['id', 'kode_bets', 'nama', 'basis', 'sumber', 'versi_aktif', 'aktif', 'dibuat_oleh', 'waktu'] };
CC.SKEMA.Medium_Master_Versi = { key: 'id', kolom: ['id', 'master_id', 'versi', 'baris', 'catatan', 'oleh', 'waktu'] };
CC.SKEMA.Medium_Kebutuhan = { key: 'id', kolom: ['id', 'project_id', 'batch_id', 'po_label', 'gedung', 'master_id', 'versi_id', 'n_bets', 'tahap', 'tanggal', 'baris', 'total', 'adj', 'aktif', 'oleh', 'waktu'] };
CC.SKEMA.Medium_Item = { key: 'id', kolom: ['id', 'sumber', 'kebutuhan_id', 'project_id', 'batch_id', 'po_label', 'gedung', 'cid', 'kode', 'nama', 'kemasan', 'unit', 'jumlah', 'tgl_butuh', 'bulan', 'status', 'status_sejak', 'qty_pesan', 'tgl_rencana', 'tgl_perkiraan', 'supplier', 'no_po', 'catatan', 'alasan_batal', 'versi_id', 'ket', 'aktif', 'dibuat', 'diubah', 'oleh'] };
CC.SKEMA.Medium_Terima = { key: 'id', kolom: ['id', 'item_id', 'tanggal', 'jumlah', 'gedung', 'lokasi', 'rak', 'arr', 'buat_stok', 'tx_key', 'batal', 'alasan_batal', 'oleh', 'waktu'] };
CC.SKEMA.Medium_Impor = { key: 'id', kolom: ['id', 'file', 'bulan', 'sheet', 'gedung', 'n_baris', 'n_cek', 'n_belum_peta', 'status', 'oleh', 'waktu'] };
CC.SETTING_BAWAAN.push(
  ['medium_hari_butuh', '14', 'Pengadaan Medium: ingatkan bila tanggal butuh tinggal ≤ … hari'],
  ['medium_hari_ditinjau', '7', 'Pengadaan Medium: tandai Ditinjau terlalu lama setelah … hari'],
  ['medium_hari_disetujui', '3', 'Pengadaan Medium: tandai Disetujui belum dipesan setelah … hari'],
  ['medium_hari_datang', '3', 'Pengadaan Medium: ingatkan bila perkiraan datang tinggal ≤ … hari']
);

/* ------------------------------------------------------------------ */
/* 2. Logika murni Medium (pola aplikasi trial)                        */
/* ------------------------------------------------------------------ */
CC.MED = (function () {
  function tglId(t) { var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || '')); return m ? (+m[3]) + ' ' + B[+m[2] - 1] + ' ' + m[1] : String(t || ''); }
  var TAHAP = ['R', 'P1', 'P2', 'P3', 'P4', 'P5', 'Ino', 'Pool'];
  var LABEL = { R: 'R', P1: 'P1', P2: 'P2', P3: 'P3', P4: 'P4', P5: 'P5', Ino: 'Ino', Pool: 'Pool + Filtr' };
  /* tahap master ↔ kode tahap jadwal PO (jadwal memakai I = Inokulasi, H = Harvest) */
  var KE_JADWAL = { R: 'R', P1: 'P1', P2: 'P2', P3: 'P3', P4: 'P4', P5: 'P5', Ino: 'I', Pool: 'H' };
  var STATUS = ['planned', 'review', 'approved', 'ordered', 'partial', 'received', 'cancelled'];
  var STATUS_LABEL = { planned: 'Direncanakan', reminder: 'Pengingat', review: 'Ditinjau', approved: 'Disetujui', ordered: 'Dipesan', partial: 'Diterima sebagian', received: 'Diterima', cancelled: 'Dibatalkan' };
  var STATUS_MANUAL = ['planned', 'review', 'approved', 'ordered', 'cancelled'];   // diterima (sebagian/penuh) hanya lewat pencatatan penerimaan
  var PENGINGAT = { hariSebelumButuh: 14, hariDitinjau: 7, hariDisetujui: 3, hariSebelumDatang: 3 };
  /* Master contoh yang sudah ada di aplikasi trial — dimuat hanya bila Admin menekan tombolnya.
     Sumber aslinya: tabel "Kebutuhan Media untuk 1 Bets (400 Liter)" (tangkapan layar, 21 Nov 2026). */
  var MASTER_CONTOH = {
    id: 'nPOL2-400L', kode_bets: 'nPOL2', nama: 'Kebutuhan Media untuk 1 Bets (400 Liter)', basis: '1 bets = 400 Liter',
    sumber: 'Diambil dari aplikasi trial: tangkapan layar "Kebutuhan Media untuk 1 Bets (400 Liter)", 21 Nov 2026',
    baris: [
      { id: 'c01', komponen: 'DME', kemasan: '1 L', unit: 'Botol', q: { R: 1, P1: 1, P2: 5, Ino: 1 }, total: 8, adj: 10 },
      { id: 'c02', komponen: 'DME', kemasan: '20 L', unit: 'Bag', q: { P3: 1, P4: 4, P5: 22 }, total: 27, adj: 29 },
      { id: 'c03', komponen: 'NaHCO3 7%', kemasan: '1 L', unit: 'Botol', q: { R: 1, P1: 1, P2: 1, P3: 1, P4: 1, P5: 5 }, total: 10, adj: 12 },
      { id: 'c04', komponen: 'Fetal Bovine Serum (FBS)', kemasan: '500 mL', unit: 'Botol', q: { R: 1, P1: 1, P2: 3, P3: 2, P4: 10, P5: 40 }, total: 57, adj: 59 },
      { id: 'c05', komponen: 'Tryple Select', kemasan: '500 mL', unit: 'Botol', q: { P1: 1, P2: 1, P3: 1, P4: 4, P5: 14, Ino: 1 }, total: 22, adj: 24 },
      { id: 'c06', komponen: 'PBS (-)', kemasan: '1 L', unit: 'Botol', q: { P1: 1, P2: 1, P3: 2, Ino: 1 }, total: 5, adj: 7 },
      { id: 'c07', komponen: 'PBS (-)', kemasan: '20 L', unit: 'Bag', q: { P4: 1, P5: 2, Ino: 12 }, total: 15, adj: 17 },
      { id: 'c08', komponen: 'M 199 E', kemasan: '20 L', unit: 'Bag', q: { Ino: 24, Pool: 5 }, total: 29, adj: 31 },
      { id: 'c09', komponen: 'M 199 E', kemasan: '1 L', unit: 'Bag', q: { Ino: 1 }, total: 1, adj: 3 },
      { id: 'c10', komponen: 'WFI sterile', kemasan: '20L', unit: 'Bag', q: {}, total: 0, adj: 2 },
      { id: 'c11', komponen: 'NaOH 1M', kemasan: 'I L', unit: 'Botol', q: { Pool: 13 }, total: 13, adj: 15 },
      { id: 'c12', komponen: 'TC225', kemasan: '', unit: 'Buah', q: { R: 6 }, total: 6, adj: 8 },
      { id: 'c13', komponen: 'CF1', kemasan: '', unit: 'Buah', q: { P1: 2, P2: 2, P3: 2, P4: 2, P5: 8 }, total: 16, adj: 18 },
      { id: 'c14', komponen: 'CF10', kemasan: '', unit: 'Buah', q: { P1: 1 }, total: 1, adj: 3 },
      { id: 'c15', komponen: 'CF40', kemasan: '', unit: 'Buah', q: { P2: 1, P3: 3, P4: 12, P5: 50 }, total: 66, adj: 68 },
      { id: 'c16', komponen: 'TSA', kemasan: '', unit: '', q: { R: 68, P1: 34, P2: 48, P3: 48, P4: 52, P5: 89, Ino: 48, Pool: 48 }, total: 435, adj: 437 },
      { id: 'c17', komponen: 'CA', kemasan: '', unit: '', q: { R: 14, P1: 7, P2: 16, P3: 16, P4: 16, P5: 23, Ino: 18, Pool: 20 }, total: 130, adj: 132 }
    ]
  };
  function jumlahTahap(r) { var t = 0; TAHAP.forEach(function (s) { t += +((r.q || {})[s]) || 0; }); return t; }
  /* pemeriksaan master: tidak mengubah apa pun, hanya memberi peringatan */
  function cekMaster(rows) {
    var w = [];
    (rows || []).forEach(function (r) {
      if (r.aktif === false) return;
      var s = jumlahTahap(r);
      if (r.total !== null && r.total !== undefined && r.total !== '' && s !== +r.total) w.push(r.komponen + ' ' + (r.kemasan || '') + ': jumlah tahap ' + s + ' ≠ Total ' + r.total);
      if (r.adj !== null && r.adj !== undefined && r.adj !== '' && r.total !== '' && r.total !== null && +r.adj < +r.total) w.push(r.komponen + ': Adjustment lebih kecil dari Total');
      if (/^I\s*L$/.test(String(r.kemasan || '').trim())) w.push(r.komponen + ': kemasan tertulis "' + r.kemasan + '" di sumber (mungkin maksudnya 1 L) — ubah lewat revisi bila perlu');
    });
    return w;
  }
  function kunciBaris(r) { return r.komponen + ' · ' + (r.kemasan || '–') + ' · ' + (r.unit || '–'); }
  function tglPertama(q, tgl) { var d = null; TAHAP.forEach(function (s) { if (q[s] && tgl && tgl[s] && (!d || tgl[s] < d)) d = tgl[s]; }); return d; }
  /* Kebutuhan satu PO: nilai master × jumlah bets per tahap terpilih. Adjustment = Total + (Adjustment master − Total master):
     penyangga "u/ bon" ditambahkan sekali per perhitungan, tidak dikali jumlah bets (pola sheet "Plan Medium nOPV2"). */
  function hitung(versi, cfg) {
    var n = +cfg.nBets, tahap = (cfg.tahap || TAHAP).filter(function (s) { return TAHAP.indexOf(s) >= 0; });
    if (!versi || !versi.baris) throw CC.galat('VALIDATION', 'Versi master tidak ada.');
    if (!(n > 0) || Math.round(n) !== n) throw CC.galat('VALIDATION', 'Jumlah bets harus bilangan bulat > 0.', { n_bets: 'Bilangan bulat > 0.' });
    var rows = versi.baris.filter(function (r) { return r.aktif !== false; }).map(function (r) {
      var q = {}, total = 0;
      tahap.forEach(function (s) { var v = +((r.q || {})[s]) || 0; if (v) { q[s] = v * n; total += v * n; } });
      var buf = (r.adj !== '' && r.adj !== null && r.adj !== undefined && r.total !== '' && r.total !== null && r.total !== undefined) ? (+r.adj - +r.total) : 0;
      return { cid: r.id, komponen: r.komponen, kemasan: r.kemasan || '', unit: r.unit || '', kode: r.kode || '', q: q, total: total, adj: total + buf, buf: buf, butuh: tglPertama(q, cfg.tanggal) };
    });
    return { master_id: versi.master_id, versi_id: versi.id, versi: versi.versi, n_bets: n, tahap: tahap, tanggal: cfg.tanggal || {}, baris: rows,
      total: rows.reduce(function (a, r) { return a + r.total; }, 0), adj: rows.reduce(function (a, r) { return a + r.adj; }, 0) };
  }
  /* dampak perubahan: per komponen, selisih Total/Adjustment/tahap antara perhitungan lama dan baru */
  function dampak(lama, baru) {
    var m = {}, out = [];
    ((lama && lama.baris) || []).forEach(function (r) { m[r.cid] = { a: r }; });
    ((baru && baru.baris) || []).forEach(function (r) { (m[r.cid] = m[r.cid] || {}).b = r; });
    Object.keys(m).sort().forEach(function (k) {
      var a = m[k].a || { total: 0, adj: 0, q: {} }, b = m[k].b || { total: 0, adj: 0, q: {} }, ref = m[k].b || m[k].a, st = {};
      TAHAP.forEach(function (s) { var d = (+(b.q || {})[s] || 0) - (+(a.q || {})[s] || 0); if (d) st[s] = d; });
      var dt = b.total - a.total, da = b.adj - a.adj;
      if (dt || da || Object.keys(st).length || a.butuh !== b.butuh) out.push({ cid: k, komponen: ref.komponen, kemasan: ref.kemasan, unit: ref.unit, totalLama: a.total, totalBaru: b.total, adjLama: a.adj, adjBaru: b.adj, dTotal: dt, dAdj: da, dTahap: st, butuhLama: a.butuh || null, butuhBaru: b.butuh || null, hilang: !m[k].b, baru: !m[k].a });
    });
    return out;
  }
  function tanggalDariJadwal(tt) { var out = {}; TAHAP.forEach(function (s) { if (tt && tt[KE_JADWAL[s]]) out[s] = tt[KE_JADWAL[s]]; }); return out; }
  function statusTerima(item, qTerima) {
    if (item.status === 'cancelled') return 'cancelled';
    var jml = item.jumlah === '' || item.jumlah === null || item.jumlah === undefined ? null : +item.jumlah;
    if (jml !== null && qTerima >= jml && qTerima > 0) return 'received';
    if (qTerima > 0) return 'partial';
    return ['partial', 'received'].indexOf(item.status) >= 0 ? 'ordered' : item.status;
  }
  function selisih(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  /* evaluasi 1 item terhadap tanggal acuan: sisa, terlambat, pengingat (tanpa mengarang lama pengiriman) */
  function evaluasi(it, qTerima, ref, cfg) {
    cfg = cfg || PENGINGAT;
    var st = statusTerima(it, qTerima), jml = it.jumlah === '' || it.jumlah === null || it.jumlah === undefined ? null : +it.jumlah;
    var sisa = st === 'cancelled' || jml === null ? 0 : Math.max(0, jml - qTerima), selesai = st === 'cancelled' || st === 'received';
    var r = { status: st, diterima: qTerima, sisa: sisa, pengingat: [], terlambat: false, alasanTerlambat: '' };
    if (selesai) return r;
    var butuh = it.tgl_butuh, datang = it.tgl_perkiraan;
    if (butuh && butuh < ref) { r.terlambat = true; r.alasanTerlambat = 'lewat tanggal butuh ' + tglId(butuh); }
    if (datang && datang < ref && (st === 'ordered' || st === 'partial')) { r.terlambat = true; r.alasanTerlambat = (r.alasanTerlambat ? r.alasanTerlambat + '; ' : '') + 'lewat perkiraan datang ' + tglId(datang); }
    if (butuh && butuh >= ref && selisih(ref, butuh) <= cfg.hariSebelumButuh) r.pengingat.push({ jenis: 'butuh-dekat', teks: 'dibutuhkan ' + selisih(ref, butuh) + ' hari lagi' });
    if (st === 'planned' && butuh && selisih(ref, butuh) <= cfg.hariSebelumButuh) r.pengingat.push({ jenis: 'masih-rencana', teks: 'masih berstatus Direncanakan' });
    var lama = it.status_sejak ? selisih(String(it.status_sejak).slice(0, 10), ref) : null;
    if (st === 'review' && lama !== null && lama >= cfg.hariDitinjau) r.pengingat.push({ jenis: 'review-lama', teks: 'ditinjau sudah ' + lama + ' hari' });
    if (st === 'approved' && lama !== null && lama >= cfg.hariDisetujui) r.pengingat.push({ jenis: 'belum-dipesan', teks: 'disetujui ' + lama + ' hari, belum dipesan' });
    if ((st === 'ordered' || st === 'partial') && datang && datang >= ref && selisih(ref, datang) <= cfg.hariSebelumDatang) r.pengingat.push({ jenis: 'datang-dekat', teks: 'perkiraan datang ' + selisih(ref, datang) + ' hari lagi' });
    if (st === 'partial') r.pengingat.push({ jenis: 'sebagian', teks: 'sisa ' + sisa + ' belum datang' });
    if (r.terlambat) r.pengingat.push({ jenis: 'terlambat', teks: r.alasanTerlambat });
    return r;
  }
  function cfg(S) {
    var a = function (k, d) { var v = S[k]; return v !== '' && v !== null && v !== undefined && !isNaN(+v) ? +v : d; };
    return { hariSebelumButuh: a('medium_hari_butuh', 14), hariDitinjau: a('medium_hari_ditinjau', 7), hariDisetujui: a('medium_hari_disetujui', 3), hariSebelumDatang: a('medium_hari_datang', 3) };
  }
  return { TAHAP: TAHAP, LABEL: LABEL, KE_JADWAL: KE_JADWAL, STATUS: STATUS, STATUS_LABEL: STATUS_LABEL, STATUS_MANUAL: STATUS_MANUAL, PENGINGAT: PENGINGAT, MASTER_CONTOH: MASTER_CONTOH,
    jumlahTahap: jumlahTahap, cekMaster: cekMaster, kunciBaris: kunciBaris, hitung: hitung, dampak: dampak, tanggalDariJadwal: tanggalDariJadwal, statusTerima: statusTerima, evaluasi: evaluasi, cfg: cfg, selisih: selisih };
})();

/* ------------------------------------------------------------------ */
/* 3. Bantuan                                                          */
/* ------------------------------------------------------------------ */
CC.h.medVersi = function (id) { var v = CC.env.db.get('Medium_Master_Versi', id); return v ? { id: v.id, master_id: v.master_id, versi: +v.versi, baris: CC.u.json(v.baris, []) } : null; };
CC.h.medQTerima = function () { var q = {}; CC.env.db.all('Medium_Terima').forEach(function (t) { if (!CC.u.bool(t.batal)) q[t.item_id] = (q[t.item_id] || 0) + (CC.u.num(t.jumlah) || 0); }); return q; };
/* status item mengikuti penerimaan (Diterima sebagian / Diterima), selain itu tetap status manual */
/* Ringkasan untuk kartu Dashboard (FR-13): null bila modul belum dipakai */
CC.h.medRingkas = function (M, acuan) {
  var u = CC.u, items = CC.env.db.all('Medium_Item').filter(function (it) { return u.bool(it.aktif); });
  if (!items.length) return null;
  var cfg = CC.MED.cfg(M.S), qT = CC.h.medQTerima(), r = { total: 0, terlambat: 0, perhatian: 0, menunggu: 0 };
  items.forEach(function (it) {
    var ev = CC.MED.evaluasi(it, qT[it.id] || 0, acuan, cfg); if (ev.status === 'cancelled' || ev.status === 'received') return;
    r.total++; if (ev.terlambat) r.terlambat++; else if (ev.pengingat.length) r.perhatian++;
    if (ev.status === 'ordered' || ev.status === 'partial') r.menunggu++;
  });
  return r;
};
CC.h.medPerbaruiStatus = function (itemId) {
  var db = CC.env.db, it = db.get('Medium_Item', itemId); if (!it) return;
  var st = CC.MED.statusTerima(it, CC.h.medQTerima()[itemId] || 0);
  if (st !== it.status) db.update('Medium_Item', itemId, { status: st, status_sejak: CC.sekarang(), diubah: CC.sekarang() });
};
CC.h.batchApp = function (pid, bid) {
  var db = CC.env.db, x = db.get('Master_Project', pid); if (!x) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
  if (x.sumber === 'jadwal') throw CC.galat('VALIDATION', 'Kebutuhan medium dihitung untuk project yang dikelola aplikasi. Adopsi project ini dulu.');
  var b = db.get('Project_Batch', bid); if (!b || b.project_id !== pid || !CC.u.bool(b.aktif)) throw CC.galat('NOT_FOUND', 'Production Order tidak ditemukan.');
  return { x: x, b: b };
};

/* ------------------------------------------------------------------ */
/* 4. Item Request & PR (FR-19) — baca                                 */
/* ------------------------------------------------------------------ */
CC.aksi('ir.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, db = CC.env.db, ms = {}; M.ir.forEach(function (r) { ms[r.id] = r; });
    var janggal = {}; M.grantMasalah.forEach(function (g) { janggal[g.id] = 1; });
    var perIR = {};
    var grant = db.all('Grant').filter(function (g) { return g.status_sinkron !== 'hilang'; }).map(function (g) {
      var k = u.low(g.nomor_ir); if (k) perIR[k] = (perIR[k] || 0) + 1;
      return { id: g.id, no: g.no, kd: g.kode, nm: g.nama, q: u.num(g.jumlah), pb: g.nomor_ir, tg: g.tanggal, tgT: g.tanggal_teks, janggal: !!janggal[g.id] };
    });
    var ir = db.all('Item_Request').filter(function (r) { return r.status_sinkron !== 'hilang'; }).map(function (r) {
      var m = ms[r.id] || {}, pid = m.pid || '';
      return { id: r.id, no: r.no, st: u.t(r.status), jenis: r.jenis_item_request, dari: r.gudang_asal, ke: r.gudang_tujuan, kd: r.kode, nm: r.nama, q: u.num(r.kebutuhan_user), qT: r.kebutuhan_user, pb: r.nomor_ir,
        ds: r.tanggal_submit_erp, dsT: r.tanggal_submit_teks, jn: r.journal_number, ig: r.item_group, ij: r.item_journal, dt: r.tanggal_penerimaan, dtT: r.tanggal_penerimaan_teks, qt: u.num(r.jumlah_penerimaan), sat: r.satuan,
        pk: r.project_kolom, pid: pid, g: pid && M.pMap[pid] ? M.pMap[pid].gedung : '', ms: m.ms || [], umur: m.umur, menunggu: !!m.menunggu, nGrant: perIR[u.low(r.nomor_ir)] || 0 };
    });
    var pr = db.all('PR').filter(function (r) { return r.status_sinkron !== 'hilang'; }).map(function (r) {
      return { id: r.id, no: r.no, rk: r.rkap_non_rkap, th: r.tahun, tg: r.tanggal_pengajuan, tgT: r.tanggal_teks, kd: r.kode, nm: r.nama, q: u.num(r.kebutuhan_user), qT: r.kebutuhan_user, pr: r.pr, po: r.po, eta: r.eta, st: r.status, note: r.note };
    });
    return { acuan: CC.tanggalAcuan(M.S, p), ambang: +M.S.ambang_ir_hari || 60, ir: ir, pr: pr, grant: grant };
  }
});

/* ------------------------------------------------------------------ */
/* 5. Pengadaan Medium (FR-20)                                         */
/* ------------------------------------------------------------------ */
CC.aksi('medium.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, db = CC.env.db, acuan = CC.tanggalAcuan(M.S, p), cfg = CC.MED.cfg(M.S), kode = {};
    var versiAll = db.all('Medium_Master_Versi'), dipakai = {};
    var keb = db.all('Medium_Kebutuhan').filter(function (k) { return u.bool(k.aktif); }).map(function (k) {
      dipakai[k.versi_id] = (dipakai[k.versi_id] || 0) + 1;
      var pr = M.pMap[k.project_id], b = db.get('Project_Batch', k.batch_id), baris = u.json(k.baris, []);
      baris.forEach(function (r) { if (r.kode) kode[r.kode] = 1; });
      return { id: k.id, pid: k.project_id, pNama: pr ? pr.nama : k.project_id, pSelesai: !pr || pr.status === 'selesai', bid: k.batch_id, po: k.po_label, poBatal: !b || !u.bool(b.aktif) || u.low(b.status) === 'batal', g: k.gedung, mid: k.master_id, vid: k.versi_id, n: +k.n_bets, tahap: u.json(k.tahap, []), tanggal: u.json(k.tanggal, {}), baris: baris, total: u.num(k.total), adj: u.num(k.adj), oleh: k.oleh, waktu: k.waktu };
    });
    var master = db.all('Medium_Master').map(function (m) {
      var vs = versiAll.filter(function (v) { return v.master_id === m.id; }).sort(function (a, b) { return +a.versi - +b.versi; });
      return { id: m.id, kode_bets: m.kode_bets, nama: m.nama, basis: m.basis, sumber: m.sumber, versi_aktif: m.versi_aktif, aktif: u.bool(m.aktif),
        versi: vs.map(function (v) { var bs = u.json(v.baris, []); bs.forEach(function (r) { if (r.kode) kode[r.kode] = 1; }); return { id: v.id, versi: +v.versi, catatan: v.catatan, oleh: v.oleh, waktu: v.waktu, baris: bs, dipakai: dipakai[v.id] || 0 }; }) };
    });
    var qT = CC.h.medQTerima();
    var items = db.all('Medium_Item').filter(function (it) { return u.bool(it.aktif); }).map(function (it) {
      if (it.kode) kode[it.kode] = 1;
      var pr = M.pMap[it.project_id];
      return { id: it.id, sumber: it.sumber, kebId: it.kebutuhan_id, pid: it.project_id, pNama: pr ? pr.nama : (it.project_id || ''), bid: it.batch_id, po: it.po_label, g: it.gedung, cid: it.cid, kd: it.kode, kdAda: !!(it.kode && M.material[it.kode]), nm: it.nama, kemasan: it.kemasan, unit: it.unit,
        jumlah: u.num(it.jumlah), butuh: it.tgl_butuh, bulan: it.bulan, status: it.status, sejak: it.status_sejak, pesan: u.num(it.qty_pesan) || 0, rencana: it.tgl_rencana, datang: it.tgl_perkiraan, supplier: it.supplier, noPO: it.no_po, catatan: it.catatan, alasanBatal: it.alasan_batal, vid: it.versi_id, ket: it.ket, dibuat: it.dibuat, diubah: it.diubah, oleh: it.oleh,
        ev: CC.MED.evaluasi(it, qT[it.id] || 0, acuan, cfg) };
    });
    var terima = db.all('Medium_Terima').map(function (t) { return { id: t.id, item: t.item_id, tg: t.tanggal, q: u.num(t.jumlah), g: t.gedung, lok: t.lokasi, rak: t.rak, arr: t.arr, stok: u.bool(t.buat_stok), tx: t.tx_key, batal: u.bool(t.batal), alasan: t.alasan_batal, oleh: t.oleh, waktu: t.waktu }; });
    // PO project aplikasi yang belum punya tipe/master medium (kebutuhannya tidak dihitung diam-diam)
    var aktifKeb = {}; keb.forEach(function (k) { aktifKeb[k.bid] = 1; });
    var poTanpa = [], poSemua = [];
    db.all('Project_Batch').forEach(function (b) {
      if (!u.bool(b.aktif) || u.low(b.status) === 'batal') return; var pr = M.pMap[b.project_id]; if (!pr || pr.sumber === 'jadwal' || pr.status === 'selesai') return;
      var o = { pid: pr.id, pNama: pr.nama, g: pr.gedung, bid: b.id, po: b.po_label, mid: b.medium_tipe, n: u.num(b.medium_bets) || 1, tt: CC.model.tglTahap(b, pr.jarak || M.jarakBawaan) || {}, adaKeb: !!aktifKeb[b.id] };
      poSemua.push(o); if (!b.medium_tipe) poTanpa.push(o);
    });
    var gd = M.gedung.filter(function (g) { return g.kategori === 'dikelola'; }).map(function (g) { return g.kode; }), stok = {};
    Object.keys(kode).forEach(function (kd) { if (!M.material[kd]) return; stok[kd] = { nama: M.material[kd].nama, g: {} }; gd.forEach(function (g) { var s = CC.model.stok(M, g, kd, '', acuan); stok[kd].g[g] = s.s === undefined ? null : s.s; }); });
    return { acuan: acuan, cfg: cfg, master: master, keb: keb, items: items, terima: terima, po: poSemua, poTanpa: poTanpa, stok: stok, gedung: gd, impor: db.all('Medium_Impor'), contoh: CC.MED.MASTER_CONTOH.id };
  }
});

CC.aksi('medium.master.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u, f = {}, waktu = CC.sekarang(), id = u.t(p.id), master;
    if (p.contoh) p = Object.assign({ baru: true, catatan: 'Master contoh dari aplikasi trial' }, JSON.parse(JSON.stringify(CC.MED.MASTER_CONTOH)));
    id = u.t(p.id);
    var baris = (p.baris || []).map(function (r, i) {
      var q = {}; CC.MED.TAHAP.forEach(function (s) { var v = r.q ? u.angka(r.q[s]) : null; if (v !== null && v !== 0) q[s] = v; if (v !== null && v < 0) f['baris_' + i] = 'Angka tidak boleh negatif.'; });
      if (!u.t(r.komponen)) f['baris_' + i] = 'Nama komponen baris ' + (i + 1) + ' wajib diisi.';
      return { id: u.t(r.id) || ('c' + ('0' + (i + 1)).slice(-2) + '-' + CC.env.uuid().slice(0, 4)), komponen: u.t(r.komponen), kemasan: u.t(r.kemasan), unit: u.t(r.unit), kode: u.t(r.kode), q: q, total: u.angka(r.total) === null ? '' : u.angka(r.total), adj: u.angka(r.adj) === null ? '' : u.angka(r.adj), aktif: r.aktif !== false };
    });
    if (p.baru) {
      if (!/^[A-Za-z0-9][\w.-]{1,39}$/.test(id)) f.id = 'ID 2–40 karakter: huruf, angka, titik, garis.'; else if (db.get('Medium_Master', id)) f.id = 'ID master sudah dipakai.';
      if (!u.t(p.kode_bets)) f.kode_bets = 'Kode bets wajib diisi.'; if (!u.t(p.nama)) f.nama = 'Nama tabel wajib diisi.';
    } else {
      master = db.get('Medium_Master', id); if (!master) throw CC.galat('NOT_FOUND', 'Master tidak ditemukan.');
      if (!u.t(p.catatan)) f.catatan = 'Catatan revisi wajib diisi.';
      if (!baris.length) f.baris = 'Isi minimal satu komponen.';
    }
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian master.', f);
    var n = p.baru ? 1 : db.all('Medium_Master_Versi').filter(function (v) { return v.master_id === id; }).length + 1, vid = id + '-v' + n;
    db.insert('Medium_Master_Versi', [{ id: vid, master_id: id, versi: n, baris: JSON.stringify(baris), catatan: u.t(p.catatan) || (p.baru ? 'Versi awal' : ''), oleh: ctx.user.username, waktu: waktu }]);
    if (p.baru) db.insert('Medium_Master', [{ id: id, kode_bets: u.t(p.kode_bets), nama: u.t(p.nama), basis: u.t(p.basis), sumber: u.t(p.sumber), versi_aktif: vid, aktif: 'TRUE', dibuat_oleh: ctx.user.username, waktu: waktu }]);
    else db.update('Medium_Master', id, { versi_aktif: vid, waktu: waktu });
    CC.riwayat(ctx, p.baru ? 'medium_master_buat' : 'medium_master_revisi', 'Medium_Master', id, p.baru ? '' : { versi: master.versi_aktif }, { versi: vid, komponen: baris.length }, u.t(p.catatan));
    return { id: id, versi_id: vid, peringatan: CC.MED.cekMaster(baris) };
  }
});
CC.aksi('medium.master.aktif', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, m = db.get('Medium_Master', p.id); if (!m) throw CC.galat('NOT_FOUND', 'Master tidak ditemukan.');
    db.update('Medium_Master', p.id, { aktif: p.aktif ? 'TRUE' : 'FALSE' });
    CC.riwayat(ctx, p.aktif ? 'medium_master_aktif' : 'medium_master_nonaktif', 'Medium_Master', p.id, { aktif: m.aktif }, { aktif: !!p.aktif }, p.alasan || ''); return { ok: true };
  }
});
/* Hitung kebutuhan medium satu PO dari versi aktif master: simpan=false → pratinjau + dampak; simpan=true → snapshot tersimpan */
CC.aksi('medium.kebutuhan.hitung', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, pb = CC.h.batchApp(p.project_id, p.batch_id), x = pb.x, b = pb.b;
    var lamaRow = db.all('Medium_Kebutuhan').filter(function (k) { return k.batch_id === b.id && u.bool(k.aktif); })[0];
    var lama = lamaRow ? { baris: u.json(lamaRow.baris, []), versi_id: lamaRow.versi_id, n_bets: +lamaRow.n_bets, total: u.num(lamaRow.total), adj: u.num(lamaRow.adj) } : null;
    if (!u.t(p.master_id)) {   // kosongkan tipe medium PO ini
      if (!p.simpan) return { calc: null, dampak: CC.MED.dampak(lama, null), lama: lama };
      db.update('Project_Batch', b.id, { medium_tipe: '', medium_bets: '' }); if (lamaRow) db.update('Medium_Kebutuhan', lamaRow.id, { aktif: 'FALSE' });
      CC.riwayat(ctx, 'medium_kebutuhan_hapus', 'Project', x.project_id, { po: b.po_label, master: b.medium_tipe }, { master: '' }, p.alasan || ''); return { id: '' };
    }
    var m = db.get('Medium_Master', p.master_id); if (!m || !u.bool(m.aktif)) throw CC.galat('VALIDATION', 'Pilih master medium yang aktif.', { master_id: 'Pilih master aktif.' });
    var versi = CC.h.medVersi(m.versi_aktif); if (!versi) throw CC.galat('VALIDATION', 'Versi aktif master tidak ditemukan.');
    var tt = CC.model.tglTahap(b, u.json(x.jarak_tahap, null) || M.jarakBawaan) || {};
    var calc = CC.MED.hitung(versi, { nBets: u.angka(p.n_bets), tahap: p.tahap && p.tahap.length ? p.tahap : CC.MED.TAHAP, tanggal: CC.MED.tanggalDariJadwal(tt) });
    var dmp = CC.MED.dampak(lama, calc);
    if (!p.simpan) return { calc: calc, dampak: dmp, lama: lama };
    if (lamaRow) db.update('Medium_Kebutuhan', lamaRow.id, { aktif: 'FALSE' });
    var id = CC.id('MK');
    db.insert('Medium_Kebutuhan', [{ id: id, project_id: x.project_id, batch_id: b.id, po_label: b.po_label, gedung: x.gedung, master_id: m.id, versi_id: versi.id, n_bets: calc.n_bets, tahap: JSON.stringify(calc.tahap), tanggal: JSON.stringify(calc.tanggal), baris: JSON.stringify(calc.baris), total: calc.total, adj: calc.adj, aktif: 'TRUE', oleh: ctx.user.username, waktu: CC.sekarang() }]);
    db.update('Project_Batch', b.id, { medium_tipe: m.id, medium_bets: calc.n_bets });
    CC.riwayat(ctx, 'medium_kebutuhan_hitung', 'Project', x.project_id, lama ? { versi: lama.versi_id, bets: lama.n_bets, adj: lama.adj } : '', { po: b.po_label, versi: versi.id, bets: calc.n_bets, total: calc.total, adj: calc.adj, berubah: dmp.length }, p.alasan || '');
    return { id: id, total: calc.total, adj: calc.adj, berubah: dmp.length };
  }
});
/* Jadikan kebutuhan PO sebagai rencana pengadaan (status Direncanakan); item yang sudah diproses tidak ditimpa. Tidak membuat stok. */
CC.aksi('medium.rencana.dariKeb', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u, k = db.get('Medium_Kebutuhan', p.id); if (!k || !u.bool(k.aktif)) throw CC.galat('NOT_FOUND', 'Kebutuhan tidak ditemukan atau sudah diganti perhitungan baru.');
    var versi = CC.h.medVersi(k.versi_id) || { baris: [] }, kodeDari = {}; versi.baris.forEach(function (r) { kodeDari[r.id] = r.kode || ''; });
    var w = CC.sekarang(), baru = [], ubah = 0, lewat = 0;
    u.json(k.baris, []).forEach(function (r) {
      if (!(r.adj > 0)) return;
      var id = 'MI-' + k.batch_id + '-' + r.cid, lama = db.get('Medium_Item', id);
      var row = { sumber: 'po', kebutuhan_id: k.id, project_id: k.project_id, batch_id: k.batch_id, po_label: k.po_label, gedung: k.gedung, cid: r.cid, kode: r.kode || kodeDari[r.cid] || (lama ? lama.kode : ''), nama: r.komponen, kemasan: r.kemasan, unit: r.unit, jumlah: r.adj, tgl_butuh: r.butuh || '', bulan: (r.butuh || '').slice(0, 7), versi_id: k.versi_id, ket: 'dari kebutuhan ' + k.versi_id + ' (' + k.n_bets + ' bets)', aktif: 'TRUE', diubah: w, oleh: ctx.user.username };
      if (lama) { if (lama.status !== 'planned' || !u.bool(lama.aktif)) { lewat++; return; } db.update('Medium_Item', id, row); ubah++; }
      else baru.push(Object.assign(row, { id: id, status: 'planned', status_sejak: w, qty_pesan: 0, tgl_rencana: '', tgl_perkiraan: '', supplier: '', no_po: '', catatan: '', alasan_batal: '', dibuat: w }));
    });
    if (baru.length) db.insert('Medium_Item', baru);
    CC.riwayat(ctx, 'medium_rencana_dari_po', 'Medium_Kebutuhan', k.id, '', { po: k.po_label, baru: baru.length, diperbarui: ubah, dilewati: lewat }, '');
    return { baru: baru.length, diperbarui: ubah, dilewati: lewat };
  }
});
/* Tambah item rencana manual, atau ubah status / pesanan / pemetaan material satu item */
CC.aksi('medium.item.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, f = {}, w = CC.sekarang(), re = /^\d{4}-\d{2}-\d{2}$/;
    var tgl = function (k) { var v = u.t(p[k]); if (v && !re.test(v)) f[k] = 'Tanggal tidak valid.'; return v; };
    if (p.kode !== undefined && u.t(p.kode) && !M.material[u.t(p.kode)]) f.kode = 'Kode harus ada di master material.';
    if (!p.id) {
      if (!u.t(p.nama)) f.nama = 'Nama media wajib diisi.';
      var j0 = u.angka(p.jumlah); if (!(j0 > 0)) f.jumlah = 'Jumlah rencana harus > 0.';
      var b0 = tgl('tgl_butuh'), g0 = u.t(p.gedung) ? CC.h.gedungKode(M, p.gedung) : '';
      if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian item.', f);
      var id0 = CC.id('MI');
      db.insert('Medium_Item', [{ id: id0, sumber: 'manual', kebutuhan_id: '', project_id: u.t(p.project_id), batch_id: '', po_label: u.t(p.po_label), gedung: g0, cid: '', kode: u.t(p.kode), nama: u.t(p.nama), kemasan: u.t(p.kemasan), unit: u.t(p.unit), jumlah: j0, tgl_butuh: b0, bulan: b0 ? b0.slice(0, 7) : u.t(p.bulan), status: 'planned', status_sejak: w, qty_pesan: 0, tgl_rencana: '', tgl_perkiraan: '', supplier: '', no_po: '', catatan: u.t(p.catatan), alasan_batal: '', versi_id: '', ket: 'rencana manual', aktif: 'TRUE', dibuat: w, diubah: w, oleh: ctx.user.username }]);
      CC.riwayat(ctx, 'medium_item_buat', 'Medium_Item', id0, '', { nama: u.t(p.nama), jumlah: j0 }, ''); return { id: id0 };
    }
    var it = db.get('Medium_Item', p.id); if (!it) throw CC.galat('NOT_FOUND', 'Item tidak ditemukan.');
    var patch = {};
    if (p.status !== undefined) { if (CC.MED.STATUS_MANUAL.indexOf(p.status) === -1) f.status = 'Status tidak dikenal.'; if (p.status === 'cancelled' && !u.t(p.alasan)) f.alasan = 'Isi alasan pembatalan.'; }
    if (p.qty_pesan !== undefined) { var qp = u.t(p.qty_pesan) === '' ? 0 : u.angka(p.qty_pesan); if (qp === null || qp < 0) f.qty_pesan = 'Jumlah dipesan tidak valid.'; else patch.qty_pesan = qp; }
    if (p.jumlah !== undefined && u.t(p.jumlah) !== '') { var jm = u.angka(p.jumlah); if (!(jm > 0)) f.jumlah = 'Jumlah rencana harus > 0.'; else patch.jumlah = jm; }
    ['tgl_rencana', 'tgl_perkiraan', 'tgl_butuh'].forEach(function (k) { if (p[k] !== undefined) patch[k] = tgl(k); });
    ['supplier', 'no_po', 'catatan'].forEach(function (k) { if (p[k] !== undefined) patch[k] = u.t(p[k]); });
    if (p.kode !== undefined) patch.kode = u.t(p.kode);
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian item.', f);
    if (patch.tgl_butuh) patch.bulan = patch.tgl_butuh.slice(0, 7);
    var stLama = it.status;
    if (p.status !== undefined) {
      if (p.status === 'cancelled') { patch.status = 'cancelled'; patch.alasan_batal = u.t(p.alasan); }
      else { patch.alasan_batal = ''; patch.status = CC.MED.statusTerima(Object.assign({}, it, patch, { status: p.status }), CC.h.medQTerima()[it.id] || 0); }
      if (patch.status !== stLama) patch.status_sejak = w;
    }
    patch.diubah = w; patch.oleh = ctx.user.username;
    db.update('Medium_Item', it.id, patch);
    var sb = {}; Object.keys(patch).forEach(function (k) { if (k !== 'diubah' && k !== 'oleh') sb[k] = it[k]; });
    CC.riwayat(ctx, patch.status && patch.status !== stLama ? 'medium_item_status' : (p.kode !== undefined && patch.kode !== it.kode ? 'medium_item_peta' : 'medium_item_ubah'), 'Medium_Item', it.id, sb, patch, u.t(p.alasan) || (patch.status && patch.status !== stLama ? CC.MED.STATUS_LABEL[stLama] + ' → ' + CC.MED.STATUS_LABEL[patch.status] : ''));
    return { id: it.id, status: patch.status || stLama };
  }
});
/* Catat (atau ubah) penerimaan barang. Masuk stok hanya bila dicentang: transaksi masuk di Transaksi_Aplikasi. */
CC.aksi('medium.terima.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, f = {}, w = CC.sekarang();
    var it = db.get('Medium_Item', p.item_id); if (!it || !u.bool(it.aktif)) throw CC.galat('NOT_FOUND', 'Item tidak ditemukan.');
    if (it.status === 'cancelled') throw CC.galat('VALIDATION', 'Item dibatalkan tidak bisa menerima barang.');
    var lama = p.id ? db.get('Medium_Terima', p.id) : null; if (p.id && (!lama || lama.item_id !== it.id || u.bool(lama.batal))) throw CC.galat('NOT_FOUND', 'Penerimaan tidak ditemukan.');
    var q = u.angka(p.jumlah); if (!(q > 0)) f.jumlah = 'Jumlah harus > 0.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal || '')) f.tanggal = 'Tanggal diterima wajib diisi.'; else if (p.tanggal > u.tambahHari(M.hariIni, 1)) f.tanggal = 'Tanggal tidak boleh di masa depan.';
    var g = CC.h.gedungKode(M, p.gedung); if (!g || !M.gMap[g] || M.gMap[g].kategori !== 'dikelola') f.gedung = 'Pilih gedung yang dikelola.';
    if (!u.t(p.lokasi)) f.lokasi = 'Lokasi simpan wajib diisi.';
    var stok = !!p.buat_stok, m = it.kode ? M.material[it.kode] : null;
    if (stok && (!m || !m.aktif)) f.buat_stok = 'Petakan item ke master material dulu sebelum dicatat masuk stok.';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian penerimaan.', f);
    var row = { item_id: it.id, tanggal: p.tanggal, jumlah: q, gedung: g, lokasi: u.t(p.lokasi), rak: u.t(p.rak), arr: u.t(p.arr), buat_stok: stok ? 'TRUE' : 'FALSE', oleh: ctx.user.username, waktu: w };
    var tx = lama && lama.tx_key ? lama.tx_key : '';
    if (stok) {
      var t = { tanggal: p.tanggal, kode: m.kode, nama: m.nama, jumlah: q, satuan: m.satuan, lokasi: row.lokasi, rak: row.rak, gedung_stok: g, arr: row.arr || ('MED-' + it.id.slice(-6)), keperluan: 'Penerimaan medium: ' + it.nama + (it.po_label ? ' · ' + it.po_label : ''), project_id: it.project_id || '', po_label: it.po_label || '' };
      if (tx && db.get('Transaksi_Aplikasi', tx)) db.update('Transaksi_Aplikasi', tx, Object.assign(t, { status: 'aktif', alasan_batal: '' }));
      else { tx = 'APP-' + p.tanggal.replace(/-/g, '') + '-' + CC.env.uuid().replace(/-/g, '').slice(0, 6).toUpperCase(); db.insert('Transaksi_Aplikasi', [Object.assign(t, { tx_key: tx, jenis: 'masuk', gedung_tujuan: '', no_gin: '', lot: '', status: 'aktif', sesi_opname_id: '', alasan_batal: '', dibuat_oleh: ctx.user.username, waktu: w })]); }
    } else if (tx && db.get('Transaksi_Aplikasi', tx)) { db.update('Transaksi_Aplikasi', tx, { status: 'dibatalkan', alasan_batal: 'Penerimaan medium tidak lagi dicatat masuk stok' }); tx = ''; }
    row.tx_key = tx;
    var id = lama ? lama.id : CC.id('MT');
    if (lama) db.update('Medium_Terima', id, row); else db.insert('Medium_Terima', [Object.assign(row, { id: id, batal: 'FALSE', alasan_batal: '' })]);
    CC.h.medPerbaruiStatus(it.id);
    CC.riwayat(ctx, lama ? 'medium_terima_ubah' : 'medium_terima', 'Medium_Item', it.id, lama ? { jumlah: lama.jumlah, tanggal: lama.tanggal } : '', { jumlah: q, tanggal: p.tanggal, masuk_stok: stok, tx: tx }, '');
    return { id: id, tx_key: tx };
  }
});
CC.aksi('medium.terima.batal', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u, t = db.get('Medium_Terima', p.id); if (!t || u.bool(t.batal)) throw CC.galat('NOT_FOUND', 'Penerimaan tidak ditemukan.');
    if (!u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan pembatalan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    db.update('Medium_Terima', t.id, { batal: 'TRUE', alasan_batal: u.t(p.alasan) });
    if (t.tx_key && db.get('Transaksi_Aplikasi', t.tx_key)) db.update('Transaksi_Aplikasi', t.tx_key, { status: 'dibatalkan', alasan_batal: 'Penerimaan medium dibatalkan: ' + u.t(p.alasan) });
    CC.h.medPerbaruiStatus(t.item_id);
    CC.riwayat(ctx, 'medium_terima_batal', 'Medium_Item', t.item_id, { jumlah: t.jumlah, tanggal: t.tanggal }, { batal: true }, p.alasan);
    return { ok: true };
  }
});
CC.aksi('medium.atur', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var peta = { hariSebelumButuh: 'medium_hari_butuh', hariDitinjau: 'medium_hari_ditinjau', hariDisetujui: 'medium_hari_disetujui', hariSebelumDatang: 'medium_hari_datang' }, f = {}, ubah = {};
    Object.keys(peta).forEach(function (k) { if (p[k] === undefined) return; var v = CC.u.angka(p[k]); if (v === null || v < 0 || Math.round(v) !== v) f[k] = 'Bilangan bulat ≥ 0.'; else ubah[peta[k]] = String(v); });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa batas pengingat.', f);
    Object.keys(ubah).forEach(function (k) { CC.setSetting(ctx, k, ubah[k]); });
    CC.riwayat(ctx, 'medium_atur', 'Setting', 'medium', '', ubah, ''); return { ok: true };
  }
});

/* ------------------------------------------------------------------ */
/* 6. Laporan PDF ke Drive (FR-22)                                     */
/* ------------------------------------------------------------------ */
CC.aksi('laporan.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    if (!CC.env.drive || !CC.env.drive.simpanBerkas) throw CC.galat('VALIDATION', 'Simpan ke Drive tidak tersedia di mode demo. Berkas PDF tetap bisa diunduh.');
    var nama = CC.u.t(p.nama).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120) || 'Laporan';
    if (!/^[A-Za-z0-9+/=]+$/.test(p.base64 || '') || p.base64.length > 14000000) throw CC.galat('VALIDATION', 'Berkas laporan tidak valid atau terlalu besar.');
    var r = CC.env.drive.simpanBerkas(nama, p.base64, p.mime === 'application/pdf' ? 'application/pdf' : 'application/octet-stream');
    CC.riwayat(ctx, 'laporan_simpan', 'Laporan', r.id, '', { nama: nama, url: r.url }, p.keterangan || '');
    return r;
  }
});
