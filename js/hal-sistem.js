/* Koneksi & Sinkron (FR-02, FR-03) · Riwayat (FR-24) · Master Data (FR-08) · Pengaturan & Cadangan (FR-01, FR-25)
 * · halaman Tahap B (Item Request & PR, Pengadaan Medium) */
(function (W, D) {
  'use strict';
  var UI = MR.UI, e = MR.U.e, F = UIX.F;
  W.HAL = W.HAL || {};
  function segar() { App.segarBoot(); MR.Router.muatUlang(); }
  var STL = { ok: ['Berhasil', 'ok'], berhasil: ['Berhasil', 'ok'], sebagian: ['Sebagian', 'warn'], gagal: ['Gagal', 'bahaya'], lewati: ['Dilewati', 'abu'], tab_tidak_ada: ['Tab tidak ada', 'warn'] };
  function pilLog(s) { var x = STL[s] || [s, 'abu']; return '<span class="pil kecil ' + x[1] + '">' + e(x[0]) + '</span>'; }

  /* ================= Sinkron sekarang (dipakai Dashboard & Koneksi) ================= */
  W.HAL.sinkronSekarang = function (btn, dry) {
    if (!UIX.bolehTulis()) return UI.toast('Peran Anda hanya membaca. Sinkron dijalankan Operator atau Admin.', 'warn');
    if (btn && btn.classList.contains('memuat')) return;
    var pr = UI.proses(dry ? 'Memindai spreadsheet sumber' : 'Sinkron dari spreadsheet', ['Membuka spreadsheet Transaksi', 'Membaca tab Keluar, Masuk, dan Medium', 'Membaca Item Request, PR, Grant, Persediaan', 'Membaca tab Jadwal dan Detail Jadwal', dry ? 'Membandingkan tanpa menyimpan' : 'Membandingkan dan menyimpan perubahan'], 'Biasanya 10–60 detik. Jangan tutup halaman ini.');
    pr.otomatis(1400);
    if (btn) btn.classList.add('memuat');
    return T('sinkron.jalankan', { dryRun: !!dry }, dry ? { tanpaEpoch: true } : { sesudah: [['auth.boot', {}], ['koneksi.data', {}]] }).then(function (r) {
      if (btn) btn.classList.remove('memuat'); pr.selesai();
      var ubah = r.laporan.reduce(function (a, l) { return a + (l.baru || 0) + (l.berubah || 0) + (l.hilang || 0) + (l.kembali || 0); }, 0);
      setTimeout(function () { laporanSinkron(r); }, 420);
      if (!dry) { App.segarBoot(); MR.Router.segarkanDiam(); UI.toast(ubah ? 'Sinkron selesai: ' + ubah + ' perubahan diterapkan.' : 'Sinkron selesai: tidak ada perubahan.', r.status === 'berhasil' ? 'ok' : 'warn'); }
      return r;
    }, function (er) { if (btn) btn.classList.remove('memuat'); pr.gagal(); UI.galat(er, 'Sinkron gagal'); });
  };
  function laporanSinkron(r) {
    UI.modal({ judul: r.dryRun ? 'Hasil pindai (tidak disimpan)' : 'Laporan sinkron', lebar: true, sub: F.waktu(r.waktu) + ' · ' + F.n(r.durasi / 1000, 1) + ' dtk · ' + (r.status === 'berhasil' ? 'semua sumber terbaca' : 'ada sumber yang gagal atau dilewati'),
      isi: (r.dryRun ? '<div class="banner info" style="margin-bottom:12px">' + I('info') + '<span class="tumbuh">Ini pratinjau. Tekan <b>Sinkron sekarang</b> untuk menyimpan perubahan.</span></div>' : '') +
        '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Sumber</th><th>Status</th><th class="n">Dibaca</th><th class="n">Baru</th><th class="n">Berubah</th><th class="n">Hilang</th><th class="n">Kembali</th></tr></thead><tbody>' +
        r.laporan.map(function (l) { return '<tr><td class="utama-m" data-l="Sumber"><b>' + e(l.sumber) + '</b>' + (l.tab || l.pesan ? '<small>' + e([l.tab, l.pesan].filter(Boolean).join(' · ')) + '</small>' : '') + '</td><td data-l="Status">' + pilLog(l.status) + '</td><td class="n" data-l="Dibaca">' + F.n(l.dibaca || 0) + '</td><td class="n" data-l="Baru">' + (l.baru ? '<b style="color:var(--ok)">+' + F.n(l.baru) + '</b>' : '0') + '</td><td class="n" data-l="Berubah">' + F.n(l.berubah || 0) + '</td><td class="n" data-l="Hilang">' + (l.hilang ? '<b style="color:var(--warn)">' + F.n(l.hilang) + '</b>' : '0') + '</td><td class="n" data-l="Kembali">' + F.n(l.kembali || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="redup kecil-t jeda-k">Baris hilang ditandai, tidak dihapus. Transaksi yang dicatat di aplikasi tidak pernah disentuh sinkron.</p>' });
  }

  /* ================= Koneksi & Sinkron ================= */
  MR.Router.daftar('koneksi', {
    judul: 'Koneksi & Sinkron', kerangka: 'tabel',
    muat: function () { return [['koneksi.data', {}]]; },
    render: function (ctx) {
      return Q('koneksi.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var tulis = UIX.bolehTulis(), admin = UIX.admin(), sj = d.sinkron, golive = d.mode === 'golive', gagalCek = d.cek.filter(function (c) { return !c.ok; }).length;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Sinkronisasi & Riwayat', 'Koneksi & Sinkron'], judul: 'Koneksi & Sinkron', sub: 'Status sinkron dari spreadsheet client, mode trial atau go-live, dan sumber data.',
            pil: '<span class="pil ' + (golive ? 'ok' : 'merek') + '">' + I(golive ? 'rocket' : 'flask-conical', 'kecil') + (golive ? 'Go-live' : 'Mode Trial · dua jalur') + '</span><span class="pil ' + (d.input_aplikasi === 'aktif' ? 'ok' : 'abu') + '">' + I('square-pen', 'kecil') + 'Input aplikasi ' + (d.input_aplikasi === 'aktif' ? 'aktif' : 'nonaktif') + '</span>',
            aksi: tulis && !golive ? '<button type="button" class="btn" data-a="pindai">' + I('scan-search') + 'Pindai dulu</button><button type="button" class="btn primer" data-a="sinkron">' + I('refresh-cw') + 'Sinkron sekarang</button>' : '' }) +
          '<div class="grid g-2-1">' +
          '<div class="tumpuk" style="gap:var(--celah)"><div class="kartu pad"><div class="baris-f" style="gap:14px;align-items:flex-start"><span class="kpi-ikon ' + (sj && sj.status === 'berhasil' ? 'hijau' : sj ? '' : 'merah') + '" style="width:44px;height:44px">' + I(sj && sj.status === 'berhasil' ? 'cloud-check' : 'cloud-alert') + '</span><div class="tumbuh">' +
            '<h2>' + (sj ? 'Sinkron terakhir ' + e(F.relatif(sj.waktu)) : 'Belum pernah sinkron') + '</h2><p class="redup kecil-t" style="margin-top:4px">' + (sj ? F.waktu(sj.waktu) + ' · ' + (sj.status === 'berhasil' ? 'semua sumber terbaca' : 'sebagian sumber gagal') + ' · ' + F.n((sj.durasi || 0) / 1000, 1) + ' dtk · oleh ' + e(sj.oleh) : 'Isi ID spreadsheet sumber lalu jalankan sinkron pertama.') + '</p>' +
            '<p class="kecil-t jeda-k">' + (golive ? 'Sinkron spreadsheet sudah dihentikan karena aplikasi go-live.' : 'Otomatis: saat aplikasi dibuka bila lebih dari ' + d.interval + ' menit, dan pemicu tiap ' + d.interval + ' menit.') + '</p></div></div>' +
            '<div class="petak-baris jeda">' + [['Keluar', d.terakhir.keluar, 'arrow-up-right'], ['Masuk', d.terakhir.masuk, 'arrow-down-left'], ['Item Request', d.terakhir.ir, 'file-text'], ['Jadwal', d.terakhir.jadwal, 'calendar-days']].map(function (x) { return '<div class="petak"><span class="kpi-ikon teal" style="width:30px;height:30px">' + I(x[2], 'kecil') + '</span><div class="tumbuh"><small class="redup">' + x[0] + '</small><b>' + (x[1] ? F.tgl(x[1]) : '—') + '</b></div></div>'; }).join('') + '</div></div>' +
          (admin ? sumberHtml(d) : '') + '</div>' +
          '<div class="tumpuk" style="gap:var(--celah)">' + modeHtml(d, admin, gagalCek) + (admin ? '<div class="kartu pad"><div class="baris-f" style="justify-content:space-between;gap:12px"><div><h3>Input Transaksi di aplikasi</h3><p class="redup kecil-t" style="margin-top:4px">Selama trial staf boleh mencatat di spreadsheet atau di aplikasi (dua jalur).</p></div><label class="sakelar"><input type="checkbox" data-input-app' + (d.input_aplikasi === 'aktif' ? ' checked' : '') + (golive ? ' disabled' : '') + '><i></i></label></div></div>' : '') +
          (d.pemicu ? '<div class="kartu pad"><h3>Pemicu terpasang</h3><div class="jeda-k">' + (d.pemicu.length ? d.pemicu.map(function (p) { return '<div class="baris-info"><span class="mono">' + e(p) + '</span><span class="pil kecil ok">aktif</span></div>'; }).join('') : '<p class="redup kecil-t">Belum ada. Jalankan fungsi <span class="mono">pasangPemicu</span> di editor Apps Script.</p>') + '</div></div>' : '') + '</div></div>' +
          '<div class="kartu jeda"><div class="kartu-kepala"><div><h2>Log sinkron</h2><p>60 baris terakhir, per sumber</p></div></div><div data-tb></div></div>';
        new UIX.Tabel(ctx.el.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, per: 15, kosong: 'Belum ada log sinkron', kolom: [
          { label: 'Waktu', render: function (r) { return F.waktu(r.waktu) + '<small>' + e(r.oleh || '') + '</small>'; } }, { label: 'Sumber', render: function (r) { return '<b>' + e(r.sumber) + '</b>' + (r.pesan ? '<small>' + e(r.pesan) + '</small>' : ''); } },
          { label: 'Status', render: function (r) { return pilLog(r.status); } }, { label: 'Dibaca', n: 1, k: 'baris_dibaca' }, { label: 'Baru', n: 1, k: 'baru' }, { label: 'Berubah', n: 1, k: 'berubah' }, { label: 'Hilang', n: 1, k: 'hilang' }, { label: 'Kembali', n: 1, k: 'kembali' },
          { label: 'Durasi', n: 1, render: function (r) { return F.n((+r.durasi_ms || 0) / 1000, 1) + ' dtk'; } }] }).set(d.log);
        ctx.aksi({
          sinkron: function (b) { W.HAL.sinkronSekarang(b, false); }, pindai: function (b) { W.HAL.sinkronSekarang(b, true); },
          golive: function () { gantiMode('golive', d); }, trial: function () { gantiMode('trial', d); },
          sumber: function (b) {
            var f = ctx.el.querySelector('[data-form-sumber]'), nilai = { id_sumber_transaksi: f.idt.value.trim(), id_sumber_jadwal: f.idj.value.trim(), tahun_data: f.th.value.trim(), alias_tab: f.alias.value.trim() };
            UI.kerja(b, function () { return T('setting.simpan', { nilai: nilai, alasan: 'Sumber data diperbarui' }, { sesudah: [['koneksi.data', {}]] }); }, { form: f }).then(function (r) { UI.toast(r.n ? 'Sumber data disimpan. Jalankan sinkron untuk membaca ulang.' : 'Tidak ada perubahan.', r.n ? 'ok' : 'info', r.n ? { aksi: { label: 'Sinkron', fn: function () { W.HAL.sinkronSekarang(null, false); } } } : {}); if (r.n) MR.Router.muatUlang(); }).catch(function () { });
          }
        });
        ctx.on('change', '[data-input-app]', function (c) { T('setting.simpan', { nilai: { input_aplikasi: c.checked ? 'aktif' : 'nonaktif' }, alasan: 'Sakelar Input Transaksi aplikasi' }, { sesudah: [['koneksi.data', {}]] }).then(function () { UI.toast('Input Transaksi aplikasi ' + (c.checked ? 'diaktifkan.' : 'dinonaktifkan.'), 'ok'); segar(); }, function (er) { c.checked = !c.checked; UI.galat(er); }); });
      });
    }
  });
  function sumberHtml(d) {
    var s = d.sumber || {};
    return '<form class="kartu" novalidate data-form-sumber onsubmit="return false"><div class="kartu-kepala"><div><h2>Sumber data</h2><p>Spreadsheet client hanya dibaca; aplikasi tidak pernah menulis ke sana.</p></div></div><div class="kartu-isi form">' +
      '<div class="fld" data-k="id_sumber_transaksi"><label>Spreadsheet Transaksi Barang Masuk & Keluar</label><input class="inp" name="idt" value="' + e(s.transaksi || '') + '" placeholder="Tempel URL atau ID spreadsheet"><span class="bantu">URL lengkap juga boleh; ID diambil otomatis.</span><span class="galat"></span></div>' +
      '<div class="fld" data-k="id_sumber_jadwal"><label>Spreadsheet Jadwal Preparasi</label><input class="inp" name="idj" value="' + e(s.jadwal || '') + '" placeholder="Tempel URL atau ID spreadsheet"><span class="galat"></span></div>' +
      '<div class="fld l2" data-k="tahun_data"><label>Tahun data</label><input class="inp angka" name="th" inputmode="numeric" value="' + e(s.tahun || '') + '"></div>' +
      '<div class="fld l4" data-k="alias_tab"><label>Alias nama tab (JSON, opsional)</label><input class="inp mono" name="alias" value="' + e(s.alias_tab || '') + '" placeholder=\'{"keluar_medium":"TRANSASKSI PENGELUARAN MEDIUM"}\'><span class="galat"></span></div>' +
      '<div class="fld" style="align-items:flex-end"><button type="button" class="btn primer" data-a="sumber">' + I('save') + 'Simpan sumber data</button></div></div></form>';
  }
  function modeHtml(d, admin, gagalCek) {
    var golive = d.mode === 'golive';
    return '<div class="kartu"><div class="kartu-kepala"><div><h2>' + (golive ? 'Aplikasi sudah go-live' : 'Daftar periksa go-live') + '</h2><p>' + (golive ? 'Aplikasi menjadi satu-satunya jalur input; sinkron spreadsheet berhenti.' : 'Peringatan, bukan penghalang. Hanya sinkron terakhir yang wajib berhasil.') + '</p></div></div><div class="kartu-isi">' +
      d.cek.map(function (c) { return '<div class="baris-info" style="align-items:flex-start"><span class="baris-f" style="align-items:flex-start;gap:10px">' + '<span style="color:' + (c.ok ? 'var(--ok)' : c.wajib ? 'var(--bahaya)' : 'var(--warn)') + '">' + I(c.ok ? 'circle-check' : c.wajib ? 'circle-x' : 'triangle-alert') + '</span><span><b style="color:var(--tinta)">' + e(c.teks) + '</b>' + (c.wajib ? ' <span class="pil kecil abu">wajib</span>' : '') + '<br><small class="redup">' + e(c.detail) + '</small></span></span></div>'; }).join('') +
      (admin ? '<div class="jeda-k">' + (golive ? '<button type="button" class="btn" data-a="trial" style="width:100%">' + I('undo-2') + 'Kembali ke trial</button>' : '<button type="button" class="btn gelap" data-a="golive" style="width:100%">' + I('rocket') + 'Go-live' + (gagalCek ? ' (' + gagalCek + ' peringatan)' : '') + '</button>') + '</div>' : '') + '</div></div>';
  }
  function gantiMode(mode, d) {
    var gl = mode === 'golive', kata = gl ? 'GO-LIVE' : 'TRIAL', peringatan = d.cek.filter(function (c) { return !c.ok; });
    var m = UI.modal({ judul: gl ? 'Go-live: aplikasi jadi satu-satunya jalur input' : 'Kembali ke mode trial', sub: gl ? 'Sinkron spreadsheet berhenti. Data trial yang sudah tersinkron tetap tersimpan.' : 'Sinkron spreadsheet berjalan lagi dan dua jalur input aktif.',
      isi: (gl && peringatan.length ? '<div class="banner warn" style="margin-bottom:14px;align-items:flex-start">' + I('triangle-alert') + '<span class="tumbuh"><b>' + peringatan.length + ' peringatan:</b><br>' + peringatan.map(function (c) { return '• ' + e(c.teks) + ' (' + e(c.detail) + ')'; }).join('<br>') + '</span></div>' : '') +
        (!gl ? '<div class="banner warn" style="margin-bottom:14px">' + I('triangle-alert') + '<span class="tumbuh">Transaksi yang tercatat di spreadsheet dan aplikasi dapat terhitung dua kali. Pemeriksaan kembar lintas jalur berjalan lagi setelah sinkron.</span></div>' : '') +
        '<form class="form" novalidate><div class="fld" data-k="alasan"><label>Alasan <span class="wajib">*</span></label><textarea class="inp" name="alasan" rows="2"></textarea><span class="galat"></span></div><div class="fld" data-k="konfirmasi"><label>Ketik <b class="mono">' + kata + '</b> untuk mengonfirmasi</label><input class="inp mono" name="konfirmasi" autocomplete="off"><span class="galat"></span></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn ' + (gl ? 'gelap' : 'primer') + '" data-ok>' + (gl ? 'Go-live sekarang' : 'Kembali ke trial') + '</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () {
      var er = {}; if (!f.alasan.value.trim()) er.alasan = 'Alasan wajib diisi.'; if (f.konfirmasi.value.trim() !== kata) er.konfirmasi = 'Ketik ' + kata + ' persis.';
      if (Object.keys(er).length) return UI.tandaiGalat(f, er);
      UI.kerja(this, function () { return T('mode.ubah', { mode: mode, alasan: f.alasan.value.trim(), konfirmasi: f.konfirmasi.value.trim() }, { sesudah: [['auth.boot', {}], ['koneksi.data', {}]] }); }, { form: f })
        .then(function (r) { m.tutup(); UI.toast(gl ? 'Aplikasi go-live. Input hanya lewat aplikasi.' : 'Kembali ke mode trial.', 'ok', r.peringatan ? { judul: 'Catatan', durasi: 8000 } : {}); segar(); }).catch(function () { });
    };
  }

  /* ================= Riwayat Perubahan ================= */
  var LBL = { login: 'Masuk', login_gagal: 'Gagal masuk', login_ditolak_terkunci: 'Masuk ditolak (terkunci)', ganti_pin: 'Ganti PIN', reset_pin: 'Reset PIN', koreksi: 'Koreksi baris', koreksi_batal: 'Batal koreksi', mode_golive: 'Go-live', mode_trial: 'Kembali ke trial', setting_ubah: 'Ubah pengaturan', cadangan_buat: 'Buat cadangan', cadangan_pulihkan: 'Pulihkan cadangan', opname_buka: 'Buka sesi opname', opname_hitung: 'Isi hitungan', opname_ajukan: 'Ajukan opname', opname_putuskan: 'Keputusan opname', opname_batal: 'Batal sesi opname', opname_batal_penyesuaian: 'Batal penyesuaian', transaksi_batal: 'Batal transaksi', pengguna_tambah: 'Tambah pengguna', pengguna_ubah: 'Ubah pengguna', project_tutup: 'Tutup project', project_buka: 'Buka project', project_ubah: 'Ubah project', project_adopsi: 'Adopsi project' };
  function lblAksi(a) { if (LBL[a]) return LBL[a]; var s = String(a || '').replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); }
  function jsonRapi(s) { if (!s) return '<span class="redup">—</span>'; try { var o = typeof s === 'string' ? JSON.parse(s) : s; if (typeof o !== 'object' || o === null) return e(String(o)); return '<div class="kv">' + Object.keys(o).map(function (k) { var v = o[k]; return '<span>' + e(k) + '</span><b>' + e(typeof v === 'object' ? JSON.stringify(v) : String(v)) + '</b>'; }).join('') + '</div>'; } catch (x) { return '<span class="mono">' + e(s) + '</span>'; } }
  MR.Router.daftar('riwayat', {
    judul: 'Riwayat Perubahan', kerangka: 'tabel',
    muat: function () { return [['riwayat.list', { halaman: 1 }]]; },
    render: function (ctx) {
      var st = ctx.st; st.p = st.p || { halaman: 1 };
      function param() { var p = { halaman: st.p.halaman || 1 }; ['q', 'user', 'aksi', 'dari', 'sampai'].forEach(function (k) { if (st.p[k]) p[k] = st.p[k]; }); return p; }
      return Q('riwayat.list', param()).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Sinkronisasi & Riwayat', 'Riwayat Perubahan'], judul: 'Riwayat Perubahan', sub: 'Semua aksi tulis, login, dan perubahan pengaturan, lengkap dengan nilai sebelum dan sesudah. Riwayat tidak bisa diubah dari aplikasi.' }) +
          '<div class="kartu"><div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="Cari pelaku, aksi, entitas, alasan…" value="' + e(st.p.q || '') + '"></div>' +
          '<select class="inp" data-p="user"><option value="">Pelaku: semua</option>' + d.userList.map(function (u) { return '<option' + (st.p.user === u ? ' selected' : '') + '>' + e(u) + '</option>'; }).join('') + '</select>' +
          '<select class="inp" data-p="aksi"><option value="">Aksi: semua</option>' + d.aksiList.map(function (a) { return '<option value="' + e(a) + '"' + (st.p.aksi === a ? ' selected' : '') + '>' + e(lblAksi(a)) + '</option>'; }).join('') + '</select>' +
          '<input type="date" class="inp" data-p="dari" value="' + e(st.p.dari || '') + '" aria-label="Dari tanggal"><input type="date" class="inp" data-p="sampai" value="' + e(st.p.sampai || '') + '" aria-label="Sampai tanggal"></div><div data-isi-r></div></div>';
        var wadah = ctx.el.querySelector('[data-isi-r]');
        function gambarR(d) {
          var nHal = Math.max(1, Math.ceil(d.total / d.per));
          wadah.innerHTML = d.baris.length ? '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Entitas</th><th>Alasan</th></tr></thead><tbody>' + d.baris.map(function (r) { return '<tr class="klik" data-id="' + e(r.id) + '"><td class="utama-m" data-l="Waktu">' + F.waktu(r.waktu) + '</td><td data-l="Pelaku"><span class="baris-f"><span class="avatar kecil">' + e(F.inisial(r.username)) + '</span>' + e(r.username) + '</span></td><td data-l="Aksi"><b>' + e(lblAksi(r.aksi)) + '</b></td><td data-l="Entitas">' + e(r.entitas) + (r.entitas_id ? '<small class="mono potong" style="max-width:220px">' + e(r.entitas_id) + '</small>' : '') + '</td><td data-l="Alasan"><span class="potong" style="max-width:260px;display:inline-block">' + e(r.alasan || '—') + '</span></td></tr>'; }).join('') + '</tbody></table></div>' +
            '<div class="paginasi"><span>' + F.n(d.total) + ' entri · halaman ' + d.halaman + ' dari ' + nHal + '</span><div class="hal"><button type="button" data-hal="' + (d.halaman - 1) + '"' + (d.halaman <= 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + I('chevron-left', 'kecil') + '</button><button type="button" class="aktif">' + d.halaman + '</button><button type="button" data-hal="' + (d.halaman + 1) + '"' + (d.halaman >= nHal ? ' disabled' : '') + ' aria-label="Berikutnya">' + I('chevron-right', 'kecil') + '</button></div></div>'
            : UI.kosong('Tidak ada entri', 'Ubah filter atau kata kunci.', '', 'history');
          wadah._d = d;
        }
        gambarR(d);
        var seqR = 0;
        function muatR() {
          var my = ++seqR; wadah.classList.add('meredup');
          Q('riwayat.list', param()).then(function (x) { if (my !== seqR || ctx.basi()) return; wadah.classList.remove('meredup'); gambarR(x); }, function (er) { wadah.classList.remove('meredup'); UI.galat(er); });
        }
        ctx.el.querySelector('[data-f=q]').oninput = MR.U.debounce(function (ev) { st.p.q = ev.target.value.trim(); st.p.halaman = 1; muatR(); }, 300);
        ctx.on('change', '[data-p]', function (s) { st.p[s.dataset.p] = s.value; st.p.halaman = 1; muatR(); });
        ctx.on('click', '[data-hal]', function (b) { st.p.halaman = +b.dataset.hal; muatR(); wadah.scrollIntoView({ block: 'nearest' }); });
        ctx.on('click', 'tr[data-id]', function (tr) {
          var r = (wadah._d.baris || []).filter(function (x) { return x.id === tr.dataset.id; })[0]; if (!r) return;
          UI.laci({ judul: lblAksi(r.aksi), sub: e(r.username) + ' · ' + F.waktu(r.waktu), isi: '<div class="baris-info"><span>Entitas</span><b>' + e(r.entitas || '—') + '</b></div><div class="baris-info"><span>ID</span><b class="mono">' + e(r.entitas_id || '—') + '</b></div><div class="baris-info"><span>Alasan</span><b>' + e(r.alasan || '—') + '</b></div>' +
            '<div class="grid g2 jeda"><div><h3 style="margin-bottom:8px">Sebelum</h3>' + jsonRapi(r.sebelum) + '</div><div><h3 style="margin-bottom:8px">Sesudah</h3>' + jsonRapi(r.sesudah) + '</div></div>' });
        });
      });
    }
  });

  /* ================= Master Data (Admin) ================= */
  var TAB_M = [['material', 'Material'], ['alias', 'Alias per project'], ['gedung', 'Gedung'], ['aturan', 'Aturan']];
  MR.Router.daftar('master', {
    judul: 'Master Data', kerangka: 'tabel',
    muat: function () { return [['master.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; if (ctx.q.tab && st._qt !== location.hash) { st.tab = ctx.q.tab; st._qt = location.hash; st._isi = ctx.q; } st.tab = st.tab || 'material';
      return Q('master.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var hit = { material: d.material.length, alias: d.alias.length, gedung: d.gedung.length, aturan: d.aturan.length };
        ctx.el.innerHTML = UIX.kepala({ remah: ['Administrator', 'Master Data'], judul: 'Master Data', sub: 'Data acuan: material, alias nama di jadwal, gedung, dan aturan pembersihan. Data dinonaktifkan, tidak dihapus.' }) +
          '<div class="tab-hal">' + TAB_M.map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '<span class="hitung">' + hit[t[0]] + '</span></button>'; }).join('') + '</div><div data-w></div>';
        var w = ctx.el.querySelector('[data-w]');
        ({ material: tabMaterial, alias: tabAlias, gedung: tabGedung, aturan: tabAturan })[st.tab](w, d, ctx, st);
        ctx.aksi({ tab: function (t) { st.tab = t.dataset.t; st._isi = null; ctx.segar(); } });
        if (st._isi && (st._isi.kode || st._isi.nama)) { var isi = st._isi; st._isi = null; ctx.nanti(function () { if (st.tab === 'material') formMaterial(null, { kode: isi.kode, nama_erp: isi.nama, satuan_baku: isi.sat }); else if (st.tab === 'alias') formAlias(null, { nama_di_jadwal: isi.nama }); }); }
      });
    }
  });
  function bilahCari(tombol, ph) { return '<div class="bilah-filter"><div class="cari-f">' + I('search') + '<input class="inp" data-f="q" placeholder="' + e(ph) + '"></div><span class="tumbuh"></span>' + tombol + '</div>'; }
  function pasangCari(w, tb, rows, teks) { var q = w.querySelector('[data-f=q]'); function s() { var x = q.value.toLowerCase(); tb.set(rows.filter(function (r) { return !x || teks(r).toLowerCase().indexOf(x) > -1; })); } q.oninput = MR.U.debounce(s, 60); s(); }
  function aktifPil(v) { return String(v).toUpperCase() === 'FALSE' || v === false ? '<span class="pil kecil abu">Nonaktif</span>' : '<span class="pil kecil ok">Aktif</span>'; }
  function aktif(v) { return !(String(v).toUpperCase() === 'FALSE' || v === false); }

  function tabMaterial(w, d) {
    w.innerHTML = '<div class="kartu">' + bilahCari('<button type="button" class="btn kecil" data-m="impor">' + I('upload') + 'Impor Excel</button><button type="button" class="btn primer kecil" data-m="tambah" data-kunci="n">' + I('plus') + 'Tambah material</button>', 'Kode, nama ERP, alias…') + '<div data-tb></div></div>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.kode; }, per: 25, klik: function (r) { formMaterial(r); }, kosong: 'Belum ada material', kosongSub: 'Tambah satu per satu atau impor dari Excel.', kolom: [
      { label: 'Kode', render: function (r) { return '<b class="mono">' + e(r.kode) + '</b>'; } }, { label: 'Nama ERP', render: function (r) { return e(r.nama_erp); } }, { label: 'Satuan', k: 'satuan_baku' }, { label: 'Kategori', render: function (r) { return '<span class="tag">' + e(r.kategori) + '</span>'; } },
      { label: 'Stok min.', n: 1, render: function (r) { return r.stok_min === '' ? '—' : F.n(r.stok_min); } }, { label: 'Alias di jadwal', render: function (r) { return e(r.alias_jadwal || '—'); } }, { label: 'Status', render: function (r) { return aktifPil(r.aktif); } }] });
    pasangCari(w, tb, d.material, function (r) { return r.kode + ' ' + r.nama_erp + ' ' + r.alias_jadwal; });
    w.querySelector('[data-m=tambah]').onclick = function () { formMaterial(null); };
    w.querySelector('[data-m=impor]').onclick = function () { W.HAL.imporExcel({ judul: 'Impor master material', aksi: 'material.impor', berkas: 'Templat Master Material PBVM', kolom: ['Kode', 'Nama ERP', 'Satuan Baku', 'Kategori', 'Stok Minimum', 'Alias Jadwal'], contoh: [['PBM-RM-0101', 'Cell Factory 1 Layer', 'pcs', 'RawMat', 10, 'CF1']], peta: { kode: ['kode', 'kode barang', 'item number'], nama_erp: ['nama erp', 'nama', 'nama barang', 'product name'], satuan_baku: ['satuan baku', 'satuan'], kategori: ['kategori'], stok_min: ['stok minimum', 'stok min', 'minimum'], alias_jadwal: ['alias jadwal', 'alias', 'nama di jadwal'] } }); };
  }
  function formMaterial(r, isi) {
    var v = r || isi || {}, baru = !r;
    var m = UI.modal({ judul: baru ? 'Tambah material' : 'Ubah material', sub: baru ? 'Kode harus sama dengan kode di ERP/spreadsheet.' : e(r.kode), isi: '<form class="form" novalidate>' +
      '<div class="fld l3" data-k="kode"><label>Kode <span class="wajib">*</span></label><input class="inp mono" name="kode" value="' + e(v.kode || '') + '"' + (baru ? '' : ' readonly') + '><span class="galat"></span></div>' +
      '<div class="fld l3"><label>Kategori</label><select class="inp" name="kategori">' + ['RawMat', 'Medium', 'Habis pakai'].map(function (k) { return '<option' + ((v.kategori || 'RawMat') === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld" data-k="nama_erp"><label>Nama ERP <span class="wajib">*</span></label><input class="inp" name="nama_erp" value="' + e(v.nama_erp || '') + '"><span class="galat"></span></div>' +
      '<div class="fld l2" data-k="satuan_baku"><label>Satuan baku <span class="wajib">*</span></label><input class="inp" name="satuan_baku" value="' + e(v.satuan_baku || '') + '" list="dl-sat"><datalist id="dl-sat"><option value="pcs"><option value="botol"><option value="L"><option value="mL"><option value="g"><option value="kg"><option value="pack"></datalist><span class="galat"></span></div>' +
      '<div class="fld l2"><label>Stok minimum</label><input class="inp angka" name="stok_min" inputmode="decimal" value="' + e(v.stok_min === undefined ? '' : v.stok_min) + '"></div>' +
      '<div class="fld l2"><label>Status</label><select class="inp" name="aktif"><option value="true">Aktif</option><option value="false"' + (r && !aktif(r.aktif) ? ' selected' : '') + '>Nonaktif</option></select></div>' +
      '<div class="fld"><label>Alias di jadwal</label><input class="inp" name="alias_jadwal" value="' + e(v.alias_jadwal || '') + '" placeholder="mis. CF1 (pisahkan dengan koma bila lebih dari satu)"><span class="bantu">Nama yang tertulis di blok RawMat tab Jadwal. Untuk alias khusus satu project, pakai tab Alias per project.</span></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () {
      var p = { kode: f.kode.value.trim(), nama_erp: f.nama_erp.value.trim(), satuan_baku: f.satuan_baku.value.trim(), kategori: f.kategori.value, stok_min: F.baca(f.stok_min.value), alias_jadwal: f.alias_jadwal.value.trim(), aktif: f.aktif.value === 'true' };
      var er = {}; if (!p.kode) er.kode = 'Kode wajib.'; if (!p.nama_erp) er.nama_erp = 'Nama ERP wajib.'; if (!p.satuan_baku) er.satuan_baku = 'Satuan wajib.';
      if (Object.keys(er).length) return UI.tandaiGalat(f, er);
      UI.kerja(this, function () { return T('material.simpan', p, { sesudah: [['master.data', {}], ['auth.boot', {}]] }); }, { form: f }).then(function () { m.tutup(); UI.toast('Material ' + p.kode + ' tersimpan.', 'ok'); segar(); }).catch(function () { });
    };
  }
  function tabAlias(w, d) {
    var proj = {}; d.project.forEach(function (p) { proj[p.id] = p.nama; });
    w.innerHTML = '<div class="banner info" style="margin-bottom:14px">' + I('info') + '<span class="tumbuh">Alias per project menimpa alias bawaan material, mis. "FBS" berarti FBS Gamma Irradiated hanya di project FBS GAMMA.</span></div><div class="kartu">' + bilahCari('<button type="button" class="btn primer kecil" data-m="tambah" data-kunci="n">' + I('plus') + 'Tambah alias</button>', 'Nama di jadwal, kode, project…') + '<div data-tb></div></div>';
    var mat = {}; d.material.forEach(function (x) { mat[x.kode] = x.nama_erp; });
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, per: 25, klik: function (r) { formAlias(r); }, kosong: 'Belum ada alias khusus project', kolom: [
      { label: 'Nama di jadwal', render: function (r) { return '<b>' + e(r.nama_di_jadwal) + '</b>'; } }, { label: 'Kode material', render: function (r) { return '<span class="mono">' + e(r.kode_material) + '</span><small>' + e(mat[r.kode_material] || 'tidak ada di master') + '</small>'; } },
      { label: 'Project', render: function (r) { return r.project_id ? e(proj[r.project_id] || r.project_id) : '<span class="redup">Semua project</span>'; } }, { label: 'Status', render: function (r) { return aktifPil(r.aktif); } }] });
    pasangCari(w, tb, d.alias, function (r) { return r.nama_di_jadwal + ' ' + r.kode_material + ' ' + (proj[r.project_id] || ''); });
    w.querySelector('[data-m=tambah]').onclick = function () { formAlias(null); };
  }
  function formAlias(r, isi) {
    var v = r || isi || {}, ref = (Sesi.boot || {}).ref || {};
    var m = UI.modal({ judul: r ? 'Ubah alias' : 'Tambah alias', sempit: true, isi: '<form class="form" novalidate>' +
      '<div class="fld" data-k="nama_di_jadwal"><label>Nama di jadwal <span class="wajib">*</span></label><input class="inp" name="nama_di_jadwal" list="dl-nj2" value="' + e(v.nama_di_jadwal || '') + '"><datalist id="dl-nj2">' + ((Sesi.boot || {}).namaJadwal || []).map(function (n) { return '<option value="' + e(n) + '">'; }).join('') + '</datalist><span class="galat"></span></div>' +
      '<div class="fld" data-k="kode_material"><label>Kode material <span class="wajib">*</span></label><input class="inp mono" name="kode_material" list="dl-km" value="' + e(v.kode_material || '') + '"><datalist id="dl-km">' + (ref.material || []).map(function (x) { return '<option value="' + e(x.kd) + '">' + e(x.nm) + '</option>'; }).join('') + '</datalist><span class="galat"></span></div>' +
      '<div class="fld"><label>Berlaku untuk project</label><select class="inp" name="project_id"><option value="">Semua project</option>' + UIX.opsiProject(v.project_id || '', '', '', true) + '</select></div>' +
      '<div class="fld"><label>Status</label><select class="inp" name="aktif"><option value="true">Aktif</option><option value="false"' + (r && !aktif(r.aktif) ? ' selected' : '') + '>Nonaktif</option></select></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () {
      var p = { id: r ? r.id : '', nama_di_jadwal: f.nama_di_jadwal.value.trim(), kode_material: f.kode_material.value.trim(), project_id: f.project_id.value, aktif: f.aktif.value === 'true' };
      UI.kerja(this, function () { return T('alias.simpan', p, { sesudah: [['master.data', {}], ['auth.boot', {}]] }); }, { form: f }).then(function () { m.tutup(); UI.toast('Alias tersimpan. Kebutuhan project dihitung ulang.', 'ok'); segar(); }).catch(function () { });
    };
  }
  function tabGedung(w, d) {
    w.innerHTML = '<div class="banner info" style="margin-bottom:14px">' + I('info') + '<span class="tumbuh">Gedung <b>dikelola</b> punya stok. Gedung <b>luar</b> tidak: pengeluaran ke sana hanya mengurangi stok gedung asal.</span></div><div class="kartu">' + bilahCari('<button type="button" class="btn primer kecil" data-m="tambah">' + I('plus') + 'Tambah gedung</button>', 'Kode atau label…') + '<div data-tb></div></div>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.kode; }, klik: function (r) { formGedung(r); }, kolom: [
      { label: 'Kode', render: function (r) { return '<b class="mono">' + e(r.kode) + '</b>'; } }, { label: 'Label', k: 'label' }, { label: 'Kategori', render: function (r) { return r.kategori === 'dikelola' ? '<span class="pil kecil ok">' + I('warehouse', 'kecil') + 'Dikelola</span>' : '<span class="pil kecil abu">Luar</span>'; } },
      { label: 'Lantai', k: 'lantai' }, { label: 'Pola nama di keterangan', render: function (r) { return '<span class="mono potong" style="max-width:240px;display:inline-block">' + e(r.pola_nama || '—') + '</span>'; } }, { label: 'Status', render: function (r) { return aktifPil(r.aktif); } }] });
    pasangCari(w, tb, d.gedung, function (r) { return r.kode + ' ' + r.label; });
    w.querySelector('[data-m=tambah]').onclick = function () { formGedung(null); };
  }
  function formGedung(r) {
    var v = r || {};
    var m = UI.modal({ judul: r ? 'Ubah gedung' : 'Tambah gedung', sempit: true, isi: '<form class="form" novalidate>' +
      '<div class="fld l3" data-k="kode"><label>Kode <span class="wajib">*</span></label><input class="inp mono" name="kode" value="' + e(v.kode || '') + '"' + (r ? ' readonly' : '') + ' placeholder="GD44"><span class="galat"></span></div>' +
      '<div class="fld l3" data-k="label"><label>Label <span class="wajib">*</span></label><input class="inp" name="label" value="' + e(v.label || '') + '" placeholder="Gd 44 Lt.2"><span class="galat"></span></div>' +
      '<div class="fld l3"><label>Kategori</label><select class="inp" name="kategori"><option value="dikelola">Dikelola (punya stok)</option><option value="luar"' + (v.kategori === 'luar' ? ' selected' : '') + '>Luar</option></select></div>' +
      '<div class="fld l3"><label>Lantai</label><input class="inp" name="lantai" value="' + e(v.lantai || '') + '"></div>' +
      '<div class="fld"><label>Pola nama di keterangan (regex)</label><input class="inp mono" name="pola_nama" value="' + e(v.pola_nama || '') + '" placeholder="\\bgd\\.?\\s*44\\b"><span class="bantu">Dipakai untuk menyarankan gedung tujuan dari KETERANGAN pengeluaran.</span></div>' +
      '<div class="fld"><label>Status</label><select class="inp" name="aktif"><option value="true">Aktif</option><option value="false"' + (r && !aktif(r.aktif) ? ' selected' : '') + '>Nonaktif</option></select></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () {
      var p = { kode: f.kode.value.trim(), label: f.label.value.trim(), kategori: f.kategori.value, lantai: f.lantai.value.trim(), pola_nama: f.pola_nama.value.trim(), urutan: v.urutan, aktif: f.aktif.value === 'true' };
      UI.kerja(this, function () { return T('gedung.simpan', p, { sesudah: [['master.data', {}], ['auth.boot', {}]] }); }, { form: f }).then(function () { m.tutup(); UI.toast('Gedung tersimpan.', 'ok'); segar(); }).catch(function () { });
    };
  }
  var JN = { lokasi_gedung: 'Lokasi → Gedung', satuan: 'Satuan baku', pola_project: 'Pola keterangan → Project' };
  function tabAturan(w, d) {
    w.innerHTML = '<div class="kartu">' + bilahCari('<select class="inp" data-j style="max-width:220px"><option value="">Jenis: semua</option>' + Object.keys(JN).map(function (k) { return '<option value="' + k + '">' + JN[k] + '</option>'; }).join('') + '</select><button type="button" class="btn primer kecil" data-m="tambah">' + I('plus') + 'Tambah aturan</button>', 'Pola, nilai, keterangan…') + '<div data-tb></div></div>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.id; }, per: 30, klik: function (r) { formAturan(r); }, kolom: [
      { label: 'Jenis', render: function (r) { return '<span class="tag">' + e(JN[r.jenis] || r.jenis) + '</span>'; } }, { label: 'Pola', render: function (r) { return '<span class="mono potong" style="max-width:280px;display:inline-block">' + e(r.pola) + '</span>'; } },
      { label: 'Nilai', render: function (r) { return '<b>' + e(r.jenis === 'pola_project' ? F.pN(r.nilai) : r.jenis === 'lokasi_gedung' ? F.gL(r.nilai) : r.nilai) + '</b>'; } }, { label: 'Keterangan', render: function (r) { return e(r.keterangan || ''); } }, { label: 'Status', render: function (r) { return aktifPil(r.aktif); } }] });
    var j = w.querySelector('[data-j]'), q = w.querySelector('[data-f=q]');
    function s() { var x = q.value.toLowerCase(); tb.set(d.aturan.filter(function (r) { return (!j.value || r.jenis === j.value) && (!x || (r.pola + ' ' + r.nilai + ' ' + r.keterangan).toLowerCase().indexOf(x) > -1); })); }
    q.oninput = MR.U.debounce(s, 60); j.onchange = s; s();
    w.querySelector('[data-m=tambah]').onclick = function () { formAturan(null); };
  }
  function formAturan(r) {
    var v = r || { jenis: 'lokasi_gedung' };
    var m = UI.modal({ judul: r ? 'Ubah aturan' : 'Tambah aturan', isi: '<form class="form" novalidate>' +
      '<div class="fld l3" data-k="jenis"><label>Jenis</label><select class="inp" name="jenis">' + Object.keys(JN).map(function (k) { return '<option value="' + k + '"' + (v.jenis === k ? ' selected' : '') + '>' + JN[k] + '</option>'; }).join('') + '</select><span class="galat"></span></div>' +
      '<div class="fld l3" data-k="nilai"><label>Nilai <span class="wajib">*</span></label><span data-nilai></span><span class="galat"></span></div>' +
      '<div class="fld" data-k="pola"><label>Pola (regex, huruf besar/kecil diabaikan) <span class="wajib">*</span></label><input class="inp mono" name="pola" value="' + e(v.pola || '') + '"><span class="bantu" data-uji>Ketik contoh teks di bawah untuk menguji pola.</span><span class="galat"></span></div>' +
      '<div class="fld l4"><label>Uji dengan contoh teks</label><input class="inp" name="contoh" placeholder="mis. Coldroom P-311"></div>' +
      '<div class="fld l2"><label>Status</label><select class="inp" name="aktif"><option value="true">Aktif</option><option value="false"' + (r && !aktif(r.aktif) ? ' selected' : '') + '>Nonaktif</option></select></div>' +
      '<div class="fld"><label>Keterangan</label><input class="inp" name="keterangan" value="' + e(v.keterangan || '') + '"></div></form>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan</button>' });
    var f = m.el.querySelector('form'), wn = f.querySelector('[data-nilai]'), uji = f.querySelector('[data-uji]');
    function isiNilai() { var j = f.jenis.value, cur = f.nilai ? f.nilai.value : v.nilai || ''; wn.innerHTML = j === 'lokasi_gedung' ? '<select class="inp" name="nilai">' + UIX.opsiGedung(cur) + '</select>' : j === 'pola_project' ? '<select class="inp" name="nilai">' + UIX.opsiProject(cur, 'Pilih project…', '', true) + '</select>' : '<input class="inp" name="nilai" value="' + e(cur) + '" placeholder="mis. pcs">'; }
    function cek() { var p = f.pola.value, c = f.contoh.value; if (!p) { uji.textContent = 'Ketik contoh teks di bawah untuk menguji pola.'; return; } try { var re = new RegExp(p, 'i'); uji.innerHTML = c ? (re.test(c) ? '<b style="color:var(--ok)">Cocok</b> dengan contoh.' : '<b style="color:var(--warn)">Tidak cocok</b> dengan contoh.') : 'Pola valid.'; } catch (x) { uji.innerHTML = '<b style="color:var(--bahaya)">Pola tidak valid:</b> ' + e(x.message); } }
    isiNilai(); f.jenis.onchange = isiNilai; f.pola.oninput = cek; f.contoh.oninput = cek; cek();
    m.el.querySelector('[data-ok]').onclick = function () {
      var p = { id: r ? r.id : '', jenis: f.jenis.value, pola: f.pola.value.trim(), nilai: f.nilai.value, keterangan: f.keterangan.value.trim(), aktif: f.aktif.value === 'true' };
      UI.kerja(this, function () { return T('aturan.simpan', p, { sesudah: [['master.data', {}], ['auth.boot', {}]] }); }, { form: f }).then(function () { m.tutup(); UI.toast('Aturan tersimpan dan langsung berlaku untuk semua baris sejenis.', 'ok'); segar(); }).catch(function () { });
    };
  }

  /* ================= Pengaturan (Admin) ================= */
  var TAB_P = [['pengguna', 'Pengguna & PIN'], ['setting', 'Aturan aplikasi'], ['cadangan', 'Cadangan & pemulihan'], ['tampilan', 'Tampilan']];
  var PERAN = { admin: 'Admin (supervisor)', operator: 'Operator (staf)', viewer: 'Viewer (baca saja)' };
  MR.Router.daftar('pengaturan', {
    judul: 'Pengaturan', kerangka: 'tabel',
    muat: function () { return [['admin.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'pengguna';
      return Q('admin.data', {}).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = UIX.kepala({ remah: ['Administrator', 'Pengaturan'], judul: 'Pengaturan', sub: 'Pengguna dan PIN, aturan aplikasi, cadangan, dan tampilan.' }) +
          '<div class="tab-hal">' + TAB_P.map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div data-w></div>';
        var w = ctx.el.querySelector('[data-w]');
        ({ pengguna: tabPengguna, setting: tabSetting, cadangan: tabCadangan, tampilan: tabTampilan })[st.tab](w, d, ctx);
        ctx.aksi({ tab: function (t) { st.tab = t.dataset.t; ctx.segar(); } });
      });
    }
  });
  function tabPengguna(w, d) {
    w.innerHTML = '<div class="kartu">' + bilahCari('<button type="button" class="btn primer kecil" data-m="tambah" data-kunci="n">' + I('user-plus') + 'Tambah pengguna</button>', 'Nama, username, email…') + '<div data-tb></div></div>' +
      '<p class="redup kecil-t jeda-k">' + I('shield-check', 'kecil') + ' PIN disimpan sebagai hash bergaram dan tidak pernah bisa dilihat. PIN sementara hanya tampil sekali saat dibuat atau direset, dan wajib diganti pengguna saat masuk pertama.</p>';
    var tb = new UIX.Tabel(w.querySelector('[data-tb]'), { kunci: function (r) { return r.username; }, klik: function (r) { formPengguna(r); }, kolom: [
      { label: 'Pengguna', render: function (r) { return '<span class="baris-f"><span class="avatar">' + e(F.inisial(r.nama)) + '</span><span><b>' + e(r.nama) + '</b><small>' + e(r.username) + (r.email ? ' · ' + e(r.email) : '') + '</small></span></span>'; } },
      { label: 'Peran', render: function (r) { return '<span class="tag">' + e(PERAN[r.peran] || r.peran) + '</span>'; } },
      { label: 'Status', render: function (r) { return (r.aktif ? '<span class="pil kecil ok">Aktif</span>' : '<span class="pil kecil abu">Nonaktif</span>') + (r.terkunci ? ' <span class="pil kecil bahaya">' + I('lock', 'kecil') + 'Terkunci</span>' : '') + (r.wajib_ganti_pin ? ' <span class="pil kecil warn">Wajib ganti PIN</span>' : ''); } },
      { label: 'Masuk terakhir', render: function (r) { return r.login ? F.waktu(r.login) : '<span class="redup">Belum pernah</span>'; } },
      { label: '', render: function (r) { return '<button type="button" class="btn mini" data-reset="' + e(r.username) + '">' + I('key-round', 'kecil') + 'Reset PIN</button>'; } }] });
    pasangCari(w, tb, d.pengguna, function (r) { return r.nama + ' ' + r.username + ' ' + r.email; });
    w.querySelector('[data-m=tambah]').onclick = function () { formPengguna(null); };
    w.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-reset]'); if (!b) return;
      UI.konfirmasi({ judul: 'Reset PIN ' + b.dataset.reset + '?', pesan: 'PIN lama langsung tidak berlaku, sesi pengguna ini berakhir, dan kunci akun dibuka. PIN sementara tampil sekali.', ok: 'Reset PIN', bahaya: true }).then(function (y) {
        if (y) UI.kerja(b, function () { return T('pengguna.resetPin', { username: b.dataset.reset }, { sesudah: [['admin.data', {}]] }); }).then(function (r) { tampilkanPin(r, d.pengguna.filter(function (u) { return u.username === r.username; })[0]); MR.Router.muatUlang(); }).catch(function () { });
      });
    });
  }
  function tampilkanPin(r, u) {
    var m = UI.modal({ judul: 'PIN sementara untuk ' + r.username, sempit: true, tanpaTutupLuar: true, sub: 'Catat atau kirim sekarang. PIN ini tidak bisa ditampilkan lagi.',
      isi: '<div class="pin-besar mono" aria-label="PIN sementara">' + e(r.pinSementara).split('').join('<i></i>') + '</div><p class="redup kecil-t" style="text-align:center">Pengguna wajib mengganti PIN saat masuk pertama.</p>',
      kaki: '<button type="button" class="btn" data-salin>' + I('copy') + 'Salin</button>' + (u && u.wa ? '<button type="button" class="btn" data-wa>' + I('send') + 'Draf WA</button>' : '') + '<button type="button" class="btn primer" data-tutup>Sudah dicatat</button>' });
    m.el.querySelector('[data-salin]').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(r.pinSementara) : Promise.reject()).then(function () { UI.toast('PIN disalin.', 'ok'); }, function () { UI.toast('Salin manual: ' + r.pinSementara, 'info'); }); };
    var wa = m.el.querySelector('[data-wa]');
    if (wa) wa.onclick = function () { UIX.WA.buka('Kirim PIN ke ' + u.nama, 'Halo ' + u.nama + ',\n\nAkun Monitoring Raw Material PBVM Anda:\n• Username: ' + r.username + '\n• PIN sementara: ' + r.pinSementara + '\n\nSaat masuk pertama Anda akan diminta membuat PIN baru (6 digit). Jangan bagikan PIN kepada siapa pun.\n\nTerima kasih.', u.wa); };
  }
  function formPengguna(r) {
    var v = r || { peran: 'operator', aktif: true }, baru = !r, saya = r && Sesi.me && Sesi.me.username === r.username;
    var m = UI.modal({ judul: baru ? 'Tambah pengguna' : 'Ubah pengguna', sub: baru ? 'PIN sementara dibuat otomatis dan tampil sekali.' : e(r.username), isi: '<form class="form" novalidate>' +
      '<div class="fld l3" data-k="username"><label>Username <span class="wajib">*</span></label><input class="inp" name="username" value="' + e(v.username || '') + '"' + (baru ? '' : ' readonly') + ' autocomplete="off" placeholder="mis. staf3"><span class="galat"></span></div>' +
      '<div class="fld l3" data-k="nama"><label>Nama <span class="wajib">*</span></label><input class="inp" name="nama" value="' + e(v.nama || '') + '"><span class="galat"></span></div>' +
      '<div class="fld l3" data-k="email"><label>Email</label><input class="inp" type="email" name="email" value="' + e(v.email || '') + '" autocomplete="off"><span class="bantu">Boleh dipakai untuk masuk selain username.</span><span class="galat"></span></div>' +
      '<div class="fld l3"><label>No. WhatsApp</label><input class="inp" name="wa" inputmode="tel" value="' + e(v.wa || '') + '" placeholder="08…"></div>' +
      '<div class="fld l3" data-k="peran"><label>Peran</label><select class="inp" name="peran"' + (saya ? ' disabled' : '') + '>' + Object.keys(PERAN).map(function (k) { return '<option value="' + k + '"' + (v.peran === k ? ' selected' : '') + '>' + PERAN[k] + '</option>'; }).join('') + '</select><span class="galat"></span></div>' +
      '<div class="fld l3"><label>Status</label><select class="inp" name="aktif"' + (saya ? ' disabled' : '') + '><option value="true">Aktif</option><option value="false"' + (r && !r.aktif ? ' selected' : '') + '>Nonaktif</option></select></div></form>' +
      (saya ? '<p class="redup kecil-t jeda-k">Peran dan status akun sendiri tidak bisa diubah.</p>' : ''),
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>' + (baru ? 'Buat akun' : 'Simpan') + '</button>' });
    var f = m.el.querySelector('form');
    m.el.querySelector('[data-ok]').onclick = function () {
      var p = { ubah: !baru, username: f.username.value.trim(), nama: f.nama.value.trim(), email: f.email.value.trim(), wa: f.wa.value.trim(), peran: f.peran.value, aktif: f.aktif.value === 'true' };
      UI.kerja(this, function () { return T('pengguna.simpan', p, { sesudah: [['admin.data', {}]] }); }, { form: f }).then(function (res) { m.tutup(); if (res.pinSementara) tampilkanPin(res, p); else UI.toast('Pengguna diperbarui.', 'ok'); MR.Router.muatUlang(); }).catch(function () { });
    };
  }
  var GRUP_S = [['Data & sinkron', ['tanggal_acuan', 'tahun_data', 'interval_sinkron', 'tanggal_ambigu', 'jam_kerja']], ['Peringatan & dashboard', ['jendela_dashboard', 'ambang_masuk_tertinggal', 'ambang_ir_hari', 'jarak_tahap_bawaan']], ['Keamanan login', ['sesi_jam', 'pin_maks_gagal', 'pin_kunci_menit']], ['Identitas & WhatsApp', ['nama_instansi', 'wa_supervisor']]];
  var LBL_S = { tanggal_acuan: 'Tanggal acuan (kosong = hari ini)', tahun_data: 'Tahun data', interval_sinkron: 'Interval sinkron (menit)', tanggal_ambigu: 'Tanggal ambigu dd/mm–mm/dd', jam_kerja: 'Jam kerja pemicu hangat', jendela_dashboard: 'Jendela kesiapan Dashboard (hari)', ambang_masuk_tertinggal: 'Ambang barang masuk tertinggal (hari)', ambang_ir_hari: 'Item Request menunggu (hari)', jarak_tahap_bawaan: 'Jarak antar tahap bawaan (JSON)', sesi_jam: 'Masa berlaku sesi (jam)', pin_maks_gagal: 'Batas PIN salah', pin_kunci_menit: 'Lama penguncian (menit)', nama_instansi: 'Nama instansi', wa_supervisor: 'WA supervisor (untuk draf pesan)' };
  function tabSetting(w, d) {
    var S = {}; d.setting.forEach(function (x) { S[x.kunci] = x; });
    w.innerHTML = '<form class="kartu" novalidate data-form-s onsubmit="return false">' + GRUP_S.map(function (g, gi) {
      return '<div class="kartu-isi"' + (gi ? ' style="border-top:1px solid var(--garis)"' : '') + '><h3 style="margin-bottom:12px">' + g[0] + '</h3><div class="form">' + g[1].map(function (k) {
        var x = S[k] || { nilai: '' }, v = x.nilai === undefined || x.nilai === null ? '' : x.nilai, inp;
        if (k === 'tanggal_acuan') inp = '<input type="date" class="inp" name="' + k + '" value="' + e(v) + '">';
        else if (k === 'tanggal_ambigu') inp = '<select class="inp" name="' + k + '"><option value="otomatis">Tebak dari pola tab</option><option value="tandai"' + (v === 'tandai' ? ' selected' : '') + '>Tandai sebagai masalah</option></select>';
        else if (k === 'jarak_tahap_bawaan') inp = '<input class="inp mono" name="' + k + '" value="' + e(v) + '" placeholder="Kosong = dari pola FBS GAMMA">';
        else inp = '<input class="inp' + (/^(interval|tahun|jendela|ambang|sesi|pin_)/.test(k) ? ' angka' : '') + '" name="' + k + '" value="' + e(v) + '"' + (/^(interval|tahun|jendela|ambang|sesi|pin_)/.test(k) ? ' inputmode="numeric"' : '') + '>';
        return '<div class="fld ' + (k === 'jarak_tahap_bawaan' || k === 'nama_instansi' ? '' : 'l3') + '" data-k="' + k + '"><label>' + e(LBL_S[k] || k) + '</label>' + inp + (x.keterangan ? '<span class="bantu">' + e(x.keterangan) + '</span>' : '') + '<span class="galat"></span></div>';
      }).join('') + '</div></div>';
    }).join('') + '<div class="ov-kaki" style="border-radius:0 0 var(--r-kartu) var(--r-kartu)"><span class="redup kecil-t tumbuh">Mode trial/go-live dan sumber data diatur di Koneksi & Sinkron.</span><button type="button" class="btn primer" data-simpan-s>' + I('save') + 'Simpan perubahan</button></div></form>';
    var f = w.querySelector('[data-form-s]');
    f.querySelector('[data-simpan-s]').onclick = function () {
      var nilai = {}; GRUP_S.forEach(function (g) { g[1].forEach(function (k) { var el = f.elements[k]; if (el && String(el.value) !== String((S[k] || {}).nilai || '')) nilai[k] = el.value; }); });
      if (!Object.keys(nilai).length) return UI.toast('Tidak ada perubahan.', 'info');
      UI.kerja(this, function () { return T('setting.simpan', { nilai: nilai, alasan: 'Pengaturan diubah dari halaman Pengaturan' }, { sesudah: [['admin.data', {}], ['auth.boot', {}]] }); }, { form: f }).then(function (r) { UI.toast(r.n + ' pengaturan disimpan.', 'ok'); segar(); }).catch(function () { });
    };
  }
  function tabCadangan(w, d) {
    w.innerHTML = '<div class="grid g3">' +
      '<div class="kartu pad"><span class="kpi-ikon teal">' + I('hard-drive-upload') + '</span><h3 class="jeda-k">Salinan ke Google Drive</h3><p class="redup kecil-t" style="margin:6px 0 14px">Menyalin spreadsheet database ke folder "Monitoring RawMat". Otomatis tiap minggu.</p><button type="button" class="btn primer" data-c="buat" style="width:100%">' + I('copy-plus') + 'Buat cadangan sekarang</button></div>' +
      '<div class="kartu pad"><span class="kpi-ikon teal">' + I('file-json') + '</span><h3 class="jeda-k">Unduh data (JSON)</h3><p class="redup kecil-t" style="margin:6px 0 14px">Seluruh data aplikasi tanpa kolom rahasia PIN. Simpan di tempat aman.</p><button type="button" class="btn" data-c="unduh" style="width:100%">' + I('download') + 'Unduh JSON</button></div>' +
      '<div class="kartu pad"><span class="kpi-ikon merah">' + I('archive-restore') + '</span><h3 class="jeda-k">Pulihkan</h3><p class="redup kecil-t" style="margin:6px 0 14px">Menimpa data dengan cadangan terpilih. Cadangan otomatis dibuat sesaat sebelumnya.</p><button type="button" class="btn bahaya" data-c="pulih" style="width:100%">' + I('rotate-ccw') + 'Pulihkan dari cadangan</button></div></div>' +
      '<div class="grid g2 jeda"><div class="kartu"><div class="kartu-kepala"><h2>Berkas cadangan di Drive</h2></div><div data-b></div></div><div class="kartu"><div class="kartu-kepala"><h2>Log cadangan</h2></div><div data-l></div></div></div>';
    new UIX.Tabel(w.querySelector('[data-b]'), { kunci: function (r) { return r.id; }, per: 10, kosong: 'Belum ada berkas cadangan', kosongIkon: 'hard-drive', kolom: [{ label: 'Berkas', render: function (r) { return '<b>' + e(r.nama) + '</b>'; } }, { label: 'Dibuat', render: function (r) { return F.waktu(r.waktu); } }] }).set(d.berkas || []);
    new UIX.Tabel(w.querySelector('[data-l]'), { kunci: function (r) { return r.id; }, per: 10, kosong: 'Belum ada log', kolom: [{ label: 'Waktu', render: function (r) { return F.waktu(r.waktu); } }, { label: 'Jenis', render: function (r) { return '<span class="tag">' + e(r.jenis) + '</span>'; } }, { label: 'Hasil', render: function (r) { return e(r.hasil) + '<small>' + e(r.berkas_nama || '') + ' · ' + e(r.oleh) + '</small>'; } }] }).set(d.cadangan || []);
    w.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-c]'); if (!b) return;
      if (b.dataset.c === 'buat') UI.kerja(b, function () { return T('cadangan.buat', {}, { sesudah: [['admin.data', {}]] }); }).then(function (r) { UI.toast('Cadangan dibuat: ' + r.nama, 'ok'); MR.Router.muatUlang(); }).catch(function () { });
      if (b.dataset.c === 'unduh') UI.kerja(b, function () { return API.panggil('cadangan.unduh', {}); }).then(function (r) { UIX.unduhBerkas('Cadangan PBVM ' + F.hariIni() + '.json', JSON.stringify(r)); UI.toast('Berkas JSON diunduh.', 'ok'); }).catch(function () { });
      if (b.dataset.c === 'pulih') modalPulih(d);
    });
  }
  function modalPulih(d) {
    var json = null;
    var m = UI.modal({ judul: 'Pulihkan data', sub: 'Hanya Admin. Data saat ini ditimpa; cadangan otomatis dibuat lebih dulu.', isi: '<form class="form" novalidate>' +
      '<div class="fld" data-k="sumber"><label>Sumber cadangan</label><select class="inp" name="sumber"><option value="">Pilih…</option>' + (d.berkas || []).map(function (b) { return '<option value="' + e(b.id) + '">Drive · ' + e(b.nama) + '</option>'; }).join('') + '<option value="json">Unggah berkas JSON…</option></select><span class="galat"></span></div>' +
      '<div class="fld sembunyi" data-k="berkas"><label>Berkas JSON</label><input type="file" class="inp" name="berkas" accept=".json,application/json" style="padding-top:7px"><span class="bantu" data-info-json></span><span class="galat"></span></div>' +
      '<div class="fld" data-k="alasan"><label>Alasan <span class="wajib">*</span></label><textarea class="inp" name="alasan" rows="2"></textarea><span class="galat"></span></div>' +
      '<div class="fld" data-k="konfirmasi"><label>Ketik <b class="mono">PULIHKAN</b> untuk mengonfirmasi</label><input class="inp mono" name="konfirmasi" autocomplete="off"><span class="galat"></span></div></form>' +
      '<div class="banner warn jeda-k">' + I('triangle-alert') + '<span class="tumbuh">Pengguna yang dipulihkan dari JSON tanpa PIN perlu direset PIN-nya oleh Admin.</span></div>',
      kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn bahaya-isi" data-ok>Pulihkan</button>' });
    var f = m.el.querySelector('form'), fb = f.querySelector('[data-k=berkas]');
    f.sumber.onchange = function () { fb.classList.toggle('sembunyi', f.sumber.value !== 'json'); };
    f.berkas.onchange = function () { var fl = f.berkas.files[0]; if (!fl) return; var r = new FileReader(); r.onload = function () { try { json = JSON.parse(r.result); if (!json.tabel) throw 0; f.querySelector('[data-info-json]').textContent = Object.keys(json.tabel).length + ' tab · dibuat ' + (json.dibuat || '?') + ' oleh ' + (json.oleh || '?'); } catch (x) { json = null; UI.tandaiGalat(f, { berkas: 'Bukan berkas cadangan aplikasi ini.' }); } }; r.readAsText(fl); };
    m.el.querySelector('[data-ok]').onclick = function () {
      var er = {}; if (!f.sumber.value) er.sumber = 'Pilih sumber.'; if (f.sumber.value === 'json' && !json) er.berkas = 'Pilih berkas JSON yang valid.'; if (!f.alasan.value.trim()) er.alasan = 'Alasan wajib diisi.'; if (f.konfirmasi.value.trim() !== 'PULIHKAN') er.konfirmasi = 'Ketik PULIHKAN persis.';
      if (Object.keys(er).length) return UI.tandaiGalat(f, er);
      var p = { alasan: f.alasan.value.trim(), konfirmasi: 'PULIHKAN' }; if (f.sumber.value === 'json') p.data = json; else p.berkas_id = f.sumber.value;
      var pr = UI.proses('Memulihkan data', ['Membuat cadangan otomatis', 'Membaca berkas cadangan', 'Menulis ulang tabel', 'Menyegarkan cache']); pr.otomatis(1200);
      var btn = this; btn.classList.add('memuat');
      T('cadangan.pulihkan', p, { sesudah: [['auth.boot', {}], ['admin.data', {}]] }).then(function (r) { btn.classList.remove('memuat'); pr.selesai(); m.tutup(); Data.hapusSemua(); UI.toast(r.tab + ' tab dipulihkan.' + (r.cadanganSebelum ? ' Cadangan sebelum pemulihan: ' + r.cadanganSebelum : ''), 'ok', { durasi: 8000 }); segar(); }, function (er) { btn.classList.remove('memuat'); pr.gagal(); UI.galat(er); });
    };
  }
  function tabTampilan(w) {
    var tema = D.documentElement.dataset.tema === 'gelap' ? 'gelap' : 'terang', gerak = D.documentElement.dataset.animasi || 'normal';
    w.innerHTML = '<div class="kartu pad" style="max-width:640px"><h3>Tampilan di perangkat ini</h3><p class="redup kecil-t" style="margin:4px 0 16px">Disimpan per perangkat. Pengaturan sistem "kurangi gerak" selalu dihormati.</p>' +
      '<div class="baris-info"><span><b style="color:var(--tinta)">Tema</b></span><div class="segmen">' + [['terang', 'Terang'], ['gelap', 'Gelap']].map(function (x) { return '<button type="button" data-set-tema="' + x[0] + '" class="' + (tema === x[0] ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="baris-info"><span><b style="color:var(--tinta)">Gerak & animasi</b><br><small class="redup">Kurang = lebih cepat; Mati = tanpa animasi</small></span><div class="segmen">' + [['normal', 'Normal'], ['kurang', 'Kurang'], ['mati', 'Mati']].map(function (x) { return '<button type="button" data-gerak="' + x[0] + '" class="' + (gerak === x[0] ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div></div>';
    w.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-set-tema]'), g = ev.target.closest('[data-gerak]');
      if (t) { App.aturTema(t.dataset.setTema); w.querySelectorAll('[data-set-tema]').forEach(function (b) { b.classList.toggle('aktif', b === t); }); }
      if (g) { D.documentElement.dataset.animasi = g.dataset.gerak; MR.Pref.simpan('animasi', g.dataset.gerak); w.querySelectorAll('[data-gerak]').forEach(function (b) { b.classList.toggle('aktif', b === g); }); UI.toast('Mode gerak: ' + g.textContent + '.', 'ok'); }
    });
  }

  /* ================= Tahap B: Item Request & PR, Pengadaan Medium ================= */
  function tahapB(id, judul, grup, isi, ikon) {
    MR.Router.daftar(id, { judul: judul, render: function (ctx) {
      ctx.el.innerHTML = UIX.kepala({ remah: [grup, judul], judul: judul }) + '<div class="kartu pad" style="max-width:720px"><div class="baris-f" style="gap:14px;align-items:flex-start"><span class="kpi-ikon teal" style="width:44px;height:44px">' + I(ikon) + '</span><div class="tumbuh"><h2>Dikerjakan di tahap berikutnya</h2><p class="redup" style="margin-top:6px">' + isi + '</p><p class="kecil-t jeda-k">Datanya sudah ikut tersinkron sekarang, jadi tidak ada yang hilang saat modul ini diaktifkan.</p><div class="baris-f bungkus jeda"><a class="btn" href="#/kualitas">' + I('gauge') + 'Lihat di Kualitas Data</a><a class="btn hantu" href="#/dashboard">Kembali ke Dashboard</a></div></div></div></div>';
    } });
  }
  tahapB('ir', 'Item Request & PR', 'Material & Pengadaan', 'Daftar Item Request, PR, dan Grant dengan filter status, project, dan anomali (FR-19, prioritas lanjutan). Untuk sekarang, anomali Item Request dan Grant tampil di Kualitas Data, dan Item Request yang menunggu lebih dari 60 hari muncul di Perlu Perhatian Dashboard.', 'file-text');
  tahapB('medium', 'Pengadaan Medium', 'Material & Pengadaan', 'Modul opsional (FR-20): rencana pengadaan, pengingat, perbandingan kebutuhan dan stok, serta impor rencana bulanan. Dikerjakan bila Anda memintanya dan berkas rencana bulanan serta master kebutuhan medium tersedia. Transaksi medium sudah tersinkron terpisah dari RawMat.', 'test-tube-diagonal');
})(window, document);
