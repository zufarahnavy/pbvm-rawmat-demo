/* =====================================================================
 * Monitoring Raw Material PBVM v2 — LOGIKA AKSI (registry REST)
 * Identik di backend/Logika_4_Aksi.gs dan js/logika-aksi.js
 * Setiap aksi: { roles, tulis, publik, fn(ctx, payload) }. RBAC dicek di CC.handle.
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};

CC.MENU = [
  { id: 'dashboard', grup: 'AREA KERJA', roles: CC.SEMUA }, { id: 'kesiapan', grup: 'AREA KERJA', roles: CC.SEMUA },
  { id: 'transaksi', grup: 'AREA KERJA', roles: CC.SEMUA }, { id: 'input', grup: 'AREA KERJA', roles: CC.PENULIS },
  { id: 'validasi', grup: 'AREA KERJA', roles: CC.SEMUA }, { id: 'kualitas', grup: 'AREA KERJA', roles: CC.SEMUA },
  { id: 'jadwal', grup: 'JADWAL & PROJECT', roles: CC.SEMUA }, { id: 'project', grup: 'JADWAL & PROJECT', roles: CC.SEMUA },
  { id: 'stoklokasi', grup: 'MATERIAL & PENGADAAN', roles: CC.SEMUA }, { id: 'material', grup: 'MATERIAL & PENGADAAN', roles: CC.SEMUA },
  { id: 'saldo', grup: 'MATERIAL & PENGADAAN', roles: CC.SEMUA }, { id: 'opname', grup: 'MATERIAL & PENGADAAN', roles: CC.SEMUA },
  { id: 'ir', grup: 'MATERIAL & PENGADAAN', roles: CC.SEMUA }, { id: 'medium', grup: 'MATERIAL & PENGADAAN', roles: CC.SEMUA },
  { id: 'koneksi', grup: 'SINKRONISASI & RIWAYAT', roles: CC.SEMUA }, { id: 'riwayat', grup: 'SINKRONISASI & RIWAYAT', roles: CC.SEMUA },
  { id: 'master', grup: 'ADMINISTRATOR', roles: CC.ADMIN }, { id: 'pengaturan', grup: 'ADMINISTRATOR', roles: CC.ADMIN }
];

/* ---------------- Helper umum ---------------- */
CC.h = {
  M: function () { return CC.model.ambil(); },
  sinkron: function () { return CC.u.json(CC.env.prop('SINKRON_TERAKHIR'), null); },
  gLabel: function (M, kode) { return (M.gMap[kode] || {}).label || kode || '—'; },
  pNama: function (M, id) { return (M.pMap[id] || {}).nama || id || ''; },
  dikelola: function (M) { return M.gedung.filter(function (g) { return g.kategori === 'dikelola'; }); },
  tertaut: function (t) { return t.st === 'pasti' || t.st === 'dikonfirmasi'; },
  keluarRM: function (t) { return t.j === 'keluar' && t.kat === 'RM' && !t.hil && t.sts !== 'diabaikan' && !t.batal; },
  ringkasTrx: function (t) {
    return { k: t.k, sb: t.sb, j: t.j, kat: t.kat, tg: t.tg, tgT: t.tgT, kd: t.kd, nm: t.nm, q: t.q, sat: t.satB || t.sat, g: t.g, gt: t.gt || '', lok: t.lok, rak: t.rak, gin: t.gin, lot: t.lot, ket: t.ket, pid: t.pid, po: t.po, st: t.st, kef: t.kef, sts: t.sts || '', hil: !!t.hil, batal: !!t.batal, ms: (t.msTerbuka || []).map(function (m) { return m[0]; }), lv: t.lvMax || '', kor: Object.keys(t.kor || {}).filter(function (f) { return f !== '_status'; }), sar: t.saran ? [t.saran.pid, t.saran.po || '', t.saran.dasar] : null, tuj: t.saranTujuan && !t.tujuanDiputuskan ? t.saranTujuan : '', km: t.kembar ? (t.kembar.lintas ? 'L' : 'K') : '', no: t.no, ke: t.ke };
  },
  jendelaTahap: function (M, pid, dari, sampai) { return M.tahap.filter(function (t) { return (!pid || t.pid === pid) && t.tg >= dari && t.tg <= sampai && t.tahap !== 'KEGIATAN'; }); },
  statusTerburuk: function (daftar) { var urut = ['kurang', 'kurang_gedung', 'belum_ada', 'pas', 'siap']; for (var i = 0; i < urut.length; i++) if (daftar.indexOf(urut[i]) > -1) return urut[i]; return ''; },
  badge: function (M) {
    var kes = CC.model.kesiapan(M, { acuan: CC.tanggalAcuan(M.S, {}), hari: +M.S.jendela_dashboard || 7 });
    var kurang = kes.baris.filter(function (r) { return r.status === 'kurang' || r.status === 'kurang_gedung'; }).length;
    var penting = M.trx.filter(function (t) { return t.lvMax === 'penting'; }).length;
    var belumKonf = M.trx.filter(function (t) { return CC.h.keluarRM(t) && t.sb === 'S' && t.kef === 'belum'; }).length;
    var irMenunggu = M.ir.filter(function (r) { return r.menunggu; }).length;
    var tanpaRM = M.project.filter(function (p) { return p.status !== 'selesai' && !p.nKeb; }).length;
    var opn = CC.env.db.all('Opname_Sesi').filter(function (s) { return s.status === 'diajukan'; }).length;
    return { kurang: kurang, penting: penting, perhatian: belumKonf + irMenunggu + tanpaRM, belumKonf: belumKonf, irMenunggu: irMenunggu, tanpaRM: tanpaRM, opname: opn };
  },
  persenTaut: function (M) { var k = M.trx.filter(CC.h.keluarRM), t = k.filter(CC.h.tertaut).length; return { tertaut: t, total: k.length, persen: k.length ? Math.round(t * 1000 / k.length) / 10 : 0 }; },
  angkaWajib: function (v, label, f, k, boleh0) { var n = CC.u.angka(v); if (n === null || n < 0 || (!boleh0 && n === 0)) { f[k] = label + ' harus angka' + (boleh0 ? ' ≥ 0' : ' > 0') + '.'; return null; } return n; },
  gedungKode: function (M, v) { var x = CC.u.t(v); if (!x) return ''; if (M.gMap[x]) return x; var byLabel = M.gedung.filter(function (g) { return CC.u.low(g.label) === CC.u.low(x); })[0]; return byLabel ? byLabel.kode : (CC.lokasi.gedungDariTeks(x) || ''); }
};

/* ===================================================================== */
/* A. AUTENTIKASI                                                         */
/* ===================================================================== */
CC.aksi('ping', { publik: true, fn: function () { return { versi: CC.VERSI, waktu: CC.sekarang() }; } });

CC.aksi('auth.login', {
  publik: true, tulis: true,
  fn: function (ctx, p) {
    var S = CC.setting(), maks = +S.pin_maks_gagal || 5, menit = +S.pin_kunci_menit || 15, idLogin = CC.u.low(p.id), db = CC.env.db;
    var SALAH = 'Email/username atau PIN salah.';
    if (!idLogin || !p.pin) return CC.SIMPAN_TAPI_GAGAL('AUTH', 'Isi email/username dan PIN.');
    var u = CC.cariPengguna(idLogin), kCache = 'lgf_' + CC.u.hash(idLogin);
    function catat(aksi) { CC.riwayat({ pelaku: u ? u.username : idLogin }, aksi, 'Pengguna', u ? u.username : idLogin, '', '', ''); }
    if (!u || !CC.u.bool(u.aktif) || !u.pin_hash) {
      var n = (+CC.env.cacheGet(kCache) || 0) + 1; CC.env.cachePut(kCache, String(n), menit * 60);
      catat('login_gagal');
      if (n >= maks) return CC.SIMPAN_TAPI_GAGAL('LOCKED', 'Akun terkunci sementara. Coba lagi dalam ' + menit + ' menit.', { menit: menit });
      return CC.SIMPAN_TAPI_GAGAL('AUTH', SALAH);
    }
    var kunciS = +u.terkunci_sampai || 0;
    if (kunciS > Date.now()) { catat('login_ditolak_terkunci'); return CC.SIMPAN_TAPI_GAGAL('LOCKED', 'Akun terkunci sementara. Coba lagi dalam ' + Math.ceil((kunciS - Date.now()) / 60000) + ' menit.', { menit: Math.ceil((kunciS - Date.now()) / 60000) }); }
    if (!CC.auth.sama(CC.auth.hashPin(String(p.pin), u.salt), u.pin_hash)) {
      var g = (+u.gagal_berturut || 0) + 1;
      if (g >= maks) { db.update('Pengguna', u.username, { gagal_berturut: 0, terkunci_sampai: String(Date.now() + menit * 60000) }); catat('akun_terkunci'); return CC.SIMPAN_TAPI_GAGAL('LOCKED', 'Akun terkunci sementara. Coba lagi dalam ' + menit + ' menit.', { menit: menit }); }
      db.update('Pengguna', u.username, { gagal_berturut: g }); catat('login_gagal');
      return CC.SIMPAN_TAPI_GAGAL('AUTH', SALAH);
    }
    db.update('Pengguna', u.username, { gagal_berturut: 0, terkunci_sampai: '', login_terakhir: CC.sekarang() });
    catat('login');
    return { token: CC.auth.buatToken(u, +S.sesi_jam || 8), me: CC.publikPengguna(u) };
  }
});

CC.aksi('auth.boot', {
  roles: CC.SEMUA, bolehSaatGantiPin: true,
  fn: function (ctx) {
    var me = ctx.user;
    if (me.wajib_ganti_pin) return { me: me, menu: [], wajibGantiPin: true };
    var M = CC.h.M(), S = M.S;
    var menu = CC.MENU.filter(function (m) { return m.roles.indexOf(me.peran) > -1; }).map(function (m) { return m.id; });
    return {
      me: me, menu: menu, versi: CC.VERSI,
      setting: { mode: S.mode, input_aplikasi: S.input_aplikasi, tanggal_acuan: S.tanggal_acuan, hariIni: M.hariIni, interval_sinkron: +S.interval_sinkron || 30, jendela: +S.jendela_dashboard || 7, wa_supervisor: S.wa_supervisor, nama_instansi: S.nama_instansi, aturan_alokasi: S.aturan_alokasi, tahun: S.tahun_data, jarak: M.jarakBawaan, template: M.templateBawaan },
      namaJadwal: CC.u.unik(M.keb.map(function (k) { return k.nama; }).concat(db0().all('Project_Template').map(function (t) { return t.nama_di_jadwal; }))).sort(),
      ref: {
        medium: db0().all('Medium_Master').filter(function (m) { return CC.u.bool(m.aktif); }).map(function (m) { return { kode: m.id, nama: m.kode_bets + ' · ' + m.nama }; }),
        gedung: M.gedung.map(function (g) { return { kode: g.kode, label: g.label, kategori: g.kategori }; }),
        material: Object.keys(M.material).map(function (k) { var m = M.material[k]; return { kd: k, nm: m.nama, sat: m.satuan, kat: m.kategori, aktif: m.aktif }; }).sort(function (a, b) { return (a.nm || '').localeCompare(b.nm || ''); }),
        project: M.project.map(function (p) { return { id: p.id, nama: p.nama, g: p.gedung, st: p.status, sb: p.sumber, mulai: p.mulaiHitung, selesai: p.selesaiHitung }; }),
        po: CC.u.unik(M.tahap.filter(function (t) { return t.po; }).map(function (t) { return t.pid + '|' + t.po; })).map(function (x) { var i = x.indexOf('|'); return [x.slice(0, i), x.slice(i + 1)]; })
      },
      badge: CC.h.badge(M), saldo: CC.model.saldoRingkas(M),
      sinkron: CC.h.sinkron(), terakhir: M.terakhir, masukTertinggal: M.masukTertinggal
    };
  }
});

function db0() { return CC.env.db; }
CC.aksi('auth.gantiPin', {
  roles: CC.SEMUA, tulis: true, bolehSaatGantiPin: true,
  fn: function (ctx, p) {
    var u = CC.env.db.get('Pengguna', ctx.user.username), f = {};
    if (!CC.auth.sama(CC.auth.hashPin(String(p.pin_lama || ''), u.salt), u.pin_hash)) f.pin_lama = 'PIN lama tidak cocok.';
    if (!CC.auth.validasiPin(p.pin_baru)) f.pin_baru = 'PIN baru minimal 6 digit angka.';
    else if (/^(\d)\1+$/.test(p.pin_baru) || '01234567890123456789'.indexOf(p.pin_baru) > -1 || '98765432109876543210'.indexOf(p.pin_baru) > -1) f.pin_baru = 'PIN terlalu mudah ditebak (angka berurutan/sama).';
    else if (p.pin_baru === p.pin_lama) f.pin_baru = 'PIN baru harus berbeda dari PIN lama.';
    if (p.pin_ulang !== undefined && p.pin_ulang !== p.pin_baru) f.pin_ulang = 'Ulangi PIN baru dengan sama.';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
    var salt = CC.env.uuid();
    CC.env.db.update('Pengguna', u.username, { salt: salt, pin_hash: CC.auth.hashPin(String(p.pin_baru), salt), wajib_ganti_pin: 'FALSE', gagal_berturut: 0 });
    CC.riwayat(ctx, 'ganti_pin', 'Pengguna', u.username, '', '', '');
    var u2 = CC.env.db.get('Pengguna', u.username);
    return { token: CC.auth.buatToken(u2, +CC.setting().sesi_jam || 8), me: CC.publikPengguna(u2) };
  }
});

CC.aksi('auth.keluar', { roles: CC.SEMUA, bolehSaatGantiPin: true, fn: function () { return { ok: true }; } });

/* ===================================================================== */
/* B. BACA — PEMANTAUAN                                                   */
/* ===================================================================== */
CC.aksi('dash.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, acuan = CC.tanggalAcuan(M.S, p), g = p.gedung || '', pr = p.projects || [];
    var hariD = +M.S.jendela_dashboard || 7;
    var k7 = CC.model.kesiapan(M, { gedung: g, projects: pr, acuan: acuan, hari: hariD, selesai: p.selesai });
    var dist = { siap: 0, pas: 0, kurang: 0, kurang_gedung: 0, belum_ada: 0 }; k7.baris.forEach(function (r) { dist[r.status]++; });
    var kurangPerG = {}; k7.baris.forEach(function (r) { if (r.status === 'kurang' || r.status === 'kurang_gedung') kurangPerG[r.g] = (kurangPerG[r.g] || 0) + 1; });
    var kvs = {};
    [7, 14, 30].forEach(function (h) {
      var kk = h === hariD ? k7 : CC.model.kesiapan(M, { gedung: g, projects: pr, acuan: acuan, hari: h, selesai: p.selesai });
      kvs[h] = kk.baris.slice().sort(function (a, b) { return b.Bsel - a.Bsel; }).slice(0, 10).map(function (r) { return { nama: r.nama, kd: r.kd, erp: r.namaErp, g: r.g, S: r.S, B: r.Bsel, status: r.status, sat: r.sat }; });
    });
    var akhir7 = u.tambahHari(acuan, 6);
    var projAktif = M.project.filter(function (x) { return x.status !== 'selesai' && (!g || x.gedung === g) && (!pr.length || pr.indexOf(x.id) > -1); });
    var berjalan = projAktif.filter(function (x) { return x.mulaiHitung && x.mulaiHitung <= akhir7 && x.selesaiHitung >= acuan; });
    // batch berjalan: PO yang R <= acuan+6 dan H >= acuan
    var poMap = {};
    M.tahap.forEach(function (t) { if (!t.po || t.tahap === 'KEGIATAN') return; if (g && t.g !== g) return; if (pr.length && pr.indexOf(t.pid) === -1) return; var p0 = M.pMap[t.pid]; if (!p0 || p0.status === 'selesai') return; var k = t.pid + '|' + t.po; var o = poMap[k] = poMap[k] || { pid: t.pid, po: t.po, kb: t.kb, g: t.g, tahap: [] }; o.tahap.push({ tg: t.tg, tahap: t.tahap }); });
    var statusMat = {}; k7.baris.forEach(function (r) { Object.keys(r.perP).forEach(function (pid) { (statusMat[pid] = statusMat[pid] || []).push(r.status); }); });
    var progres = Object.keys(poMap).map(function (k) { var o = poMap[k]; o.tahap.sort(function (a, b) { return a.tg < b.tg ? -1 : 1; }); o.mulai = o.tahap[0].tg; o.akhir = o.tahap[o.tahap.length - 1].tg; return o; })
      .filter(function (o) { return o.mulai <= akhir7 && o.akhir >= acuan; })
      .map(function (o) { var kini = o.tahap.filter(function (t) { return t.tg <= acuan; }).pop(); return { pid: o.pid, nama: CC.h.pNama(M, o.pid), po: o.po, g: o.g, kini: kini ? kini.tahap : '', depan: o.tahap.filter(function (t) { return t.tg >= acuan && t.tg <= akhir7; }), status: CC.h.statusTerburuk(statusMat[o.pid] || []) }; })
      .sort(function (a, b) { return (a.depan[0] || {}).tg < (b.depan[0] || {}).tg ? -1 : 1; });
    // Beban 7 hari
    var beban = [];
    for (var i = 0; i < 7; i++) {
      var d = u.tambahHari(acuan, i), st = [];
      k7.baris.forEach(function (r) { var kh = k7.kebHari[r.key] || {}; if (!kh[d]) return; if (r.status === 'belum_ada') st.push('belum_ada'); else if (r.habis && r.habis <= d) st.push('kurang'); else st.push(r.status === 'pas' ? 'pas' : 'siap'); });
      beban.push({ tg: d, nTahap: M.tahap.filter(function (t) { return t.tg === d && t.tahap !== 'KEGIATAN' && (!g || t.g === g); }).length, status: CC.h.statusTerburuk(st), agenda: M.agenda.filter(function (a) { return a.tg === d && (!g || a.g === g); }).slice(0, 6) });
    }
    // Perlu perhatian + tren 30 hari
    var b = CC.h.badge(M), tren = function (f) { var arr = []; for (var j = 29; j >= 0; j--) { var dd = u.tambahHari(M.hariIni, -j); arr.push(M.trx.filter(function (t) { return t.tg === dd && f(t); }).length); } return arr; };
    var tanpaRM = M.project.filter(function (x) { return x.status !== 'selesai' && !x.nKeb; }).map(function (x) { return { id: x.id, nama: x.nama, g: x.gedung }; });
    // Transaksi per bulan (12 bulan terakhir data)
    var bul = {}; M.trx.forEach(function (t) { if (!t.tg || t.hil || t.batal || t.sts === 'diabaikan' || t.kat !== 'RM') return; if (t.j !== 'masuk' && t.j !== 'keluar') return; var k = t.tg.slice(0, 7); var o = bul[k] = bul[k] || { bulan: k, masuk: 0, keluar: 0 }; o[t.j]++; });
    var bulanArr = Object.keys(bul).sort().slice(-12).map(function (k) { return bul[k]; });
    var taut = CC.h.persenTaut(M);
    var sesi = CC.env.db.all('Opname_Sesi').sort(function (a, b2) { return String(b2.dibuat_waktu).localeCompare(String(a.dibuat_waktu)); });
    return {
      acuan: acuan, hari: hariD,
      kpi: { kesiapan: k7.baris.length ? Math.round(dist.siap * 1000 / k7.baris.length) / 10 : null, nMaterial: k7.baris.length, kurang: dist.kurang + dist.kurang_gedung, kurangPerG: kurangPerG, project: berjalan.length, batch: progres.length, taut: taut },
      kvs: kvs, dist: dist,
      kurangList: k7.baris.filter(function (r) { return r.status === 'kurang' || r.status === 'kurang_gedung'; }).map(function (r) { return { nama: r.nama, g: r.g, S: r.S, B: r.Bsel, Bg: r.Bged, status: r.status, habis: r.habis || '', terkena: (r.terkena || []).map(function (t) { return t.pid; }), sat: r.sat }; }),
      gedung: M.gedung.map(function (x) { var rows = k7.baris.filter(function (r) { return r.g === x.kode; }); return { kode: x.kode, label: x.label, kategori: x.kategori, status: x.kategori === 'luar' ? 'luar' : (rows.length ? CC.h.statusTerburuk(rows.map(function (r) { return r.status; })) : 'kosong'), n: rows.length }; }).filter(function (x) { return x.kategori === 'dikelola' || x.kode === 'GD37'; }),
      beban: beban, progres: progres.slice(0, 12),
      perhatian: { belumKonf: b.belumKonf, irMenunggu: b.irMenunggu, tanpaRM: tanpaRM, trenKonf: tren(function (t) { return CC.h.keluarRM(t) && t.sb === 'S' && t.kef === 'belum'; }), trenKeluar: tren(function (t) { return CC.h.keluarRM(t); }) },
      kesegaran: { terakhir: M.terakhir, masukTertinggal: M.masukTertinggal, sinkron: CC.h.sinkron() },
      bulanan: bulanArr,
      medium: CC.h.medRingkas ? CC.h.medRingkas(M, acuan) : null,
      opname: { terakhir: sesi[0] ? { id: sesi[0].sesi_id, g: sesi[0].gedung, tg: sesi[0].tanggal_hitung, status: sesi[0].status } : null, menunggu: sesi.filter(function (s) { return s.status === 'diajukan'; }).length },
      agendaTerdekat: M.agenda.filter(function (a) { return a.tg >= acuan && (!g || a.g === g); }).sort(function (a, b2) { return a.tg < b2.tg ? -1 : 1; }).slice(0, 8)
    };
  }
});

CC.aksi('kesiapan.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), acuan = CC.tanggalAcuan(M.S, p), hari = Math.min(34, Math.max(7, +p.hari || 14));
    var o = { gedung: p.gedung || '', projects: p.gabungan === false ? (p.projects || []) : [], acuan: acuan, hari: hari, selesai: p.selesai };
    var k = CC.model.kesiapan(M, o);
    var baris = k.baris.map(function (r) {
      return { key: r.key, g: r.g, kd: r.kd, nama: r.nama, namaErp: r.namaErp, sat: r.sat, S: r.S, asal: r.asal, stokTgl: r.stokTgl, Bsel: r.Bsel, Bged: r.Bged, sel: r.sel, selG: r.selG, status: r.status, habis: r.habis || '', terkena: (r.terkena || []).map(function (t) { return t.pid; }), perP: r.perP, proyeksi: CC.model.proyeksi(M, o, r, k.kebHari) };
    });
    return { acuan: acuan, hari: hari, baris: baris, masukTertinggal: M.masukTertinggal, aturan: 'Bila stok tidak cukup untuk beberapa project di satu gedung, stok dialokasikan menurut urutan tanggal kebutuhan; bila tanggalnya sama, project dengan tanggal mulai lebih awal didahulukan.' };
  }
});

CC.aksi('project.list', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), acuan = CC.tanggalAcuan(M.S, p), perG = {};
    M.project.forEach(function (x) { if (x.status !== 'selesai' && x.gedung) perG[x.gedung] = (perG[x.gedung] || 0) + 1; });
    return M.project.map(function (x) {
      var po = {}; M.tahap.forEach(function (t) { if (t.pid === x.id && t.po && t.tahap !== 'KEGIATAN') { var o = po[t.po] = po[t.po] || { akhir: '' }; if (t.tg > o.akhir) o.akhir = t.tg; } });
      var nPO = Object.keys(po).length, selesaiPO = Object.keys(po).filter(function (k) { return po[k].akhir < acuan; }).length;
      return { id: x.id, nama: x.nama, g: x.gedung, gl: CC.h.gLabel(M, x.gedung), status: x.status, sumber: x.sumber, tab: x.tab, mulai: x.mulaiHitung, selesai: x.selesaiHitung, nPO: nPO, progres: nPO ? Math.round(selesaiPO * 100 / nPO) : 0, nKeb: x.nKeb, qKeb: CC.u.bulat(M.keb.reduce(function (a, k) { return k.pid === x.id ? a + k.q : a; }, 0)), bersama: x.gedung && perG[x.gedung] > 1 && x.status !== 'selesai', target: x.target_qty ? x.target_qty + ' ' + (x.target_satuan || '') : '', ditutup: x.ditutup, alasan: x.alasan_tutup };
    }).sort(function (a, b) { return (a.status === 'selesai') - (b.status === 'selesai') || (a.mulai || '9').localeCompare(b.mulai || '9'); });
  }
});

CC.aksi('project.detail', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, x = M.pMap[p.id]; if (!x) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
    var acuan = CC.tanggalAcuan(M.S, p), hari = Math.min(60, Math.max(7, +p.hari || 30));
    var k = CC.model.kesiapan(M, { gedung: x.gedung, projects: [x.id], acuan: acuan, hari: hari, selesai: true });
    var persiapan = k.baris.filter(function (r) { return r.perP[x.id]; }).map(function (r) {
      var lain = 0; Object.keys(r.perP).forEach(function (pid) { if (pid !== x.id) lain += r.perP[pid]; });
      return { nama: r.nama, kd: r.kd, namaErp: r.namaErp, sat: r.sat, ini: u.bulat(r.perP[x.id]), lain: u.bulat(lain), S: r.S, asal: r.asal, status: r.status, habis: r.habis || '', terkena: (r.terkena || []).map(function (t) { return t.pid; }) };
    });
    var dist = { siap: 0, pas: 0, kurang: 0, kurang_gedung: 0, belum_ada: 0 }; persiapan.forEach(function (r) { dist[r.status]++; });
    // grid kebutuhan project ini per tanggal (seluruh periode project)
    var keb = M.keb.filter(function (kk) { return kk.pid === x.id; }), tgl = u.unik(keb.map(function (kk) { return kk.tg; })).sort();
    var grid = {}; keb.forEach(function (kk) { var r = grid[kk.nama] = grid[kk.nama] || {}; r[kk.tg] = u.bulat((r[kk.tg] || 0) + kk.q); });
    var gridArr = Object.keys(grid).sort().map(function (n) { var tot = 0; Object.keys(grid[n]).forEach(function (d) { tot += grid[n][d]; }); return { nama: n, total: u.bulat(tot), hari: grid[n] }; });
    var po = {}; M.tahap.filter(function (t) { return t.pid === x.id; }).forEach(function (t) { var o = po[t.po || t.teks] = po[t.po || t.teks] || { po: t.po, kb: t.kb, jalur: t.jalur, kegiatan: t.tahap === 'KEGIATAN', tahap: [] }; o.tahap.push({ tg: t.tg, tahap: t.tahap }); });
    var poArr = Object.keys(po).map(function (kk) { var o = po[kk]; o.tahap.sort(function (a, b) { return a.tg < b.tg ? -1 : 1; }); return o; });
    var trx = M.trx.filter(function (t) { return t.pid === x.id && !t.hil; }).map(CC.h.ringkasTrx);
    var masukG = M.trx.filter(function (t) { return t.j === 'masuk' && t.g === x.gedung && !t.hil && t.tg >= u.tambahHari(acuan, -60); }).slice(-40).map(CC.h.ringkasTrx);
    var rw = CC.env.db.all('Riwayat').filter(function (r) { return r.entitas_id === x.id || String(r.sesudah).indexOf('"' + x.id + '"') > -1; }).slice(-60).reverse();
    var bersama = M.project.filter(function (y) { return y.id !== x.id && y.gedung && y.gedung === x.gedung && y.status !== 'selesai'; }).map(function (y) { return { id: y.id, nama: y.nama }; });
    var db = CC.env.db;
    // saldo rawmat untuk material project ini
    var saldo = u.unik(keb.map(function (kk) { return kk.kd + '|' + kk.nama; })).map(function (s) { var i = s.indexOf('|'), kd = s.slice(0, i), nm = s.slice(i + 1); var st = CC.model.stok(M, x.gedung, kd, nm, acuan); var a = kd ? M.awal[x.gedung + '|' + kd] : null; return { nama: nm, kd: kd, S: st.s, asal: st.asal, tgl: st.tgl, rinci: a ? a.rinci : [] }; });
    return {
      info: { id: x.id, nama: x.nama, g: x.gedung, gl: CC.h.gLabel(M, x.gedung), status: x.status, sumber: x.sumber, tab: x.tab, mulai: x.mulaiHitung, selesai: x.selesaiHitung, target_qty: x.target_qty, target_satuan: x.target_satuan, target_catatan: x.target_catatan, catatan: x.catatan, ditutup: x.ditutup, alasan_tutup: x.alasan_tutup, jarak: x.jarak || M.jarakBawaan, nPO: poArr.filter(function (o) { return !o.kegiatan; }).length },
      acuan: acuan, hari: hari, bersama: bersama, dist: dist, persiapan: persiapan, grid: { tanggal: tgl, baris: gridArr }, po: poArr, kebPO: keb.map(function (kk) { return [kk.po, kk.tg, kk.nama, kk.q]; }), trx: trx, masukGedung: masukG, saldo: saldo,
      agenda: M.agenda.filter(function (a) { return a.tg >= acuan && (a.g === x.gedung || poArr.some(function (o) { return o.kb && a.kb && u.low(o.kb) === u.low(a.kb); })); }).slice(0, 10),
      riwayat: rw.map(function (r) { return { waktu: r.waktu, user: r.username, aksi: r.aksi, alasan: r.alasan, sesudah: r.sesudah }; }),
      batch: db.all('Project_Batch').filter(function (b) { return b.project_id === x.id && u.bool(b.aktif); }).map(function (b) { return { id: b.id, po_label: b.po_label, kode_batch: b.kode_batch, jalur: b.jalur, tanggal_r: b.tanggal_r, medium_tipe: b.medium_tipe, medium_bets: b.medium_bets, status: b.status || 'rencana', target: b.target === '' || b.target === undefined ? '' : u.num(b.target), tanggal: CC.model.tglTahap(b, x.jarak || M.jarakBawaan) || {} }; }),
      template: db.all('Project_Template').filter(function (t) { return t.project_id === x.id && u.bool(t.aktif); }).map(function (t) { return { nama_di_jadwal: t.nama_di_jadwal, tahap: t.tahap, jumlah: u.num(t.jumlah) }; }),
      masalahJadwal: M.masalahJadwal.filter(function (m) { return m.pid === x.id; }),
      ir: M.ir.filter(function (r) { return r.pid === x.id; }).map(function (r) { return { id: r.id, nomor_ir: r.nomor_ir, nama: r.nama, status: r.status, submit: r.submit, terima: r.terima, ms: r.ms, menunggu: r.menunggu, umur: r.umur }; })
    };
  }
});

CC.aksi('jadwal.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    /* Semua project sekaligus: pilihan project, gedung, dan periode diolah di browser tanpa panggilan baru. */
    var M = CC.h.M(), u = CC.u, acuan = CC.tanggalAcuan(M.S, p);
    var perP = {};
    M.tahap.forEach(function (t) {
      if (t.tahap === 'KEGIATAN') return;
      var pr = perP[t.pid] = perP[t.pid] || {}, k = t.po || t.teks;
      var o = pr[k] = pr[k] || { label: t.po || t.teks, kb: t.kb || '', jalur: t.jalur || '', st: [] };
      o.st.push([t.tahap, t.tg]);
    });
    var gridP = {}; M.keb.forEach(function (k) { var g = gridP[k.pid] = gridP[k.pid] || {}; g[k.nama] = (g[k.nama] || 0) + k.q; });
    var projects = M.project.map(function (x) {
      var po = Object.keys(perP[x.id] || {}).map(function (k) { var o = perP[x.id][k]; o.st.sort(function (a, b) { return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : CC.TAHAP.indexOf(a[0]) - CC.TAHAP.indexOf(b[0]); }); return o; })
        .sort(function (a, b) { return (a.st[0] || [, '9'])[1] < (b.st[0] || [, '9'])[1] ? -1 : 1; });
      var g = gridP[x.id] || {};
      return { id: x.id, nama: x.nama, g: x.gedung, gl: CC.h.gLabel(M, x.gedung), status: x.status, sumber: x.sumber, tab: x.tab, mulai: x.mulaiHitung, selesai: x.selesaiHitung, po: po,
        grid: Object.keys(g).sort().map(function (n) { return [n, u.bulat(g[n])]; }),
        masalah: M.masalahJadwal.filter(function (m) { return m.pid === x.id; }).map(function (m) { return { jenis: m.jenis, detail: m.detail, baris: m.baris }; }) };
    });
    return { acuan: acuan, projects: projects, agenda: M.agenda.slice().sort(function (a, b) { return a.tg < b.tg ? -1 : a.tg > b.tg ? 1 : 0; }),
      masalahLain: M.masalahJadwal.filter(function (m) { return !M.pMap[m.pid]; }).map(function (m) { return { jenis: m.jenis, detail: m.detail + (m.tab ? ' (tab ' + m.tab + ')' : '') }; }) };
  }
});

CC.aksi('trx.list', {
  roles: CC.SEMUA,
  fn: function () { var M = CC.h.M(); return { trx: M.trx.map(CC.h.ringkasTrx), sat: M.satuanBaku }; }
});
CC.aksi('trx.detail', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), i = M.txIdx[p.k]; if (i === undefined) throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    var t = M.trx[i], r = CC.h.ringkasTrx(t);
    r.asli = t.asli; r.koreksi = t.kor; r.masalah = (t.ms || []).map(function (m) { return { c: m[0], lv: CC.MASALAH[m[0]].lv, label: CC.MASALAH[m[0]].label, d: m[1] }; });
    r.kembar = t.kembar || null; r.ig = t.ig; r.mv = t.mv; r.tamb = t.tamb; r.rinci = t.rinci; r.pk = t.pk; r.bln = t.bln; r.tgs = t.tgs; r.qT = t.qT; r.satAsli = t.sat;
    r.oleh = t.oleh; r.waktu = t.waktu; r.alasanBatal = t.alasanBatal; r.dasar = t.dasar; r.tautOleh = t.tautOleh; r.tautWaktu = t.tautWaktu; r.tautAlasan = t.tautAlasan; r.sesi = t.sesi;
    r.versi = CC.env.db.all('Versi_Transaksi').filter(function (v) { return v.tx_key === p.k; }).slice(-5).map(function (v) { return { waktu: v.waktu }; });
    return r;
  }
});

CC.aksi('validasi.data', {
  roles: CC.SEMUA,
  fn: function () {
    var M = CC.h.M(), u = CC.u;
    var masalah = M.trx.filter(function (t) { return (t.msTerbuka || []).length; }).map(function (t) { var r = CC.h.ringkasTrx(t); r.msd = t.msTerbuka.map(function (m) { return [m[0], m[1]]; }); return r; });
    var lv = { penting: 0, sedang: 0, ringan: 0, info: 0 }; masalah.forEach(function (r) { lv[r.lv]++; });
    var kode = {}; masalah.forEach(function (r) { r.ms.forEach(function (c) { kode[c] = (kode[c] || 0) + 1; }); });
    var antre = M.trx.filter(function (t) { return CC.h.keluarRM(t) && !CC.h.tertaut(t); }).map(CC.h.ringkasTrx);
    var transfer = M.trx.filter(function (t) { return t.saranTujuan && !t.tujuanDiputuskan && !t.hil && t.sts !== 'diabaikan'; }).map(CC.h.ringkasTrx);
    var lok = {}; M.trx.forEach(function (t) { if (t.sb !== 'S') return; var k = u.t(t.lok) || '(kosong)'; var o = lok[k] = lok[k] || { lokasi: k, n: 0, g: t.g0 || '' }; o.n++; });
    var sat = {}; M.trx.forEach(function (t) { if (t.sb !== 'S') return; var k = u.t(t.sat) || '(kosong)'; var o = sat[k] = sat[k] || { satuan: k, n: 0, baku: t.satB !== t.sat || M.satuanBaku.indexOf(t.sat) > -1 ? t.satB : '' }; o.n++; });
    var perG = {}; M.trx.forEach(function (t) { if (t.hil) return; var k = t.g || '(belum)'; var o = perG[k] = perG[k] || { g: k, n: 0, penting: 0, masalah: 0, keluar: 0, taut: 0 }; o.n++; if ((t.msTerbuka || []).length) o.masalah++; if (t.lvMax === 'penting') o.penting++; if (CC.h.keluarRM(t)) { o.keluar++; if (CC.h.tertaut(t)) o.taut++; } });
    var log = CC.env.db.all('Log_Sinkron').slice(-40).reverse();
    return {
      lv: lv, kode: kode, masalah: masalah, antrean: antre, transfer: transfer, taut: CC.h.persenTaut(M),
      lokasi: Object.keys(lok).map(function (k) { return lok[k]; }).sort(function (a, b) { return (a.g ? 1 : 0) - (b.g ? 1 : 0) || b.n - a.n; }),
      satuan: Object.keys(sat).map(function (k) { return sat[k]; }).sort(function (a, b) { return (a.baku ? 1 : 0) - (b.baku ? 1 : 0) || b.n - a.n; }),
      perGedung: Object.keys(perG).map(function (k) { return perG[k]; }),
      gedungProject: M.project.map(function (x) { return { id: x.id, nama: x.nama, g: x.gedung, status: x.status, sumber: x.sumber }; }),
      rekon: { log: log, hilang: M.trx.filter(function (t) { return t.hil; }).map(CC.h.ringkasTrx), kembali: [] },
      diterima: M.trx.filter(function (t) { return t.sts === 'valid' || t.sts === 'diabaikan'; }).map(CC.h.ringkasTrx),
      ir: M.ir.filter(function (r) { return r.ms.length; }), grant: M.grantMasalah, kembarLintas: M.kembarLintas
    };
  }
});

CC.aksi('kualitas.data', {
  roles: CC.SEMUA,
  fn: function () {
    var M = CC.h.M(), u = CC.u, kode = {}, lv = { penting: 0, sedang: 0, ringan: 0, info: 0 };
    M.trx.forEach(function (t) { (t.msTerbuka || []).forEach(function (m) { kode[m[0]] = (kode[m[0]] || 0) + 1; lv[CC.MASALAH[m[0]].lv]++; }); });
    var harian = []; for (var i = 29; i >= 0; i--) { var d = u.tambahHari(M.hariIni, -i), k = M.trx.filter(function (t) { return t.tg === d && CC.h.keluarRM(t); }); harian.push({ tg: d, n: k.length, taut: k.filter(CC.h.tertaut).length }); }
    var heat = []; for (var j = 27; j >= 0; j--) { var dd = u.tambahHari(M.hariIni, -j), rr = M.trx.filter(function (t) { return t.tg === dd; }); heat.push({ tg: dd, penting: rr.filter(function (t) { return t.lvMax === 'penting'; }).length, sedang: rr.filter(function (t) { return t.lvMax === 'sedang'; }).length, ringan: rr.filter(function (t) { return t.lvMax === 'ringan'; }).length }); }
    var keluar = M.trx.filter(function (t) { return t.sb === 'S' && t.j === 'keluar' && t.kat === 'RM' && !t.hil; });
    var konf = { ya: 0, belum: 0, tidak: 0, lain: 0, ok: 0, approved: 0 }; keluar.forEach(function (t) { konf[t.kef]++; if (u.low(t.ke) === 'ok') konf.ok++; else if (t.kef === 'ya') konf.approved++; });
    var kodeAda = M.trx.filter(function (t) { return t.kat === 'RM' && t.kd && !t.hil; }), kodeMaster = kodeAda.filter(function (t) { return M.material[t.kd]; }).length;
    return {
      lv: lv, kode: kode, total: lv.penting + lv.sedang + lv.ringan + lv.info, taut: CC.h.persenTaut(M), harian: harian, heat: heat,
      sumber: { transaksi: M.trx.filter(function (t) { return (t.msTerbuka || []).length; }).length, ir: M.ir.filter(function (r) { return r.ms.length; }).length, jadwal: M.masalahJadwal.length, grant: M.grantMasalah.length },
      kembarLintas: M.kembarLintas, kembarGrup: M.kembarGrup, konfirmasi: konf,
      belumKonf: keluar.filter(function (t) { return t.kef === 'belum' && t.sts !== 'diabaikan'; }).map(CC.h.ringkasTrx).slice(-200),
      tidakDisetujui: keluar.filter(function (t) { return t.kef === 'tidak'; }).map(CC.h.ringkasTrx),
      tanpaRM: M.project.filter(function (x) { return x.status !== 'selesai' && !x.nKeb; }).map(function (x) { return { id: x.id, nama: x.nama, g: CC.h.gLabel(M, x.gedung) }; }),
      terakhir: M.terakhir, masukTertinggal: M.masukTertinggal, sinkron: CC.h.sinkron(),
      masalahJadwal: M.masalahJadwal.map(function (m) { return { nama: CC.h.pNama(M, m.pid), jenis: m.jenis, detail: m.detail, baris: m.baris }; }),
      ir: { total: M.ir.length, tglJanggal: M.ir.filter(function (r) { return r.ms.indexOf('Tanggal tak masuk akal') > -1; }).length, terimaSebelum: M.ir.filter(function (r) { return r.ms.indexOf('Penerimaan sebelum pengajuan') > -1; }).length, tanpaStatus: M.ir.filter(function (r) { return r.ms.indexOf('Status kosong') > -1; }).length, menunggu: M.ir.filter(function (r) { return r.menunggu; }).length },
      nomorGanda: CC.u.unik(M.trx.filter(function (t) { return t.noGanda && !t.hil; }).map(function (t) { return t.no; })).length,
      grant: M.grantMasalah.length, kelengkapanMaster: kodeAda.length ? Math.round(kodeMaster * 1000 / kodeAda.length) / 10 : null, nKode: kodeAda.length, nKodeMaster: kodeMaster
    };
  }
});

CC.aksi('stoklokasi.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, acuan = CC.tanggalAcuan(M.S, p), lokasi = [];
    Object.keys(M.awal).forEach(function (k) {
      var g = k.split('|')[0], kd = k.split('|')[1], a = M.awal[k], st = CC.model.stok(M, g, kd, '', acuan), m = M.material[kd] || {};
      var perLok = {}; a.rinci.forEach(function (r) { var kk = (r.lok || '-') + '|' + (r.rak || '-') + '|' + (r.arr || '-'); var o = perLok[kk] = perLok[kk] || { lok: r.lok, rak: r.rak, arr: r.arr, awal: 0, mutasi: 0 }; o.awal += r.q; });
      (M.mutasi[k] || []).forEach(function (mm) { if (!(mm.tg > a.tgl || (mm.j === 'penyesuaian_opname' && mm.tg >= a.tgl)) || mm.tg > acuan) return; var kk = (mm.lok || '-') + '|' + (mm.rak || '-') + '|' + (mm.lot || '-'); var o = perLok[kk] = perLok[kk] || { lok: mm.lok, rak: mm.rak, arr: mm.lot, awal: 0, mutasi: 0 }; o.mutasi += mm.d; });
      Object.keys(perLok).forEach(function (kk) { var o = perLok[kk], ur = CC.lokasi.urai(o.lok) || {}; lokasi.push({ g: g, kd: kd, nm: m.nama || kd, sat: m.satuan || '', lok: o.lok || '', rak: o.rak || ur.rak || '', arr: o.arr || '', ruang: ur.ruang || '', posisi: ur.posisi || '', awal: u.bulat(o.awal), mutasi: u.bulat(o.mutasi), stok: u.bulat(o.awal + o.mutasi) }); });
      lokasi.push({ g: g, kd: kd, nm: m.nama || kd, sat: m.satuan || '', total: true, stok: st.s });
    });
    var pers = CC.env.db.all('Persediaan_ARR').filter(function (r) { return r.status_sinkron !== 'hilang'; }).map(function (r) {
      var st = r.gedung && r.kode ? CC.model.stok(M, r.gedung, r.kode, '', acuan) : { s: null };
      return { arr: r.arr, kd: r.kode, nm: r.nama, sat: r.satuan, lok: r.kode_lokasi, g: r.gedung, lantai: r.lantai, ruang: r.koridor, rak: r.rak, posisi: r.posisi, onhand: u.angka(r.on_hand), s31: u.angka(r.saldo_31des2025), sso: u.angka(r.saldo_so_10mar2026), buku: st.s };
    });
    return { acuan: acuan, lokasi: lokasi.filter(function (x) { return !x.total; }), total: lokasi.filter(function (x) { return x.total; }), persediaan: pers, adaPersediaan: pers.length > 0 };
  }
});

CC.aksi('material.data', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, acuan = CC.tanggalAcuan(M.S, p), db = CC.env.db;
    var master = Object.keys(M.material).map(function (k) { var m = M.material[k]; return { kd: k, nm: m.nama, sat: m.satuan, kat: m.kategori, min: m.stok_min, alias: m.alias, aktif: m.aktif }; }).sort(function (a, b) { return (a.nm || '').localeCompare(b.nm || ''); });
    var buku = Object.keys(M.awal).map(function (k) { var g = k.split('|')[0], kd = k.split('|')[1], a = M.awal[k], st = CC.model.stok(M, g, kd, '', acuan), mut = M.mutasi[k] || [], m = M.material[kd] || {}; var aktif = mut.filter(function (x) { return x.tg > a.tgl || (x.j === 'penyesuaian_opname' && x.tg >= a.tgl); }); return { g: g, kd: kd, nm: m.nama || kd, sat: m.satuan || '', awal: a.jumlah, tglAwal: a.tgl, stok: st.s, nMutasi: aktif.length, terakhir: aktif.length ? aktif[aktif.length - 1].tg : '', min: m.stok_min }; });
    var awal = db.all('Stok_Awal').filter(function (s) { return u.bool(s.aktif); }).map(function (s) { return { id: s.id, g: s.gedung, kd: s.kode_material, nm: (M.material[s.kode_material] || {}).nama || '', q: u.num(s.jumlah), sat: s.satuan, tg: s.tanggal_hitung, arr: s.arr, lok: s.lokasi, rak: s.rak, sumber: s.sumber, oleh: s.dicatat_oleh }; });
    var usul = {}; M.trx.forEach(function (t) { if (t.hil || !t.kd || M.material[t.kd] || t.kat !== 'RM') return; var o = usul[t.kd] = usul[t.kd] || { kd: t.kd, nm: t.nm, sat: t.sat, n: 0 }; o.n++; });
    var usulNama = {}; M.keb.forEach(function (k) { if (k.kd) return; var o = usulNama[k.nama] = usulNama[k.nama] || { nama: k.nama, n: 0, pid: k.pid }; o.n++; });
    return { acuan: acuan, master: master, buku: buku, awal: awal, usulan: Object.keys(usul).map(function (k) { return usul[k]; }).sort(function (a, b) { return b.n - a.n; }), namaTanpaKode: Object.keys(usulNama).map(function (k) { return usulNama[k]; }), menungguTanggal: M.trx.filter(function (t) { return !t.tg && !t.hil && t.sts !== 'diabaikan' && t.kat === 'RM'; }).map(CC.h.ringkasTrx) };
  }
});
CC.aksi('bukustok.bulanan', { roles: CC.SEMUA, fn: function (ctx, p) { var M = CC.h.M(); var k = p.g + '|' + p.kd; return { bulanan: CC.model.bulanan(M, p.g, p.kd), mutasi: (M.mutasi[k] || []).slice(-200), awal: M.awal[k] || null }; } });

CC.aksi('saldo.data', {
  roles: CC.SEMUA,
  fn: function () {
    var M = CC.h.M(), u = CC.u;
    return { baris: CC.env.db.all('Saldo_Cepat').map(function (s) { return { id: s.id, g: s.gedung, nama: s.nama_di_jadwal, kd: s.kode_barang, nm: s.nama_barang, q: u.num(s.jumlah), sat: s.satuan, min: u.num(s.minimum), arr: s.arr, lok: s.lokasi, rak: s.rak, tg: s.tanggal_saldo, sumber: s.sumber, aktif: u.bool(s.aktif), oleh: s.oleh, waktu: s.waktu }; }).sort(function (a, b) { return String(b.waktu).localeCompare(String(a.waktu)); }) };
  }
});

CC.aksi('opname.list', {
  roles: CC.SEMUA,
  fn: function () {
    var M = CC.h.M(), det = CC.u.kelompok(CC.env.db.all('Opname_Detail'), function (d) { return d.sesi_id; });
    return CC.env.db.all('Opname_Sesi').map(function (s) {
      var d = det[s.sesi_id] || [], dihitung = d.filter(function (x) { return CC.u.t(x.jumlah_fisik) !== ''; });
      return { id: s.sesi_id, g: s.gedung, gl: CC.h.gLabel(M, s.gedung), tg: s.tanggal_hitung, cakupan: s.cakupan, status: s.status, oleh: s.dibuat_oleh, waktu: s.dibuat_waktu, diajukan: s.diajukan_waktu, diputuskan: s.diputuskan_waktu, pemutus: s.diputuskan_oleh, n: d.length, dihitung: dihitung.length, selisih: dihitung.filter(function (x) { return +x.selisih !== 0; }).length, menunggu: d.filter(function (x) { return x.keputusan === 'menunggu'; }).length, disetujui: d.filter(function (x) { return x.keputusan === 'disetujui'; }).length, ditolak: d.filter(function (x) { return x.keputusan === 'ditolak'; }).length };
    }).sort(function (a, b) { return String(b.waktu).localeCompare(String(a.waktu)); });
  }
});
CC.aksi('opname.detail', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, s = db.get('Opname_Sesi', p.id); if (!s) throw CC.galat('NOT_FOUND', 'Sesi opname tidak ditemukan.');
    var baris = db.all('Opname_Detail').filter(function (d) { return d.sesi_id === s.sesi_id; }).sort(function (a, b) { return (+a.urutan || 0) - (+b.urutan || 0); }).map(function (d) {
      var live = s.status === 'draf' ? CC.model.stok(M, s.gedung, d.kode_material, '', s.tanggal_hitung) : null;
      return { id: d.id, kd: d.kode_material, nm: d.nama, sat: d.satuan, arr: d.arr, lok: d.lokasi, rak: d.rak, buku: s.status === 'draf' ? (live.asal === 'buku' ? live.s : null) : CC.u.num(d.stok_buku), fisik: CC.u.num(d.jumlah_fisik), selisih: CC.u.num(d.selisih), keputusan: d.keputusan, alasan: d.alasan, tx: d.tx_key_penyesuaian, baru: CC.u.bool(d.baru), punyaBuku: s.status === 'draf' ? live.asal === 'buku' : CC.u.bool(d.punya_buku) };
    });
    return { sesi: { id: s.sesi_id, g: s.gedung, gl: CC.h.gLabel(M, s.gedung), tg: s.tanggal_hitung, cakupan: s.cakupan, status: s.status, oleh: s.dibuat_oleh, waktu: s.dibuat_waktu, diajukanOleh: s.diajukan_oleh, diajukan: s.diajukan_waktu, pemutus: s.diputuskan_oleh, diputuskan: s.diputuskan_waktu, catatan: s.catatan }, baris: baris };
  }
});

CC.aksi('koneksi.data', {
  roles: CC.SEMUA,
  fn: function (ctx) {
    var M = CC.h.M(), S = M.S, admin = ctx.user.peran === 'admin';
    var cek = CC.h.cekGoLive(M);
    return { mode: S.mode, input_aplikasi: S.input_aplikasi, sinkron: CC.h.sinkron(), interval: +S.interval_sinkron || 30, sumber: admin ? { transaksi: S.id_sumber_transaksi, jadwal: S.id_sumber_jadwal, tahun: S.tahun_data, alias_tab: S.alias_tab } : null, log: CC.env.db.all('Log_Sinkron').slice(-60).reverse(), cek: cek, pemicu: CC.env.pemicu ? CC.env.pemicu() : null, terakhir: M.terakhir };
  }
});
CC.h.cekGoLive = function (M) {
  var penting = M.trx.filter(function (t) { return t.lvMax === 'penting'; }).length, taut = CC.h.persenTaut(M), adaAwal = Object.keys(M.awal).length > 0, sj = CC.h.sinkron();
  return [
    { ok: !!(sj && sj.status === 'berhasil'), wajib: true, teks: 'Sinkron terakhir berhasil', detail: sj ? CC.u.tglIndo(String(sj.waktu).slice(0, 10)) + ' ' + String(sj.waktu).slice(11, 16) + ' · ' + sj.status : 'Belum pernah sinkron' },
    { ok: adaAwal, teks: 'Stok awal terisi', detail: Object.keys(M.awal).length + ' material×gedung punya buku stok' },
    { ok: penting === 0, teks: 'Masalah penting nol', detail: penting + ' baris berstatus Penting' },
    { ok: taut.persen >= 90, teks: 'Penautan ≥ 90%', detail: taut.persen + '% (' + taut.tertaut + '/' + taut.total + ')' },
    { ok: M.kembarLintas === 0, teks: 'Tidak ada kembar lintas jalur yang belum diputuskan', detail: M.kembarLintas + ' grup' }
  ];
};

CC.aksi('riwayat.list', {
  roles: CC.SEMUA,
  fn: function (ctx, p) {
    var u = CC.u, q = u.low(p.q), rows = CC.env.db.all('Riwayat').filter(function (r) {
      if (p.user && r.username !== p.user) return false; if (p.aksi && r.aksi !== p.aksi) return false;
      if (p.dari && String(r.waktu).slice(0, 10) < p.dari) return false; if (p.sampai && String(r.waktu).slice(0, 10) > p.sampai) return false;
      if (q && (r.username + ' ' + r.aksi + ' ' + r.entitas + ' ' + r.entitas_id + ' ' + r.alasan + ' ' + r.sesudah).toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).reverse(), hal = Math.max(1, +p.halaman || 1), per = 50;
    var aksiList = u.unik(CC.env.db.all('Riwayat').map(function (r) { return r.aksi; })).sort(), userList = u.unik(CC.env.db.all('Riwayat').map(function (r) { return r.username; })).sort();
    return { total: rows.length, halaman: hal, per: per, baris: rows.slice((hal - 1) * per, hal * per), aksiList: aksiList, userList: userList };
  }
});

CC.aksi('master.data', {
  roles: CC.ADMIN,
  fn: function () {
    var db = CC.env.db;
    return { material: db.all('Master_Material'), alias: db.all('Alias_Material'), gedung: db.all('Master_Gedung'), aturan: db.all('Aturan'), project: db.all('Master_Project').map(function (p) { return { id: p.project_id, nama: p.nama, g: p.gedung, status: p.status, sumber: p.sumber }; }) };
  }
});
CC.aksi('admin.data', {
  roles: CC.ADMIN,
  fn: function () {
    var db = CC.env.db, S = CC.setting();
    return {
      pengguna: db.all('Pengguna').map(function (u) { var o = CC.publikPengguna(u); o.terkunci = (+u.terkunci_sampai || 0) > Date.now(); o.login = u.login_terakhir; o.gagal = +u.gagal_berturut || 0; o.belumPin = !u.pin_hash; return o; }),
      setting: CC.SETTING_BAWAAN.map(function (r) { return { kunci: r[0], nilai: S[r[0]], keterangan: r[2] }; }),
      cadangan: db.all('Cadangan_Log').slice(-30).reverse(), berkas: CC.env.drive ? CC.env.drive.daftar() : []
    };
  }
});

/* ===================================================================== */
/* C. TULIS                                                               */
/* ===================================================================== */
CC.aksi('sinkron.jalankan', { roles: CC.PENULIS, fn: function (ctx, p) { return CC.sinkron.jalankan(ctx, p); } });

CC.aksi('trx.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), S = M.S, u = CC.u, f = {};
    if (S.input_aplikasi === 'nonaktif') throw CC.galat('VALIDATION', 'Input Transaksi di aplikasi sedang dinonaktifkan Admin.');
    var jenis = p.jenis; if (['masuk', 'keluar', 'transfer'].indexOf(jenis) === -1) f.jenis = 'Pilih jenis transaksi.';
    var g = CC.h.gedungKode(M, p.gedung); if (!g || !M.gMap[g] || M.gMap[g].kategori !== 'dikelola') f.gedung = 'Pilih gedung yang dikelola.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal || '')) f.tanggal = 'Tanggal wajib diisi.';
    else if (p.tanggal > u.tambahHari(M.hariIni, 1)) f.tanggal = 'Tanggal tidak boleh di masa depan.';
    var m = M.material[u.t(p.kode)]; if (!m || !m.aktif) f.kode = 'Kode barang harus ada di master material (tambahkan dulu di Material & Stok).';
    var q = CC.h.angkaWajib(p.jumlah, 'Jumlah', f, 'jumlah');
    if (!u.t(p.arr)) f.arr = 'ARR/No. GIN wajib diisi.';
    if (!u.t(p.lokasi)) f.lokasi = 'Lokasi wajib diisi.';
    var pid = u.t(p.project_id);
    if (jenis === 'keluar' || jenis === 'transfer') { if (jenis === 'keluar' && !pid) f.project_id = 'Project wajib untuk pengeluaran.'; }
    if (pid && !M.pMap[pid]) f.project_id = 'Project tidak dikenal.';
    var gt = '';
    if (jenis === 'transfer') { gt = CC.h.gedungKode(M, p.gedung_tujuan); if (!gt) f.gedung_tujuan = 'Pilih gedung tujuan.'; else if (gt === g) f.gedung_tujuan = 'Gedung tujuan harus berbeda dari gedung asal.'; }
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
    if (!p.lanjut) {
      var jx = jenis === 'masuk' ? 'masuk' : 'keluar', ref = u.kunci(p.arr);
      var serupa = M.trx.filter(function (t) { return t.sb === 'S' && !t.hil && t.j === jx && t.tg === p.tanggal && t.kd === m.kode && t.q === q && (u.kunci(t.lot) === ref || u.kunci(t.gin) === ref); });
      if (serupa.length) return CC.SIMPAN_TAPI_GAGAL('SERUPA', 'Sudah ada baris serupa di spreadsheet. Satu transaksi cukup dicatat di satu jalur.', { serupa: serupa.map(CC.h.ringkasTrx) });
    }
    var key = 'APP-' + p.tanggal.replace(/-/g, '') + '-' + CC.env.uuid().replace(/-/g, '').slice(0, 6).toUpperCase();
    var row = { tx_key: key, jenis: jenis, tanggal: p.tanggal, kode: m.kode, nama: m.nama, jumlah: q, satuan: m.satuan, lokasi: u.t(p.lokasi), rak: u.t(p.rak), gedung_stok: g, gedung_tujuan: gt, arr: u.t(p.arr), no_gin: /gin/i.test(p.arr) ? u.t(p.arr) : '', lot: '', keperluan: u.t(p.keperluan), project_id: pid, po_label: u.t(p.po_label), status: 'aktif', sesi_opname_id: '', alasan_batal: '', dibuat_oleh: ctx.user.username, waktu: CC.sekarang() };
    CC.env.db.insert('Transaksi_Aplikasi', [row]);
    CC.riwayat(ctx, 'transaksi_' + jenis, 'Transaksi_Aplikasi', key, '', row, '');
    return { tx_key: key };
  }
});
CC.aksi('trx.batal', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, t = db.get('Transaksi_Aplikasi', p.k);
    if (!t) throw CC.galat('NOT_FOUND', 'Transaksi aplikasi tidak ditemukan.');
    if (t.jenis === 'penyesuaian_opname') throw CC.galat('VALIDATION', 'Penyesuaian opname dibatalkan dari halaman Stok Opname (khusus Admin).');
    if (t.status === 'dibatalkan') throw CC.galat('VALIDATION', 'Transaksi sudah dibatalkan.');
    if (!CC.u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    db.update('Transaksi_Aplikasi', p.k, { status: 'dibatalkan', alasan_batal: CC.u.t(p.alasan) });
    CC.riwayat(ctx, 'transaksi_batal', 'Transaksi_Aplikasi', p.k, { status: 'aktif' }, { status: 'dibatalkan' }, p.alasan);
    return { ok: true };
  }
});

CC.KOLOM_KOREKSI = { tanggal: 'Tanggal', jumlah: 'Jumlah', gedung: 'Gedung', kode: 'Kode barang', satuan: 'Satuan', arr: 'ARR/lot' };
CC.aksi('koreksi.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), u = CC.u, i = M.txIdx[p.k]; if (i === undefined) throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    var t = M.trx[i], f = {}, ubah = p.perubahan || {}, n = 0, sebelum = {}, sesudah = {};
    Object.keys(ubah).forEach(function (kol) {
      if (!CC.KOLOM_KOREKSI[kol]) return; var v = u.t(ubah[kol]);
      if (kol === 'tanggal' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { f.tanggal = 'Format tanggal tidak valid.'; return; }
      if (kol === 'jumlah') { if (u.angka(v) === null || u.angka(v) < 0) { f.jumlah = 'Jumlah harus angka ≥ 0.'; return; } v = String(u.angka(v)); }
      if (kol === 'gedung' && !M.gMap[v]) { f.gedung = 'Pilih gedung yang terdaftar.'; return; }
      var kini = { tanggal: t.tg, jumlah: t.q, gedung: t.g, kode: t.kd, satuan: t.sat, arr: t.lot }[kol];
      if (u.s(kini) === v) return;
      var asli = { tanggal: t.tgT, jumlah: t.qT, gedung: t.g0 || '', kode: (t.asli || {}).kode || t.kd, satuan: (t.asli || {}).satuan || t.sat, arr: (t.asli || {}).arr || t.lot }[kol];
      CC.env.db.insert('Koreksi_Transaksi', [{ id: CC.id('KR'), tx_key: t.k, kolom: kol, nilai_asli: u.s(asli), nilai_koreksi: v, status: 'koreksi', alasan: u.t(p.alasan), oleh: ctx.user.username, waktu: CC.sekarang(), aktif: 'TRUE' }]);
      sebelum[kol] = kini; sesudah[kol] = v; n++;
    });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
    if (!n) return { n: 0 };
    CC.riwayat(ctx, 'koreksi', 'Transaksi', t.k, sebelum, sesudah, p.alasan);
    return { n: n };
  }
});
CC.aksi('koreksi.batal', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, ids = p.ids || [p.id], n = 0;
    ids.forEach(function (id) { var r = db.get('Koreksi_Transaksi', id); if (r && CC.u.bool(r.aktif)) { db.update('Koreksi_Transaksi', id, { aktif: 'FALSE' }); CC.riwayat(ctx, 'koreksi_batal', 'Transaksi', r.tx_key, { [r.kolom]: r.nilai_koreksi }, { [r.kolom]: r.nilai_asli }, p.alasan || ''); n++; } });
    return { n: n };
  }
});
CC.aksi('koreksi.status', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, n = 0, st = p.status;
    if (['diabaikan', 'valid', 'buka'].indexOf(st) === -1) throw CC.galat('VALIDATION', 'Status tidak dikenal.');
    if (st === 'diabaikan' && !CC.u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan wajib diisi untuk mengabaikan baris.', { alasan: 'Alasan wajib diisi.' });
    var aktif = db.all('Koreksi_Transaksi').filter(function (r) { return r.kolom === '_status' && CC.u.bool(r.aktif); });
    (p.keys || []).forEach(function (k) {
      if (M.txIdx[k] === undefined) return;
      aktif.filter(function (r) { return r.tx_key === k; }).forEach(function (r) { db.update('Koreksi_Transaksi', r.id, { aktif: 'FALSE' }); });
      if (st !== 'buka') db.insert('Koreksi_Transaksi', [{ id: CC.id('KR'), tx_key: k, kolom: '_status', nilai_asli: '', nilai_koreksi: st, status: st === 'valid' ? 'ditandai valid' : 'diabaikan', alasan: CC.u.t(p.alasan), oleh: ctx.user.username, waktu: CC.sekarang(), aktif: 'TRUE' }]);
      n++;
    });
    CC.riwayat(ctx, 'validasi_' + st, 'Transaksi', (p.keys || []).slice(0, 20).join(', '), '', { status: st, jumlah: n }, p.alasan);
    return { n: n };
  }
});
CC.aksi('tautan.putuskan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, n = 0, aksi = p.aksi, waktu = CC.sekarang();
    if (aksi !== 'konfirmasi' && aksi !== 'tolak') throw CC.galat('VALIDATION', 'Aksi tidak dikenal.');
    (p.items || []).forEach(function (it) {
      var i = M.txIdx[it.k]; if (i === undefined) return; var t = M.trx[i];
      if (aksi === 'konfirmasi') {
        if (!M.pMap[it.pid]) throw CC.galat('VALIDATION', 'Project tidak dikenal: ' + it.pid);
        var dariSaran = t.saran && t.saran.pid === it.pid && (t.saran.po || '') === (it.po || '');
        db.insert('Tautan_Transaksi', [{ id: CC.id('TT'), tx_key: t.k, project_id: it.pid, po_label: it.po || '', sumber: dariSaran ? 'pola' : 'manual', status: 'dikonfirmasi', oleh: ctx.user.username, waktu: waktu, alasan: CC.u.t(p.alasan) }]);
      } else db.insert('Tautan_Transaksi', [{ id: CC.id('TT'), tx_key: t.k, project_id: '', po_label: '', sumber: t.saran ? 'pola' : 'manual', status: 'ditolak', oleh: ctx.user.username, waktu: waktu, alasan: CC.u.t(p.alasan) }]);
      n++;
    });
    CC.riwayat(ctx, 'tautan_' + aksi, 'Tautan', (p.items || []).slice(0, 20).map(function (x) { return x.k; }).join(', '), '', { jumlah: n, project: (p.items || [])[0] ? p.items[0].pid : '' }, p.alasan);
    return { n: n };
  }
});
CC.aksi('tujuan.putuskan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), i = M.txIdx[p.k]; if (i === undefined) throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    var t = M.trx[i], v = p.konfirmasi ? (p.gedung || t.saranTujuan) : '-';
    if (p.konfirmasi && !M.gMap[v]) throw CC.galat('VALIDATION', 'Gedung tujuan tidak dikenal.');
    CC.env.db.insert('Koreksi_Transaksi', [{ id: CC.id('KR'), tx_key: t.k, kolom: 'gedung_tujuan', nilai_asli: t.saranTujuan || '', nilai_koreksi: v, status: p.konfirmasi ? 'transfer dikonfirmasi' : 'transfer ditolak', alasan: CC.u.t(p.alasan), oleh: ctx.user.username, waktu: CC.sekarang(), aktif: 'TRUE' }]);
    CC.riwayat(ctx, p.konfirmasi ? 'transfer_konfirmasi' : 'transfer_tolak', 'Transaksi', t.k, { gedung_tujuan: t.saranTujuan }, { gedung_tujuan: v }, p.alasan);
    return { ok: true };
  }
});

/* ---------------- Master (Admin) ---------------- */
CC.aksi('aturan.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, f = {};
    if (['lokasi_gedung', 'satuan', 'pola_project'].indexOf(p.jenis) === -1) f.jenis = 'Jenis aturan tidak dikenal.';
    var pola = CC.u.t(p.pola); if (p.teksPersis) pola = '^\\s*' + pola.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*') + '\\s*$';
    if (!pola || !CC.u.regex(pola)) f.pola = 'Pola tidak valid.';
    if (!CC.u.t(p.nilai)) f.nilai = 'Nilai wajib diisi.';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
    var row = { jenis: p.jenis, pola: pola, nilai: CC.u.t(p.nilai), keterangan: CC.u.t(p.keterangan), aktif: p.aktif === false ? 'FALSE' : 'TRUE', dibuat_oleh: ctx.user.username, waktu: CC.sekarang() };
    var lama = p.id ? db.get('Aturan', p.id) : null;
    if (lama) db.update('Aturan', p.id, row); else { row.id = CC.id('AT'); db.insert('Aturan', [row]); }
    CC.riwayat(ctx, lama ? 'aturan_ubah' : 'aturan_tambah', 'Aturan', lama ? p.id : row.id, lama, row, p.keterangan);
    return { id: lama ? p.id : row.id };
  }
});
CC.aksi('material.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) { return CC.h.simpanMaterial(ctx, [p], false, true); }
});
CC.aksi('material.impor', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) { return CC.h.simpanMaterial(ctx, p.rows || [], !!p.dryRun, false); }
});
CC.h.simpanMaterial = function (ctx, rows, dry, tunggal) {
  var db = CC.env.db, u = CC.u, lap = [], baru = 0, ubah = 0;
  rows.forEach(function (r, i) {
    var kd = u.t(r.kode), err = [];
    if (!kd) err.push('Kode kosong'); if (!u.t(r.nama_erp)) err.push('Nama ERP kosong'); if (!u.t(r.satuan_baku)) err.push('Satuan baku kosong');
    if (err.length) { lap.push({ baris: i + 1, kode: kd, status: 'ditolak', pesan: err.join(', ') }); return; }
    var row = { nama_erp: u.t(r.nama_erp), satuan_baku: u.t(r.satuan_baku), kategori: u.t(r.kategori) || 'RawMat', stok_min: u.angka(r.stok_min) === null ? '' : u.angka(r.stok_min), alias_jadwal: u.t(r.alias_jadwal), aktif: r.aktif === false || u.low(r.aktif) === 'false' || u.low(r.aktif) === 'tidak' ? 'FALSE' : 'TRUE', catatan: u.t(r.catatan), waktu: CC.sekarang() };
    var lama = db.get('Master_Material', kd);
    if (lama) { ubah++; if (!dry) db.update('Master_Material', kd, row); lap.push({ baris: i + 1, kode: kd, status: 'diperbarui' }); }
    else { baru++; if (!dry) { row.kode = kd; db.insert('Master_Material', [row]); } lap.push({ baris: i + 1, kode: kd, status: 'baru' }); }
  });
  if (tunggal && lap[0] && lap[0].status === 'ditolak') throw CC.galat('VALIDATION', lap[0].pesan);
  if (!dry && (baru || ubah)) CC.riwayat(ctx, tunggal ? 'material_simpan' : 'material_impor', 'Master_Material', tunggal ? u.t(rows[0].kode) : '', '', { baru: baru, diperbarui: ubah }, '');
  return { dryRun: dry, baru: baru, diperbarui: ubah, ditolak: lap.filter(function (x) { return x.status === 'ditolak'; }).length, laporan: lap };
};
CC.aksi('alias.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db; CC.wajib(p, [['nama_di_jadwal', 'Nama di jadwal'], ['kode_material', 'Kode material']]);
    if (!db.get('Master_Material', p.kode_material)) throw CC.galat('VALIDATION', 'Kode material tidak ada di master.', { kode_material: 'Tidak ada di master.' });
    var row = { project_id: CC.u.t(p.project_id), nama_di_jadwal: CC.u.t(p.nama_di_jadwal), kode_material: CC.u.t(p.kode_material), aktif: p.aktif === false ? 'FALSE' : 'TRUE' };
    if (p.id && db.get('Alias_Material', p.id)) db.update('Alias_Material', p.id, row); else { row.id = CC.id('AL'); db.insert('Alias_Material', [row]); }
    CC.riwayat(ctx, 'alias_simpan', 'Alias_Material', p.id || row.id, '', row, ''); return { ok: true };
  }
});
CC.aksi('gedung.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db; CC.wajib(p, [['kode', 'Kode'], ['label', 'Label']]);
    var kode = CC.u.t(p.kode).toUpperCase(), row = { label: CC.u.t(p.label), kategori: p.kategori === 'dikelola' ? 'dikelola' : 'luar', lantai: CC.u.t(p.lantai), pola_nama: CC.u.t(p.pola_nama), urutan: +p.urutan || 9, aktif: p.aktif === false ? 'FALSE' : 'TRUE' };
    var lama = db.get('Master_Gedung', kode);
    if (lama) db.update('Master_Gedung', kode, row); else { row.kode = kode; db.insert('Master_Gedung', [row]); }
    CC.riwayat(ctx, 'gedung_simpan', 'Master_Gedung', kode, lama, row, ''); return { ok: true };
  }
});

/* ---------------- Project (Admin) ---------------- */
CC.aksi('project.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, f = {};
    if (!u.t(p.nama)) f.nama = 'Nama project wajib diisi.';
    var g = p.gedung === 'lain' ? '' : CC.h.gedungKode(M, p.gedung); if (p.gedung !== 'lain' && !g) f.gedung = 'Pilih gedung atau "Gedung lain".';
    var batch = (p.batch || []).filter(function (b) { return u.t(b.kode_batch) || u.t(b.tanggal_r); });
    if (!batch.length) f.batch = 'Tambahkan minimal satu Production Order.';
    batch.forEach(function (b, i) { if (!u.t(b.kode_batch)) f['batch_' + i] = 'Kode batch PO ' + (i + 1) + ' kosong.'; if (!/^\d{4}-\d{2}-\d{2}$/.test(b.tanggal_r || '')) f['batch_' + i] = 'Tanggal R PO ' + (i + 1) + ' belum diisi.'; });
    var jarak = {}; CC.TAHAP.forEach(function (t) { var v = p.jarak ? u.angka(p.jarak[t]) : null; jarak[t] = v === null ? M.jarakBawaan[t] : v; });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian project.', f);
    var id = p.id, lama = id ? db.get('Master_Project', id) : null, waktu = CC.sekarang();
    if (lama && lama.sumber === 'jadwal') throw CC.galat('VALIDATION', 'Project dari tab jadwal diubah lewat sheet, atau adopsi dulu ke aplikasi.');
    var row = { nama: u.t(p.nama), gedung: g, status: p.status || (lama ? lama.status : 'aktif'), target_qty: u.angka(p.target_qty) === null ? '' : u.angka(p.target_qty), target_satuan: u.t(p.target_satuan), target_catatan: u.t(p.target_catatan), jarak_tahap: JSON.stringify(jarak), catatan: u.t(p.catatan), waktu: waktu };
    if (!lama) {
      var dasar = u.slug(row.nama) + (g ? '-' + g : ''), cand = dasar, n = 2; while (db.get('Master_Project', cand)) cand = dasar + '-' + (n++);
      id = cand; row.project_id = id; row.sumber = 'aplikasi'; row.tab_jadwal = ''; row.dibuat_oleh = ctx.user.username; row.tgl_mulai = ''; row.tgl_selesai = ''; row.ditutup_pada = ''; row.alasan_tutup = '';
      db.insert('Master_Project', [row]);
    } else db.update('Master_Project', id, row);
    // batch: nonaktifkan yang tidak ada di daftar, perbarui/tambah sisanya
    var lamaB = db.all('Project_Batch').filter(function (b) { return b.project_id === id && u.bool(b.aktif); }), dipakai = {};
    var tambahB = [];
    batch.forEach(function (b, i) {
      var label = u.t(b.po_label) || (u.t(b.kode_batch) + (u.t(b.jalur) ? ' ' + u.t(b.jalur).toUpperCase() : ''));
      var r = { project_id: id, po_label: label, kode_batch: u.t(b.kode_batch), jalur: u.t(b.jalur).toUpperCase(), tanggal_r: b.tanggal_r, medium_tipe: u.t(b.medium_tipe), medium_bets: u.angka(b.medium_bets) === null ? '' : u.angka(b.medium_bets), aktif: 'TRUE' };
      if (b.id && lamaB.some(function (x) { return x.id === b.id; })) { db.update('Project_Batch', b.id, r); dipakai[b.id] = 1; } else { r.id = CC.id('PB'); r.status = 'rencana'; r.target = u.angka(b.target) === null ? '' : u.angka(b.target); r.tanggal_tahap = ''; tambahB.push(r); }
    });
    lamaB.forEach(function (b) { if (!dipakai[b.id]) db.update('Project_Batch', b.id, { aktif: 'FALSE' }); });
    if (tambahB.length) db.insert('Project_Batch', tambahB);
    // template: ganti (nonaktifkan lama, tambah baru)
    if (p.template) {
      db.all('Project_Template').filter(function (t) { return t.project_id === id && u.bool(t.aktif); }).forEach(function (t) { db.update('Project_Template', t.id, { aktif: 'FALSE' }); });
      var tambahT = [];
      p.template.forEach(function (t) { var q = u.angka(t.jumlah); if (!u.t(t.nama_di_jadwal) || !q || CC.TAHAP.indexOf(t.tahap) === -1) return; tambahT.push({ id: CC.id('TP'), project_id: id, nama_di_jadwal: u.t(t.nama_di_jadwal), tahap: t.tahap, jumlah: q, aktif: 'TRUE' }); });
      if (tambahT.length) db.insert('Project_Template', tambahT);
    }
    CC.riwayat(ctx, lama ? 'project_ubah' : 'project_buat', 'Project', id, lama ? { nama: lama.nama, gedung: lama.gedung } : '', { nama: row.nama, gedung: g, po: batch.length, template: (p.template || []).length }, '');
    return { id: id };
  }
});
CC.aksi('project.ubah', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, lama = db.get('Master_Project', p.id); if (!lama) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
    var patch = {}, f = {};
    if (p.gedung !== undefined) { var g = p.gedung === '' || p.gedung === 'lain' ? '' : CC.h.gedungKode(M, p.gedung); if (p.gedung && p.gedung !== 'lain' && !g) f.gedung = 'Gedung tidak dikenal.'; patch.gedung = g; }
    if (p.nama !== undefined && lama.sumber !== 'jadwal') { if (!u.t(p.nama)) f.nama = 'Nama project wajib diisi.'; else patch.nama = u.t(p.nama); }
    if (p.status && ['rencana', 'aktif', 'selesai'].indexOf(p.status) > -1) patch.status = p.status;
    if (p.catatan !== undefined) patch.catatan = u.t(p.catatan);
    if (p.target_qty !== undefined) { var q = u.angka(p.target_qty); if (u.t(p.target_qty) && q === null) f.target_qty = 'Target harus angka.'; patch.target_qty = q === null ? '' : q; }
    if (p.target_satuan !== undefined) patch.target_satuan = u.t(p.target_satuan);
    if (p.target_catatan !== undefined) patch.target_catatan = u.t(p.target_catatan);
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian project.', f);
    var sebelum = {}; Object.keys(patch).forEach(function (k) { sebelum[k] = lama[k]; });
    db.update('Master_Project', p.id, patch); CC.riwayat(ctx, 'project_ubah', 'Project', p.id, sebelum, patch, p.alasan || ''); return { ok: true };
  }
});
/* Satu Production Order project aplikasi: tambah (Tanggal R + jarak tahap) atau ubah kode, target, status, dan tanggal per tahap. */
CC.aksi('project.po', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, x = db.get('Master_Project', p.id), re = /^\d{4}-\d{2}-\d{2}$/, f = {};
    if (!x) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
    if (x.sumber === 'jadwal') throw CC.galat('VALIDATION', 'Project dari tab jadwal diubah lewat sheet, atau adopsi dulu ke aplikasi.');
    var semua = db.all('Project_Batch').filter(function (b) { return b.project_id === x.project_id && u.bool(b.aktif); });
    var lama = p.po ? semua.filter(function (b) { return b.id === p.po; })[0] : null;
    if (p.po && !lama) throw CC.galat('NOT_FOUND', 'Production Order tidak ditemukan.');
    var kb = u.t(p.kode_batch !== undefined ? p.kode_batch : lama && lama.kode_batch), jalur = u.t(p.jalur !== undefined ? p.jalur : lama && lama.jalur).toUpperCase();
    if (!kb) f.kode_batch = 'Kode PO / batch wajib diisi.';
    var status = p.status || (lama && lama.status) || 'rencana'; if (['rencana', 'berjalan', 'selesai', 'batal'].indexOf(status) === -1) f.status = 'Status PO tidak dikenal.';
    var target = p.target === undefined ? (lama ? lama.target : '') : (u.t(p.target) === '' ? '' : u.angka(p.target)); if (target === null) f.target = 'Target harus angka.';
    var row = { kode_batch: kb, jalur: jalur, status: status, target: target, po_label: kb + (jalur ? ' ' + jalur : '') };
    if (p.tanggal) {
      var tt = {}; CC.TAHAP.forEach(function (tp) { var v = u.t(p.tanggal[tp]); if (!v) return; if (!re.test(v)) f['tgl_' + tp] = 'Tanggal ' + tp + ' tidak valid.'; else tt[tp] = v; });
      if (!Object.keys(tt).length) f.tanggal = 'Isi minimal satu tanggal tahap.';
      row.tanggal_tahap = JSON.stringify(tt); row.tanggal_r = tt.R || tt[CC.TAHAP.filter(function (tp) { return tt[tp]; })[0]] || '';
    } else if (!lama) {
      if (!re.test(p.tanggal_r || '')) f.tanggal_r = 'Tanggal R wajib diisi.';
      row.tanggal_r = p.tanggal_r; row.tanggal_tahap = '';
    }
    if (p.medium_tipe !== undefined) row.medium_tipe = u.t(p.medium_tipe);
    if (p.medium_bets !== undefined) row.medium_bets = u.angka(p.medium_bets) === null ? '' : u.angka(p.medium_bets);
    if (kb && semua.some(function (b) { return b.id !== (lama && lama.id) && u.low(b.po_label) === u.low(row.po_label) && u.low(b.status) !== 'batal'; })) f.kode_batch = 'PO "' + row.po_label + '" sudah ada di project ini.';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa isian Production Order.', f);
    if (lama) {
      var sebelum = { kode_batch: lama.kode_batch, status: lama.status, target: lama.target, tanggal: CC.model.tglTahap(lama, u.json(x.jarak_tahap, null) || M.jarakBawaan) };
      db.update('Project_Batch', lama.id, row);
      CC.riwayat(ctx, 'po_ubah', 'Project', x.project_id, sebelum, { po: row.po_label, status: status, target: target, tanggal: p.tanggal || '' }, p.alasan || 'ubah PO ' + row.po_label);
      return { id: lama.id };
    }
    row.id = CC.id('PB'); row.project_id = x.project_id; row.aktif = 'TRUE'; if (row.medium_tipe === undefined) row.medium_tipe = ''; if (row.medium_bets === undefined) row.medium_bets = '';
    db.insert('Project_Batch', [row]);
    CC.riwayat(ctx, 'po_tambah', 'Project', x.project_id, '', { po: row.po_label, tanggal_r: row.tanggal_r, target: target, medium: row.medium_tipe }, p.alasan || 'tambah PO ' + row.po_label);
    return { id: row.id };
  }
});
/* Kebutuhan RawMat per batch per tahap (template) project aplikasi: diganti seluruhnya. */
CC.aksi('project.template', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u, x = db.get('Master_Project', p.id); if (!x) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
    if (x.sumber === 'jadwal') throw CC.galat('VALIDATION', 'Project dari tab jadwal diubah lewat sheet, atau adopsi dulu ke aplikasi.');
    var lama = db.all('Project_Template').filter(function (t) { return t.project_id === x.project_id && u.bool(t.aktif); });
    lama.forEach(function (t) { db.update('Project_Template', t.id, { aktif: 'FALSE' }); });
    var baru = [];
    (p.template || []).forEach(function (t) { var q = u.angka(t.jumlah); if (!u.t(t.nama_di_jadwal) || !q || q < 0 || CC.TAHAP.indexOf(t.tahap) === -1) return; baru.push({ id: CC.id('TP'), project_id: x.project_id, nama_di_jadwal: u.t(t.nama_di_jadwal), tahap: t.tahap, jumlah: q, aktif: 'TRUE' }); });
    if (baru.length) db.insert('Project_Template', baru);
    CC.riwayat(ctx, 'template_ubah', 'Project', x.project_id, { baris: lama.length }, { baris: baru.length, material: u.unik(baru.map(function (t) { return t.nama_di_jadwal; })).length }, p.alasan || 'ubah kebutuhan RawMat per tahap');
    return { baris: baru.length };
  }
});
CC.aksi('project.tutup', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, lama = db.get('Master_Project', p.id); if (!lama) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
    if (p.buka) { db.update('Master_Project', p.id, { status: 'aktif', ditutup_pada: '', alasan_tutup: '' }); CC.riwayat(ctx, 'project_buka', 'Project', p.id, { status: lama.status }, { status: 'aktif' }, p.alasan || ''); return { ok: true }; }
    if (!CC.u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan penutupan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    db.update('Master_Project', p.id, { status: 'selesai', ditutup_pada: CC.sekarang(), alasan_tutup: CC.u.t(p.alasan) });
    CC.riwayat(ctx, 'project_tutup', 'Project', p.id, { status: lama.status }, { status: 'selesai' }, p.alasan); return { ok: true };
  }
});
CC.aksi('project.adopsi', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, x = M.pMap[p.id]; if (!x) throw CC.galat('NOT_FOUND', 'Project tidak ditemukan.');
    if (x.sumber !== 'jadwal') throw CC.galat('VALIDATION', 'Project ini sudah dikelola aplikasi.');
    var tahap = M.tahap.filter(function (t) { return t.pid === x.id && t.po && t.tahap !== 'KEGIATAN'; }), perPO = u.kelompok(tahap, function (t) { return t.po; });
    var jarakKumpul = {}, batch = [];
    Object.keys(perPO).forEach(function (po) { var r = perPO[po].filter(function (t) { return t.tahap === 'R'; }).sort(function (a, b) { return a.tg < b.tg ? -1 : 1; })[0] || perPO[po].sort(function (a, b) { return a.tg < b.tg ? -1 : 1; })[0]; var tt = {}; perPO[po].forEach(function (t) { if (!tt[t.tahap]) tt[t.tahap] = t.tg; }); batch.push({ po: po, kb: r.kb, jalur: r.jalur, r: r.tg, tt: tt }); perPO[po].forEach(function (t) { (jarakKumpul[t.tahap] = jarakKumpul[t.tahap] || []).push(u.selisihHari(r.tg, t.tg)); }); });
    var jarak = {}; CC.TAHAP.forEach(function (t) { var a = (jarakKumpul[t] || []).sort(function (q, w) { return q - w; }); jarak[t] = a.length ? a[Math.floor(a.length / 2)] : M.jarakBawaan[t]; });
    var keb = M.keb.filter(function (k) { return k.pid === x.id; }), nB = Math.max(1, batch.length), templ = {};
    keb.forEach(function (k) { var t = k.tahap || 'R'; var key = k.nama + '|' + t; templ[key] = (templ[key] || 0) + k.q; });
    db.update('Master_Project', x.id, { sumber: 'diadopsi', jarak_tahap: JSON.stringify(jarak) });
    db.insert('Project_Batch', batch.map(function (b) { return { id: CC.id('PB'), project_id: x.id, po_label: b.po, kode_batch: b.kb || b.po, jalur: b.jalur || '', tanggal_r: b.r, medium_tipe: '', medium_bets: '', aktif: 'TRUE', status: 'rencana', target: '', tanggal_tahap: JSON.stringify(b.tt) }; }));
    var tRows = Object.keys(templ).map(function (k) { var i = k.lastIndexOf('|'); return { id: CC.id('TP'), project_id: x.id, nama_di_jadwal: k.slice(0, i), tahap: k.slice(i + 1), jumlah: u.bulat(templ[k] / nB, 3), aktif: 'TRUE' }; });
    if (tRows.length) db.insert('Project_Template', tRows);
    CC.riwayat(ctx, 'project_adopsi', 'Project', x.id, { sumber: 'jadwal' }, { sumber: 'diadopsi', po: batch.length, template: tRows.length }, 'Diadopsi dari ' + x.tab);
    return { po: batch.length, template: tRows.length, catatan: 'Template dihitung sebagai rata-rata per batch. Periksa angka per tahap sebelum dipakai.' };
  }
});

/* ---------------- Stok awal & Saldo Cepat ---------------- */
CC.aksi('stokawal.impor', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, dry = !!p.dryRun, lap = [], valid = [];
    (p.rows || []).forEach(function (r, i) {
      var e = [], g = CC.h.gedungKode(M, r.gedung), kd = u.t(r.kode), q = u.angka(r.jumlah), tg = u.t(r.tanggal_hitung);
      if (/^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}$/.test(tg)) { var k = u.tanggalSelesai(u.tanggalKandidat(tg), { pola: 'dm' }); tg = k.iso || tg; }
      if (!g || !M.gMap[g] || M.gMap[g].kategori !== 'dikelola') e.push('Gedung tidak dikenal/bukan gedung dikelola');
      if (!M.material[kd]) e.push('Kode "' + kd + '" tidak ada di master');
      if (q === null || q < 0) e.push('Jumlah tidak valid');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tg)) e.push('Tanggal hitung tidak valid');
      if (e.length) { lap.push({ baris: i + 1, kode: kd, status: 'ditolak', pesan: e.join('; ') }); return; }
      valid.push({ id: CC.id('SA'), gedung: g, kode_material: kd, jumlah: q, satuan: M.material[kd].satuan, tanggal_hitung: tg, arr: u.t(r.arr), lokasi: u.t(r.lokasi), rak: u.t(r.rak), sumber: p.sumber || 'impor', sesi_opname_id: '', aktif: 'TRUE', dicatat_oleh: ctx.user.username, waktu: CC.sekarang() });
      lap.push({ baris: i + 1, kode: kd, status: 'valid', g: g, q: q, tg: tg });
    });
    if (!dry && valid.length) {
      // baris lama untuk gedung+kode+tanggal yang sama dinonaktifkan (impor ulang = ganti)
      var kunci = {}; valid.forEach(function (v) { kunci[v.gedung + '|' + v.kode_material + '|' + v.tanggal_hitung] = 1; });
      db.all('Stok_Awal').forEach(function (s) { if (u.bool(s.aktif) && kunci[s.gedung + '|' + s.kode_material + '|' + s.tanggal_hitung]) db.update('Stok_Awal', s.id, { aktif: 'FALSE' }); });
      db.insert('Stok_Awal', valid);
      CC.riwayat(ctx, 'stok_awal_' + (p.sumber || 'impor'), 'Stok_Awal', '', '', { baris: valid.length }, '');
    }
    return { dryRun: dry, valid: valid.length, ditolak: lap.length - valid.length, laporan: lap };
  }
});
CC.aksi('stokawal.nonaktif', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) { var db = CC.env.db, r = db.get('Stok_Awal', p.id); if (!r) throw CC.galat('NOT_FOUND', 'Baris stok awal tidak ditemukan.'); if (!CC.u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan wajib diisi.', { alasan: 'Alasan wajib diisi.' }); db.update('Stok_Awal', p.id, { aktif: 'FALSE' }); CC.riwayat(ctx, 'stok_awal_nonaktif', 'Stok_Awal', p.id, r, { aktif: 'FALSE' }, p.alasan); return { ok: true }; }
});
CC.aksi('saldo.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, rows = p.rows || [p], dry = !!p.dryRun, lap = [], ok = [];
    rows.forEach(function (r, i) {
      var e = [], g = CC.h.gedungKode(M, r.gedung), q = u.angka(r.jumlah), tg = u.t(r.tanggal_saldo);
      if (/^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}$/.test(tg)) tg = u.tanggalSelesai(u.tanggalKandidat(tg), { pola: 'dm' }).iso || tg;
      if (!g || !M.gMap[g]) e.push('Gedung tidak dikenal'); if (!u.t(r.nama_di_jadwal) && !u.t(r.kode_barang)) e.push('Isi Nama di Jadwal atau Kode Barang'); if (q === null || q < 0) e.push('Jumlah tidak valid');
      if (tg && !/^\d{4}-\d{2}-\d{2}$/.test(tg)) e.push('Tanggal saldo tidak valid');
      if (u.t(r.kode_barang) && !M.material[u.t(r.kode_barang)]) e.push('Kode "' + r.kode_barang + '" tidak ada di master');
      if (e.length) { lap.push({ baris: i + 1, status: 'ditolak', pesan: e.join('; '), kode: r.kode_barang || r.nama_di_jadwal }); return; }
      ok.push({ id: CC.id('SC'), gedung: g, nama_di_jadwal: u.t(r.nama_di_jadwal), kode_barang: u.t(r.kode_barang), nama_barang: u.t(r.nama_barang) || ((M.material[u.t(r.kode_barang)] || {}).nama || ''), jumlah: q, satuan: u.t(r.satuan) || ((M.material[u.t(r.kode_barang)] || {}).satuan || ''), minimum: u.angka(r.minimum) === null ? '' : u.angka(r.minimum), arr: u.t(r.arr), lokasi: u.t(r.lokasi), rak: u.t(r.rak), tanggal_saldo: tg || CC.hariIni(), sumber: 'manual', aktif: 'TRUE', oleh: ctx.user.username, waktu: CC.sekarang() });
      lap.push({ baris: i + 1, status: 'valid', kode: r.kode_barang || r.nama_di_jadwal });
    });
    if (rows.length === 1 && lap[0].status === 'ditolak') throw CC.galat('VALIDATION', lap[0].pesan);
    if (!dry && ok.length) { db.insert('Saldo_Cepat', ok); CC.riwayat(ctx, rows.length > 1 ? 'saldo_impor' : 'saldo_tambah', 'Saldo_Cepat', ok.length === 1 ? ok[0].id : '', '', { baris: ok.length }, ''); }
    return { dryRun: dry, valid: ok.length, ditolak: lap.length - ok.length, laporan: lap };
  }
});
CC.aksi('saldo.nonaktif', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) { var db = CC.env.db, r = db.get('Saldo_Cepat', p.id); if (!r) throw CC.galat('NOT_FOUND', 'Baris saldo tidak ditemukan.'); if (r.sumber === 'sheet') throw CC.galat('VALIDATION', 'Baris dari sheet diubah di sheet sumber.'); db.update('Saldo_Cepat', p.id, { aktif: p.aktif ? 'TRUE' : 'FALSE' }); CC.riwayat(ctx, p.aktif ? 'saldo_aktifkan' : 'saldo_nonaktif', 'Saldo_Cepat', p.id, { aktif: r.aktif }, { aktif: p.aktif ? 'TRUE' : 'FALSE' }, ''); return { ok: true }; }
});

/* ---------------- Stok Opname (FR-26) ---------------- */
CC.aksi('opname.buka', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, f = {}, g = CC.h.gedungKode(M, p.gedung);
    if (!g || !M.gMap[g] || M.gMap[g].kategori !== 'dikelola') f.gedung = 'Pilih gedung yang dikelola.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal || '')) f.tanggal = 'Tanggal hitung wajib diisi.'; else if (p.tanggal > M.hariIni) f.tanggal = 'Tanggal hitung tidak boleh di masa depan.';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
    if (db.all('Opname_Sesi').some(function (s) { return s.gedung === g && (s.status === 'draf' || s.status === 'diajukan'); })) throw CC.galat('VALIDATION', 'Masih ada sesi opname terbuka di gedung ini. Selesaikan atau batalkan dulu.');
    var jenis = p.cakupan || 'semua', nilai = u.low(p.nilai);
    var kd = u.unik(Object.keys(M.material).filter(function (k) { return M.material[k].aktif; }).concat(Object.keys(M.awal).filter(function (k) { return k.indexOf(g + '|') === 0; }).map(function (k) { return k.split('|')[1]; })));
    kd = kd.filter(function (k) {
      var m = M.material[k] || {}, a = M.awal[g + '|' + k];
      if (jenis === 'kategori') return u.low(m.kategori) === nilai;
      if (jenis === 'lokasi') return a && a.rinci.some(function (r) { return u.low(r.lok).indexOf(nilai) > -1; });
      if (jenis === 'rak') return a && a.rinci.some(function (r) { return u.low(r.rak) === nilai; });
      return true;
    });
    if (!kd.length) throw CC.galat('VALIDATION', 'Tidak ada material dalam cakupan ini.');
    var id = 'OP-' + p.tanggal.replace(/-/g, '') + '-' + CC.env.uuid().replace(/-/g, '').slice(0, 4).toUpperCase();
    db.insert('Opname_Sesi', [{ sesi_id: id, gedung: g, tanggal_hitung: p.tanggal, cakupan: jenis === 'semua' ? 'Semua material' : jenis + ': ' + p.nilai, status: 'draf', dibuat_oleh: ctx.user.username, dibuat_waktu: CC.sekarang(), diajukan_oleh: '', diajukan_waktu: '', diputuskan_oleh: '', diputuskan_waktu: '', catatan: u.t(p.catatan) }]);
    db.insert('Opname_Detail', kd.sort(function (a, b) { return ((M.material[a] || {}).nama || a).localeCompare((M.material[b] || {}).nama || b); }).map(function (k, i) {
      var m = M.material[k] || {}, a = M.awal[g + '|' + k], st = CC.model.stok(M, g, k, '', p.tanggal);
      return { id: id + '-' + (i + 1), sesi_id: id, kode_material: k, nama: m.nama || k, satuan: m.satuan || '', arr: a ? u.unik(a.rinci.map(function (r) { return r.arr; }).filter(Boolean)).join(', ') : '', lokasi: a ? u.unik(a.rinci.map(function (r) { return r.lok; }).filter(Boolean)).join(', ') : '', rak: a ? u.unik(a.rinci.map(function (r) { return r.rak; }).filter(Boolean)).join(', ') : '', stok_buku: st.asal === 'buku' ? st.s : '', jumlah_fisik: '', selisih: '', keputusan: '', alasan: '', tx_key_penyesuaian: '', baru: 'FALSE', punya_buku: st.asal === 'buku' ? 'TRUE' : 'FALSE', urutan: i + 1 };
    }));
    CC.riwayat(ctx, 'opname_buka', 'Opname_Sesi', id, '', { gedung: g, tanggal: p.tanggal, material: kd.length }, '');
    return { id: id, n: kd.length };
  }
});
CC.aksi('opname.simpan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, s = db.get('Opname_Sesi', p.id);
    if (!s) throw CC.galat('NOT_FOUND', 'Sesi tidak ditemukan.'); if (s.status !== 'draf') throw CC.galat('VALIDATION', 'Sesi sudah diajukan; hitungan tidak bisa diubah.');
    var n = 0, f = {};
    (p.baris || []).forEach(function (b) {
      var r = db.get('Opname_Detail', b.id); if (!r || r.sesi_id !== s.sesi_id) return;
      var v = u.t(b.fisik) === '' ? '' : u.angka(b.fisik);
      if (v !== '' && (v === null || v < 0)) { f['fisik_' + b.id] = 'Jumlah fisik harus angka ≥ 0.'; return; }
      var patch = { jumlah_fisik: v }; if (b.arr !== undefined) patch.arr = u.t(b.arr); if (b.lok !== undefined) patch.lokasi = u.t(b.lok); if (b.rak !== undefined) patch.rak = u.t(b.rak);
      if (u.s(r.jumlah_fisik) !== u.s(v) || (b.arr !== undefined && u.t(r.arr) !== u.t(b.arr)) || (b.lok !== undefined && u.t(r.lokasi) !== u.t(b.lok)) || (b.rak !== undefined && u.t(r.rak) !== u.t(b.rak))) { db.update('Opname_Detail', b.id, patch); n++; }
    });
    var urut = db.all('Opname_Detail').filter(function (d) { return d.sesi_id === s.sesi_id; }).length;
    (p.tambah || []).forEach(function (b, i) {
      var m = M.material[u.t(b.kd)]; if (!m) { f['tambah_' + i] = 'Kode "' + b.kd + '" tidak ada di master.'; return; }
      var v = u.angka(b.fisik), st = CC.model.stok(M, s.gedung, m.kode, '', s.tanggal_hitung); urut++;
      db.insert('Opname_Detail', [{ id: s.sesi_id + '-B' + urut, sesi_id: s.sesi_id, kode_material: m.kode, nama: m.nama, satuan: m.satuan, arr: u.t(b.arr), lokasi: u.t(b.lok), rak: u.t(b.rak), stok_buku: st.asal === 'buku' ? st.s : '', jumlah_fisik: v === null ? '' : v, selisih: '', keputusan: '', alasan: '', tx_key_penyesuaian: '', baru: 'TRUE', punya_buku: st.asal === 'buku' ? 'TRUE' : 'FALSE', urutan: urut }]); n++;
    });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa baris yang ditandai.', f);
    if (n) CC.riwayat(ctx, 'opname_hitung', 'Opname_Sesi', s.sesi_id, '', { baris: n }, '');
    return { n: n };
  }
});
CC.aksi('opname.ajukan', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, s = db.get('Opname_Sesi', p.id);
    if (!s || s.status !== 'draf') throw CC.galat('VALIDATION', 'Hanya sesi draf yang bisa diajukan.');
    var det = db.all('Opname_Detail').filter(function (d) { return d.sesi_id === s.sesi_id; }), dihitung = 0;
    // stok buku dihitung per material (baris bisa lebih dari satu untuk material yang sama: dijumlahkan)
    var perKd = u.kelompok(det.filter(function (d) { return u.t(d.jumlah_fisik) !== ''; }), function (d) { return d.kode_material; });
    det.forEach(function (d) {
      if (u.t(d.jumlah_fisik) === '') { db.update('Opname_Detail', d.id, { keputusan: 'belum dihitung', selisih: '' }); return; }
      var st = CC.model.stok(M, s.gedung, d.kode_material, '', s.tanggal_hitung), grup = perKd[d.kode_material], pertama = grup[0].id === d.id;
      var fisikGrup = grup.reduce(function (a, x) { return a + (u.num(x.jumlah_fisik) || 0); }, 0);
      var buku = st.asal === 'buku' ? st.s : null;
      db.update('Opname_Detail', d.id, { stok_buku: pertama && buku !== null ? buku : '', punya_buku: buku !== null ? 'TRUE' : 'FALSE', selisih: pertama ? (buku !== null ? u.bulat(fisikGrup - buku) : '') : 0, keputusan: 'menunggu' });
      dihitung++;
    });
    if (!dihitung) throw CC.galat('VALIDATION', 'Belum ada baris yang dihitung.');
    db.update('Opname_Sesi', s.sesi_id, { status: 'diajukan', diajukan_oleh: ctx.user.username, diajukan_waktu: CC.sekarang() });
    CC.riwayat(ctx, 'opname_ajukan', 'Opname_Sesi', s.sesi_id, { status: 'draf' }, { status: 'diajukan', dihitung: dihitung }, '');
    return { dihitung: dihitung };
  }
});
CC.aksi('opname.putuskan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), db = CC.env.db, u = CC.u, s = db.get('Opname_Sesi', p.id);
    if (!s || s.status !== 'diajukan') throw CC.galat('VALIDATION', 'Sesi tidak dalam status diajukan.');
    var det = db.all('Opname_Detail').filter(function (d) { return d.sesi_id === s.sesi_id; }), putus = {};
    (p.keputusan || []).forEach(function (k) { putus[k.id] = k; });
    if (p.semua) det.forEach(function (d) { if (d.keputusan === 'menunggu') putus[d.id] = { id: d.id, setuju: p.semua === 'setuju', alasan: p.alasan }; });
    var setuju = 0, tolak = 0, waktu = CC.sekarang(), perKd = u.kelompok(det.filter(function (d) { return d.keputusan === 'menunggu'; }), function (d) { return d.kode_material; });
    Object.keys(perKd).forEach(function (kd) {
      var grup = perKd[kd], kep = putus[grup[0].id]; if (!kep) return;
      if (!kep.setuju && !u.t(kep.alasan)) throw CC.galat('VALIDATION', 'Penolakan wajib beralasan (' + grup[0].nama + ').');
      if (!kep.setuju) { grup.forEach(function (d) { db.update('Opname_Detail', d.id, { keputusan: 'ditolak', alasan: u.t(kep.alasan) }); }); tolak++; return; }
      var m = M.material[kd] || { nama: grup[0].nama, satuan: grup[0].satuan }, txKey = '';
      if (u.bool(grup[0].punya_buku)) {
        var sel = u.num(grup[0].selisih) || 0;
        if (sel !== 0) {
          txKey = 'APP-OPN-' + s.tanggal_hitung.replace(/-/g, '') + '-' + CC.env.uuid().replace(/-/g, '').slice(0, 6).toUpperCase();
          db.insert('Transaksi_Aplikasi', [{ tx_key: txKey, jenis: 'penyesuaian_opname', tanggal: s.tanggal_hitung, kode: kd, nama: m.nama, jumlah: sel, satuan: m.satuan, lokasi: grup[0].lokasi, rak: grup[0].rak, gedung_stok: s.gedung, gedung_tujuan: '', arr: grup[0].arr, no_gin: '', lot: '', keperluan: 'Penyesuaian stok opname ' + s.sesi_id, project_id: '', po_label: '', status: 'aktif', sesi_opname_id: s.sesi_id, alasan_batal: '', dibuat_oleh: ctx.user.username, waktu: waktu }]);
        }
      } else {
        // opname pertama untuk material ini di gedung: hasil hitung menjadi stok awal
        txKey = 'SA:' + s.sesi_id + ':' + kd;
        db.insert('Stok_Awal', grup.map(function (d) { return { id: CC.id('SA'), gedung: s.gedung, kode_material: kd, jumlah: u.num(d.jumlah_fisik) || 0, satuan: m.satuan, tanggal_hitung: s.tanggal_hitung, arr: d.arr, lokasi: d.lokasi, rak: d.rak, sumber: 'opname', sesi_opname_id: s.sesi_id, aktif: 'TRUE', dicatat_oleh: ctx.user.username, waktu: waktu }; }));
      }
      grup.forEach(function (d) { db.update('Opname_Detail', d.id, { keputusan: 'disetujui', alasan: u.t(kep.alasan), tx_key_penyesuaian: txKey }); });
      setuju++;
    });
    var sisa = db.all('Opname_Detail').filter(function (d) { return d.sesi_id === s.sesi_id && d.keputusan === 'menunggu'; }).length;
    if (!sisa) db.update('Opname_Sesi', s.sesi_id, { status: 'selesai', diputuskan_oleh: ctx.user.username, diputuskan_waktu: waktu });
    CC.riwayat(ctx, 'opname_putuskan', 'Opname_Sesi', s.sesi_id, '', { disetujui: setuju, ditolak: tolak, sisa: sisa }, p.alasan || '');
    return { disetujui: setuju, ditolak: tolak, sisa: sisa };
  }
});
CC.aksi('opname.batalPenyesuaian', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u, d = db.get('Opname_Detail', p.id); if (!d || d.keputusan !== 'disetujui') throw CC.galat('VALIDATION', 'Hanya penyesuaian yang disetujui yang bisa dibatalkan.');
    if (!u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan pembatalan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    var key = d.tx_key_penyesuaian;
    if (key && key.indexOf('SA:') === 0) db.all('Stok_Awal').forEach(function (s) { if (s.sesi_opname_id === d.sesi_id && s.kode_material === d.kode_material && u.bool(s.aktif)) db.update('Stok_Awal', s.id, { aktif: 'FALSE' }); });
    else if (key) db.update('Transaksi_Aplikasi', key, { status: 'dibatalkan', alasan_batal: u.t(p.alasan) });
    db.all('Opname_Detail').filter(function (x) { return x.sesi_id === d.sesi_id && x.kode_material === d.kode_material && x.keputusan === 'disetujui'; }).forEach(function (x) { db.update('Opname_Detail', x.id, { keputusan: 'dibatalkan', alasan: u.t(p.alasan) }); });
    CC.riwayat(ctx, 'opname_batal_penyesuaian', 'Opname_Detail', p.id, { keputusan: 'disetujui', tx: key }, { keputusan: 'dibatalkan' }, p.alasan);
    return { ok: true };
  }
});
CC.aksi('opname.batal', {
  roles: CC.PENULIS, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, s = db.get('Opname_Sesi', p.id); if (!s || (s.status !== 'draf' && s.status !== 'diajukan')) throw CC.galat('VALIDATION', 'Sesi ini tidak bisa dibatalkan.');
    if (s.status === 'diajukan' && ctx.user.peran !== 'admin') throw CC.galat('FORBIDDEN', 'Sesi yang sudah diajukan hanya bisa dibatalkan Admin.');
    if (!CC.u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    db.update('Opname_Sesi', s.sesi_id, { status: 'dibatalkan', catatan: CC.u.t((s.catatan ? s.catatan + ' · ' : '') + 'Dibatalkan: ' + p.alasan) });
    CC.riwayat(ctx, 'opname_batal', 'Opname_Sesi', s.sesi_id, { status: s.status }, { status: 'dibatalkan' }, p.alasan); return { ok: true };
  }
});

/* ---------------- Mode, setting, pengguna, cadangan (Admin) ---------------- */
CC.aksi('mode.ubah', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var M = CC.h.M(), S = M.S;
    if (!CC.u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    if (p.mode === 'golive') {
      if (S.mode === 'golive') throw CC.galat('VALIDATION', 'Aplikasi sudah go-live.');
      if (p.konfirmasi !== 'GO-LIVE') throw CC.galat('VALIDATION', 'Ketik GO-LIVE untuk mengonfirmasi.', { konfirmasi: 'Ketik GO-LIVE.' });
      var sjx = CC.h.sinkron(); if (!sjx || sjx.status !== 'berhasil') throw CC.galat('VALIDATION', 'Sinkron terakhir harus berhasil lebih dulu. Jalankan Sinkron sekarang.');
      CC.setSetting(ctx, 'mode', 'golive'); CC.setSetting(ctx, 'input_aplikasi', 'aktif');
      CC.riwayat(ctx, 'mode_golive', 'Setting', 'mode', { mode: S.mode }, { mode: 'golive', peringatan: CC.h.cekGoLive(M).filter(function (c) { return !c.ok; }).map(function (c) { return c.teks; }) }, p.alasan);
      return { mode: 'golive' };
    }
    if (p.mode === 'trial') {
      if (S.mode === 'trial') throw CC.galat('VALIDATION', 'Aplikasi sudah dalam mode trial.');
      if (p.konfirmasi !== 'TRIAL') throw CC.galat('VALIDATION', 'Ketik TRIAL untuk mengonfirmasi.', { konfirmasi: 'Ketik TRIAL.' });
      CC.setSetting(ctx, 'mode', 'trial'); CC.riwayat(ctx, 'mode_trial', 'Setting', 'mode', { mode: 'golive' }, { mode: 'trial' }, p.alasan);
      return { mode: 'trial', peringatan: 'Transaksi yang tercatat di dua tempat (spreadsheet dan aplikasi) dapat terhitung dua kali. Pemeriksaan kembar lintas jalur berjalan otomatis setelah sinkron berikutnya.' };
    }
    throw CC.galat('VALIDATION', 'Mode tidak dikenal.');
  }
});
CC.SETTING_BOLEH = ['input_aplikasi', 'tanggal_acuan', 'tahun_data', 'id_sumber_transaksi', 'id_sumber_jadwal', 'interval_sinkron', 'ambang_masuk_tertinggal', 'ambang_ir_hari', 'jendela_dashboard', 'sesi_jam', 'pin_maks_gagal', 'pin_kunci_menit', 'jam_kerja', 'alias_tab', 'tanggal_ambigu', 'wa_supervisor', 'nama_instansi', 'jarak_tahap_bawaan'];
CC.aksi('setting.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var n = 0, sebelum = {}, sesudah = {}, S = CC.setting();
    Object.keys(p.nilai || {}).forEach(function (k) {
      if (CC.SETTING_BOLEH.indexOf(k) === -1) return; var v = CC.u.t(p.nilai[k]);
      if ((k === 'id_sumber_transaksi' || k === 'id_sumber_jadwal') && v) v = CC.sinkron.ambilId(v);
      if (k === 'alias_tab' || k === 'jarak_tahap_bawaan') { if (v && CC.u.json(v, null) === null) throw CC.galat('VALIDATION', k + ' harus JSON yang valid.'); }
      if (k === 'tanggal_acuan' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw CC.galat('VALIDATION', 'Tanggal acuan harus yyyy-mm-dd atau kosong.');
      if (CC.setSetting(ctx, k, v)) { sebelum[k] = S[k]; sesudah[k] = v; n++; }
    });
    if (n) CC.riwayat(ctx, 'setting_ubah', 'Setting', Object.keys(sesudah).join(', '), sebelum, sesudah, p.alasan || '');
    return { n: n };
  }
});
CC.aksi('pengguna.simpan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u, f = {}, un = u.low(p.username).replace(/[^a-z0-9._\-]/g, '');
    if (!un) f.username = 'Username wajib (huruf kecil, angka, titik).'; if (!u.t(p.nama)) f.nama = 'Nama wajib diisi.';
    if (CC.PERAN.indexOf(p.peran) === -1) f.peran = 'Pilih peran.'; if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) f.email = 'Email tidak valid.';
    var lama = db.get('Pengguna', un);
    if (!p.ubah && lama) f.username = 'Username sudah dipakai.';
    var emailL = u.low(p.email); if (emailL && db.all('Pengguna').some(function (x) { return x.username !== un && u.low(x.email) === emailL; })) f.email = 'Email sudah dipakai pengguna lain.';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kolom yang ditandai.', f);
    var row = { email: emailL, nama: u.t(p.nama), peran: p.peran, aktif: p.aktif === false ? 'FALSE' : 'TRUE', wa: u.t(p.wa) };
    if (lama) {
      if (un === ctx.user.username && (row.peran !== 'admin' || row.aktif === 'FALSE')) throw CC.galat('VALIDATION', 'Anda tidak bisa menurunkan peran atau menonaktifkan akun sendiri.');
      db.update('Pengguna', un, row); if (lama.peran !== row.peran || lama.aktif !== row.aktif) CC.auth.cabut(un);
      CC.riwayat(ctx, 'pengguna_ubah', 'Pengguna', un, { peran: lama.peran, aktif: lama.aktif, email: lama.email }, row, ''); return { username: un };
    }
    var pin = CC.auth.pinAcak(), salt = CC.env.uuid();
    row.username = un; row.salt = salt; row.pin_hash = CC.auth.hashPin(pin, salt); row.gagal_berturut = 0; row.terkunci_sampai = ''; row.wajib_ganti_pin = 'TRUE'; row.login_terakhir = ''; row.dibuat = CC.sekarang();
    db.insert('Pengguna', [row]); CC.riwayat(ctx, 'pengguna_tambah', 'Pengguna', un, '', { peran: row.peran, email: row.email }, '');
    return { username: un, pinSementara: pin };
  }
});
CC.aksi('pengguna.resetPin', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = db.get('Pengguna', CC.u.low(p.username)); if (!u) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
    var pin = CC.auth.pinAcak(), salt = CC.env.uuid();
    db.update('Pengguna', u.username, { salt: salt, pin_hash: CC.auth.hashPin(pin, salt), wajib_ganti_pin: 'TRUE', gagal_berturut: 0, terkunci_sampai: '' });
    CC.auth.cabut(u.username); CC.riwayat(ctx, 'reset_pin', 'Pengguna', u.username, '', { wajib_ganti_pin: true }, '');
    return { username: u.username, pinSementara: pin };
  }
});
CC.aksi('cadangan.buat', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx) {
    if (!CC.env.drive) throw CC.galat('VALIDATION', 'Cadangan Drive tidak tersedia di mode demo.');
    var b = CC.env.drive.salin('manual');
    CC.env.db.insert('Cadangan_Log', [{ id: CC.id('CB'), waktu: CC.sekarang(), jenis: 'manual', berkas_id: b.id, berkas_nama: b.nama, oleh: ctx.user.username, hasil: 'berhasil' }]);
    CC.riwayat(ctx, 'cadangan_buat', 'Cadangan', b.id, '', { nama: b.nama }, ''); return b;
  }
});
CC.aksi('cadangan.unduh', {
  roles: CC.ADMIN,
  fn: function (ctx) {
    var out = { aplikasi: 'Monitoring Raw Material PBVM', versi: CC.VERSI, dibuat: CC.sekarang(), oleh: ctx.user.username, tabel: {} };
    Object.keys(CC.SKEMA).forEach(function (t) {
      out.tabel[t] = CC.env.db.all(t).map(function (r) { var o = {}; CC.SKEMA[t].kolom.forEach(function (k) { if (t === 'Pengguna' && (k === 'pin_hash' || k === 'salt')) return; o[k] = r[k]; }); return o; });
    });
    return out;
  }
});
CC.aksi('cadangan.pulihkan', {
  roles: CC.ADMIN, tulis: true,
  fn: function (ctx, p) {
    var db = CC.env.db, u = CC.u;
    if (p.konfirmasi !== 'PULIHKAN') throw CC.galat('VALIDATION', 'Ketik PULIHKAN untuk mengonfirmasi.', { konfirmasi: 'Ketik PULIHKAN.' });
    if (!u.t(p.alasan)) throw CC.galat('VALIDATION', 'Alasan wajib diisi.', { alasan: 'Alasan wajib diisi.' });
    var tabel;
    if (p.berkas_id) { if (!CC.env.drive) throw CC.galat('VALIDATION', 'Pemulihan Drive tidak tersedia di mode demo.'); tabel = CC.env.drive.baca(p.berkas_id); }
    else if (p.data && p.data.tabel) tabel = p.data.tabel;
    else throw CC.galat('VALIDATION', 'Pilih berkas cadangan.');
    var otomatis = CC.env.drive ? CC.env.drive.salin('sebelum-pemulihan') : null;
    var penggunaKini = {}; db.all('Pengguna').forEach(function (x) { penggunaKini[x.username] = x; });
    var n = 0;
    Object.keys(CC.SKEMA).forEach(function (t) {
      if (!tabel[t]) return; var rows = tabel[t];
      if (t === 'Pengguna') rows = rows.map(function (r) { var k = penggunaKini[r.username]; var o = Object.assign({}, r); if (!o.pin_hash) { if (k) { o.pin_hash = k.pin_hash; o.salt = k.salt; } else { o.pin_hash = ''; o.salt = ''; o.wajib_ganti_pin = 'TRUE'; } } return o; });
      if (t === 'Pengguna' && !rows.some(function (r) { return r.username === ctx.user.username; })) rows.push(penggunaKini[ctx.user.username]);
      db.replace(t, rows); n++;
    });
    if (otomatis) db.insert('Cadangan_Log', [{ id: CC.id('CB'), waktu: CC.sekarang(), jenis: 'otomatis', berkas_id: otomatis.id, berkas_nama: otomatis.nama, oleh: ctx.user.username, hasil: 'sebelum pemulihan' }]);
    db.insert('Cadangan_Log', [{ id: CC.id('CB'), waktu: CC.sekarang(), jenis: 'pemulihan', berkas_id: p.berkas_id || 'json', berkas_nama: p.berkas_id ? '' : 'Unggahan JSON', oleh: ctx.user.username, hasil: n + ' tab dipulihkan' }]);
    CC.riwayat(ctx, 'cadangan_pulihkan', 'Cadangan', p.berkas_id || 'json', '', { tab: n }, p.alasan);
    return { tab: n, cadanganSebelum: otomatis ? otomatis.nama : '' };
  }
});
