/* Project & Production Order (FR-08) + Detail Project (FR-14) + Buat Project (wizard) */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F, G = UIX.G;
  var TAHAP = ['R', 'P1', 'P2', 'P3', 'P4', 'P5', 'I', 'H'];
  var SUMBER = { jadwal: ['Spreadsheet', 'file-spreadsheet'], aplikasi: ['Aplikasi', 'layers'], diadopsi: ['Diadopsi', 'git-merge'] };
  var STP = { aktif: ['Aktif', 'ok', 'circle-check'], rencana: ['Rencana', 'info', 'clock'], selesai: ['Selesai', 'abu', 'check-check'] };
  function pilSt(s) { var x = STP[s] || [s, 'abu', 'info']; return '<span class="pil kecil ' + x[1] + '">' + I(x[2]) + x[0] + '</span>'; }
  function tagSumber(s) { var x = SUMBER[s] || [s, 'info']; return '<span class="tag">' + I(x[1], 'kecil') + '&nbsp;' + x[0] + '</span>'; }

  /* ---------------- Daftar ---------------- */
  MR.Router.daftar('project', {
    judul: 'Project & Production Order', kerangka: 'tabel',
    muat: function (q) { return q && q.id ? [['project.detail', { id: q.id, acuan: '', hari: 30 }]] : [['project.list', {}]]; },
    render: function (ctx) { return ctx.arg[0] ? renderDetail(ctx, ctx.arg[0]) : renderDaftar(ctx); }
  });
  function renderDaftar(ctx) {
    var st = ctx.st;
    return Q('project.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var tampil = rows.filter(function (p) { return (st.selesai || p.status !== 'selesai') && (!st.gedung || p.g === st.gedung); });
      var adaBersama = tampil.some(function (p) { return p.bersama; });
      var jadwal = rows.filter(function (p) { return p.sumber === 'jadwal' && p.status !== 'selesai'; });
      ctx.el.innerHTML = UIX.kepala({ remah: ['Jadwal & Project', 'Project & Production Order'], judul: 'Project & Production Order', sub: 'Project produksi, alokasi gedung, dan Production Order (batch). Project dibuat dan ditutup oleh supervisor.', aksi: (UIX.admin() && jadwal.length ? '<button type="button" class="btn" data-a="adopsi">' + I('arrow-left-right') + 'Adopsi ke aplikasi</button>' : '') + (UIX.admin() ? '<button type="button" class="btn primer" data-a="buat" data-kunci="n">' + I('plus') + 'Buat Project <kbd class="petunjuk">N</kbd></button>' : '') }) +
        '<div class="kartu pad baris-f bungkus" style="justify-content:space-between;gap:12px">' + UIX.segGedung(st.gedung) + '<label class="sakelar"><input type="checkbox" data-sel' + (st.selesai ? ' checked' : '') + '><i></i>Tampilkan project selesai</label></div>' +
        (adaBersama ? '<div class="banner info jeda-k">' + I('info') + '<span class="tumbuh">Gedung yang memuat lebih dari satu project memakai stok bersama. Bila stok tidak cukup, alokasi mengikuti urutan tanggal kebutuhan.</span></div>' : '') +
        '<div class="grid g3 jeda">' + tampil.map(function (p, i) {
          return '<a class="kartu pad klik ' + (i < 4 ? 'masuk-' + (i + 1) : '') + '" href="#/project/' + e(p.id) + '" style="text-decoration:none;color:inherit;display:block"><div class="baris-f" style="justify-content:space-between;align-items:flex-start"><h2 style="font-size:17px">' + e(p.nama) + '</h2>' + pilSt(p.status) + '</div>' +
            '<div class="baris-f bungkus jeda-k" style="gap:6px"><span class="tag">' + I('building-2', 'kecil') + '&nbsp;' + e(p.gl || 'Gedung belum ditetapkan') + '</span>' + tagSumber(p.sumber) + (p.bersama ? '<span class="tag" title="Stok dipakai bersama">' + I('link', 'kecil') + '&nbsp;Stok bersama</span>' : '') + '</div>' +
            '<div class="baris-info jeda" style="border-top:1px solid var(--garis)"><span>' + I('calendar', 'kecil') + ' ' + (p.mulai ? F.tglP(p.mulai) + ' – ' + F.tgl(p.selesai) : 'Belum ada jadwal') + '</span><b>' + p.nPO + ' PO (batch)</b></div>' +
            '<div class="baris-f" style="justify-content:space-between;font-size:12.5px;color:var(--redup);margin-top:6px"><span>Progres PO</span><b style="color:var(--tinta)">' + p.progres + '%</b></div><div class="tumpuk-bar" style="height:6px;margin-top:6px;background:var(--garis)"><i style="flex:none;width:' + p.progres + '%;background:var(--merek)"></i></div>' +
            (!p.nKeb && p.status !== 'selesai' ? '<p class="kecil-t jeda-k" style="color:var(--merek-tua)">' + I('triangle-alert', 'kecil') + ' Belum ada kebutuhan RawMat</p>' : '') + '</a>';
        }).join('') + (UIX.admin() ? '<button type="button" class="kartu pad kosong" data-a="buat" style="border-style:dashed;cursor:pointer;font:inherit"><div class="ik-kosong">' + I('plus') + '</div><b>Project baru</b><span>Buat project dengan Production Order, tanggal R, dan kebutuhan per tahap.</span></button>' : '') + '</div>' +
        (!tampil.length && !UIX.admin() ? '<div class="kartu">' + UI.kosong('Belum ada project', 'Project muncul setelah sinkron tab Jadwal atau dibuat supervisor.') + '</div>' : '');
      ctx.el.querySelector('[data-sel]').onchange = function (ev) { st.selesai = ev.target.checked; ctx.segar(); };
      ctx.aksi({ gedung: function (t) { st.gedung = t.dataset.g; ctx.segar(); }, buat: function () { wizard(null); }, adopsi: function () { modalAdopsi(jadwal); } });
      if (ctx.q.buat && UIX.admin() && !st._buat) { st._buat = 1; setTimeout(function () { wizard(null); }, 150); }
    });
  }
  function modalAdopsi(daftar) {
    var m = UI.modal({ judul: 'Adopsi project ke aplikasi', sub: 'Project dari tab jadwal diambil menjadi project aplikasi (Production Order, tanggal R, template per tahap). Tab jadwal tidak dihapus.', isi: daftar.map(function (p) { return '<label class="petak" style="margin-bottom:8px;cursor:pointer"><input type="radio" name="p" value="' + e(p.id) + '" class="cek"><div class="tumpuk"><b>' + e(p.nama) + '</b><span>' + e(p.gl) + ' · ' + p.nPO + ' PO · ' + e(p.tab || '') + '</span></div></label>'; }).join(''), kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>' + I('git-merge') + 'Adopsi</button>' });
    m.el.querySelector('[data-ok]').onclick = function () {
      var pilih = m.el.querySelector('input[name=p]:checked'); if (!pilih) { UI.toast('Pilih project.', 'warn'); return; }
      UI.kerja(this, function () { return T('project.adopsi', { id: pilih.value }); }).then(function (r) { m.tutup(); UI.toast(r.po + ' PO dan ' + r.template + ' baris template diambil. ' + r.catatan, 'ok', { durasi: 7000 }); App.segarBoot(); MR.Router.ke('project/' + pilih.value); }).catch(function () { });
    };
  }

  /* ---------------- Detail ---------------- */
  function renderDetail(ctx, id) {
    var st = ctx.st[id] = ctx.st[id] || { tab: ctx.q.tab || 'ringkasan', hari: 30 };
    return Q('project.detail', { id: id, acuan: '', hari: st.hari }).then(function (d) {
      if (ctx.basi()) return;
      var p = d.info, admin = UIX.admin();
      var tabs = [['ringkasan', 'Ringkasan'], ['bahan', 'Persiapan Bahan'], ['trx', 'Transaksi', d.trx.length], ['ir', 'Item Request & Medium'], ['riwayat', 'Riwayat']];
      ctx.el.innerHTML = '<div class="kartu pad masuk"><div class="remah">' + I('house') + '<a href="#/project">Project & Production Order</a>' + I('chevron-right') + '<b>Detail Project</b></div>' +
        '<div class="kepala-hal" style="margin-bottom:6px"><div class="judul"><div class="baris-f bungkus"><h1>' + e(p.nama) + '</h1><span class="tag">' + I('building-2', 'kecil') + '&nbsp;' + e(p.gl || 'Gedung belum ditetapkan') + '</span>' + tagSumber(p.sumber) + pilSt(p.status) + '</div>' + (p.status === 'selesai' && p.alasan_tutup ? '<p class="kecil-t">Ditutup ' + F.waktu(p.ditutup) + ': ' + e(p.alasan_tutup) + '</p>' : '') + '</div>' +
        '<div class="aksi">' + (admin && p.sumber === 'jadwal' ? '<button type="button" class="btn primer" data-a="adopsi">' + I('git-merge') + 'Adopsi ke aplikasi</button>' : '') + (admin && p.sumber !== 'jadwal' ? '<button type="button" class="btn primer" data-a="ubahw">' + I('pencil') + 'Ubah project</button>' : '') + (admin && p.sumber === 'jadwal' ? '<button type="button" class="btn" data-a="ubah">' + I('pencil') + 'Gedung & status</button>' : '') +
        '<button type="button" class="btn" data-a="xlsx">' + I('download') + 'Unduh sheet jadwal (.xlsx)</button>' + (admin ? (p.status === 'selesai' ? '<button type="button" class="btn" data-a="buka">' + I('rotate-ccw') + 'Buka kembali</button>' : '<button type="button" class="btn bahaya" data-a="tutup">' + I('ban') + 'Tutup project</button>') : '') + '</div></div>' +
        '<div class="tab-hal" style="margin:6px 0 -20px;border-bottom:0">' + tabs.map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] ? '<span class="hitung">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div></div>' +
        (d.bersama.length ? '<div class="banner info jeda-k">' + I('link') + '<span class="tumbuh">Stok ' + e(p.gl) + ' dipakai bersama dengan ' + d.bersama.map(function (b) { return '<a href="#/project/' + e(b.id) + '">' + e(b.nama) + '</a>'; }).join(', ') + '. Bila stok tidak cukup, alokasi mengikuti urutan tanggal kebutuhan; tanggal sama → project yang mulai lebih awal didahulukan.</span></div>' : '') +
        '<div class="jeda" data-isi-tab></div>';
      var wadah = ctx.el.querySelector('[data-isi-tab]');
      ({ ringkasan: tabRingkasan, bahan: tabBahan, trx: tabTrx, ir: tabIR, riwayat: tabRiwayat })[st.tab](wadah, d, ctx, st);
      ctx.aksi({
        tab: function (t) { st.tab = t.dataset.t; ctx.segar(); },
        hari: function (t) { st.hari = +t.dataset.h; ctx.segar(); },
        adopsi: function (t) { UI.konfirmasi({ judul: 'Adopsi "' + p.nama + '" ke aplikasi?', pesan: 'Production Order, tanggal R, dan template per tahap diambil dari tab jadwal. Setelah ini kebutuhan dihitung dari aplikasi (tidak ganda). Tab jadwal tidak dihapus.', ok: 'Adopsi' }).then(function (y) { if (y) UI.kerja(t, function () { return T('project.adopsi', { id: p.id }); }).then(function (r) { UI.toast(r.po + ' PO dan ' + r.template + ' baris template diambil. ' + r.catatan, 'ok', { durasi: 7000 }); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); }); },
        ubahw: function () { wizard(d); },
        ubah: function () { modalUbah(d); },
        xlsx: function (t) { UI.kerja(t, function () { return unduhJadwal(d); }).catch(function () { }); },
        tutup: function (t) { UI.tanya({ judul: 'Tutup project "' + p.nama + '"?', sub: 'Project selesai tidak dihitung dalam kebutuhan gedung kecuali dipilih.', label: 'Alasan', baris: true, ok: 'Konfirmasi Tutup Project', bahaya: true }).then(function (a) { if (a) UI.kerja(t, function () { return T('project.tutup', { id: p.id, alasan: a }); }).then(function () { UI.toast('Project ditutup.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); }); },
        buka: function (t) { UI.kerja(t, function () { return T('project.tutup', { id: p.id, buka: true }); }).then(function () { UI.toast('Project dibuka kembali.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); }
      });
    });
  }
  function tabRingkasan(w, d, ctx) {
    var p = d.info, tot = Object.keys(d.dist).reduce(function (a, k) { return a + d.dist[k]; }, 0);
    w.innerHTML = '<div class="grid g4 kpi-baris">' +
      '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Total material</span><span class="kpi-ikon teal">' + I('boxes') + '</span></div><div class="kpi-nilai">' + tot + '</div><div class="kpi-bawah"><span>dibutuhkan ' + d.hari + ' hari ke depan</span></div></div>' +
      '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Material siap</span><span class="kpi-ikon hijau">' + I('circle-check') + '</span></div><div class="kpi-nilai">' + d.dist.siap + '</div><div class="kpi-bawah"><span>' + (tot ? Math.round(d.dist.siap * 100 / tot) : 0) + '% terpenuhi</span></div></div>' +
      '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Material kurang</span><span class="kpi-ikon merah">' + I('circle-x') + '</span></div><div class="kpi-nilai' + (d.dist.kurang + d.dist.kurang_gedung ? ' merah' : '') + '">' + (d.dist.kurang + d.dist.kurang_gedung) + '</div><div class="kpi-bawah"><span>termasuk kurang di gedung</span></div></div>' +
      '<div class="kartu kpi"><div class="kpi-atas"><span class="kpi-label">Distribusi status</span></div><div style="margin-top:auto">' + G.tumpuk(d.dist).replace('legenda jeda-k', 'legenda jeda-k kecil-t') + '</div></div></div>' +
      '<div class="grid g-2-1 jeda"><div class="kartu"><div class="kartu-kepala"><h2>Production Order</h2><span class="redup kecil-t">' + p.nPO + ' PO</span></div><div class="kartu-isi rapat">' + tabelPO(d) + '</div></div>' +
      '<div class="tumpuk" style="gap:var(--celah)"><div class="kartu"><div class="kartu-kepala"><h2>Info project</h2></div><div class="kartu-isi">' + [['Gedung', p.gl || '—'], ['Status', STP[p.status] ? STP[p.status][0] : p.status], ['Periode', p.mulai ? F.tgl(p.mulai) + ' – ' + F.tgl(p.selesai) : '—'], ['Target produksi', p.target_qty ? F.n(p.target_qty) + ' ' + (p.target_satuan || '') + (p.target_catatan ? ' · ' + p.target_catatan : '') : '—'], ['Sumber', (SUMBER[p.sumber] || [p.sumber])[0] + (p.tab ? ' · ' + p.tab : '')], ['Jarak tahap (hari dari R)', TAHAP.map(function (t) { return t + ' ' + (p.jarak[t] === undefined ? '–' : p.jarak[t]); }).join(' · ')], ['Catatan', p.catatan || '—']].map(function (x) { return '<div class="baris-info"><span>' + x[0] + '</span><b>' + e(x[1]) + '</b></div>'; }).join('') + '</div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h2>Agenda terdekat</h2></div><div class="kartu-isi">' + (d.agenda.length ? d.agenda.map(function (a) { return '<div class="baris-info"><span>' + F.hari(a.tg) + ', ' + F.tglP(a.tg) + '</span><b>' + e(a.keg) + (a.per ? '<br><small class="redup">' + e(a.per) + '</small>' : '') + '</b></div>'; }).join('') : '<p class="redup">Tidak ada agenda dari Detail Jadwal.</p>') + '</div></div>' +
      (d.masalahJadwal.length ? '<div class="kartu"><div class="kartu-kepala"><h2>Masalah jadwal</h2><span class="pil kecil bahaya">' + d.masalahJadwal.length + '</span></div><div class="kartu-isi">' + d.masalahJadwal.map(function (m) { return '<div class="banner bahaya" style="margin-bottom:8px;font-size:13px">' + I('circle-alert') + '<span class="tumbuh"><b>' + e(m.jenis) + '</b><br>' + e(m.detail) + (m.baris ? ' (baris ' + e(m.baris) + ')' : '') + '</span></div>'; }).join('') + '</div></div>' : '') + '</div></div>';
  }
  function tabelPO(d) {
    var po = d.po.filter(function (o) { return !o.kegiatan; });
    if (!po.length) return UI.kosong('Belum ada Production Order', 'Tambahkan PO lewat Ubah project.');
    return '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>PO (batch)</th><th>Jalur</th><th>Tanggal R</th><th>Tahap</th></tr></thead><tbody>' + po.map(function (o) { var r = o.tahap.filter(function (t) { return t.tahap === 'R'; })[0]; return '<tr><td class="utama-m" data-l="PO"><b>' + e(o.po) + '</b>' + (o.kb && o.kb !== o.po ? '<small class="mono">' + e(o.kb) + '</small>' : '') + '</td><td data-l="Jalur">' + e(o.jalur || '—') + '</td><td data-l="Tanggal R">' + (r ? F.tgl(r.tg) : '—') + '</td><td data-l="Tahap">' + o.tahap.map(function (t) { return '<span class="tahap ' + e(t.tahap) + '" style="margin:1px" data-tt="' + e(t.tahap + ' · ' + F.tgl(t.tg)) + '">' + e(t.tahap) + '</span>'; }).join('') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function tabBahan(w, d, ctx, st) {
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h2>Daftar Persiapan Bahan</h2><p>Kebutuhan project ini terhadap stok ' + e(d.info.gl) + ' · ' + F.tgl(d.acuan) + ' + ' + d.hari + ' hari</p></div><div class="segmen teal">' + [7, 14, 30, 60].map(function (h) { return '<button type="button" data-a="hari" data-h="' + h + '" class="' + (d.hari === h ? 'aktif' : '') + '">' + h + ' hari</button>'; }).join('') + '</div></div><div data-tb></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Saldo RawMat</h2><p>Stok gedung per material project ini, beserta ARR dan lokasi stok awal</p></div></div><div data-saldo></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Grid RawMat</h2><p>Kebutuhan harian project ini (intensitas warna = jumlah)</p></div><div class="legenda"><span>Rendah</span>' + [1, 2, 3, 4].map(function (i) { return '<i style="background:' + G.warnaHeat(i, 4) + '"></i>'; }).join('') + '<span>Tinggi</span></div></div><div class="kartu-isi">' + (d.grid.baris.length ? G.heat(d.grid.baris, d.grid.tanggal, { total: true }) : UI.kosong('Belum ada kebutuhan RawMat', 'Tambahkan template per tahap atau isi blok RawMat di tab jadwal.')) + '</div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.nama; }, per: 50, kosong: 'Tidak ada kebutuhan dalam jendela ini', kelasBaris: function (r) { return r.status === 'kurang' ? 'sorot' : ''; },
      kolom: [{ label: 'Material', render: function (r) { return '<b>' + e(r.nama) + '</b>' + (r.namaErp ? '<small>' + e(r.kd) + ' · ' + e(r.namaErp) + '</small>' : ''); } },
        { label: 'Kebutuhan project ini', n: 1, render: function (r) { return '<b>' + F.n(r.ini) + '</b> ' + e(r.sat || ''); } },
        { label: 'Kebutuhan project lain', n: 1, render: function (r) { return r.lain ? F.n(r.lain) : '<span class="redup">0</span>'; } },
        { label: 'Stok gedung', n: 1, render: function (r) { return r.S === null ? '<span class="redup">—</span>' : '<b>' + F.n(r.S) + '</b><small>' + (r.asal === 'buku' ? 'buku stok' : 'Saldo Cepat') + '</small>'; } },
        { label: 'Status', render: function (r) { return UIX.status(r.status); } },
        { label: 'Tanggal stok habis', render: function (r) { return r.habis ? '<b style="color:#B42318">' + F.tgl(r.habis) + '</b>' : '—'; } },
        { label: 'Project terkena', render: function (r) { return r.terkena.length ? r.terkena.map(function (x) { return '<span class="tag">' + e(F.pN(x)) + '</span>'; }).join(' ') : '—'; } }] }).set(d.persiapan);
    new UIX.Tabel(w.querySelector('[data-saldo]'), { kunci: function (r) { return r.nama; }, per: 50, kosong: 'Belum ada material',
      kolom: [{ label: 'Nama di jadwal', render: function (r) { return '<b>' + e(r.nama) + '</b>' + (r.kd ? '<small class="mono">' + e(r.kd) + '</small>' : '<small style="color:var(--merek-tua)">Belum dipetakan</small>'); } },
        { label: 'Stok', n: 1, render: function (r) { return r.S === null ? UIX.status('belum_ada') : '<b>' + F.n(r.S) + '</b>'; } }, { label: 'Asal', render: function (r) { return r.asal ? (r.asal === 'buku' ? 'Buku stok' : 'Saldo Cepat') + ' · ' + F.tgl(r.tgl) : '—'; } },
        { label: 'ARR · lokasi · rak', render: function (r) { return r.rinci.length ? r.rinci.slice(0, 3).map(function (x) { return '<small style="display:block">' + e([x.arr, x.lok, x.rak].filter(Boolean).join(' · ')) + ' (' + F.n(x.q) + ')</small>'; }).join('') : '—'; } }] }).set(d.saldo);
  }
  function tabTrx(w, d, ctx, st) {
    w.innerHTML = '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari barang, ARR, lot…" value="' + e(st.q || '') + '"></div><select class="inp" data-taut><option value="">Semua status tautan</option><option value="pasti">Pasti</option><option value="dikonfirmasi">Dikonfirmasi</option></select><span class="redup kecil-t">Ekspor Excel/PDF menyusul (tahap lanjutan)</span></div><div data-tb></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Pemasukan ' + e(d.info.gl) + ' (konteks)</h2><p>60 hari terakhir</p></div></div><div data-tb2></div></div>';
    var kol = [{ label: 'Tanggal', render: function (r) { return F.tgl(r.tg); } }, { label: 'Jenis', render: function (r) { return UIX.jenis(r.j); } }, { label: 'Barang', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + e(r.kd || '—') + '</small>'; } }, { label: 'Jumlah', n: 1, render: function (r) { return F.q(r.q, r.sat); } }, { label: 'Lokasi', render: function (r) { return e(r.lok || '—'); } }, { label: 'PO', render: function (r) { return e(r.po || '—'); } }, { label: 'Status tautan', render: function (r) { return UIX.taut(r.st); } }];
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.k; }, kolom: kol, kosong: 'Belum ada pengeluaran tertaut', kosongSub: 'Tautkan pengeluaran di Validasi Data → Penautan Project.', klik: function (r) { W.HAL.detailTrx(r.k); } });
    var sel = w.querySelector('[data-taut]'), inp = w.querySelector('[data-f=q]');
    function f() { st.q = inp.value; tb.set(d.trx.filter(function (r) { return (!sel.value || r.st === sel.value) && UIX.cocok(r.nm + ' ' + r.kd + ' ' + r.lot + ' ' + r.gin + ' ' + r.po, inp.value); }).sort(function (a, b) { return (b.tg || '').localeCompare(a.tg || ''); })); }
    inp.oninput = MR.U.debounce(f, 80); sel.onchange = f; f();
    new UIX.Tabel(w.querySelector('[data-tb2]'), { kunci: function (r) { return r.k; }, kolom: kol.slice(0, 5), kosong: 'Tidak ada pemasukan 60 hari terakhir' }).set(d.masukGedung.slice().reverse());
  }
  function tabIR(w) { w.innerHTML = '<div class="kartu">' + UI.kosong('Item Request, PR & Medium per project — Tahap B', 'Modul Item Request & PR (prioritas lanjutan) dan Pengadaan Medium (opsional) dikerjakan pada Tahap B. Data Item Request sudah tersinkron dan dipakai di Perlu Perhatian & Kualitas Data.', '<a class="btn kecil" href="#/kualitas">' + I('shield-check') + 'Lihat Kualitas Data</a>', 'shopping-cart') + '</div>'; }
  function tabRiwayat(w, d) {
    w.innerHTML = '<div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.waktu + r.aksi; }, kosong: 'Belum ada riwayat', kolom: [{ label: 'Waktu', render: function (r) { return F.waktu(r.waktu); } }, { label: 'Pengguna', k: 'user' }, { label: 'Aksi', render: function (r) { return '<span class="tag">' + e(r.aksi) + '</span>'; } }, { label: 'Detail', render: function (r) { return '<small style="max-width:420px;white-space:normal">' + e(r.alasan || r.sesudah || '') + '</small>'; } }] }).set(d.riwayat);
  }
  function modalUbah(d) {
    var p = d.info, m = UI.modal({ judul: 'Ubah gedung & status', sub: e(p.nama) + ' (dari tab jadwal)', isi: '<form class="form" novalidate><div class="fld l3" data-k="gedung"><label>Gedung</label><select class="inp" name="gedung"><option value="">— Belum ditetapkan —</option>' + UIX.opsiGedung(p.g) + '</select></div><div class="fld l3"><label>Status</label><select class="inp" name="status">' + ['rencana', 'aktif', 'selesai'].map(function (s) { return '<option' + (p.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div class="fld"><label>Catatan</label><textarea class="inp" name="catatan" rows="2">' + e(p.catatan || '') + '</textarea></div></form>', kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () { UI.kerja(this, function () { return T('project.ubah', { id: p.id, gedung: f.gedung.value, status: f.status.value, catatan: f.catatan.value }); }, { form: f }).then(function () { m.tutup(); UI.toast('Project diperbarui.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); };
  }
  function unduhJadwal(d) {
    var tg = [], s = {}; d.po.forEach(function (o) { o.tahap.forEach(function (t) { s[t.tg] = 1; }); }); d.kebPO.forEach(function (k) { s[k[1]] = 1; }); tg = Object.keys(s).sort();
    if (!tg.length) throw new Error('Project belum punya jadwal.');
    var semua = []; for (var x = tg[0]; x <= tg[tg.length - 1]; x = F.tambahHari(x, 1)) semua.push(x);
    var NB = ['', 'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'], bAkhir = '';
    var r1 = [d.info.nama], r2 = [d.info.gl]; semua.forEach(function (t) { var b = t.slice(0, 7); r1.push(b !== bAkhir ? NB[+t.slice(5, 7)] + ' ' + t.slice(0, 4) : ''); bAkhir = b; r2.push(+t.slice(8, 10)); }); r1.push(''); r2.push('Total');
    var aoa = [r1, r2];
    d.po.forEach(function (o) {
      var row = [o.kegiatan ? (o.po || 'Kegiatan') : (o.po + (o.kb && o.kb !== o.po ? ' ' + o.kb : ''))]; semua.forEach(function (t) { var h = o.tahap.filter(function (z) { return z.tg === t; })[0]; row.push(h ? (h.tahap === 'KEGIATAN' ? 'x' : h.tahap) : ''); }); aoa.push(row);
      if (o.kegiatan) return; aoa.push(['RawMat']);
      var mat = {}; d.kebPO.filter(function (k) { return k[0] === o.po; }).forEach(function (k) { (mat[k[2]] = mat[k[2]] || {})[k[1]] = (mat[k[2]][k[1]] || 0) + k[3]; });
      Object.keys(mat).sort().forEach(function (n) { var tot = 0, rr = [n]; semua.forEach(function (t) { var v = mat[n][t] || ''; if (v) tot += v; rr.push(v); }); rr.push(tot); aoa.push(rr); }); aoa.push([]);
    });
    var lembar = {}; lembar['Jadwal ' + d.info.nama] = aoa;
    return UIX.XL.unduh('Jadwal ' + d.info.nama.replace(/[^\w\s.-]/g, '') + '.xlsx', lembar).then(function () { MR.UI.toast('Sheet jadwal diunduh.', 'ok'); });
  }

  /* ---------------- Wizard Buat / Ubah Project ---------------- */
  function wizard(d) {
    var b = Sesi.boot || {}, ubah = !!d, info = d ? d.info : {}, jarak = Object.assign({}, (d && d.info.jarak) || (b.setting || {}).jarak || {});
    var S = { langkah: 0, info: { nama: info.nama || '', gedung: info.g || '', status: info.status || 'aktif', target_qty: info.target_qty || '', target_satuan: info.target_satuan || 'batch', target_catatan: info.target_catatan || '', catatan: info.catatan || '' },
      batch: d ? d.batch.map(function (x) { return Object.assign({}, x); }) : [{ kode_batch: '', jalur: '', tanggal_r: '' }], jarak: jarak, tpl: [] };
    if (d) d.template.forEach(function (t) { var r = S.tpl.filter(function (x) { return x.nama === t.nama_di_jadwal; })[0]; if (!r) { r = { nama: t.nama_di_jadwal, v: {} }; S.tpl.push(r); } r.v[t.tahap] = t.jumlah; });
    if (!S.tpl.length) S.tpl.push({ nama: '', v: {} });
    var LANGKAH = ['Info project', 'Production Order', 'Template RawMat per tahap', 'Medium (opsional)'];
    var m = UI.laci({ judul: ubah ? 'Ubah Project' : 'Buat Project Baru', lebar: true, sub: 'Kebutuhan dihitung otomatis: batch × tahap × jumlah.', atas: '<div class="langkah-wizard" data-lw></div>', isi: '', kaki: '<button type="button" class="btn hantu" data-tutup>Batal</button><span class="tumbuh"></span><button type="button" class="btn" data-mundur>Kembali</button><button type="button" class="btn primer" data-maju>Lanjut</button>', tanpaTutupLuar: true });
    var isi = m.isi, lw = m.el.querySelector('[data-lw]'), bMaju = m.el.querySelector('[data-maju]'), bMundur = m.el.querySelector('[data-mundur]');
    function namaList() { return '<datalist id="dl-nama">' + (b.namaJadwal || []).concat((b.saldo || []).reduce(function (a, s) { return a.concat(s.al); }, [])).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).map(function (n) { return '<option value="' + e(n) + '">'; }).join('') + '</datalist>'; }
    function baca() {
      var f = isi.querySelector('form'); if (!f) return;
      if (S.langkah === 0) ['nama', 'gedung', 'status', 'target_qty', 'target_satuan', 'target_catatan', 'catatan'].forEach(function (k) { if (f[k]) S.info[k] = f[k].value; });
      if (S.langkah === 1) { S.batch = Array.prototype.map.call(isi.querySelectorAll('[data-b]'), function (tr, i) { return Object.assign(S.batch[i] || {}, { kode_batch: tr.querySelector('[name=kb]').value.trim(), jalur: tr.querySelector('[name=jl]').value, tanggal_r: tr.querySelector('[name=tr]').value }); }); TAHAP.forEach(function (t) { var v = f['j_' + t].value; S.jarak[t] = v === '' ? '' : +v; }); }
      if (S.langkah === 2) { S.tpl = Array.prototype.map.call(isi.querySelectorAll('[data-t]'), function (tr) { var r = { nama: tr.querySelector('[name=nm]').value.trim(), v: {} }; TAHAP.forEach(function (t) { var v = F.baca(tr.querySelector('[name=t_' + t + ']').value); if (v) r.v[t] = v; }); return r; }); if (!S.tpl.length) S.tpl.push({ nama: '', v: {} }); }
      if (S.langkah === 3) isi.querySelectorAll('[data-m]').forEach(function (tr, i) { S.batch[i].medium_tipe = tr.querySelector('[name=mt]').value; S.batch[i].medium_bets = tr.querySelector('[name=mb]').value; });
    }
    function gambar() {
      lw.innerHTML = LANGKAH.map(function (l, i) { return '<div class="' + (i < S.langkah ? 'selesai' : i === S.langkah ? 'aktif' : '') + '"><i>' + (i < S.langkah ? I('check', 'kecil') : i + 1) + '</i>' + l + '</div>'; }).join('');
      bMundur.style.visibility = S.langkah ? '' : 'hidden'; bMaju.textContent = S.langkah === 3 ? (ubah ? 'Simpan perubahan' : 'Simpan project') : 'Lanjut';
      if (S.langkah === 0) isi.innerHTML = '<form class="form" novalidate><div class="fld" data-k="nama"><label>Nama project <span class="wajib">*</span></label><input class="inp" name="nama" value="' + e(S.info.nama) + '" placeholder="mis. nPSH Uji Skala"><span class="galat"></span></div>' +
        '<div class="fld l3" data-k="gedung"><label>Gedung <span class="wajib">*</span></label><select class="inp" name="gedung"><option value="">Pilih gedung…</option>' + UIX.opsiGedung(S.info.gedung) + '<option value="lain"' + (S.info.gedung === 'lain' ? ' selected' : '') + '>Gedung lain (tanpa stok)</option></select><span class="galat"></span><span class="bantu">Project tanpa gedung tidak dihitung terhadap stok mana pun.</span></div>' +
        '<div class="fld l3"><label>Status</label><select class="inp" name="status">' + ['rencana', 'aktif'].map(function (s) { return '<option' + (S.info.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld l2"><label>Target produksi</label><input class="inp angka" name="target_qty" inputmode="decimal" value="' + e(S.info.target_qty) + '"></div><div class="fld l2"><label>Satuan</label><input class="inp" name="target_satuan" value="' + e(S.info.target_satuan) + '"></div><div class="fld l2"><label>Catatan target</label><input class="inp" name="target_catatan" value="' + e(S.info.target_catatan) + '"></div>' +
        '<div class="fld"><label>Catatan</label><textarea class="inp" name="catatan" rows="2">' + e(S.info.catatan) + '</textarea></div></form>';
      if (S.langkah === 1) isi.innerHTML = '<form novalidate><h3>Production Order (batch)</h3><p class="redup kecil-t" style="margin:4px 0 12px">Kode batch teks bebas (mis. nPSH-B0126 atau nPOL1 B0127CT-T). Tanggal R = Revival.</p><div class="grid-inp"><table><thead><tr><th style="text-align:left;padding-left:12px">#</th><th>Kode batch</th><th>Jalur</th><th>Tanggal R</th><th></th></tr></thead><tbody>' +
        S.batch.map(function (x, i) { return '<tr data-b><td>' + (i + 1) + '</td><td><input name="kb" value="' + e(x.kode_batch) + '" style="text-align:left;min-width:150px" placeholder="nPSH-B0127"></td><td><select name="jl" class="inp" style="height:34px">' + ['', 'GC', 'GG', 'SF'].map(function (j) { return '<option' + (x.jalur === j ? ' selected' : '') + ' value="' + j + '">' + (j || '—') + '</option>'; }).join('') + '</select></td><td><input type="date" name="tr" value="' + e(x.tanggal_r) + '" style="min-width:140px"></td><td><button type="button" class="btn ikon hantu kecil" data-hapus-b="' + i + '" aria-label="Hapus PO">' + I('x') + '</button></td></tr>'; }).join('') +
        '</tbody></table></div><div data-k="batch" class="fld"><span class="galat"></span></div><button type="button" class="btn kecil jeda-k" data-tambah-b>' + I('plus') + 'Tambah PO</button>' +
        '<h3 class="jeda">Jarak antar tahap (hari dari R)</h3><p class="redup kecil-t" style="margin:4px 0 10px">Bawaan diambil dari pola Jadwal FBS GAMMA; boleh diubah.</p><div class="grid-inp"><table><thead><tr>' + TAHAP.map(function (t) { return '<th>' + t + '</th>'; }).join('') + '</tr></thead><tbody><tr>' + TAHAP.map(function (t) { return '<td><input name="j_' + t + '" inputmode="numeric" value="' + e(S.jarak[t] === undefined ? '' : S.jarak[t]) + '"></td>'; }).join('') + '</tr></tbody></table></div></form>';
      if (S.langkah === 2) isi.innerHTML = '<form novalidate>' + namaList() + '<div class="baris-f" style="justify-content:space-between"><div><h3>Template kebutuhan RawMat per batch</h3><p class="redup kecil-t" style="margin-top:4px">Jumlah standar per tahap untuk 1 batch. Nama = nama di jadwal (alias material).</p></div><span class="tag">' + S.batch.length + ' batch</span></div><div class="grid-inp jeda-k"><table><thead><tr><th style="text-align:left;padding-left:12px">Material</th>' + TAHAP.map(function (t) { return '<th>' + t + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
        S.tpl.map(function (r, i) { return '<tr data-t><td><input name="nm" list="dl-nama" value="' + e(r.nama) + '" style="text-align:left;min-width:130px" placeholder="mis. DME 1L"></td>' + TAHAP.map(function (t) { return '<td><input name="t_' + t + '" inputmode="decimal" value="' + e(r.v[t] || '') + '"></td>'; }).join('') + '<td><button type="button" class="btn ikon hantu kecil" data-hapus-t="' + i + '" aria-label="Hapus baris">' + I('x') + '</button></td></tr>'; }).join('') +
        '</tbody></table></div><button type="button" class="btn kecil jeda-k" data-tambah-t>' + I('plus') + 'Tambah material</button><div class="jeda" data-pratinjau></div></form>';
      if (S.langkah === 3) isi.innerHTML = '<form novalidate><h3>Medium (opsional)</h3><p class="redup kecil-t" style="margin:4px 0 12px">Tipe master medium dan jumlah bets per PO. Modul Pengadaan Medium (opsional) memakai data ini pada Tahap B.</p><div class="grid-inp"><table><thead><tr><th style="text-align:left;padding-left:12px">PO</th><th>Tipe master medium</th><th>Jumlah bets</th></tr></thead><tbody>' + S.batch.map(function (x) { return '<tr data-m><td>' + e(x.kode_batch || '—') + (x.jalur ? ' ' + e(x.jalur) : '') + '</td><td><input name="mt" value="' + e(x.medium_tipe || '') + '" style="text-align:left"></td><td><input name="mb" inputmode="numeric" value="' + e(x.medium_bets || '') + '"></td></tr>'; }).join('') + '</tbody></table></div><div class="jeda" data-pratinjau></div></form>';
      var pv = isi.querySelector('[data-pratinjau]'); if (pv) pratinjau(pv);
    }
    function pratinjau(el) {
      var nB = S.batch.filter(function (x) { return x.kode_batch; }).length, rows = S.tpl.filter(function (r) { return r.nama; }).map(function (r) { var t = 0; TAHAP.forEach(function (x) { t += +r.v[x] || 0; }); return [r.nama, t, t * nB]; });
      el.innerHTML = rows.length ? '<div class="banner info">' + I('info') + '<span class="tumbuh"><b>Pratinjau total kebutuhan</b> (' + nB + ' batch × per batch): ' + rows.map(function (r) { return e(r[0]) + ' ' + F.n(r[2]); }).join(' · ') + '</span></div>' : '';
    }
    isi.addEventListener('click', function (ev) {
      var t = ev.target.closest('button'); if (!t) return; baca();
      if (t.hasAttribute('data-tambah-b')) { S.batch.push({ kode_batch: '', jalur: '', tanggal_r: '' }); gambar(); }
      else if (t.dataset.hapusB !== undefined) { S.batch.splice(+t.dataset.hapusB, 1); if (!S.batch.length) S.batch.push({ kode_batch: '', jalur: '', tanggal_r: '' }); gambar(); }
      else if (t.hasAttribute('data-tambah-t')) { S.tpl.push({ nama: '', v: {} }); gambar(); var rows = isi.querySelectorAll('[data-t] [name=nm]'); rows[rows.length - 1].focus(); }
      else if (t.dataset.hapusT !== undefined) { S.tpl.splice(+t.dataset.hapusT, 1); if (!S.tpl.length) S.tpl.push({ nama: '', v: {} }); gambar(); }
    });
    isi.addEventListener('input', MR.U.debounce(function () { if (S.langkah === 2) { baca(); var pv = isi.querySelector('[data-pratinjau]'); if (pv) pratinjau(pv); } }, 200));
    bMundur.onclick = function () { baca(); S.langkah = Math.max(0, S.langkah - 1); gambar(); };
    bMaju.onclick = function () {
      baca(); var f = isi.querySelector('form');
      if (S.langkah === 0) { var g = {}; if (!S.info.nama.trim()) g.nama = 'Nama project wajib diisi.'; if (!S.info.gedung) g.gedung = 'Pilih gedung atau "Gedung lain".'; if (Object.keys(g).length) return UI.tandaiGalat(f, g); }
      if (S.langkah === 1) { var ok = S.batch.filter(function (x) { return x.kode_batch && /^\d{4}-\d{2}-\d{2}$/.test(x.tanggal_r || ''); }); if (!ok.length || ok.length !== S.batch.filter(function (x) { return x.kode_batch || x.tanggal_r; }).length) return UI.tandaiGalat(f, { batch: 'Setiap PO wajib punya kode batch dan Tanggal R.' }); }
      if (S.langkah < 3) { S.langkah++; gambar(); return; }
      var template = []; S.tpl.forEach(function (r) { if (!r.nama) return; TAHAP.forEach(function (t) { if (r.v[t]) template.push({ nama_di_jadwal: r.nama, tahap: t, jumlah: r.v[t] }); }); });
      var payload = Object.assign({ id: d ? d.info.id : '', jarak: S.jarak, batch: S.batch.filter(function (x) { return x.kode_batch; }), template: template }, S.info);
      UI.kerja(bMaju, function () { return T('project.simpan', payload); }).then(function (r) { m.tutup(); UI.toast(ubah ? 'Project diperbarui.' : 'Project dibuat. Kebutuhan dihitung otomatis.', 'ok'); App.segarBoot(); MR.Router.ke('project/' + r.id); if (ubah) MR.Router.muatUlang(); }).catch(function (er) { if (er.fields) { var k = Object.keys(er.fields)[0]; S.langkah = /batch/.test(k) ? 1 : 0; gambar(); UI.tandaiGalat(isi.querySelector('form'), er.fields); } });
    };
    gambar();
  }
  W.HAL = W.HAL || {}; W.HAL.wizardProject = wizard;
})(window, document);
