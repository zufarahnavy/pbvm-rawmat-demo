/* Transaksi & Tracing (FR-17) · Input Transaksi (FR-18) · panel detail transaksi */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F;
  var KOL_K = { tanggal: 'Tanggal', jumlah: 'Jumlah', gedung: 'Gedung', kode: 'Kode barang', satuan: 'Satuan', arr: 'ARR/lot', gedung_tujuan: 'Gedung tujuan' };

  /* ---------- Panel detail (dipakai banyak halaman) ---------- */
  function detailTrx(k) {
    var m = UI.laci({ judul: 'Detail Transaksi', sub: e(k), isi: MR.htmlPemuat('Memuat detail…'), kaki: '<button type="button" class="btn" data-tutup>Tutup</button>' });
    Q('trx.detail', { k: k }).then(function (t) {
      if (m.tertutup) return;
      var kor = t.koreksi || {}, asli = t.asli || {};
      var baris = [['Barang', t.nm, t.nm], ['Kode', asli.kode !== undefined ? asli.kode : t.kd, t.kd, 'kode'], ['Tanggal', t.tgT || '—', F.tgl(t.tg), 'tanggal'], ['Jumlah', t.qT || '—', F.q(t.q, t.sat), 'jumlah'], ['Satuan', t.satAsli || '—', t.sat, 'satuan'], ['Gedung', asli.gedung ? F.gL(asli.gedung) : (t.sb === 'A' ? F.gL(t.g) : '—'), F.gL(t.g), 'gedung'], ['ARR/lot', asli.arr !== undefined ? asli.arr : t.lot, t.lot, 'arr'], ['Project', '', t.pid ? F.pN(t.pid) + (t.po ? ' · ' + t.po : '') : '—']];
      var html = '<div class="baris-f bungkus" style="gap:6px;margin-bottom:14px">' + UIX.jenis(t.j) + (t.lv ? UIX.tingkat(t.lv) : '<span class="pil kecil ok">' + I('circle-check') + 'Tanpa masalah</span>') + '<span class="pil kecil abu">' + I(t.sb === 'A' ? 'layers' : 'file-spreadsheet') + 'Sumber: ' + (t.sb === 'A' ? 'Aplikasi' : 'Spreadsheet') + '</span>' + UIX.taut(t.st) + (t.batal ? '<span class="pil kecil bahaya">Dibatalkan</span>' : '') + (t.hil ? '<span class="pil kecil abu">Hilang dari sheet</span>' : '') + (t.sts ? '<span class="pil kecil info">' + (t.sts === 'valid' ? 'Diterima apa adanya' : 'Diabaikan') + '</span>' : '') + '</div>' +
        '<div class="kartu" style="overflow:hidden"><table class="tabel"><thead><tr><th>Kolom</th><th>Nilai asli</th><th>Dipakai (setelah koreksi)</th></tr></thead><tbody>' + baris.map(function (r) { var dk = r[3] && kor[r[3]]; return '<tr><td class="redup">' + r[0] + '</td><td>' + e(r[1] === undefined || r[1] === '' ? '—' : r[1]) + '</td><td' + (dk ? ' style="background:var(--merek-lembut)"' : '') + '><b>' + e(r[2] || '—') + '</b>' + (dk ? '<small>Dikoreksi ' + e(dk.oleh) + ' · ' + F.waktu(dk.waktu) + (dk.alasan ? ' · ' + e(dk.alasan) : '') + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        (t.masalah && t.masalah.length ? '<h3 class="jeda" style="margin-bottom:8px">Masalah data</h3>' + t.masalah.map(function (x) { return '<div class="baris-f" style="margin-bottom:6px;align-items:flex-start">' + UIX.tingkat(x.lv) + '<span class="kecil-t"><b>' + e(x.label) + '</b> — ' + e(x.d) + '</span></div>'; }).join('') : '') +
        (t.kembar ? '<div class="banner warn jeda-k">' + I('git-merge') + '<span class="tumbuh">' + (t.kembar.lintas ? 'Kembar lintas jalur' : 'Kemungkinan kembar') + ' dengan: ' + t.kembar.dengan.map(function (x) { return '<button type="button" class="tautan-btn" data-k="' + e(x) + '">' + e(x) + '</button>'; }).join(', ') + '</span></div>' : '') +
        '<h3 class="jeda" style="margin-bottom:8px">Catatan tracing</h3><div class="kartu pad" style="background:var(--kartu-2)">' + [['Lokasi', t.lok], ['Letak rak', t.rak], ['No. GIN', t.gin], ['Keterangan / keperluan', t.ket], ['Konfirmasi email', t.ke], ['Kolom O (tambahan)', t.tamb], ['Kolom P (lokasi rinci)', t.rinci], ['Item group · Movement', [t.ig, t.mv].filter(Boolean).join(' · ')], ['Nomor / baris sheet', t.no], ['Label bulan', t.bln], ['Dasar tautan', t.dasar ? t.dasar + (t.tautOleh ? ' · ' + t.tautOleh + ' ' + F.waktu(t.tautWaktu) : '') : (t.sar ? 'Saran: ' + F.pN(t.sar[0]) + ' (' + t.sar[2] + ')' : '')], ['Dicatat', t.oleh ? t.oleh + ' · ' + F.waktu(t.waktu) : ''], ['Alasan batal', t.alasanBatal]].filter(function (x) { return x[1]; }).map(function (x) { return '<div class="baris-info"><span>' + x[0] + '</span><b style="max-width:60%;word-break:break-word">' + e(x[1]) + '</b></div>'; }).join('') + '</div>';
      m.isi.innerHTML = html;
      m.kaki.innerHTML = (App.boleh('validasi') && t.sb === 'S' ? '<a class="btn hantu" href="#/validasi?k=' + encodeURIComponent(t.k) + '" data-tutup style="color:var(--merek-tua)">Buka di Validasi Data ' + I('arrow-right', 'kecil') + '</a>' : '') + '<span class="tumbuh"></span>' + (UIX.bolehTulis() && t.sb === 'A' && !t.batal && t.j !== 'penyesuaian_opname' ? '<button type="button" class="btn bahaya" data-batal>' + I('ban') + 'Batalkan</button>' : '') + '<button type="button" class="btn" data-tutup>Tutup</button>';
      m.on('click', '[data-k]', function (b) { m.tutup(); setTimeout(function () { detailTrx(b.dataset.k); }, 320); });
      var bb = m.el.querySelector('[data-batal]'); if (bb) bb.onclick = function () { UI.tanya({ judul: 'Batalkan transaksi?', sub: 'Status menjadi dibatalkan (tidak dihapus) dan tercatat di Riwayat.', label: 'Alasan', ok: 'Batalkan', bahaya: true }).then(function (a) { if (a) UI.kerja(bb, function () { return T('trx.batal', { k: t.k, alasan: a }, { sesudah: [['auth.boot', {}]] }); }).then(function () { m.tutup(); UI.toast('Transaksi dibatalkan.', 'ok'); MR.Router.muatUlang(); }).catch(function () { }); }); };
    }).catch(function (er) { m.isi.innerHTML = UI.kosong('Gagal memuat', er.message, '', 'circle-alert'); });
  }
  W.HAL = W.HAL || {}; W.HAL.detailTrx = detailTrx;

  /* ---------- Transaksi & Tracing ---------- */
  MR.Router.daftar('transaksi', {
    judul: 'Transaksi & Tracing', kerangka: 'tabel',
    muat: function () { return [['trx.list', {}]]; },
    render: function (ctx) {
      var st = ctx.st; if (ctx.q.project) st.project = ctx.q.project;
      return Q('trx.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var all = d.trx;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Area Kerja', 'Transaksi & Tracing'], judul: 'Transaksi & Tracing', sub: 'Semua transaksi dari spreadsheet dan aplikasi setelah koreksi. Telusuri per material, ARR, lot, lokasi, dan rak.', pil: App.pilStatus() }) +
          '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Kode, barang, ARR, lot, lokasi, rak… (tekan /)" value="' + e(st.q || '') + '"></div>' +
          '<select class="inp" data-ff="g" aria-label="Gedung">' + UIX.opsiGedung(st.g, 'Gedung: Semua') + '<option value="-"' + (st.g === '-' ? ' selected' : '') + '>Gedung belum teridentifikasi</option></select>' +
          '<select class="inp" data-ff="project" aria-label="Project"><option value="">Project: Semua</option><option value="-"' + (st.project === '-' ? ' selected' : '') + '>Belum tertaut</option>' + UIX.opsiProject(st.project, '', '', true).replace('<option value="">', '<option value="" hidden>') + '</select>' +
          '<select class="inp" data-ff="j" aria-label="Jenis"><option value="">Jenis: Semua</option>' + [['masuk', 'Masuk'], ['keluar', 'Keluar'], ['transfer', 'Transfer'], ['penyesuaian_opname', 'Penyesuaian opname']].map(function (x) { return '<option value="' + x[0] + '"' + (st.j === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
          '<select class="inp" data-ff="sb" aria-label="Sumber input"><option value="">Sumber: Semua</option><option value="S"' + (st.sb === 'S' ? ' selected' : '') + '>Spreadsheet</option><option value="A"' + (st.sb === 'A' ? ' selected' : '') + '>Aplikasi</option></select>' +
          '<select class="inp" data-ff="kat" aria-label="Kategori"><option value="">RM & Medium</option><option value="RM"' + (st.kat === 'RM' ? ' selected' : '') + '>RawMat</option><option value="Medium"' + (st.kat === 'Medium' ? ' selected' : '') + '>Medium</option></select>' +
          '<input type="date" class="inp" data-ff="dari" value="' + e(st.dari || '') + '" aria-label="Dari tanggal" title="Dari tanggal"><input type="date" class="inp" data-ff="sampai" value="' + e(st.sampai || '') + '" aria-label="Sampai tanggal" title="Sampai tanggal">' +
          '<label class="sakelar kecil-t"><input type="checkbox" data-ff="ms"' + (st.ms ? ' checked' : '') + '><i></i>Hanya bermasalah</label></div><div data-tb></div></div>';
        var tb = new UIX.Tabel(ctx.el.querySelector('[data-tb]'), {
          ekspor: { judul: 'Transaksi', tegak: false }, kunci: function (r) { return r.k; }, per: 25, kosong: 'Tidak ada transaksi', klik: function (r) { detailTrx(r.k); }, kelasBaris: function (r) { return r.lv === 'penting' ? 'sorot' : ''; },
          kolom: [
            { label: 'Tanggal', render: function (r) { return r.tg ? (r.kor.indexOf('tanggal') > -1 ? '<span class="dikoreksi">' + F.tgl(r.tg) + '</span>' : F.tgl(r.tg)) : '<span style="color:#B42318">' + e(r.tgT || 'kosong') + '</span>'; } },
            { label: 'Jenis', render: function (r) { return UIX.jenis(r.j) + (r.batal ? ' <span class="pil kecil bahaya">batal</span>' : ''); } },
            { label: 'Barang', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + (r.kor.indexOf('kode') > -1 ? '<span class="dikoreksi">' + e(r.kd) + '</span>' : e(r.kd || '—')) + '</small>'; } },
            { label: 'Jumlah', n: 1, render: function (r) { return (r.kor.indexOf('jumlah') > -1 ? '<span class="dikoreksi">' + F.n(r.q) + '</span>' : F.n(r.q)) + ' <small style="display:inline">' + e(r.sat || '') + '</small>'; } },
            { label: 'Gedung', render: function (r) { return r.g ? e(F.gL(r.g)) + (r.gt ? ' → ' + e(F.gL(r.gt)) : '') : '<span style="color:#B42318">belum</span>'; } },
            { label: 'ARR / GIN', render: function (r) { return '<small class="mono" style="margin:0">' + e(r.lot || '—') + '</small><small class="mono">' + e(r.gin || '') + '</small>'; } },
            { label: 'Lokasi', render: function (r) { return e(r.lok || '—') + (r.rak ? '<small>Rak ' + e(r.rak) + '</small>' : ''); } },
            { label: 'Project', render: function (r) { return r.pid ? e(F.pN(r.pid)) + (r.st === 'dikonfirmasi' ? '' : '') : (r.j === 'keluar' && r.kat === 'RM' ? UIX.taut(r.st) : '<span class="redup">—</span>'); } },
            { label: 'Masalah', render: function (r) { return r.ms.length ? UIX.tingkat(r.lv) + '<small>' + r.ms.slice(0, 2).map(function (c) { return UIX.MS[c]; }).join(', ') + (r.ms.length > 2 ? ' +' + (r.ms.length - 2) : '') + '</small>' : (r.km ? '<span class="pil kecil warn">kembar</span>' : ''); } },
            { label: 'Sumber', render: function (r) { return '<span class="tag">' + (r.sb === 'A' ? 'Aplikasi' : 'Sheet') + '</span>'; } }
          ]
        });
        var inp = ctx.el.querySelector('[data-f=q]');
        function saring() {
          st.q = inp.value; var q = inp.value.trim().toLowerCase();
          var r = all.filter(function (t) {
            if (st.g === '-' ? t.g : (st.g && t.g !== st.g && t.gt !== st.g)) return false;
            if (st.project === '-' ? (t.pid || t.j !== 'keluar' || t.kat !== 'RM') : (st.project && t.pid !== st.project)) return false;
            if (st.j && t.j !== st.j) return false; if (st.sb && t.sb !== st.sb) return false; if (st.kat && t.kat !== st.kat) return false;
            if (st.dari && (!t.tg || t.tg < st.dari)) return false; if (st.sampai && (!t.tg || t.tg > st.sampai)) return false;
            if (st.ms && !t.ms.length) return false;
            return !q || (t.kd + ' ' + t.nm + ' ' + t.lot + ' ' + t.gin + ' ' + t.lok + ' ' + t.rak + ' ' + t.k + ' ' + t.ket + ' ' + t.no).toLowerCase().indexOf(q) > -1;
          }).sort(function (a, b) { return (b.tg || '0').localeCompare(a.tg || '0') || b.k.localeCompare(a.k); });
          tb.set(r);
        }
        inp.addEventListener('input', MR.U.debounce(saring, 60));
        ctx.el.querySelectorAll('[data-ff]').forEach(function (x) { x.onchange = function () { st[x.dataset.ff] = x.type === 'checkbox' ? x.checked : x.value; tb.hal = 1; saring(); }; });
        saring();
      });
    }
  });

  /* ---------- Input Transaksi ---------- */
  MR.Router.daftar('input', {
    judul: 'Input Transaksi', kerangka: 'tabel',
    muat: function () { return [['trx.list', {}]]; },
    render: function (ctx) {
      var st = ctx.st, b = Sesi.boot || {}, set = b.setting || {};
      st.v = st.v || { jenis: ctx.q.jenis || 'keluar', gedung: '', tanggal: F.hariIni(), project_id: '' };
      if (ctx.q.jenis && st._qj !== ctx.q.jenis) { st.v.jenis = ctx.q.jenis; st._qj = ctx.q.jenis; }
      return Q('trx.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var mat = ((b.ref || {}).material || []).filter(function (m) { return m.aktif; }), v = st.v;
        var nonaktif = set.input_aplikasi === 'nonaktif';
        var terbaru = d.trx.filter(function (t) { return t.sb === 'A'; }).sort(function (a, c) { return c.k.localeCompare(a.k); }).slice(0, 8);
        ctx.el.innerHTML = UIX.kepala({ remah: ['Area Kerja', 'Input Transaksi'], judul: 'Input Transaksi', sub: set.mode === 'golive' ? 'Mode go-live: aplikasi satu-satunya jalur input.' : 'Masa trial dua jalur: catat di spreadsheet ATAU di sini — satu transaksi cukup di satu jalur.' }) +
          (nonaktif ? '<div class="banner warn" style="margin-bottom:16px">' + I('lock') + '<span class="tumbuh">Input Transaksi di aplikasi sedang dinonaktifkan Admin (Koneksi & Sinkron).</span></div>' : '') +
          '<div class="grid g-2-1"><form class="kartu pad" novalidate data-form><div class="baris-f" style="justify-content:space-between;margin-bottom:16px;flex-wrap:wrap"><div class="segmen" role="radiogroup" aria-label="Jenis transaksi">' + [['keluar', 'Keluar'], ['masuk', 'Masuk'], ['transfer', 'Transfer']].map(function (x) { return '<button type="button" role="radio" aria-checked="' + (v.jenis === x[0]) + '" data-a="jenis" data-j="' + x[0] + '" class="' + (v.jenis === x[0] ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><span class="redup kecil-t">Kolom bertanda * wajib</span></div>' +
          '<div data-serupa></div><div class="form">' +
          '<div class="fld l3" data-k="gedung"><label>' + (v.jenis === 'transfer' ? 'Gedung asal' : 'Gedung') + ' <span class="wajib">*</span></label><select class="inp" name="gedung"><option value="">Pilih gedung…</option>' + UIX.opsiGedung(v.gedung, '', true).replace('<option value=""></option>', '') + '</select><span class="galat"></span></div>' +
          (v.jenis === 'transfer' ? '<div class="fld l3" data-k="gedung_tujuan"><label>Gedung tujuan <span class="wajib">*</span></label><select class="inp" name="gedung_tujuan"><option value="">Pilih gedung tujuan…</option>' + UIX.opsiGedung(v.gedung_tujuan || '') + '</select><span class="galat"></span><span class="bantu">Tujuan gedung luar hanya mengurangi stok asal.</span></div>' : '<div class="fld l3" data-k="tanggal"><label>Tanggal <span class="wajib">*</span></label><input type="date" class="inp" name="tanggal" value="' + e(v.tanggal) + '" max="' + F.hariIni() + '"><span class="galat"></span></div>') +
          (v.jenis === 'transfer' ? '<div class="fld l3" data-k="tanggal"><label>Tanggal <span class="wajib">*</span></label><input type="date" class="inp" name="tanggal" value="' + e(v.tanggal) + '" max="' + F.hariIni() + '"><span class="galat"></span></div>' : '') +
          '<div class="fld ' + (v.jenis === 'transfer' ? 'l3' : 'l4') + '" data-k="kode"><label>Kode barang <span class="wajib">*</span></label><input class="inp" name="kode" list="dl-mat" autocomplete="off" placeholder="Ketik kode atau nama material" data-kunci-kode><datalist id="dl-mat">' + mat.map(function (m) { return '<option value="' + e(m.kd) + '">' + e(m.nm) + '</option>'; }).join('') + '</datalist><span class="galat"></span><span class="bantu" data-namamat>Kode harus ada di master material. Material baru ditambahkan di Material & Stok.</span></div>' +
          '<div class="fld l2" data-k="jumlah"><label>Jumlah <span class="wajib">*</span> <span class="redup" data-sat></span></label><input class="inp angka" name="jumlah" inputmode="decimal" placeholder="0"><span class="galat"></span></div>' +
          '<div class="fld l3" data-k="arr"><label>ARR / No. GIN <span class="wajib">*</span></label><input class="inp" name="arr" autocomplete="off" placeholder="ARR-26-… atau GIN/26/…"><span class="galat"></span></div>' +
          '<div class="fld l2" data-k="lokasi"><label>Lokasi <span class="wajib">*</span></label><input class="inp" name="lokasi" value="' + e(v.lokasi || '') + '" placeholder="Coldroom P-311" list="dl-lok"><datalist id="dl-lok"><option>Coldroom P-311</option><option>Koridor Utara P-311</option><option>Gudang P-310</option></datalist><span class="galat"></span></div>' +
          '<div class="fld l1" style="grid-column:span 1" data-k="rak"><label>Rak</label><input class="inp" name="rak" value="' + e(v.rak || '') + '"></div>' +
          '<div class="fld l3" data-k="project_id"><label>Project ' + (v.jenis === 'keluar' ? '<span class="wajib">*</span>' : '(opsional)') + '</label><select class="inp" name="project_id"><option value="">' + (v.jenis === 'keluar' ? 'Pilih project…' : '— Tanpa project —') + '</option>' + UIX.opsiProject(v.project_id) + '</select><span class="galat"></span></div>' +
          '<div class="fld l3"><label>Production Order (opsional)</label><select class="inp" name="po_label">' + UIX.opsiPO(v.project_id, v.po_label) + '</select></div>' +
          '<div class="fld"><label>Keperluan (tahap & batch, teks bebas)</label><input class="inp" name="keperluan" value="' + e(v.keperluan || '') + '" placeholder="mis. P3 nPSH-B0226 GC"></div></div>' +
          '<div class="baris-f bungkus jeda" style="justify-content:flex-end;gap:8px"><button type="button" class="btn" data-simpan="lagi"' + (nonaktif ? ' disabled' : '') + '>' + I('plus') + 'Simpan & tambah lagi</button><button type="submit" class="btn primer" data-simpan="1"' + (nonaktif ? ' disabled' : '') + '>' + I('save') + 'Simpan</button></div></form>' +
          '<div class="kartu"><div class="kartu-kepala"><div><h2>Input terbaru (aplikasi)</h2><p>Klik untuk detail</p></div></div><div class="kartu-isi">' + (terbaru.length ? terbaru.map(function (t) { return '<div class="baris-info item-klik" data-dk="' + e(t.k) + '" style="cursor:pointer"><span>' + UIX.jenis(t.j) + ' ' + F.tglP(t.tg) + '<br><small class="mono">' + e(t.k) + '</small></span><b>' + e(t.nm) + '<br><small class="redup">' + F.q(t.q, t.sat) + ' · ' + e(F.gL(t.g)) + (t.batal ? ' · batal' : '') + '</small></b></div>'; }).join('') : '<p class="redup">Belum ada transaksi dari aplikasi.</p>') + '</div></div></div>';
        var f = ctx.el.querySelector('[data-form]');
        function info() { var kd = f.kode.value.trim(), m = mat.filter(function (x) { return x.kd === kd; })[0]; ctx.el.querySelector('[data-namamat]').textContent = m ? m.nm + ' · satuan ' + m.sat : 'Kode harus ada di master material. Material baru ditambahkan di Material & Stok.'; ctx.el.querySelector('[data-sat]').textContent = m ? '(' + m.sat + ')' : ''; }
        f.kode.addEventListener('input', info); f.kode.addEventListener('change', info);
        f.project_id.onchange = function () { v.project_id = f.project_id.value; f.po_label.innerHTML = UIX.opsiPO(v.project_id, ''); };
        function ambil() { ['gedung', 'tanggal', 'project_id', 'po_label', 'lokasi', 'rak', 'keperluan', 'gedung_tujuan'].forEach(function (k) { if (f[k]) v[k] = f[k].value; }); }
        function kirim(lagi, lanjut, btn) {
          ambil(); var kd = f.kode.value.trim(), m = mat.filter(function (x) { return x.kd === kd || (x.nm && x.nm.toLowerCase() === kd.toLowerCase()); })[0];
          var p = { jenis: v.jenis, gedung: v.gedung, gedung_tujuan: v.gedung_tujuan, tanggal: v.tanggal, kode: m ? m.kd : kd, jumlah: F.baca(f.jumlah.value), arr: f.arr.value, lokasi: v.lokasi, rak: v.rak, project_id: v.project_id, po_label: v.po_label, keperluan: v.keperluan, lanjut: !!lanjut };
          var wSerupa = ctx.el.querySelector('[data-serupa]');
          UI.kerja(btn, function () { return T('trx.simpan', p, { sesudah: [['auth.boot', {}], ['trx.list', {}]] }); }, { form: f, diam: true }).then(function (r) {
            wSerupa.innerHTML = ''; UI.toast('Transaksi tersimpan (' + r.tx_key + ').', 'ok', { aksi: { label: 'Lihat', fn: function () { detailTrx(r.tx_key); } } });
            if (lagi) { f.kode.value = ''; f.jumlah.value = ''; f.arr.value = ''; info(); MR.Router.muatUlang(); setTimeout(function () { var k = D.querySelector('[data-kunci-kode]'); if (k) k.focus(); }, 350); }
            else { st.v = { jenis: v.jenis, gedung: v.gedung, tanggal: v.tanggal, project_id: v.project_id }; MR.Router.muatUlang(); }
          }).catch(function (er) {
            if (er.code === 'SERUPA') {
              var s = (er.extra && er.extra.serupa) || [];
              wSerupa.innerHTML = '<div class="banner warn" style="margin-bottom:16px;align-items:flex-start">' + I('triangle-alert') + '<div class="tumbuh"><b>Sudah ada baris serupa di spreadsheet</b><br>' + s.map(function (x) { return e(F.tgl(x.tg) + ' · ' + x.nm + ' · ' + F.n(x.q) + ' · ' + (x.lot || x.gin) + ' (' + x.k + ')'); }).join('<br>') + '<br><span class="kecil-t">Satu transaksi cukup dicatat di satu jalur. Bila ini transaksi berbeda, simpan tetap.</span><div class="baris-f jeda-k"><button type="button" class="btn kecil" data-batal-s>Batal</button><button type="button" class="btn primer kecil" data-tetap>Tetap simpan</button></div></div></div>';
              wSerupa.querySelector('[data-batal-s]').onclick = function () { wSerupa.innerHTML = ''; };
              wSerupa.querySelector('[data-tetap]').onclick = function () { kirim(lagi, true, this); };
              wSerupa.scrollIntoView({ block: 'center', behavior: 'smooth' });
            } else UI.galat(er);
          });
        }
        f.onsubmit = function (ev) { ev.preventDefault(); kirim(false, false, f.querySelector('[data-simpan="1"]')); };
        f.querySelector('[data-simpan=lagi]').onclick = function () { kirim(true, false, this); };
        ctx.on('click', '[data-dk]', function (t) { detailTrx(t.dataset.dk); });
        ctx.aksi({ jenis: function (t) { ambil(); v.jenis = t.dataset.j; ctx.segar(); } });
        ctx.nanti(function () { if (W.innerWidth > 860) { var k = D.querySelector('[data-kunci-kode]'); if (k && !v.gedung) f.gedung.focus(); else if (k) k.focus(); } });
      });
    }
  });
})(window, document);
