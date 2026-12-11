/* Stok Opname (FR-26): sesi, hitung fisik, ajukan, keputusan supervisor, pembatalan */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F;
  var STS = { draf: ['Draf · sedang dihitung', 'info', 'pencil'], diajukan: ['Menunggu persetujuan', 'warn', 'clock'], selesai: ['Selesai', 'ok', 'circle-check'], dibatalkan: ['Dibatalkan', 'abu', 'ban'] };
  function pilSesi(s) { var x = STS[s] || [s, 'abu', 'info']; return '<span class="pil kecil ' + x[1] + '">' + I(x[2]) + e(x[0]) + '</span>'; }
  var KEP = { menunggu: ['Menunggu', 'warn'], disetujui: ['Disetujui', 'ok'], ditolak: ['Ditolak', 'bahaya'], dibatalkan: ['Dibatalkan', 'abu'], 'belum dihitung': ['Belum dihitung', 'info'] };
  function pilKep(k) { var x = KEP[k]; return x ? '<span class="pil kecil ' + x[1] + '">' + e(x[0]) + '</span>' : ''; }
  function selisihPil(sel, punyaBuku, fisik) {
    if (fisik === null || fisik === undefined || fisik === '') return '<span class="pil kecil info">Belum dihitung</span>';
    if (!punyaBuku) return '<span class="pil kecil merek" data-tt="Material ini belum punya buku stok di gedung ini. Bila disetujui, hasil hitung menjadi stok awal.">' + I('sparkles', 'kecil') + 'Jadi stok awal</span>';
    if (sel > 0) return '<span class="pil kecil ok">' + I('arrow-up', 'kecil') + 'Lebih +' + F.n(sel) + '</span>';
    if (sel < 0) return '<span class="pil kecil bahaya">' + I('arrow-down', 'kecil') + 'Kurang −' + F.n(-sel) + '</span>';
    return '<span class="pil kecil abu">' + I('check', 'kecil') + 'Sesuai</span>';
  }
  function segar() { App.segarBoot(); MR.Router.muatUlang(); }

  /* ---------- Buka sesi baru ---------- */
  function modalBuka() {
    var m = UI.modal({ judul: 'Mulai sesi stok opname', sub: 'Lembar hitung disusun dari buku stok pada tanggal hitung. Hasil hitung tidak menimpa stok awal atau transaksi lama.',
      isi: '<form class="form" novalidate>' +
        '<div class="fld l3" data-k="gedung"><label>Gedung <span class="wajib">*</span></label><select class="inp" name="gedung">' + UIX.opsiGedung('', '', true) + '</select><span class="galat"></span></div>' +
        '<div class="fld l3" data-k="tanggal"><label>Tanggal hitung <span class="wajib">*</span></label><input type="date" class="inp" name="tanggal" value="' + F.hariIni() + '" max="' + F.hariIni() + '"><span class="galat"></span></div>' +
        '<div class="fld l3"><label>Cakupan</label><select class="inp" name="cakupan"><option value="semua">Semua material</option><option value="kategori">Menurut kategori</option><option value="lokasi">Menurut lokasi</option><option value="rak">Menurut rak</option></select></div>' +
        '<div class="fld l3 sembunyi" data-k="nilai"><label data-lbl>Nilai</label><input class="inp" name="nilai" list="dl-cak"><datalist id="dl-cak"></datalist><span class="galat"></span></div>' +
        '<div class="fld"><label>Catatan</label><input class="inp" name="catatan" placeholder="mis. Opname akhir bulan Desember"></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>' + I('clipboard-check') + 'Susun lembar hitung</button>' });
    var f = m.el.querySelector('form'), fn = f.querySelector('[data-k=nilai]');
    f.cakupan.onchange = function () {
      var c = f.cakupan.value; fn.classList.toggle('sembunyi', c === 'semua');
      fn.querySelector('[data-lbl]').textContent = { kategori: 'Kategori (RawMat, Medium, Habis pakai)', lokasi: 'Lokasi berisi teks', rak: 'Rak' }[c] || 'Nilai';
      f.querySelector('#dl-cak').innerHTML = c === 'kategori' ? ['RawMat', 'Medium', 'Habis pakai'].map(function (x) { return '<option value="' + x + '">'; }).join('') : '';
    };
    m.el.querySelector('[data-ok]').onclick = function () {
      var p = { gedung: f.gedung.value, tanggal: f.tanggal.value, cakupan: f.cakupan.value, nilai: f.nilai.value.trim(), catatan: f.catatan.value };
      if (p.cakupan !== 'semua' && !p.nilai) return UI.tandaiGalat(f, { nilai: 'Isi nilai cakupan.' });
      var pr = UI.proses('Menyusun lembar hitung', ['Membaca buku stok per gedung', 'Menghitung stok buku pada tanggal hitung', 'Menyimpan sesi']); pr.otomatis(700);
      UI.kerja(this, function () { return T('opname.buka', p, { sesudah: [['opname.list', {}]] }); }, { form: f })
        .then(function (r) { pr.selesai(); m.tutup(); UI.toast('Sesi ' + r.id + ' dibuat: ' + r.n + ' material siap dihitung.', 'ok'); App.segarBoot(); MR.Router.ke('opname/' + r.id); }, function () { pr.gagal(); });
    };
  }

  /* ---------- Daftar sesi ---------- */
  MR.Router.daftar('opname', {
    judul: 'Stok Opname', kerangka: 'tabel',
    muat: function (q, arg) { return arg && arg[0] ? [['opname.detail', { id: arg[0] }]] : [['opname.list', {}]]; },
    render: function (ctx) { return ctx.arg[0] ? detail(ctx, ctx.arg[0]) : daftar(ctx); }
  });
  function daftar(ctx) {
    return Q('opname.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var tulis = UIX.bolehTulis(), admin = UIX.admin(), menunggu = rows.filter(function (s) { return s.status === 'diajukan'; }), terbuka = rows.filter(function (s) { return s.status === 'draf'; });
      ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Stok Opname'], judul: 'Stok Opname', sub: 'Hitung fisik per gedung. Selisih terhadap buku stok pada tanggal hitung menjadi penyesuaian setelah disetujui supervisor.',
          pil: (menunggu.length ? '<span class="pil warn">' + I('clock', 'kecil') + menunggu.length + ' menunggu persetujuan</span>' : '') + (terbuka.length ? '<span class="pil info">' + I('pencil', 'kecil') + terbuka.length + ' sesi draf</span>' : ''),
          aksi: tulis ? '<button type="button" class="btn primer" data-a="baru" data-kunci="n">' + I('plus') + 'Mulai sesi opname <kbd class="petunjuk">N</kbd></button>' : '' }) +
        (admin && menunggu.length ? '<div class="banner warn" style="margin-bottom:14px">' + I('clock') + '<span class="tumbuh"><b>' + menunggu.length + ' sesi menunggu keputusan Anda.</b> Penyesuaian baru mengubah stok setelah disetujui.</span><a class="btn kecil" href="#/opname/' + e(menunggu[0].id) + '">Tinjau</a></div>' : '') +
        '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari ID sesi, gedung, cakupan…"></div><select class="inp" data-s><option value="">Status: semua</option><option value="draf">Draf</option><option value="diajukan">Menunggu persetujuan</option><option value="selesai">Selesai</option><option value="dibatalkan">Dibatalkan</option></select></div><div data-tb></div></div>';
      var tb = new UIX.Tabel(ctx.el.querySelector('[data-tb]'), { ekspor: 'Sesi stok opname', kunci: function (r) { return r.id; }, per: 20, klik: function (r) { MR.Router.ke('opname/' + r.id); },
        kosong: 'Belum ada sesi opname', kosongSub: tulis ? 'Mulai sesi pertama untuk mengisi stok awal dari hitung fisik.' : 'Sesi dibuat oleh Operator atau Admin.', kosongIkon: 'clipboard-check',
        kolom: [
          { label: 'Sesi', render: function (r) { return '<b class="mono">' + e(r.id) + '</b><small>' + e(r.cakupan) + '</small>'; } },
          { label: 'Gedung', render: function (r) { return e(r.gl); } },
          { label: 'Tanggal hitung', render: function (r) { return F.tgl(r.tg); } },
          { label: 'Status', render: function (r) { return pilSesi(r.status); } },
          { label: 'Dihitung', n: 1, render: function (r) { return '<b>' + r.dihitung + '</b> / ' + r.n + (r.selisih ? '<small>' + r.selisih + ' berselisih</small>' : ''); } },
          { label: 'Keputusan', render: function (r) { return r.status === 'draf' ? '<span class="redup">—</span>' : '<small style="margin:0">' + (r.disetujui ? r.disetujui + ' disetujui' : '') + (r.ditolak ? (r.disetujui ? ' · ' : '') + r.ditolak + ' ditolak' : '') + (r.menunggu ? ((r.disetujui || r.ditolak) ? ' · ' : '') + r.menunggu + ' menunggu' : '') + '</small>'; } },
          { label: 'Dibuat', render: function (r) { return e(r.oleh) + '<small>' + F.waktu(r.waktu) + '</small>'; } }
        ] });
      var q = ctx.el.querySelector('[data-f=q]'), s = ctx.el.querySelector('[data-s]');
      function saring() { var x = q.value.toLowerCase(); tb.set(rows.filter(function (r) { return (!s.value || r.status === s.value) && (!x || (r.id + ' ' + r.gl + ' ' + r.cakupan + ' ' + r.oleh).toLowerCase().indexOf(x) > -1); })); }
      q.oninput = MR.U.debounce(saring, 60); s.onchange = saring; saring();
      ctx.aksi({ baru: modalBuka });
      if (ctx.q.baru && tulis && ctx.st._baru !== ctx.q.baru) { ctx.st._baru = ctx.q.baru; ctx.nanti(modalBuka); }
    });
  }

  /* ---------- Detail sesi ---------- */
  function detail(ctx, id) {
    return Q('opname.detail', { id: id }).then(function (d) {
      if (ctx.basi()) return;
      var s = d.sesi, tulis = UIX.bolehTulis(), admin = UIX.admin(), draf = s.status === 'draf' && tulis;
      var ubah = {}, tambah = [];
      var grup = {}; d.baris.forEach(function (b) { (grup[b.kd] = grup[b.kd] || []).push(b); });
      function fisikDari(b) { return ubah[b.id] !== undefined ? ubah[b.id] : b.fisik; }
      function hitungGrup(kd) { var g = grup[kd], ada = false, jml = 0; g.forEach(function (b) { var v = fisikDari(b); if (v !== null && v !== '' && v !== undefined) { ada = true; jml += +v; } }); return ada ? jml : null; }
      var dihitung = d.baris.filter(function (b) { return b.fisik !== null && b.fisik !== ''; }).length;
      var aksi = [];
      if (draf) aksi.push('<button type="button" class="btn" data-a="unduh">' + I('download') + 'Unduh lembar</button><button type="button" class="btn" data-a="impor">' + I('upload') + 'Impor hitungan</button>');
      if (s.status === 'diajukan' && !admin) aksi.push('<button type="button" class="btn" data-a="wa">' + I('send') + 'Draf WA ke supervisor</button>');
      if ((s.status === 'draf' && tulis) || (s.status === 'diajukan' && admin)) aksi.push('<button type="button" class="btn bahaya" data-a="batal">' + I('ban') + 'Batalkan sesi</button>');
      ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Stok Opname', s.id], judul: s.gl + ' · ' + F.tgl(s.tg), sub: e(s.cakupan) + ' · dibuat ' + e(s.oleh) + ', ' + F.waktu(s.waktu) + (s.catatan ? ' · ' + e(s.catatan) : ''), pil: pilSesi(s.status) + '<span class="pil abu mono">' + e(s.id) + '</span>', aksi: aksi.join('') }) +
        '<a class="tautan-btn" href="#/opname" style="margin:-6px 0 14px;display:inline-flex">' + I('arrow-left', 'kecil') + 'Semua sesi</a>' +
        alurSesi(s) +
        (s.status === 'diajukan' && admin ? '<div class="banner warn jeda-k">' + I('shield-check') + '<span class="tumbuh"><b>Keputusan Anda dibutuhkan.</b> Setujui atau tolak per material, atau sekaligus. Penolakan wajib beralasan dan tidak mengubah stok.</span><button type="button" class="btn kecil" data-a="tolaksemua">Tolak semua</button><button type="button" class="btn primer kecil" data-a="setujusemua">' + I('check-check') + 'Setujui semua</button></div>' : '') +
        (s.status === 'diajukan' && !admin ? '<div class="banner info jeda-k">' + I('clock') + '<span class="tumbuh">Diajukan ' + e(s.diajukanOleh || '') + ' pada ' + F.waktu(s.diajukan) + '. Stok belum berubah sampai supervisor memutuskan.</span></div>' : '') +
        (s.status === 'selesai' ? '<div class="banner ok jeda-k">' + I('circle-check') + '<span class="tumbuh">Diputuskan ' + e(s.pemutus) + ' pada ' + F.waktu(s.diputuskan) + '. Penyesuaian tercatat sebagai transaksi bertanggal ' + F.tgl(s.tg) + (admin ? '; batalkan per material bila keliru.' : '.') + '</span></div>' : '') +
        '<div class="kartu jeda-k"><div class="kartu-kepala"><div><h2>Lembar hitung</h2><p data-ring></p></div>' + (draf ? '<div class="baris-f bungkus"><div class="cari-f" style="min-width:200px">' + I('search') + '<input class="inp" data-f="q" placeholder="Saring material…"></div><button type="button" class="btn kecil" data-a="tambah">' + I('plus') + 'Barang belum di buku</button></div>' : '<div class="cari-f" style="min-width:200px">' + I('search') + '<input class="inp" data-f="q" placeholder="Saring material…"></div>') + '</div>' +
        '<div class="tabel-wadah"><table class="tabel responsif tabel-hitung"><thead><tr><th>Material</th><th>ARR · lokasi · rak</th><th class="n">Stok buku</th><th class="n">Fisik</th><th>Selisih</th>' + (s.status !== 'draf' ? '<th>Keputusan</th>' : '') + '</tr></thead><tbody data-body></tbody></table></div><div data-tambah></div></div>' +
        (draf ? '<div class="bilah-simpan"><span class="redup kecil-t" data-info>Belum ada perubahan</span><span class="tumbuh"></span><button type="button" class="btn" data-a="simpan" disabled>' + I('save') + 'Simpan hitungan</button><button type="button" class="btn primer" data-a="ajukan">' + I('send') + 'Ajukan ke supervisor</button></div>' : '');
      var body = ctx.el.querySelector('[data-body]'), cari = ctx.el.querySelector('[data-f=q]');
      function gambar() {
        var q = (cari && cari.value || '').toLowerCase(), h = '', tampil = 0;
        d.baris.forEach(function (b) {
          if (q && (b.nm + ' ' + b.kd + ' ' + b.arr + ' ' + b.lok + ' ' + b.rak).toLowerCase().indexOf(q) === -1) return; tampil++;
          var g = grup[b.kd], pertama = g[0].id === b.id, fj = hitungGrup(b.kd), buku = g[0].buku, sel = s.status === 'draf' ? (fj !== null && buku !== null ? Math.round((fj - buku) * 1000) / 1000 : null) : b.selisih;
          var v = fisikDari(b);
          h += '<tr data-id="' + e(b.id) + '"' + (b.baru ? ' class="baris-baru"' : '') + '><td class="utama-m" data-l="Material"><b>' + e(b.nm) + '</b><small class="mono">' + e(b.kd) + (b.baru ? ' · ditambahkan saat hitung' : '') + '</small></td>' +
            '<td data-l="ARR · lokasi · rak"><small style="margin:0">' + e([b.arr, b.lok, b.rak].filter(Boolean).join(' · ') || '—') + '</small></td>' +
            '<td class="n" data-l="Stok buku">' + (pertama ? (b.punyaBuku && buku !== null ? '<b>' + F.n(buku) + '</b> ' + e(b.sat || '') : '<span class="redup" data-tt="Belum ada stok awal untuk material ini di gedung ini">Belum ada</span>') : '<span class="redup">↑ digabung</span>') + '</td>' +
            '<td class="n" data-l="Fisik">' + (draf ? '<input class="inp-fisik" inputmode="decimal" autocomplete="off" data-fisik="' + e(b.id) + '" value="' + (v === null || v === undefined ? '' : String(v).replace('.', ',')) + '" placeholder="—" aria-label="Jumlah fisik ' + e(b.nm) + '">' : (v === null || v === '' ? '<span class="redup">—</span>' : '<b>' + F.n(v) + '</b>')) + '</td>' +
            '<td data-l="Selisih" data-sel>' + (pertama ? selisihPil(sel, s.status === 'draf' ? b.punyaBuku : b.punyaBuku, fj === null ? (s.status === 'draf' ? null : (b.fisik === null || b.fisik === '' ? null : b.fisik)) : fj) : '') + '</td>' +
            (s.status !== 'draf' ? '<td data-l="Keputusan">' + (pertama ? pilKep(b.keputusan) + (b.alasan ? '<small>' + e(b.alasan) + '</small>' : '') + aksiBaris(b) : '') + '</td>' : '') + '</tr>';
        });
        body.innerHTML = h || '<tr><td colspan="6">' + UI.kosong('Tidak ada baris', q ? 'Ubah kata kunci saringan.' : 'Cakupan sesi ini kosong.') + '</td></tr>';
        var ring = ctx.el.querySelector('[data-ring]'), nUbah = Object.keys(ubah).length + tambah.length, nH = d.baris.filter(function (b) { var v = fisikDari(b); return v !== null && v !== '' && v !== undefined; }).length;
        if (ring) ring.textContent = nH + ' dari ' + d.baris.length + ' baris dihitung' + (tampil !== d.baris.length ? ' · menampilkan ' + tampil : '') + (draf ? ' · Enter pindah ke baris berikutnya' : '');
        var info = ctx.el.querySelector('[data-info]'), bs = ctx.el.querySelector('[data-a=simpan]');
        if (info) { info.textContent = nUbah ? nUbah + ' perubahan belum disimpan' : 'Semua hitungan tersimpan'; info.classList.toggle('warn-t', !!nUbah); }
        if (bs) bs.disabled = !nUbah;
      }
      function aksiBaris(b) {
        if (s.status === 'diajukan' && admin && b.keputusan === 'menunggu') return '<span class="baris-f" style="margin-top:6px"><button type="button" class="btn primer mini" data-setuju="' + e(b.id) + '">Setujui</button><button type="button" class="btn mini" data-tolak="' + e(b.id) + '">Tolak</button></span>';
        if (s.status === 'selesai' && admin && b.keputusan === 'disetujui') return '<button type="button" class="btn hantu mini" data-batalsesuai="' + e(b.id) + '" style="margin-top:6px">' + I('undo-2', 'kecil') + 'Batalkan</button>';
        return '';
      }
      gambar();
      if (cari) cari.oninput = MR.U.debounce(gambar, 60);
      /* input fisik: catat perubahan, perbarui selisih baris itu saja (tanpa gambar ulang agar fokus tidak hilang) */
      ctx.on('input', '[data-fisik]', function (inp) {
        var b = d.baris.filter(function (x) { return x.id === inp.dataset.fisik; })[0], raw = inp.value.trim(), v = raw === '' ? '' : F.baca(raw);
        inp.classList.toggle('salah', raw !== '' && (v === null || v < 0));
        if (raw !== '' && (v === null || v < 0)) return;
        var asli = b.fisik === null || b.fisik === undefined ? '' : b.fisik;
        if (String(v) === String(asli)) delete ubah[b.id]; else ubah[b.id] = v;
        var g = grup[b.kd], tr = body.querySelector('tr[data-id="' + g[0].id + '"] [data-sel]'), fj = hitungGrup(b.kd), buku = g[0].buku;
        if (tr) tr.innerHTML = selisihPil(fj !== null && buku !== null ? Math.round((fj - buku) * 1000) / 1000 : null, g[0].punyaBuku, fj);
        var nUbah = Object.keys(ubah).length + tambah.length, info = ctx.el.querySelector('[data-info]'), bs = ctx.el.querySelector('[data-a=simpan]');
        if (info) { info.textContent = nUbah ? nUbah + ' perubahan belum disimpan' : 'Semua hitungan tersimpan'; info.classList.toggle('warn-t', !!nUbah); } if (bs) bs.disabled = !nUbah;
      });
      ctx.on('keydown', '[data-fisik]', function (inp, ev) {
        if (ev.key !== 'Enter' && ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return; ev.preventDefault();
        var semua = Array.prototype.slice.call(body.querySelectorAll('[data-fisik]')), i = semua.indexOf(inp), j = ev.key === 'ArrowUp' ? i - 1 : i + 1;
        if (semua[j]) { semua[j].focus(); semua[j].select(); } else if (ev.key === 'Enter') { var b2 = ctx.el.querySelector('[data-a=simpan]'); if (b2 && !b2.disabled) b2.focus(); }
      });
      ctx.on('focusin', '[data-fisik]', function (inp) { inp.closest('tr').classList.add('fokus'); });
      ctx.on('focusout', '[data-fisik]', function (inp) { inp.closest('tr').classList.remove('fokus'); });
      function gambarTambah() {
        var w = ctx.el.querySelector('[data-tambah]'); if (!w) return;
        w.innerHTML = tambah.length ? '<div class="kartu-isi"><h3 style="margin-bottom:8px">Barang ditemukan, belum ada di buku</h3>' + tambah.map(function (t, i) { return '<div class="baris-info"><span><b style="color:var(--tinta)">' + e(t.nm) + '</b> <span class="mono">' + e(t.kd) + '</span><br><small>' + e([t.arr, t.lok, t.rak].filter(Boolean).join(' · ') || 'tanpa ARR/lokasi') + '</small></span><span class="baris-f"><b>' + F.n(t.fisik) + '</b><button type="button" class="btn ikon hantu mini" data-hapus-tambah="' + i + '" aria-label="Hapus">' + I('x') + '</button></span></div>'; }).join('') + '<p class="redup kecil-t jeda-k">Tersimpan saat Anda menekan Simpan hitungan.</p></div>' : '';
      }
      ctx.on('click', '[data-hapus-tambah]', function (b) { tambah.splice(+b.dataset.hapusTambah, 1); gambarTambah(); gambar(); });
      function simpan(btn) {
        var baris = Object.keys(ubah).map(function (k) { return { id: k, fisik: ubah[k] === '' ? '' : ubah[k] }; });
        return UI.kerja(btn, function () { return T('opname.simpan', { id: s.id, baris: baris, tambah: tambah }, { sesudah: [['opname.detail', { id: s.id }]] }); });
      }
      ctx.aksi({
        simpan: function (b) { simpan(b).then(function (r) { UI.toast(r.n + ' baris hitungan tersimpan.', 'ok'); ubah = {}; tambah = []; MR.Router.muatUlang(); }).catch(function () { }); },
        ajukan: function (b) {
          var belum = d.baris.filter(function (x) { var v = fisikDari(x); return v === null || v === '' || v === undefined; }).length;
          UI.konfirmasi({ judul: 'Ajukan sesi ke supervisor?', html: 'Hitungan tidak bisa diubah setelah diajukan.' + (belum ? ' <b>' + belum + ' baris belum dihitung</b> dan akan berstatus "belum dihitung" (bukan nol).' : ''), ok: 'Ajukan' }).then(function (y) {
            if (!y) return;
            var pr = UI.proses('Mengajukan sesi opname', ['Menyimpan hitungan', 'Menghitung selisih terhadap buku stok', 'Mengirim ke supervisor']); pr.otomatis(650);
            var baris = Object.keys(ubah).map(function (k) { return { id: k, fisik: ubah[k] }; });
            var langkah = baris.length || tambah.length ? T('opname.simpan', { id: s.id, baris: baris, tambah: tambah }) : Promise.resolve();
            b.classList.add('memuat');
            langkah.then(function () { return T('opname.ajukan', { id: s.id }, { sesudah: [['opname.detail', { id: s.id }], ['opname.list', {}]] }); })
              .then(function (r) {
                b.classList.remove('memuat'); pr.selesai(); ubah = {}; tambah = []; App.segarBoot(); MR.Router.muatUlang();
                UI.toast(r.dihitung + ' baris diajukan. Kirim kabar ke supervisor?', 'ok', { aksi: { label: 'Draf WA', fn: function () { kirimWA(); } }, durasi: 8000 });
              }, function (er) { b.classList.remove('memuat'); pr.gagal(); UI.galat(er); });
          });
        },
        tambah: function () {
          var m = UI.modal({ judul: 'Barang belum ada di buku', sub: 'Untuk ARR atau lokasi baru yang ditemukan saat hitung fisik.', isi: '<form class="form" novalidate><div class="fld l4" data-k="kd"><label>Kode barang <span class="wajib">*</span></label><input class="inp" name="kd" list="dl-op"><datalist id="dl-op">' + (((Sesi.boot || {}).ref || {}).material || []).map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist><span class="galat"></span></div><div class="fld l2" data-k="fisik"><label>Jumlah fisik <span class="wajib">*</span></label><input class="inp angka" name="fisik" inputmode="decimal"><span class="galat"></span></div><div class="fld l2"><label>ARR</label><input class="inp" name="arr"></div><div class="fld l2"><label>Lokasi</label><input class="inp" name="lok"></div><div class="fld l2"><label>Rak</label><input class="inp" name="rak"></div></form>', kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Tambahkan</button>' });
          var f = m.el.querySelector('form');
          m.el.querySelector('[data-ok]').onclick = function () {
            var mat = (((Sesi.boot || {}).ref || {}).material || []).filter(function (x) { return x.kd === f.kd.value.trim(); })[0], v = F.baca(f.fisik.value), er = {};
            if (!mat) er.kd = 'Kode tidak ada di master material.'; if (v === null || v < 0) er.fisik = 'Isi angka ≥ 0.';
            if (Object.keys(er).length) return UI.tandaiGalat(f, er);
            tambah.push({ kd: mat.kd, nm: mat.nm, fisik: v, arr: f.arr.value.trim(), lok: f.lok.value.trim(), rak: f.rak.value.trim() }); m.tutup(); gambarTambah(); gambar();
          };
        },
        unduh: function () {
          UIX.XL.unduh('Lembar Opname ' + s.id + '.xlsx', { Lembar: [['ID Baris', 'Kode', 'Nama', 'ARR', 'Lokasi', 'Rak', 'Stok Buku', 'Fisik']].concat(d.baris.map(function (b) { var v = fisikDari(b); return [b.id, b.kd, b.nm, b.arr, b.lok, b.rak, b.buku === null ? '' : b.buku, v === null || v === undefined ? '' : v]; })) }).catch(UI.galat);
        },
        impor: function () {
          var inp = D.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xls,.csv';
          inp.onchange = function () {
            if (!inp.files[0]) return;
            UIX.XL.baca(inp.files[0]).then(function (rows) {
              var data = UIX.XL.petakan(rows, { id: ['id baris', 'id'], kd: ['kode', 'kode barang'], fisik: ['fisik', 'jumlah fisik'] }), n = 0, gagal = 0;
              data.forEach(function (r) {
                if (r.fisik === '' || r.fisik === undefined) return; var v = typeof r.fisik === 'number' ? r.fisik : F.baca(r.fisik);
                var b = d.baris.filter(function (x) { return r.id ? x.id === String(r.id) : x.kd === String(r.kd); })[0];
                if (!b || v === null || v < 0) { gagal++; return; } ubah[b.id] = v; n++;
              });
              gambar(); UI.toast(n + ' hitungan dimuat ke layar' + (gagal ? ', ' + gagal + ' baris dilewati' : '') + '. Periksa lalu tekan Simpan hitungan.', n ? 'ok' : 'warn', { durasi: 7000 });
            }).catch(UI.galat);
          };
          inp.click();
        },
        wa: kirimWA,
        batal: function () { UI.tanya({ judul: 'Batalkan sesi ' + s.id + '?', sub: 'Sesi ditandai dibatalkan (tidak dihapus). Stok tidak berubah.', label: 'Alasan', ok: 'Batalkan sesi', bahaya: true }).then(function (a) { if (a) T('opname.batal', { id: s.id, alasan: a }, { sesudah: [['opname.list', {}]] }).then(function () { UI.toast('Sesi dibatalkan.', 'ok'); App.segarBoot(); MR.Router.ke('opname'); }, UI.galat); }); },
        setujusemua: function (b) { putuskan(b, { semua: 'setuju' }, 'Semua penyesuaian disetujui. Stok gedung dihitung ulang.'); },
        tolaksemua: function () { UI.tanya({ judul: 'Tolak semua penyesuaian?', sub: 'Stok tidak berubah.', label: 'Alasan penolakan', ok: 'Tolak semua', bahaya: true }).then(function (a) { if (a) putuskan(null, { semua: 'tolak', alasan: a }, 'Semua penyesuaian ditolak.'); }); }
      });
      ctx.on('click', '[data-setuju]', function (b) { putuskan(b, { keputusan: [{ id: b.dataset.setuju, setuju: true }] }, 'Penyesuaian disetujui.'); });
      ctx.on('click', '[data-tolak]', function (b) { UI.tanya({ judul: 'Tolak penyesuaian ini?', label: 'Alasan penolakan', ok: 'Tolak', bahaya: true }).then(function (a) { if (a) putuskan(null, { keputusan: [{ id: b.dataset.tolak, setuju: false, alasan: a }] }, 'Penyesuaian ditolak.'); }); });
      ctx.on('click', '[data-batalsesuai]', function (b) { UI.tanya({ judul: 'Batalkan penyesuaian?', sub: 'Transaksi penyesuaian ditandai dibatalkan (tidak dihapus) dan stok kembali seperti sebelum opname.', label: 'Alasan', ok: 'Batalkan penyesuaian', bahaya: true }).then(function (a) { if (a) T('opname.batalPenyesuaian', { id: b.dataset.batalsesuai, alasan: a }, { sesudah: [['opname.detail', { id: s.id }]] }).then(function () { UI.toast('Penyesuaian dibatalkan.', 'ok'); segar(); }, UI.galat); }); });
      function putuskan(btn, p, pesan) {
        p.id = s.id;
        var jalan = function () { return T('opname.putuskan', p, { sesudah: [['opname.detail', { id: s.id }], ['opname.list', {}]] }); };
        (btn ? UI.kerja(btn, jalan) : jalan()).then(function (r) { UI.toast(pesan + (r.sisa ? ' ' + r.sisa + ' baris masih menunggu.' : ''), 'ok'); segar(); }, function (er) { if (!btn) UI.galat(er); });
      }
      function kirimWA() {
        var b = Sesi.boot || {}, sel = d.baris.filter(function (x) { return x.selisih !== null && x.selisih !== 0 && x.selisih !== ''; });
        var teks = 'Selamat ' + salam() + ' Pak/Bu,\n\nSesi stok opname *' + s.id + '* (' + s.gl + ', hitung ' + F.tgl(s.tg) + ') sudah diajukan dan menunggu persetujuan.\n\n' +
          '• Baris dihitung: ' + d.baris.filter(function (x) { return x.fisik !== null && x.fisik !== ''; }).length + ' dari ' + d.baris.length + '\n' +
          '• Material berselisih: ' + sel.length + (sel.length ? '\n' + sel.slice(0, 8).map(function (x) { return '   - ' + x.nm + ': ' + (x.selisih > 0 ? '+' : '') + F.n(x.selisih) + ' ' + (x.sat || ''); }).join('\n') : '') + '\n\n' +
          'Mohon ditinjau di menu Stok Opname.\nTerima kasih.\n— ' + ((Sesi.me || {}).nama || '');
        UIX.WA.buka('Kabari supervisor', teks, (b.setting || {}).wa_supervisor);
      }
    });
  }
  function salam() { var j = new Date(Date.now() + 7 * 3600000).getUTCHours(); return j < 11 ? 'pagi' : j < 15 ? 'siang' : j < 18 ? 'sore' : 'malam'; }
  function alurSesi(s) {
    var urut = ['draf', 'diajukan', 'selesai'], i = s.status === 'dibatalkan' ? -1 : urut.indexOf(s.status);
    var label = [['Hitung fisik', 'Operator mengisi jumlah fisik'], ['Diajukan', 'Menunggu keputusan supervisor'], ['Selesai', 'Penyesuaian tercatat']];
    if (i < 0) return '<div class="banner jeda-k" style="background:var(--isian)">' + I('ban') + '<span class="tumbuh">Sesi dibatalkan. ' + e(s.catatan || '') + '</span></div>';
    return '<ol class="langkah-wizard alur-opname" aria-label="Tahap sesi">' + label.map(function (l, j) { return '<li class="' + (j < i ? 'selesai' : j === i ? 'aktif' : '') + '"><i>' + (j < i ? I('check', 'kecil') : j + 1) + '</i><span><b>' + l[0] + '</b><small>' + l[1] + '</small></span></li>'; }).join('') + '</ol>';
  }
})(window, document);
