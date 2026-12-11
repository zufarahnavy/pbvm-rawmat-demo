/* Stok & Lokasi (FR-11) · Material & Stok (FR-09) · Saldo Cepat RawMat (FR-10) · impor Excel */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F;

  /* ---------- Impor Excel dengan pratinjau (dibaca di browser, dikirim per potongan) ---------- */
  function imporExcel(o) {
    var m = UI.modal({ judul: o.judul, lebar: true, sub: o.sub || 'Berkas dibaca di peramban; baris divalidasi server sebelum disimpan.', isi: '<div class="baris-f" style="justify-content:space-between;margin-bottom:12px"><span class="redup kecil-t">Kolom: ' + o.kolom.map(e).join(' · ') + '</span><button type="button" class="tautan-btn" data-templat>' + I('download', 'kecil') + 'Unduh templat</button></div><label class="unggah" data-zona><input type="file" accept=".xlsx,.xls,.csv" hidden data-file><div class="ik-kosong">' + I('file-spreadsheet') + '</div><b style="color:var(--tinta)">Seret & lepas berkas Excel di sini, atau <span style="color:var(--merek-tua)">pilih berkas</span></b><div class="kecil-t">Format .xlsx, .xls, .csv</div></label><div data-pratinjau class="jeda"></div>', kaki: '<button type="button" class="btn" data-tutup>Tutup</button><button type="button" class="btn primer" data-simpan disabled>' + I('save') + 'Simpan baris valid</button>' });
    var zona = m.el.querySelector('[data-zona]'), inp = m.el.querySelector('[data-file]'), pv = m.el.querySelector('[data-pratinjau]'), bs = m.el.querySelector('[data-simpan]'), valid = [];
    m.el.querySelector('[data-templat]').onclick = function () { var l = {}; l[o.templatNama || 'Templat'] = [o.kolom].concat(o.contoh || []); UIX.XL.unduh((o.berkas || 'templat') + '.xlsx', l).catch(UI.galat); };
    ['dragover', 'dragenter'].forEach(function (ev) { zona.addEventListener(ev, function (x) { x.preventDefault(); zona.classList.add('seret'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (x) { x.preventDefault(); zona.classList.remove('seret'); if (ev === 'drop' && x.dataTransfer.files[0]) proses(x.dataTransfer.files[0]); }); });
    inp.onchange = function () { if (inp.files[0]) proses(inp.files[0]); };
    function proses(file) {
      pv.innerHTML = MR.htmlPemuat('Membaca ' + file.name, 'Memvalidasi baris…');
      UIX.XL.baca(file).then(function (rows) {
        var data = UIX.XL.petakan(rows, o.peta).map(o.ubah || function (x) { return x; }).filter(function (r) { return Object.keys(r).some(function (k) { return r[k] !== '' && r[k] !== undefined; }); });
        if (!data.length) throw new Error('Tidak ada baris data. Pastikan judul kolom sama dengan templat.');
        if (data.length > 2000) throw new Error('Maksimal 2.000 baris per impor.');
        return T(o.aksi, Object.assign({ rows: data, dryRun: true }, o.extra || {}), { tanpaEpoch: true }).then(function (r) { return { r: r, data: data }; });
      }).then(function (x) {
        var r = x.r; valid = x.data.filter(function (row, i) { var l = r.laporan[i]; return l && l.status !== 'ditolak'; });
        pv.innerHTML = '<div class="baris-f bungkus" style="gap:8px;margin-bottom:10px"><span class="pil ok">' + I('circle-check', 'kecil') + (r.valid !== undefined ? r.valid : (r.baru + r.diperbarui)) + ' valid</span>' + (r.ditolak ? '<span class="pil bahaya">' + I('circle-x', 'kecil') + r.ditolak + ' ditolak</span>' : '') + '</div><div class="kartu" style="max-height:320px;overflow:auto"><table class="tabel"><thead><tr><th>Baris</th><th>Validasi</th><th>Kode / nama</th><th>Keterangan</th></tr></thead><tbody>' +
          r.laporan.map(function (l) { var okk = l.status !== 'ditolak'; return '<tr' + (okk ? '' : ' class="sorot"') + '><td>' + l.baris + '</td><td>' + (okk ? '<span class="pil kecil ok">' + I('circle-check') + (l.status === 'valid' ? 'Valid' : l.status) + '</span>' : '<span class="pil kecil bahaya">' + I('circle-x') + 'Ditolak</span>') + '</td><td class="mono">' + e(l.kode || '') + '</td><td class="kecil-t">' + e(l.pesan || (l.q !== undefined ? F.n(l.q) + ' · ' + F.gL(l.g) + ' · ' + F.tgl(l.tg) : '')) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        bs.disabled = !valid.length; bs.innerHTML = I('save') + 'Simpan ' + valid.length + ' baris valid';
      }).catch(function (er) { pv.innerHTML = '<div class="banner bahaya">' + I('circle-alert') + '<span class="tumbuh">' + e(er.message) + '</span></div>'; bs.disabled = true; });
    }
    bs.onclick = function () {
      if (!valid.length) return;
      var potong = [], i; for (i = 0; i < valid.length; i += 200) potong.push(valid.slice(i, i + 200));
      UI.kerja(bs, function () { return potong.reduce(function (p, c, idx) { return p.then(function (acc) { return T(o.aksi, Object.assign({ rows: c, dryRun: false }, o.extra || {}), idx === potong.length - 1 ? { sesudah: [['auth.boot', {}]] } : {}).then(function (r) { return acc + (r.valid !== undefined ? r.valid : (r.baru + r.diperbarui)); }); }); }, Promise.resolve(0)); })
        .then(function (n) { m.tutup(); UI.toast(n + ' baris disimpan.', 'ok'); MR.Router.muatUlang(); }).catch(function () { });
    };
  }
  W.HAL = W.HAL || {}; W.HAL.imporExcel = imporExcel;
  function imporStokAwal() {
    imporExcel({ judul: 'Impor stok awal dari Excel', aksi: 'stokawal.impor', berkas: 'Templat Stok Awal PBVM', kolom: ['Gedung', 'Kode Barang', 'ARR', 'Lokasi', 'Rak', 'Jumlah', 'Tanggal Hitung'], contoh: [['Gd 36 Lt.1', 'PBM-RM-0101', 'ARR-26-101', 'Coldroom P-311', 'A-1', 120, '30/11/2026']],
      peta: { gedung: ['gedung'], kode: ['kode barang', 'kode', 'item number'], arr: ['arr', 'batch number', 'arr batch'], lokasi: ['lokasi', 'location'], rak: ['rak'], jumlah: ['jumlah', 'qty', 'stok'], tanggal_hitung: ['tanggal hitung', 'tanggal'] },
      ubah: function (r) { r.tanggal_hitung = UIX.XL.tanggalSel(r.tanggal_hitung); return r; } });
  }
  function formStokAwal() {
    var m = UI.modal({ judul: 'Tambah stok awal', sub: 'Hasil hitung fisik per gedung. Impor ulang tanggal yang sama menggantikan baris lama.', isi: '<form class="form" novalidate><div class="fld l3"><label>Gedung *</label><select class="inp" name="gedung">' + UIX.opsiGedung('', '', true) + '</select></div><div class="fld l3"><label>Tanggal hitung *</label><input type="date" class="inp" name="tanggal_hitung" value="' + F.hariIni() + '"></div><div class="fld l4"><label>Kode barang *</label><input class="inp" name="kode" list="dl-m3"><datalist id="dl-m3">' + (((Sesi.boot || {}).ref || {}).material || []).map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist></div><div class="fld l2"><label>Jumlah *</label><input class="inp angka" name="jumlah" inputmode="decimal"></div><div class="fld l2"><label>ARR</label><input class="inp" name="arr"></div><div class="fld l2"><label>Lokasi</label><input class="inp" name="lokasi"></div><div class="fld l2"><label>Rak</label><input class="inp" name="rak"></div></form>', kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () { var row = { gedung: f.gedung.value, tanggal_hitung: f.tanggal_hitung.value, kode: f.kode.value.trim(), jumlah: F.baca(f.jumlah.value), arr: f.arr.value, lokasi: f.lokasi.value, rak: f.rak.value }; UI.kerja(this, function () { return T('stokawal.impor', { rows: [row], sumber: 'manual' }, { sesudah: [['auth.boot', {}]] }); }).then(function (r) { if (r.ditolak) { UI.toast(r.laporan[0].pesan, 'warn'); return; } m.tutup(); UI.toast('Stok awal tersimpan.', 'ok'); MR.Router.muatUlang(); }).catch(function () { }); };
  }

  /* ---------- Stok per lokasi (dipakai dua halaman) ---------- */
  function gambarLokasi(w, d, st) {
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h2>Stok per lokasi (buku stok)</h2><p>Stok awal per ARR/lokasi/rak ditambah mutasi sampai ' + F.tgl(d.acuan) + '. Kode lokasi diurai: gedung · lantai · ruang · rak · posisi.</p></div></div><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Material, ARR, lokasi, rak…" value="' + e(st.ql || '') + '"></div><select class="inp" data-g>' + UIX.opsiGedung(st.gl, 'Gedung: semua', true) + '</select></div><div data-tb1></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Daftar Persediaan per ARR (Sheet7)</h2><p>Pembanding dari sheet Persediaan (opsional; client menyebut isinya contoh). Tidak dipakai untuk hitung kesiapan maupun stok awal.</p></div>' + (d.adaPersediaan ? '<span class="tag">' + d.persediaan.length + ' lot</span>' : '') + '</div><div data-tb2></div></div>';
    var t1 = new UIX.Tabel(w.querySelector('[data-tb1]'), { ekspor: 'Stok per lokasi', kunci: function (r) { return r.g + r.kd + r.lok + r.rak + r.arr; }, per: 25, kosong: 'Belum ada buku stok', kosongSub: 'Isi stok awal lewat Material & Stok atau sesi Stok Opname pertama.', kolom: [
      { label: 'Material', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + e(r.kd) + '</small>'; } }, { label: 'Gedung', render: function (r) { return e(F.gL(r.g)); } },
      { label: 'Lokasi', render: function (r) { return e(r.lok || '—') + (r.ruang ? '<small>Ruang ' + e(r.ruang) + (r.posisi ? ' · posisi ' + e(r.posisi) : '') + '</small>' : ''); } }, { label: 'Rak', render: function (r) { return e(r.rak || '—'); } }, { label: 'ARR / lot', render: function (r) { return '<span class="mono">' + e(r.arr || '—') + '</span>'; } },
      { label: 'Stok awal', n: 1, render: function (r) { return F.n(r.awal); } }, { label: 'Mutasi', n: 1, render: function (r) { return (r.mutasi > 0 ? '+' : '') + F.n(r.mutasi); } }, { label: 'Stok', n: 1, render: function (r) { return '<b' + (r.stok < 0 ? ' style="color:#B42318"' : '') + '>' + F.n(r.stok) + '</b> ' + e(r.sat); } }] });
    function s1() { var q = (st.ql || '').toLowerCase(); t1.set(d.lokasi.filter(function (r) { return (!st.gl || r.g === st.gl) && (!q || (r.nm + ' ' + r.kd + ' ' + r.lok + ' ' + r.rak + ' ' + r.arr).toLowerCase().indexOf(q) > -1); })); }
    w.querySelector('[data-f=q]').oninput = MR.U.debounce(function (ev) { st.ql = ev.target.value; s1(); }, 80); w.querySelector('[data-g]').onchange = function (ev) { st.gl = ev.target.value; s1(); }; s1();
    new UIX.Tabel(w.querySelector('[data-tb2]'), { ekspor: 'Persediaan (Sheet7)', kunci: function (r) { return r.arr + r.lok; }, per: 20, kosong: 'Tab Persediaan (Sheet7) tidak ada', kosongSub: 'Tab ini opsional; aplikasi tetap berjalan tanpanya.', kolom: [
      { label: 'ARR', render: function (r) { return '<b class="mono">' + e(r.arr) + '</b>'; } }, { label: 'Material', render: function (r) { return e(r.nm) + '<small class="mono">' + e(r.kd) + '</small>'; } },
      { label: 'Lokasi', render: function (r) { return '<span class="mono">' + e(r.lok) + '</span>' + (r.g ? '<small>' + e(F.gL(r.g)) + ' · ' + e(r.ruang) + ' · rak ' + e(r.rak) + ' · ' + e(r.posisi) + '</small>' : '<small style="color:var(--merek-tua)">kode tidak terurai</small>'); } },
      { label: 'On-hand', n: 1, render: function (r) { return F.n(r.onhand); } }, { label: 'Saldo 31 Des 2025', n: 1, render: function (r) { return F.n(r.s31); } }, { label: 'Saldo SO 10 Mar 2026', n: 1, render: function (r) { return F.n(r.sso); } },
      { label: 'Buku stok (gedung)', n: 1, render: function (r) { return r.buku === null ? '<span class="redup">—</span>' : F.n(r.buku); } }] }).set(d.persediaan);
  }
  MR.Router.daftar('stoklokasi', {
    judul: 'Stok & Lokasi', kerangka: 'tabel', muat: function () { return [['stoklokasi.data', {}]]; },
    render: function (ctx) { return Q('stoklokasi.data', {}).then(function (d) { if (ctx.basi()) return; ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Stok & Lokasi'], judul: 'Stok & Lokasi', sub: 'Stok per gedung, lokasi, rak, dan ARR. Stok tidak pernah dijumlahkan lintas gedung.' }) + '<div data-w></div>'; gambarLokasi(ctx.el.querySelector('[data-w]'), d, ctx.st); }); }
  });

  /* ---------- Material & Stok ---------- */
  MR.Router.daftar('material', {
    judul: 'Material & Stok', kerangka: 'tabel', muat: function () { return [['material.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'awal';
      return Q('material.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var tulis = UIX.bolehTulis(), admin = UIX.admin();
        ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Material & Stok'], judul: 'Material & Stok', sub: 'Stok awal per gedung, buku stok (stok awal + mutasi), ringkasan per bulan, dan stok per lokasi.', aksi: admin ? '<a class="btn primer" href="#/master?tab=material">' + I('plus') + 'Tambah material</a>' : '' }) +
          '<div class="tab-hal">' + [['awal', 'Stok awal', d.awal.length], ['buku', 'Buku stok', d.buku.length], ['lokasi', 'Stok per lokasi']].map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] ? '<span class="hitung">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div><div data-w></div>';
        var w = ctx.el.querySelector('[data-w]');
        if (st.tab === 'awal') {
          w.innerHTML = '<div class="grid g-2-1"><div class="kartu"><div class="kartu-kepala"><div><h2>Stok awal per gedung, ARR & lokasi</h2><p>Dasar pertama buku stok. Stok awal TIDAK diambil dari sheet Persediaan.</p></div>' + (tulis ? '<div class="baris-f bungkus"><button type="button" class="btn kecil" data-a="manual">' + I('plus') + 'Tambah manual</button><button type="button" class="btn primer kecil" data-a="impor">' + I('upload') + 'Impor stok awal dari Excel</button></div>' : '') + '</div><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Kode, nama, ARR…"></div><select class="inp" data-g>' + UIX.opsiGedung('', 'Gedung: semua', true) + '</select></div><div data-tb></div></div>' +
            '<div class="tumpuk" style="gap:var(--celah)"><div class="kartu"><div class="kartu-kepala"><div class="baris-f">' + I('lightbulb') + '<h2>Usulan dari data transaksi</h2></div><span class="pil kecil ' + (d.usulan.length ? 'warn' : 'ok') + '">' + d.usulan.length + '</span></div><div class="kartu-isi">' + (d.usulan.length ? d.usulan.slice(0, 8).map(function (u) { return '<div class="baris-info"><span><b style="color:var(--tinta)" class="mono">' + e(u.kd) + '</b><br><small>' + e(u.nm) + ' · ' + u.n + ' baris</small></span>' + (admin ? '<a class="btn mini" href="#/master?tab=material&kode=' + encodeURIComponent(u.kd) + '&nama=' + encodeURIComponent(u.nm) + '&sat=' + encodeURIComponent(u.sat) + '">Tambahkan</a>' : '') + '</div>'; }).join('') + (d.usulan.length > 8 ? '<p class="redup kecil-t jeda-k">+' + (d.usulan.length - 8) + ' kode lain</p>' : '') : '<p class="redup">Semua kode di transaksi sudah ada di master.</p>') + '</div></div>' +
            '<div class="kartu"><div class="kartu-kepala"><div class="baris-f">' + I('link') + '<h2>Nama di jadwal tanpa kode</h2></div><span class="pil kecil ' + (d.namaTanpaKode.length ? 'warn' : 'ok') + '">' + d.namaTanpaKode.length + '</span></div><div class="kartu-isi">' + (d.namaTanpaKode.length ? d.namaTanpaKode.map(function (u) { return '<div class="baris-info"><span><b style="color:var(--tinta)">' + e(u.nama) + '</b><br><small>' + e(F.pN(u.pid)) + '</small></span>' + (admin ? '<a class="btn mini" href="#/master?tab=alias&nama=' + encodeURIComponent(u.nama) + '">Petakan</a>' : '') + '</div>'; }).join('') : '<p class="redup">Semua nama di jadwal sudah terpetakan ke kode.</p>') + '</div></div>' +
            '<div class="kartu"><div class="kartu-kepala"><div class="baris-f">' + I('clock') + '<h2>Transaksi menunggu tanggal pasti</h2></div><span class="pil kecil ' + (d.menungguTanggal.length ? 'warn' : 'ok') + '">' + d.menungguTanggal.length + '</span></div><div class="kartu-isi">' + (d.menungguTanggal.length ? d.menungguTanggal.slice(0, 6).map(function (t) { return '<div class="baris-info item-klik" data-kor="' + e(t.k) + '" style="cursor:pointer"><span><b style="color:var(--tinta)">' + e(t.nm) + '</b><br><small>"' + e(t.tgT || 'kosong') + '" · ' + F.q(t.q, t.sat) + '</small></span><span class="pil kecil warn">Belum masuk buku</span></div>'; }).join('') : '<p class="redup">Tidak ada.</p>') + '</div></div></div></div>';
          var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { ekspor: 'Stok awal', kunci: function (r) { return r.id; }, per: 25, kosong: 'Belum ada stok awal', kosongSub: 'Impor dari Excel (templat tersedia) atau mulai sesi Stok Opname pertama.', kolom: [
            { label: 'Kode', render: function (r) { return '<b class="mono">' + e(r.kd) + '</b>'; } }, { label: 'Nama material', render: function (r) { return e(r.nm || '—'); } }, { label: 'Gedung', render: function (r) { return e(F.gL(r.g)); } },
            { label: 'ARR / rak', render: function (r) { return '<span class="mono">' + e(r.arr || '—') + '</span><small>' + e(r.rak || '') + '</small>'; } }, { label: 'Lokasi', render: function (r) { return e(r.lok || '—'); } },
            { label: 'Stok awal', n: 1, render: function (r) { return '<b>' + F.n(r.q) + '</b> ' + e(r.sat || ''); } }, { label: 'Tanggal hitung', render: function (r) { return F.tgl(r.tg) + '<small>' + e(r.sumber) + ' · ' + e(r.oleh) + '</small>'; } },
            { label: '', render: function (r) { return tulis ? '<button type="button" class="btn mini hantu" data-nonaktif="' + e(r.id) + '" title="Nonaktifkan">' + I('ban', 'kecil') + '</button>' : ''; } }] });
          var q = w.querySelector('[data-f=q]'), g = w.querySelector('[data-g]');
          function s() { var x = q.value.toLowerCase(); tb.set(d.awal.filter(function (r) { return (!g.value || r.g === g.value) && (!x || (r.kd + ' ' + r.nm + ' ' + r.arr).toLowerCase().indexOf(x) > -1); })); }
          q.oninput = MR.U.debounce(s, 80); g.onchange = s; s();
          w.addEventListener('click', function (ev) { var b = ev.target.closest('[data-nonaktif]'); if (b) UI.tanya({ judul: 'Nonaktifkan baris stok awal?', sub: 'Tidak dihapus; buku stok dihitung ulang.', label: 'Alasan', ok: 'Nonaktifkan', bahaya: true }).then(function (a) { if (a) T('stokawal.nonaktif', { id: b.dataset.nonaktif, alasan: a }, { sesudah: [['auth.boot', {}]] }).then(function () { UI.toast('Baris dinonaktifkan.', 'ok'); MR.Router.muatUlang(); }, UI.galat); }); var k = ev.target.closest('[data-kor]'); if (k) W.HAL.panelKoreksi(k.dataset.kor); });
        } else if (st.tab === 'buku') {
          w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h2>Buku stok per material & gedung</h2><p>Stok = stok awal + masuk − keluar ± transfer ± penyesuaian opname, sejak tanggal hitung. Klik baris untuk ringkasan per bulan.</p></div></div><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari material…"></div><select class="inp" data-g>' + UIX.opsiGedung('', 'Gedung: semua', true) + '</select></div><div data-tb></div></div>';
          var tb2 = new UIX.Tabel(w.querySelector('[data-tb]'), { ekspor: 'Saldo stok per material', kunci: function (r) { return r.g + '|' + r.kd; }, per: 30, kosong: 'Belum ada buku stok', klik: function (r) { bukuBulanan(r); }, kolom: [
            { label: 'Material', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + e(r.kd) + '</small>'; } }, { label: 'Gedung', render: function (r) { return e(F.gL(r.g)); } }, { label: 'Stok awal', n: 1, render: function (r) { return F.n(r.awal) + '<small>' + F.tgl(r.tglAwal) + '</small>'; } },
            { label: 'Mutasi', n: 1, render: function (r) { return r.nMutasi + '<small>' + (r.terakhir ? 'terakhir ' + F.tglP(r.terakhir) : '') + '</small>'; } }, { label: 'Stok kini', n: 1, render: function (r) { return '<b' + (r.stok < 0 ? ' style="color:#B42318"' : '') + '>' + F.n(r.stok) + '</b> ' + e(r.sat); } },
            { label: 'Minimum', n: 1, render: function (r) { return r.min === null || r.min === undefined || r.min === '' ? '—' : (r.stok < r.min ? '<span class="pil kecil warn">' + F.n(r.min) + '</span>' : F.n(r.min)); } }] });
          var q2 = w.querySelector('[data-f=q]'), g2 = w.querySelector('[data-g]');
          function s2() { var x = q2.value.toLowerCase(); tb2.set(d.buku.filter(function (r) { return (!g2.value || r.g === g2.value) && (!x || (r.kd + ' ' + r.nm).toLowerCase().indexOf(x) > -1); })); }
          q2.oninput = MR.U.debounce(s2, 80); g2.onchange = s2; s2();
        } else {
          w.innerHTML = MR.htmlPemuat('Memuat stok per lokasi…');
          Q('stoklokasi.data', {}).then(function (dl) { if (!ctx.basi()) gambarLokasi(w, dl, st); });
        }
        ctx.aksi({ tab: function (t) { st.tab = t.dataset.t; ctx.segar(); }, impor: imporStokAwal, manual: formStokAwal });
      });
    }
  });
  function bukuBulanan(r) {
    var m = UI.laci({ judul: r.nm, sub: e(r.kd) + ' · ' + e(F.gL(r.g)) + ' · stok awal ' + F.n(r.awal) + ' (' + F.tgl(r.tglAwal) + ')', lebar: true, isi: MR.htmlPemuat('Menyusun ringkasan per bulan…') });
    Q('bukustok.bulanan', { g: r.g, kd: r.kd }).then(function (d) {
      if (m.tertutup) return;
      m.isi.innerHTML = '<h3 style="margin-bottom:8px">Ringkasan per bulan</h3><div class="kartu" style="overflow:auto"><table class="tabel"><thead><tr><th>Bulan</th><th class="n">Stok awal bulan</th><th class="n">Masuk</th><th class="n">Keluar</th><th class="n">Transfer</th><th class="n">Penyesuaian</th><th class="n">Stok akhir</th></tr></thead><tbody>' +
        d.bulanan.map(function (b) { return '<tr><td>' + F.bulan(b.bulan) + '</td><td class="n">' + F.n(b.awal) + '</td><td class="n" style="color:var(--ok)">' + (b.masuk ? '+' + F.n(b.masuk) : '0') + '</td><td class="n" style="color:var(--merek-tua)">' + (b.keluar ? '−' + F.n(b.keluar) : '0') + '</td><td class="n">' + F.n(b.transfer) + '</td><td class="n">' + F.n(b.penyesuaian) + '</td><td class="n"><b>' + F.n(b.akhir) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<h3 class="jeda" style="margin-bottom:8px">Mutasi (' + d.mutasi.length + ')</h3><div class="kartu" style="overflow:auto;max-height:380px"><table class="tabel"><thead><tr><th>Tanggal</th><th>Jenis</th><th class="n">Perubahan</th><th>ARR / lokasi</th></tr></thead><tbody>' + d.mutasi.slice().reverse().map(function (x) { return '<tr class="klik" data-k="' + e(x.k) + '"><td>' + F.tgl(x.tg) + '</td><td>' + e(x.j.replace('_', ' ')) + '</td><td class="n" style="color:' + (x.d < 0 ? 'var(--merek-tua)' : 'var(--ok)') + '">' + (x.d > 0 ? '+' : '') + F.n(x.d) + '</td><td class="kecil-t">' + e([x.lot, x.lok, x.rak].filter(Boolean).join(' · ')) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      m.on('click', 'tr[data-k]', function (tr) { W.HAL.detailTrx(tr.dataset.k); });
    }).catch(function (er) { m.isi.innerHTML = UI.kosong('Gagal memuat', er.message); });
  }

  /* ---------- Saldo Cepat RawMat ---------- */
  MR.Router.daftar('saldo', {
    judul: 'Saldo Cepat RawMat', kerangka: 'tabel', muat: function () { return [['saldo.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'per'; if (ctx.q.q !== undefined && st._qq !== ctx.q.q) { st._qq = ctx.q.q; st.q = ctx.q.q; st.tab = 'per'; }
      return Q('saldo.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var tulis = UIX.bolehTulis();
        ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Saldo Cepat RawMat'], judul: 'Saldo Cepat RawMat', sub: 'Cari saldo per material per gedung. Saldo Cepat dipakai hanya bila material belum punya buku stok.', aksi: tulis ? '<button type="button" class="btn primer" data-a="tab" data-t="manual">' + I('plus') + 'Tambah Saldo</button>' : '' }) +
          '<div class="tab-hal">' + [['per', 'Per material'], ['impor', 'Impor dari Excel'], ['manual', 'Tambah manual'], ['semua', 'Semua baris saldo', d.baris.length]].filter(function (t) { return tulis || (t[0] !== 'impor' && t[0] !== 'manual'); }).map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] ? '<span class="hitung">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div><div data-w></div>';
        var w = ctx.el.querySelector('[data-w]');
        if (st.tab === 'per') {
          w.innerHTML = '<div class="kartu pad baris-f" style="gap:10px">' + I('search') + '<input class="inp" data-f="q" placeholder="Nama di jadwal, nama ERP, atau kode — hasil muncul saat mengetik" value="' + e(st.q || '') + '" style="border:0;height:44px;font-size:15px;box-shadow:none" aria-label="Cari saldo material"><button type="button" class="btn ikon hantu" data-a="hapusq" aria-label="Hapus pencarian">' + I('x') + '</button></div><div data-hasil class="jeda"></div>';
          var inp = w.querySelector('[data-f=q]'), hs = w.querySelector('[data-hasil]');
          function cari() {
            st.q = inp.value; var q = inp.value.trim().toLowerCase(), sal = (Sesi.boot || {}).saldo || [];
            var r = sal.filter(function (s) { return !q || (s.nm + ' ' + s.kd + ' ' + s.al.join(' ')).toLowerCase().indexOf(q) > -1; }).slice(0, q ? 30 : 12);
            hs.innerHTML = (r.length ? r.map(function (s) {
              var gs = Object.keys(s.g);
              return '<div class="kartu" style="margin-bottom:12px"><div class="kartu-kepala" style="padding-bottom:12px;border-bottom:1px solid var(--garis)"><div class="baris-f"><span class="kpi-ikon teal" style="border-radius:10px">' + I('package') + '</span><div><h2>' + e(s.al[0] ? s.al[0] + ' — ' : '') + e(s.nm) + '</h2><p class="mono">' + e(s.kd || 'belum berkode') + (s.al.length > 1 ? ' · alias: ' + e(s.al.slice(1).join(', ')) : '') + '</p></div></div>' + (gs.length ? '' : UIX.status('belum_ada')) + '</div>' +
                (gs.length ? gs.map(function (g) { var x = s.g[g]; return '<div class="baris-f" style="padding:12px 20px;border-bottom:1px solid var(--garis);justify-content:space-between;flex-wrap:wrap"><div class="baris-f">' + I('warehouse') + '<div><b>' + e(F.gL(g)) + '</b><div class="redup kecil-t">' + (x.asal === 'buku' ? 'stok per ' + F.tgl(x.tgl) : 'saldo per ' + F.tgl(x.tgl)) + (x.arr && x.arr.length ? ' · ARR ' + e(x.arr.join(', ')) : '') + '</div></div></div><div class="baris-f"><span class="pil kecil ' + (x.asal === 'buku' ? 'info' : 'merek') + '">' + I(x.asal === 'buku' ? 'boxes' : 'zap') + (x.asal === 'buku' ? 'Buku stok' : 'Saldo Cepat') + '</span><b class="kpi-nilai' + (x.s < 0 ? ' saldo-minus' : '') + '" style="font-size:24px"' + (x.s < 0 ? ' data-tt="Stok buku minus: kemungkinan barang masuk belum dicatat atau stok awal kurang. Periksa di Material & Stok → Buku stok."' : '') + '>' + F.n(x.s) + '</b><span class="redup">' + e(s.sat || '') + '</span></div></div>'; }).join('') : '<p class="redup" style="padding:14px 20px">Belum ada stok di gedung mana pun. Tambahkan Saldo Cepat atau stok awal.</p>') + '</div>';
            }).join('') : '<div class="kartu">' + UI.kosong('Tidak ditemukan', 'Material baru ditambahkan Admin di Master Data.') + '</div>') + (!q ? '<p class="redup kecil-t">Menampilkan 12 material pertama. Ketik untuk mencari.</p>' : '');
          }
          inp.addEventListener('input', MR.U.debounce(cari, 40)); cari();
          ctx.nanti(function () { if (W.innerWidth > 860) inp.focus(); });
        } else if (st.tab === 'impor') {
          w.innerHTML = '<div class="kartu pad"><h2>Impor Saldo Cepat dari Excel</h2><p class="redup" style="margin:6px 0 16px">Templat: Gedung, Nama di Jadwal, Kode Barang, Nama Barang, Satuan, Jumlah, Minimum Stok, ARR/Batch, Lokasi, Rak, Tanggal Saldo.</p><button type="button" class="btn primer" data-a="imporsaldo">' + I('upload') + 'Pilih berkas & pratinjau</button></div>';
        } else if (st.tab === 'manual') {
          w.innerHTML = '<form class="kartu pad" novalidate data-form style="max-width:820px"><h2 style="margin-bottom:14px">Tambah saldo manual</h2><div class="form">' +
            '<div class="fld l3" data-k="gedung"><label>Gedung *</label><select class="inp" name="gedung">' + UIX.opsiGedung('', '', true) + '</select></div><div class="fld l3"><label>Tanggal saldo</label><input type="date" class="inp" name="tanggal_saldo" value="' + F.hariIni() + '"></div>' +
            '<div class="fld l3" data-k="nama_di_jadwal"><label>Nama di jadwal</label><input class="inp" name="nama_di_jadwal" list="dl-nj"><datalist id="dl-nj">' + ((Sesi.boot || {}).namaJadwal || []).map(function (n) { return '<option value="' + e(n) + '">'; }).join('') + '</datalist><span class="galat"></span></div><div class="fld l3"><label>Kode barang</label><input class="inp" name="kode_barang" list="dl-m4"><datalist id="dl-m4">' + (((Sesi.boot || {}).ref || {}).material || []).map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist></div>' +
            '<div class="fld l2" data-k="jumlah"><label>Jumlah *</label><input class="inp angka" name="jumlah" inputmode="decimal"><span class="galat"></span></div><div class="fld l2"><label>Satuan</label><input class="inp" name="satuan"></div><div class="fld l2"><label>Minimum stok</label><input class="inp angka" name="minimum" inputmode="decimal"></div>' +
            '<div class="fld l2"><label>ARR/Batch</label><input class="inp" name="arr"></div><div class="fld l2"><label>Lokasi</label><input class="inp" name="lokasi"></div><div class="fld l2"><label>Rak</label><input class="inp" name="rak"></div></div><div class="baris-f jeda" style="justify-content:flex-end"><button type="submit" class="btn primer">' + I('save') + 'Simpan saldo</button></div></form>';
          var f = w.querySelector('[data-form]');
          f.onsubmit = function (ev) { ev.preventDefault(); var row = {}; ['gedung', 'tanggal_saldo', 'nama_di_jadwal', 'kode_barang', 'satuan', 'arr', 'lokasi', 'rak'].forEach(function (k) { row[k] = f[k].value; }); row.jumlah = F.baca(f.jumlah.value); row.minimum = F.baca(f.minimum.value); UI.kerja(f.querySelector('.btn.primer'), function () { return T('saldo.simpan', row, { sesudah: [['auth.boot', {}]] }); }, { form: f }).then(function () { UI.toast('Saldo tersimpan.', 'ok'); st.tab = 'semua'; MR.Router.muatUlang(); }).catch(function () { }); };
        } else {
          w.innerHTML = '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q2" placeholder="Cari…"></div><select class="inp" data-g>' + UIX.opsiGedung('', 'Gedung: semua') + '</select><select class="inp" data-sb><option value="">Asal: semua</option><option value="manual">Manual</option><option value="sheet">Sheet</option></select></div><div data-tb></div></div>';
          var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { ekspor: 'Saldo Cepat RawMat', kunci: function (r) { return r.id; }, per: 25, kosong: 'Belum ada baris Saldo Cepat', kolom: [
            { label: 'Material', render: function (r) { return '<b>' + e(r.nama || r.nm || r.kd) + '</b><small class="mono">' + e(r.kd || '—') + '</small>'; } }, { label: 'Gedung', render: function (r) { return e(F.gL(r.g)); } }, { label: 'Jumlah', n: 1, render: function (r) { return '<b>' + F.n(r.q) + '</b> ' + e(r.sat || ''); } },
            { label: 'ARR · lokasi · rak', render: function (r) { return '<small style="margin:0">' + e([r.arr, r.lok, r.rak].filter(Boolean).join(' · ') || '—') + '</small>'; } }, { label: 'Tanggal saldo', render: function (r) { return F.tgl(r.tg); } }, { label: 'Asal', render: function (r) { return '<span class="tag">' + e(r.sumber) + '</span>' + (r.aktif ? '' : ' <span class="pil kecil abu">nonaktif</span>'); } },
            { label: '', render: function (r) { return tulis && r.sumber === 'manual' ? '<button type="button" class="btn mini" data-akt="' + e(r.id) + '" data-v="' + (r.aktif ? '0' : '1') + '">' + (r.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button>' : ''; } }] });
          var q = w.querySelector('[data-f=q2]'), g = w.querySelector('[data-g]'), sb = w.querySelector('[data-sb]');
          function s() { var x = q.value.toLowerCase(); tb.set(d.baris.filter(function (r) { return (!g.value || r.g === g.value) && (!sb.value || r.sumber === sb.value) && (!x || (r.nama + ' ' + r.kd + ' ' + r.nm + ' ' + r.arr).toLowerCase().indexOf(x) > -1); })); }
          q.oninput = MR.U.debounce(s, 80); g.onchange = s; sb.onchange = s; s();
          w.addEventListener('click', function (ev) { var b = ev.target.closest('[data-akt]'); if (b) UI.kerja(b, function () { return T('saldo.nonaktif', { id: b.dataset.akt, aktif: b.dataset.v === '1' }, { sesudah: [['auth.boot', {}]] }); }).then(function () { MR.Router.muatUlang(); }).catch(function () { }); });
        }
        ctx.aksi({
          tab: function (t) { st.tab = t.dataset.t; ctx.segar(); }, hapusq: function () { st.q = ''; ctx.segar(); },
          imporsaldo: function () { imporExcel({ judul: 'Impor Saldo Cepat', aksi: 'saldo.simpan', berkas: 'Templat Saldo RawMat PBVM', kolom: ['Gedung', 'Nama di Jadwal', 'Kode Barang', 'Nama Barang', 'Satuan', 'Jumlah', 'Minimum Stok', 'ARR/Batch', 'Lokasi', 'Rak', 'Tanggal Saldo'], contoh: [['Gd 43 Lt.3', 'DME 1L', 'PBM-RM-0201', 'DMEM High Glucose 1 L', 'botol', 12, 5, 'ARR-26-201', 'Gd 43 Lt.3 R-301', 'B-2', '08/12/2026']], peta: { gedung: ['gedung'], nama_di_jadwal: ['nama di jadwal'], kode_barang: ['kode barang', 'kode'], nama_barang: ['nama barang'], satuan: ['satuan'], jumlah: ['jumlah'], minimum: ['minimum stok', 'minimum'], arr: ['arr batch', 'arr', 'batch'], lokasi: ['lokasi'], rak: ['rak'], tanggal_saldo: ['tanggal saldo', 'tanggal'] }, ubah: function (r) { r.tanggal_saldo = UIX.XL.tanggalSel(r.tanggal_saldo); return r; } }); }
        });
      });
    }
  });
})(window, document);
