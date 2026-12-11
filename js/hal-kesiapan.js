/* Kesiapan Material — "Proyeksi Stok RawMat per Tanggal" (FR-12, FR-15) */
(function (W, D) {
  'use strict';
  var e = MR.U.e, F = UIX.F, G = UIX.G;
  function param(st) { return { gedung: st.gedung || '', acuan: st.acuan || '', hari: st.hari || 14, gabungan: st.gabungan !== false, projects: st.gabungan === false ? (st.projects || []) : [] }; }
  MR.Router.daftar('kesiapan', {
    judul: 'Kesiapan Material', kerangka: 'tabel',
    muat: function () { return [['kesiapan.data', param({})]]; },
    render: function (ctx) {
      var st = ctx.st;
      if (ctx.q.gedung !== undefined && st._qg !== ctx.q.gedung) { st.gedung = ctx.q.gedung; st._qg = ctx.q.gedung; }
      return Q('kesiapan.data', param(st)).then(function (d) {
        if (ctx.basi()) return;
        var proj = (((Sesi.boot || {}).ref || {}).project || []).filter(function (p) { return p.st !== 'selesai' && (!st.gedung || p.g === st.gedung); });
        var pilih = d.baris.filter(function (b) { return b.key === st.mat; })[0] || d.baris.filter(function (b) { return b.status === 'kurang' || b.status === 'kurang_gedung'; })[0] || d.baris[0];
        var gab = st.gabungan !== false;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Area Kerja', 'Kesiapan Material'], judul: 'Kesiapan Material', sub: 'Proyeksi Stok RawMat per Tanggal · stok gedung dikurangi kebutuhan harian', aksi: UIX.segGedung(st.gedung) }) +
          (d.masukTertinggal ? '<div class="banner warn" style="margin-bottom:16px">' + I('triangle-alert') + '<span class="tumbuh">' + e(d.masukTertinggal.teks) + '</span>' + (App.boleh('input') ? '<a class="btn kecil" href="#/input?jenis=masuk">' + I('plus') + 'Catat barang masuk</a>' : '') + '</div>' : '') +
          '<div class="kartu pad"><div class="baris-f bungkus" style="gap:16px;align-items:flex-end"><div class="fld" style="width:180px"><label>Tanggal acuan</label><input type="date" class="inp" data-f2="acuan" value="' + e(d.acuan) + '"></div>' +
          '<div class="fld" style="width:150px"><label>Rentang proyeksi</label><select class="inp" data-f2="hari">' + [7, 14, 21, 28, 34].map(function (h) { return '<option value="' + h + '"' + (d.hari === h ? ' selected' : '') + '>' + h + ' hari</option>'; }).join('') + '</select></div>' +
          '<label class="sakelar" style="height:40px"><input type="checkbox" data-f2="gab"' + (gab ? ' checked' : '') + '><i></i>Gabungan semua project</label>' +
          (st.acuan ? '<button type="button" class="btn hantu kecil" data-a="hariini">' + I('rotate-ccw') + 'Kembali ke hari ini</button>' : '') + '</div>' +
          (!gab ? '<div class="baris-f bungkus jeda-k" style="gap:8px;border-top:1px solid var(--garis);padding-top:14px"><span class="redup kecil-t">Filter project:</span>' + proj.map(function (p) { var on = (st.projects || []).indexOf(p.id) > -1; return '<button type="button" class="chip' + (on ? ' aktif' : '') + '" data-a="proj" data-id="' + e(p.id) + '">' + e(p.nama) + ' <span class="sub">· ' + e(F.gL(p.g)) + '</span>' + (on ? I('check', 'kecil') : '') + '</button>'; }).join('') + (!(st.projects || []).length ? '<span class="redup kecil-t">Pilih satu atau beberapa project. Tanpa pilihan = semua.</span>' : '') + '</div>' : '') + '</div>' +
          (pilih ? '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Proyeksi Stok — ' + e(pilih.nama) + ' (' + e(F.gL(pilih.g)) + ')</h2><p>' + (pilih.namaErp ? e(pilih.namaErp) + ' · ' : '') + 'Garis abu = stok buku 5 hari lalu, oranye = proyeksi; garis putus merah = nol</p></div><div class="legenda"><span><i style="background:var(--seri-2)"></i>Proyeksi stok</span><span><i style="background:var(--seri-nol)"></i>Batas nol</span></div></div><div class="kartu-isi"><div data-g="proy"></div></div></div>' : '') +
          '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Daftar Kesiapan Material</h2><p>Klik baris untuk melihat grafik proyeksinya · jendela ' + F.tgl(d.acuan) + ' – ' + F.tgl(F.tambahHari(d.acuan, d.hari - 1)) + '</p></div><span class="redup kecil-t">' + d.baris.length + ' material</span></div><div data-tb></div>' +
          '<div class="banner info" style="margin:0 16px 16px">' + I('info') + '<span class="tumbuh kecil-t">' + e(d.aturan) + ' Status dinilai berurutan: Data stok belum ada → Kurang → Kurang di gedung → Pas → Siap.</span></div></div>';
        var tb = new UIX.Tabel(ctx.el.querySelector('[data-tb]'), {
          ekspor: 'Kesiapan material', kunci: function (r) { return r.key; }, per: 50, kosong: 'Tidak ada kebutuhan material', kosongSub: 'Belum ada kebutuhan dalam jendela ini untuk gedung/project terpilih.',
          kelasBaris: function (r) { return (r.key === (pilih || {}).key ? 'pilih ' : '') + (r.status === 'kurang' ? 'sorot' : ''); },
          klik: function (r) { st.mat = r.key; ctx.segar(); },
          kolom: [
            { label: 'Material', render: function (r) { return '<b>' + e(r.nama) + '</b>' + (r.namaErp ? '<small>' + e(r.namaErp) + '</small>' : (r.kd ? '' : '<small style="color:var(--merek-tua)">Belum dipetakan ke kode</small>')); } },
            { label: 'Gedung', render: function (r) { return e(F.gL(r.g)); } },
            { label: 'Stok', n: 1, render: function (r) { return r.S === null ? '<span class="redup">—</span>' : '<b>' + F.n(r.S) + '</b> <small style="display:inline">' + e(r.sat || '') + '</small><small>' + (r.asal === 'buku' ? 'buku stok' : 'Saldo Cepat') + '</small>'; } },
            { label: gab ? 'Kebutuhan' : 'Keb. terpilih', n: 1, render: function (r) { return F.n(r.Bsel); } },
            { label: 'Keb. gedung', n: 1, render: function (r) { return F.n(r.Bged); } },
            { label: 'Tanggal stok habis', render: function (r) { return r.habis ? '<b style="color:#B42318">' + F.tgl(r.habis) + '</b>' : '<span class="redup">—</span>'; } },
            { label: 'Status', render: function (r) { return UIX.status(r.status); } },
            { label: 'Project terkena', render: function (r) { return r.terkena.length ? r.terkena.map(function (p) { return '<span class="tag" style="margin:1px">' + e(F.pN(p)) + '</span>'; }).join(' ') : '<span class="redup">—</span>'; } }
          ]
        });
        tb.set(d.baris);
        if (pilih) ctx.grafik(function () { var el = ctx.el.querySelector('[data-g=proy]'); if (el) G.garis(el, pilih.proyeksi, { acuan: d.acuan, label: 'Proyeksi stok ' + pilih.nama }); });
        ctx.el.querySelectorAll('[data-f2]').forEach(function (x) {
          x.onchange = function () { var k = x.dataset.f2; if (k === 'acuan') st.acuan = x.value === F.hariIni() ? '' : x.value; else if (k === 'hari') st.hari = +x.value; else if (k === 'gab') { st.gabungan = x.checked; if (x.checked) st.projects = []; } ctx.segar(); };
        });
        ctx.aksi({
          gedung: function (t) { st.gedung = t.dataset.g; st.mat = ''; ctx.segar(); },
          hariini: function () { st.acuan = ''; ctx.segar(); },
          proj: function (t) { var a = (st.projects || []).slice(), i = a.indexOf(t.dataset.id); if (i > -1) a.splice(i, 1); else a.push(t.dataset.id); st.projects = a; ctx.segar(); }
        });
      });
    }
  });
})(window, document);
