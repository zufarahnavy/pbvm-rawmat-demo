/* =====================================================================
 * Monitoring Raw Material PBVM v2 — LOGIKA MODEL & HITUNG
 * Identik di backend/Logika_3_Model.gs dan js/logika-model.js
 * Model dibangun sekali per versi data (di-cache oleh adaptor), lalu dipakai
 * semua aksi baca: transaksi ternormalisasi + koreksi + tautan, masalah data,
 * buku stok, Saldo Cepat, kebutuhan project, kesiapan & proyeksi (FR-12).
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};

CC.STATUS = {
  siap: { label: 'Siap', urut: 5 }, pas: { label: 'Pas (tanpa cadangan)', urut: 4 }, belum_ada: { label: 'Data stok belum ada', urut: 3 },
  kurang_gedung: { label: 'Kurang di gedung', urut: 2 }, kurang: { label: 'Kurang', urut: 1 }
};
CC.MASALAH = {
  TGL: { lv: 'penting', label: 'Tanggal belum pasti' }, QTY: { lv: 'penting', label: 'Jumlah kosong' },
  GDG: { lv: 'penting', label: 'Gedung belum teridentifikasi' }, KMB: { lv: 'penting', label: 'Kemungkinan baris kembar' },
  KODE: { lv: 'sedang', label: 'Kode barang kosong/tidak standar' }, SAT: { lv: 'sedang', label: 'Satuan belum baku' },
  PRJ: { lv: 'sedang', label: 'Pengeluaran tanpa project' }, TUJ: { lv: 'sedang', label: 'Gedung tujuan di keterangan berbeda dari lokasi' },
  ARR: { lv: 'ringan', label: 'ARR atau No. GIN kosong' }, NO: { lv: 'ringan', label: 'Nomor urut dipakai lebih dari sekali' },
  LOKP: { lv: 'ringan', label: 'Kode lokasi kolom P tidak cocok dengan LOKASI' }, HIL: { lv: 'info', label: 'Baris hilang dari spreadsheet' }
};

CC.model = {
  ambil: function () {
    if (CC._M) return CC._M;
    var c = CC.env.modelGet ? CC.env.modelGet() : null;
    if (c && c.__v === CC.VERSI) { CC._M = c; return c; }
    var M = CC.model.bangun(); M.__v = CC.VERSI;
    if (CC.env.modelPut) CC.env.modelPut(M);
    CC._M = M; return M;
  },
  reset: function () { CC._M = null; },
  /* Tanggal per tahap satu PO project aplikasi: tanggal_tahap (JSON, hasil ubah per tahap) bila ada,
     bila tidak dihitung dari Tanggal R + jarak tahap project. Hasil { R: 'yyyy-mm-dd', P1: … } atau null. */
  tglTahap: function (b, jarak) {
    var u = CC.u, re = /^\d{4}-\d{2}-\d{2}$/, o = u.json(b.tanggal_tahap, null), r = {};
    if (o && typeof o === 'object') { CC.TAHAP.forEach(function (tp) { if (re.test(o[tp] || '')) r[tp] = o[tp]; }); if (Object.keys(r).length) return r; }
    if (!re.test(b.tanggal_r || '')) return null;
    jarak = jarak || CC.JARAK_BAWAAN;
    CC.TAHAP.forEach(function (tp) { if (jarak[tp] === undefined || jarak[tp] === null || jarak[tp] === '') return; r[tp] = u.tambahHari(b.tanggal_r, +jarak[tp]); });
    return r;
  },

  bangun: function () {
    var u = CC.u, db = CC.env.db, S = CC.setting();
    var M = { S: S, dibangun: CC.sekarang(), hariIni: CC.hariIni() };
    // ---- Gedung, aturan
    M.gedung = db.all('Master_Gedung').filter(function (g) { return u.bool(g.aktif); }).sort(function (a, b) { return (+a.urutan || 99) - (+b.urutan || 99); })
      .map(function (g) { return { kode: g.kode, label: g.label, kategori: g.kategori, pola: g.pola_nama }; });
    M.gMap = {}; M.gedung.forEach(function (g) { M.gMap[g.kode] = g; });
    var aturan = db.all('Aturan').filter(function (a) { return u.bool(a.aktif); });
    var aLok = aturan.filter(function (a) { return a.jenis === 'lokasi_gedung'; }).map(function (a) { return { re: u.regex(a.pola), nilai: a.nilai }; }).filter(function (a) { return a.re; });
    var aSat = {}; aturan.filter(function (a) { return a.jenis === 'satuan'; }).forEach(function (a) { String(a.pola).split('|').forEach(function (v) { aSat[u.low(v)] = a.nilai; }); aSat[u.low(a.nilai)] = a.nilai; });
    var aPola = aturan.filter(function (a) { return a.jenis === 'pola_project'; }).map(function (a) { return { re: u.regex(a.pola), pid: a.nilai }; }).filter(function (a) { return a.re; });
    M.satuanBaku = u.unik(Object.keys(aSat).map(function (k) { return aSat[k]; }));
    function gedungDariLokasi(lok) {
      var x = u.t(lok); if (!x) return '';
      var ur = CC.lokasi.urai(x); if (ur && M.gMap[ur.gedung]) return ur.gedung;
      for (var i = 0; i < aLok.length; i++) if (aLok[i].re.test(x)) return aLok[i].nilai;
      return '';
    }
    M.gedungDariLokasi = null;
    function petaSatuan(s) { var k = u.low(s); return k ? (aSat[k] || null) : null; }
    // ---- Material & alias
    M.material = {}; var aliasG = {};
    db.all('Master_Material').forEach(function (m) {
      if (!m.kode) return;
      M.material[m.kode] = { kode: m.kode, nama: m.nama_erp, satuan: m.satuan_baku, kategori: m.kategori || 'RawMat', stok_min: u.num(m.stok_min), alias: m.alias_jadwal || '', aktif: u.bool(m.aktif) };
      if (!u.bool(m.aktif)) return;
      aliasG[u.kunci(m.kode)] = m.kode; aliasG[u.kunci(m.nama_erp)] = aliasG[u.kunci(m.nama_erp)] || m.kode;
      String(m.alias_jadwal || '').split(/[;,|]/).forEach(function (a) { if (u.t(a)) aliasG[u.kunci(a)] = m.kode; });
    });
    var aliasP = {};
    db.all('Alias_Material').forEach(function (a) { if (!u.bool(a.aktif)) return; (aliasP[a.project_id] = aliasP[a.project_id] || {})[u.kunci(a.nama_di_jadwal)] = a.kode_material; });
    function kodeDariNama(pid, nama) { var k = u.kunci(nama); return (aliasP[pid] && aliasP[pid][k]) || aliasG[k] || ''; }
    M.kodeDariNama = null;
    // ---- Project
    M.project = db.all('Master_Project').map(function (p) {
      return { id: p.project_id, nama: p.nama, gedung: p.gedung, status: p.status || 'aktif', sumber: p.sumber || 'jadwal', tab: p.tab_jadwal, mulai: p.tgl_mulai, selesai: p.tgl_selesai, target_qty: p.target_qty, target_satuan: p.target_satuan, target_catatan: p.target_catatan, jarak: u.json(p.jarak_tahap, null), ditutup: p.ditutup_pada, alasan_tutup: p.alasan_tutup, catatan: p.catatan };
    });
    M.pMap = {}; M.project.forEach(function (p) { M.pMap[p.id] = p; });
    var namaProject = {}; M.project.forEach(function (p) { namaProject[u.kunci(p.nama)] = p.id; namaProject[u.kunci(p.id)] = p.id; });
    // ---- Jadwal tahap & kebutuhan
    var jt = db.all('Jadwal_Tahap');
    M.jarakBawaan = (function () {
      var set = u.json(S.jarak_tahap_bawaan, null); if (set && typeof set === 'object' && set.R !== undefined) return set;
      var fbs = M.project.filter(function (p) { return /fbs\s*gam/i.test(p.nama); })[0], hasil = null;
      if (fbs) {
        var perPO = u.kelompok(jt.filter(function (t) { return t.project_id === fbs.id && t.tahap !== 'KEGIATAN'; }), function (t) { return t.po_label; }), kumpul = {};
        Object.keys(perPO).forEach(function (k) { var r = perPO[k].filter(function (t) { return t.tahap === 'R'; })[0]; if (!r) return; perPO[k].forEach(function (t) { (kumpul[t.tahap] = kumpul[t.tahap] || []).push(u.selisihHari(r.tanggal, t.tanggal)); }); });
        if (kumpul.R) { hasil = {}; CC.TAHAP.forEach(function (tp) { var a = (kumpul[tp] || []).sort(function (x, y) { return x - y; }); hasil[tp] = a.length ? a[Math.floor(a.length / 2)] : CC.JARAK_BAWAAN[tp]; }); }
      }
      return hasil || CC.JARAK_BAWAAN;
    })();
    /* Template RawMat bawaan per batch per tahap (isian awal form Buat Project), dari Setting template_tahap_bawaan. */
    M.templateBawaan = (function () { var o = u.json(S.template_tahap_bawaan, null); return o && typeof o === 'object' ? o : {}; })();
    M.tahap = []; M.keb = [];
    var kbRows = db.all('Kebutuhan_Project');
    var adopsi = {}; M.project.forEach(function (p) { if (p.sumber === 'aplikasi' || p.sumber === 'diadopsi') adopsi[p.id] = 1; });
    jt.forEach(function (t) { if (adopsi[t.project_id]) return; var p = M.pMap[t.project_id]; M.tahap.push({ pid: t.project_id, g: p ? p.gedung : '', po: t.po_label, kb: t.kode_batch, jalur: t.jalur, tg: t.tanggal, tahap: t.tahap, teks: t.teks_asli }); });
    kbRows.forEach(function (k) { if (adopsi[k.project_id]) return; var p = M.pMap[k.project_id]; var q = u.num(k.jumlah); if (!q) return; M.keb.push({ pid: k.project_id, g: p ? p.gedung : '', po: k.po_label, tg: k.tanggal, nama: k.nama_di_jadwal, kd: kodeDariNama(k.project_id, k.nama_di_jadwal), q: q, tahap: k.tahap }); });
    var batch = u.kelompok(db.all('Project_Batch').filter(function (b) { return u.bool(b.aktif); }), function (b) { return b.project_id; });
    var templ = u.kelompok(db.all('Project_Template').filter(function (t) { return u.bool(t.aktif); }), function (t) { return t.project_id; });
    Object.keys(adopsi).forEach(function (pid) {
      var p = M.pMap[pid]; if (!p) return; var jarak = p.jarak || M.jarakBawaan;
      (batch[pid] || []).forEach(function (b) {
        if (u.low(b.status) === 'batal') return;   // PO batal tidak dihitung (seperti trial)
        var tt = CC.model.tglTahap(b, jarak); if (!tt) return;
        CC.TAHAP.forEach(function (tp) { if (tt[tp]) M.tahap.push({ pid: pid, g: p.gedung, po: b.po_label, kb: b.kode_batch, jalur: b.jalur, tg: tt[tp], tahap: tp, teks: b.po_label }); });
        (templ[pid] || []).forEach(function (t) { var q = u.num(t.jumlah); if (!q || !tt[t.tahap]) return; M.keb.push({ pid: pid, g: p.gedung, po: b.po_label, tg: tt[t.tahap], nama: t.nama_di_jadwal, kd: kodeDariNama(pid, t.nama_di_jadwal), q: q, tahap: t.tahap }); });
      });
    });
    M.project.forEach(function (p) {
      var tg = M.tahap.filter(function (t) { return t.pid === p.id; }).map(function (t) { return t.tg; }).concat(M.keb.filter(function (k) { return k.pid === p.id; }).map(function (k) { return k.tg; })).sort();
      if (tg.length) { p.mulaiHitung = tg[0]; p.selesaiHitung = tg[tg.length - 1]; } else { p.mulaiHitung = p.mulai || ''; p.selesaiHitung = p.selesai || ''; }
      p.nPO = u.unik(M.tahap.filter(function (t) { return t.pid === p.id && t.po; }).map(function (t) { return t.po; })).length;
      p.nKeb = M.keb.filter(function (k) { return k.pid === p.id; }).length;
    });
    M.batchKode = {}; M.tahap.forEach(function (t) { if (t.kb) M.batchKode[u.low(t.kb)] = { pid: t.pid, po: t.po }; });
    M.masalahJadwal = db.all('Masalah_Jadwal').map(function (m) { return { pid: m.project_id, tab: m.tab, jenis: m.jenis, detail: m.detail, baris: m.baris }; });
    M.agenda = db.all('Agenda_Harian').map(function (a) { return { tg: a.tanggal, g: a.gedung, keg: a.kegiatan, kb: a.kode_batch, per: a.personil }; });
    // ---- Koreksi & tautan
    var kor = {};
    db.all('Koreksi_Transaksi').forEach(function (k) { if (!u.bool(k.aktif)) return; var o = kor[k.tx_key] = kor[k.tx_key] || {}; var l = o[k.kolom]; if (!l || String(k.waktu) >= String(l.waktu)) o[k.kolom] = { v: k.nilai_koreksi, asli: k.nilai_asli, id: k.id, waktu: k.waktu, oleh: k.oleh, alasan: k.alasan, status: k.status }; });
    var taut = {};
    db.all('Tautan_Transaksi').forEach(function (t) { var l = taut[t.tx_key]; if (!l || String(t.waktu) >= String(l.waktu)) taut[t.tx_key] = t; });
    // ---- Transaksi
    M.trx = []; var noHit = {};
    db.all('Cache_Transaksi').forEach(function (c) { if (c.jenis === 'keluar' && c.no) { var k = c.sumber_tab + '|' + u.t(c.no); noHit[k] = (noHit[k] || 0) + 1; } });
    function normalisasi(t) {
      var k = kor[t.k] || {};
      t.kor = {};
      Object.keys(k).forEach(function (f) { t.kor[f] = { v: k[f].v, asli: k[f].asli, id: k[f].id, oleh: k[f].oleh, waktu: k[f].waktu, alasan: k[f].alasan }; });
      if (k.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(k.tanggal.v)) { t.tg = k.tanggal.v; t.tgs = 'pasti'; }
      if (k.jumlah && u.num(k.jumlah.v) !== null) t.q = u.num(k.jumlah.v);
      if (k.kode) t.kd = u.t(k.kode.v);
      if (k.satuan) t.sat = u.t(k.satuan.v);
      if (k.arr) t.lot = u.t(k.arr.v);
      if (k.gedung) t.g = u.t(k.gedung.v);
      if (k._status) t.sts = k._status.v;
      if (k.gedung_tujuan) t.gtKep = u.t(k.gedung_tujuan.v);
      if (k.project && t.sb === 'S') { /* koreksi project lewat tautan, bukan di sini */ }
      return t;
    }
    db.all('Cache_Transaksi').forEach(function (c) {
      var t = { k: c.tx_key, sb: 'S', tab: c.sumber_tab, no: c.no, j: c.jenis, kat: c.kategori, tg: c.tanggal_status === 'pasti' ? c.tanggal : '', tgs: c.tanggal_status, tgT: c.tanggal_teks, kd: u.t(c.kode), nm: c.nama, q: u.num(c.jumlah), qT: c.jumlah_teks, sat: u.t(c.satuan), lok: c.lokasi, gin: c.no_gin, lot: c.lot, rak: c.letak_rak, ket: c.keterangan, ke: c.konfirmasi_email, ig: c.item_group, mv: c.movement, tamb: c.kolom_tambahan, rinci: c.lokasi_rinci, pk: c.project_kolom, hil: c.status_sinkron === 'hilang', urut: +c.urutan || 0, bln: c.label_bulan };
      t.g = gedungDariLokasi(t.lok);
      normalisasi(t);
      t.asli = { tanggal: c.tanggal_teks, jumlah: c.jumlah_teks, kode: c.kode, satuan: c.satuan, gedung: t.g0 = gedungDariLokasi(c.lokasi), arr: c.lot };
      if (t.jRinci = CC.lokasi.urai(t.rinci)) { if (!t.rak && t.jRinci.rak) t.rak = t.jRinci.rak; }
      t.noGanda = t.j === 'keluar' && t.no && noHit[t.tab + '|' + u.t(t.no)] > 1;
      M.trx.push(t);
    });
    db.all('Transaksi_Aplikasi').forEach(function (a) {
      var t = { k: a.tx_key, sb: 'A', tab: 'aplikasi', no: '', j: a.jenis, kat: (M.material[a.kode] && /medium/i.test(M.material[a.kode].kategori)) ? 'Medium' : 'RM', tg: a.tanggal, tgs: 'pasti', tgT: a.tanggal, kd: u.t(a.kode), nm: a.nama, q: u.num(a.jumlah), qT: String(a.jumlah), sat: a.satuan, lok: a.lokasi, gin: a.no_gin, lot: a.arr || a.lot, rak: a.rak, ket: a.keperluan, ke: '', g: a.gedung_stok, gt: a.gedung_tujuan, pk: '', batal: a.status === 'dibatalkan', sesi: a.sesi_opname_id, oleh: a.dibuat_oleh, waktu: a.waktu, alasanBatal: a.alasan_batal, pidA: a.project_id, poA: a.po_label };
      normalisasi(t); t.asli = {};
      M.trx.push(t);
    });
    // ---- Project, tujuan, konfirmasi, masalah per baris
    var gPola = M.gedung.map(function (g) { return { kode: g.kode, re: u.regex(g.pola) }; }).filter(function (g) { return g.re; });
    var adaMaster = Object.keys(M.material).length > 0;
    M.trx.forEach(function (t) {
      // project
      t.pid = ''; t.po = ''; t.st = 'belum'; t.saran = null;
      if (t.sb === 'A') { if (t.pidA) { t.pid = t.pidA; t.po = t.poA || ''; t.st = 'pasti'; t.dasar = 'form_input'; } }
      else if (t.pk) { var pp = namaProject[u.kunci(t.pk)]; if (pp) { t.pid = pp; t.st = 'pasti'; t.dasar = 'kolom_project'; } }
      var tt = taut[t.k];
      if (t.st !== 'pasti' && tt) { if (tt.status === 'dikonfirmasi') { t.pid = tt.project_id; t.po = tt.po_label || ''; t.st = 'dikonfirmasi'; t.dasar = tt.sumber; t.tautOleh = tt.oleh; t.tautWaktu = tt.waktu; } else if (tt.status === 'ditolak') { t.st = 'ditolak'; t.tautAlasan = tt.alasan; } }
      if (t.j === 'keluar' && t.st !== 'pasti' && t.st !== 'dikonfirmasi' && t.ket) {
        var bm = CC.sinkron.ambilBatch(t.ket), bk = bm ? M.batchKode[u.low(bm)] : null;
        if (bk) t.saran = { pid: bk.pid, po: bk.po, dasar: 'Kode batch ' + bm };
        else for (var i = 0; i < aPola.length; i++) { if (aPola[i].re.test(t.ket) && M.pMap[aPola[i].pid]) { t.saran = { pid: aPola[i].pid, po: '', dasar: 'Pola keterangan' }; break; } }
        if (t.saran && t.st === 'belum') t.st = 'menunggu';
      }
      // tujuan dari keterangan (pengeluaran spreadsheet)
      if (t.sb === 'S' && t.j === 'keluar' && t.ket) {
        for (var gi = 0; gi < gPola.length; gi++) { if (gPola[gi].re.test(t.ket) && gPola[gi].kode !== t.g) { t.saranTujuan = gPola[gi].kode; break; } }
      }
      if (t.gtKep) { if (t.gtKep !== '-') t.gt = t.gtKep; t.tujuanDiputuskan = true; }
      // konfirmasi email
      var ke = u.low(t.ke); t.kef = !ke ? 'belum' : (ke === 'approved' || ke === 'ok' || ke === 'approve') ? 'ya' : /not\s*approv|tidak|reject/.test(ke) ? 'tidak' : 'lain';
      // satuan baku
      var sb = petaSatuan(t.sat); t.satB = sb || t.sat;
      // masalah
      var ms = [];
      if (t.sb === 'S') {
        if (!t.tg) ms.push(['TGL', t.tgs === 'kosong' ? 'Tanggal kosong' : t.tgs === 'ambigu' ? 'Tanggal ambigu (dd/mm atau mm/dd): "' + t.tgT + '"' : 'Tanggal tidak valid: "' + t.tgT + '"']);
        if (t.q === null) ms.push(['QTY', 'Jumlah kosong atau bukan angka' + (t.qT ? ': "' + t.qT + '"' : '')]);
        if (!t.g) ms.push(['GDG', t.lok ? 'Lokasi "' + t.lok + '" belum dipetakan ke gedung' : 'Lokasi kosong']);
        if (t.kat === 'RM') {
          if (!t.kd) ms.push(['KODE', 'Kode barang kosong']);
          else if (adaMaster && !M.material[t.kd]) ms.push(['KODE', 'Kode "' + t.kd + '" tidak ada di master material']);
        }
        if (!t.sat) ms.push(['SAT', 'Satuan kosong']);
        else if (!sb) ms.push(['SAT', 'Satuan "' + t.sat + '" belum dipetakan ke satuan baku']);
        else if (t.kd && M.material[t.kd] && M.material[t.kd].satuan && u.low(M.material[t.kd].satuan) !== u.low(sb)) ms.push(['SAT', 'Satuan "' + t.sat + '" berbeda dari master (' + M.material[t.kd].satuan + ')']);
        if (t.kat === 'RM' && t.j === 'keluar' && t.st !== 'pasti' && t.st !== 'dikonfirmasi') ms.push(['PRJ', t.saran ? 'Ada saran: ' + ((M.pMap[t.saran.pid] || {}).nama || t.saran.pid) : 'Belum ada project']);
        if (t.saranTujuan && !t.tujuanDiputuskan) ms.push(['TUJ', 'Keterangan menyebut ' + ((M.gMap[t.saranTujuan] || {}).label || t.saranTujuan) + ', lokasi ' + ((M.gMap[t.g] || {}).label || t.g || '—')]);
        if (t.kat === 'RM' && (!u.t(t.lot) || !u.t(t.gin))) ms.push(['ARR', !u.t(t.lot) && !u.t(t.gin) ? 'ARR/lot dan No. GIN kosong' : !u.t(t.lot) ? 'ARR/lot kosong' : 'No. GIN kosong']);
        if (t.noGanda) ms.push(['NO', 'Nomor ' + t.no + ' dipakai lebih dari sekali']);
        if (t.jRinci && t.jRinci.gedung && t.g && t.jRinci.gedung !== t.g) ms.push(['LOKP', 'Kolom P: ' + t.rinci + ' (' + ((M.gMap[t.jRinci.gedung] || {}).label || t.jRinci.gedung) + ')']);
        if (t.hil) ms.push(['HIL', 'Tidak lagi ada di spreadsheet sumber']);
      }
      t.ms = ms;
    });
    // ---- kembar (lintas jalur)
    var grupK = {};
    M.trx.forEach(function (t) {
      if (t.sts === 'diabaikan' || t.batal || t.hil || !t.tg || t.q === null || (t.j !== 'masuk' && t.j !== 'keluar')) return;
      var ref = u.t(t.lot) || u.t(t.gin); if (!ref) return;
      var k = t.j + '|' + t.tg + '|' + (u.kunci(t.kd) || u.kunci(t.nm)) + '|' + t.q + '|' + u.kunci(ref);
      (grupK[k] = grupK[k] || []).push(t);
    });
    M.kembarGrup = 0; M.kembarLintas = 0;
    Object.keys(grupK).forEach(function (k) {
      var g = grupK[k]; if (g.length < 2) return;
      var lintas = g.some(function (t) { return t.sb === 'S'; }) && g.some(function (t) { return t.sb === 'A'; });
      var terbuka = g.filter(function (t) { return t.sts !== 'valid'; }).length > 0;
      if (!terbuka) return;
      M.kembarGrup++; if (lintas) M.kembarLintas++;
      g.forEach(function (t) { t.kembar = { grup: u.hash(k).slice(0, 6), lintas: lintas, dengan: g.filter(function (x) { return x !== t; }).map(function (x) { return x.k; }) }; t.ms.unshift(['KMB', (lintas ? 'Kembar lintas jalur (spreadsheet & aplikasi) dengan ' : 'Kemungkinan kembar dengan ') + t.kembar.dengan.join(', ')]); });
    });
    // status validasi menutup masalah
    M.trx.forEach(function (t) {
      t.msTerbuka = (t.sts === 'valid' || t.sts === 'diabaikan') ? [] : t.ms.filter(function (m) { return m[0] !== 'HIL' || true; });
      t.lvMax = t.msTerbuka.reduce(function (a, m) { var lv = CC.MASALAH[m[0]].lv; return a === 'penting' || lv === 'penting' ? 'penting' : a === 'sedang' || lv === 'sedang' ? 'sedang' : a === 'ringan' || lv === 'ringan' ? 'ringan' : 'info'; }, '');
      t.hitung = !(t.sts === 'diabaikan' || t.batal || t.hil) && !!t.tg && t.q !== null && !!t.kd;
    });
    M.txIdx = {}; M.trx.forEach(function (t, i) { M.txIdx[t.k] = i; });
    // ---- Buku stok
    M.awal = {};
    var awalRows = db.all('Stok_Awal').filter(function (s) { return u.bool(s.aktif) && s.gedung && s.kode_material && /^\d{4}-\d{2}-\d{2}$/.test(s.tanggal_hitung || ''); });
    var perKunci = u.kelompok(awalRows, function (s) { return s.gedung + '|' + s.kode_material; });
    Object.keys(perKunci).forEach(function (k) {
      var arr = perKunci[k], maxT = arr.map(function (s) { return s.tanggal_hitung; }).sort().pop();
      var pakai = arr.filter(function (s) { return s.tanggal_hitung === maxT; });
      M.awal[k] = { tgl: maxT, jumlah: pakai.reduce(function (a, s) { return a + (u.num(s.jumlah) || 0); }, 0), rinci: pakai.map(function (s) { return { arr: s.arr, lok: s.lokasi, rak: s.rak, q: u.num(s.jumlah) || 0, sumber: s.sumber, id: s.id }; }), oleh: pakai[0].dicatat_oleh };
    });
    M.mutasi = {};
    function dorong(g, kd, t, d, peran) {
      if (!g || !M.gMap[g] || M.gMap[g].kategori !== 'dikelola') return;
      var k = g + '|' + kd; (M.mutasi[k] = M.mutasi[k] || []).push({ tg: t.tg, d: d, k: t.k, j: peran || t.j, lot: t.lot, lok: t.lok, rak: t.rak });
    }
    M.trx.forEach(function (t) {
      if (!t.hitung || t.kat === 'Medium') return;
      if (t.j === 'masuk') dorong(t.g, t.kd, t, t.q);
      else if (t.j === 'keluar') { dorong(t.g, t.kd, t, -t.q); if (t.gt && t.gt !== t.g) dorong(t.gt, t.kd, t, t.q, 'transfer_masuk'); }
      else if (t.j === 'transfer') { dorong(t.g, t.kd, t, -t.q, 'transfer_keluar'); if (t.gt && t.gt !== t.g) dorong(t.gt, t.kd, t, t.q, 'transfer_masuk'); }
      else if (t.j === 'penyesuaian_opname') dorong(t.g, t.kd, t, t.q);
    });
    Object.keys(M.mutasi).forEach(function (k) { M.mutasi[k].sort(function (a, b) { return a.tg < b.tg ? -1 : a.tg > b.tg ? 1 : 0; }); });
    // ---- Saldo Cepat
    M.saldo = {};
    db.all('Saldo_Cepat').forEach(function (s) {
      if (!u.bool(s.aktif) || !s.gedung) return; var q = u.num(s.jumlah); if (q === null) return;
      var kunciL = [];
      var kd = u.t(s.kode_barang) || kodeDariNama('', s.nama_di_jadwal);
      if (kd) kunciL.push(s.gedung + '|' + kd);
      if (u.t(s.nama_di_jadwal)) kunciL.push(s.gedung + '|n:' + u.kunci(s.nama_di_jadwal));
      kunciL.forEach(function (k) { var o = M.saldo[k] = M.saldo[k] || { q: 0, tgl: '', min: null, rows: [], waktu: '' }; o.q += q; if (String(s.tanggal_saldo) > o.tgl) o.tgl = s.tanggal_saldo; if (String(s.waktu) > o.waktu) o.waktu = s.waktu; if (u.num(s.minimum) !== null) o.min = u.num(s.minimum); o.rows.push(s.id); });
    });
    // ---- Tanggal data terakhir per sumber
    var maxTg = function (f) { var m = ''; M.trx.forEach(function (t) { if (f(t) && t.tg && t.tg > m && !t.hil) m = t.tg; }); return m; };
    M.terakhir = { keluar: maxTg(function (t) { return t.sb === 'S' && t.j === 'keluar' && t.kat === 'RM'; }), masuk: maxTg(function (t) { return t.sb === 'S' && t.j === 'masuk' && t.kat === 'RM'; }), aplikasi: maxTg(function (t) { return t.sb === 'A'; }) };
    var irRows = db.all('Item_Request').filter(function (r) { return r.status_sinkron !== 'hilang'; });
    M.terakhir.ir = irRows.map(function (r) { return r.tanggal_submit_erp || ''; }).filter(function (x) { return /^20\d\d/.test(x) && x <= u.tambahHari(M.hariIni, 365); }).sort().pop() || '';
    var sj = u.json(CC.env.prop('SINKRON_TERAKHIR'), null); M.sinkron = sj;
    M.terakhir.jadwal = sj ? String(sj.waktu).slice(0, 10) : '';
    var lagMasuk = (M.terakhir.masuk && M.terakhir.keluar) ? u.selisihHari(M.terakhir.masuk, M.terakhir.keluar) : 0;
    M.masukTertinggal = lagMasuk > (+S.ambang_masuk_tertinggal || 31) ? { hari: lagMasuk, teks: 'Barang masuk tercatat sampai ' + u.tglIndo(M.terakhir.masuk) + '; stok bisa lebih rendah dari kenyataan.' } : null;
    // ---- Item Request ringkas (untuk Perlu Perhatian & Kualitas Data)
    var ambangIR = +S.ambang_ir_hari || 60;
    M.ir = irRows.map(function (r) {
      var ms = [];
      var yS = +(String(r.tanggal_submit_teks).match(/(\d{4})\s*$/) || [0, 0])[1], yP = +(String(r.tanggal_penerimaan_teks).match(/(\d{4})\s*$/) || [0, 0])[1];
      if ((yS && yS < 2000) || (yP && yP < 2000)) ms.push('Tanggal tak masuk akal');
      if (r.tanggal_submit_erp && r.tanggal_penerimaan && r.tanggal_penerimaan < r.tanggal_submit_erp) ms.push('Penerimaan sebelum pengajuan');
      if (!u.t(r.status)) ms.push('Status kosong');
      var umur = r.tanggal_submit_erp ? u.selisihHari(r.tanggal_submit_erp, M.hariIni) : null;
      return { id: r.id, no: r.no, status: r.status, nama: r.nama, nomor_ir: r.nomor_ir, submit: r.tanggal_submit_erp, terima: r.tanggal_penerimaan, pid: r.project_kolom ? (namaProject[u.kunci(r.project_kolom)] || '') : '', ms: ms, menunggu: /in\s*review|hold/i.test(r.status || '') && umur !== null && umur > ambangIR, umur: umur };
    });
    M.grantMasalah = db.all('Grant').filter(function (g) { return g.status_sinkron !== 'hilang' && (g.tanggal_status !== 'pasti' || /\b1\d{3}\s*$/.test(g.tanggal_teks || '') && !/\b(19|20)\d\d\s*$/.test(g.tanggal_teks || '')); }).map(function (g) { return { id: g.id, no: g.no, nama: g.nama, tanggal: g.tanggal_teks, status: g.tanggal_status }; });
    return M;
  },

  /* Stok satu material di satu gedung pada tanggal tertentu */
  stok: function (M, g, kd, nama, tgl) {
    if (kd && M.awal[g + '|' + kd]) {
      var a = M.awal[g + '|' + kd]; if (tgl < a.tgl) return { s: null, asal: 'buku', tgl: a.tgl, catatan: 'sebelum tanggal hitung' };
      var s = a.jumlah, last = a.tgl;
      (M.mutasi[g + '|' + kd] || []).forEach(function (m) { if (m.tg <= tgl && (m.tg > a.tgl || (m.j === 'penyesuaian_opname' && m.tg >= a.tgl))) { s += m.d; if (m.tg > last) last = m.tg; } });
      return { s: CC.u.bulat(s), asal: 'buku', tgl: last, awal: a.tgl };
    }
    var sc = (kd && M.saldo[g + '|' + kd]) || (nama && M.saldo[g + '|n:' + CC.u.kunci(nama)]);
    if (sc) return { s: CC.u.bulat(sc.q), asal: 'saldo', tgl: sc.tgl, min: sc.min, waktu: sc.waktu };
    return { s: null, asal: '', tgl: '' };
  },

  /* ---------------- KESIAPAN (FR-12) ---------------- */
  kesiapan: function (M, o) {
    var u = CC.u; o = o || {};
    var acuan = o.acuan || CC.tanggalAcuan(M.S, {}), hari = Math.max(1, +o.hari || 7), akhir = u.tambahHari(acuan, hari - 1);
    var dipilih = (o.projects || []).filter(function (x) { return M.pMap[x]; });
    var gedungDikelola = M.gedung.filter(function (g) { return g.kategori === 'dikelola' && (!o.gedung || o.gedung === g.kode); }).map(function (g) { return g.kode; });
    function dihitung(p) { return p && (p.status !== 'selesai' || dipilih.indexOf(p.id) > -1 || o.selesai); }
    var baris = {}, kebHari = {}, entri = {};
    M.keb.forEach(function (k) {
      if (k.tg < acuan || k.tg > akhir || gedungDikelola.indexOf(k.g) === -1) return;
      var p = M.pMap[k.pid]; if (!dihitung(p)) return;
      var mk = k.kd || 'n:' + u.kunci(k.nama), key = k.g + '|' + mk;
      var r = baris[key] = baris[key] || { g: k.g, kd: k.kd, nama: k.nama, namaJadwal: {}, Bsel: 0, Bged: 0, perP: {}, perTahap: {} };
      r.namaJadwal[k.nama] = 1; r.Bged += k.q; r.perP[k.pid] = (r.perP[k.pid] || 0) + k.q;
      if (!dipilih.length || dipilih.indexOf(k.pid) > -1) r.Bsel += k.q;
      var kh = kebHari[key] = kebHari[key] || {}; kh[k.tg] = (kh[k.tg] || 0) + k.q;
      (entri[key] = entri[key] || []).push(k);
    });
    var hasil = Object.keys(baris).map(function (key) {
      var r = baris[key], st = CC.model.stok(M, r.g, r.kd, r.nama, acuan), m = r.kd ? M.material[r.kd] : null;
      r.Bsel = u.bulat(r.Bsel); r.Bged = u.bulat(r.Bged);
      var hasilR = { key: key, g: r.g, kd: r.kd || '', nama: Object.keys(r.namaJadwal).join(' / '), namaErp: m ? m.nama : '', sat: m ? m.satuan : '', S: st.s, asal: st.asal, stokTgl: st.tgl, Bsel: r.Bsel, Bged: r.Bged, perP: r.perP };
      if (st.s === null) { hasilR.status = 'belum_ada'; }
      else {
        hasilR.sel = u.bulat(st.s - r.Bsel); hasilR.selG = u.bulat(st.s - r.Bged);
        hasilR.status = hasilR.sel < 0 ? 'kurang' : hasilR.selG < 0 ? 'kurang_gedung' : hasilR.selG === 0 ? 'pas' : 'siap';
        // tanggal stok habis (proyeksi harian semua project aktif)
        var s = st.s, d = acuan, kh = kebHari[key] || {};
        for (var i = 0; i < hari; i++) { s -= (kh[d] || 0); if (s < -1e-9) { hasilR.habis = d; break; } d = u.tambahHari(d, 1); }
        // penunjukan project yang terkena (urut tanggal kebutuhan, lalu tanggal mulai project)
        if (hasilR.status === 'kurang' || hasilR.status === 'kurang_gedung') {
          var sisa = st.s, kena = {};
          (entri[key] || []).slice().sort(function (a, b) { if (a.tg !== b.tg) return a.tg < b.tg ? -1 : 1; var ma = (M.pMap[a.pid] || {}).mulaiHitung || '', mb = (M.pMap[b.pid] || {}).mulaiHitung || ''; return ma < mb ? -1 : ma > mb ? 1 : 0; })
            .forEach(function (e) { if (sisa + 1e-9 >= e.q) sisa -= e.q; else { kena[e.pid] = kena[e.pid] || e.tg; sisa = Math.max(0, sisa - e.q); } });
          hasilR.terkena = Object.keys(kena).map(function (pid) { return { pid: pid, mulai: kena[pid] }; });
        }
      }
      return hasilR;
    });
    // Material yang punya stok tetapi tanpa kebutuhan dalam jendela tidak ditampilkan (bukan bagian kesiapan)
    hasil.sort(function (a, b) { var x = CC.STATUS[a.status].urut - CC.STATUS[b.status].urut; return x || (a.nama < b.nama ? -1 : 1); });
    return { acuan: acuan, hari: hari, akhir: akhir, projects: dipilih, baris: hasil, kebHari: kebHari };
  },

  /* Proyeksi harian satu material (Kesiapan Material, grafik) */
  proyeksi: function (M, o, baris, kebHari) {
    var u = CC.u, acuan = o.acuan, mulai = u.tambahHari(acuan, -5), n = (+o.hari || 14) + 5, hasil = [], kh = kebHari[baris.key] || {};
    var s = baris.S;
    for (var i = 0; i < n; i++) {
      var d = u.tambahHari(mulai, i), titik = { tg: d, keb: u.bulat(kh[d] || 0) };
      if (d < acuan) { var st = CC.model.stok(M, baris.g, baris.kd, baris.nama, d); titik.stok = st.asal === 'buku' ? st.s : null; titik.lalu = true; }
      else { if (s !== null) s -= (kh[d] || 0); titik.stok = s === null ? null : u.bulat(s); }
      hasil.push(titik);
    }
    return hasil;
  },

  /* Ringkasan Saldo untuk Cari Saldo Cepat (dikirim di boot) */
  saldoRingkas: function (M) {
    var u = CC.u, acuan = CC.hariIni(), daftar = {}, dikelola = M.gedung.filter(function (g) { return g.kategori === 'dikelola'; }).map(function (g) { return g.kode; });
    function item(kd, nama) { var k = kd || 'n:' + u.kunci(nama); return daftar[k] = daftar[k] || { kd: kd || '', nm: kd && M.material[kd] ? M.material[kd].nama : nama, al: [], sat: kd && M.material[kd] ? M.material[kd].satuan : '', g: {} }; }
    Object.keys(M.material).forEach(function (kd) { var m = M.material[kd]; if (!m.aktif) return; var it = item(kd, m.nama); String(m.alias || '').split(/[;,|]/).forEach(function (a) { if (u.t(a)) it.al.push(u.t(a)); }); });
    M.keb.forEach(function (k) { var it = item(k.kd, k.nama); if (it.al.indexOf(k.nama) === -1 && k.nama !== it.nm) it.al.push(k.nama); });
    Object.keys(M.awal).forEach(function (k) { var p = k.split('|'); item(p[1], p[1]); });
    Object.keys(daftar).forEach(function (k) {
      var it = daftar[k];
      dikelola.forEach(function (g) {
        var st = CC.model.stok(M, g, it.kd, it.nm, acuan);
        if (st.s === null && it.al.length) { for (var i = 0; i < it.al.length && st.s === null; i++) st = CC.model.stok(M, g, '', it.al[i], acuan); }
        if (st.s !== null) {
          var arr = [];
          if (st.asal === 'buku' && M.awal[g + '|' + it.kd]) M.awal[g + '|' + it.kd].rinci.forEach(function (r) { if (r.arr) arr.push(r.arr); });
          it.g[g] = { s: st.s, asal: st.asal, tgl: st.tgl, arr: u.unik(arr).slice(0, 8) };
        }
      });
    });
    return Object.keys(daftar).map(function (k) { return daftar[k]; }).sort(function (a, b) { return (a.nm || '').localeCompare(b.nm || ''); });
  },

  /* Buku stok bulanan per gedung & material */
  bulanan: function (M, g, kd) {
    var u = CC.u, a = M.awal[g + '|' + kd]; if (!a) return [];
    var mut = (M.mutasi[g + '|' + kd] || []).filter(function (m) { return m.tg > a.tgl || (m.j === 'penyesuaian_opname' && m.tg >= a.tgl); });
    var bln = {}, s = a.jumlah, mulaiB = a.tgl.slice(0, 7), akhirB = (mut.length ? mut[mut.length - 1].tg : a.tgl).slice(0, 7), hariB = M.hariIni.slice(0, 7);
    if (hariB > akhirB) akhirB = hariB;
    var b = mulaiB, out = [];
    while (b <= akhirB && out.length < 36) {
      var o = { bulan: b, awal: u.bulat(s), masuk: 0, keluar: 0, transfer: 0, penyesuaian: 0 };
      mut.forEach(function (m) { if (m.tg.slice(0, 7) !== b) return; if (m.j === 'masuk') o.masuk += m.d; else if (m.j === 'keluar') o.keluar += -m.d; else if (m.j === 'penyesuaian_opname') o.penyesuaian += m.d; else o.transfer += m.d; });
      s += o.masuk - o.keluar + o.transfer + o.penyesuaian; o.akhir = u.bulat(s);
      ['masuk', 'keluar', 'transfer', 'penyesuaian'].forEach(function (f) { o[f] = u.bulat(o[f]); });
      out.push(o);
      var p = b.split('-'), y = +p[0], mm = +p[1] + 1; if (mm > 12) { mm = 1; y++; } b = y + '-' + u.pad(mm);
    }
    return out;
  }
};
