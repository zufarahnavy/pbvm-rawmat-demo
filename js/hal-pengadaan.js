/* Tahap 2 — Item Request & PR (FR-19) dan Pengadaan Medium (FR-20).
 * Struktur halaman mengikuti aplikasi trial. Konsep Medium yang tidak dicampur:
 * kebutuhan produksi (teoretis) ≠ rencana pengadaan ≠ dipesan ≠ diterima ≠ stok. */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function tulis() { return UIX.bolehTulis(); }
  function tabHal(aktif, daftar) { return '<div class="tab-hal" role="tablist">' + daftar.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (aktif === t[0]) + '" data-a="tab" data-t="' + t[0] + '" class="' + (aktif === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] !== undefined ? '<span class="hitung">' + F.n(t[2]) + '</span>' : '') + '</button>'; }).join('') + '</div>'; }

  /* ===================================================================== */
  /* Item Request & PR                                                      */
  /* ===================================================================== */
  var IR_ST = [['In Review Manpers', 'warn'], ['Hold', 'rose'], ['Reject', 'bahaya'], ['Delivered', 'ok'], ['Belum diisi', 'abu']];
  function stIR(s) { return s || 'Belum diisi'; }
  function chipIR(s) { s = stIR(s); var x = IR_ST.filter(function (k) { return k[0].toLowerCase() === s.toLowerCase(); })[0]; return '<span class="pil kecil ' + (x ? x[1] : 'info') + '">' + e(s) + '</span>'; }
  MR.Router.daftar('ir', {
    judul: 'Item Request & PR', kerangka: 'tabel',
    muat: function () { return [['ir.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'ir'; if (ctx.q.st && st._qst !== ctx.q.st) { st._qst = ctx.q.st; st.st = ctx.q.st; st.tab = 'ir'; } st.st = st.st || 'semua';
      return Q('ir.data', {}).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Item Request & PR'], judul: 'Item Request & PR', sub: 'Transfer ke PBM-RM / PBM-PDP · dibaca dari spreadsheet Transaksi (tab Item Request, PR, dan Grant).' }) +
          tabHal(st.tab, [['ir', 'Item Request', d.ir.length], ['pr', 'PR', d.pr.length], ['grant', 'Grant', d.grant.length]]) + '<div data-isi></div>';
        var w = ctx.el.querySelector('[data-isi]');
        ({ ir: tabIR, pr: tabPR, grant: tabGrant })[st.tab](w, d, ctx, st);
        ctx.aksi({ tab: function (t) { st.tab = t.dataset.t; ctx.segar(); } });
        if (ctx.q.pb && !st._pb) { st._pb = 1; var r = d.ir.filter(function (x) { return x.pb === ctx.q.pb; })[0]; if (r) setTimeout(function () { laciIR(r, d); }, 120); }
      });
    }
  });
  function tabIR(w, d, ctx, st) {
    var hit = { semua: d.ir.length }; d.ir.forEach(function (r) { var k = stIR(r.st); hit[k] = (hit[k] || 0) + 1; });
    var nMenunggu = d.ir.filter(function (r) { return r.menunggu; }).length, nMasalah = d.ir.filter(function (r) { return r.ms.length; }).length;
    var proj = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.project : []);
    w.innerHTML = '<div class="kartu-status">' + [['semua', 'Semua']].concat(IR_ST.map(function (s) { return [s[0], s[0]]; })).map(function (s) { return '<button type="button" data-a="st" data-s="' + e(s[0]) + '" class="' + (st.st === s[0] ? 'aktif' : '') + '"><span>' + e(s[1]) + '</span><b>' + F.n(hit[s[0]] || 0) + '</b></button>'; }).join('') +
      '<button type="button" data-a="st" data-s="menunggu" class="' + (st.st === 'menunggu' ? 'aktif' : '') + '"><span>Menunggu &gt; ' + d.ambang + ' hari</span><b class="' + (nMenunggu ? 'merah' : '') + '">' + nMenunggu + '</b></button>' +
      '<button type="button" data-a="st" data-s="masalah" class="' + (st.st === 'masalah' ? 'aktif' : '') + '"><span>Ada anomali</span><b class="' + (nMasalah ? 'oranye' : '') + '">' + nMasalah + '</b></button></div>' +
      '<div class="kartu jeda"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari nama, kode, no. PB…" value="' + e(st.q || '') + '"></div>' +
      '<select class="inp" data-x="pid" style="width:210px" aria-label="Project"><option value="">Semua project</option><option value="__tanpa"' + (st.pid === '__tanpa' ? ' selected' : '') + '>Tanpa project</option>' + proj.map(function (p) { return '<option value="' + e(p.id) + '"' + (st.pid === p.id ? ' selected' : '') + '>' + e(p.nama) + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-x="g" style="width:150px" aria-label="Gedung"><option value="">Semua gedung</option>' + UIX.opsiGedung(st.g || '', '', true) + '</select>' +
      '<label class="baris-f kecil-t">Submit <input type="date" class="inp" data-x="dari" value="' + e(st.dari || '') + '" style="width:150px" aria-label="Submit dari"> – <input type="date" class="inp" data-x="sampai" value="' + e(st.sampai || '') + '" style="width:150px" aria-label="Submit sampai"></label></div><div data-tb></div></div>' +
      '<p class="redup kecil-t jeda-k">Kolom Project dibaca dari sheet bila client sudah menambahkannya. Status kosong ditampilkan sebagai "Belum diisi". Gedung mengikuti gedung project.</p>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), {
      kunci: function (r) { return r.id; }, per: 30, rapat: true, klik: function (r) { laciIR(r, d); }, kosong: 'Tidak ada Item Request untuk filter ini',
      ekspor: { judul: 'Item Request', sub: function () { return 'Filter: ' + (st.st === 'semua' ? 'semua status' : st.st) + (st.q ? ' · cari "' + st.q + '"' : ''); } },
      kelasBaris: function (r) { return r.menunggu ? 'sorot-warn' : ''; },
      kolom: [
        { label: 'No. Request', render: function (r) { return '<b class="mono">' + e(r.pb || '—') + '</b><small>No. ' + e(r.no || '—') + '</small>'; } },
        { label: 'Material', render: function (r) { return '<b>' + e(r.nm || '—') + '</b><small class="mono">' + e(r.kd || '') + '</small>'; } },
        { label: 'Diminta', n: 1, render: function (r) { return r.q === null ? e(r.qT || '—') : F.n(r.q); } },
        { label: 'Rute', render: function (r) { return e((r.dari || '?') + ' → ' + (r.ke || '?')); } },
        { label: 'Submit', render: function (r) { return (r.ds ? F.tgl(r.ds) : e(r.dsT || '—')) + (r.menunggu ? '<small style="color:var(--bahaya);font-weight:600">' + r.umur + ' hari menunggu</small>' : ''); } },
        { label: 'Diterima', render: function (r) { return r.dt ? F.tgl(r.dt) + '<small>' + F.q(r.qt, r.sat) + '</small>' : (r.dtT ? e(r.dtT) : '—'); } },
        { label: 'Status', render: function (r) { return chipIR(r.st); }, teks: function (r) { return stIR(r.st); } },
        { label: 'Project', render: function (r) { return r.pid ? e(F.pN(r.pid)) : (r.pk ? e(r.pk) + ' <small style="color:var(--warn)">tidak dikenal</small>' : '<span class="redup">—</span>'); } },
        { label: 'Anomali', render: function (r) { return r.ms.map(function (m) { return '<span class="pil kecil warn">' + e(m) + '</span>'; }).join(' '); }, teks: function (r) { return r.ms.join('; '); } }
      ]
    });
    function saring() {
      var q = (st.q || '').toLowerCase();
      tb.set(d.ir.filter(function (r) {
        if (st.st === 'menunggu' ? !r.menunggu : st.st === 'masalah' ? !r.ms.length : (st.st !== 'semua' && stIR(r.st).toLowerCase() !== st.st.toLowerCase())) return false;
        if (st.pid === '__tanpa' ? r.pid : (st.pid && r.pid !== st.pid)) return false;
        if (st.g && r.g !== st.g) return false;
        if (st.dari && (!r.ds || r.ds < st.dari)) return false; if (st.sampai && (!r.ds || r.ds > st.sampai)) return false;
        return !q || ((r.nm || '') + ' ' + (r.kd || '') + ' ' + (r.pb || '') + ' ' + (r.no || '')).toLowerCase().indexOf(q) > -1;
      }));
    }
    w.querySelector('[data-f=q]').oninput = MR.U.debounce(function (ev) { st.q = ev.target.value; saring(); }, 100);
    w.querySelectorAll('[data-x]').forEach(function (x) { x.onchange = function () { st[x.dataset.x] = x.value; saring(); }; });
    ctx.aksi({ st: function (t) { st.st = t.dataset.s; w.querySelectorAll('.kartu-status button').forEach(function (b) { b.classList.toggle('aktif', b === t); }); saring(); } });
    saring();
  }
  function laciIR(r, d) {
    var g = d.grant.filter(function (x) { return x.pb && r.pb && x.pb.toLowerCase() === r.pb.toLowerCase(); });
    UI.laci({ judul: r.nm || 'Item Request', sub: e((r.pb || 'tanpa nomor IR') + ' · No. ' + (r.no || '—')), kaki: false,
      isi: '<div class="baris-f bungkus" style="gap:6px;margin-bottom:12px">' + chipIR(r.st) + (r.menunggu ? '<span class="pil kecil bahaya">' + r.umur + ' hari menunggu</span>' : '') + '</div>' +
        (r.ms.length ? '<div class="banner warn" style="margin-bottom:12px">' + I('triangle-alert') + '<span class="tumbuh"><b>Anomali:</b> ' + e(r.ms.join(' · ')) + '. Nilai asli sheet tetap ditampilkan; perbaiki di spreadsheet.</span></div>' : '') +
        '<div class="info-grid">' + [['Kode', r.kd], ['Diminta (kebutuhan user)', r.qT], ['Satuan', r.sat], ['Jenis item request', r.jenis], ['Gudang asal → tujuan', (r.dari || '?') + ' → ' + (r.ke || '?')], ['Tanggal submit ERP', r.dsT || (r.ds ? F.tgl(r.ds) : '')], ['Journal number', r.jn], ['Item group', r.ig], ['Item journal', r.ij], ['Tanggal penerimaan', r.dtT || (r.dt ? F.tgl(r.dt) : '')], ['Jumlah penerimaan', r.qt === null ? '' : F.n(r.qt)], ['Project', r.pid ? F.pN(r.pid) : (r.pk || '')]].map(function (x) { return '<div><span>' + e(x[0]) + '</span><b>' + e(x[1] || '—') + '</b></div>'; }).join('') + '</div>' +
        '<h3 class="jeda">Grant tertaut (' + g.length + ')</h3>' + (g.length ? '<div class="tabel-wadah jeda-k"><table class="tabel"><thead><tr><th>No</th><th>Tanggal</th><th>Material</th><th class="n">Jumlah</th></tr></thead><tbody>' + g.map(function (x) { return '<tr><td>' + e(x.no) + '</td><td>' + (x.tg ? F.tgl(x.tg) : e(x.tgT || '—')) + (x.janggal ? ' <span class="pil kecil warn">tanggal janggal</span>' : '') + '</td><td>' + e(x.nm) + '</td><td class="n">' + F.n(x.q) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="redup">Tidak ada Grant dengan nomor ' + e(r.pb || '-') + '.</p>') +
        (r.pid ? '<p class="jeda"><a class="btn kecil" href="#/project/' + e(r.pid) + '?tab=ir">' + I('external-link') + 'Buka project</a></p>' : '') });
  }
  function tabPR(w, d) {
    var kosong = d.pr.length && d.pr.every(function (r) { return !r.pr && !r.po && !r.eta; });
    w.innerHTML = '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari nama, kode, PR…"></div></div><div data-tb></div></div>' + (kosong ? '<p class="redup kecil-t jeda-k">Kolom PR, PO, dan ETA masih kosong di spreadsheet.</p>' : '');
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, per: 30, rapat: true, kosong: 'Belum ada PR', ekspor: 'PR (Purchase Request)',
      kolom: [{ label: 'Tanggal', render: function (r) { return (r.tg ? F.tgl(r.tg) : e(r.tgT || '—')) + '<small>' + e([r.rk, r.th].filter(Boolean).join(' · ')) + '</small>'; } },
        { label: 'Material', render: function (r) { return '<b>' + e(r.nm || '—') + '</b><small class="mono">' + e(r.kd || '') + '</small>'; } },
        { label: 'Kebutuhan', n: 1, render: function (r) { return r.q === null ? e(r.qT || '—') : F.n(r.q); } }, { label: 'PR', k: 'pr', kosong: '–' }, { label: 'PO', k: 'po', kosong: '–' }, { label: 'ETA', k: 'eta', kosong: '–' }, { label: 'Status', k: 'st', kosong: '–' }, { label: 'Catatan', render: function (r) { return '<small class="catatan-sel">' + e(r.note || '') + '</small>'; } }] });
    function saring(q) { q = (q || '').toLowerCase(); tb.set(d.pr.filter(function (r) { return !q || ((r.nm || '') + ' ' + (r.kd || '') + ' ' + (r.pr || '') + ' ' + (r.po || '')).toLowerCase().indexOf(q) > -1; })); }
    w.querySelector('[data-f=q]').oninput = MR.U.debounce(function (ev) { saring(ev.target.value); }, 100); saring('');
  }
  function tabGrant(w, d) {
    w.innerHTML = '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari nama, kode, no. PB…"></div><label class="sakelar kecil-t"><input type="checkbox" data-j><i></i>Hanya tanggal janggal</label></div><div data-tb></div></div><p class="redup kecil-t jeda-k">Grant dihubungkan ke Item Request lewat nomor PB-…. Klik baris untuk membuka Item Request-nya.</p>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, per: 30, rapat: true, kosong: 'Belum ada Grant', ekspor: 'Grant',
      klik: function (r) { var ir = d.ir.filter(function (x) { return x.pb && r.pb && x.pb.toLowerCase() === r.pb.toLowerCase(); })[0]; if (ir) laciIR(ir, d); else UI.toast('Item Request ' + (r.pb || '') + ' tidak ditemukan.', 'warn'); },
      kolom: [{ label: 'No', k: 'no' }, { label: 'Tanggal', render: function (r) { return (r.tg ? F.tgl(r.tg) : e(r.tgT || '—')) + (r.janggal ? ' <span class="pil kecil warn">janggal</span>' : ''); } },
        { label: 'Material', render: function (r) { return '<b>' + e(r.nm || '—') + '</b><small class="mono">' + e(r.kd || '') + '</small>'; } }, { label: 'Jumlah', n: 1, render: function (r) { return F.n(r.q); } }, { label: 'Item Request', render: function (r) { return '<span class="mono">' + e(r.pb || '—') + '</span>'; } }] });
    var cari = w.querySelector('[data-f=q]'), j = w.querySelector('[data-j]');
    function saring() { var q = cari.value.toLowerCase(); tb.set(d.grant.filter(function (r) { return (!j.checked || r.janggal) && (!q || ((r.nm || '') + ' ' + (r.kd || '') + ' ' + (r.pb || '')).toLowerCase().indexOf(q) > -1); })); }
    cari.oninput = MR.U.debounce(saring, 100); j.onchange = saring; saring();
  }

  /* ===================================================================== */
  /* Pengadaan Medium                                                       */
  /* ===================================================================== */
  var STW = { planned: 'info', review: 'warn', approved: 'ok', ordered: 'merek', partial: 'warn', received: 'ok', cancelled: 'abu' };
  function MEDL() { return { TAHAP: ['R', 'P1', 'P2', 'P3', 'P4', 'P5', 'Ino', 'Pool'], LABEL: { R: 'R', P1: 'P1', P2: 'P2', P3: 'P3', P4: 'P4', P5: 'P5', Ino: 'Ino', Pool: 'Pool + Filtr' }, ST: { planned: 'Direncanakan', review: 'Ditinjau', approved: 'Disetujui', ordered: 'Dipesan', partial: 'Diterima sebagian', received: 'Diterima', cancelled: 'Dibatalkan' }, MANUAL: ['planned', 'review', 'approved', 'ordered', 'cancelled'] }; }
  var ML = MEDL();
  function chipSt(st, ev) { return '<span class="pil kecil ' + (STW[st] || 'abu') + '">' + e(ML.ST[st] || st) + '</span>' + (ev && ev.terlambat ? ' <span class="pil kecil bahaya">Terlambat</span>' : ev && ev.pengingat.length ? ' <span class="pil kecil warn" title="' + e(ev.pengingat.map(function (p) { return p.teks; }).join('; ')) + '">Pengingat</span>' : ''); }
  function blnLabel(b) { return b ? BLN[+b.slice(5, 7) - 1] + ' ' + b.slice(0, 4) : '–'; }
  MR.Router.daftar('medium', {
    judul: 'Pengadaan Medium', kerangka: 'tabel',
    muat: function () { return [['medium.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; if (ctx.q.tab && st._qtab !== ctx.q.tab) { st._qtab = ctx.q.tab; st.tab = ctx.q.tab; } st.tab = st.tab || 'daftar'; st.f = st.f || {};
      return Q('medium.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var nPeng = d.items.filter(function (x) { return x.ev.pengingat.length; }).length;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Material & Pengadaan', 'Pengadaan Medium'], judul: 'Monitoring Pengadaan Medium', sub: 'Rencana pengadaan medium, progres pesanan & penerimaan, dan kebutuhan dari Production Order. Modul opsional (FR-20).' }) +
          tabHal(st.tab, [['daftar', 'Ringkasan & daftar', d.items.length], ['pengingat', 'Pengingat', nPeng], ['banding', 'Perbandingan'], ['kebutuhan', 'Kebutuhan PO', d.keb.length], ['impor', 'Impor Excel bulanan'], ['master', 'Master kebutuhan', d.master.length], ['atur', 'Pengaturan']]) + '<div data-isi></div>';
        var w = ctx.el.querySelector('[data-isi]');
        ({ daftar: medDaftar, pengingat: medPengingat, banding: medBanding, kebutuhan: medKebutuhan, impor: medImpor, master: medMaster, atur: medAtur })[st.tab](w, d, ctx, st);
        ctx.aksi({ tab: function (t) { st.tab = t.dataset.t; ctx.segar(); }, item: function (t) { var it = d.items.filter(function (x) { return x.id === t.dataset.id; })[0]; if (it) laciItem(it, d); } });
      });
    }
  });
  function filterHtml(d, st) {
    var f = st.f, bulan = {}, proj = {}, po = {}, kode = {};
    d.items.forEach(function (x) { if (x.bulan) bulan[x.bulan] = 1; if (x.pid) proj[x.pid] = x.pNama; if (x.po) po[x.po] = 1; if (x.kd) kode[x.kd] = 1; });
    var tahun = {}; Object.keys(bulan).forEach(function (b) { tahun[b.slice(0, 4)] = 1; });
    var sel = function (k, label, opsi) { return '<select class="inp" data-mf="' + k + '" aria-label="' + label + '" style="width:auto;min-width:130px">' + '<option value="">' + label + '</option>' + opsi.map(function (o) { return '<option value="' + e(o[0]) + '"' + (f[k] === o[0] ? ' selected' : '') + '>' + e(o[1]) + '</option>'; }).join('') + '</select>'; };
    return '<div class="bilah-filter">' + sel('bulan', 'Semua bulan', Object.keys(bulan).sort().map(function (b) { return [b, blnLabel(b)]; })) + sel('tahun', 'Semua tahun', Object.keys(tahun).sort().map(function (y) { return [y, y]; })) +
      sel('pid', 'Semua project', Object.keys(proj).map(function (k) { return [k, proj[k]]; })) + sel('po', 'Semua PO', Object.keys(po).sort().map(function (k) { return [k, k]; })) + sel('g', 'Semua gedung', d.gedung.map(function (g) { return [g, F.gL(g)]; })) +
      sel('kd', 'Semua material', [['__none', 'Belum dipetakan']].concat(Object.keys(kode).sort().map(function (k) { return [k, k + (d.stok[k] ? ' · ' + d.stok[k].nama : '')]; }))) +
      sel('st', 'Semua status', [['reminder', 'Ada pengingat'], ['late', 'Terlambat']].concat(Object.keys(ML.ST).map(function (k) { return [k, ML.ST[k]]; }))) + '</div>';
  }
  function saringItem(items, f) {
    return items.filter(function (x) {
      if (f.bulan && x.bulan !== f.bulan) return false; if (f.tahun && String(x.bulan || '').slice(0, 4) !== f.tahun) return false;
      if (f.pid && x.pid !== f.pid) return false; if (f.po && x.po !== f.po) return false; if (f.g && x.g !== f.g) return false;
      if (f.kd === '__none' ? !!x.kd : (f.kd && x.kd !== f.kd)) return false;
      if (f.st === 'reminder') return x.ev.pengingat.length > 0 && !x.ev.terlambat; if (f.st === 'late') return x.ev.terlambat;
      if (f.st && x.ev.status !== f.st) return false; return true;
    });
  }
  function ikatFilter(w, st, fn) { w.querySelectorAll('[data-mf]').forEach(function (x) { x.onchange = function () { st.f[x.dataset.mf] = x.value; fn(); }; }); }
  function medDaftar(w, d, ctx, st) {
    if (!d.items.length) { w.innerHTML = '<div class="kartu">' + UI.kosong('Belum ada rencana pengadaan medium', 'Mulai dari tab Kebutuhan PO untuk menjadikan kebutuhan Production Order sebagai rencana, atau tambah item rencana manual. Impor Excel bulanan dipakai setelah berkas contohnya tersedia.', tulis() ? '<button type="button" class="btn primer kecil" data-tambah>' + I('plus') + 'Item rencana manual</button>' : '', 'truck') + '</div>'; var b0 = w.querySelector('[data-tambah]'); if (b0) b0.onclick = function () { formManual(d); }; return; }
    w.innerHTML = '<div data-kpi></div><div class="kartu jeda">' + filterHtml(d, st) + '<div class="bilah-filter" style="border-bottom:0;padding-bottom:0"><span class="redup kecil-t tumbuh">Merah = terlambat · kuning = ada pengingat. Klik baris untuk status, pesanan, dan penerimaan.</span>' + (tulis() ? '<button type="button" class="btn kecil" data-tambah>' + I('plus') + 'Item rencana manual</button>' : '') + '</div><div data-tb></div></div>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, per: 25, rapat: true, klik: function (r) { laciItem(r, d); }, kosong: 'Tidak ada item untuk filter ini', ekspor: 'Rencana pengadaan medium',
      kelasBaris: function (r) { return r.ev.terlambat ? 'sorot-bahaya' : r.ev.pengingat.length ? 'sorot-warn' : ''; },
      kolom: [{ label: 'Bulan', render: function (r) { return e(blnLabel(r.bulan)); } }, { label: 'Tgl butuh', render: function (r) { return r.butuh ? F.tgl(r.butuh) : '–'; } }, { label: 'Project', render: function (r) { return e(r.pNama || '–'); } }, { label: 'PO / Batch', render: function (r) { return e(r.po || '–'); } },
        { label: 'Kode', render: function (r) { return r.kd ? '<span class="mono">' + e(r.kd) + '</span>' : '<b style="color:var(--bahaya)">belum dipetakan</b>'; } }, { label: 'Nama media', render: function (r) { return '<b>' + e(r.nm) + '</b>'; } }, { label: 'Kemasan', k: 'kemasan', kosong: '–' }, { label: 'Unit', k: 'unit', kosong: '–' },
        { label: 'Rencana', n: 1, render: function (r) { return '<b>' + F.n(r.jumlah) + '</b>'; } }, { label: 'Dipesan', n: 1, render: function (r) { return F.n(r.pesan); } }, { label: 'Diterima', n: 1, render: function (r) { return F.n(r.ev.diterima); } },
        { label: 'Sisa', n: 1, render: function (r) { return '<b style="color:' + (r.ev.sisa ? 'var(--bahaya)' : 'var(--ok)') + '">' + F.n(r.ev.sisa) + '</b>'; } }, { label: 'Status', render: function (r) { return chipSt(r.ev.status, r.ev); }, teks: function (r) { return ML.ST[r.ev.status] + (r.ev.terlambat ? ' (terlambat)' : ''); } },
        { label: 'Perkiraan datang', render: function (r) { return r.datang ? F.tgl(r.datang) : '–'; } }, { label: 'Update terakhir', render: function (r) { return '<small>' + e(F.waktu(r.diubah || r.dibuat)) + '</small>'; } }, { label: 'Catatan', render: function (r) { return '<small class="catatan-sel">' + e(r.catatan || r.ket || '') + '</small>'; } }] });
    function gambar() {
      var list = saringItem(d.items, st.f), a = list.filter(function (x) { return x.ev.status !== 'cancelled'; });
      var s = { total: a.length, review: a.filter(function (x) { return x.ev.status === 'planned' || x.ev.status === 'review'; }).length, approved: a.filter(function (x) { return x.ev.status === 'approved'; }).length, ordered: a.filter(function (x) { return x.ev.status === 'ordered'; }).length, partial: a.filter(function (x) { return x.ev.status === 'partial'; }).length, received: a.filter(function (x) { return x.ev.status === 'received'; }).length, late: a.filter(function (x) { return x.ev.terlambat; }).length, peta: a.filter(function (x) { return !x.kd; }).length };
      w.querySelector('[data-kpi]').innerHTML = '<div class="kartu-status">' + [['Total item rencana', s.total, ''], ['Perlu ditinjau', s.review, 'oranye'], ['Menunggu dipesan', s.approved, ''], ['Dipesan', s.ordered, ''], ['Diterima sebagian', s.partial, 'oranye'], ['Diterima penuh', s.received, ''], ['Terlambat', s.late, s.late ? 'merah' : '']].map(function (k) { return '<button type="button" tabindex="-1" style="cursor:default"><span>' + k[0] + '</span><b class="' + k[2] + '">' + k[1] + '</b></button>'; }).join('') + '</div>' +
        (s.peta ? '<div class="banner warn jeda-k">' + I('triangle-alert') + '<span class="tumbuh">' + s.peta + ' item belum dipetakan ke master material (tidak bisa dibandingkan dengan stok atau dicatat masuk stok). Klik barisnya untuk memetakan.</span></div>' : '');
      tb.set(list.sort(function (a2, b2) { return (b2.ev.terlambat - a2.ev.terlambat) || ((a2.butuh || '9') < (b2.butuh || '9') ? -1 : (a2.butuh || '9') > (b2.butuh || '9') ? 1 : 0) || (a2.id < b2.id ? -1 : 1); }));
    }
    ikatFilter(w, st, gambar); gambar();
    var bt = w.querySelector('[data-tambah]'); if (bt) bt.onclick = function () { formManual(d); };
  }
  function medPengingat(w, d) {
    var c = d.cfg, grp = {}, JUD = [['terlambat', 'Terlambat'], ['butuh-dekat', 'Tanggal butuh mendekat (≤ ' + c.hariSebelumButuh + ' hari)'], ['masih-rencana', 'Masih berstatus Direncanakan'], ['review-lama', 'Ditinjau terlalu lama (≥ ' + c.hariDitinjau + ' hari)'], ['belum-dipesan', 'Disetujui tapi belum dipesan (≥ ' + c.hariDisetujui + ' hari)'], ['datang-dekat', 'Perkiraan datang mendekat (≤ ' + c.hariSebelumDatang + ' hari)'], ['sebagian', 'Diterima sebagian, masih ada sisa']];
    d.items.forEach(function (x) { x.ev.pengingat.forEach(function (p) { (grp[p.jenis] = grp[p.jenis] || []).push({ x: x, p: p }); }); });
    var ada = JUD.filter(function (j) { return grp[j[0]]; });
    w.innerHTML = '<p class="redup kecil-t" style="margin-bottom:12px">Tanggal acuan ' + F.tgl(d.acuan) + '. Batas hari bisa diubah di tab Pengaturan. Tanggal butuh dan perkiraan datang adalah dua kolom terpisah; aplikasi tidak mengarang lama pengiriman.</p>' +
      (ada.length ? ada.map(function (j) { return '<div class="kartu jeda-k"><div class="kartu-kepala"><h2>' + e(j[1]) + '</h2><span class="pil kecil ' + (j[0] === 'terlambat' ? 'bahaya' : 'warn') + '">' + grp[j[0]].length + ' item</span></div><div class="kartu-isi rapat">' + grp[j[0]].map(function (g) { return '<button type="button" class="baris-tombol" data-a="item" data-id="' + e(g.x.id) + '"><b>' + e(g.x.nm) + '</b><span>' + e(g.x.kemasan || '') + '</span><span>' + (g.x.butuh ? 'butuh ' + F.tgl(g.x.butuh) : '') + '</span><span class="redup">' + e(g.p.teks) + '</span><span class="tumbuh"></span>' + chipSt(g.x.ev.status) + '</button>'; }).join('') + '</div></div>'; }).join('') : '<div class="kartu">' + UI.kosong('Tidak ada pengingat', 'Tidak ada item yang perlu ditindaklanjuti untuk tanggal acuan ini.', '', 'circle-check') + '</div>');
  }
  function medBanding(w, d, ctx, st) {
    w.innerHTML = '<div class="banner info">' + I('info') + '<span class="tumbuh"><b>Cara baca.</b> Kebutuhan produksi = hitungan teoretis dari master (snapshot PO aktif). Rencana pengadaan = item yang dikelola di modul ini. Dipesan &amp; diterima dari pencatatan pengadaan. Stok = buku stok (stok awal + transaksi). <b>Rencana dan pesanan tidak pernah dihitung sebagai stok.</b> Kekurangan = Adjustment (u/ bon) − stok − (dipesan − diterima), minimal 0.</span></div>' +
      '<div class="kartu jeda">' + filterHtml(d, st) + '<div data-tb></div></div>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.key; }, per: 40, rapat: true, kosong: 'Belum ada data untuk filter ini', ekspor: 'Perbandingan kebutuhan vs pengadaan medium',
      kolom: [{ label: 'Material / komponen', render: function (r) { return '<b>' + e(r.label) + '</b>' + (r.kd ? '' : '<small style="color:var(--warn)">belum dipetakan</small>'); } }, { label: 'Kebutuhan (Total)', n: 1, render: function (r) { return F.n(r.keb); } }, { label: 'Adjustment (u/ bon)', n: 1, render: function (r) { return F.n(r.adj); } },
        { label: 'Rencana pengadaan', n: 1, render: function (r) { return F.n(r.rencana); } }, { label: 'Sudah dipesan', n: 1, render: function (r) { return F.n(r.pesan); } }, { label: 'Sudah diterima', n: 1, render: function (r) { return F.n(r.terima); } },
        { label: 'Stok tersedia', n: 1, render: function (r) { return r.stok === null ? '<small class="redup">' + e(r.info) + '</small>' : F.n(r.stok); } }, { label: 'Sisa kekurangan', n: 1, render: function (r) { return '<b style="color:' + (r.kurang ? 'var(--bahaya)' : 'var(--ok)') + '">' + F.n(r.kurang) + '</b>'; } }] });
    function gambar() {
      var f = st.f, g = {}, gl = f.g ? [f.g] : d.gedung;
      function baris(key, label, kd) { return g[key] = g[key] || { key: key, label: label, kd: kd, keb: 0, adj: 0, rencana: 0, pesan: 0, terima: 0 }; }
      d.keb.forEach(function (k) {
        if (k.pSelesai || k.poBatal) return; if (f.g && k.g !== f.g) return; if (f.pid && k.pid !== f.pid) return; if (f.po && k.po !== f.po) return;
        var vr = {}; d.master.forEach(function (m) { m.versi.forEach(function (v) { if (v.id === k.vid) v.baris.forEach(function (r) { vr[r.id] = r.kode || ''; }); }); });
        k.baris.forEach(function (r) { var kd = r.kode || vr[r.cid] || '', bl = r.butuh ? r.butuh.slice(0, 7) : ''; if (f.bulan && bl !== f.bulan) return; if (f.tahun && bl.slice(0, 4) !== f.tahun) return; if (f.kd === '__none' ? kd : (f.kd && kd !== f.kd)) return; var x = baris(kd ? 'kode:' + kd : 'komp:' + r.komponen + ' · ' + (r.kemasan || '–'), kd ? kd + (d.stok[kd] ? ' · ' + d.stok[kd].nama : '') : r.komponen + ' · ' + (r.kemasan || '–'), kd); x.keb += r.total; x.adj += r.adj; });
      });
      saringItem(d.items, f).forEach(function (it) { if (it.ev.status === 'cancelled') return; var x = baris(it.kd ? 'kode:' + it.kd : 'komp:' + it.nm + ' · ' + (it.kemasan || '–'), it.kd ? it.kd + (d.stok[it.kd] ? ' · ' + d.stok[it.kd].nama : '') : it.nm + ' · ' + (it.kemasan || '–'), it.kd); x.rencana += it.jumlah || 0; x.pesan += it.pesan || 0; x.terima += it.ev.diterima; });
      tb.set(Object.keys(g).map(function (k) {
        var x = g[k]; x.stok = null; x.info = '';
        if (x.kd && d.stok[x.kd]) { var tot = 0, ada = false; gl.forEach(function (gd) { var s = d.stok[x.kd].g[gd]; if (s !== null && s !== undefined) { ada = true; tot += s; } }); x.stok = ada ? tot : null; x.info = ada ? '' : 'belum ada stok awal'; }
        else x.info = x.kd ? 'belum ada stok awal' : 'belum dipetakan ke material';
        x.kurang = Math.max(0, x.adj - (x.stok || 0) - Math.max(0, x.pesan - x.terima)); return x;
      }).sort(function (a, b) { return b.kurang - a.kurang || (a.label < b.label ? -1 : 1); }));
    }
    ikatFilter(w, st, gambar); gambar();
  }
  function tabelKeb(k, butuh) {
    return '<div class="tabel-wadah"><table class="tabel"><thead><tr><th>Komponen</th><th>Kemasan</th><th>Unit</th>' + ML.TAHAP.map(function (s) { return '<th class="n">' + e(ML.LABEL[s]) + '</th>'; }).join('') + '<th class="n">Total</th><th class="n">Adjustment (u/ bon)</th>' + (butuh ? '<th>Dibutuhkan mulai</th>' : '') + '</tr></thead><tbody>' +
      k.baris.map(function (r) { return '<tr><td><b>' + e(r.komponen) + '</b></td><td>' + e(r.kemasan || '–') + '</td><td>' + e(r.unit || '–') + '</td>' + ML.TAHAP.map(function (s) { var v = (r.q || {})[s]; return '<td class="n">' + (v ? F.n(v) : '') + '</td>'; }).join('') + '<td class="n"><b>' + F.n(r.total) + '</b></td><td class="n"><b>' + F.n(r.adj) + '</b></td>' + (butuh ? '<td>' + (r.butuh ? F.tgl(r.butuh) : '–') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function medKebutuhan(w, d, ctx) {
    var h = d.poTanpa.length ? '<div class="banner bahaya">' + I('circle-alert') + '<span class="tumbuh"><b>' + d.poTanpa.length + ' Production Order belum punya tipe/master medium</b> — kebutuhannya tidak dihitung (tidak memakai master secara diam-diam): ' + e(d.poTanpa.slice(0, 8).map(function (x) { return x.pNama + ' · ' + x.po; }).join(', ')) + (d.poTanpa.length > 8 ? ', …' : '') + '. Atur di Detail Project → tab Item Request &amp; Medium.</span></div>' : '';
    if (!d.keb.length) { w.innerHTML = h + '<div class="kartu jeda">' + UI.kosong('Belum ada kebutuhan medium yang dihitung', 'Buka project aplikasi → tab Item Request & Medium → bagian Kebutuhan Medium per Production Order.', '<a class="btn kecil" href="#/project">' + I('clipboard-list') + 'Project & Production Order</a>', 'flask-conical') + '</div>'; return; }
    h += '<p class="redup kecil-t" style="margin:12px 0">Kebutuhan = hitungan teoretis. Tombol "Jadikan rencana pengadaan" membuat item rencana (status Direncanakan) dengan jumlah = Adjustment (u/ bon) dan tanggal butuh = tanggal tahap pertama komponen dipakai. Tidak membuat stok.</p>';
    h += d.keb.map(function (k) {
      var m = d.master.filter(function (x) { return x.id === k.mid; })[0], baru = m && m.versi_aktif !== k.vid, n = d.items.filter(function (i) { return i.kebId === k.id || i.bid === k.bid; }).length;
      return '<div class="kartu jeda-k"><div class="kartu-kepala"><div><h2>' + e(k.pNama) + ' · PO ' + e(k.po) + '</h2><p>' + e(k.vid) + ' · ' + k.n + ' bets · Total ' + F.n(k.total) + ' · Adj ' + F.n(k.adj) + ' · ' + e(F.waktu(k.waktu)) + ' oleh ' + e(k.oleh || '–') + (k.poBatal ? ' · <b>PO batal</b>' : '') + '</p></div>' + (tulis() ? '<button type="button" class="btn ' + (n ? '' : 'primer') + ' kecil" data-keb="' + e(k.id) + '">' + I('send') + (n ? 'Perbarui rencana dari kebutuhan' : 'Jadikan rencana pengadaan') + '</button>' : '') + '</div>' +
        (baru ? '<div class="kartu-isi" style="padding-bottom:8px"><p class="kecil-t" style="color:var(--warn)">Master ' + e(k.mid) + ' sudah punya versi ' + e(m.versi_aktif) + '. Perhitungan ini tetap memakai ' + e(k.vid) + ' sampai dihitung ulang dari Detail Project.</p></div>' : '') +
        '<div class="kartu-isi rapat">' + tabelKeb(k, true) + '</div>' + (n ? '<div class="kartu-isi" style="padding-top:10px"><p class="kecil-t redup">' + n + ' item rencana sudah dibuat dari kebutuhan ini.</p></div>' : '') + '</div>';
    }).join('');
    w.innerHTML = h;
    w.querySelectorAll('[data-keb]').forEach(function (b) { b.onclick = function () { UI.kerja(b, function () { return T('medium.rencana.dariKeb', { id: b.dataset.keb }); }).then(function (r) { UI.toast(r.baru + ' item baru, ' + r.diperbarui + ' diperbarui' + (r.dilewati ? ', ' + r.dilewati + ' item sudah diproses tidak diubah' : '') + '.', 'ok', { durasi: 6000 }); MR.Router.muatUlang(); }).catch(function () { }); }; });
  }
  function medImpor(w, d) {
    w.innerHTML = '<div class="kartu pad" style="max-width:780px"><div class="baris-f" style="gap:14px;align-items:flex-start"><span class="kpi-ikon teal" style="width:44px;height:44px">' + I('file-spreadsheet') + '</span><div class="tumbuh"><h2>Impor Excel rencana pengadaan bulanan</h2><p class="redup" style="margin-top:6px">Tab ini akan membaca berkas rencana bulanan (contoh nama "PBVM Ged.36_Januari 2027_ver.171126.xlsx", sheet "Permintaan Media") dengan pratinjau sebelum disimpan: baris yang perlu dicek dan yang belum dipetakan ke master material dilaporkan, dan impor baru untuk bulan yang sama menggantikan yang lama dengan riwayat tetap tersimpan.</p>' +
      '<div class="banner warn jeda-k">' + I('clock') + '<span class="tumbuh"><b>Menunggu berkas contoh dari client.</b> Susunan kolom berkas belum diketahui, jadi pembacanya dibuat setelah berkas tersedia agar tidak menebak. Sementara itu, rencana bisa dibuat dari tab Kebutuhan PO atau sebagai item manual.</span></div>' +
      '<h3 class="jeda">Riwayat impor</h3>' + (d.impor.length ? '<div class="tabel-wadah jeda-k"><table class="tabel"><thead><tr><th>Waktu</th><th>Berkas</th><th>Bulan</th><th>Sheet</th><th class="n">Baris</th><th>Status</th></tr></thead><tbody>' + d.impor.map(function (x) { return '<tr><td>' + e(F.waktu(x.waktu)) + '</td><td>' + e(x.file) + '</td><td>' + e(x.bulan) + '</td><td>' + e(x.sheet) + '</td><td class="n">' + e(x.n_baris) + '</td><td>' + e(x.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="redup">Belum ada impor.</p>') + '</div></div></div>';
  }
  function medMaster(w, d, ctx, st) {
    var admin = UIX.admin(), ms = d.master, cur = st.mm && ms.some(function (m) { return m.id === st.mm; }) ? st.mm : (ms[0] && ms[0].id), m = ms.filter(function (x) { return x.id === cur; })[0];
    var h = '<div class="baris-f bungkus" style="gap:8px;margin-bottom:14px">' + ms.map(function (x) { return '<button type="button" class="chip' + (x.id === cur ? ' aktif' : '') + '" data-mm="' + e(x.id) + '">' + e(x.kode_bets + ' · ' + x.nama) + (x.aktif ? '' : ' (nonaktif)') + '</button>'; }).join('') + (admin ? '<button type="button" class="btn kecil" data-baru>' + I('plus') + 'Master tipe lain</button>' : '') + '</div><div data-formbaru></div>';
    if (!m) {
      w.innerHTML = h + '<div class="kartu">' + UI.kosong('Belum ada master kebutuhan medium', 'Master berisi komponen medium dan angka per tahap (R, P1–P5, Ino, Pool) untuk 1 bets, berversi: revisi lama tetap tersimpan dan satu versi aktif.' + (admin ? ' Aplikasi trial sudah memuat satu tabel (nPOL2, 400 Liter) yang bisa dipakai sebagai awal.' : ''), admin ? '<button type="button" class="btn primer kecil" data-contoh>' + I('download') + 'Muat master contoh dari aplikasi trial</button>' : '', 'flask-conical') + '</div>';
    } else {
      var vAkt = m.versi.filter(function (v) { return v.id === m.versi_aktif; })[0] || m.versi[m.versi.length - 1] || { baris: [] };
      var lihat = st.lihat && m.versi.filter(function (v) { return v.id === st.lihat; })[0] || vAkt, edit = st.edit === m.id;
      var rows = edit ? (st.editRows || (st.editRows = JSON.parse(JSON.stringify(vAkt.baris)))) : lihat.baris;
      h += '<div class="kartu"><div class="kartu-kepala"><div><h2>' + e(m.nama) + '</h2><p>Nomor bets ' + e(m.kode_bets) + (m.basis ? ' · ' + e(m.basis) : '') + ' · versi aktif ' + e(m.versi_aktif) + (lihat.id !== vAkt.id && !edit ? ' · <b>menampilkan ' + e(lihat.id) + '</b>' : '') + '</p>' + (m.sumber ? '<p class="kecil-t">Sumber: ' + e(m.sumber) + '</p>' : '') + '</div>' +
        (admin && !edit ? '<div class="baris-f bungkus"><button type="button" class="btn primer kecil" data-edit>' + I('pencil') + 'Buat revisi</button><button type="button" class="btn kecil" data-onoff>' + (m.aktif ? 'Nonaktifkan master' : 'Aktifkan') + '</button></div>' : '') + '</div>';
      var warn = cekMaster(rows); if (warn.length) h += '<div class="kartu-isi" style="padding-bottom:8px">' + warn.map(function (x) { return '<p class="kecil-t" style="color:var(--warn)">⚠ ' + e(x) + '</p>'; }).join('') + '</div>';
      if (!edit) h += '<div class="kartu-isi rapat"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Komponen</th><th>Kemasan</th><th>Unit</th><th>Kode material</th>' + ML.TAHAP.map(function (s) { return '<th class="n">' + e(ML.LABEL[s]) + '</th>'; }).join('') + '<th class="n">Total</th><th class="n">Adjustment (u/ bon)</th><th>Aktif</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) { return '<tr' + (r.aktif === false ? ' style="opacity:.5"' : '') + '><td><b>' + e(r.komponen) + '</b></td><td>' + e(r.kemasan || '') + '</td><td>' + e(r.unit || '') + '</td><td class="mono">' + e(r.kode || '–') + '</td>' + ML.TAHAP.map(function (s) { var v = (r.q || {})[s]; return '<td class="n">' + (v ? F.n(v) : '') + '</td>'; }).join('') + '<td class="n"><b>' + F.n(r.total) + '</b></td><td class="n"><b>' + F.n(r.adj) + '</b></td><td>' + (r.aktif === false ? 'tidak' : 'ya') + '</td></tr>'; }).join('') : '<tr><td colspan="15" class="redup">Belum ada komponen. Isi lewat Buat revisi.</td></tr>') + '</tbody></table></div></div>';
      else h += '<div class="kartu-isi"><datalist id="dl-mat-med">' + ((Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.material : [])).map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist><div class="grid-inp" style="overflow-x:auto"><table style="min-width:1250px"><thead><tr><th style="text-align:left;padding-left:12px">Komponen</th><th>Kemasan</th><th>Unit</th><th>Kode material</th>' + ML.TAHAP.map(function (s) { return '<th>' + e(ML.LABEL[s]) + '</th>'; }).join('') + '<th>Total</th><th>Adj</th><th>Aktif</th></tr></thead><tbody>' +
        rows.map(function (r, i) { var inp = function (k, v, gaya, lain) { return '<input data-e="' + k + '" data-i="' + i + '" value="' + e(v === null || v === undefined ? '' : v) + '" style="' + (gaya || '') + '"' + (lain || '') + '>'; }; return '<tr><td>' + inp('komponen', r.komponen, 'text-align:left;min-width:160px') + '</td><td>' + inp('kemasan', r.kemasan, 'min-width:70px') + '</td><td>' + inp('unit', r.unit, 'min-width:64px') + '</td><td>' + inp('kode', r.kode, 'min-width:140px', ' list="dl-mat-med"') + '</td>' + ML.TAHAP.map(function (s) { return '<td>' + inp('q.' + s, (r.q || {})[s], '', ' inputmode="decimal"') + '</td>'; }).join('') + '<td>' + inp('total', r.total, '', ' inputmode="decimal"') + '</td><td>' + inp('adj', r.adj, '', ' inputmode="decimal"') + '</td><td style="text-align:center"><input type="checkbox" data-e="aktif" data-i="' + i + '"' + (r.aktif === false ? '' : ' checked') + ' aria-label="aktif"></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="redup kecil-t jeda-k">Sel tahap kosong = tidak dipakai (bukan 0). Total &amp; Adjustment diisi sesuai sumber — aplikasi tidak menghitung ulang, hanya memberi peringatan bila tidak sama dengan jumlah tahap. Komponen tidak dihapus: hilangkan centang Aktif untuk menonaktifkan.</p>' +
        '<div class="baris-f bungkus jeda-k" style="gap:8px;align-items:flex-end"><button type="button" class="btn kecil" data-tambahbaris>' + I('plus') + 'Komponen</button><div class="fld" data-k="catatan" style="flex:1 1 260px"><label>Catatan revisi <span class="wajib">*</span></label><input class="inp" data-catatan><span class="galat"></span></div><button type="button" class="btn primer" data-simpanrevisi>' + I('save') + 'Simpan sebagai versi ' + (m.versi.length + 1) + '</button><button type="button" class="btn" data-batal>Batal</button></div></div>';
      h += '</div><div class="kartu jeda"><div class="kartu-kepala"><div><h2>Versi master</h2><p>' + m.versi.length + ' versi · versi lama tidak pernah diubah</p></div></div><div class="kartu-isi">' + m.versi.slice().reverse().map(function (v) { return '<div class="baris-info"><span><b style="color:var(--tinta)">' + e(v.id) + '</b> ' + (v.id === m.versi_aktif ? '<span class="pil kecil ok">aktif</span> ' : '') + e(F.waktu(v.waktu)) + ' · ' + e(v.oleh || '') + ' · dipakai ' + v.dipakai + ' PO<br><small>' + e(v.catatan || '') + '</small></span><b><button type="button" class="btn kecil hantu" data-lihat="' + e(v.id) + '">Lihat</button></b></div>'; }).join('') + '</div></div>';
      w.innerHTML = h;
    }
    if (!m) w.innerHTML = h;
    w.querySelectorAll('[data-mm]').forEach(function (b) { b.onclick = function () { st.mm = b.dataset.mm; st.lihat = null; st.edit = null; st.editRows = null; ctx.segar(); }; });
    var bC = w.querySelector('[data-contoh]'); if (bC) bC.onclick = function () { UI.kerja(bC, function () { return T('medium.master.simpan', { contoh: true }); }).then(function (r) { UI.toast('Master ' + r.id + ' dimuat' + (r.peringatan.length ? ' dengan ' + r.peringatan.length + ' catatan pemeriksaan.' : '.'), 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); };
    var bB = w.querySelector('[data-baru]'); if (bB) bB.onclick = function () {
      var fw = w.querySelector('[data-formbaru]'); fw.innerHTML = '<div class="kartu pad" style="margin-bottom:14px"><form class="form" novalidate><div class="fld l2" data-k="id"><label>ID (unik) <span class="wajib">*</span></label><input class="inp mono" name="id" placeholder="nPOL2-200L"><span class="galat"></span></div><div class="fld l2" data-k="kode_bets"><label>Kode bets <span class="wajib">*</span></label><input class="inp" name="kode_bets"><span class="galat"></span></div><div class="fld l2"><label>Basis</label><input class="inp" name="basis" placeholder="1 bets = 200 Liter"></div><div class="fld l4" data-k="nama"><label>Nama tabel <span class="wajib">*</span></label><input class="inp" name="nama" placeholder="Kebutuhan Media untuk 1 Bets (…)"><span class="galat"></span></div><div class="fld l2"><label>Sumber</label><input class="inp" name="sumber" placeholder="opsional"></div></form><p class="redup kecil-t jeda-k">Master baru dibuat kosong (tanpa angka contoh). Isi komponennya lewat Buat revisi.</p><div class="baris-f jeda-k"><button type="button" class="btn primer" data-buat>Buat master</button><button type="button" class="btn" data-tutupbaru>Batal</button></div></div>';
      fw.querySelector('[data-tutupbaru]').onclick = function () { fw.innerHTML = ''; };
      fw.querySelector('[data-buat]').onclick = function () { var f = fw.querySelector('form'); UI.kerja(this, function () { return T('medium.master.simpan', { baru: true, id: f.id.value.trim(), kode_bets: f.kode_bets.value, nama: f.nama.value, basis: f.basis.value, sumber: f.sumber.value, baris: [] }); }, { form: f }).then(function (r) { st.mm = r.id; UI.toast('Master ' + r.id + ' dibuat.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); };
    };
    if (!m) return;
    var bE = w.querySelector('[data-edit]'); if (bE) bE.onclick = function () { st.edit = m.id; st.editRows = null; ctx.segar(); };
    var bO = w.querySelector('[data-onoff]'); if (bO) bO.onclick = function () { UI.kerja(bO, function () { return T('medium.master.aktif', { id: m.id, aktif: !m.aktif }); }).then(function () { App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); };
    w.querySelectorAll('[data-lihat]').forEach(function (b) { b.onclick = function () { st.lihat = b.dataset.lihat; st.edit = null; ctx.segar(); }; });
    var bBt = w.querySelector('[data-batal]'); if (bBt) bBt.onclick = function () { st.edit = null; st.editRows = null; ctx.segar(); };
    w.querySelectorAll('[data-e]').forEach(function (x) {
      x.addEventListener(x.type === 'checkbox' ? 'change' : 'input', function () {
        var r = st.editRows[+x.dataset.i], k = x.dataset.e;
        if (k === 'aktif') r.aktif = x.checked; else if (k.indexOf('q.') === 0) { r.q = r.q || {}; var v = F.baca(x.value); if (v) r.q[k.slice(2)] = v; else delete r.q[k.slice(2)]; } else if (k === 'total' || k === 'adj') r[k] = F.baca(x.value) === null ? '' : F.baca(x.value); else r[k] = x.value;
      });
    });
    var bTb = w.querySelector('[data-tambahbaris]'); if (bTb) bTb.onclick = function () { st.editRows.push({ id: '', komponen: '', kemasan: '', unit: '', kode: '', q: {}, total: '', adj: '', aktif: true }); var c = w.querySelector('[data-catatan]').value; ctx.segar(); setTimeout(function () { var x = D.querySelector('[data-catatan]'); if (x) x.value = c; }, 400); };
    var bS = w.querySelector('[data-simpanrevisi]'); if (bS) bS.onclick = function () {
      var cat = w.querySelector('[data-catatan]').value.trim(); if (!cat) { UI.tandaiGalat(w, { catatan: 'Catatan revisi wajib diisi.' }); return; }
      UI.kerja(bS, function () { return T('medium.master.simpan', { id: m.id, catatan: cat, baris: st.editRows.filter(function (r) { return (r.komponen || '').trim(); }) }); }).then(function (r) { st.edit = null; st.editRows = null; UI.toast('Versi ' + r.versi_id + ' disimpan dan aktif. PO yang memakai versi lama tetap memakainya sampai dihitung ulang.', 'ok', { durasi: 6500 }); MR.Router.muatUlang(); }).catch(function () { });
    };
  }
  function cekMaster(rows) {
    var w = []; (rows || []).forEach(function (r) { if (r.aktif === false) return; var s = 0; ML.TAHAP.forEach(function (t) { s += +((r.q || {})[t]) || 0; });
      if (r.total !== '' && r.total !== null && r.total !== undefined && s !== +r.total) w.push(r.komponen + ' ' + (r.kemasan || '') + ': jumlah tahap ' + s + ' ≠ Total ' + r.total);
      if (r.adj !== '' && r.adj !== null && r.adj !== undefined && r.total !== '' && +r.adj < +r.total) w.push(r.komponen + ': Adjustment lebih kecil dari Total');
      if (/^I\s*L$/.test(String(r.kemasan || '').trim())) w.push(r.komponen + ': kemasan tertulis "' + r.kemasan + '" di sumber (mungkin maksudnya 1 L) — ubah lewat revisi bila perlu'); });
    return w;
  }
  function medAtur(w, d) {
    var c = d.cfg, L = [['hariSebelumButuh', 'Ingatkan bila tanggal butuh tinggal ≤ … hari', 14], ['hariDitinjau', 'Tandai "Ditinjau" terlalu lama setelah … hari', 7], ['hariDisetujui', 'Tandai "Disetujui" belum dipesan setelah … hari', 3], ['hariSebelumDatang', 'Ingatkan bila perkiraan datang tinggal ≤ … hari', 3]], admin = UIX.admin();
    w.innerHTML = '<div class="kartu" style="max-width:760px"><div class="kartu-kepala"><div><h2>Batas pengingat</h2><p>Nilai bawaan bisa diubah; ini bukan lama pengiriman.</p></div></div><div class="kartu-isi"><form class="form" novalidate>' + L.map(function (x) { return '<div class="fld l3" data-k="' + x[0] + '"><label>' + e(x[1]) + '</label><input class="inp" name="' + x[0] + '" inputmode="numeric" value="' + e(c[x[0]]) + '"' + (admin ? '' : ' disabled') + '><span class="bantu">bawaan ' + x[2] + '</span><span class="galat"></span></div>'; }).join('') + '</form>' + (admin ? '<button type="button" class="btn primer jeda-k" data-simpan>' + I('save') + 'Simpan</button>' : '<p class="redup kecil-t jeda-k">Hanya Admin yang dapat mengubah batas pengingat.</p>') + '</div></div>';
    var b = w.querySelector('[data-simpan]'); if (b) b.onclick = function () { var f = w.querySelector('form'), p = {}; L.forEach(function (x) { p[x[0]] = f[x[0]].value; }); UI.kerja(b, function () { return T('medium.atur', p); }, { form: f }).then(function () { UI.toast('Batas pengingat disimpan.', 'ok'); MR.Router.muatUlang(); }).catch(function () { }); };
  }
  /* ---------- Laci item: status & pesanan, pemetaan material, penerimaan ---------- */
  function laciItem(it, d) {
    var ev = it.ev, rec = d.terima.filter(function (t) { return t.item === it.id; }).sort(function (a, b) { return a.tg < b.tg ? -1 : 1; }), boleh = tulis(), golive = ((Sesi.boot || {}).setting || {}).mode === 'golive';
    var mat = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.material : []), m = it.kd ? mat.filter(function (x) { return x.kd === it.kd; })[0] : null;
    var isi = '<div class="baris-f bungkus" style="gap:6px;margin-bottom:12px">' + chipSt(ev.status, ev) + '<span class="kecil-t redup">' + e(it.id) + '</span></div>' +
      '<div class="info-grid">' + [['Rencana', F.q(it.jumlah, it.unit)], ['Dipesan', F.n(it.pesan)], ['Diterima', F.n(ev.diterima)], ['Sisa', F.n(ev.sisa)], ['Tgl butuh', it.butuh ? F.tgl(it.butuh) : '–'], ['Bulan rencana', blnLabel(it.bulan)], ['Gedung', it.g ? F.gL(it.g) : '–'], ['Kemasan', it.kemasan || '–'], ['Project · PO', (it.pNama || '–') + (it.po ? ' · ' + it.po : '')], ['Sumber', it.sumber === 'po' ? 'Kebutuhan PO (' + (it.vid || '') + ')' : 'Manual']].map(function (x) { return '<div><span>' + e(x[0]) + '</span><b>' + e(x[1]) + '</b></div>'; }).join('') + '</div>' +
      (ev.terlambat ? '<div class="banner bahaya jeda-k">' + I('circle-alert') + '<span class="tumbuh">Terlambat: ' + e(ev.alasanTerlambat) + '</span></div>' : '') + (ev.pengingat.length && !ev.terlambat ? '<div class="banner warn jeda-k">' + I('bell') + '<span class="tumbuh">' + e(ev.pengingat.map(function (p) { return p.teks; }).join(' · ')) + '</span></div>' : '') +
      '<div class="petak jeda" style="display:block"><h3>Material di master</h3><p class="kecil-t" style="margin:6px 0 10px">' + (m ? '<span class="mono">' + e(it.kd) + '</span> · ' + e(m.nm) + ' · satuan ' + e(m.sat || '–') : (it.kd ? 'Kode <span class="mono">' + e(it.kd) + '</span> belum ada di master material.' : '<b style="color:var(--bahaya)">Belum dipetakan.</b>')) + '</p>' +
      (boleh ? '<div class="baris-f bungkus" style="gap:8px;align-items:flex-end"><div class="fld" data-k="kode" style="flex:1 1 220px"><label>Petakan ke material</label><input class="inp mono" data-peta list="dl-mat-item" value="' + e(it.kd || '') + '"><span class="galat"></span></div><datalist id="dl-mat-item">' + mat.map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist><button type="button" class="btn kecil" data-simpanpeta>Simpan pemetaan</button></div>' : '') + '</div>' +
      '<div class="petak jeda" style="display:block"><h3>Status &amp; pesanan</h3><form class="form jeda-k" novalidate data-fst>' +
      '<div class="fld l3" data-k="status"><label>Status</label><select class="inp" name="status"' + (boleh ? '' : ' disabled') + '>' + ML.MANUAL.map(function (s) { var pilih = it.status === s || (s === 'ordered' && (it.status === 'partial' || it.status === 'received')); return '<option value="' + s + '"' + (pilih ? ' selected' : '') + '>' + e(ML.ST[s]) + '</option>'; }).join('') + '</select><span class="bantu">Diterima sebagian/penuh diisi otomatis dari penerimaan.</span><span class="galat"></span></div>' +
      '<div class="fld l3" data-k="qty_pesan"><label>Jumlah dipesan</label><input class="inp" name="qty_pesan" inputmode="decimal" value="' + e(it.pesan || '') + '"><span class="galat"></span></div>' +
      '<div class="fld l3"><label>Tanggal rencana pengadaan</label><input class="inp" type="date" name="tgl_rencana" value="' + e(it.rencana || '') + '"></div><div class="fld l3"><label>Perkiraan datang</label><input class="inp" type="date" name="tgl_perkiraan" value="' + e(it.datang || '') + '"></div>' +
      '<div class="fld l3"><label>Supplier (opsional)</label><input class="inp" name="supplier" value="' + e(it.supplier || '') + '"></div><div class="fld l3"><label>No. PO / referensi (opsional)</label><input class="inp" name="no_po" value="' + e(it.noPO || '') + '"></div>' +
      '<div class="fld l3"><label>Tgl butuh (koreksi rencana)</label><input class="inp" type="date" name="tgl_butuh" value="' + e(it.butuh || '') + '"></div><div class="fld l3" data-k="jumlah"><label>Jumlah rencana (koreksi)</label><input class="inp" name="jumlah" inputmode="decimal" value="' + e(it.jumlah === null ? '' : it.jumlah) + '"><span class="galat"></span></div>' +
      '<div class="fld"><label>Catatan</label><input class="inp" name="catatan" value="' + e(it.catatan || '') + '"></div><div class="fld" data-k="alasan"><label>Alasan perubahan (wajib untuk Dibatalkan)</label><input class="inp" name="alasan"><span class="galat"></span></div></form>' +
      (boleh ? '<button type="button" class="btn primer jeda-k" data-simpanst>' + I('save') + 'Simpan</button>' : '') + '</div>' +
      '<div class="petak jeda" style="display:block"><div class="baris-f" style="justify-content:space-between"><h3>Penerimaan barang (' + rec.filter(function (r) { return !r.batal; }).length + ')</h3>' + (boleh && ev.status !== 'cancelled' ? '<button type="button" class="btn primer kecil" data-terimabaru>' + I('plus') + 'Catat penerimaan</button>' : '') + '</div>' +
      (rec.length ? '<div class="tabel-wadah jeda-k"><table class="tabel"><thead><tr><th>Tanggal</th><th class="n">Jumlah</th><th>Gedung · lokasi</th><th>ARR</th><th>Masuk stok</th><th></th></tr></thead><tbody>' + rec.map(function (r) { return '<tr' + (r.batal ? ' style="opacity:.55"' : '') + '><td>' + F.tgl(r.tg) + '<small>' + e(r.oleh || '') + '</small></td><td class="n"><b>' + F.n(r.q) + '</b></td><td>' + e(F.gL(r.g) + ' · ' + (r.lok || '') + (r.rak ? ' · ' + r.rak : '')) + '</td><td class="mono">' + e(r.arr || '–') + '</td><td>' + (r.stok ? '<span class="mono kecil-t">' + e(r.tx) + '</span>' : 'tidak') + (r.batal ? '<small>DIBATALKAN: ' + e(r.alasan || '') + '</small>' : '') + '</td><td>' + (r.batal || !boleh ? '' : '<button type="button" class="btn kecil" data-ubahterima="' + e(r.id) + '">Ubah</button> <button type="button" class="btn kecil bahaya" data-bataltrm="' + e(r.id) + '">Batalkan</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="redup kecil-t jeda-k">Belum ada penerimaan.</p>') + '<div data-fterima></div></div>' +
      '<p class="redup kecil-t jeda">' + (it.ket ? e(it.ket) + ' · ' : '') + 'Riwayat perubahan item tercatat di menu Riwayat Perubahan.</p>';
    var L = UI.laci({ judul: it.nm, sub: e((it.kemasan || '') + (it.unit ? ' · ' + it.unit : '') + ' · item pengadaan medium'), lebar: true, kaki: false, isi: isi }), w = L.isi;
    function selesai(pesan) { L.tutup(); UI.toast(pesan, 'ok'); MR.Router.muatUlang(); }
    var bP = w.querySelector('[data-simpanpeta]'); if (bP) bP.onclick = function () { var v = w.querySelector('[data-peta]').value.trim(); UI.kerja(bP, function () { return T('medium.item.simpan', { id: it.id, kode: v }); }, { form: w }).then(function () { selesai(v ? 'Item dipetakan ke ' + v + '.' : 'Pemetaan dihapus.'); }).catch(function () { }); };
    var bS = w.querySelector('[data-simpanst]'); if (bS) bS.onclick = function () { var f = w.querySelector('[data-fst]'), p = { id: it.id }; ['status', 'qty_pesan', 'tgl_rencana', 'tgl_perkiraan', 'supplier', 'no_po', 'tgl_butuh', 'jumlah', 'catatan', 'alasan'].forEach(function (k) { p[k] = f[k].value; }); UI.kerja(bS, function () { return T('medium.item.simpan', p); }, { form: f }).then(function () { selesai('Item disimpan.'); }).catch(function () { }); };
    w.querySelectorAll('[data-bataltrm]').forEach(function (b) { b.onclick = function () { UI.tanya({ judul: 'Batalkan penerimaan ini?', sub: 'Transaksi masuk stoknya (bila ada) ikut dibatalkan, tidak dihapus.', label: 'Alasan', ok: 'Batalkan penerimaan', bahaya: true }).then(function (a) { if (a) UI.kerja(b, function () { return T('medium.terima.batal', { id: b.dataset.bataltrm, alasan: a }); }).then(function () { selesai('Penerimaan dibatalkan.'); }).catch(function () { }); }); }; });
    function formTerima(r) {
      var box = w.querySelector('[data-fterima]'), stok = r ? r.stok : golive;
      box.innerHTML = '<form class="form jeda-k" novalidate style="background:var(--isian);padding:14px;border-radius:10px"><div class="fld"><b>' + (r ? 'Ubah penerimaan' : 'Konfirmasi barang benar-benar diterima') + '</b></div>' +
        '<div class="fld l2" data-k="jumlah"><label>Jumlah diterima <span class="wajib">*</span></label><input class="inp" name="jumlah" inputmode="decimal" value="' + e(r ? r.q : (ev.sisa || '')) + '"><span class="galat"></span></div><div class="fld l2" data-k="tanggal"><label>Tanggal diterima <span class="wajib">*</span></label><input class="inp" type="date" name="tanggal" value="' + e(r ? r.tg : d.acuan) + '"><span class="galat"></span></div>' +
        '<div class="fld l2" data-k="gedung"><label>Gedung <span class="wajib">*</span></label><select class="inp" name="gedung">' + UIX.opsiGedung(r ? r.g : (it.g || ''), '', true) + '</select><span class="galat"></span></div><div class="fld l2" data-k="lokasi"><label>Lokasi simpan <span class="wajib">*</span></label><input class="inp" name="lokasi" value="' + e(r ? r.lok : '') + '"><span class="galat"></span></div><div class="fld l2"><label>Rak</label><input class="inp" name="rak" value="' + e(r ? r.rak : '') + '"></div><div class="fld l2"><label>ARR / batch / referensi</label><input class="inp mono" name="arr" value="' + e(r ? r.arr : '') + '"></div>' +
        '<div class="fld" data-k="buat_stok"><label class="sakelar kecil-t"><input type="checkbox" name="buat_stok"' + (stok ? ' checked' : '') + '><i></i><span>Catat sebagai transaksi <b>masuk stok</b> (buku stok)' + (golive ? '' : '. Mode trial: transaksi masuk biasanya juga dicatat di spreadsheet — centang hanya jika tidak, supaya stok tidak terhitung dua kali.') + '</span></label><span class="galat"></span></div>' +
        '<div class="fld"><div class="baris-f"><button type="button" class="btn primer" data-kirim>' + I('save') + 'Simpan penerimaan</button><button type="button" class="btn" data-tutupf>Tutup</button></div></div></form>';
      var f = box.querySelector('form'); box.querySelector('[data-tutupf]').onclick = function () { box.innerHTML = ''; };
      box.querySelector('[data-kirim]').onclick = function () { var b = this; UI.kerja(b, function () { return T('medium.terima.simpan', { item_id: it.id, id: r ? r.id : '', jumlah: f.jumlah.value, tanggal: f.tanggal.value, gedung: f.gedung.value, lokasi: f.lokasi.value, rak: f.rak.value, arr: f.arr.value, buat_stok: f.buat_stok.checked }); }, { form: f }).then(function () { selesai('Penerimaan dicatat.'); }).catch(function () { }); };
      f.jumlah.focus();
    }
    var bT = w.querySelector('[data-terimabaru]'); if (bT) bT.onclick = function () { formTerima(null); };
    w.querySelectorAll('[data-ubahterima]').forEach(function (b) { b.onclick = function () { formTerima(rec.filter(function (r) { return r.id === b.dataset.ubahterima; })[0]); }; });
  }
  function formManual(d) {
    var proj = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.project : []), mat = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.material : []);
    var m = UI.modal({ judul: 'Item rencana pengadaan (manual)', sub: 'Untuk kebutuhan medium di luar perhitungan PO. Tidak membuat stok.', lebar: true,
      isi: '<form class="form" novalidate><div class="fld l4" data-k="nama"><label>Nama media <span class="wajib">*</span></label><input class="inp" name="nama"><span class="galat"></span></div><div class="fld l2" data-k="jumlah"><label>Jumlah rencana <span class="wajib">*</span></label><input class="inp" name="jumlah" inputmode="decimal"><span class="galat"></span></div>' +
        '<div class="fld l2"><label>Kemasan</label><input class="inp" name="kemasan" placeholder="mis. 1 L"></div><div class="fld l2"><label>Unit</label><input class="inp" name="unit" placeholder="mis. Botol"></div><div class="fld l2" data-k="tgl_butuh"><label>Tanggal butuh</label><input class="inp" type="date" name="tgl_butuh"><span class="galat"></span></div>' +
        '<div class="fld l3" data-k="kode"><label>Kode material (bila sudah ada)</label><input class="inp mono" name="kode" list="dl-mat-manual"><datalist id="dl-mat-manual">' + mat.map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist><span class="galat"></span></div>' +
        '<div class="fld l3"><label>Gedung</label><select class="inp" name="gedung"><option value="">—</option>' + UIX.opsiGedung('', '', true) + '</select></div><div class="fld l3"><label>Project</label><select class="inp" name="project_id"><option value="">—</option>' + proj.filter(function (p) { return p.st !== 'selesai'; }).map(function (p) { return '<option value="' + e(p.id) + '">' + e(p.nama) + '</option>'; }).join('') + '</select></div><div class="fld l3"><label>PO / batch (teks)</label><input class="inp" name="po_label"></div><div class="fld"><label>Catatan</label><input class="inp" name="catatan"></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>' + I('save') + 'Simpan item</button>' });
    m.el.querySelector('[data-ok]').onclick = function () { var f = m.el.querySelector('form'), p = {}; ['nama', 'jumlah', 'kemasan', 'unit', 'tgl_butuh', 'kode', 'gedung', 'project_id', 'po_label', 'catatan'].forEach(function (k) { p[k] = f[k].value; }); UI.kerja(this, function () { return T('medium.item.simpan', p); }, { form: f }).then(function () { m.tutup(); UI.toast('Item rencana ditambahkan.', 'ok'); MR.Router.muatUlang(); }).catch(function () { }); };
  }

  /* ---------- Tab "Item Request & Medium" di Detail Project ---------- */
  W.HAL = W.HAL || {};
  W.HAL.tabIRMedium = function (w, d, ctx, st) {
    var p = d.info, app = p.sumber !== 'jadwal', admin = UIX.admin();
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h2>Item Request project ini</h2><p>Dari kolom Project di tab Item Request (bila sudah ditambahkan client)</p></div><a class="btn kecil" href="#/ir">' + I('external-link') + 'Item Request & PR</a></div><div data-ir></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Kebutuhan Medium per Production Order</h2><p>Dihitung dari master kebutuhan medium; tersimpan sebagai snapshot per PO</p></div><a class="btn kecil" href="#/medium?tab=kebutuhan">' + I('external-link') + 'Pengadaan Medium</a></div><div class="kartu-isi" data-med><p class="redup">Memuat…</p></div></div>';
    new UIX.Tabel(w.querySelector('[data-ir]'), { kunci: function (r) { return r.id; }, per: 15, kosong: 'Belum ada Item Request yang ditautkan ke project ini', kosongSub: 'Isi kolom Project di tab Item Request pada spreadsheet.', ekspor: 'Item Request ' + p.nama, klik: function (r) { MR.Router.ke('ir?pb=' + encodeURIComponent(r.nomor_ir || '')); },
      kolom: [{ label: 'No. Request', render: function (r) { return '<b class="mono">' + e(r.nomor_ir || '—') + '</b>'; } }, { label: 'Material', k: 'nama' }, { label: 'Status', render: function (r) { return chipIR(r.status); }, teks: function (r) { return stIR(r.status); } }, { label: 'Submit', render: function (r) { return (r.submit ? F.tgl(r.submit) : '—') + (r.menunggu ? '<small style="color:var(--bahaya)">' + r.umur + ' hari menunggu</small>' : ''); } }, { label: 'Diterima', render: function (r) { return r.terima ? F.tgl(r.terima) : '—'; } }, { label: 'Anomali', render: function (r) { return r.ms.map(function (m) { return '<span class="pil kecil warn">' + e(m) + '</span>'; }).join(' '); }, teks: function (r) { return r.ms.join('; '); } }] }).set(d.ir || []);
    var box = w.querySelector('[data-med]');
    if (!app) { box.innerHTML = '<p class="redup">Kebutuhan medium dihitung untuk project yang dikelola aplikasi. ' + (admin ? 'Adopsi project ini ke aplikasi (tombol di atas) untuk mengatur tipe medium per PO.' : '') + '</p>'; return; }
    Q('medium.data', {}).then(function (md) {
      if (ctx.basi()) return;
      var masters = md.master.filter(function (m) { return m.aktif; }), pos = md.po.filter(function (o) { return o.pid === p.id; });
      if (!pos.length) { box.innerHTML = '<p class="redup">Belum ada Production Order aktif.</p>'; return; }
      box.innerHTML = (masters.length ? '' : '<div class="banner bahaya" style="margin-bottom:12px">' + I('circle-alert') + '<span class="tumbuh">Belum ada master kebutuhan medium. Buka Pengadaan Medium → Master kebutuhan.</span></div>') + pos.map(function (o) {
        var k = md.keb.filter(function (x) { return x.bid === o.bid; })[0], items = md.items.filter(function (i) { return i.bid === o.bid; }), tahapPilih = k ? k.tahap : ML.TAHAP;
        var status = !o.mid ? ['Tipe medium belum ditentukan', 'var(--bahaya)'] : !k ? ['Belum dihitung', 'var(--warn)'] : (masters.some(function (m) { return m.id === k.mid && m.versi_aktif !== k.vid; }) ? ['Master punya versi baru — hitung ulang bila perlu', 'var(--warn)'] : ['Dihitung · ' + k.vid, 'var(--ok)']);
        return '<div class="petak" style="display:block;margin-bottom:12px" data-po="' + e(o.bid) + '"><div class="baris-f bungkus" style="justify-content:space-between"><b>' + e(o.po) + '</b><span class="kecil-t" style="color:' + status[1] + ';font-weight:600">' + e(status[0]) + '</span></div>' +
          (admin ? '<div class="baris-f bungkus jeda-k" style="gap:8px;align-items:flex-end"><div class="fld" style="flex:1 1 240px"><label>Tipe / master medium</label><select class="inp" data-m><option value="">— belum ditentukan —</option>' + masters.map(function (m) { return '<option value="' + e(m.id) + '"' + (o.mid === m.id ? ' selected' : '') + '>' + e(m.kode_bets + ' · ' + m.nama) + '</option>'; }).join('') + '</select></div><div class="fld" style="width:110px"><label>Jumlah bets</label><input class="inp" data-n inputmode="numeric" value="' + e(k ? k.n : o.n || 1) + '"></div><button type="button" class="btn kecil" data-hitung>' + I('gauge') + 'Hitung &amp; tinjau</button></div>' +
            '<div class="jeda-k"><span class="label">Tahap yang dihitung</span><div class="baris-f bungkus" style="gap:10px;margin-top:6px">' + ML.TAHAP.map(function (s) { return '<label class="baris-f kecil-t" style="gap:4px"><input type="checkbox" data-t="' + s + '"' + (tahapPilih.indexOf(s) > -1 ? ' checked' : '') + '>' + e(ML.LABEL[s]) + (o.tt[{ Ino: 'I', Pool: 'H' }[s] || s] ? '<span class="redup">(' + F.tglP(o.tt[{ Ino: 'I', Pool: 'H' }[s] || s]) + ')</span>' : '') + '</label>'; }).join('') + '</div></div>' : '') +
          '<div data-pratinjau></div>' + (k ? '<details class="jeda-k"><summary class="kecil-t" style="cursor:pointer;font-weight:600">Perhitungan tersimpan · ' + e(k.vid) + ' · ' + k.n + ' bets · Total ' + F.n(k.total) + ' · Adj ' + F.n(k.adj) + ' · ' + e(F.waktu(k.waktu)) + ' oleh ' + e(k.oleh || '–') + '</summary><div class="jeda-k">' + tabelKeb(k, true) + '</div></details>' : '') +
          (items.length ? '<p class="kecil-t redup jeda-k">' + items.length + ' item rencana pengadaan · ' + items.filter(function (i) { return i.ev.status === 'received'; }).length + ' diterima penuh · <a href="#/medium?tab=daftar">lihat daftar</a></p>' : '') + '</div>';
      }).join('');
      box.querySelectorAll('[data-po]').forEach(function (el) {
        var b = el.querySelector('[data-hitung]'); if (!b) return;
        b.onclick = function () {
          var mid = el.querySelector('[data-m]').value, n = el.querySelector('[data-n]').value, tahap = [].filter.call(el.querySelectorAll('[data-t]'), function (x) { return x.checked; }).map(function (x) { return x.dataset.t; }), pv = el.querySelector('[data-pratinjau]');
          var payload = { project_id: p.id, batch_id: el.dataset.po, master_id: mid, n_bets: n, tahap: tahap };
          UI.kerja(b, function () { return T('medium.kebutuhan.hitung', payload); }).then(function (r) {
            if (!r.calc) pv.innerHTML = '<div class="banner warn jeda-k">' + I('info') + '<span class="tumbuh">Tipe medium PO ini akan dikosongkan; perhitungan tersimpan dinonaktifkan.</span><button type="button" class="btn kecil bahaya" data-simpan>Kosongkan</button></div>';
            else pv.innerHTML = '<div class="jeda-k"><p class="kecil-t"><b>Pratinjau</b> · ' + e(r.calc.versi_id) + ' · ' + r.calc.n_bets + ' bets · Total ' + F.n(r.calc.total) + ' · Adjustment ' + F.n(r.calc.adj) + '</p>' + tabelKeb(r.calc, true) +
              (r.lama ? (r.dampak.length ? '<div class="banner warn jeda-k">' + I('triangle-alert') + '<span class="tumbuh"><b>Dampak terhadap perhitungan tersimpan:</b> ' + e(r.dampak.slice(0, 8).map(function (x) { return x.komponen + ' ' + (x.kemasan || '') + ' ' + (x.dAdj >= 0 ? '+' : '') + x.dAdj; }).join(' · ')) + (r.dampak.length > 8 ? ' · …' : '') + '</span></div>' : '<p class="kecil-t redup jeda-k">Tidak ada perubahan dibanding perhitungan tersimpan.</p>') : '') +
              '<div class="baris-f jeda-k"><button type="button" class="btn primer kecil" data-simpan>' + I('save') + 'Simpan perhitungan</button><button type="button" class="btn kecil" data-batal>Batal</button></div></div>';
            var bb = pv.querySelector('[data-batal]'); if (bb) bb.onclick = function () { pv.innerHTML = ''; };
            pv.querySelector('[data-simpan]').onclick = function () { var s = this; UI.kerja(s, function () { return T('medium.kebutuhan.hitung', Object.assign({ simpan: true }, payload)); }).then(function () { UI.toast('Kebutuhan medium PO disimpan. Jadikan rencana di Pengadaan Medium → Kebutuhan PO.', 'ok', { durasi: 6000 }); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); };
          }).catch(function () { });
        };
      });
    }).catch(function (er) { box.innerHTML = '<p class="redup">' + e(er.message || 'Data medium gagal dimuat.') + '</p>'; });
  };
})(window, document);
