/* Jadwal Produksi & Detail Jadwal (FR-16) — tata letak mengikuti aplikasi trial:
 * satu project dipilih, bagan Gantt per Production Order, Grid RawMat (total per item),
 * Detail Jadwal Harian per hari. Periode (Seluruh project / Harian / Bulanan / Tahunan /
 * Rentang bulan) berlaku untuk Gantt dan Detail Jadwal Harian. Semua data datang dari
 * satu panggilan jadwal.data, jadi ganti project/periode/gedung tidak memanggil server. */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F, G = UIX.G;
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MODE = [['proyek', 'Seluruh periode project'], ['harian', 'Harian'], ['bulanan', 'Bulanan'], ['tahunan', 'Tahunan'], ['rentang', 'Rentang bulan']];

  function akhirBulan(ym) { var p = ym.split('-'), d = new Date(Date.UTC(+p[0], +p[1], 0)); return ym + '-' + ('0' + d.getUTCDate()).slice(-2); }
  function geserBulan(ym, n) { var p = ym.split('-'), m = +p[0] * 12 + (+p[1] - 1) + n; return Math.floor(m / 12) + '-' + ('0' + (m % 12 + 1)).slice(-2); }
  function selisihBulan(a, b) { var x = a.split('-'), y = b.split('-'); return (+y[0] * 12 + +y[1]) - (+x[0] * 12 + +x[1]); }
  /* Rentang tanggal [dari, sampai] untuk periode yang dipilih */
  function rentang(per, p, acuan) {
    if (per.mode === 'harian') return [per.tg, per.tg];
    if (per.mode === 'bulanan') return [per.bln + '-01', akhirBulan(per.bln)];
    if (per.mode === 'tahunan') return [per.thn + '-01-01', per.thn + '-12-31'];
    if (per.mode === 'rentang') { var a = per.dari <= per.sampai ? per.dari : per.sampai, b = per.dari <= per.sampai ? per.sampai : per.dari; return [a + '-01', akhirBulan(b)]; }
    return p && p.mulai ? [p.mulai, p.selesai || p.mulai] : [acuan, F.tambahHari(acuan, 30)];
  }
  function labelRentang(r) { return r[0] === r[1] ? F.hari(r[0]) + ', ' + F.tgl(r[0]) : F.tglP(r[0]) + (r[0].slice(0, 4) !== r[1].slice(0, 4) ? ' ' + r[0].slice(0, 4) : '') + ' – ' + F.tgl(r[1]); }
  function opsiBulan(v) { return BULAN.map(function (b, i) { var m = ('0' + (i + 1)).slice(-2); return '<option value="' + m + '"' + (v === m ? ' selected' : '') + '>' + b + '</option>'; }).join(''); }
  function opsiTahun(tahun, v) { return tahun.map(function (y) { return '<option' + (String(y) === String(v) ? ' selected' : '') + '>' + y + '</option>'; }).join(''); }
  function warnaG(g) { return /43/.test(g || '') ? 'g43' : /36/.test(g || '') ? 'g36' : 'glain'; }
  function statusP(p, acuan) {
    if (p.status === 'selesai') return ['Selesai', 'abu'];
    if (p.mulai && p.mulai > acuan) return ['Akan datang', 'info'];
    if (p.selesai && p.selesai < acuan) return ['Lewat jadwal · belum ditutup', 'warn'];
    return ['Berjalan', 'ok'];
  }
  function sumberLabel(p) { return p.status === 'selesai' ? 'Project selesai' : p.sumber === 'jadwal' ? 'Dari spreadsheet · baca saja' : 'Dibuat di aplikasi'; }

  MR.Router.daftar('jadwal', {
    judul: 'Jadwal Produksi', kerangka: 'tabel',
    muat: function () { return [['jadwal.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st;
      return Q('jadwal.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var acuan = d.acuan;
        var per = st.per = st.per || { mode: 'proyek', tg: acuan, bln: acuan.slice(0, 7), thn: acuan.slice(0, 4), dari: acuan.slice(0, 7), sampai: geserBulan(acuan.slice(0, 7), 2) };
        var projs = d.projects.filter(function (x) { return !st.gedung || x.g === st.gedung; })
          .sort(function (a, b) { return ((a.status === 'selesai') - (b.status === 'selesai')) || ((b.mulai || '') < (a.mulai || '') ? -1 : (b.mulai || '') > (a.mulai || '') ? 1 : 0); });
        if (!projs.some(function (x) { return x.id === st.project; })) st.project = projs[0] ? projs[0].id : '';
        var p = projs.filter(function (x) { return x.id === st.project; })[0];
        var r = rentang(per, p, acuan);
        var tahun = {}; [acuan.slice(0, 4)].concat(d.projects.map(function (x) { return (x.mulai || '').slice(0, 4); }), d.projects.map(function (x) { return (x.selesai || '').slice(0, 4); }), d.agenda.map(function (a) { return (a.tg || '').slice(0, 4); }))
          .forEach(function (y) { if (/^\d{4}$/.test(y)) tahun[y] = 1; });
        tahun[+acuan.slice(0, 4) + 1] = 1; tahun = Object.keys(tahun).sort();

        var kendali = '<div class="fld" style="width:220px;max-width:100%"><label>Periode</label><select class="inp" data-p="mode">' + MODE.map(function (m) { return '<option value="' + m[0] + '"' + (per.mode === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></div>';
        if (per.mode === 'harian') kendali += '<div class="fld" style="width:170px"><label>Tanggal</label><input type="date" class="inp" data-p="tg" value="' + e(per.tg) + '"></div>';
        if (per.mode === 'bulanan') kendali += '<div class="fld" style="width:150px"><label>Bulan</label><select class="inp" data-p="bln_m">' + opsiBulan(per.bln.slice(5)) + '</select></div><div class="fld" style="width:104px"><label>Tahun</label><select class="inp" data-p="bln_y">' + opsiTahun(tahun, per.bln.slice(0, 4)) + '</select></div>';
        if (per.mode === 'tahunan') kendali += '<div class="fld" style="width:110px"><label>Tahun</label><select class="inp" data-p="thn">' + opsiTahun(tahun, per.thn) + '</select></div>';
        if (per.mode === 'rentang') kendali += '<div class="fld" style="width:236px"><label>Dari bulan</label><div class="baris-f"><select class="inp" data-p="dari_m">' + opsiBulan(per.dari.slice(5)) + '</select><select class="inp" data-p="dari_y" style="width:92px;flex:none">' + opsiTahun(tahun, per.dari.slice(0, 4)) + '</select></div></div>' +
          '<div class="fld" style="width:236px"><label>Sampai bulan</label><div class="baris-f"><select class="inp" data-p="sampai_m">' + opsiBulan(per.sampai.slice(5)) + '</select><select class="inp" data-p="sampai_y" style="width:92px;flex:none">' + opsiTahun(tahun, per.sampai.slice(0, 4)) + '</select></div></div>';
        if (per.mode !== 'proyek') kendali += '<div class="baris-f"><button type="button" class="btn ikon" data-a="geser" data-n="-1" aria-label="Periode sebelumnya">' + I('chevron-left') + '</button><button type="button" class="btn ikon" data-a="geser" data-n="1" aria-label="Periode berikutnya">' + I('chevron-right') + '</button></div>';
        kendali += '<button type="button" class="btn hantu" data-a="acuan">' + I('calendar') + 'Tanggal acuan</button>';

        var masalahLain = d.masalahLain && d.masalahLain.length ? '<div class="banner warn jeda-k">' + I('triangle-alert') + '<span class="tumbuh"><b>Catatan pembacaan sheet:</b> ' + e(d.masalahLain.map(function (m) { return m.jenis + ' — ' + m.detail; }).join(' · ')) + '</span></div>' : '';
        var h = UIX.kepala({ remah: ['Jadwal & Project', 'Jadwal Produksi'], judul: 'Jadwal Produksi & Detail Jadwal', sub: 'Selama trial: dibaca dari sheet berawalan "Jadwal" di spreadsheet Jadwal Preparasi, ditambah project buatan aplikasi.', aksi: UIX.segGedung(st.gedung) }) +
          '<div class="kartu pad baris-f bungkus" style="gap:12px;align-items:flex-end"><div class="fld" style="flex:1 1 260px;max-width:380px"><label>Project</label><select class="inp" data-p="project">' +
          (projs.length ? projs.map(function (x) { return '<option value="' + e(x.id) + '"' + (x.id === st.project ? ' selected' : '') + '>' + e((x.status === 'selesai' ? '[Selesai] ' : '') + x.nama + ' · ' + (x.gl || 'gedung belum ditetapkan')) + '</option>'; }).join('') : '<option value="">Belum ada project</option>') + '</select></div>' + kendali + '</div>' + masalahLain;

        if (!p) h += '<div class="kartu jeda">' + UI.kosong('Belum ada jadwal' + (st.gedung ? ' untuk ' + F.gL(st.gedung) : ''), 'Project muncul setelah sinkron tab Jadwal, atau buat lewat menu Project & Production Order.', UIX.admin() ? '<a class="btn primer kecil" href="#/project?buat=1">' + I('plus') + 'Buat project</a>' : '', 'calendar-days') + '</div>';
        else {
          var sp = statusP(p, acuan), nPO = p.po.length;
          if (p.masalah.length) h += '<div class="banner warn jeda">' + I('triangle-alert') + '<span class="tumbuh"><b>Catatan pembacaan sheet:</b> ' + e(p.masalah.map(function (m) { return m.jenis + ' — ' + m.detail + (m.baris ? ' (baris ' + m.baris + ')' : ''); }).join(' · ')) + '</span></div>';
          h += '<div class="kartu jeda"><div class="kartu-kepala"><div class="tumbuh"><div class="baris-f bungkus" style="gap:6px;margin-bottom:4px"><span class="g-label ' + warnaG(p.g) + '">' + e((p.gl || 'gedung belum ditetapkan').toUpperCase()) + '</span><span class="pil kecil ' + sp[1] + '">' + sp[0] + '</span></div><h2>' + e(p.nama) + '</h2>' +
            '<p class="redup kecil-t">' + e((p.mulai ? F.tgl(p.mulai) + ' – ' + F.tgl(p.selesai) : 'belum ada tanggal') + ' · ' + nPO + ' PO/batch' + (p.tab ? ' · sheet "' + p.tab + '"' : ' · dibuat di aplikasi')) + (per.mode !== 'proyek' ? ' · ditampilkan ' + e(labelRentang(r)) : '') + '</p></div>' +
            '<div class="baris-f bungkus"><span class="tag">' + e(sumberLabel(p)) + '</span><a class="btn kecil" href="#/project/' + e(p.id) + '">' + I('external-link') + 'Buka project</a></div></div>' +
            '<div class="kartu-isi">' + (nPO ? G.gantt(p.po.map(function (o) { return { label: o.label, sub: [o.kb && o.kb !== o.label ? o.kb : '', o.jalur ? 'Jalur ' + o.jalur : ''].filter(Boolean).join(' · '), st: o.st }; }), r[0], r[1], acuan) : '<p class="redup">Belum ada Production Order bertanggal di project ini.</p>') + '</div></div>';
          h += '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Grid RawMat</h2><p>' + (p.sumber === 'jadwal' ? 'Total kebutuhan per item sesuai sheet' : 'Total kebutuhan per item: template per tahap × PO aktif') + '</p></div></div><div class="kartu-isi">' +
            (p.grid.length ? '<div class="baris-f bungkus" style="gap:8px">' + p.grid.map(function (g) { return '<span class="petak-rm"><b>' + e(g[0]) + '</b> · ' + F.n(g[1]) + '</span>'; }).join('') + '</div>' : '<p class="redup">Baris RawMat project ini masih kosong.</p>') + '</div></div>';
        }

        // Detail Jadwal Harian (sheet Detail Jadwal), per hari, mengikuti gedung + periode
        var agenda = d.agenda.filter(function (a) { return (!st.gedung || !a.g || a.g === st.gedung) && a.tg >= r[0] && a.tg <= r[1]; }), perHari = {};
        agenda.forEach(function (a) { (perHari[a.tg] = perHari[a.tg] || []).push(a); });
        var hariList = Object.keys(perHari).sort();
        h += '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Detail Jadwal Harian</h2><p>' + e(labelRentang(r)) + ' · ' + agenda.length + ' kegiatan</p></div><span class="tag">Dari sheet Detail Jadwal</span></div>' +
          (hariList.length ? '<div class="agenda-hari">' + hariList.map(function (t) {
            var acu = t === acuan;
            return '<div class="ah-baris' + (acu ? ' acuan' : '') + '"><div class="ah-tgl"><b>' + F.hari(t) + ', ' + F.tgl(t) + '</b>' + (acu ? '<span class="pil kecil ok">tanggal acuan</span>' : '') + '</div><div class="ah-isi">' +
              perHari[t].map(function (a) { return '<div class="ah-kartu ' + warnaG(a.g) + '"><span class="g-label ' + warnaG(a.g) + '">' + e((a.g ? F.gL(a.g) : 'Gedung tidak disebut').toUpperCase()) + '</span><b>' + e(a.keg) + '</b>' + (a.kb ? '<span class="kecil-t mono redup">' + e(a.kb) + '</span>' : '') + '<span class="kecil-t redup">Personil: ' + e(a.per || '–') + '</span></div>'; }).join('') + '</div></div>';
          }).join('') + '</div>' : '<div class="kartu-isi"><p class="redup">Tidak ada kegiatan pada periode ini di sheet Detail Jadwal.</p></div>') + '</div>';
        ctx.el.innerHTML = h;
        ctx.nanti(function () { G.ganttGulir(ctx.el); });

        ctx.el.querySelectorAll('[data-p]').forEach(function (x) {
          x.onchange = function () {
            var k = x.dataset.p, v = x.value;
            if (k === 'project') st.project = v;
            else if (k === 'mode') per.mode = v;
            else if (k === 'tg') { if (v) per.tg = v; }
            else if (k === 'bln_m') per.bln = per.bln.slice(0, 4) + '-' + v; else if (k === 'bln_y') per.bln = v + per.bln.slice(4);
            else if (k === 'thn') per.thn = v;
            else if (k === 'dari_m') per.dari = per.dari.slice(0, 4) + '-' + v; else if (k === 'dari_y') per.dari = v + per.dari.slice(4);
            else if (k === 'sampai_m') per.sampai = per.sampai.slice(0, 4) + '-' + v; else if (k === 'sampai_y') per.sampai = v + per.sampai.slice(4);
            ctx.segar();
          };
        });
        ctx.aksi({
          gedung: function (t) { st.gedung = t.dataset.g; ctx.segar(); },
          geser: function (t) {
            var n = +t.dataset.n;
            if (per.mode === 'harian') per.tg = F.tambahHari(per.tg, n);
            else if (per.mode === 'bulanan') per.bln = geserBulan(per.bln, n);
            else if (per.mode === 'tahunan') per.thn = String(+per.thn + n);
            else if (per.mode === 'rentang') { var span = Math.abs(selisihBulan(per.dari, per.sampai)) + 1; per.dari = geserBulan(per.dari, n * span); per.sampai = geserBulan(per.sampai, n * span); }
            ctx.segar();
          },
          acuan: function () { per.tg = acuan; per.bln = acuan.slice(0, 7); per.thn = acuan.slice(0, 4); if (per.mode === 'rentang') { var span = Math.abs(selisihBulan(per.dari, per.sampai)); per.dari = acuan.slice(0, 7); per.sampai = geserBulan(per.dari, span); } if (per.mode === 'proyek') per.mode = 'bulanan'; ctx.segar(); }
        });
      });
    }
  });
})(window, document);
