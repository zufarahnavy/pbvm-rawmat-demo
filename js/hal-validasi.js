/* Validasi Data (FR-06, FR-07) & Kualitas Data (FR-21) */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F, G = UIX.G;
  var TAB = [['masalah', 'Masalah per baris'], ['taut', 'Penautan Project'], ['lokasi', 'Lokasi → Gedung'], ['satuan', 'Satuan baku'], ['gedung', 'Ringkasan per gedung'], ['gproject', 'Gedung project'], ['rekon', 'Rekonsiliasi sinkron'], ['diterima', 'Terbuka/Diterima apa adanya']];
  function segar(sesudah) { App.segarBoot(); MR.Router.muatUlang(); }

  MR.Router.daftar('validasi', {
    judul: 'Validasi Data', kerangka: 'tabel',
    muat: function () { return [['validasi.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; if (ctx.q.tab && st._qt !== ctx.q.tab) { st.tab = ctx.q.tab; st._qt = ctx.q.tab; } st.tab = st.tab || 'masalah';
      return Q('validasi.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var hitung = { masalah: d.masalah.length, taut: d.antrean.length, lokasi: d.lokasi.filter(function (x) { return !x.g; }).length, satuan: d.satuan.filter(function (x) { return !x.baku; }).length, rekon: d.rekon.hilang.length, diterima: d.diterima.length };
        ctx.el.innerHTML = UIX.kepala({ remah: ['Area Kerja', 'Validasi Data'], judul: 'Validasi Data', sub: 'Koreksi per baris, penautan project, dan aturan pembersihan. Nilai asli selalu tersimpan; koreksi dapat dibatalkan.', pil: '<span class="pil bahaya">' + I('circle-x', 'kecil') + d.lv.penting + ' penting</span><span class="pil warn">' + I('triangle-alert', 'kecil') + d.lv.sedang + ' sedang</span><span class="pil info">' + I('info', 'kecil') + d.lv.ringan + ' ringan</span><span class="pil ' + (d.taut.persen >= 90 ? 'ok' : 'warn') + '">' + I('link', 'kecil') + 'Tertaut ' + F.n(d.taut.persen, 1) + '%</span>' + (d.kembarLintas ? '<span class="pil bahaya">' + I('git-merge', 'kecil') + d.kembarLintas + ' kembar lintas jalur</span>' : '') }) +
          '<div class="tab-hal" role="tablist">' + TAB.map(function (t) { return '<button type="button" role="tab" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (hitung[t[0]] ? '<span class="hitung">' + hitung[t[0]] + '</span>' : '') + '</button>'; }).join('') + '</div><div data-isi></div>';
        var w = ctx.el.querySelector('[data-isi]');
        ({ masalah: tabMasalah, taut: tabTaut, lokasi: tabLokasi, satuan: tabSatuan, gedung: tabGedung, gproject: tabGProject, rekon: tabRekon, diterima: tabDiterima })[st.tab](w, d, ctx, st);
        ctx.aksi({ tab: function (t) { st.tab = t.dataset.t; ctx.segar(); } });
        if (ctx.q.k && st._qk !== ctx.q.k) { st._qk = ctx.q.k; setTimeout(function () { panelKoreksi(ctx.q.k); }, 200); }
      });
    }
  });

  function bilahMassal(w, n, tombol) {
    var el = w.querySelector('[data-massal]'); if (!el) return;
    el.innerHTML = n ? '<div class="aksi-massal" role="toolbar"><span>' + n + ' baris dipilih</span>' + tombol + '</div>' : '';
  }
  /* ---------- Masalah per baris ---------- */
  function tabMasalah(w, d, ctx, st) {
    st.lv = st.lv || ''; var tulis = UIX.bolehTulis();
    var kodeOpsi = Object.keys(d.kode).sort(function (a, b) { return d.kode[b] - d.kode[a]; });
    w.innerHTML = '<div class="baris-f bungkus" style="gap:8px;margin-bottom:14px">' + [['', 'Semua', 'abu', d.masalah.length], ['penting', 'Penting', 'bahaya', d.lv.penting], ['sedang', 'Sedang', 'warn', d.lv.sedang], ['ringan', 'Ringan', 'info', d.lv.ringan], ['info', 'Info', 'abu', d.lv.info]].map(function (x) { return '<button type="button" class="pil ' + x[2] + '" data-lv="' + x[0] + '" style="' + (st.lv === x[0] ? 'box-shadow:0 0 0 2px currentColor inset' : '') + '">' + x[1] + ' <b>' + x[3] + '</b></button>'; }).join('') + '</div>' +
      '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari barang, kode, nomor…" value="' + e(st.q || '') + '"></div><select class="inp" data-kd><option value="">Jenis masalah: semua</option>' + kodeOpsi.map(function (k) { return '<option value="' + k + '"' + (st.kd === k ? ' selected' : '') + '>' + UIX.MS[k] + ' (' + d.kode[k] + ')</option>'; }).join('') + '</select><select class="inp" data-g>' + UIX.opsiGedung(st.g, 'Gedung: semua') + '</select></div><div data-tb></div></div><div data-massal></div>' +
      (d.ir.length || d.grant.length ? '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Item Request & Grant</h2><p>Anomali dari tab Item Request dan Grant (perbaikan di sheet sumber)</p></div></div><div data-tb-ir></div></div>' : '');
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), {
      ekspor: 'Validasi data', kunci: function (r) { return r.k; }, per: 25, pilihan: tulis, kosong: 'Tidak ada masalah', kosongSub: 'Semua baris pada filter ini sudah bersih.', kosongIkon: 'circle-check', kelasBaris: function (r) { return r.lv === 'penting' ? 'sorot' : ''; },
      klik: function (r) { panelKoreksi(r.k); },
      saatPilih: function (sel) { bilahMassal(w, sel.length, '<button type="button" data-m="valid">Tandai valid</button><button type="button" data-m="abaikan">Abaikan</button><button type="button" data-m="batal">Batal pilih</button>'); },
      kolom: [
        { label: 'Tipe masalah', render: function (r) { return '<b>' + r.msd.map(function (m) { return UIX.MS[m[0]]; }).slice(0, 2).join(', ') + '</b><small>' + e(r.msd[0][1]) + '</small>'; } },
        { label: 'Tingkat', render: function (r) { return UIX.tingkat(r.lv); } },
        { label: 'Tanggal', render: function (r) { return r.tg ? F.tgl(r.tg) : '<span style="color:#B42318">' + e(r.tgT || 'kosong') + '</span>'; } },
        { label: 'Item', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + e(r.kd || '—') + ' · ' + e(r.g ? F.gL(r.g) : 'gedung ?') + '</small>'; } },
        { label: 'Qty', n: 1, render: function (r) { return F.q(r.q, r.sat); } },
        { label: 'Sumber', render: function (r) { return '<span class="tag">' + (r.sb === 'A' ? 'Aplikasi' : 'Sheet · No ' + e(r.no || '–')) + '</span>'; } }
      ]
    });
    function saring() { var q = (st.q || '').toLowerCase(); tb.set(d.masalah.filter(function (r) { return (!st.lv || r.lv === st.lv || r.msd.some(function (m) { return UIX.MSLV[m[0]] === st.lv; })) && (!st.kd || r.ms.indexOf(st.kd) > -1) && (!st.g || r.g === st.g) && (!q || (r.nm + ' ' + r.kd + ' ' + r.no + ' ' + r.k + ' ' + r.lok).toLowerCase().indexOf(q) > -1); })); }
    w.querySelector('[data-f=q]').oninput = MR.U.debounce(function (ev) { st.q = ev.target.value; tb.hal = 1; saring(); }, 80);
    w.querySelector('[data-kd]').onchange = function (ev) { st.kd = ev.target.value; tb.hal = 1; saring(); };
    w.querySelector('[data-g]').onchange = function (ev) { st.g = ev.target.value; tb.hal = 1; saring(); };
    w.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { st.lv = b.dataset.lv; ctx.segar(); }; });
    w.addEventListener('click', function (ev) {
      var m = ev.target.closest('[data-m]'); if (!m) return; var sel = tb.dipilih().map(function (r) { return r.k; });
      if (m.dataset.m === 'batal') return tb.kosongkanPilih();
      if (m.dataset.m === 'valid') UI.kerja(m, function () { return T('koreksi.status', { keys: sel, status: 'valid', alasan: 'Diterima apa adanya (massal)' }); }).then(function (r) { UI.toast(r.n + ' baris ditandai valid.', 'ok'); segar(); }).catch(function () { });
      if (m.dataset.m === 'abaikan') UI.tanya({ judul: 'Abaikan ' + sel.length + ' baris?', sub: 'Baris yang diabaikan tidak ikut perhitungan stok, tetapi tetap tersimpan dan bisa dibuka kembali.', label: 'Alasan', ok: 'Abaikan', bahaya: true }).then(function (a) { if (a) T('koreksi.status', { keys: sel, status: 'diabaikan', alasan: a }).then(function (r) { UI.toast(r.n + ' baris diabaikan.', 'ok'); segar(); }, UI.galat); });
    });
    saring();
    var tir = w.querySelector('[data-tb-ir]');
    if (tir) new UIX.Tabel(tir, { kunci: function (r) { return r.id; }, per: 10, kolom: [{ label: 'Sumber', render: function (r) { return r.nomor_ir !== undefined ? '<span class="tag">Item Request</span>' : '<span class="tag">Grant</span>'; } }, { label: 'No', k: 'no' }, { label: 'Barang', render: function (r) { return e(r.nama); } }, { label: 'Masalah', render: function (r) { return (r.ms || [r.status === 'ambigu' ? 'Tanggal ambigu (campur m/d)' : 'Tanggal tak masuk akal: ' + r.tanggal]).map(function (x) { return '<span class="pil kecil warn">' + e(x) + '</span>'; }).join(' '); } }, { label: 'Status', render: function (r) { return e(r.status && r.nomor_ir !== undefined ? r.status : ''); } }] }).set(d.ir.concat(d.grant));
  }
  /* Panel koreksi per baris */
  function panelKoreksi(k) {
    var m = UI.laci({ judul: 'Koreksi Baris', sub: e(k), isi: MR.htmlPemuat('Memuat baris…'), kaki: false });
    Q('trx.detail', { k: k }).then(function (t) {
      if (m.tertutup) return; var tulis = UIX.bolehTulis(), kor = t.koreksi || {}, asli = t.asli || {}, admin = UIX.admin();
      var kolKor = Object.keys(kor).filter(function (x) { return x !== '_status' && x !== 'gedung_tujuan'; });
      m.isi.innerHTML = '<div class="baris-f bungkus" style="gap:6px;margin-bottom:12px">' + (t.lv ? UIX.tingkat(t.lv) : '') + '<span class="tag">' + e(t.nm) + '</span><span class="tag">' + (t.sb === 'A' ? 'Aplikasi' : 'Spreadsheet · No ' + e(t.no || '–')) + '</span></div>' +
        (t.masalah.length ? t.masalah.map(function (x) { return '<div class="baris-f" style="margin-bottom:6px;align-items:flex-start">' + UIX.tingkat(x.lv) + '<span class="kecil-t"><b>' + e(x.label) + '</b> — ' + e(x.d) + '</span></div>'; }).join('') : '<p class="redup">Baris ini tidak memiliki masalah terbuka.</p>') +
        (t.kembar ? '<div class="banner warn jeda-k">' + I('git-merge') + '<span class="tumbuh">' + (t.kembar.lintas ? '<b>Kembar lintas jalur.</b> ' : '') + 'Pilih baris yang diabaikan, atau tandai keduanya valid bila memang transaksi berbeda. Pasangan: ' + t.kembar.dengan.map(function (x) { return '<span class="mono">' + e(x) + '</span>'; }).join(', ') + '</span></div>' : '') +
        (tulis ? '<form class="form jeda" novalidate data-form>' +
          '<div class="fld l3" data-k="tanggal"><label>Tanggal</label><input type="date" class="inp" name="tanggal" value="' + e(t.tg || '') + '"><span class="bantu">Nilai asli: ' + e(t.tgT || '—') + '</span><span class="galat"></span></div>' +
          '<div class="fld l3" data-k="jumlah"><label>Jumlah</label><input class="inp angka" name="jumlah" inputmode="decimal" value="' + e(t.q === null ? '' : String(t.q).replace('.', ',')) + '"><span class="bantu">Nilai asli: ' + e(t.qT || '—') + '</span><span class="galat"></span></div>' +
          '<div class="fld l3" data-k="gedung"><label>Gedung</label><select class="inp" name="gedung"><option value="">—</option>' + UIX.opsiGedung(t.g) + '</select><span class="bantu">Nilai asli: ' + e(asli.gedung ? F.gL(asli.gedung) : (t.lok ? 'dari lokasi "' + t.lok + '"' : 'lokasi kosong')) + '</span><span class="galat"></span></div>' +
          '<div class="fld l3" data-k="satuan"><label>Satuan</label><input class="inp" name="satuan" value="' + e(t.sat || '') + '"><span class="bantu">Nilai asli: ' + e(t.satAsli || '—') + '</span></div>' +
          '<div class="fld l3" data-k="kode"><label>Kode barang</label><input class="inp" name="kode" list="dl-mat2" value="' + e(t.kd || '') + '"><datalist id="dl-mat2">' + (((Sesi.boot || {}).ref || {}).material || []).map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist><span class="bantu">Nilai asli: ' + e(asli.kode || '—') + '</span></div>' +
          '<div class="fld l3" data-k="arr"><label>ARR / lot</label><input class="inp" name="arr" value="' + e(t.lot || '') + '"><span class="bantu">Nilai asli: ' + e(asli.arr || '—') + '</span></div>' +
          '<div class="fld" data-k="alasan"><label>Catatan koreksi</label><textarea class="inp" name="alasan" rows="2" placeholder="mis. Salah ketik di sheet, dikonfirmasi ke gudang"></textarea></div></form>' +
          (kolKor.length ? '<h3 class="jeda" style="margin-bottom:8px">Koreksi aktif</h3>' + kolKor.map(function (c) { return '<div class="baris-info"><span>' + e(c) + ': <s class="redup">' + e(kor[c].asli || '—') + '</s> → <b>' + e(kor[c].v) + '</b><br><small class="redup">' + e(kor[c].oleh) + ' · ' + F.waktu(kor[c].waktu) + '</small></span><button type="button" class="btn mini" data-batal-kor="' + e(kor[c].id) + '">' + I('undo-2', 'kecil') + 'Batalkan</button></div>'; }).join('') : '') : '');
      m.el.insertAdjacentHTML('beforeend', '<div class="ov-kaki">' + (tulis ? '<button type="button" class="btn hantu" data-st="valid">' + I('circle-check') + 'Terima apa adanya</button><button type="button" class="btn hantu" data-st="diabaikan">' + I('ban') + 'Abaikan baris</button><span class="tumbuh"></span><button type="button" class="btn" data-tutup>Tutup</button><button type="button" class="btn primer" data-simpan>Simpan koreksi</button>' : '<button type="button" class="btn" data-tutup>Tutup</button>') + '</div>');
      var f = m.el.querySelector('[data-form]');
      m.on('click', '[data-simpan]', function (b) {
        var ubah = {}; ['tanggal', 'jumlah', 'gedung', 'satuan', 'kode', 'arr'].forEach(function (c) { var v = f[c].value.trim(), kini = { tanggal: t.tg || '', jumlah: t.q === null ? '' : String(t.q).replace('.', ','), gedung: t.g || '', satuan: t.sat || '', kode: t.kd || '', arr: t.lot || '' }[c]; if (v !== kini && v !== '') ubah[c] = c === 'jumlah' ? F.baca(v) : v; });
        if (!Object.keys(ubah).length) { UI.toast('Tidak ada perubahan.', 'info'); return; }
        UI.kerja(b, function () { return T('koreksi.simpan', { k: t.k, perubahan: ubah, alasan: f.alasan.value }); }, { form: f }).then(function (r) { m.tutup(); UI.toast(r.n + ' kolom dikoreksi. Nilai asli tetap tersimpan.', 'ok'); segar(); }).catch(function () { });
      });
      m.on('click', '[data-batal-kor]', function (b) { UI.kerja(b, function () { return T('koreksi.batal', { id: b.dataset.batalKor, alasan: 'Dibatalkan dari panel koreksi' }); }).then(function () { m.tutup(); UI.toast('Koreksi dibatalkan, nilai asli dipakai lagi.', 'ok'); segar(); }).catch(function () { }); });
      m.on('click', '[data-st]', function (b) {
        var s = b.dataset.st;
        (s === 'diabaikan' ? UI.tanya({ judul: 'Abaikan baris ini?', sub: 'Tidak ikut perhitungan, tetap tersimpan, bisa dibuka kembali.', label: 'Alasan', ok: 'Abaikan', bahaya: true }) : Promise.resolve('Diterima apa adanya'))
          .then(function (a) { if (a) UI.kerja(b, function () { return T('koreksi.status', { keys: [t.k], status: s, alasan: a }); }).then(function () { m.tutup(); UI.toast(s === 'valid' ? 'Baris ditandai valid.' : 'Baris diabaikan.', 'ok'); segar(); }).catch(function () { }); });
      });
    }).catch(function (er) { m.isi.innerHTML = UI.kosong('Gagal memuat', er.message, '', 'circle-alert'); });
  }
  W.HAL = W.HAL || {}; W.HAL.panelKoreksi = panelKoreksi;

  /* ---------- Penautan project ---------- */
  function tabTaut(w, d, ctx, st) {
    var tulis = UIX.bolehTulis(), saran = d.antrean.filter(function (r) { return r.sar && r.st === 'menunggu'; }), tanpa = d.antrean.filter(function (r) { return !r.sar || r.st !== 'menunggu'; });
    var titik = ''; for (var i = 0; i < 20; i++) titik += '<i class="' + (i < Math.round(d.taut.persen / 5) ? 'isi' : '') + '"></i>';
    w.innerHTML = '<div class="kartu pad baris-f bungkus" style="gap:16px"><span class="kpi-ikon">' + I('link') + '</span><div class="tumbuh"><div class="baris-f"><h2 style="font-size:18px">Tertaut ' + F.n(d.taut.persen, 1) + '%</h2><span class="pil kecil ok">' + F.n(d.taut.tertaut) + ' / ' + F.n(d.taut.total) + ' pengeluaran</span></div><p class="redup kecil-t" style="margin-top:4px">' + saran.length + ' saran menunggu konfirmasi (tidak pernah dikonfirmasi otomatis) · ' + tanpa.length + ' belum ada saran. Tahap saja atau gedung saja bukan dasar penautan.</p></div><div class="titik-progres" style="max-width:260px">' + titik + '</div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Antrean saran penautan project & PO</h2><p>Dari pola keterangan (Aturan) atau kode batch di keterangan</p></div>' + (tulis && saran.length ? '<button type="button" class="btn primer" data-semua>' + I('check-check') + 'Konfirmasi semua saran (' + saran.length + ')</button>' : '') + '</div><div data-tb1></div></div><div data-massal></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Belum tertaut tanpa saran</h2><p>Pilih baris lalu tautkan ke project secara manual</p></div></div><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-q2 placeholder="Cari barang atau keterangan…"></div><select class="inp" data-g2>' + UIX.opsiGedung('', 'Gedung: semua') + '</select></div><div data-tb2></div></div>' +
      (d.transfer.length ? '<div class="kartu jeda"><div class="kartu-kepala"><div class="baris-f">' + I('arrow-right-left') + '<h2>Saran transfer antar gedung</h2><span class="pil kecil ok">' + d.transfer.length + ' saran</span></div><p style="width:100%">Keterangan pengeluaran menyebut gedung lain. Tujuan gedung dikelola = transfer (stok tujuan bertambah); tujuan gedung luar hanya mengurangi stok asal.</p></div><div data-tb3></div></div>' : '');
    var kolDasar = [
      { label: 'Ringkasan transaksi', render: function (r) { return '<b>' + e(r.nm) + ' — ' + F.q(r.q, r.sat) + '</b><small>' + F.tgl(r.tg) + ' · ' + e(F.gL(r.g)) + (r.ket ? ' · Ket: "' + e(r.ket) + '"' : '') + '</small>'; } }
    ];
    var t1 = new UIX.Tabel(w.querySelector('[data-tb1]'), {
      kunci: function (r) { return r.k; }, per: 15, pilihan: tulis, kosong: 'Tidak ada saran menunggu', kosongIkon: 'circle-check',
      saatPilih: function (sel) { bilahMassal(w, sel.length, '<button type="button" data-m="konf">Konfirmasi</button><button type="button" data-m="ubah">Ubah project</button><button type="button" data-m="tolak">Tolak</button>'); },
      kolom: kolDasar.concat([{ label: 'Saran project / PO', render: function (r) { return '<span class="tag">' + I('clipboard-list', 'kecil') + '&nbsp;' + e(F.pN(r.sar[0])) + (r.sar[1] ? ' / ' + e(r.sar[1]) : '') + '</span>'; } }, { label: 'Dasar saran', render: function (r) { return '<span class="pil kecil warn">' + e(r.sar[2]) + '</span>'; } }, { label: 'Aksi', render: function (r) { return tulis ? '<span class="baris-f"><button type="button" class="btn primer mini" data-kf="' + e(r.k) + '">Konfirmasi</button><button type="button" class="btn mini" data-ub="' + e(r.k) + '">Ubah</button><button type="button" class="btn hantu mini" data-tl="' + e(r.k) + '" style="color:#B42318">Tolak</button></span>' : ''; } }])
    });
    t1.set(saran);
    var t2 = new UIX.Tabel(w.querySelector('[data-tb2]'), { kunci: function (r) { return r.k; }, per: 15, pilihan: tulis, kosong: 'Semua pengeluaran sudah tertaut atau punya saran', kosongIkon: 'circle-check',
      saatPilih: function (sel) { bilahMassal(w, sel.length, '<button type="button" data-m="ubah2">Tautkan ke project</button>'); },
      kolom: kolDasar.concat([{ label: 'Status', render: function (r) { return UIX.taut(r.st); } }, { label: 'Aksi', render: function (r) { return tulis ? '<button type="button" class="btn mini" data-ub="' + e(r.k) + '">Tautkan</button>' : ''; } }]) });
    function saring2() { var q = (w.querySelector('[data-q2]').value || '').toLowerCase(), g = w.querySelector('[data-g2]').value; t2.set(tanpa.filter(function (r) { return (!g || r.g === g) && (!q || (r.nm + ' ' + r.ket + ' ' + r.kd).toLowerCase().indexOf(q) > -1); })); }
    w.querySelector('[data-q2]').oninput = MR.U.debounce(saring2, 80); w.querySelector('[data-g2]').onchange = saring2; saring2();
    var t3 = w.querySelector('[data-tb3]');
    if (t3) new UIX.Tabel(t3, { kunci: function (r) { return r.k; }, per: 10, kolom: [{ label: 'Arah', render: function (r) { return '<span class="pil kecil info">' + e(F.gL(r.g)) + ' → ' + e(F.gL(r.tuj)) + '</span>'; } }].concat(kolDasar).concat([{ label: 'Aksi', render: function (r) { return tulis ? '<span class="baris-f"><button type="button" class="btn primer mini" data-tf="' + e(r.k) + '">Konfirmasi</button><button type="button" class="btn hantu mini" data-tft="' + e(r.k) + '" style="color:#B42318">Tolak</button></span>' : ''; } }]) }).set(d.transfer);
    function cari(k) { return d.antrean.filter(function (r) { return r.k === k; })[0]; }
    function kirim(btn, items, aksi, alasan) { return UI.kerja(btn, function () { return T('tautan.putuskan', { items: items, aksi: aksi, alasan: alasan || '' }); }).then(function (r) { UI.toast(r.n + ' pengeluaran ' + (aksi === 'konfirmasi' ? 'ditautkan.' : 'ditolak sarannya.'), 'ok'); segar(); }).catch(function () { }); }
    function pilihProject(judul, n, cb) {
      var m = UI.modal({ judul: judul, sub: n + ' pengeluaran', sempit: true, isi: '<form class="form" novalidate><div class="fld" data-k="pid"><label>Project <span class="wajib">*</span></label><select class="inp" name="pid"><option value="">Pilih project…</option>' + UIX.opsiProject('', '', '', true) + '</select><span class="galat"></span></div><div class="fld"><label>Production Order (opsional)</label><select class="inp" name="po"><option value="">—</option></select></div></form>', kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Tautkan</button>' });
      var f = m.el.querySelector('form'); f.pid.onchange = function () { f.po.innerHTML = UIX.opsiPO(f.pid.value, ''); };
      m.el.querySelector('[data-ok]').onclick = function () { if (!f.pid.value) return UI.tandaiGalat(f, { pid: 'Pilih project.' }); cb(f.pid.value, f.po.value, this, m); };
    }
    w.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b || !tulis) return;
      if (b.dataset.kf) { var r = cari(b.dataset.kf); kirim(b, [{ k: r.k, pid: r.sar[0], po: r.sar[1] }], 'konfirmasi'); }
      else if (b.dataset.tl) UI.tanya({ judul: 'Tolak saran?', label: 'Alasan (opsional)', wajib: false, ok: 'Tolak saran' }).then(function (a) { if (a !== null) kirim(b, [{ k: b.dataset.tl }], 'tolak', a); });
      else if (b.dataset.ub) pilihProject('Tautkan ke project', 1, function (pid, po, bt, m) { kirim(bt, [{ k: b.dataset.ub, pid: pid, po: po }], 'konfirmasi').then(function () { m.tutup(); }); });
      else if (b.hasAttribute('data-semua')) UI.konfirmasi({ judul: 'Konfirmasi ' + saran.length + ' saran?', pesan: 'Setiap pengeluaran ditautkan ke project yang disarankan. Bisa diubah kemudian.', ok: 'Konfirmasi semua' }).then(function (y) { if (y) kirim(b, saran.map(function (r) { return { k: r.k, pid: r.sar[0], po: r.sar[1] }; }), 'konfirmasi'); });
      else if (b.dataset.m === 'konf') kirim(b, t1.dipilih().map(function (r) { return { k: r.k, pid: r.sar[0], po: r.sar[1] }; }), 'konfirmasi');
      else if (b.dataset.m === 'tolak') kirim(b, t1.dipilih().map(function (r) { return { k: r.k }; }), 'tolak', 'Ditolak massal');
      else if (b.dataset.m === 'ubah' || b.dataset.m === 'ubah2') { var sel = (b.dataset.m === 'ubah' ? t1 : t2).dipilih(); pilihProject('Tautkan ke project', sel.length, function (pid, po, bt, m) { kirim(bt, sel.map(function (r) { return { k: r.k, pid: pid, po: po }; }), 'konfirmasi').then(function () { m.tutup(); }); }); }
      else if (b.dataset.tf || b.dataset.tft) { var k = b.dataset.tf || b.dataset.tft; UI.kerja(b, function () { return T('tujuan.putuskan', { k: k, konfirmasi: !!b.dataset.tf }); }).then(function () { UI.toast(b.dataset.tf ? 'Transfer dikonfirmasi.' : 'Saran transfer ditolak.', 'ok'); segar(); }).catch(function () { }); }
    });
  }
  /* ---------- Lokasi → Gedung & Satuan ---------- */
  function tabLokasi(w, d) {
    var admin = UIX.admin();
    w.innerHTML = '<div class="banner info" style="margin-bottom:14px">' + I('info') + '<span class="tumbuh">Gedung ditentukan dari teks LOKASI lewat aturan. Lokasi yang belum dipetakan membuat baris "gedung belum teridentifikasi" (Penting). Menetapkan aturan sekali berlaku untuk semua baris sejenis' + (admin ? '.' : ' (pembuatan aturan oleh Admin).') + '</span></div><div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.lokasi; }, per: 30, kolom: [{ label: 'Teks lokasi', render: function (r) { return '<b>' + e(r.lokasi) + '</b>'; } }, { label: 'Baris', n: 1, k: 'n' }, { label: 'Gedung', render: function (r) { return r.g ? '<span class="pil kecil ok">' + e(F.gL(r.g)) + '</span>' : '<span class="pil kecil bahaya">Belum dipetakan</span>'; } }, { label: 'Aksi', render: function (r) { return admin && r.lokasi !== '(kosong)' ? '<button type="button" class="btn mini" data-lok="' + e(r.lokasi) + '">' + (r.g ? 'Ubah' : 'Tetapkan gedung') + '</button>' : (r.lokasi === '(kosong)' ? '<small class="redup">Koreksi per baris</small>' : ''); } }] }).set(d.lokasi);
    w.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-lok]'); if (!b) return;
      var m = UI.modal({ judul: 'Aturan lokasi → gedung', sub: 'Teks persis: "' + e(b.dataset.lok) + '"', sempit: true, isi: '<form class="form"><div class="fld"><label>Gedung</label><select class="inp" name="g">' + UIX.opsiGedung('') + '</select></div></form>', kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan aturan</button>' });
      m.el.querySelector('[data-ok]').onclick = function () { var g = m.el.querySelector('[name=g]').value; UI.kerja(this, function () { return T('aturan.simpan', { jenis: 'lokasi_gedung', pola: b.dataset.lok, teksPersis: true, nilai: g, keterangan: 'Dari Validasi Data' }); }).then(function () { m.tutup(); UI.toast('Aturan disimpan; semua baris sejenis ikut terpetakan.', 'ok'); segar(); }).catch(function () { }); };
    });
  }
  function tabSatuan(w, d) {
    var admin = UIX.admin();
    w.innerHTML = '<div class="banner info" style="margin-bottom:14px">' + I('info') + '<span class="tumbuh">Huruf besar/kecil sudah dinormalkan otomatis. Satuan yang belum dipetakan menjadi masalah Sedang.</span></div><div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.satuan; }, per: 30, kolom: [{ label: 'Satuan di sumber', render: function (r) { return '<b>' + e(r.satuan) + '</b>'; } }, { label: 'Baris', n: 1, k: 'n' }, { label: 'Satuan baku', render: function (r) { return r.baku ? '<span class="pil kecil ok">' + e(r.baku) + '</span>' : '<span class="pil kecil warn">Belum baku</span>'; } }, { label: 'Aksi', render: function (r) { return admin && !r.baku && r.satuan !== '(kosong)' ? '<button type="button" class="btn mini" data-sat="' + e(r.satuan) + '">Tetapkan satuan baku</button>' : ''; } }] }).set(d.satuan);
    w.addEventListener('click', function (ev) { var b = ev.target.closest('[data-sat]'); if (!b) return; UI.tanya({ judul: 'Satuan baku untuk "' + b.dataset.sat + '"', label: 'Satuan baku (mis. pcs, botol, L)', ok: 'Simpan aturan' }).then(function (v) { if (v) T('aturan.simpan', { jenis: 'satuan', pola: b.dataset.sat.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), nilai: v, keterangan: 'Dari Validasi Data' }).then(function () { UI.toast('Aturan satuan disimpan.', 'ok'); segar(); }, UI.galat); }); });
  }
  function tabGedung(w, d) {
    w.innerHTML = '<div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.g; }, kolom: [{ label: 'Gedung', render: function (r) { return '<b>' + e(r.g === '(belum)' ? 'Belum teridentifikasi' : F.gL(r.g)) + '</b>'; } }, { label: 'Transaksi', n: 1, k: 'n' }, { label: 'Bermasalah', n: 1, k: 'masalah' }, { label: 'Penting', n: 1, render: function (r) { return r.penting ? '<b style="color:#B42318">' + r.penting + '</b>' : '0'; } }, { label: 'Pengeluaran RM', n: 1, k: 'keluar' }, { label: 'Tertaut', n: 1, render: function (r) { return r.keluar ? Math.round(r.taut * 100 / r.keluar) + '%' : '—'; } }] }).set(d.perGedung);
  }
  function tabGProject(w, d) {
    var admin = UIX.admin();
    w.innerHTML = '<div class="banner info" style="margin-bottom:14px">' + I('info') + '<span class="tumbuh">Project tanpa gedung tidak dihitung terhadap stok mana pun ("data belum lengkap").</span></div><div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, kolom: [{ label: 'Project', render: function (r) { return '<a href="#/project/' + e(r.id) + '"><b>' + e(r.nama) + '</b></a>'; } }, { label: 'Gedung', render: function (r) { return r.g ? e(F.gL(r.g)) : '<span class="pil kecil bahaya">Data belum lengkap</span>'; } }, { label: 'Status', k: 'status' }, { label: 'Sumber', k: 'sumber' }, { label: 'Aksi', render: function (r) { return admin ? '<select class="inp" data-gp="' + e(r.id) + '" style="height:32px;width:auto"><option value="">— Ubah gedung —</option>' + UIX.opsiGedung('') + '</select>' : ''; } }] }).set(d.gedungProject);
    w.addEventListener('change', function (ev) { var s = ev.target.closest('[data-gp]'); if (!s || !s.value) return; T('project.ubah', { id: s.dataset.gp, gedung: s.value, alasan: 'Validasi Data → Gedung project' }).then(function () { UI.toast('Gedung project diperbarui.', 'ok'); segar(); }, UI.galat); });
  }
  function tabRekon(w, d) {
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h2>Log sinkron terakhir</h2><p>Baru, berubah, hilang, dan kembali per sumber</p></div><a class="btn kecil" href="#/koneksi">' + I('refresh-cw') + 'Koneksi & Sinkron</a></div><div data-tb1></div></div><div class="kartu jeda"><div class="kartu-kepala"><div><h2>Baris hilang dari spreadsheet</h2><p>Ditandai, tidak dihapus. Tidak ikut perhitungan sampai muncul kembali.</p></div></div><div data-tb2></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb1]'), { kunci: function (r) { return r.id; }, per: 12, kolom: [{ label: 'Waktu', render: function (r) { return F.waktu(r.waktu); } }, { label: 'Sumber', k: 'sumber' }, { label: 'Dibaca', n: 1, k: 'baris_dibaca' }, { label: 'Baru', n: 1, k: 'baru' }, { label: 'Berubah', n: 1, k: 'berubah' }, { label: 'Hilang', n: 1, k: 'hilang' }, { label: 'Kembali', n: 1, k: 'kembali' }, { label: 'Status', render: function (r) { return '<span class="pil kecil ' + (r.status === 'ok' ? 'ok' : r.status === 'gagal' ? 'bahaya' : 'abu') + '">' + e(r.status) + '</span>'; } }] }).set(d.rekon.log);
    new UIX.Tabel(w.querySelector('[data-tb2]'), { kunci: function (r) { return r.k; }, per: 12, kosong: 'Tidak ada baris hilang', kosongIkon: 'circle-check', klik: function (r) { W.HAL.detailTrx(r.k); }, kolom: [{ label: 'Kunci', render: function (r) { return '<span class="mono">' + e(r.k) + '</span>'; } }, { label: 'Tanggal', render: function (r) { return F.tgl(r.tg); } }, { label: 'Barang', render: function (r) { return e(r.nm); } }, { label: 'Jumlah', n: 1, render: function (r) { return F.q(r.q, r.sat); } }] }).set(d.rekon.hilang);
  }
  function tabDiterima(w, d) {
    var tulis = UIX.bolehTulis();
    w.innerHTML = '<div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.k; }, kosong: 'Belum ada baris yang diterima apa adanya atau diabaikan', kolom: [{ label: 'Barang', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + e(r.k) + '</small>'; } }, { label: 'Tanggal', render: function (r) { return F.tgl(r.tg); } }, { label: 'Keputusan', render: function (r) { return r.sts === 'valid' ? '<span class="pil kecil ok">Diterima apa adanya</span>' : '<span class="pil kecil abu">Diabaikan</span>'; } }, { label: 'Aksi', render: function (r) { return tulis ? '<button type="button" class="btn mini" data-buka="' + e(r.k) + '">' + I('undo-2', 'kecil') + 'Buka kembali</button>' : ''; } }] }).set(d.diterima);
    w.addEventListener('click', function (ev) { var b = ev.target.closest('[data-buka]'); if (!b) return; UI.kerja(b, function () { return T('koreksi.status', { keys: [b.dataset.buka], status: 'buka' }); }).then(function () { UI.toast('Baris dibuka kembali.', 'ok'); segar(); }).catch(function () { }); });
  }

  /* ================= Kualitas Data ================= */
  MR.Router.daftar('kualitas', {
    judul: 'Kualitas Data', kerangka: 'dashboard',
    muat: function () { return [['kualitas.data', {}]]; },
    render: function (ctx) {
      return Q('kualitas.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var kodeArr = Object.keys(d.kode).sort(function (a, b) { return d.kode[b] - d.kode[a]; }), maxK = Math.max.apply(null, kodeArr.map(function (k) { return d.kode[k]; }).concat([1]));
        var lvW = { penting: '#DC2626', sedang: '#D97706', ringan: '#0E7490', info: '#94A3B8' };
        ctx.el.innerHTML = UIX.kepala({ remah: ['Area Kerja', 'Kualitas Data'], judul: 'Kualitas Data', sub: 'Ringkasan masalah per jenis dan sumber, penautan, konfirmasi email, dan kesegaran data.', pil: (d.lv.penting ? '<span class="pil bahaya">' + I('circle-x', 'kecil') + d.lv.penting + ' masalah penting</span>' : '<span class="pil ok">' + I('circle-check', 'kecil') + 'Masalah penting nol</span>') + (d.kembarLintas ? '<span class="pil bahaya">' + d.kembarLintas + ' kembar lintas jalur menunggu</span>' : ''), aksi: '<a class="btn primer" href="#/validasi">' + I('list-checks') + 'Buka Validasi Data</a>' }) +
          '<div class="grid g4 kpi-baris">' +
          '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Total masalah aktif</span><span class="kpi-ikon">' + I('triangle-alert') + '</span></div><div class="kpi-nilai">' + F.n(d.total) + '</div><div class="kpi-bawah"><span>Transaksi ' + d.sumber.transaksi + ' baris · IR ' + d.sumber.ir + ' · Jadwal ' + d.sumber.jadwal + '</span></div></div>' +
          '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Persentase tertaut</span><span class="kpi-ikon teal">' + I('link') + '</span></div><div class="kpi-nilai">' + F.n(d.taut.persen, 1) + '%</div><div class="kpi-bawah"><span>' + F.n(d.taut.tertaut) + ' / ' + F.n(d.taut.total) + ' pengeluaran</span>' + G.spark(d.harian.map(function (h) { return h.n ? h.taut / h.n * 100 : 0; }), 'var(--seri-1)') + '</div></div>' +
          '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Masalah penting</span><span class="kpi-ikon ' + (d.lv.penting ? 'merah' : 'hijau') + '">' + I('shield-check') + '</span></div><div class="kpi-nilai' + (d.lv.penting ? ' merah' : '') + '">' + d.lv.penting + '</div><div class="kpi-bawah"><span>Target go-live: nol</span></div></div>' +
          '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Kelengkapan master</span><span class="kpi-ikon teal">' + I('database') + '</span></div><div class="kpi-nilai">' + (d.kelengkapanMaster === null ? '—' : F.n(d.kelengkapanMaster, 1) + '%') + '</div><div class="kpi-bawah"><span>' + F.n(d.nKodeMaster) + ' / ' + F.n(d.nKode) + ' baris berkode ada di master</span></div></div></div>' +
          '<div class="grid g2 jeda"><div class="kartu"><div class="kartu-kepala"><div><h2>Masalah per jenis</h2><p>Jumlah baris transaksi terbuka per jenis masalah</p></div></div><div class="kartu-isi">' + (kodeArr.length ? kodeArr.map(function (k) { var lv = UIX.MSLV[k]; return '<div style="margin-bottom:10px" data-tt="' + e('<b>' + UIX.MS[k] + '</b>: ' + d.kode[k] + ' baris (' + lv + ')') + '"><div class="baris-f" style="justify-content:space-between;font-size:13px"><span>' + e(UIX.MS[k]) + '</span><b class="angka">' + d.kode[k] + '</b></div><div class="tumpuk-bar" style="height:8px;margin-top:4px;background:var(--isian)"><i style="flex:none;width:' + Math.max(2, d.kode[k] / maxK * 100) + '%;background:' + lvW[lv] + '"></i></div></div>'; }).join('') : UI.kosong('Tidak ada masalah', '', '', 'circle-check')) + '<div class="legenda">' + Object.keys(lvW).map(function (k) { return '<span><i style="background:' + lvW[k] + '"></i>' + k.charAt(0).toUpperCase() + k.slice(1) + '</span>'; }).join('') + '</div></div></div>' +
          '<div class="kartu"><div class="kartu-kepala"><div><h2>Kepadatan masalah data</h2><p>Baris bermasalah per tanggal transaksi, 28 hari terakhir</p></div></div><div class="kartu-isi">' + G.heat([{ nama: 'Penting', hari: obj(d.heat, 'penting') }, { nama: 'Sedang', hari: obj(d.heat, 'sedang') }, { nama: 'Ringan', hari: obj(d.heat, 'ringan') }], d.heat.map(function (h) { return h.tg; })) + '</div></div></div>' +
          '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Konfirmasi email pengeluaran</h2><p>KONFIRMASI EMAIL: approved & OK = terkonfirmasi, kosong = belum, not approved = tidak disetujui</p></div><span class="redup kecil-t">Total ' + F.n(d.konfirmasi.ya + d.konfirmasi.belum + d.konfirmasi.tidak + d.konfirmasi.lain) + '</span></div><div class="kartu-isi">' +
          [['Terkonfirmasi', d.konfirmasi.ya, 'ok', 'circle-check', 'approved ' + d.konfirmasi.approved + ' · OK ' + d.konfirmasi.ok], ['Belum terkonfirmasi', d.konfirmasi.belum, 'warn', 'clock', 'kolom kosong'], ['Tidak disetujui', d.konfirmasi.tidak, 'bahaya', 'circle-x', 'not approved']].map(function (x) { return '<div class="baris-info"><span class="baris-f">' + I(x[3]) + '<b style="color:var(--tinta)">' + x[0] + '</b><small class="redup">' + x[4] + '</small></span><span class="pil kecil ' + x[2] + '">' + F.n(x[1]) + '</span></div>'; }).join('') +
          (d.tidakDisetujui.length ? '<p class="kecil-t jeda-k"><b>Tidak disetujui:</b> ' + d.tidakDisetujui.map(function (t) { return '<button type="button" class="tautan-btn" data-dk="' + e(t.k) + '">' + e(t.nm) + ' (' + F.tglP(t.tg) + ')</button>'; }).join(', ') + '</p>' : '') + '</div></div>' +
          '<div class="grid g3 jeda"><div class="kartu"><div class="kartu-kepala"><h2>Project tanpa RawMat</h2><span class="pil kecil ' + (d.tanpaRM.length ? 'warn' : 'ok') + '">' + d.tanpaRM.length + '</span></div><div class="kartu-isi">' + (d.tanpaRM.length ? d.tanpaRM.map(function (p) { return '<div class="baris-info"><a href="#/project/' + e(p.id) + '">' + e(p.nama) + '</a><span>' + e(p.g) + '</span></div>'; }).join('') : '<p class="redup">Semua project aktif punya kebutuhan RawMat.</p>') + '</div></div>' +
          '<div class="kartu"><div class="kartu-kepala"><h2>Tanggal data terakhir</h2></div><div class="kartu-isi">' + [['Keluar', d.terakhir.keluar], ['Masuk', d.terakhir.masuk], ['Item Request', d.terakhir.ir], ['Jadwal (sinkron)', d.terakhir.jadwal]].map(function (x) { return '<div class="baris-info"><span>' + x[0] + '</span><b>' + (x[1] ? F.tgl(x[1]) : '—') + '</b></div>'; }).join('') + (d.masukTertinggal ? '<div class="banner warn jeda-k" style="font-size:12.5px">' + I('triangle-alert') + '<span class="tumbuh">' + e(d.masukTertinggal.teks) + '</span></div>' : '') + '</div></div>' +
          '<div class="kartu"><div class="kartu-kepala"><h2>Masalah jadwal</h2><span class="pil kecil ' + (d.masalahJadwal.length ? 'bahaya' : 'ok') + '">' + d.masalahJadwal.length + '</span></div><div class="kartu-isi">' + (d.masalahJadwal.length ? d.masalahJadwal.slice(0, 8).map(function (m) { return '<div class="baris-info"><span>' + e(m.jenis) + '<br><small class="redup">' + e(m.nama) + '</small></span><b class="kecil-t" style="max-width:55%">' + e(m.detail) + '</b></div>'; }).join('') : '<p class="redup">Tidak ada masalah jadwal.</p>') + '<a class="tautan-btn jeda-k" href="#/jadwal">Perbaiki di Jadwal Produksi ' + I('arrow-right', 'kecil') + '</a></div></div></div>' +
          '<div class="grid g2 jeda"><div class="kartu"><div class="kartu-kepala"><div><h2>Item Request & Grant</h2><p>Anomali di sheet sumber</p></div></div><div class="kartu-isi">' + [['Item Request tanpa Status', d.ir.tanpaStatus], ['Tanggal tak masuk akal (mis. 11-06-1016)', d.ir.tglJanggal], ['Penerimaan sebelum pengajuan', d.ir.terimaSebelum], ['In Review/Hold > 60 hari', d.ir.menunggu], ['Grant: tanggal janggal/ambigu', d.grant]].map(function (x) { return '<div class="baris-info"><span>' + x[0] + '</span><b>' + F.n(x[1]) + '</b></div>'; }).join('') + '</div></div>' +
          '<div class="kartu"><div class="kartu-kepala"><div><h2>Penautan per hari</h2><p>Pengeluaran per hari (14 hari terakhir yang ada transaksi)</p></div><div class="legenda"><span><i style="background:var(--seri-1)"></i>Tertaut</span><span><i style="background:var(--seri-2)"></i>Belum tertaut</span></div></div><div class="kartu-isi"><div data-g="taut"></div></div></div></div>';
        ctx.on('click', '[data-dk]', function (t) { W.HAL.detailTrx(t.dataset.dk); });
        ctx.grafik(function () { var el = ctx.el.querySelector('[data-g=taut]'); if (el) G.batang(el, d.harian.filter(function (h) { return h.n; }).slice(-14).map(function (h) { return { nama: F.tglP(h.tg), S: h.taut, B: h.n, tt: '<b>' + F.tgl(h.tg) + '</b><br>Tertaut ' + h.taut + ' dari ' + h.n + ' pengeluaran' }; }), { tinggi: 200, label: 'Pengeluaran tertaut per hari' }); });
      });
    }
  });
  function obj(arr, f) { var o = {}; arr.forEach(function (h) { o[h.tg] = h[f]; }); return o; }
})(window, document);
