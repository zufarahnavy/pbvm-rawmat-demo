/* Dashboard (FR-13, PRD 7.5) */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F, G = UIX.G;
  function param(st) { return { gedung: st.gedung || '', projects: st.projects || [], selesai: !!st.selesai, acuan: st.acuan || '' }; }
  function kartuSaldo() {
    return '<div class="kartu"><div class="kartu-kepala"><div><h2>Cari Saldo Cepat</h2><p>Saldo per gedung, langsung saat mengetik</p></div>' + I('zap', 'besar') + '</div><div class="kartu-isi">' +
      '<div class="cari-f" style="position:relative"><span style="position:absolute;left:11px;top:11px;color:var(--redup)">' + I('search') + '</span><input class="inp" data-saldo-q placeholder="Nama di jadwal, nama ERP, atau kode" style="padding-left:36px" autocomplete="off" aria-label="Cari saldo material"></div><div data-saldo-hasil class="jeda-k"></div></div></div>';
  }
  function hasilSaldo(q) {
    q = (q || '').trim().toLowerCase(); var sal = (Sesi.boot || {}).saldo || [];
    if (!q) return '<p class="redup kecil-t">Contoh: CF1, DME 1L, atau kode PBM-RM-0201.</p>';
    var r = sal.filter(function (s) { return (s.nm + ' ' + s.kd + ' ' + s.al.join(' ')).toLowerCase().indexOf(q) > -1; }).slice(0, 4);
    if (!r.length) return '<p class="redup kecil-t">Tidak ditemukan. Material baru ditambahkan di Material & Stok.</p>';
    return r.map(function (s) { return '<div class="petak" style="display:block;margin-bottom:8px"><b>' + e(s.al[0] || s.nm) + '</b> <span class="redup kecil-t">' + e(s.nm) + '</span><div class="saldo-g">' + (Object.keys(s.g).length ? Object.keys(s.g).map(function (g) { var x = s.g[g]; return '<span>' + e(F.gL(g)) + ' <b>' + F.n(x.s) + '</b> ' + e(s.sat || '') + ' · ' + (x.asal === 'buku' ? 'buku stok' : 'Saldo Cepat') + ' · ' + F.tglP(x.tgl) + '</span>'; }).join('') : '<span>' + I('circle-question-mark', 'kecil') + 'Data stok belum ada</span>') + '</div></div>'; }).join('');
  }
  function aksiCepat() {
    var b = [['sinkron', 'refresh-cw', 'Sinkron sekarang', UIX.bolehTulis()], ['input', 'file-pen-line', 'Input Transaksi', App.boleh('input')], ['opname', 'clipboard-check', 'Mulai Stok Opname', UIX.bolehTulis()], ['saldo', 'zap', 'Cari Saldo Cepat', true], ['buat', 'plus', 'Buat Project', UIX.admin()], ['validasi', 'list-checks', 'Validasi Data', true]].filter(function (x) { return x[3]; });
    return '<div class="kartu"><div class="kartu-kepala"><h2>Aksi Cepat</h2></div><div class="kartu-isi"><div class="aksi-cepat">' + b.map(function (x) { return '<button type="button" data-a="cepat" data-x="' + x[0] + '"><i class="bulat">' + I(x[1]) + '</i>' + e(x[2]) + '</button>'; }).join('') + '</div></div></div>';
  }
  function kpi(d) {
    var k = d.kpi, kg = Object.keys(k.kurangPerG || {}).map(function (g) { return k.kurangPerG[g] + ' di ' + F.gL(g); }).join(' · ');
    var titik = ''; for (var i = 0; i < 10; i++) titik += '<i class="' + (i < Math.round((k.taut.persen || 0) / 10) ? 'isi' : '') + '"></i>';
    return '<div class="grid g4 kpi-baris">' +
      '<div class="kartu kpi masuk"><div class="kpi-atas"><span class="kpi-label">Kesiapan ' + d.hari + ' hari</span><span class="kpi-ikon hijau">' + I('package-check') + '</span></div><div class="kpi-nilai">' + (k.kesiapan === null ? '—' : F.n(k.kesiapan, 1) + '%') + '</div><div class="kpi-bawah"><span>' + k.nMaterial + ' material dibutuhkan · status Siap</span></div></div>' +
      '<button type="button" class="kartu kpi klik masuk-2" data-ke="kesiapan" style="text-align:left;font:inherit;color:inherit"><div class="kpi-atas"><span class="kpi-label">Material kurang</span><span class="kpi-ikon merah">' + I('triangle-alert') + '</span></div><div class="kpi-nilai ' + (k.kurang ? 'merah' : '') + '">' + k.kurang + '</div><div class="kpi-bawah"><span>' + (kg || 'Tidak ada yang kurang') + '</span></div></button>' +
      '<button type="button" class="kartu kpi klik masuk-3" data-ke="project" style="text-align:left;font:inherit;color:inherit"><div class="kpi-atas"><span class="kpi-label">Project berjalan</span><span class="kpi-ikon teal">' + I('clipboard-list') + '</span></div><div class="kpi-nilai">' + k.project + '</div><div class="kpi-bawah"><span>' + k.batch + ' batch aktif dalam ' + d.hari + ' hari</span></div></button>' +
      '<button type="button" class="kartu kpi klik masuk-4" data-ke="validasi?tab=taut" style="text-align:left;font:inherit;color:inherit"><div class="kpi-atas"><span class="kpi-label">Penautan project</span><span class="kpi-ikon">' + I('link') + '</span></div><div class="kpi-nilai">' + F.n(k.taut.persen, 1) + '%</div><div class="kpi-bawah" style="flex-direction:column;align-items:flex-start;gap:8px"><div class="titik-progres" aria-label="' + k.taut.persen + '% tertaut">' + titik + '</div><span>' + F.n(k.taut.tertaut) + ' dari ' + F.n(k.taut.total) + ' pengeluaran</span></div></button></div>';
  }
  function petak(d) {
    var s = d.kesegaran, t = s.terakhir || {}, tert = s.masukTertinggal;
    var g = d.gedung.map(function (x) { var cls = x.status === 'kurang' || x.status === 'kurang_gedung' ? 'bahaya' : x.status === 'siap' ? 'ok' : x.status === 'pas' ? 'warn' : ''; var lab = x.kategori === 'luar' ? 'Gedung luar, tanpa stok' : x.status === 'kosong' ? 'Tanpa kebutuhan 7 hari' : UIX.ST[x.status][0]; return '<div class="petak ' + cls + '">' + I(x.kategori === 'luar' ? 'building' : cls === 'ok' ? 'circle-check' : cls === 'bahaya' ? 'circle-x' : 'building-2') + '<div class="tumpuk"><b>' + e(x.label) + '</b><span>' + e(lab) + '</span></div></div>'; }).join('');
    var src = [['Keluar', t.keluar, false], ['Masuk', t.masuk, !!tert], ['Item Request', t.ir, false], ['Jadwal', t.jadwal, false]].map(function (x) { return '<div class="petak ' + (x[2] ? 'warn' : x[1] ? 'ok' : '') + '">' + I(x[2] ? 'triangle-alert' : 'calendar') + '<div class="tumpuk"><b>' + x[0] + '</b><span>' + (x[1] ? 'data s.d. ' + F.tgl(x[1]) : 'belum ada') + '</span></div></div>'; }).join('');
    return '<div class="petak-baris">' + g + '</div><div class="petak-baris jeda-k">' + src + '</div>';
  }
  function beban(d) {
    var hi = F.hariIni();
    return '<div class="beban">' + d.beban.map(function (x) { return '<div class="beban-hari' + (x.tg === hi ? ' hari-ini' : '') + '"><small>' + F.hari(x.tg) + ', ' + F.tglP(x.tg) + '</small><b>' + x.nTahap + ' tahap</b><div class="bilah ' + e(x.status) + '" data-tt="' + e(x.status ? 'Status material terburuk: <b>' + UIX.ST[x.status][0] + '</b>' : 'Tidak ada kebutuhan material') + '"></div><small style="display:block;margin-top:6px">' + (x.status ? e(UIX.ST[x.status][0]) : 'Tanpa kebutuhan') + '</small></div>'; }).join('') + '</div>';
  }
  function progres(d) {
    if (!d.progres.length && !d.agendaTerdekat.length) return '<p class="redup">Tidak ada batch berjalan atau agenda dalam 7 hari.</p>';
    return (d.progres.length ? '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Production Order</th><th>Project</th><th>Tahap kini</th><th>7 hari ke depan</th><th>Material</th></tr></thead><tbody>' + d.progres.map(function (p) { return '<tr><td class="utama-m" data-l="PO"><b>' + e(p.po) + '</b><small>' + e(F.gL(p.g)) + '</small></td><td data-l="Project"><a href="#/project/' + e(p.pid) + '">' + e(p.nama) + '</a></td><td data-l="Tahap kini">' + (p.kini ? '<span class="tahap ' + e(p.kini) + '">' + e(p.kini) + '</span>' : '<span class="redup">Belum mulai</span>') + '</td><td data-l="7 hari">' + p.depan.map(function (t) { return '<span class="tahap ' + e(t.tahap) + '" title="' + e(F.tgl(t.tg)) + '" style="margin:1px">' + e(t.tahap) + '</span>'; }).join('') + '</td><td data-l="Material">' + (p.status ? UIX.status(p.status) : '<span class="redup">—</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
      (d.agendaTerdekat.length ? '<h3 class="jeda" style="margin-bottom:8px">Agenda terdekat (Detail Jadwal)</h3>' + d.agendaTerdekat.map(function (a) { return '<div class="baris-info"><span>' + F.hari(a.tg) + ', ' + F.tglP(a.tg) + ' · ' + e(F.gL(a.g)) + '</span><b>' + e(a.keg) + (a.per ? ' <span class="redup">· ' + e(a.per) + '</span>' : '') + '</b></div>'; }).join('') : '');
  }
  function perhatian(d) {
    var p = d.perhatian, rows = [[p.belumKonf, 'Pengeluaran belum terkonfirmasi email', 'kualitas', G.spark(p.trenKonf)], [p.irMenunggu, 'Item Request In Review/Hold > 60 hari', 'ir?st=menunggu', ''], [p.tanpaRM.length, 'Project tanpa RawMat', 'project', '']];
    return '<div class="kartu"><div class="kartu-kepala"><div><h2>Perlu Perhatian</h2><p>Tren 30 hari untuk pengeluaran belum terkonfirmasi</p></div></div><div class="kartu-isi daftar-angka">' + rows.map(function (r) { return '<div class="item-klik" data-ke="' + r[2] + '" role="link" tabindex="0" style="border-radius:8px"><span class="besar' + (r[0] ? '' : ' nol') + '">' + r[0] + '</span><span>' + e(r[1]) + (r[2] === 'project' && p.tanpaRM.length ? '<br><small class="redup">' + p.tanpaRM.map(function (x) { return e(x.nama); }).join(', ') + '</small>' : '') + '</span>' + (r[3] || '<span></span>') + '</div>'; }).join('') + '</div></div>';
  }
  function kesegaran(d) {
    var s = d.kesegaran, sj = s.sinkron;
    return '<div class="kartu"><div class="kartu-kepala"><div><h2>Kesegaran Data</h2><p>Tanggal data terakhir tiap sumber</p></div>' + (App.boleh('input') ? '<a class="btn primer kecil" href="#/input?jenis=masuk">' + I('plus') + 'Catat barang masuk</a>' : '') + '</div><div class="kartu-isi">' +
      (s.masukTertinggal ? '<div class="banner warn" style="margin-bottom:12px">' + I('triangle-alert') + '<span class="tumbuh">' + e(s.masukTertinggal.teks) + '</span></div>' : '') +
      [['Transaksi keluar', s.terakhir.keluar], ['Barang masuk', s.terakhir.masuk], ['Item Request', s.terakhir.ir], ['Input aplikasi', s.terakhir.aplikasi]].map(function (x) { return '<div class="baris-info"><span>' + x[0] + '</span><b>' + (x[1] ? F.tgl(x[1]) : '—') + '</b></div>'; }).join('') +
      '<div class="baris-info"><span>Sinkron spreadsheet</span><b>' + (sj ? F.waktu(sj.waktu) + ' · ' + e(sj.status) : 'belum pernah') + '</b></div></div></div>';
  }
  function kartuOpname(d) {
    var o = d.opname; if (!o.terakhir && !o.menunggu) return '';
    return '<div class="kartu jeda-k item-klik" data-ke="opname" role="link" tabindex="0" style="padding:16px 20px;display:flex;align-items:center;gap:14px"><span class="kpi-ikon">' + I('clipboard-check') + '</span><div class="tumbuh"><b>Stok Opname</b><div class="redup kecil-t">' + (o.menunggu ? o.menunggu + ' sesi menunggu persetujuan supervisor' : 'Sesi terakhir ' + e(F.gL(o.terakhir.g)) + ', ' + F.tgl(o.terakhir.tg) + ' · ' + e(o.terakhir.status)) + '</div></div><span class="tautan-btn">Tinjau ' + I('chevron-right', 'kecil') + '</span></div>';
  }
  /* FR-13: tampil hanya bila modul Pengadaan Medium (opsional) sudah dipakai */
  function kartuMedium(d) {
    var m = d.medium; if (!m) return '';
    return '<div class="kartu jeda-k item-klik" data-ke="medium" role="link" tabindex="0" style="padding:16px 20px;display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span class="kpi-ikon">' + I('truck') + '</span><div class="tumbuh"><b>Pengadaan Medium</b><div class="redup kecil-t">' + m.total + ' item rencana berjalan</div></div>' +
      '<div class="baris-f" style="gap:18px">' + [['Terlambat', m.terlambat, 'var(--bahaya)'], ['Perlu perhatian', m.perhatian, 'var(--warn)'], ['Menunggu diterima', m.menunggu, 'var(--tinta)']].map(function (x) { return '<div style="text-align:center"><b style="font-size:18px;color:' + (x[1] ? x[2] : 'var(--redup)') + '">' + x[1] + '</b><div class="redup" style="font-size:11.5px">' + x[0] + '</div></div>'; }).join('') + '</div><span class="tautan-btn">Buka ' + I('chevron-right', 'kecil') + '</span></div>';
  }
  function waKurang(d) {
    var baris = d.kurangList.map(function (r) { return '• ' + r.nama + ' (' + F.gL(r.g) + '): stok ' + (r.S === null ? 'belum ada' : F.n(r.S)) + ', kebutuhan ' + F.n(r.B) + (r.habis ? ', habis ' + F.tglP(r.habis) : '') + (r.terkena.length ? ' — terkena: ' + r.terkena.map(F.pN).join(', ') : ''); }).join('\n');
    return '*Kesiapan Material PBVM*\nPer ' + F.tgl(d.acuan) + ' (jendela ' + d.hari + ' hari)\n\nMaterial kurang: ' + d.kurangList.length + '\n' + (baris || 'Tidak ada.') + '\n\nSumber: aplikasi Monitoring Raw Material PBVM';
  }

  MR.Router.daftar('dashboard', {
    judul: 'Dashboard', kerangka: 'dashboard',
    muat: function () { return [['dash.data', param({})]]; },
    render: function (ctx) {
      var st = ctx.st; st.kvs = st.kvs || 7;
      return Q('dash.data', param(st)).then(function (d) {
        if (ctx.basi()) return;
        var proj = ((Sesi.boot || {}).ref || {}).project || [];
        var chips = proj.filter(function (p) { return (st.selesai || p.st !== 'selesai') && (!st.gedung || p.g === st.gedung); }).map(function (p) { var on = (st.projects || []).indexOf(p.id) > -1; return '<button type="button" class="chip' + (on ? ' aktif' : '') + '" data-a="proj" data-id="' + e(p.id) + '" aria-pressed="' + on + '">' + e(p.nama) + ' <span class="sub">· ' + e(F.gL(p.g)) + '</span>' + (on ? I('check', 'kecil') : '') + '</button>'; }).join('');
        ctx.el.innerHTML = UIX.kepala({ remah: ['Area Kerja', 'Dashboard'], judul: 'Dashboard', sub: 'Kesiapan material, beban produksi, dan kesegaran data · acuan ' + F.tgl(d.acuan), pil: App.pilStatus(), aksi: UIX.segGedung(st.gedung) }) +
          '<div class="baris-f bungkus" style="margin:-6px 0 18px;gap:8px"><span class="redup kecil-t">Project:</span><button type="button" class="chip' + (!(st.projects || []).length ? ' aktif' : '') + '" data-a="proj" data-id="">Semua</button>' + chips + '<label class="sakelar kecil-t" style="margin-left:6px"><input type="checkbox" data-a2="selesai"' + (st.selesai ? ' checked' : '') + '><i></i>Tampilkan selesai</label></div>' +
          kpi(d) +
          '<div class="grid g-2-1 jeda"><div class="tumpuk" style="gap:var(--celah)"><div class="kartu masuk-2"><div class="kartu-kepala"><div><h2>Kebutuhan vs Stok per Material</h2><p>Stok (teal) dan kekurangan (oranye) terhadap kebutuhan</p></div><div class="segmen teal">' + [7, 14, 30].map(function (h) { return '<button type="button" data-a="kvs" data-h="' + h + '" class="' + (st.kvs === h ? 'aktif' : '') + '">' + h + ' hari</button>'; }).join('') + '</div></div><div class="kartu-isi"><div class="legenda" style="margin-bottom:8px"><span><i style="background:var(--seri-1)"></i>Stok</span><span><i style="background:var(--seri-2)"></i>Kurang</span><span><i style="background:var(--garis)"></i>Skala</span></div><div data-g="kvs"></div>' + petak(d) + '</div></div></div>' +
          '<div class="tumpuk" style="gap:var(--celah)">' + kartuSaldo() + aksiCepat() + '</div></div>' +
          '<div class="kartu jeda masuk-3"><div class="kartu-kepala"><div><h2>Beban 7 Hari</h2><p>Jumlah tahap produksi per hari dan status material terburuk</p></div>' + (d.kurangList.length ? '<button type="button" class="btn kecil" data-a="wa">' + I('message-circle') + 'Draf WA material kurang</button>' : '') + '</div><div class="kartu-isi">' + beban(d) + '<div class="jeda">' + progres(d) + '</div></div></div>' +
          '<div class="grid g2 jeda">' + perhatian(d) + '<div>' + kesegaran(d) + kartuOpname(d) + kartuMedium(d) + '</div></div>' +
          '<div class="grid g2 jeda"><div class="kartu"><div class="kartu-kepala"><div><h2>Transaksi per Bulan</h2><p>Jumlah baris masuk dan keluar RawMat</p></div><div class="legenda"><span><i style="background:var(--seri-1)"></i>Masuk</span><span><i style="background:var(--seri-2)"></i>Keluar</span></div></div><div class="kartu-isi"><div data-g="bulan"></div></div></div>' +
          '<div class="kartu"><div class="kartu-kepala"><div><h2>Distribusi Status Kesiapan</h2><p>' + d.kpi.nMaterial + ' material dalam ' + d.hari + ' hari</p></div></div><div class="kartu-isi">' + G.tumpuk(d.dist) +
          (d.kurangList.length ? '<div class="jeda"><h3 style="margin-bottom:6px">Material kurang</h3>' + d.kurangList.slice(0, 6).map(function (r) { return '<div class="baris-info"><span>' + e(r.nama) + ' · ' + e(F.gL(r.g)) + '</span><b>' + UIX.status(r.status) + '</b></div>'; }).join('') + '</div>' : '') + '</div></div></div>';
        var qs = ctx.el.querySelector('[data-saldo-q]'), hs = ctx.el.querySelector('[data-saldo-hasil]');
        hs.innerHTML = hasilSaldo(st.saldoQ || ''); if (st.saldoQ) qs.value = st.saldoQ;
        qs.addEventListener('input', function () { st.saldoQ = qs.value; hs.innerHTML = hasilSaldo(qs.value); });
        ctx.grafik(function () { var el = ctx.el.querySelector('[data-g=kvs]'); if (el) G.batang(el, d.kvs[st.kvs] || [], { tinggi: 270 }); var b = ctx.el.querySelector('[data-g=bulan]'); if (b) G.area(b, d.bulanan); });
        ctx.el.querySelector('[data-a2=selesai]').onchange = function (ev) { st.selesai = ev.target.checked; ctx.segar(); };
        ctx.aksi({
          gedung: function (t) { st.gedung = t.dataset.g; ctx.segar(); },
          proj: function (t) { var id = t.dataset.id; if (!id) st.projects = []; else { var a = (st.projects || []).slice(), i = a.indexOf(id); if (i > -1) a.splice(i, 1); else a.push(id); st.projects = a; } ctx.segar(); },
          kvs: function (t) { st.kvs = +t.dataset.h; ctx.el.querySelectorAll('[data-a=kvs]').forEach(function (b) { b.classList.toggle('aktif', b === t); }); G.batang(ctx.el.querySelector('[data-g=kvs]'), d.kvs[st.kvs] || [], { tinggi: 270 }); },
          wa: function () { UIX.WA.buka('Draf WA: material kurang', waKurang(d), ((Sesi.boot || {}).setting || {}).wa_supervisor); },
          cepat: function (t) {
            var x = t.dataset.x;
            if (x === 'sinkron') W.HAL.sinkronSekarang(t);
            else if (x === 'input') MR.Router.ke('input'); else if (x === 'opname') MR.Router.ke('opname?baru=1'); else if (x === 'saldo') { qs.focus(); }
            else if (x === 'buat') MR.Router.ke('project?buat=1'); else if (x === 'validasi') MR.Router.ke('validasi');
          }
        });
      });
    }
  });
})(window, document);
