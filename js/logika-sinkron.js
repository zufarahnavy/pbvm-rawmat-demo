/* =====================================================================
 * Monitoring Raw Material PBVM v2 — LOGIKA SINKRON (pembaca sumber)
 * Identik di backend/Logika_2_Sinkron.gs dan js/logika-sinkron.js
 * Prinsip (skill gas-migrasi-database): sumber HANYA dibaca, kolom dibaca
 * berdasarkan NAMA judul, aman diulang (upsert kunci alami + hash baris),
 * dry-run tidak menulis, tab yang tidak ditemukan TIDAK menandai baris hilang.
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};

CC.lokasi = {
  /* 36L1KP311A.3.3.1 → Gd 36, Lt 1, Koridor P-311, Rak A, posisi 3.3.1 */
  urai: function (kode) {
    var x = CC.u.t(kode).toUpperCase().replace(/\s+/g, '');
    var m = x.match(/^(\d{2})L(\d)(K)?([A-Z])(\d{3})([A-Z])?(?:\.([0-9.]+))?$/);
    if (!m) return null;
    return { nn: m[1], lantai: m[2], koridor: !!m[3], ruang: m[4] + '-' + m[5], rak: m[6] || '', posisi: m[7] || '', gedung: CC.lokasi.gedungDariNN(m[1], m[2]) };
  },
  gedungDariNN: function (nn, lt) {
    var g = CC.env.db.all('Master_Gedung');
    var pas = g.filter(function (x) { return x.kode === 'GD' + nn + 'L' + lt; })[0] || g.filter(function (x) { return String(x.kode).indexOf('GD' + nn) === 0; })[0];
    return pas ? pas.kode : 'GD' + nn + (lt ? 'L' + lt : '');
  },
  /* Teks bebas "Gd 36 Lt.1", "Gedung 43 Lantai 3" → kode gedung */
  gedungDariTeks: function (teks) {
    var m = CC.u.t(teks).match(/(?:gd|gedung|ged|g)\.?\s*(\d{2})(?:\D{0,6}(?:lt|lantai)\.?\s*(\d))?/i);
    if (!m) return '';
    return CC.lokasi.gedungDariNN(m[1], m[2] || '');
  }
};

CC.sinkron = {
  POLA_TAB: {
    keluar: /transaksi\s+material\s+keluar/i,
    masuk: /transaksi\s+barang\s+masuk.*raw/i,
    keluar_medium: /trans[a-z]*\s+pengeluaran\s+medium/i,
    masuk_medium: /transaksi\s+medium\s+masuk/i,
    ir: /transfer\s+material\s+masuk/i,
    pr: /^\s*pr\s*$/i,
    grant: /^\s*grant\s*$/i,
    persediaan: /^\s*sheet\s*7\s*$/i,
    saldo: /^\s*saldo\s*raw\s*mat/i
  },
  AWALAN_TX: { keluar: 'KL', masuk: 'MS', keluar_medium: 'KM', masuk_medium: 'MM' },
  temukanTab: function (tabs, jenis, aliasTab) {
    var pola = CC.sinkron.POLA_TAB[jenis], alias = (aliasTab && aliasTab[jenis]) || [];
    for (var i = 0; i < tabs.length; i++) {
      var n = CC.u.t(tabs[i].nama);
      if (alias.some(function (a) { return CC.u.low(a) === n.toLowerCase(); })) return tabs[i];
      if (pola && pola.test(n)) return tabs[i];
      if (jenis === 'persediaan' && /daftar\s+persediaan/i.test((tabs[i].values[0] || []).join(' ') + ' ' + ((tabs[i].values[1] || []).join(' ')))) return tabs[i];
    }
    return null;
  },
  /* Cari baris judul yang memuat semua kata wajib; kembalikan {baris, peta} */
  cariHeader: function (values, DEF, wajib, maks) {
    for (var r = 0; r < Math.min(values.length, maks || 15); r++) {
      var peta = CC.sinkron.petaKolom(values[r], DEF);
      if (wajib.every(function (k) { return peta[k] !== undefined; })) return { baris: r, peta: peta };
    }
    return null;
  },
  petaKolom: function (row, DEF) {
    var kunciSel = (row || []).map(function (c) { return CC.u.kunci(c); }), peta = {};
    Object.keys(DEF).forEach(function (f) {
      var alias = DEF[f];
      for (var a = 0; a < alias.length && peta[f] === undefined; a++) {
        for (var c = 0; c < kunciSel.length; c++) { if (kunciSel[c] === alias[a]) { peta[f] = c; break; } }
      }
      for (var a2 = 0; a2 < alias.length && peta[f] === undefined; a2++) {
        for (var c2 = 0; c2 < kunciSel.length; c2++) { if (kunciSel[c2] && kunciSel[c2].indexOf(alias[a2]) === 0) { peta[f] = c2; break; } }
      }
    });
    return peta;
  },
  sel: function (row, i) { return i === undefined || i < 0 ? '' : CC.u.t(row[i]); },
  /* Nilai mentah (getValues) bila adaptor menyediakannya: angka asli & tanggal asli 'D:yyyy-mm-dd' */
  mentahTgl: function (raw, r, c) { var v = raw && raw[r] ? raw[r][c] : undefined; return (typeof v === 'string' && v.indexOf('D:') === 0) ? { iso: v.slice(2), status: 'pasti', pola: 'raw' } : null; },
  mentahAngka: function (raw, r, c) { var v = raw && raw[r] ? raw[r][c] : undefined; return typeof v === 'number' && isFinite(v) ? v : null; },
  labelBulanBaris: function (row) {
    var isi = row.map(CC.u.t).filter(Boolean);
    if (!isi.length || isi.length > 2) return 0;
    for (var i = 0; i < isi.length; i++) { var x = isi[i]; if (/^[A-Za-z]+(\s+\d{4})?$/.test(x)) { var b = CC.u.bulanDari(x); if (b) return b; } }
    return 0;
  },

  /* ---------------- Transaksi (Keluar/Masuk RM & Medium) ---------------- */
  DEF_TX: {
    no: ['no', 'nomor'], tanggal: ['tanggal', 'tgl'], kode: ['kode baru', 'item number', 'kode barang', 'kode'],
    nama: ['nama barang', 'nama'], jumlah: ['jumlah', 'qty'], satuan: ['satuan', 'unit'], no_gin: ['no gin', 'gin'],
    lot: ['batch', 'lot'], lokasi: ['lokasi'], letak_rak: ['letak rak', 'rak'], konfirmasi_email: ['konfirmasi email', 'konfirmasi'],
    keterangan: ['keterangan kebutuhan', 'keterangan'], item_group: ['item group'], movement: ['movement'], project_kolom: ['project', 'proyek']
  },
  bacaTransaksi: function (values, opsi) {
    var h = CC.sinkron.cariHeader(values, CC.sinkron.DEF_TX, ['nama', 'jumlah']);
    if (!h) return { galat: 'Judul kolom NAMA BARANG / JUMLAH tidak ditemukan.' };
    var P = h.peta, sel = CC.sinkron.sel, header = values[h.baris] || [];
    var dikenal = {}; Object.keys(P).forEach(function (k) { dikenal[P[k]] = 1; });
    var tanpaJudul = []; for (var c = 0; c < Math.max(header.length, (values[h.baris + 1] || []).length); c++) { if (!dikenal[c] && !CC.u.t(header[c])) tanpaJudul.push(c); }
    var hint = 0, rec = [], kand = [];
    for (var r = h.baris + 1; r < values.length; r++) {
      var row = values[r] || [];
      var nama = sel(row, P.nama), jml = sel(row, P.jumlah), tglT = sel(row, P.tanggal);
      if (!nama && !jml) { var b = CC.sinkron.labelBulanBaris(row); if (b) hint = b; continue; }
      if (tglT && !/\d/.test(tglT) && CC.u.bulanDari(tglT)) hint = CC.u.bulanDari(tglT);
      var tambahan = [], rinci = '';
      tanpaJudul.forEach(function (ci) { var v = sel(row, ci); if (!v) return; if (/^\d{2}\s*L\s*\d/i.test(v)) rinci = v; else tambahan.push(v); });
      var o = {
        no: sel(row, P.no), tanggal_teks: tglT, kode: sel(row, P.kode), nama: nama, jumlah_teks: jml, satuan: sel(row, P.satuan),
        no_gin: sel(row, P.no_gin), lot: sel(row, P.lot), lokasi: sel(row, P.lokasi), letak_rak: sel(row, P.letak_rak),
        konfirmasi_email: sel(row, P.konfirmasi_email), keterangan: sel(row, P.keterangan), item_group: sel(row, P.item_group),
        movement: sel(row, P.movement), project_kolom: sel(row, P.project_kolom), kolom_tambahan: tambahan.join(' | '), lokasi_rinci: rinci,
        urutan: r + 1, label_bulan: hint || '', hash_baris: CC.u.hash(row.map(CC.u.t).join('\u0001')),
        _qRaw: CC.sinkron.mentahAngka(opsi.raw, r, P.jumlah)
      };
      rec.push(o); kand.push(CC.sinkron.mentahTgl(opsi.raw, r, P.tanggal) || CC.u.tanggalKandidat(tglT));
    }
    var pola = CC.u.polaTab(kand), th = +opsi.tahun || 0, mode = opsi.modeTanggal === 'tandai' ? 'tandai' : 'otomatis';
    var awalan = (CC.sinkron.AWALAN_TX[opsi.jenis] || 'TX') + String(th || '').slice(-2), hitungNo = {};
    rec.forEach(function (o, i) {
      var t = CC.u.tanggalSelesai(kand[i], { bulan: o.label_bulan || 0, pola: pola, mode: mode, tahunMin: th ? th - 1 : 2000, tahunMaks: th ? th + 1 : 2100 });
      o.tanggal = t.status === 'pasti' ? t.iso : ''; o.tanggal_status = t.status;
      if (t.status === 'ambigu') o.tanggal = '';
      var n = o._qRaw !== null ? o._qRaw : CC.u.angka(o.jumlah_teks); o.jumlah = n === null ? '' : n; delete o._qRaw;
      var dasar = o.no ? o.no.replace(/\s+/g, '') : 'H' + CC.u.hash(o.nama + '|' + o.tanggal_teks + '|' + o.jumlah_teks).slice(0, 8);
      hitungNo[dasar] = (hitungNo[dasar] || 0) + 1;
      o.tx_key = awalan + '-' + dasar + (hitungNo[dasar] > 1 ? '#' + hitungNo[dasar] : '');
      o.jenis = /masuk/.test(opsi.jenis) ? 'masuk' : 'keluar';
      o.kategori = /medium/.test(opsi.jenis) ? 'Medium' : 'RM';
      o.sumber_tab = opsi.jenis;
    });
    return { rows: rec, pola: pola, header: h.baris + 1 };
  },

  /* ---------------- Item Request / PR / Grant / Persediaan / Saldo ---------------- */
  DEF_IR: { no: ['no'], status: ['status'], jenis_item_request: ['jenis item request', 'jenis'], kode: ['item number', 'kode barang', 'kode'], nama: ['nama barang', 'product name', 'nama'], kebutuhan_user: ['kebutuhan user', 'kebutuhan'], nomor_ir: ['nomor ir', 'no ir', 'item request', 'nomor'], tanggal_submit: ['tanggal submit erp', 'tanggal submit', 'tgl submit'], journal_number: ['journal number', 'journal'], item_group: ['item group'], item_journal: ['item journal'], tanggal_penerimaan: ['tanggal penerimaan', 'tgl penerimaan'], jumlah_penerimaan: ['jumlah penerimaan'], project_kolom: ['project', 'proyek'] },
  DEF_PR: { no: ['no'], rkap: ['rkap non rkap', 'rkap'], tahun: ['tahun'], tanggal: ['tanggal pengajuan', 'tanggal'], kode: ['kode barang', 'item number', 'kode'], nama: ['nama barang', 'nama'], kebutuhan_user: ['kebutuhan user', 'kebutuhan'], pr: ['pr'], po: ['po'], eta: ['eta'], status: ['status'], note: ['note', 'catatan'] },
  DEF_GRANT: { no: ['no'], kode: ['kode barang', 'item number', 'kode'], nama: ['nama barang', 'nama'], jumlah: ['jumlah', 'qty'], nomor_ir: ['nomor ir', 'no ir', 'ir', 'item request'], tanggal: ['tanggal', 'tgl'] },
  DEF_PERS: { item_group: ['item group'], kode: ['item number'], item_number_ax: ['item number ax'], nama: ['product name'], satuan: ['inventory unit'], warehouse: ['warehouse'], arr: ['batch number'], kode_lokasi: ['location'], on_hand: ['on hand quantity'], saldo_31des: ['saldo 31 des 2025', 'saldo 31'], saldo_so: ['saldo so 10 maret 2026', 'saldo so'], tanggal_pemakaian: ['tanggal pemakaian'], jumlah_pemakaian: ['jumlah'] },
  DEF_SALDO: { gedung: ['gedung'], nama_di_jadwal: ['nama di jadwal'], kode_barang: ['kode barang', 'kode'], nama_barang: ['nama barang'], satuan: ['satuan'], jumlah: ['jumlah'], minimum: ['minimum stok', 'minimum'], arr: ['arr batch', 'arr', 'batch'], lokasi: ['lokasi'], rak: ['rak'], tanggal_saldo: ['tanggal saldo', 'tanggal'] },
  kunciUrut: function (rows, awalan, fnNo) {
    var hit = {};
    rows.forEach(function (o) { var d = (fnNo(o) || 'H' + o.hash_baris.slice(0, 8)).replace(/\s+/g, ''); hit[d] = (hit[d] || 0) + 1; o.id = awalan + '-' + d + (hit[d] > 1 ? '#' + hit[d] : ''); });
    return rows;
  },
  tglTabel: function (rows, kolomTeks, kolomIso, kolomStatus, opsi) {
    var kand = rows.map(function (o) { return (o.__r && o.__r[kolomTeks]) || CC.u.tanggalKandidat(o[kolomTeks]); }), pola = CC.u.polaTab(kand);
    rows.forEach(function (o, i) {
      var t = CC.u.tanggalSelesai(kand[i], { pola: pola, mode: opsi.mode, tahunMin: 2000, tahunMaks: 2100 });
      o[kolomIso] = t.status === 'pasti' ? t.iso : ''; if (kolomStatus) o[kolomStatus] = t.status;
    });
    return pola;
  },
  bacaIR: function (values, opsi) {
    var h = CC.sinkron.cariHeader(values, CC.sinkron.DEF_IR, ['status', 'nama']);
    if (!h) return { galat: 'Judul kolom Status / Nama barang tidak ditemukan.' };
    var P = h.peta, sel = CC.sinkron.sel, rows = [], header = values[h.baris];
    var kolSatuan = -1;
    if (P.jumlah_penerimaan !== undefined) { for (var c = P.jumlah_penerimaan + 1; c < P.jumlah_penerimaan + 3; c++) { if (!CC.u.t(header[c])) { kolSatuan = c; break; } } }
    for (var r = h.baris + 1; r < values.length; r++) {
      var row = values[r] || [], nama = sel(row, P.nama);
      if (!nama) continue;
      var jenis = sel(row, P.jenis_item_request), gm = jenis.match(/([A-Z]{2,5}-[A-Z]{2,4})\D+?([A-Z]{2,5}-[A-Z]{2,4})/i);
      rows.push({ no: sel(row, P.no), status: sel(row, P.status), jenis_item_request: jenis, gudang_asal: gm ? gm[1].toUpperCase() : '', gudang_tujuan: gm ? gm[2].toUpperCase() : '', kode: sel(row, P.kode), nama: nama, kebutuhan_user: sel(row, P.kebutuhan_user), nomor_ir: sel(row, P.nomor_ir), tanggal_submit_teks: sel(row, P.tanggal_submit), journal_number: sel(row, P.journal_number), item_group: sel(row, P.item_group), item_journal: sel(row, P.item_journal), tanggal_penerimaan_teks: sel(row, P.tanggal_penerimaan), jumlah_penerimaan: sel(row, P.jumlah_penerimaan), satuan: sel(row, kolSatuan), project_kolom: sel(row, P.project_kolom), hash_baris: CC.u.hash(row.map(CC.u.t).join('\u0001')), __r: { tanggal_submit_teks: CC.sinkron.mentahTgl(opsi.raw, r, P.tanggal_submit), tanggal_penerimaan_teks: CC.sinkron.mentahTgl(opsi.raw, r, P.tanggal_penerimaan) } });
    }
    CC.sinkron.tglTabel(rows, 'tanggal_submit_teks', 'tanggal_submit_erp', null, opsi);
    CC.sinkron.tglTabel(rows, 'tanggal_penerimaan_teks', 'tanggal_penerimaan', null, opsi);
    rows.forEach(function (o) { delete o.__r; });
    return { rows: CC.sinkron.kunciUrut(rows, 'IR', function (o) { return o.no; }) };
  },
  bacaPR: function (values, opsi) {
    var h = CC.sinkron.cariHeader(values, CC.sinkron.DEF_PR, ['nama', 'status']);
    if (!h) return { galat: 'Judul kolom PR tidak ditemukan.' };
    var P = h.peta, sel = CC.sinkron.sel, rows = [];
    for (var r = h.baris + 1; r < values.length; r++) {
      var row = values[r] || [], nama = sel(row, P.nama); if (!nama) continue;
      rows.push({ no: sel(row, P.no), rkap_non_rkap: sel(row, P.rkap), tahun: sel(row, P.tahun), tanggal_teks: sel(row, P.tanggal), kode: sel(row, P.kode), nama: nama, kebutuhan_user: sel(row, P.kebutuhan_user), pr: sel(row, P.pr), po: sel(row, P.po), eta: sel(row, P.eta), status: sel(row, P.status), note: sel(row, P.note), hash_baris: CC.u.hash(row.map(CC.u.t).join('\u0001')), __r: { tanggal_teks: CC.sinkron.mentahTgl(opsi.raw, r, P.tanggal) } });
    }
    CC.sinkron.tglTabel(rows, 'tanggal_teks', 'tanggal_pengajuan', null, opsi);
    rows.forEach(function (o) { delete o.__r; });
    return { rows: CC.sinkron.kunciUrut(rows, 'PR', function (o) { return o.no; }) };
  },
  bacaGrant: function (values, opsi) {
    var h = CC.sinkron.cariHeader(values, CC.sinkron.DEF_GRANT, ['nama', 'jumlah']);
    if (!h) return { galat: 'Judul kolom Grant tidak ditemukan.' };
    var P = h.peta, sel = CC.sinkron.sel, rows = [];
    for (var r = h.baris + 1; r < values.length; r++) {
      var row = values[r] || [], nama = sel(row, P.nama); if (!nama) continue;
      rows.push({ no: sel(row, P.no), kode: sel(row, P.kode), nama: nama, jumlah: sel(row, P.jumlah), nomor_ir: sel(row, P.nomor_ir), tanggal_teks: sel(row, P.tanggal), hash_baris: CC.u.hash(row.map(CC.u.t).join('\u0001')), __r: { tanggal_teks: CC.sinkron.mentahTgl(opsi.raw, r, P.tanggal) } });
    }
    CC.sinkron.tglTabel(rows, 'tanggal_teks', 'tanggal', 'tanggal_status', { mode: 'tandai' });
    rows.forEach(function (o) { delete o.__r; });
    return { rows: CC.sinkron.kunciUrut(rows, 'GR', function (o) { return o.no; }) };
  },
  bacaPersediaan: function (values) {
    var h = CC.sinkron.cariHeader(values, CC.sinkron.DEF_PERS, ['nama', 'arr'], 10);
    if (!h) return { galat: 'Judul kolom Persediaan (Product name / Batch number) tidak ditemukan.' };
    var P = h.peta, sel = CC.sinkron.sel, rows = [];
    for (var r = h.baris + 1; r < values.length; r++) {
      var row = values[r] || [], nama = sel(row, P.nama); if (!nama) continue;
      var lok = sel(row, P.kode_lokasi), u = CC.lokasi.urai(lok) || {};
      rows.push({ arr: sel(row, P.arr), item_group: sel(row, P.item_group), kode: sel(row, P.kode), item_number_ax: sel(row, P.item_number_ax), nama: nama, satuan: sel(row, P.satuan), warehouse: sel(row, P.warehouse), kode_lokasi: lok, gedung: u.gedung || '', lantai: u.lantai || '', koridor: u.ruang || '', rak: u.rak || '', posisi: u.posisi || '', on_hand: sel(row, P.on_hand), saldo_31des2025: sel(row, P.saldo_31des), saldo_so_10mar2026: sel(row, P.saldo_so), tanggal_pemakaian: sel(row, P.tanggal_pemakaian), jumlah_pemakaian: sel(row, P.jumlah_pemakaian), hash_baris: CC.u.hash(row.map(CC.u.t).join('\u0001')) });
    }
    return { rows: CC.sinkron.kunciUrut(rows, 'PS', function (o) { return o.arr + '-' + o.kode_lokasi; }) };
  },
  bacaSaldo: function (values, opsi) {
    var h = CC.sinkron.cariHeader(values, CC.sinkron.DEF_SALDO, ['gedung', 'jumlah']);
    if (!h) return { galat: 'Judul kolom Saldo RawMat tidak ditemukan.' };
    var P = h.peta, sel = CC.sinkron.sel, rows = [];
    for (var r = h.baris + 1; r < values.length; r++) {
      var row = values[r] || []; if (!sel(row, P.nama_di_jadwal) && !sel(row, P.kode_barang)) continue;
      var t = CC.u.tanggalSelesai(CC.u.tanggalKandidat(sel(row, P.tanggal_saldo)), { pola: 'dm' });
      rows.push({ id: 'SC-SHEET-' + (r + 1), gedung: CC.lokasi.gedungDariTeks(sel(row, P.gedung)) || sel(row, P.gedung), nama_di_jadwal: sel(row, P.nama_di_jadwal), kode_barang: sel(row, P.kode_barang), nama_barang: sel(row, P.nama_barang), jumlah: CC.u.angka(sel(row, P.jumlah)), satuan: sel(row, P.satuan), minimum: CC.u.angka(sel(row, P.minimum)), arr: sel(row, P.arr), lokasi: sel(row, P.lokasi), rak: sel(row, P.rak), tanggal_saldo: t.iso || '', sumber: 'sheet', aktif: 'TRUE', oleh: 'sinkron', waktu: CC.sekarang() });
    }
    return { rows: rows };
  },

  /* ---------------- Jadwal (FR-04) ---------------- */
  KODE_TAHAP: /^(R|P[1-5]|I|H)$/i,
  ambilBatch: function (teks) {
    var m = CC.u.t(teks).match(/\bn[A-Z]{2,5}\d?\s*-?\s*B\d{3,4}[A-Z0-9\-]*/i);
    return m ? m[0].replace(/\s+/g, ' ').trim() : '';
  },
  bacaJadwal: function (values, namaTab, opsi) {
    var u = CC.u, hasil = { tab: namaTab, po: [], kebutuhan: [], kegiatan: [], masalah: [] };
    var nTab = u.t(namaTab), selesai = /^(arsip|selesai)/i.test(nTab);
    var nama = nTab.replace(/^(arsip|selesai)\s*/i, '').replace(/^jadwal\s*/i, '').replace(/\b(gd|gedung|ged)\.?\s*\d{2}.*$/i, '').trim() || nTab;
    var gTeks = u.t((values[1] || [])[0]) + ' ' + u.t((values[0] || [])[0]);
    var gedung = CC.lokasi.gedungDariTeks(nTab) || CC.lokasi.gedungDariTeks(gTeks);
    hasil.nama = nama; hasil.gedung = gedung; hasil.selesai = selesai;
    hasil.project_id = u.slug(nama) + (gedung ? '-' + gedung : '');
    // 1. baris nomor hari
    var barisHari = -1;
    for (var r = 0; r < Math.min(values.length, 8) && barisHari < 0; r++) {
      var n = 0; (values[r] || []).forEach(function (c) { var x = u.t(c); if (/^\d{1,2}$/.test(x) && +x >= 1 && +x <= 31) n++; });
      if (n >= 5) barisHari = r;
    }
    if (barisHari < 0) { hasil.masalah.push({ jenis: 'Tata letak', detail: 'Baris nomor hari (1–31) tidak ditemukan.', baris: '' }); return hasil; }
    var barisBulan = barisHari - 1, th = +opsi.tahun || 2026, kolTgl = {}, urutKol = [];
    var bulanKini = 0, tahunKini = th, hariSebelum = 0;
    // bulan pertama: label bulan pertama yang muncul di baris bulan
    var rowB = values[barisBulan] || [], rowH = values[barisHari] || [];
    for (var c0 = 0; c0 < rowB.length && !bulanKini; c0++) { var b0 = u.bulanDari(rowB[c0]); if (b0 && /^[A-Za-z]/.test(u.t(rowB[c0]))) { bulanKini = b0; var y0 = u.t(rowB[c0]).match(/(\d{4})/); if (y0) tahunKini = +y0[1]; } }
    if (!bulanKini) bulanKini = 1;
    var bulanLabelAktif = 0;
    for (var c = 0; c < Math.max(rowB.length, rowH.length); c++) {
      var lb = u.t(rowB[c]);
      if (lb && /^[A-Za-z]/.test(lb) && u.bulanDari(lb)) { var bb = u.bulanDari(lb); if (bulanLabelAktif && bb < bulanKini) tahunKini++; bulanKini = bb; bulanLabelAktif = 1; var yy = lb.match(/(\d{4})/); if (yy) tahunKini = +yy[1]; hariSebelum = 0; }
      var hx = u.t(rowH[c]);
      if (/^\d{1,2}$/.test(hx) && +hx >= 1 && +hx <= 31) {
        var d = +hx;
        if (hariSebelum && d < hariSebelum) { bulanKini++; if (bulanKini > 12) { bulanKini = 1; tahunKini++; } }
        hariSebelum = d;
        if (u.validTgl(tahunKini, bulanKini, d)) { kolTgl[c] = u.iso(tahunKini, bulanKini, d); urutKol.push(c); }
      }
    }
    var kolPertama = urutKol.length ? urutKol[0] : 1;
    // 2. kolom non-tanggal: Total / Mulai / Selesai / Aktivitas
    var kolTotal = -1, kolMulai = -1, kolSelesai = -1;
    for (var rr = 0; rr <= barisHari; rr++) {
      (values[rr] || []).forEach(function (cell, ci) {
        if (kolTgl[ci]) return; var k = u.kunci(cell);
        if (k === 'total' || k === 'jumlah total') kolTotal = ci; else if (k === 'mulai') kolMulai = ci; else if (k === 'selesai') kolSelesai = ci;
      });
    }
    var kolNama = 0;
    // 3. badan
    var po = null, modeRM = false, rmJumlah = 0, rmPO = null, adaMarkerRM = false;
    function tutupRM(baris) { if (modeRM && rmJumlah === 0) hasil.masalah.push({ jenis: 'Blok RawMat kosong', detail: 'Blok RawMat ' + (rmPO ? 'untuk "' + rmPO.label.slice(0, 60) + '"' : 'project') + ' belum berisi material.', baris: baris }); modeRM = false; }
    for (var r2 = barisHari + 1; r2 < values.length; r2++) {
      var row = values[r2] || [], label = u.t(row[kolNama]);
      if (!label) { for (var cc = 0; cc < kolPertama; cc++) { if (cc !== kolTotal && cc !== kolMulai && cc !== kolSelesai && u.t(row[cc])) { label = u.t(row[cc]); break; } } }
      var isi = urutKol.filter(function (ci) { return u.t(row[ci]); });
      if (!label && !isi.length) continue;
      if (/^raw\s*-?\s*mat/i.test(label) && !urutKol.some(function (ci) { return u.angka(row[ci]) !== null; })) { tutupRM(r2 + 1); modeRM = true; rmJumlah = 0; rmPO = po; adaMarkerRM = true; continue; }
      var kodeSah = isi.filter(function (ci) { return CC.sinkron.KODE_TAHAP.test(u.t(row[ci])); });
      var batch = CC.sinkron.ambilBatch(label), angkaSel = isi.filter(function (ci) { return u.angka(row[ci]) !== null; });
      var adalahPO = kodeSah.length >= 2 || (kodeSah.length >= 1 && (batch || /batch|bacth|engrun/i.test(label)));
      if (adalahPO) {
        tutupRM(r2 + 1);
        var jalurM = label.match(/\b(GC|GG|SF)\b/g), vendor = label.match(/vendor\s*\d+|eksisting/i);
        po = { label: label, kode_batch: batch, jalur: jalurM && jalurM.length === 1 ? jalurM[0].toUpperCase() : '', vendor: vendor ? vendor[0] : '', tahap: [], baris: r2 + 1,
               mulai: kolMulai >= 0 ? u.t(row[kolMulai]) : '', selesai: kolSelesai >= 0 ? u.t(row[kolSelesai]) : '' };
        po.po_label = (batch ? batch : label.slice(0, 40)) + (po.jalur ? ' ' + po.jalur : '') + (/batch\s*(\d+)/i.test(label) ? ' · Batch ' + label.match(/batch\s*(\d+)/i)[1] : (/bacth\s*(\d+)/i.test(label) ? ' · Batch ' + label.match(/bacth\s*(\d+)/i)[1] : ''));
        isi.forEach(function (ci) {
          var kode = u.t(row[ci]).toUpperCase();
          if (CC.sinkron.KODE_TAHAP.test(kode)) po.tahap.push({ tanggal: kolTgl[ci], tahap: kode, teks: u.t(row[ci]) });
          else hasil.masalah.push({ jenis: 'Kode tahap tak dikenal', detail: '"' + u.t(row[ci]) + '" pada ' + u.tglIndo(kolTgl[ci]) + ' (' + po.po_label + ')', baris: r2 + 1 });
        });
        if (/bacth/i.test(label)) hasil.masalah.push({ jenis: 'Salah ketik', detail: '"Bacth" pada ' + label.slice(0, 80), baris: r2 + 1 });
        hasil.po.push(po); continue;
      }
      if (modeRM && label) {
        var total = 0, jml = 0;
        urutKol.forEach(function (ci) {
          var nr = CC.sinkron.mentahAngka(opsi.raw, r2, ci), nn = nr !== null ? nr : u.angka(row[ci]); if (nn === null || nn === 0) return;
          var tahapHari = rmPO ? (rmPO.tahap.filter(function (t) { return t.tanggal === kolTgl[ci]; })[0] || {}).tahap || '' : '';
          hasil.kebutuhan.push({ po_label: rmPO ? rmPO.po_label : '', tanggal: kolTgl[ci], nama_di_jadwal: label, jumlah: nn, tahap: tahapHari, baris: r2 + 1 });
          total += nn; jml++;
        });
        if (kolTotal >= 0) { var tt = u.angka(row[kolTotal]); if (tt !== null && Math.abs(tt - total) > 0.0001) hasil.masalah.push({ jenis: 'Total tidak cocok', detail: label + ': kolom Total ' + tt + ', jumlah per tanggal ' + u.bulat(total), baris: r2 + 1 }); }
        if (jml || (kolTotal >= 0 && u.angka(row[kolTotal]) !== null)) rmJumlah++;
        continue;
      }
      if (label && !angkaSel.length) {
        tutupRM(r2 + 1);
        hasil.kegiatan.push({ label: label, tanggal: isi.map(function (ci) { return kolTgl[ci]; }), baris: r2 + 1 });
      }
    }
    tutupRM(values.length);
    if (!adaMarkerRM) hasil.masalah.push({ jenis: 'Blok RawMat kosong', detail: 'Penanda "RawMat" tidak ditemukan di tab ini.', baris: '' });
    // kode batch ganda dalam satu jalur
    var grup = {};
    hasil.po.forEach(function (p) { if (!p.kode_batch) return; var k = u.low(p.kode_batch) + '|' + (p.jalur || '-'); (grup[k] = grup[k] || []).push(p); });
    Object.keys(grup).forEach(function (k) { if (grup[k].length > 1) hasil.masalah.push({ jenis: 'Kode batch ganda', detail: grup[k][0].kode_batch + (grup[k][0].jalur ? ' jalur ' + grup[k][0].jalur : '') + ' muncul di ' + grup[k].length + ' PO: ' + grup[k].map(function (p) { return p.label.match(/(vendor\s*\d+|eksisting)?.{0,4}(batch|bacth)\s*\d+/i) ? p.label.match(/(vendor\s*\d+|eksisting)?.{0,4}(batch|bacth)\s*\d+/i)[0] : 'baris ' + p.baris; }).join(', '), baris: grup[k].map(function (p) { return p.baris; }).join(', ') }); });
    // label PO unik: bila dua PO berlabel sama, tambahkan nomor baris
    var cekLabel = {};
    hasil.po.forEach(function (p) { if (cekLabel[p.po_label]) p.po_label += ' (baris ' + p.baris + ')'; cekLabel[p.po_label] = 1; });
    var semua = []; hasil.po.forEach(function (p) { p.tahap.forEach(function (t) { semua.push(t.tanggal); }); });
    hasil.kebutuhan.forEach(function (k) { semua.push(k.tanggal); }); semua.sort();
    hasil.tgl_mulai = semua[0] || ''; hasil.tgl_selesai = semua[semua.length - 1] || '';
    return hasil;
  },
  bacaDetailJadwal: function (values) {
    var u = CC.u, agenda = [], tgl = '', gd = '', terakhir = [];
    values.forEach(function (row, r) {
      var sel = (row || []).map(u.t).filter(Boolean); if (!sel.length) return;
      var teks = sel.join(' · ');
      var mt = teks.match(/^(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu)\s*\/\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/i);
      if (mt) { tgl = u.validTgl(+mt[4], +mt[3], +mt[2]) ? u.iso(+mt[4], +mt[3], +mt[2]) : ''; gd = ''; terakhir = []; return; }
      var mg = teks.match(/^gedung\s*(\d{2})\s*lantai\s*(\d)/i);
      if (mg) { gd = CC.lokasi.gedungDariNN(mg[1], mg[2]); terakhir = []; return; }
      var mp = teks.match(/^personil\s*:?\s*(.*)$/i);
      if (mp) { terakhir.forEach(function (a) { a.personil = u.t(mp[1]); }); terakhir = []; return; }
      if (!tgl) return;
      var a = { tanggal: tgl, gedung: gd, kegiatan: teks, kode_batch: CC.sinkron.ambilBatch(teks), personil: '', baris: r + 1 };
      agenda.push(a); terakhir.push(a);
    });
    return agenda;
  },

  /* ---------------- Upsert generik (aman diulang) ---------------- */
  upsert: function (tabel, rows, filterLama, dry, waktu, simpanVersi) {
    var db = CC.env.db, key = CC.SKEMA[tabel].key, lama = {}, lap = { dibaca: rows.length, baru: 0, berubah: 0, hilang: 0, kembali: 0, sama: 0 };
    db.all(tabel).forEach(function (r) { if (filterLama(r)) lama[r[key]] = r; });
    var dilihat = {}, tambah = [];
    rows.forEach(function (o) {
      var k = o[key]; if (dilihat[k]) return; dilihat[k] = 1;
      var l = lama[k];
      if (!l) { lap.baru++; if (!dry) { o.status_sinkron = 'aktif'; if (CC.SKEMA[tabel].kolom.indexOf('pertama_dilihat') > -1) { o.pertama_dilihat = waktu; o.terakhir_berubah = waktu; } tambah.push(o); } return; }
      if (l.status_sinkron === 'hilang') { lap.kembali++; }
      else if (String(l.hash_baris) === String(o.hash_baris)) { lap.sama++; return; }
      else lap.berubah++;
      if (dry) return;
      if (simpanVersi && String(l.hash_baris) !== String(o.hash_baris)) db.insert('Versi_Transaksi', [{ id: CC.id('VT'), tx_key: k, waktu: waktu, hash_lama: l.hash_baris, data_lama: JSON.stringify(l).slice(0, 45000) }]);
      var patch = {}; Object.keys(o).forEach(function (f) { if (f !== key && f !== 'pertama_dilihat') patch[f] = o[f]; });
      patch.status_sinkron = 'aktif'; if (CC.SKEMA[tabel].kolom.indexOf('terakhir_berubah') > -1) patch.terakhir_berubah = waktu;
      db.update(tabel, k, patch);
    });
    Object.keys(lama).forEach(function (k) {
      if (dilihat[k] || lama[k].status_sinkron === 'hilang') return;
      lap.hilang++; if (!dry) db.update(tabel, k, { status_sinkron: 'hilang' });
    });
    if (tambah.length) db.insert(tabel, tambah);
    return lap;
  },
  /* Ganti seluruh isi tabel turunan bila isinya berbeda (tidak menaikkan versi bila sama) */
  ganti: function (tabel, rows, dry) {
    var db = CC.env.db, kol = CC.SKEMA[tabel].kolom;
    var sid = function (arr) { return CC.u.hash(arr.map(function (r) { return kol.map(function (k) { return k === 'id' ? '' : CC.u.s(r[k]); }).join('\u0001'); }).sort().join('\u0002')); };
    var lama = db.all(tabel), sama = sid(lama) === sid(rows);
    if (!sama && !dry) db.replace(tabel, rows);
    return { dibaca: rows.length, baru: sama ? 0 : Math.max(0, rows.length - lama.length), berubah: sama ? 0 : 1, hilang: sama ? 0 : Math.max(0, lama.length - rows.length), kembali: 0, sama: sama };
  },
  saringTransaksi: function (aliasTab) {
    return function (nama) {
      var n = CC.u.t(nama), P = CC.sinkron.POLA_TAB;
      if (Object.keys(P).some(function (k) { return P[k].test(n); })) return true;
      return Object.keys(aliasTab || {}).some(function (k) { return (aliasTab[k] || []).some(function (a) { return CC.u.low(a) === n.toLowerCase(); }); });
    };
  },
  saringJadwal: function (nama) { var n = CC.u.t(nama); return /^(arsip\s*|selesai\s*)?jadwal\b/i.test(n) || /^detail\s+jadwal\s*$/i.test(n); },
  ambilId: function (v) { var s = CC.u.t(v), m = s.match(/\/d\/([A-Za-z0-9_\-]{20,})/); return m ? m[1] : s; },

  /* ---------------- Jalankan sinkron (FR-03) ---------------- */
  jalankan: function (ctx, p) {
    var env = CC.env, S = CC.setting(), t0 = Date.now(), dry = !!p.dryRun, waktu = CC.sekarang(), oleh = ctx.user ? ctx.user.username : 'pemicu';
    if (S.mode === 'golive' && !p.paksa) throw CC.galat('VALIDATION', 'Mode go-live: sinkron spreadsheet sudah dihentikan. Aplikasi menjadi satu-satunya jalur input.');
    var idT = CC.sinkron.ambilId(S.id_sumber_transaksi), idJ = CC.sinkron.ambilId(S.id_sumber_jadwal);
    if (!idT && !idJ) throw CC.galat('VALIDATION', 'ID spreadsheet sumber belum diisi. Buka Koneksi & Sinkron → Sumber data.');
    var aliasTab = CC.u.json(S.alias_tab, {}), th = +S.tahun_data || 2026, mode = S.tanggal_ambigu === 'tandai' ? 'tandai' : 'otomatis';
    var lap = [], baca = { tx: {}, lain: {}, jadwal: null, detail: null };
    // ---- 1. BACA (di luar lock) ----
    if (idT) {
      var srcT = null; try { srcT = env.sumber.baca(idT, CC.sinkron.saringTransaksi(aliasTab)); } catch (e) { lap.push({ sumber: 'Spreadsheet Transaksi', status: 'gagal', pesan: 'Tidak bisa dibuka: ' + e.message }); }
      if (srcT) {
        ['keluar', 'masuk', 'keluar_medium', 'masuk_medium'].forEach(function (j) {
          var tab = CC.sinkron.temukanTab(srcT.tabs, j, aliasTab);
          if (!tab) { lap.push({ sumber: CC.sinkron.NAMA[j], status: 'tab_tidak_ada', pesan: 'Tab tidak ditemukan; baris lama TIDAK ditandai hilang.' }); return; }
          var h = CC.sinkron.bacaTransaksi(tab.values, { jenis: j, tahun: th, modeTanggal: mode, raw: tab.raw });
          if (h.galat) lap.push({ sumber: CC.sinkron.NAMA[j], tab: tab.nama, status: 'gagal', pesan: h.galat });
          else baca.tx[j] = { tab: tab.nama, rows: h.rows, pola: h.pola };
        });
        [['ir', 'bacaIR', 'Item_Request'], ['pr', 'bacaPR', 'PR'], ['grant', 'bacaGrant', 'Grant'], ['persediaan', 'bacaPersediaan', 'Persediaan_ARR'], ['saldo', 'bacaSaldo', 'Saldo_Cepat']].forEach(function (d) {
          var tab = CC.sinkron.temukanTab(srcT.tabs, d[0], aliasTab);
          if (!tab) { lap.push({ sumber: CC.sinkron.NAMA[d[0]], status: 'lewati', pesan: 'Tab tidak ada (opsional).' }); return; }
          var h = CC.sinkron[d[1]](tab.values, { mode: mode, tahun: th, raw: tab.raw });
          if (h.galat) lap.push({ sumber: CC.sinkron.NAMA[d[0]], tab: tab.nama, status: 'gagal', pesan: h.galat });
          else baca.lain[d[0]] = { tab: tab.nama, rows: h.rows, tabel: d[2] };
        });
      }
    }
    if (idJ) {
      var srcJ = null; try { srcJ = env.sumber.baca(idJ, CC.sinkron.saringJadwal); } catch (e2) { lap.push({ sumber: 'Spreadsheet Jadwal', status: 'gagal', pesan: 'Tidak bisa dibuka: ' + e2.message }); }
      if (srcJ) {
        baca.jadwal = [];
        srcJ.tabs.forEach(function (tab) {
          var n = CC.u.t(tab.nama);
          if (/^(arsip\s*|selesai\s*)?jadwal\b/i.test(n)) baca.jadwal.push(CC.sinkron.bacaJadwal(tab.values, n, { tahun: th, raw: tab.raw }));
          else if (/^detail\s+jadwal\s*$/i.test(n)) baca.detail = CC.sinkron.bacaDetailJadwal(tab.values);
        });
      }
    }
    // ---- 2. TULIS (lock singkat) ----
    var tulis = function () {
      Object.keys(baca.tx).forEach(function (j) {
        var b = baca.tx[j], r = CC.sinkron.upsert('Cache_Transaksi', b.rows, function (x) { return x.sumber_tab === j; }, dry, waktu, true);
        lap.push({ sumber: CC.sinkron.NAMA[j], tab: b.tab, status: 'ok', dibaca: r.dibaca, baru: r.baru, berubah: r.berubah, hilang: r.hilang, kembali: r.kembali, pesan: 'Pola tanggal: ' + (b.pola === 'dm' ? 'dd/mm' : b.pola === 'md' ? 'mm/dd' : 'campuran') });
      });
      Object.keys(baca.lain).forEach(function (j) {
        var b = baca.lain[j], r;
        if (j === 'saldo') { var tetap = CC.env.db.all('Saldo_Cepat').filter(function (x) { return x.sumber !== 'sheet'; }); r = CC.sinkron.ganti('Saldo_Cepat', tetap.concat(b.rows), dry); }
        else r = CC.sinkron.upsert(b.tabel, b.rows, function () { return true; }, dry, waktu, false);
        lap.push({ sumber: CC.sinkron.NAMA[j], tab: b.tab, status: 'ok', dibaca: r.dibaca, baru: r.baru, berubah: r.berubah, hilang: r.hilang, kembali: r.kembali });
      });
      if (baca.jadwal) {
        var keb = [], tah = [], mas = [], dbp = CC.env.db, nKeb = 0;
        baca.jadwal.forEach(function (j) {
          var lamaP = dbp.get('Master_Project', j.project_id);
          var row = { nama: j.nama, gedung: (lamaP && lamaP.gedung) || j.gedung, tab_jadwal: j.tab, tgl_mulai: j.tgl_mulai, tgl_selesai: j.tgl_selesai };
          if (j.selesai) row.status = 'selesai';
          if (!dry) {
            if (!lamaP) dbp.insert('Master_Project', [Object.assign({ project_id: j.project_id, status: j.selesai ? 'selesai' : 'aktif', sumber: 'jadwal', target_qty: '', target_satuan: '', target_catatan: '', jarak_tahap: '', catatan: '', dibuat_oleh: 'sinkron', waktu: waktu }, row)]);
            else { var ubah = false; Object.keys(row).forEach(function (k) { if (CC.u.s(lamaP[k]) !== CC.u.s(row[k])) ubah = true; }); if (ubah) dbp.update('Master_Project', j.project_id, row); }
          }
          j.kebutuhan.forEach(function (k, i) { keb.push({ id: 'KB-' + j.project_id + '-' + i, project_id: j.project_id, po_label: k.po_label, tanggal: k.tanggal, nama_di_jadwal: k.nama_di_jadwal, jumlah: k.jumlah, tahap: k.tahap, sumber: 'jadwal' }); nKeb++; });
          j.po.forEach(function (p, pi) { p.tahap.forEach(function (t, ti) { tah.push({ id: 'JT-' + j.project_id + '-' + pi + '-' + ti, project_id: j.project_id, po_label: p.po_label, kode_batch: p.kode_batch, jalur: p.jalur, tanggal: t.tanggal, tahap: t.tahap, teks_asli: p.label, sumber: 'jadwal' }); }); });
          j.kegiatan.forEach(function (g, gi) { if (g.tanggal.length) tah.push({ id: 'JK-' + j.project_id + '-' + gi, project_id: j.project_id, po_label: '', kode_batch: '', jalur: '', tanggal: g.tanggal[0], tahap: 'KEGIATAN', teks_asli: g.label + ' (' + g.tanggal.length + ' hari)', sumber: 'jadwal' }); });
          j.masalah.forEach(function (m, mi) { mas.push({ id: 'MJ-' + j.project_id + '-' + mi, project_id: j.project_id, tab: j.tab, jenis: m.jenis, detail: m.detail, baris: m.baris }); });
        });
        var r1 = CC.sinkron.ganti('Kebutuhan_Project', keb, dry), r2 = CC.sinkron.ganti('Jadwal_Tahap', tah, dry), r3 = CC.sinkron.ganti('Masalah_Jadwal', mas, dry);
        lap.push({ sumber: 'Jadwal', tab: baca.jadwal.map(function (j) { return j.tab; }).join(', '), status: 'ok', dibaca: nKeb, baru: r1.sama ? 0 : r1.baru, berubah: (r1.sama && r2.sama && r3.sama) ? 0 : 1, hilang: r1.hilang, kembali: 0, pesan: baca.jadwal.length + ' tab project · ' + nKeb + ' baris kebutuhan · ' + mas.length + ' masalah jadwal' });
      }
      if (baca.detail) {
        var ag = baca.detail.map(function (a, i) { return { id: 'AG-' + i, tanggal: a.tanggal, gedung: a.gedung, kegiatan: a.kegiatan, kode_batch: a.kode_batch, personil: a.personil, sumber: 'detail_jadwal' }; });
        var r4 = CC.sinkron.ganti('Agenda_Harian', ag, dry);
        lap.push({ sumber: 'Detail Jadwal', status: 'ok', dibaca: ag.length, baru: r4.sama ? 0 : r4.baru, berubah: r4.sama ? 0 : 1, hilang: r4.hilang, kembali: 0 });
      }
      var durasi = Date.now() - t0, gagal = lap.some(function (l) { return l.status === 'gagal'; });
      if (!dry) {
        CC.env.db.insert('Log_Sinkron', lap.map(function (l) { return { id: CC.id('LS'), waktu: waktu, sumber: l.sumber + (l.tab ? ' (' + l.tab + ')' : ''), baris_dibaca: l.dibaca || 0, baru: l.baru || 0, berubah: l.berubah || 0, hilang: l.hilang || 0, kembali: l.kembali || 0, durasi_ms: durasi, status: l.status, pesan: l.pesan || '', oleh: oleh, dry_run: 'FALSE' }; }));
        CC.env.setProp('SINKRON_TERAKHIR', JSON.stringify({ waktu: waktu, ms: Date.now(), status: gagal ? 'sebagian' : 'berhasil', durasi: durasi, oleh: oleh }));
      }
      return { dryRun: dry, waktu: waktu, durasi: durasi, status: gagal ? 'sebagian' : 'berhasil', laporan: lap };
    };
    return dry ? tulis() : env.lock(tulis);
  },
  NAMA: { keluar: 'Keluar RawMat', masuk: 'Masuk RawMat', keluar_medium: 'Keluar Medium', masuk_medium: 'Masuk Medium', ir: 'Item Request', pr: 'PR', grant: 'Grant', persediaan: 'Persediaan (Sheet7)', saldo: 'Saldo RawMat' }
};
