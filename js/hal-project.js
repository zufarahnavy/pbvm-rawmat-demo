/* Project & Production Order (FR-08) + Detail Project (FR-14).
 * Tata letak mengikuti aplikasi trial: daftar kartu Aktif/Selesai, form "Buat Project Baru" satu halaman
 * dengan pratinjau Gantt, dan detail berisi info project, Gantt, tabel PO & tanggal tahap (bisa menggeser
 * tahap sesudahnya), tambah PO, serta kebutuhan RawMat per batch per tahap. Tab Ringkasan, Persiapan Bahan,
 * Transaksi, Item Request & Medium, dan Riwayat tetap ada (PRD FR-14). */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F, G = UIX.G;
  var TAHAP = ['R', 'P1', 'P2', 'P3', 'P4', 'P5', 'I', 'H'];
  var SUMBER = { jadwal: ['Spreadsheet', 'file-spreadsheet'], aplikasi: ['Aplikasi', 'layers'], diadopsi: ['Diadopsi', 'git-merge'] };
  var STP = { aktif: ['Aktif', 'ok', 'circle-check'], rencana: ['Rencana', 'info', 'clock'], selesai: ['Selesai', 'abu', 'check-check'] };
  var STPO = ['rencana', 'berjalan', 'selesai', 'batal'];
  var AKSI_RW = { project_buat: 'Project dibuat', project_ubah: 'Info project diubah', po_tambah: 'PO ditambah', po_ubah: 'PO diubah', template_ubah: 'Kebutuhan per tahap diubah', project_tutup: 'Project ditutup', project_buka: 'Project dibuka lagi', project_adopsi: 'Diadopsi dari sheet' };
  function warnaG(g) { return !g ? 'gnone' : /43/.test(g) ? 'g43' : /36/.test(g) ? 'g36' : 'glain'; }
  function labelG(p) { return (p.g ? (p.gl || F.gL(p.g)) : 'gedung belum ditetapkan').toUpperCase(); }
  /* Status tampil seperti trial: dihitung dari tanggal terhadap tanggal acuan */
  function statusP(p, acuan) {
    if (p.status === 'selesai') return ['Selesai', 'abu'];
    if (p.mulai && p.mulai > acuan) return ['Akan datang', 'info'];
    if (p.selesai && p.selesai < acuan) return ['Lewat jadwal · belum ditutup', 'warn'];
    return ['Berjalan', 'ok'];
  }
  function chipSumber(p) { return p.sumber === 'jadwal' ? '<span class="tag">' + I('file-spreadsheet', 'kecil') + '&nbsp;Spreadsheet' + (p.tab ? ' · "' + e(p.tab) + '"' : '') + '</span>' : '<span class="tag">' + I('layers', 'kecil') + '&nbsp;Aplikasi' + (p.sumber === 'diadopsi' ? ' · diadopsi dari sheet' : '') + '</span>'; }
  function acuanBoot() { var s = (Sesi.boot || {}).setting || {}; return s.tanggal_acuan || s.hariIni || F.hariIni(); }
  /* Jarak tahap disimpan sebagai hari dari R (R 0, P1 5, …); di layar ditulis per langkah (R→P1 5, P1→P2 5, …) seperti trial */
  function keLangkah(j) { j = j || {}; return TAHAP.map(function (t, k) { if (!k) return 0; var a = j[TAHAP[k - 1]], b = j[t]; return a === '' || b === '' || a === undefined || b === undefined || isNaN(+a) || isNaN(+b) ? 5 : +b - +a; }); }
  function keJarak(g) { var j = {}, c = 0; TAHAP.forEach(function (t, k) { if (k) c += (+g[k] || 0); j[t] = c; }); return j; }
  function tglDariR(r, g) { var o = {}, d = r; TAHAP.forEach(function (t, k) { if (k) d = F.tambahHari(d, +g[k] || 0); o[t] = d; }); return o; }
  function opsiNamaMaterial(id) { var b = Sesi.boot || {}; return '<datalist id="' + id + '">' + (b.namaJadwal || []).concat((b.saldo || []).reduce(function (a, s) { return a.concat(s.al || []); }, []), Object.keys(((b.setting || {}).template) || {})).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).map(function (n) { return '<option value="' + e(n) + '">'; }).join('') + '</datalist>'; }
  function opsiJalur(v) { return ['', 'GC', 'GG', 'SF'].map(function (j) { return '<option value="' + j + '"' + ((v || '') === j ? ' selected' : '') + '>' + (j || '—') + '</option>'; }).join(''); }

  /* ---------------- Daftar ---------------- */
  MR.Router.daftar('project', {
    judul: 'Project & Production Order', kerangka: 'tabel',
    muat: function () { return [['project.list', {}]]; },
    render: function (ctx) { return ctx.arg[0] ? renderDetail(ctx, ctx.arg[0]) : renderDaftar(ctx); }
  });
  function renderDaftar(ctx) {
    var st = ctx.st, admin = UIX.admin(), acuan = acuanBoot();
    return Q('project.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var dipakai = rows.filter(function (p) { return !st.gedung || p.g === st.gedung; });
      var nBuka = dipakai.filter(function (p) { return p.status !== 'selesai'; }).length;
      var tampil = dipakai.filter(function (p) { return st.selesai ? p.status === 'selesai' : p.status !== 'selesai'; }).sort(function (a, b) { return (b.mulai || '') < (a.mulai || '') ? -1 : (b.mulai || '') > (a.mulai || '') ? 1 : 0; });
      var jadwal = rows.filter(function (p) { return p.sumber === 'jadwal' && p.status !== 'selesai'; }), diadopsi = rows.filter(function (p) { return p.sumber === 'diadopsi'; });
      if (ctx.q.buat && admin && !st._buat) { st._buat = 1; st.pf = st.pf || formBaru(st.gedung); }
      ctx.el.innerHTML = UIX.kepala({ remah: ['Jadwal & Project', 'Project & Production Order'], judul: 'Project & Production Order', sub: 'Jadwal Produksi · buat, ubah, tutup project &amp; Production Order', aksi: UIX.segGedung(st.gedung) + (admin && jadwal.length ? '<button type="button" class="btn" data-a="adopsi">' + I('git-merge') + 'Adopsi ke aplikasi</button>' : '') + (admin ? '<button type="button" class="btn primer" data-a="buat" data-kunci="n">' + I('plus') + 'Buat Project Baru <kbd class="petunjuk">N</kbd></button>' : '') }) +
        '<div class="banner info">' + I('info') + '<span class="tumbuh">Project dari <b>spreadsheet</b> dibaca apa adanya (jadwalnya tetap diubah di sheet selama trial); di sini bisa ditetapkan gedung, target, dan status selesai. Project <b>buatan aplikasi</b> bisa diubah penuh. Menutup project tidak menghapus apa pun: jadwal, kebutuhan, dan riwayatnya tetap tersimpan.</span></div>' +
        '<div data-form></div>' +
        '<div class="tab-hal jeda" role="tablist">' + [['buka', 'Aktif', nBuka], ['selesai', 'Selesai', dipakai.length - nBuka]].map(function (t) { var on = (t[0] === 'selesai') === !!st.selesai; return '<button type="button" role="tab" aria-selected="' + on + '" data-a="tabp" data-t="' + t[0] + '" class="' + (on ? 'aktif' : '') + '">' + t[1] + '<span class="hitung">' + t[2] + '</span></button>'; }).join('') + '</div>' +
        (tampil.length ? '<div class="grid g2">' + tampil.map(function (p, i) {
          var sp = statusP(p, acuan);
          return '<div class="kartu pad tumpuk' + (i < 4 ? ' masuk-' + (i + 1) : '') + '" style="gap:8px"><div class="baris-f bungkus" style="gap:6px"><span class="g-label ' + warnaG(p.g) + '">' + e(labelG(p)) + '</span><span class="pil kecil ' + sp[1] + '">' + sp[0] + '</span>' + chipSumber(p) + (p.bersama ? '<span class="tag" title="Stok gedung dipakai bersama">' + I('link', 'kecil') + '&nbsp;Stok bersama</span>' : '') + '</div>' +
            '<h2 style="font-size:17px">' + e(p.nama) + '</h2><p class="redup kecil-t">' + (p.mulai ? e(F.tgl(p.mulai) + ' – ' + F.tgl(p.selesai)) : 'belum ada jadwal') + ' · ' + p.nPO + ' PO/batch · ' + (p.qKeb ? F.n(p.qKeb) + ' kebutuhan RawMat' : '<b style="color:var(--warn)">RawMat belum diisi</b>') + (p.target ? ' · target ' + e(p.target) : '') + (p.status === 'selesai' && p.alasan ? ' · ditutup: ' + e(p.alasan) : '') + '</p>' +
            '<div class="baris-f bungkus" style="margin-top:4px"><a class="btn kecil primer" href="#/project/' + e(p.id) + '" data-pf="' + e(p.id) + '">' + I('pencil') + 'Buka / ubah</a><button type="button" class="btn kecil" data-a="xlsx" data-id="' + e(p.id) + '">' + I('download') + 'Unduh sheet</button></div></div>';
        }).join('') + '</div>' : '<div class="kartu">' + UI.kosong('Tidak ada project ' + (st.selesai ? 'yang sudah selesai' : 'aktif'), st.selesai ? '' : 'Project muncul setelah sinkron tab Jadwal atau dibuat supervisor.', '', 'clipboard-list') + '</div>') +
        (diadopsi.length ? '<p class="redup kecil-t jeda">Sheet yang sudah diadopsi ke aplikasi (tidak dihitung lagi dari sheet): ' + e(diadopsi.map(function (p) { return p.tab || p.nama; }).join(', ')) + '</p>' : '');
      var wForm = ctx.el.querySelector('[data-form]');
      if (st.pf) formProject(wForm, st);
      ['mouseover', 'focusin', 'touchstart'].forEach(function (ev) { ctx.on(ev, '[data-pf]', function (t) { Data.prefetch([['project.detail', { id: t.dataset.pf, acuan: '', hari: 30 }]], true); }); });
      ctx.aksi({
        gedung: function (t) { st.gedung = t.dataset.g; ctx.segar(); },
        tabp: function (t) { st.selesai = t.dataset.t === 'selesai'; ctx.segar(); },
        buat: function () { if (!st.pf) { st.pf = formBaru(st.gedung); formProject(wForm, st); } var f = wForm.querySelector('[name=nama]'); if (f) { wForm.scrollIntoView({ block: 'start', behavior: MR.U.gerakDikurangi() ? 'auto' : 'smooth' }); setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (x) { } }, 250); } },
        adopsi: function () { modalAdopsi(jadwal); },
        xlsx: function (t) { UI.kerja(t, function () { return Q('project.detail', { id: t.dataset.id, acuan: '', hari: 30 }).then(unduhJadwal); }).catch(function () { }); }
      });
    });
  }

  /* ---------------- Form Buat Project Baru (satu halaman, seperti trial) ---------------- */
  function formBaru(g) {
    var s = (Sesi.boot || {}).setting || {}, tpl = JSON.parse(JSON.stringify(s.template || {})), acuan = acuanBoot();
    return { nama: '', gedung: g || '', target_qty: '', target_satuan: 'batch', target_catatan: '', batch: [0, 1, 2].map(function () { return { kode_batch: '', jalur: '', tanggal_r: acuan }; }), gap: keLangkah(s.jarak), items: Object.keys(tpl), tpl: tpl, medium_tipe: '', medium_bets: '1' };
  }
  function bangunPf(pf) {
    var batch = [], keb = [], semua = [];
    pf.batch.forEach(function (b, i) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.tanggal_r || '')) return;
      var kode = (b.kode_batch || '').trim() || ('Batch ' + (i + 1)), label = kode + (b.jalur ? ' ' + b.jalur : ''), tt = tglDariR(b.tanggal_r, pf.gap);
      batch.push({ kode: kode, jalur: b.jalur, label: label, tt: tt });
      TAHAP.forEach(function (tp) { semua.push(tt[tp]); pf.items.forEach(function (it) { var q = +((pf.tpl[it] || {})[tp]) || 0; if (q) keb.push([label, tt[tp], it, q]); }); });
    });
    semua.sort();
    return { batch: batch, keb: keb, mulai: semua[0], selesai: semua[semua.length - 1] };
  }
  function formProject(w, st) {
    var pf = st.pf, acuan = acuanBoot();
    if (!pf) { w.innerHTML = ''; return; }
    w.innerHTML = '<div class="kartu jeda" id="form-project"><div class="kartu-kepala"><div><h2>Buat Project Baru</h2><p>Kebutuhan dihitung otomatis dari jumlah PO × tahap × jumlah per batch.</p></div><button type="button" class="btn kecil hantu" data-f="batal">' + I('x') + 'Batal</button></div><div class="kartu-isi tumpuk" style="gap:22px">' +
      '<form class="form" novalidate data-ff><div class="fld l4" data-k="nama"><label>Nama project <span class="wajib">*</span></label><input class="inp" name="nama" value="' + e(pf.nama) + '" placeholder="mis. Validasi Proses nOPV1"><span class="galat"></span></div>' +
      '<div class="fld l2" data-k="gedung"><label>Gedung <span class="wajib">*</span></label><select class="inp" name="gedung"><option value="">— pilih gedung —</option>' + UIX.opsiGedung(pf.gedung) + '<option value="lain"' + (pf.gedung === 'lain' ? ' selected' : '') + '>Gedung lain (tanpa stok)</option></select><span class="galat"></span></div>' +
      '<div class="fld l2"><label>Target produksi</label><input class="inp" name="target_qty" inputmode="decimal" value="' + e(pf.target_qty) + '" placeholder="mis. 9"></div><div class="fld l2"><label>Satuan target</label><input class="inp" name="target_satuan" value="' + e(pf.target_satuan) + '"></div><div class="fld l2"><label>Catatan target</label><input class="inp" name="target_catatan" value="' + e(pf.target_catatan) + '" placeholder="opsional"></div></form>' +
      '<div><h3>Production Order (batch) &amp; tanggal Revival (R)</h3><div class="tumpuk jeda-k" style="gap:8px">' + pf.batch.map(function (b, i) {
        return '<div class="baris-f bungkus po-baris" style="align-items:flex-end;gap:8px"><div class="fld" style="flex:1 1 200px"><label>Kode batch ' + (i + 1) + '</label><input class="inp" data-b="kode_batch" data-i="' + i + '" value="' + e(b.kode_batch) + '" placeholder="mis. nPSH-B0127"></div><div class="fld" style="width:96px"><label>Jalur</label><select class="inp" data-b="jalur" data-i="' + i + '">' + opsiJalur(b.jalur) + '</select></div><div class="fld" style="width:170px"><label>Tanggal R</label><input type="date" class="inp" data-b="tanggal_r" data-i="' + i + '" value="' + e(b.tanggal_r) + '"></div><button type="button" class="btn ikon" data-f="hapusB" data-i="' + i + '" aria-label="Hapus batch ' + (i + 1) + '">' + I('x') + '</button></div>';
      }).join('') + '</div><div class="fld" data-k="batch"><span class="galat"></span></div><button type="button" class="btn kecil jeda-k" data-f="tambahB">' + I('plus') + 'Tambah batch</button></div>' +
      '<div><h3>Jarak antar tahap (hari)</h3><p class="redup kecil-t" style="margin:4px 0 10px">Default diambil dari pola Jadwal FBS GAMMA. Ubah kalau project ini berbeda.</p><div class="baris-f bungkus" style="gap:8px">' + TAHAP.slice(1).map(function (t, k) { return '<div class="fld" style="width:92px"><label>' + TAHAP[k] + ' → ' + t + '</label><input class="inp" inputmode="numeric" data-g="' + (k + 1) + '" value="' + e(pf.gap[k + 1]) + '"></div>'; }).join('') + '</div></div>' +
      '<div><h3>Kebutuhan RawMat per batch per tahap</h3><p class="redup kecil-t" style="margin:4px 0 10px">Isi jumlah untuk 1 batch. Total harian dihitung otomatis dari jumlah batch.</p>' + opsiNamaMaterial('dl-nama-pf') +
      '<div class="grid-inp"><table><thead><tr><th style="text-align:left;padding-left:12px">Material</th>' + TAHAP.map(function (t) { return '<th>' + t + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
      (pf.items.length ? pf.items.map(function (it, ii) { return '<tr><td>' + e(it) + '</td>' + TAHAP.map(function (t) { var v = (pf.tpl[it] || {})[t]; return '<td><input inputmode="decimal" data-it="' + ii + '" data-st="' + t + '" value="' + (v ? e(v) : '') + '" aria-label="' + e(it + ' tahap ' + t) + '"></td>'; }).join('') + '<td><button type="button" class="btn ikon hantu kecil" data-f="hapusI" data-i="' + ii + '" aria-label="Hapus ' + e(it) + '">' + I('x') + '</button></td></tr>'; }).join('') : '<tr><td colspan="10" class="redup" style="font-weight:400">Belum ada material. Tambahkan di bawah.</td></tr>') + '</tbody></table></div>' +
      '<div class="baris-f jeda-k" style="gap:8px"><input class="inp" list="dl-nama-pf" data-baru placeholder="Tambah material (mis. 50CF40)" style="max-width:300px"><button type="button" class="btn kecil" data-f="tambahI">' + I('plus') + 'Tambah</button></div></div>' +
      '<div><h3>Kebutuhan Medium <span class="redup" style="font-weight:400">(opsional)</span></h3><p class="redup kecil-t" style="margin:4px 0 10px">Tipe/master medium dan jumlah bets untuk setiap PO. Bila belum pasti, biarkan kosong (PO ditandai belum ditentukan).</p><div class="baris-f bungkus" style="gap:8px;align-items:flex-end"><div class="fld" style="flex:0 1 280px"><label>Tipe / master medium</label><input class="inp" data-m="medium_tipe" list="dl-medium" value="' + e(pf.medium_tipe) + '" placeholder="belum ditentukan">' + opsiMedium('dl-medium') + '</div><div class="fld" style="width:150px"><label>Jumlah bets per PO</label><input class="inp" inputmode="numeric" data-m="medium_bets" value="' + e(pf.medium_bets) + '"></div></div></div>' +
      '<div data-pratinjau></div>' +
      '<div class="baris-f bungkus"><button type="button" class="btn primer" data-f="simpan">' + I('save') + 'Simpan project</button><button type="button" class="btn" data-f="xlsx">' + I('download') + 'Unduh sheet jadwal (.xlsx)</button></div></div></div>';
    pratinjau();
    function pratinjau() {
      var el = w.querySelector('[data-pratinjau]'); if (!el) return;
      var x = bangunPf(st.pf);
      if (!x.batch.length) { el.innerHTML = '<p class="redup kecil-t">Isi minimal 1 batch dengan Tanggal R untuk melihat pratinjau.</p>'; return; }
      var tot = {}; x.keb.forEach(function (k) { tot[k[2]] = (tot[k[2]] || 0) + k[3]; });
      el.innerHTML = '<h3>Pratinjau · ' + e(F.tgl(x.mulai) + ' – ' + F.tgl(x.selesai)) + '</h3><div class="petak jeda-k" style="display:block;padding:12px">' + G.gantt(x.batch.map(function (b) { return { label: b.label, st: TAHAP.map(function (t) { return [t, b.tt[t]]; }) }; }), x.mulai, x.selesai, acuan) + '</div>' +
        '<div class="baris-f bungkus jeda-k" style="gap:8px">' + Object.keys(tot).map(function (n) { return '<span class="petak-rm"><b>' + e(n) + '</b> · ' + F.n(tot[n]) + '</span>'; }).join('') + '</div>';
    }
    if (w._terikat) { w._pratinjau = pratinjau; return; }
    w._terikat = true; w._pratinjau = pratinjau;
    var segarPratinjau = MR.U.debounce(function () { if (w._pratinjau) w._pratinjau(); }, 160);
    w.addEventListener('input', function (ev) {
      var t = ev.target, pf = st.pf; if (!pf) return;
      if (t.name && t.closest('[data-ff]')) pf[t.name] = t.value;
      else if (t.dataset.b) pf.batch[+t.dataset.i][t.dataset.b] = t.value;
      else if (t.dataset.g) pf.gap[+t.dataset.g] = t.value;
      else if (t.dataset.it !== undefined && t.dataset.st) { var it = pf.items[+t.dataset.it], v = F.baca(t.value); pf.tpl[it] = pf.tpl[it] || {}; if (v) pf.tpl[it][t.dataset.st] = v; else delete pf.tpl[it][t.dataset.st]; }
      else if (t.dataset.m) pf[t.dataset.m] = t.value;
      segarPratinjau();
    });
    w.addEventListener('change', function (ev) { var t = ev.target; if (t.tagName === 'SELECT') t.dispatchEvent(new Event('input', { bubbles: true })); });
    w.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.hasAttribute('data-baru')) { ev.preventDefault(); var b = w.querySelector('[data-f=tambahI]'); if (b) b.click(); } });
    w.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-f]'); if (!t || !w.contains(t)) return; var pf = st.pf, f = t.dataset.f;
      if (f === 'batal') { st.pf = null; w.innerHTML = ''; return; }
      if (f === 'tambahB') { var last = pf.batch[pf.batch.length - 1]; pf.batch.push({ kode_batch: '', jalur: last ? last.jalur : '', tanggal_r: last && last.tanggal_r ? last.tanggal_r : acuan }); formProject(w, st); return; }
      if (f === 'hapusB') { pf.batch.splice(+t.dataset.i, 1); if (!pf.batch.length) pf.batch.push({ kode_batch: '', jalur: '', tanggal_r: acuan }); formProject(w, st); return; }
      if (f === 'tambahI') { var inp = w.querySelector('[data-baru]'), nm = inp ? inp.value.trim() : ''; if (!nm) { if (inp) inp.focus(); return; } if (pf.items.indexOf(nm) === -1) { pf.items.push(nm); pf.tpl[nm] = pf.tpl[nm] || {}; } formProject(w, st); var x = w.querySelector('[data-baru]'); if (x) x.focus(); return; }
      if (f === 'hapusI') { var n0 = pf.items.splice(+t.dataset.i, 1)[0]; delete pf.tpl[n0]; formProject(w, st); return; }
      if (f === 'xlsx') { var x2 = bangunPf(pf); UI.kerja(t, function () { if (!x2.batch.length) throw new Error('Isi minimal 1 batch dengan Tanggal R.'); return unduhJadwal({ info: { nama: pf.nama || 'Project baru', gl: pf.gedung && pf.gedung !== 'lain' ? F.gL(pf.gedung) : '' }, po: x2.batch.map(function (b) { return { po: b.label, kb: b.kode, tahap: TAHAP.map(function (tp) { return { tg: b.tt[tp], tahap: tp }; }) }; }), kebPO: x2.keb }); }).catch(function () { }); return; }
      if (f === 'simpan') {
        var form = w.querySelector('[data-ff]'), g = {};
        if (!pf.nama.trim()) g.nama = 'Nama project wajib diisi.'; if (!pf.gedung) g.gedung = 'Pilih gedung atau "Gedung lain".';
        var batch = pf.batch.map(function (b, i) { return { kode_batch: (b.kode_batch || '').trim() || ('Batch ' + (i + 1)), jalur: b.jalur, tanggal_r: b.tanggal_r, medium_tipe: (pf.medium_tipe || '').trim(), medium_bets: pf.medium_tipe ? pf.medium_bets : '' }; }).filter(function (b) { return /^\d{4}-\d{2}-\d{2}$/.test(b.tanggal_r || ''); });
        if (Object.keys(g).length) { UI.tandaiGalat(form, g); return; }
        if (!batch.length) { UI.tandaiGalat(w, { batch: 'Isi minimal 1 batch dengan Tanggal R.' }); return; }
        var template = []; pf.items.forEach(function (it) { TAHAP.forEach(function (tp) { var q = (pf.tpl[it] || {})[tp]; if (q) template.push({ nama_di_jadwal: it, tahap: tp, jumlah: q }); }); });
        var payload = { nama: pf.nama.trim(), gedung: pf.gedung, status: 'aktif', target_qty: pf.target_qty, target_satuan: pf.target_satuan, target_catatan: pf.target_catatan, jarak: keJarak(pf.gap), batch: batch, template: template };
        UI.kerja(t, function () { return T('project.simpan', payload); }, { form: form }).then(function (r) { st.pf = null; UI.toast('Project dibuat. Kebutuhan dihitung otomatis.', 'ok'); App.segarBoot(); MR.Router.ke('project/' + r.id); }).catch(function () { });
      }
    });
  }
  function opsiMedium(id) { var m = ((Sesi.boot || {}).ref || {}).medium || []; return '<datalist id="' + id + '">' + m.map(function (x) { return '<option value="' + e(x.kode || x) + '">' + e(x.nama || '') + '</option>'; }).join('') + '</datalist>'; }
  function modalAdopsi(daftar) {
    var m = UI.modal({ judul: 'Adopsi project ke aplikasi', sub: 'Project dari tab jadwal diambil menjadi project aplikasi (Production Order, tanggal R, template per tahap). Tab jadwal tidak dihapus.', isi: daftar.map(function (p) { return '<label class="petak" style="margin-bottom:8px;cursor:pointer"><input type="radio" name="p" value="' + e(p.id) + '" class="cek"><div class="tumpuk"><b>' + e(p.nama) + '</b><span>' + e(p.gl) + ' · ' + p.nPO + ' PO · ' + e(p.tab || '') + '</span></div></label>'; }).join(''), kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>' + I('git-merge') + 'Adopsi</button>' });
    m.el.querySelector('[data-ok]').onclick = function () {
      var pilih = m.el.querySelector('input[name=p]:checked'); if (!pilih) { UI.toast('Pilih project.', 'warn'); return; }
      UI.kerja(this, function () { return T('project.adopsi', { id: pilih.value }); }).then(function (r) { m.tutup(); UI.toast(r.po + ' PO dan ' + r.template + ' baris template diambil. ' + r.catatan, 'ok', { durasi: 7000 }); App.segarBoot(); MR.Router.ke('project/' + pilih.value); }).catch(function () { });
    };
  }


  /* ---------------- Detail ---------------- */
  function renderDetail(ctx, id) {
    var st = ctx.st[id] = ctx.st[id] || { tab: ctx.q.tab || 'jadwal', hari: 30, geser: true };
    if (ctx.q.tab && st._qtab !== ctx.q.tab) { st._qtab = ctx.q.tab; st.tab = ctx.q.tab; }
    return Q('project.detail', { id: id, acuan: '', hari: st.hari }).then(function (d) {
      if (ctx.basi()) return;
      var p = d.info, admin = UIX.admin(), sp = statusP(p, d.acuan);
      var tabs = [['jadwal', 'Jadwal & PO'], ['ringkasan', 'Ringkasan'], ['bahan', 'Persiapan Bahan'], ['trx', 'Transaksi', d.trx.length], ['ir', 'Item Request & Medium'], ['riwayat', 'Riwayat']];
      if (!tabs.some(function (t) { return t[0] === st.tab; })) st.tab = 'jadwal';
      ctx.el.innerHTML = '<div class="kartu pad masuk"><div class="remah">' + I('house') + '<a href="#/project">Project & Production Order</a>' + I('chevron-right') + '<b>Detail Project</b></div>' +
        '<div class="kepala-hal" style="margin-bottom:6px"><div class="judul"><div class="baris-f bungkus" style="gap:6px;margin-bottom:4px"><span class="g-label ' + warnaG(p.g) + '">' + e(labelG(p)) + '</span><span class="pil kecil ' + sp[1] + '">' + sp[0] + '</span>' + chipSumber(p) + '</div><h1>' + e(p.nama) + '</h1>' +
        '<p>' + (p.mulai ? e(F.tgl(p.mulai) + ' – ' + F.tgl(p.selesai)) : 'belum ada jadwal') + (p.target_qty ? ' · target ' + e(F.n(p.target_qty) + ' ' + (p.target_satuan || '')) + (p.target_catatan ? ' (' + e(p.target_catatan) + ')' : '') : '') + (p.status === 'selesai' && p.ditutup ? ' · ditutup ' + e(F.tgl(String(p.ditutup).slice(0, 10))) + (p.alasan_tutup ? ': ' + e(p.alasan_tutup) : '') : '') + '</p></div>' +
        '<div class="aksi"><a class="btn" href="#/project">' + I('arrow-left') + 'Semua project</a>' + (admin && p.sumber === 'jadwal' ? '<button type="button" class="btn" data-a="adopsi">' + I('git-merge') + 'Adopsi ke aplikasi</button>' : '') +
        '<button type="button" class="btn" data-a="xlsx">' + I('download') + 'Unduh sheet</button><button type="button" class="btn" data-a="laporan">' + I('file-text') + 'Laporan PDF</button>' + (admin ? (p.status === 'selesai' ? '<button type="button" class="btn" data-a="buka">' + I('rotate-ccw') + 'Buka lagi</button>' : '<button type="button" class="btn gelap" data-a="tutup">' + I('ban') + 'Tutup project</button>') : '') + '</div></div>' +
        '<div class="tab-hal" role="tablist" style="margin:6px 0 -20px;border-bottom:0">' + tabs.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (st.tab === t[0]) + '" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] ? '<span class="hitung">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div></div>' +
        (d.bersama.length ? '<div class="banner info jeda-k">' + I('link') + '<span class="tumbuh">Stok ' + e(p.gl) + ' dipakai bersama dengan ' + d.bersama.map(function (b) { return '<a href="#/project/' + e(b.id) + '">' + e(b.nama) + '</a>'; }).join(', ') + '. Bila stok tidak cukup, alokasi mengikuti urutan tanggal kebutuhan; tanggal sama → project yang mulai lebih awal didahulukan.</span></div>' : '') +
        '<div class="jeda" data-isi-tab></div>';
      var wadah = ctx.el.querySelector('[data-isi-tab]');
      ({ jadwal: tabJadwal, ringkasan: tabRingkasan, bahan: tabBahan, trx: tabTrx, ir: tabIR, riwayat: tabRiwayat })[st.tab](wadah, d, ctx, st);
      ctx.aksi({
        tab: function (t) { st.tab = t.dataset.t; ctx.segar(); },
        hari: function (t) { st.hari = +t.dataset.h; ctx.segar(); },
        adopsi: function (t) { UI.konfirmasi({ judul: 'Adopsi "' + p.nama + '" ke aplikasi?', pesan: 'Production Order beserta tanggal tiap tahap dan kebutuhan per tahap diambil dari tab jadwal, supaya jadwalnya bisa diubah di sini. Versi sheet tidak lagi dihitung (tidak dihapus). Selama trial, perubahan di sheet setelah ini tidak ikut ke salinan aplikasi.', ok: 'Adopsi' }).then(function (y) { if (y) UI.kerja(t, function () { return T('project.adopsi', { id: p.id }); }).then(function (r) { UI.toast(r.po + ' PO dan ' + r.template + ' baris kebutuhan diambil. ' + r.catatan, 'ok', { durasi: 7000 }); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); }); },
        xlsx: function (t) { UI.kerja(t, function () { return unduhJadwal(d); }).catch(function () { }); },
        laporan: function () { laporanProject(d); },
        tutup: function (t) { UI.tanya({ judul: 'Tutup project "' + p.nama + '"?', sub: 'Semua data project tetap tersimpan. Project selesai tidak dihitung dalam kebutuhan gedung kecuali dipilih.', label: 'Alasan', nilai: 'Produksi selesai', baris: true, ok: 'Tutup project', bahaya: true }).then(function (a) { if (a) UI.kerja(t, function () { return T('project.tutup', { id: p.id, alasan: a }); }).then(function () { UI.toast('Project ditutup.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); }); },
        buka: function (t) { UI.tanya({ judul: 'Buka lagi project "' + p.nama + '"?', label: 'Alasan (opsional)', wajib: false, ok: 'Buka lagi' }).then(function (a) { if (a === null || a === undefined) return; UI.kerja(t, function () { return T('project.tutup', { id: p.id, buka: true, alasan: a || '' }); }).then(function () { UI.toast('Project dibuka kembali.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { }); }); }
      });
    });
  }

  /* Laporan kesiapan per project (PDF): unduh, atau simpan ke folder Laporan di Google Drive */
  function laporanProject(d) {
    var p = d.info, T9 = ['R', 'P1', 'P2', 'P3', 'P4', 'P5', 'I', 'H'], tx = UIX.teksHtml;
    function buat(keBlob) {
      var po = d.po.filter(function (o) { return !o.kegiatan; });
      return UIX.Ekspor.pdf('Laporan Kesiapan ' + p.nama, [
        { judul: 'Production Order & tanggal tahap', kepala: ['PO (batch)', 'Jalur'].concat(T9), baris: po.map(function (o) { return [o.po + (o.kb && o.kb !== o.po ? ' (' + o.kb + ')' : ''), o.jalur || '-'].concat(T9.map(function (t) { var x = o.tahap.filter(function (z) { return z.tahap === t; })[0]; return x ? F.tgl(x.tg) : ''; })); }) },
        { judul: 'Persiapan bahan (' + F.tgl(d.acuan) + ' + ' + d.hari + ' hari)', kepala: ['Material', 'Kode', 'Kebutuhan project ini', 'Kebutuhan project lain', 'Stok gedung', 'Status', 'Stok habis'], baris: d.persiapan.map(function (r) { return [r.nama, r.kd || '', F.n(r.ini) + ' ' + (r.sat || ''), F.n(r.lain || 0), r.S === null ? '-' : F.n(r.S), tx(UIX.status(r.status)), r.habis ? F.tgl(r.habis) : '-']; }) },
        { judul: 'Item Request project', kepala: ['No. Request', 'Material', 'Status', 'Submit', 'Diterima', 'Anomali'], baris: (d.ir || []).map(function (r) { return [r.nomor_ir || '', r.nama || '', r.status || 'Belum diisi', r.submit ? F.tgl(r.submit) : '', r.terima ? F.tgl(r.terima) : '', (r.ms || []).join('; ')]; }) }
      ], { sub: 'Tanggal acuan ' + F.tgl(d.acuan), keBlob: keBlob, info: [['Project', p.nama], ['Gedung', p.gl || '-'], ['Periode', p.mulai ? F.tgl(p.mulai) + ' - ' + F.tgl(p.selesai) : '-'], ['Status', p.status || '-'], ['Target', p.target_qty ? F.n(p.target_qty) + ' ' + (p.target_satuan || '') : '-']] });
    }
    var m = UI.modal({ judul: 'Laporan kesiapan project', sempit: true, isi: '<p class="redup">Berisi Production Order dan tanggal tiap tahap, persiapan bahan terhadap stok gedung (' + d.hari + ' hari ke depan), serta Item Request project ini.</p>',
      kaki: '<button type="button" class="btn" data-unduh>' + I('download') + 'Unduh PDF</button>' + (UIX.bolehTulis() ? '<button type="button" class="btn primer" data-drive>' + I('hard-drive') + 'Simpan ke Google Drive</button>' : '') });
    m.el.querySelector('[data-unduh]').onclick = function () { UI.kerja(this, function () { return buat(false); }).then(function () { m.tutup(); }).catch(function () { }); };
    var bd = m.el.querySelector('[data-drive]');
    if (bd) bd.onclick = function () { UI.kerja(bd, function () { return buat(true).then(function (b) { return T('laporan.simpan', { nama: b.nama, base64: b.base64, mime: 'application/pdf', keterangan: p.nama }); }); }).then(function (r) { m.tutup(); UI.toast('Laporan tersimpan di folder Laporan pada Google Drive.', 'ok', { aksi: r.url ? { label: 'Buka', fn: function () { W.open(r.url, '_blank', 'noopener'); } } : null, durasi: 7000 }); }).catch(function () { }); };
  }

  /* Tab utama (seperti halaman detail trial): info, Gantt, PO & tanggal tahap, tambah PO, kebutuhan per tahap, riwayat */
  function tabJadwal(w, d, ctx, st) {
    var p = d.info, admin = UIX.admin(), app = p.sumber !== 'jadwal', dis = admin ? '' : ' disabled';
    var po = d.po.filter(function (o) { return !o.kegiatan; });
    var gap = keLangkah(p.jarak).slice(1);
    var h = '<div class="kartu"><div class="kartu-kepala"><div><h2>Info project</h2><p>' + (app ? 'Semua bisa diubah' : 'Jadwal diubah di spreadsheet; info pendamping disimpan di aplikasi') + '</p></div></div><div class="kartu-isi"><form class="form" novalidate data-info>' +
      (app ? '<div class="fld l3" data-k="nama"><label>Nama project</label><input class="inp" name="nama" value="' + e(p.nama) + '"' + dis + '><span class="galat"></span></div>' : '') +
      '<div class="fld l' + (app ? 3 : 2) + '" data-k="gedung"><label>Gedung</label><select class="inp" name="gedung"' + dis + '><option value="">— belum ditetapkan / gedung lain —</option>' + UIX.opsiGedung(p.g) + '</select><span class="galat"></span></div>' +
      '<div class="fld l2"><label>Status</label><select class="inp" name="status"' + (dis || (p.status === 'selesai' ? ' disabled' : '')) + '>' + (p.status === 'selesai' ? '<option>selesai</option>' : ['rencana', 'aktif'].map(function (s) { return '<option' + (p.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('')) + '</select></div>' +
      '<div class="fld l2" data-k="target_qty"><label>Target produksi</label><input class="inp" name="target_qty" inputmode="decimal" value="' + e(p.target_qty === undefined ? '' : p.target_qty) + '"' + dis + '><span class="galat"></span></div><div class="fld l2"><label>Satuan target</label><input class="inp" name="target_satuan" value="' + e(p.target_satuan || 'batch') + '"' + dis + '></div>' +
      '<div class="fld l3"><label>Catatan target</label><input class="inp" name="target_catatan" value="' + e(p.target_catatan || '') + '"' + dis + '></div><div class="fld l3"><label>Catatan</label><input class="inp" name="catatan" value="' + e(p.catatan || '') + '"' + dis + '></div>' +
      (admin ? '<div class="fld l4"><label>Alasan perubahan</label><input class="inp" name="alasan" placeholder="opsional, masuk ke riwayat"></div><div class="fld l2" style="justify-content:flex-end"><button type="button" class="btn primer" data-a="simpaninfo">' + I('save') + 'Simpan info</button></div>' : '') + '</form></div></div>';
    h += '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Jadwal</h2><p>' + po.length + ' Production Order / batch</p></div>' + (app ? '' : '<span class="tag">Dari spreadsheet · baca saja</span>') + '</div><div class="kartu-isi">' +
      (po.length && p.mulai ? G.gantt(po.map(function (o) { return { label: o.po, sub: [o.kb && o.kb !== o.po ? o.kb : '', o.jalur ? 'Jalur ' + o.jalur : ''].filter(Boolean).join(' · '), st: o.tahap.map(function (t) { return [t.tahap, t.tg]; }) }; }), p.mulai, p.selesai, d.acuan) : '<p class="redup">Belum ada Production Order bertanggal.</p>') + '</div></div>';
    if (app) {
      var aktifB = d.batch;
      h += '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Production Order &amp; tanggal tahap</h2><p>' + (admin ? 'Ubah tanggal lalu klik Simpan pada barisnya. PO berstatus batal tidak dihitung.' : 'Tanggal tiap tahap per PO.') + '</p></div></div>' +
        (admin ? '<div class="kartu-isi" style="padding-bottom:10px"><label class="sakelar kecil-t"><input type="checkbox" data-geser' + (st.geser !== false ? ' checked' : '') + '><i></i>Saat tanggal sebuah tahap diubah, geser juga tahap-tahap sesudahnya</label></div>' : '') +
        '<div class="kartu-isi"><div class="grid-inp po-tabel"><table><thead><tr><th style="text-align:left;padding-left:12px">Kode PO / batch</th><th>Jalur</th><th>Target</th><th>Status</th>' + TAHAP.map(function (t) { return '<th>' + t + '</th>'; }).join('') + (admin ? '<th></th>' : '') + '</tr></thead><tbody>' +
        (aktifB.length ? aktifB.map(function (b) {
          if (!admin) return '<tr' + (b.status === 'batal' ? ' class="batal"' : '') + '><td>' + e(b.kode_batch) + '</td><td>' + e(b.jalur || '—') + '</td><td>' + (b.target === '' ? '—' : F.n(b.target)) + '</td><td>' + e(b.status) + '</td>' + TAHAP.map(function (t) { return '<td class="kecil-t" style="text-align:center">' + (b.tanggal[t] ? F.tglP(b.tanggal[t]) : '—') + '</td>'; }).join('') + '</tr>';
          return '<tr data-po="' + e(b.id) + '"' + (b.status === 'batal' ? ' class="batal"' : '') + '><td><input data-c="kode_batch" value="' + e(b.kode_batch) + '" style="text-align:left;min-width:150px" aria-label="Kode PO"></td><td><select class="inp" data-c="jalur" style="height:34px;min-width:70px" aria-label="Jalur">' + opsiJalur(b.jalur) + '</select></td><td><input data-c="target" inputmode="decimal" value="' + e(b.target) + '" style="min-width:64px" aria-label="Target PO"></td><td><select class="inp" data-c="status" style="height:34px;min-width:104px" aria-label="Status PO">' + STPO.map(function (s) { return '<option' + (b.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td>' +
            TAHAP.map(function (t) { return '<td><input type="date" data-s="' + t + '" value="' + e(b.tanggal[t] || '') + '" style="min-width:128px;font-size:12.5px" aria-label="Tanggal ' + t + '"></td>'; }).join('') + '<td><button type="button" class="btn kecil" data-a="simpanpo">Simpan</button></td></tr>';
        }).join('') : '<tr><td colspan="13" class="redup" style="font-weight:400">Belum ada Production Order.</td></tr>') + '</tbody></table></div></div>' +
        (admin ? '<div class="kartu-isi" style="border-top:1px solid var(--garis);padding-top:16px"><h3>Tambah Production Order</h3><div class="baris-f bungkus jeda-k" style="gap:8px;align-items:flex-end" data-tambahpo><div class="fld" style="flex:1 1 180px" data-k="kode_batch"><label>Kode PO / batch</label><input class="inp" name="kode_batch" placeholder="mis. nPSH-B0127"><span class="galat"></span></div><div class="fld" style="width:96px"><label>Jalur</label><select class="inp" name="jalur">' + opsiJalur('') + '</select></div><div class="fld" style="width:170px" data-k="tanggal_r"><label>Tanggal R</label><input type="date" class="inp" name="tanggal_r" value="' + e(d.acuan) + '"><span class="galat"></span></div><div class="fld" style="width:100px"><label>Target</label><input class="inp" name="target" inputmode="decimal"></div><div class="fld" style="width:190px"><label>Tipe medium</label><input class="inp" name="medium_tipe" list="dl-medium-po" placeholder="belum ditentukan">' + opsiMedium('dl-medium-po') + '</div><div class="fld" style="width:110px"><label>Jumlah bets</label><input class="inp" name="medium_bets" inputmode="numeric" value="1"></div><button type="button" class="btn primer" data-a="tambahpo">' + I('plus') + 'Tambah PO</button></div><p class="redup kecil-t jeda-k">Jarak tahap: ' + e(gap.join(', ')) + ' hari (R → P1 → … → H).</p></div>' : '') + '</div>';
      var items = {}, urut = []; d.template.forEach(function (t) { if (!items[t.nama_di_jadwal]) { items[t.nama_di_jadwal] = {}; urut.push(t.nama_di_jadwal); } items[t.nama_di_jadwal][t.tahap] = t.jumlah; });
      h += '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Kebutuhan RawMat per batch per tahap</h2><p>Jumlah untuk 1 batch; total harian dihitung dari semua PO aktif.</p></div></div><div class="kartu-isi">' + opsiNamaMaterial('dl-nama-tpl') +
        '<div class="grid-inp"><table><thead><tr><th style="text-align:left;padding-left:12px">Material</th>' + TAHAP.map(function (t) { return '<th>' + t + '</th>'; }).join('') + '</tr></thead><tbody data-tpl>' +
        (urut.length ? urut.map(function (n) { return '<tr data-nama="' + e(n) + '"><td>' + e(n) + '</td>' + TAHAP.map(function (t) { var v = items[n][t]; return admin ? '<td><input inputmode="decimal" data-st="' + t + '" value="' + (v ? e(v) : '') + '" aria-label="' + e(n + ' tahap ' + t) + '"></td>' : '<td style="text-align:center">' + (v ? F.n(v) : '') + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr data-kosong><td colspan="9" class="redup" style="font-weight:400">Belum ada kebutuhan RawMat. Tambahkan material di bawah.</td></tr>') + '</tbody></table></div>' +
        (admin ? '<div class="baris-f bungkus jeda-k" style="gap:8px"><input class="inp" list="dl-nama-tpl" data-baru placeholder="Tambah material" style="max-width:280px"><button type="button" class="btn kecil" data-a="tambahmat">' + I('plus') + 'Tambah</button><span class="tumbuh"></span><button type="button" class="btn primer" data-a="simpankeb">' + I('save') + 'Simpan kebutuhan</button></div>' : '') + '</div></div>';
    } else h += '<div class="banner info jeda">' + I('info') + '<span class="tumbuh">Production Order, tanggal tahap, dan kebutuhan RawMat project ini dibaca dari sheet "' + e(p.tab || '') + '". ' + (admin ? 'Adopsi ke aplikasi untuk mengubahnya di sini.' : '') + '</span>' + (admin ? '<button type="button" class="btn kecil" data-a="adopsi">' + I('git-merge') + 'Adopsi ke aplikasi</button>' : '') + '</div>';
    h += '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Riwayat project</h2><p>Setiap perubahan tercatat</p></div><button type="button" class="btn kecil hantu" data-a="tab" data-t="riwayat">Semua riwayat' + I('chevron-right') + '</button></div><div class="kartu-isi">' +
      (d.riwayat.length ? d.riwayat.slice(0, 6).map(function (r) { return '<div class="baris-info"><span>' + e(F.waktu(r.waktu)) + ' · ' + e(r.user) + '</span><b>' + e(AKSI_RW[r.aksi] || r.aksi.replace(/_/g, ' ')) + (r.alasan ? '<br><small class="redup">' + e(r.alasan) + '</small>' : '') + '</b></div>'; }).join('') : '<p class="redup">Belum ada riwayat.</p>') + '</div></div>';
    w.innerHTML = h;
    ctx.nanti(function () { G.ganttGulir(w); });
    var geser = w.querySelector('[data-geser]'); if (geser) geser.onchange = function () { st.geser = geser.checked; };
    ctx.aksi({
      simpaninfo: function (t) {
        var f = w.querySelector('[data-info]'), x = { id: p.id, gedung: f.gedung.value, target_qty: f.target_qty.value, target_satuan: f.target_satuan.value, target_catatan: f.target_catatan.value, catatan: f.catatan.value, alasan: f.alasan.value || 'ubah info project' };
        if (f.nama) x.nama = f.nama.value; if (p.status !== 'selesai') x.status = f.status.value;
        UI.kerja(t, function () { return T('project.ubah', x); }, { form: f }).then(function () { UI.toast('Info project disimpan.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { });
      },
      simpanpo: function (t) {
        var tr = t.closest('tr'), b = d.batch.filter(function (x) { return x.id === tr.dataset.po; })[0]; if (!b) return;
        var lama = b.tanggal, baru = {}; tr.querySelectorAll('[data-s]').forEach(function (i) { baru[i.dataset.s] = i.value; });
        if (st.geser !== false) {
          for (var i = 0; i < TAHAP.length; i++) { var s = TAHAP[i]; if (baru[s] && lama[s] && baru[s] !== lama[s]) { var delta = Math.round((Date.parse(baru[s] + 'T00:00:00Z') - Date.parse(lama[s] + 'T00:00:00Z')) / 86400000); for (var j = i + 1; j < TAHAP.length; j++) { var s2 = TAHAP[j]; if (lama[s2] && baru[s2] === lama[s2]) baru[s2] = F.tambahHari(lama[s2], delta); } break; } }
        }
        var c = function (k) { return tr.querySelector('[data-c=' + k + ']').value; };
        UI.kerja(t, function () { return T('project.po', { id: p.id, po: b.id, kode_batch: c('kode_batch'), jalur: c('jalur'), target: c('target'), status: c('status'), tanggal: baru }); }).then(function () { UI.toast('PO ' + c('kode_batch') + ' disimpan.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { });
      },
      tambahpo: function (t) {
        var box = w.querySelector('[data-tambahpo]'), v = function (k) { return box.querySelector('[name=' + k + ']').value; };
        if (!v('kode_batch').trim()) { UI.tandaiGalat(box, { kode_batch: 'Kode PO / batch wajib diisi.' }); return; }
        UI.kerja(t, function () { return T('project.po', { id: p.id, kode_batch: v('kode_batch'), jalur: v('jalur'), tanggal_r: v('tanggal_r'), target: v('target'), medium_tipe: v('medium_tipe'), medium_bets: v('medium_tipe') ? v('medium_bets') : '' }); }, { form: box }).then(function () { UI.toast('PO ' + v('kode_batch') + ' ditambahkan.', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { });
      },
      tambahmat: function () {
        var inp = w.querySelector('[data-baru]'), nm = inp.value.trim(), tb = w.querySelector('[data-tpl]'); if (!nm) { inp.focus(); return; }
        if ([].some.call(tb.querySelectorAll('tr[data-nama]'), function (r) { return r.dataset.nama.toLowerCase() === nm.toLowerCase(); })) { UI.toast('Material "' + nm + '" sudah ada di tabel.', 'warn'); return; }
        var k = tb.querySelector('[data-kosong]'); if (k) k.remove();
        var tr = D.createElement('tr'); tr.dataset.nama = nm; tr.innerHTML = '<td>' + e(nm) + '</td>' + TAHAP.map(function (t) { return '<td><input inputmode="decimal" data-st="' + t + '" aria-label="' + e(nm + ' tahap ' + t) + '"></td>'; }).join('');
        tb.appendChild(tr); inp.value = ''; tr.querySelector('input').focus();
      },
      simpankeb: function (t) {
        var template = []; w.querySelectorAll('[data-tpl] tr[data-nama]').forEach(function (tr) { tr.querySelectorAll('[data-st]').forEach(function (i) { var q = F.baca(i.value); if (q) template.push({ nama_di_jadwal: tr.dataset.nama, tahap: i.dataset.st, jumlah: q }); }); });
        UI.kerja(t, function () { return T('project.template', { id: p.id, template: template }); }).then(function (r) { UI.toast('Kebutuhan per tahap disimpan (' + r.baris + ' isian).', 'ok'); App.segarBoot(); MR.Router.muatUlang(); }).catch(function () { });
      }
    });
    var baru = w.querySelector('[data-baru]'); if (baru) baru.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); var b = w.querySelector('[data-a=tambahmat]'); if (b) b.click(); } };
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
    if (!po.length) return UI.kosong('Belum ada Production Order', 'Tambahkan PO di tab Jadwal & PO.');
    return '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>PO (batch)</th><th>Jalur</th><th>Tanggal R</th><th>Tahap</th></tr></thead><tbody>' + po.map(function (o) { var r = o.tahap.filter(function (t) { return t.tahap === 'R'; })[0]; return '<tr><td class="utama-m" data-l="PO"><b>' + e(o.po) + '</b>' + (o.kb && o.kb !== o.po ? '<small class="mono">' + e(o.kb) + '</small>' : '') + '</td><td data-l="Jalur">' + e(o.jalur || '—') + '</td><td data-l="Tanggal R">' + (r ? F.tgl(r.tg) : '—') + '</td><td data-l="Tahap">' + o.tahap.map(function (t) { return '<span class="tahap ' + e(t.tahap) + '" style="margin:1px" data-tt="' + e(t.tahap + ' · ' + F.tgl(t.tg)) + '">' + e(t.tahap) + '</span>'; }).join('') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function tabBahan(w, d, ctx, st) {
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h2>Daftar Persiapan Bahan</h2><p>Kebutuhan project ini terhadap stok ' + e(d.info.gl) + ' · ' + F.tgl(d.acuan) + ' + ' + d.hari + ' hari</p></div><div class="segmen teal">' + [7, 14, 30, 60].map(function (h) { return '<button type="button" data-a="hari" data-h="' + h + '" class="' + (d.hari === h ? 'aktif' : '') + '">' + h + ' hari</button>'; }).join('') + '</div></div><div data-tb></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Saldo RawMat</h2><p>Stok gedung per material project ini, beserta ARR dan lokasi stok awal</p></div></div><div data-saldo></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Grid RawMat</h2><p>Kebutuhan harian project ini (intensitas warna = jumlah)</p></div><div class="legenda"><span>Rendah</span>' + [1, 2, 3, 4].map(function (i) { return '<i style="background:' + G.warnaHeat(i, 4) + '"></i>'; }).join('') + '<span>Tinggi</span></div></div><div class="kartu-isi">' + (d.grid.baris.length ? G.heat(d.grid.baris, d.grid.tanggal, { total: true }) : UI.kosong('Belum ada kebutuhan RawMat', 'Tambahkan template per tahap atau isi blok RawMat di tab jadwal.')) + '</div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { ekspor: 'Kesiapan material project', kunci: function (r) { return r.nama; }, per: 50, kosong: 'Tidak ada kebutuhan dalam jendela ini', kelasBaris: function (r) { return r.status === 'kurang' ? 'sorot' : ''; },
      kolom: [{ label: 'Material', render: function (r) { return '<b>' + e(r.nama) + '</b>' + (r.namaErp ? '<small>' + e(r.kd) + ' · ' + e(r.namaErp) + '</small>' : ''); } },
        { label: 'Kebutuhan project ini', n: 1, render: function (r) { return '<b>' + F.n(r.ini) + '</b> ' + e(r.sat || ''); } },
        { label: 'Kebutuhan project lain', n: 1, render: function (r) { return r.lain ? F.n(r.lain) : '<span class="redup">0</span>'; } },
        { label: 'Stok gedung', n: 1, render: function (r) { return r.S === null ? '<span class="redup">—</span>' : '<b>' + F.n(r.S) + '</b><small>' + (r.asal === 'buku' ? 'buku stok' : 'Saldo Cepat') + '</small>'; } },
        { label: 'Status', render: function (r) { return UIX.status(r.status); } },
        { label: 'Tanggal stok habis', render: function (r) { return r.habis ? '<b style="color:#B42318">' + F.tgl(r.habis) + '</b>' : '—'; } },
        { label: 'Project terkena', render: function (r) { return r.terkena.length ? r.terkena.map(function (x) { return '<span class="tag">' + e(F.pN(x)) + '</span>'; }).join(' ') : '—'; } }] }).set(d.persiapan);
    new UIX.Tabel(w.querySelector('[data-saldo]'), { ekspor: 'Saldo material project', kunci: function (r) { return r.nama; }, per: 50, kosong: 'Belum ada material',
      kolom: [{ label: 'Nama di jadwal', render: function (r) { return '<b>' + e(r.nama) + '</b>' + (r.kd ? '<small class="mono">' + e(r.kd) + '</small>' : '<small style="color:var(--merek-tua)">Belum dipetakan</small>'); } },
        { label: 'Stok', n: 1, render: function (r) { return r.S === null ? UIX.status('belum_ada') : '<b>' + F.n(r.S) + '</b>'; } }, { label: 'Asal', render: function (r) { return r.asal ? (r.asal === 'buku' ? 'Buku stok' : 'Saldo Cepat') + ' · ' + F.tgl(r.tgl) : '—'; } },
        { label: 'ARR · lokasi · rak', render: function (r) { return r.rinci.length ? r.rinci.slice(0, 3).map(function (x) { return '<small style="display:block">' + e([x.arr, x.lok, x.rak].filter(Boolean).join(' · ')) + ' (' + F.n(x.q) + ')</small>'; }).join('') : '—'; } }] }).set(d.saldo);
  }
  function tabTrx(w, d, ctx, st) {
    w.innerHTML = '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari barang, ARR, lot…" value="' + e(st.q || '') + '"></div><select class="inp" data-taut><option value="">Semua status tautan</option><option value="pasti">Pasti</option><option value="dikonfirmasi">Dikonfirmasi</option></select><span class="redup kecil-t">Ekspor Excel/PDF menyusul (tahap lanjutan)</span></div><div data-tb></div></div>' +
      '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Pemasukan ' + e(d.info.gl) + ' (konteks)</h2><p>60 hari terakhir</p></div></div><div data-tb2></div></div>';
    var kol = [{ label: 'Tanggal', render: function (r) { return F.tgl(r.tg); } }, { label: 'Jenis', render: function (r) { return UIX.jenis(r.j); } }, { label: 'Barang', render: function (r) { return '<b>' + e(r.nm) + '</b><small class="mono">' + e(r.kd || '—') + '</small>'; } }, { label: 'Jumlah', n: 1, render: function (r) { return F.q(r.q, r.sat); } }, { label: 'Lokasi', render: function (r) { return e(r.lok || '—'); } }, { label: 'PO', render: function (r) { return e(r.po || '—'); } }, { label: 'Status tautan', render: function (r) { return UIX.taut(r.st); } }];
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { ekspor: 'Pengeluaran tertaut project', kunci: function (r) { return r.k; }, kolom: kol, kosong: 'Belum ada pengeluaran tertaut', kosongSub: 'Tautkan pengeluaran di Validasi Data → Penautan Project.', klik: function (r) { W.HAL.detailTrx(r.k); } });
    var sel = w.querySelector('[data-taut]'), inp = w.querySelector('[data-f=q]');
    function f() { st.q = inp.value; tb.set(d.trx.filter(function (r) { return (!sel.value || r.st === sel.value) && UIX.cocok(r.nm + ' ' + r.kd + ' ' + r.lot + ' ' + r.gin + ' ' + r.po, inp.value); }).sort(function (a, b) { return (b.tg || '').localeCompare(a.tg || ''); })); }
    inp.oninput = MR.U.debounce(f, 80); sel.onchange = f; f();
    new UIX.Tabel(w.querySelector('[data-tb2]'), { kunci: function (r) { return r.k; }, kolom: kol.slice(0, 5), kosong: 'Tidak ada pemasukan 60 hari terakhir' }).set(d.masukGedung.slice().reverse());
  }
  function tabIR(w, d, ctx, st) { W.HAL.tabIRMedium(w, d, ctx, st); }
  function tabRiwayat(w, d) {
    w.innerHTML = '<div class="kartu"><div data-tb></div></div>';
    new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.waktu + r.aksi; }, kosong: 'Belum ada riwayat', kolom: [{ label: 'Waktu', render: function (r) { return F.waktu(r.waktu); } }, { label: 'Pengguna', k: 'user' }, { label: 'Aksi', render: function (r) { return '<span class="tag">' + e(r.aksi) + '</span>'; } }, { label: 'Detail', render: function (r) { return '<small style="max-width:420px;white-space:normal">' + e(r.alasan || r.sesudah || '') + '</small>'; } }] }).set(d.riwayat);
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

  W.HAL = W.HAL || {}; W.HAL.unduhJadwalProject = unduhJadwal;
})(window, document);
