/* =====================================================================
 * Shell aplikasi: login (email/username + PIN), ganti PIN, boot 1 panggilan,
 * menu per peran, cari global (Ctrl + /), tema, prefetch, polling adaptif.
 * ===================================================================== */
(function (W, D) {
  'use strict';
  var U = MR.U, UI = MR.UI, e = U.e, F = UIX.F;
  var MENU = {
    dashboard: ['Dashboard', 'layout-dashboard'], kesiapan: ['Kesiapan Material', 'package-check'], transaksi: ['Transaksi & Tracing', 'chart-line'], input: ['Input Transaksi', 'file-pen-line'],
    validasi: ['Validasi Data', 'list-checks'], kualitas: ['Kualitas Data', 'shield-check'], jadwal: ['Jadwal Produksi', 'calendar-days'], project: ['Project & Production Order', 'clipboard-list'],
    stoklokasi: ['Stok & Lokasi', 'warehouse'], material: ['Material & Stok', 'boxes'], saldo: ['Saldo Cepat RawMat', 'zap'], opname: ['Stok Opname', 'clipboard-check'],
    ir: ['Item Request & PR', 'shopping-cart'], medium: ['Pengadaan Medium', 'truck'], koneksi: ['Koneksi & Sinkron', 'refresh-cw'], riwayat: ['Riwayat Perubahan', 'history'],
    master: ['Master Data', 'database'], pengaturan: ['Pengaturan', 'settings']
  };
  var GRUP = [['AREA KERJA', ['dashboard', 'kesiapan', 'transaksi', 'input', 'validasi', 'kualitas']], ['JADWAL & PROJECT', ['jadwal', 'project']], ['MATERIAL & PENGADAAN', ['stoklokasi', 'material', 'saldo', 'opname', 'ir', 'medium']], ['SINKRONISASI & RIWAYAT', ['koneksi', 'riwayat']], ['ADMINISTRATOR', ['master', 'pengaturan']]];
  var BAWAH = { admin: ['dashboard', 'kesiapan', 'project', 'opname'], operator: ['dashboard', 'kesiapan', 'input', 'saldo'], viewer: ['dashboard', 'kesiapan', 'saldo', 'transaksi'] };
  var PENDEK = { dashboard: 'Dashboard', kesiapan: 'Kesiapan', input: 'Input', saldo: 'Saldo Cepat', project: 'Project', opname: 'Opname', transaksi: 'Transaksi' };
  var aplikasi = null, instal = null;

  var App = W.App = {
    MENU: MENU,
    boleh: function (id) { return !!(Sesi.boot && Sesi.boot.menu && Sesi.boot.menu.indexOf(id) > -1); },
    /* ---------- Login ---------- */
    keLogin: function (pesan) {
      UI.tutupSemua(); MR.Router.lupakan();
      var root = D.getElementById('akar'); aplikasi = null;
      var demo = W.DEMO_AKTIF;
      root.innerHTML = '<div class="login-wadah"><form class="login-kartu" novalidate autocomplete="on">' +
        '<img class="logo" src="assets/logo.svg" alt="Logo PBVM"><h1>Monitoring Raw Material PBVM</h1><p class="sub">Dept. PBVM</p>' +
        '<div data-pesan>' + (pesan ? '<div class="banner info" style="margin-bottom:16px">' + I('info') + '<span class="tumbuh">' + e(pesan) + '</span></div>' : '') + '</div>' +
        '<div class="form"><div class="fld" data-k="id"><label for="l-id">Email atau username</label><input class="inp" id="l-id" name="id" autocomplete="username" placeholder="nama@pbvm.co.id" autocapitalize="off" spellcheck="false"><span class="galat"></span></div>' +
        '<div class="fld" data-k="pin"><label for="l-pin">PIN</label><div class="inp-sandi"><input class="inp" id="l-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="••••••" maxlength="12"><button type="button" data-lihat aria-label="Tampilkan PIN">' + I('eye') + '</button></div><span class="galat"></span></div>' +
        '<button type="submit" class="btn primer">Masuk</button></div>' +
        (demo ? '<div class="demo-akun"><p class="redup kecil-t">Mode demo · data contoh · PIN semua akun <b>123456</b></p>' + [['supervisor', 'Supervisor · Admin'], ['staf1', 'Staf 1 · Operator'], ['manajemen', 'Manajemen · Viewer']].map(function (a) { return '<button type="button" data-demo="' + a[0] + '"><span>' + a[1] + '</span><span class="redup">' + a[0] + '</span></button>'; }).join('') + '</div>' : '<p class="login-catatan">Lupa PIN? Hubungi supervisor untuk reset PIN.</p>') +
        '</form></div>';
      var f = root.querySelector('form'), lihat = root.querySelector('[data-lihat]');
      lihat.onclick = function () { var p = f.pin; p.type = p.type === 'password' ? 'text' : 'password'; lihat.innerHTML = I(p.type === 'password' ? 'eye' : 'eye-off'); };
      root.querySelectorAll('[data-demo]').forEach(function (b) { b.onclick = function () { f.id.value = b.dataset.demo; f.pin.value = '123456'; f.querySelector('.btn.primer').click(); }; });
      f.onsubmit = function (ev) {
        ev.preventDefault(); var btn = f.querySelector('.btn.primer'), wadahPesan = f.querySelector('[data-pesan]');
        var id = f.id.value.trim(), pin = f.pin.value.trim(), g = {};
        if (!id) g.id = 'Isi email atau username.'; if (!pin) g.pin = 'Isi PIN.';
        if (Object.keys(g).length) { UI.tandaiGalat(f, g); return; }
        var halAwal = MR.Router.def('dashboard'), muat = halAwal && halAwal.muat ? halAwal.muat({}) : [];
        UI.kerja(btn, function () { return T('auth.login', { id: id, pin: pin }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }); }, { diam: true }).then(function (res) {
          Sesi.simpan(res.data.token, res.data.me);
          if (res.data.me.wajib_ganti_pin) return App.wajibGantiPin(pin);
          var boot = res.sesudah && res.sesudah[0];
          (boot && boot.ok ? Promise.resolve(boot.data) : API.panggil('auth.boot', {})).then(function (b) { App.terapkanBoot(b); App.masukAplikasi(); });
        }).catch(function (er) {
          var kunci = er.code === 'LOCKED';
          wadahPesan.innerHTML = '<div class="banner ' + (kunci ? 'warn' : 'bahaya') + '" style="margin-bottom:16px">' + I(kunci ? 'lock' : 'circle-alert') + '<span class="tumbuh">' + e(er.message) + '</span></div>';
          if (!kunci) { f.querySelector('[data-k=pin]').classList.add('salah'); f.pin.value = ''; f.pin.focus(); }
        });
      };
      setTimeout(function () { if (W.innerWidth > 860) f.id.focus(); }, 80);
      MR.Layar.sembunyikan(); API.hangatkan('login');
    },
    wajibGantiPin: function (pinLama) {
      var root = D.getElementById('akar'); aplikasi = null; UI.tutupSemua();
      root.innerHTML = '<div class="login-wadah"><form class="login-kartu" novalidate><img class="logo" src="assets/logo.svg" alt=""><h1>Ganti PIN</h1><p class="sub">Demi keamanan, buat PIN baru sebelum melanjutkan.</p><div class="form">' +
        '<div class="fld" data-k="pin_lama"><label>PIN lama / sementara</label><input class="inp" name="pin_lama" type="password" inputmode="numeric" autocomplete="current-password" value="' + e(pinLama || '') + '"><span class="galat"></span></div>' +
        '<div class="fld" data-k="pin_baru"><label>PIN baru (min. 6 digit)</label><input class="inp" name="pin_baru" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12"><span class="galat"></span><span class="bantu">Hindari angka berurutan (123456) atau sama semua (111111).</span></div>' +
        '<div class="fld" data-k="pin_ulang"><label>Ulangi PIN baru</label><input class="inp" name="pin_ulang" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12"><span class="galat"></span></div>' +
        '<button type="submit" class="btn primer">Simpan PIN</button><button type="button" class="btn hantu" data-keluar>Keluar</button></div></form></div>';
      var f = root.querySelector('form');
      f.querySelector('[data-keluar]').onclick = function () { Sesi.hapus(); App.keLogin(); };
      f.onsubmit = function (ev) {
        ev.preventDefault(); var btn = f.querySelector('.btn.primer');
        UI.kerja(btn, function () { return T('auth.gantiPin', { pin_lama: f.pin_lama.value, pin_baru: f.pin_baru.value, pin_ulang: f.pin_ulang.value }, { lengkap: true, sesudah: [['auth.boot', {}]] }); }, { form: f }).then(function (res) {
          Sesi.simpan(res.data.token, res.data.me); UI.toast('PIN berhasil diganti.', 'ok');
          var b = res.sesudah && res.sesudah[0]; (b && b.ok ? Promise.resolve(b.data) : API.panggil('auth.boot', {})).then(function (bb) { App.terapkanBoot(bb); App.masukAplikasi(); });
        }).catch(function () { });
      };
      MR.Layar.sembunyikan();
    },
    /* ---------- Boot & shell ---------- */
    terapkanBoot: function (b) {
      if (!b) return; if (b.wajibGantiPin) { App.wajibGantiPin(); return; }
      var lama = Sesi.boot; Sesi.terapkanBoot(b);
      if (aplikasi && (!lama || JSON.stringify(lama.menu) !== JSON.stringify(b.menu))) App.gambarMenu();
      if (aplikasi) App.perbaruiLencana();
    },
    masukAplikasi: function () {
      App.gambarShell(); var r = MR.Router.parse();
      if (!r.id || !App.boleh(r.id)) MR.Router.ke('dashboard', true); else MR.Router.tampilkan();
      MR.Layar.sembunyikan(); App.setelahMasuk();
    },
    gambarShell: function () {
      var root = D.getElementById('akar'), me = Sesi.me || {};
      root.innerHTML = (W.DEMO_AKTIF ? '<div class="banner-demo">' + I('flask-conical', 'kecil') + ' <b>Mode demo</b> — data contoh di peramban ini, belum tersambung ke Google Sheets. <a href="#" data-reset-demo style="color:inherit;text-decoration:underline">Atur ulang data demo</a></div>' : '') +
        '<div class="app' + (MR.Pref.ambil('ciut') === '1' ? ' ciut' : '') + '" id="kerangka"><aside class="sidebar" aria-label="Navigasi utama"><div class="sb-kepala"><img src="assets/logo.svg" alt=""><div class="merek-teks"><b>PBVM</b><span>Monitoring Raw Material</span></div></div><nav class="sb-nav" id="sb-nav"></nav><div class="sb-kaki">v' + e(CC_VERSI()) + '</div></aside>' +
        '<div class="utama"><header class="topbar"><button type="button" class="tb-btn tb-menu" data-menu-hp aria-label="Buka menu">' + I('menu') + '</button><button type="button" class="tb-btn tb-ciut" data-ciut aria-label="Ciutkan menu">' + I('panel-left-close') + '</button>' +
        '<div class="tb-cari" id="tb-cari">' + I('search') + '<input id="cari-global" type="search" placeholder="Cari material, ARR, project…" autocomplete="off" aria-label="Cari material, ARR, atau project"><kbd class="petunjuk">Ctrl + /</kbd></div>' +
        '<div class="tb-kanan"><button type="button" class="tb-btn tb-layar" data-layar aria-label="Layar penuh">' + I('maximize') + '</button><button type="button" class="tb-btn" data-tema aria-label="Mode terang/gelap">' + I(D.documentElement.dataset.tema === 'gelap' ? 'sun' : 'moon') + '</button>' +
        '<button type="button" class="tb-btn" data-lonceng aria-label="Perlu perhatian">' + I('bell') + '<i class="titik-notif sembunyi" id="titik-notif"></i></button><span class="tb-pisah"></span>' +
        '<button type="button" class="tb-akun" data-akun aria-label="Menu akun"><span class="avatar">' + e(F.inisial(me.nama)) + '</span><span class="tumpuk"><b>' + e(me.nama || me.username) + '</b><span>' + e({ admin: 'Supervisor · Admin', operator: 'Staf · Operator', viewer: 'Viewer' }[me.peran] || me.peran) + '</span></span></button></div></header>' +
        '<main class="isi" id="isi" tabindex="-1"></main><footer class="kaki-hal"><span id="kaki-status"></span><span id="kaki-mode"></span></footer></div></div>' +
        '<nav class="bawah-nav" id="bawah-nav" aria-label="Navigasi cepat"></nav>';
      aplikasi = true; App.gambarMenu(); App.perbaruiLencana(); App.pasangCari();
      var top = root.querySelector('.topbar');
      top.addEventListener('click', function (ev) {
        if (ev.target.closest('.topbar [data-tema]')) App.gantiTema();
        else if (ev.target.closest('[data-layar]')) { if (!D.fullscreenElement) { D.documentElement.requestFullscreen && D.documentElement.requestFullscreen().catch(function () { }); } else D.exitFullscreen(); }
        else if (ev.target.closest('[data-akun]')) App.menuAkun(ev.target.closest('[data-akun]'));
        else if (ev.target.closest('[data-lonceng]')) App.menuLonceng(ev.target.closest('[data-lonceng]'));
      });
      var rd = root.querySelector('[data-reset-demo]'); if (rd) rd.onclick = function (ev) { ev.preventDefault(); UI.konfirmasi({ judul: 'Atur ulang data demo?', pesan: 'Semua perubahan di mode demo pada peramban ini dihapus dan data contoh dimuat ulang.', ok: 'Atur ulang', bahaya: true }).then(function (y) { if (y) { W.DEMO.atulUlang(); location.reload(); } }); };
    },
    gambarMenu: function () {
      var nav = D.getElementById('sb-nav'), bawah = D.getElementById('bawah-nav'); if (!nav || !Sesi.boot) return;
      var aktif = (MR.Router.sekarang || {}).id;
      nav.innerHTML = GRUP.map(function (g) { var it = g[1].filter(App.boleh); if (!it.length) return ''; return '<div class="sb-grup"><span>' + g[0] + '</span></div>' + it.map(function (id) { return '<a class="sb-item' + (id === aktif ? ' aktif' : '') + '" href="#/' + id + '" data-menu="' + id + '" title="' + e(MENU[id][0]) + '">' + I(MENU[id][1]) + '<span class="sb-lbl">' + e(MENU[id][0]) + '</span><span class="lencana sembunyi" data-lencana="' + id + '"></span></a>'; }).join(''); }).join('');
      bawah.innerHTML = (BAWAH[Sesi.me.peran] || BAWAH.viewer).filter(App.boleh).map(function (id) { return '<a href="#/' + id + '" data-menu="' + id + '" class="' + (id === aktif ? 'aktif' : '') + '">' + I(MENU[id][1]) + '<span>' + e(PENDEK[id] || MENU[id][0]) + '</span></a>'; }).join('');
    },
    perbaruiLencana: function () {
      var b = Sesi.boot || {}, bg = b.badge || {}, set = function (id, n, abu) { var el = D.querySelector('[data-lencana="' + id + '"]'); if (!el) return; el.textContent = n > 99 ? '99+' : n; el.classList.toggle('sembunyi', !n); el.classList.toggle('abu', !!abu); };
      set('kesiapan', bg.kurang); set('validasi', bg.penting); set('opname', bg.opname);
      var t = D.getElementById('titik-notif'); if (t) t.classList.toggle('sembunyi', !bg.perhatian);
      var ks = D.getElementById('kaki-status'), km = D.getElementById('kaki-mode');
      if (ks) ks.textContent = 'Monitoring Raw Material PBVM v' + CC_VERSI() + ' · Sinkron terakhir ' + F.relatif(b.sinkron && b.sinkron.waktu);
      if (km) km.textContent = (b.setting && b.setting.mode === 'golive' ? 'Go-live' : 'Mode Trial') + (W.DEMO_AKTIF ? ' · Demo' : '');
    },
    /* Pil status untuk kepala halaman */
    pilStatus: function () {
      var b = Sesi.boot || {}, bg = b.badge || {}, sj = b.sinkron;
      return '<button type="button" class="pil ' + (bg.kurang ? 'bahaya' : 'ok') + '" data-ke="kesiapan">' + I(bg.kurang ? 'circle-x' : 'circle-check', 'kecil') + 'Material kurang ' + (bg.kurang || 0) + '</button>' +
        '<button type="button" class="pil ' + (bg.penting ? 'bahaya' : 'ok') + '" data-ke="validasi">' + I(bg.penting ? 'circle-alert' : 'circle-check', 'kecil') + 'Masalah penting ' + (bg.penting || 0) + '</button>' +
        '<button type="button" class="pil ' + (sj && sj.status === 'berhasil' ? 'ok' : 'warn') + '" data-ke="koneksi">' + I('refresh-cw', 'kecil') + 'Sinkron ' + F.relatif(sj && sj.waktu) + '</button>' +
        '<span class="pil ' + (b.setting && b.setting.mode === 'golive' ? 'info' : 'merek') + '"><span class="titik"></span>' + (b.setting && b.setting.mode === 'golive' ? 'Go-live' : 'Mode Trial') + '</span>';
    },
    gantiTema: function () { App.aturTema(D.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap'); },
    aturTema: function (mode) {
      var g = mode === 'gelap' ? 'gelap' : ''; if (g) D.documentElement.dataset.tema = g; else delete D.documentElement.dataset.tema; MR.Pref.simpan('tema', g);
      var btn = D.querySelector('.topbar [data-tema]'); if (btn) btn.innerHTML = I(g ? 'sun' : 'moon');
      var c = MR.Router._ctx; if (c) c._ulang.forEach(function (fn) { try { fn(); } catch (x) { } });
    },
    /* ---------- Menu tarik ---------- */
    tarik: function (anchor, html, saatPasang) {
      MR.tutupTarik(); var r = anchor.getBoundingClientRect(), el = D.createElement('div'); el.className = 'tarik'; el.innerHTML = html; D.body.appendChild(el);
      var w = el.offsetWidth; el.style.top = (r.bottom + 6) + 'px'; el.style.left = Math.max(8, Math.min(W.innerWidth - w - 8, r.right - w)) + 'px';
      App._tarik = el; if (saatPasang) saatPasang(el);
      setTimeout(function () { D.addEventListener('pointerdown', App._luarTarik); }, 0);
      return el;
    },
    _luarTarik: function (ev) { if (App._tarik && !App._tarik.contains(ev.target)) MR.tutupTarik(); },
    menuAkun: function (btn) {
      var me = Sesi.me || {}, ani = D.documentElement.dataset.animasi || 'normal';
      App.tarik(btn, '<div class="kepala-t"><b>' + e(me.nama) + '</b><span>' + e(me.username) + (me.email ? ' · ' + e(me.email) : '') + '</span></div>' +
        '<button type="button" data-x="pin">' + I('key-round') + 'Ganti PIN</button>' +
        '<button type="button" data-x="gerak">' + I('sparkles') + 'Mode gerak: ' + ({ normal: 'Normal', kurang: 'Kurang', mati: 'Mati' }[ani]) + '</button>' +
        (instal ? '<button type="button" data-x="instal">' + I('download') + 'Pasang aplikasi</button>' : '') +
        '<button type="button" data-x="keluar">' + I('log-out') + 'Keluar</button>', function (el) {
          el.onclick = function (ev) {
            var x = ev.target.closest('[data-x]'); if (!x) return; MR.tutupTarik();
            if (x.dataset.x === 'keluar') { API.panggil('auth.keluar', {}, { diam: true }).catch(function () { }); Sesi.hapus(); App.keLogin('Anda sudah keluar.'); }
            else if (x.dataset.x === 'pin') App.modalGantiPin();
            else if (x.dataset.x === 'gerak') { var urut = ['normal', 'kurang', 'mati'], n = urut[(urut.indexOf(ani) + 1) % 3]; D.documentElement.dataset.animasi = n; MR.Pref.simpan('animasi', n); UI.toast('Mode gerak: ' + n + '.', 'info'); }
            else if (x.dataset.x === 'instal' && instal) { instal.prompt(); instal = null; }
          };
        });
    },
    menuLonceng: function (btn) {
      var bg = (Sesi.boot || {}).badge || {}, b = Sesi.boot || {};
      var it = [['circle-x', bg.kurang + ' material kurang (7 hari)', 'kesiapan', bg.kurang], ['circle-alert', bg.penting + ' masalah data penting', 'validasi', bg.penting], ['mail', bg.belumKonf + ' pengeluaran belum terkonfirmasi email', 'kualitas', bg.belumKonf], ['clock', bg.irMenunggu + ' Item Request menunggu > 60 hari', 'ir?st=menunggu', bg.irMenunggu], ['clipboard-list', bg.tanpaRM + ' project tanpa RawMat', 'project', bg.tanpaRM], ['clipboard-check', bg.opname + ' sesi opname menunggu persetujuan', 'opname', bg.opname]].filter(function (x) { return x[3]; });
      App.tarik(btn, '<div class="kepala-t"><b>Perlu Perhatian</b><span>' + (it.length ? it.length + ' hal' : 'Tidak ada yang mendesak') + '</span></div>' + it.map(function (x) { return '<button type="button" data-ke="' + x[2] + '">' + I(x[0] === 'mail' ? 'send' : x[0]) + e(x[1]) + '</button>'; }).join('') + (b.masukTertinggal ? '<div class="banner warn" style="margin:6px;font-size:12.5px">' + I('triangle-alert') + '<span class="tumbuh">' + e(b.masukTertinggal.teks) + '</span></div>' : ''), function (el) { el.onclick = function (ev) { var x = ev.target.closest('[data-ke]'); if (x) { MR.tutupTarik(); MR.Router.ke(x.dataset.ke); } }; });
    },
    modalGantiPin: function () {
      var m = UI.modal({ judul: 'Ganti PIN', sempit: true, isi: '<form class="form" novalidate>' + [['pin_lama', 'PIN lama', 'current-password'], ['pin_baru', 'PIN baru (min. 6 digit)', 'new-password'], ['pin_ulang', 'Ulangi PIN baru', 'new-password']].map(function (x) { return '<div class="fld" data-k="' + x[0] + '"><label>' + x[1] + '</label><input class="inp" name="' + x[0] + '" type="password" inputmode="numeric" autocomplete="' + x[2] + '" maxlength="12"><span class="galat"></span></div>'; }).join('') + '</form>', kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn primer" data-ok>Simpan PIN</button>' });
      var f = m.el.querySelector('form'), btn = m.el.querySelector('[data-ok]');
      var kirim = function (ev) { if (ev) ev.preventDefault(); UI.kerja(btn, function () { return T('auth.gantiPin', { pin_lama: f.pin_lama.value, pin_baru: f.pin_baru.value, pin_ulang: f.pin_ulang.value }, { tanpaEpoch: true }); }, { form: f }).then(function (d) { Sesi.simpan(d.token, d.me); m.tutup(); UI.toast('PIN berhasil diganti.', 'ok'); }).catch(function () { }); };
      btn.onclick = kirim; f.onsubmit = kirim;
    },
    /* ---------- Cari global: saldo per gedung tanpa pindah halaman ---------- */
    pasangCari: function () {
      var inp = D.getElementById('cari-global'), wadah = D.getElementById('tb-cari'), hasil = null, fokus = -1;
      function tutup() { if (hasil) { hasil.remove(); hasil = null; } }
      function cari() {
        var q = inp.value.trim().toLowerCase(); tutup(); if (q.length < 1) return;
        var b = Sesi.boot || {}, sal = (b.saldo || []).filter(function (s) { return (s.nm + ' ' + s.kd + ' ' + s.al.join(' ') + ' ' + Object.keys(s.g).map(function (g) { return (s.g[g].arr || []).join(' '); }).join(' ')).toLowerCase().indexOf(q) > -1; }).slice(0, 8);
        var pr = ((b.ref || {}).project || []).filter(function (p) { return (p.nama + ' ' + p.id).toLowerCase().indexOf(q) > -1; }).slice(0, 4);
        hasil = D.createElement('div'); hasil.className = 'hasil-cari'; hasil.setAttribute('role', 'listbox');
        hasil.innerHTML = (sal.length ? '<div class="grp">Saldo material</div>' + sal.map(function (s, i) { return '<button type="button" class="hasil-item" data-i="' + i + '"><div class="nm">' + e(s.nm) + (s.kd ? ' <span class="redup mono">' + e(s.kd) + '</span>' : '') + '</div>' + (s.al.length ? '<div class="sub">Nama di jadwal: ' + e(s.al.join(', ')) + '</div>' : '') + '<div class="saldo-g">' + (Object.keys(s.g).length ? Object.keys(s.g).map(function (g) { var x = s.g[g]; return '<span>' + e(F.gL(g)) + ' <b>' + F.n(x.s) + '</b> ' + e(s.sat || '') + ' · ' + (x.asal === 'buku' ? 'buku stok' : 'Saldo Cepat') + '</span>'; }).join('') : '<span>Data stok belum ada</span>') + '</div></button>'; }).join('') : '') +
          (pr.length ? '<div class="grp">Project</div>' + pr.map(function (p) { return '<button type="button" class="hasil-item" data-p="' + e(p.id) + '"><div class="nm">' + e(p.nama) + '</div><div class="sub">' + e(F.gL(p.g)) + ' · ' + e(p.st) + '</div></button>'; }).join('') : '') +
          (!sal.length && !pr.length ? '<div class="kosong" style="padding:20px">' + I('search') + '<span>Tidak ada material atau project untuk "' + e(inp.value) + '"</span></div>' : '');
        wadah.appendChild(hasil); fokus = -1;
        hasil.onclick = function (ev) { var x = ev.target.closest('.hasil-item'); if (!x) return; if (x.dataset.p) MR.Router.ke('project/' + x.dataset.p); else MR.Router.ke('saldo?q=' + encodeURIComponent(sal[+x.dataset.i].kd || sal[+x.dataset.i].nm)); inp.value = ''; tutup(); inp.blur(); };
      }
      inp.addEventListener('input', U.debounce(cari, 60));
      inp.addEventListener('focus', function () { if (inp.value) cari(); });
      inp.addEventListener('keydown', function (ev) {
        if (!hasil) return; var it = hasil.querySelectorAll('.hasil-item');
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); fokus = Math.max(0, Math.min(it.length - 1, fokus + (ev.key === 'ArrowDown' ? 1 : -1))); it.forEach(function (x, i) { x.classList.toggle('fokus', i === fokus); }); }
        else if (ev.key === 'Enter' && it[Math.max(0, fokus)]) { ev.preventDefault(); it[Math.max(0, fokus)].click(); }
        else if (ev.key === 'Escape') { tutup(); inp.blur(); }
      });
      D.addEventListener('pointerdown', function (ev) { if (hasil && !wadah.contains(ev.target)) tutup(); });
      wadah.onclick = function () { inp.focus(); };
    },
    /* ---------- Setelah masuk: prefetch, sinkron otomatis, polling ---------- */
    setelahMasuk: function () {
      var b = Sesi.boot || {}, peran = (Sesi.me || {}).peran;
      var utama = (BAWAH[peran] || BAWAH.viewer).concat(['transaksi', 'validasi', 'project']).filter(App.boleh).slice(0, 5);
      Data.prefetch(utama.reduce(function (a, id) { var d = MR.Router.def(id); return d && d.muat ? a.concat(d.muat({})) : a; }, []));
      var sj = b.sinkron, interval = ((b.setting || {}).interval_sinkron || 30) * 60000;
      if (!W.DEMO_AKTIF && UIX.bolehTulis() && b.setting && b.setting.mode === 'trial' && (!sj || Date.now() - (sj.ms || 0) > interval)) {
        setTimeout(function () { API.panggil('sinkron.jalankan', {}, { diam: true }).then(function (r) { if (r.laporan.some(function (l) { return l.baru || l.berubah || l.hilang || l.kembali; })) { UI.toast('Sinkron otomatis selesai: data diperbarui.', 'ok'); App.segarBoot(); MR.Router.segarkanDiam(); } else App.segarBoot(); }).catch(function () { }); }, 1500);
      }
    },
    segarBoot: function () { return API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b) !== hashData(Sesi.boot)) App.terapkanBoot(b); return b; }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); }); },
    mulai: function () {
      var t = MR.Pref.ambil('tema', ''); if (t) D.documentElement.dataset.tema = t;
      D.documentElement.dataset.animasi = MR.Pref.ambil('animasi', 'normal');
      MR.Router.awal = 'dashboard';
      MR.Router.penjaga = function (r) { if (!Sesi.token) { App.keLogin(); return true; } if (!aplikasi) return true; if (MENU[r.id] && !App.boleh(r.id)) { MR.Router.ke('dashboard', true); return true; } return false; };
      MR.Router.saatAktif = function (r) { var id = r.id === 'project' && r.arg.length ? 'project' : r.id; MR.Shell.aktifkan(id); D.title = ((MENU[id] || [])[0] || 'PBVM') + ' — Monitoring Raw Material PBVM'; };
      MR.tutupTarik = function () { if (App._tarik) { App._tarik.remove(); App._tarik = null; D.removeEventListener('pointerdown', App._luarTarik); return true; } return false; };
      MR.palet = function () { var i = D.getElementById('cari-global'); if (i) { i.focus(); i.select(); } };
      D.addEventListener('click', function (ev) { var k = ev.target.closest('[data-ke]'); if (k && !ev.target.closest('.tarik')) { ev.preventDefault(); MR.Router.ke(k.dataset.ke); } });
      W.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); instal = ev; });
      // prefetch niat: kursor/jari mendekat ke menu
      var niat = {};
      ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) { D.addEventListener(ev, function (x) { var a = x.target.closest && x.target.closest('a[href^="#/"]'); if (!a || !Sesi.token) return; var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = MR.Router.def(id); if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return; niat[id] = Date.now(); Data.prefetch(d.muat({}), true); }, { passive: true }); });
      // polling adaptif: ≤ 1 panggilan/menit, hanya saat tab terlihat
      var aktifPada = Date.now(), terakhir = Date.now();
      ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { W.addEventListener(ev, function () { aktifPada = Date.now(); }, { passive: true }); });
      setInterval(function () { if (!Sesi.token || !aplikasi || D.visibilityState !== 'visible') return; var jarak = Date.now() - aktifPada > 120000 ? 180000 : 60000; if (Date.now() - terakhir < jarak) return; terakhir = Date.now(); App.segarBoot(); }, 15000);
      MR.mulai({ sw: !W.DEMO_ARTIFACT, siapkan: App.siapkan });
    },
    siapkan: function () {
      var siap = W.DEMO_AKTIF ? W.DEMO.siapkan() : Promise.resolve();
      return siap.then(function () {
        if (!Sesi.pulihkan()) { App.keLogin(); return; }
        var lama = Sesi.bootTersimpan();
        if (lama && !lama.wajibGantiPin) {
          Sesi.terapkanBoot(lama); Data.pulihkanSesi(); App.masukAplikasi();
          App.segarBoot(); return;
        }
        MR.Layar.tampil('Monitoring Raw Material PBVM', 'Menyiapkan data…');
        return API.panggil('auth.boot', {}).then(function (b) { if (b.wajibGantiPin) return App.wajibGantiPin(); App.terapkanBoot(b); App.masukAplikasi(); }, function (er) { if (er.code !== 'AUTH_REQUIRED') { Sesi.hapus(); App.keLogin(er.message); } });
      });
    }
  };
  function CC_VERSI() { return (Sesi.boot && Sesi.boot.versi) || API.versiServer || '2.2.0'; }
  D.addEventListener('DOMContentLoaded', function () { (W.DEMO_SIAPKAN || Promise.resolve()).then(App.mulai); });
})(window, document);
