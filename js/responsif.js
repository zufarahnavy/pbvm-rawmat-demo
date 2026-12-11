/* =====================================================================
 * MODUL RESPONSIF — js/responsif.js (dari standar modul-responsif v1.0)
 * Router instan, skeleton tertunda 90 ms, penjaga urutan, tombol kerja,
 * modal/laci, toast, pemuat "rak tabung", pintasan keyboard.
 * ===================================================================== */
(function (W, D) {
  'use strict';
  var MR = W.MR = W.MR || {};
  function qs(s, el) { return (el || D).querySelector(s); }
  function qsa(s, el) { return Array.prototype.slice.call((el || D).querySelectorAll(s)); }
  var U = {
    e: function (s) { return s == null ? '' : String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    debounce: function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; },
    gerakDikurangi: function () { return (W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches) || D.documentElement.dataset.animasi === 'mati'; }
  };
  var Pref = {
    awalan: 'pbvm_',
    ambil: function (k, d) { try { var v = localStorage.getItem(this.awalan + k); return v == null ? d : v; } catch (e) { return d; } },
    simpan: function (k, v) { try { localStorage.setItem(this.awalan + k, String(v)); } catch (e) { } }
  };

  /* ---------- Progres atas ---------- */
  var Muat = {
    n: 0, el: null, t: null, p: 0,
    _set: function (p) { this.p = p; this.el.style.transform = 'translate3d(' + (p - 100) + '%,0,0)'; },
    mulai: function () {
      this.n++; if (this.n > 1) return;
      var el = this.el || (this.el = qs('#progres')); if (!el) return;
      clearTimeout(this.t); el.style.transition = 'none'; this._set(0); void el.offsetWidth; el.style.transition = '';
      el.classList.add('jalan'); this._set(18);
      var self = this;
      (function maju() { self.t = setTimeout(function () { if (self.n <= 0) return; self._set(Math.min(92, self.p + (92 - self.p) * .18)); maju(); }, 260); })();
    },
    selesai: function () {
      this.n = Math.max(0, this.n - 1); if (this.n) return;
      var el = this.el, self = this; if (!el) return;
      clearTimeout(this.t); this._set(100);
      this.t = setTimeout(function () { el.classList.remove('jalan'); self.t = setTimeout(function () { if (!self.n) { el.style.transition = 'none'; self._set(0); } }, 300); }, 220);
    }
  };

  /* ---------- Pemuat rak tabung ---------- */
  function htmlRak() { return '<div class="rak" aria-hidden="true">' + [1, 2, 3].map(function () { return '<div class="tabung"><i class="cairan"></i><i class="gel"></i></div>'; }).join('') + '</div>'; }
  function htmlPemuat(teks, sub) { return '<div class="pemuat">' + htmlRak() + (teks ? '<div class="teks-muat">' + U.e(teks) + (sub ? '<span>' + U.e(sub) + '</span>' : '') + '</div>' : '') + '</div>'; }
  var Layar = {
    tampil: function (teks, sub) { var el = qs('#layar-awal'); if (!el) return; el.classList.remove('hilang'); var t = qs('.teks-muat', el); if (t) t.innerHTML = U.e(teks || 'Memuat') + '<span>' + U.e(sub || '') + '</span>'; },
    sembunyikan: function () { var el = qs('#layar-awal'); if (el && !el.classList.contains('hilang')) el.classList.add('hilang'); }
  };

  /* ---------- Umpan balik ---------- */
  var tumpukan = [];
  var UI = {
    ikon: function (n) { return W.I ? W.I(n) : ''; },
    toast: function (pesan, jenis, o) {
      o = o || {}; var w = qs('#toast'); if (!w) return null; jenis = jenis || 'info';
      var nama = { ok: 'circle-check', bahaya: 'circle-x', warn: 'triangle-alert', info: 'info' }[jenis] || 'info';
      var dur = o.durasi || (jenis === 'bahaya' ? 6000 : 3600), t = null;
      var el = D.createElement('div'); el.className = 'toast ' + jenis; el.setAttribute('role', jenis === 'bahaya' ? 'alert' : 'status');
      el.innerHTML = UI.ikon(nama) + '<div class="tumbuh">' + (o.judul ? '<b>' + U.e(o.judul) + '</b>' : '') + U.e(pesan) + '</div>' + (o.aksi ? '<button type="button">' + U.e(o.aksi.label) + '</button>' : '') + '<i class="waktu" style="animation-duration:' + dur + 'ms"></i>';
      var garis = el.querySelector('.waktu');
      function hilang() { clearTimeout(t); if (el.classList.contains('keluar')) return; el.classList.add('keluar'); setTimeout(function () { el.remove(); }, 240); }
      if (o.aksi) el.querySelector('button').onclick = function () { o.aksi.fn(); hilang(); };
      el.onmouseenter = function () { clearTimeout(t); garis.style.animationPlayState = 'paused'; };
      el.onmouseleave = function () { garis.style.animationPlayState = 'running'; t = setTimeout(hilang, 1800); };
      w.appendChild(el);
      while (w.children.length > (W.innerWidth < 860 ? 2 : 4)) w.firstChild.remove();
      t = setTimeout(hilang, dur);
      return { tutup: hilang };
    },
    galat: function (er, judul) { var m = er && er.message ? er.message : String(er); UI.toast(m, er && (er.code === 'VALIDATION' || er.code === 'SERUPA') ? 'warn' : 'bahaya', { judul: judul }); },
    _lapis: function (jenis, o) {
      var lap = D.createElement('div'); lap.className = 'lapis';
      var el = D.createElement('div'); el.className = jenis + (o.lebar ? ' lebar' : '') + (o.sempit ? ' sempit' : '');
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); if (o.judul) el.setAttribute('aria-label', o.judul);
      el.innerHTML = (o.kepala !== false ? '<div class="ov-kepala">' + (o.ikonKepala || '') + '<div class="tumpuk"><h2>' + U.e(o.judul || '') + '</h2>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div><button type="button" class="btn ikon hantu kecil" data-tutup aria-label="Tutup">' + UI.ikon('x') + '</button></div>' : '') +
        (o.atas || '') + '<div class="ov-isi">' + (o.isi || '') + '</div>' +
        (o.kaki !== false ? '<div class="ov-kaki">' + (o.kaki || '<button type="button" class="btn" data-tutup>Tutup</button>') + '</div>' : '');
      D.body.appendChild(lap); D.body.appendChild(el);
      requestAnimationFrame(function () { void el.offsetWidth; lap.classList.add('buka'); el.classList.add('buka'); });
      var api = {
        el: el, isi: el.querySelector('.ov-isi'), kaki: el.querySelector('.ov-kaki'), tertutup: false,
        tutup: function (v) {
          if (api.tertutup) return; api.tertutup = true;
          lap.classList.remove('buka'); el.classList.remove('buka');
          setTimeout(function () { lap.remove(); el.remove(); }, 300);
          tumpukan = tumpukan.filter(function (x) { return x !== api; });
          if (!tumpukan.length) D.body.style.overflow = '';
          if (o.saatTutup) o.saatTutup(v);
          if (api._fokus && api._fokus.focus) try { api._fokus.focus({ preventScroll: true }); } catch (e) { }
        },
        on: function (ev, sel, fn) { el.addEventListener(ev, function (e) { var t = e.target.closest(sel); if (t && el.contains(t)) fn(t, e); }); return api; }
      };
      api._fokus = D.activeElement;
      lap.onclick = function () { if (!o.tanpaTutupLuar) api.tutup(); };
      el.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) api.tutup(); });
      tumpukan.push(api); D.body.style.overflow = 'hidden';
      setTimeout(function () { var f = el.querySelector('[autofocus], .ov-isi input:not([type=hidden]):not([readonly]):not([type=checkbox]), .ov-isi select, .ov-isi textarea'); if (f && W.innerWidth > 860) f.focus(); }, 60);
      return api;
    },
    modal: function (o) { return UI._lapis('modal', o || {}); },
    laci: function (o) { return UI._lapis('laci', o || {}); },
    adaLapis: function () { return tumpukan.length > 0; },
    tutupAtas: function () { var a = tumpukan[tumpukan.length - 1]; if (a) { a.tutup(); return true; } return false; },
    tutupSemua: function () { tumpukan.slice().forEach(function (a) { a.tutup(); }); },
    konfirmasi: function (o) {
      return new Promise(function (ok) {
        var m = UI.modal({ judul: o.judul, sempit: true, isi: '<p class="redup">' + (o.html || U.e(o.pesan || '')) + '</p>',
          kaki: '<button type="button" class="btn" data-tutup>' + U.e(o.batal || 'Batal') + '</button><button type="button" class="btn ' + (o.bahaya ? 'bahaya-isi' : 'primer') + '" data-ok>' + U.e(o.ok || 'Lanjutkan') + '</button>',
          saatTutup: function (v) { ok(v === true); } });
        m.el.querySelector('[data-ok]').onclick = function () { m.tutup(true); };
      });
    },
    /* Minta teks (alasan) dengan modal kecil; resolve string atau null */
    tanya: function (o) {
      return new Promise(function (ok) {
        var m = UI.modal({ judul: o.judul, sempit: true, sub: o.sub || '', isi: '<form class="form" novalidate><div class="fld" data-k="v"><label>' + U.e(o.label || 'Alasan') + (o.wajib !== false ? ' <span class="wajib">*</span>' : '') + '</label>' + (o.baris ? '<textarea class="inp" rows="3" name="v" placeholder="' + U.e(o.placeholder || '') + '">' + U.e(o.nilai || '') + '</textarea>' : '<input class="inp" name="v" autocomplete="off" value="' + U.e(o.nilai || '') + '" placeholder="' + U.e(o.placeholder || '') + '">') + '<span class="galat"></span></div></form>',
          kaki: '<button type="button" class="btn" data-tutup>Batal</button><button type="button" class="btn ' + (o.bahaya ? 'bahaya-isi' : 'primer') + '" data-ok>' + U.e(o.ok || 'Simpan') + '</button>', saatTutup: function (v) { ok(typeof v === 'string' ? v : null); } });
        var f = m.el.querySelector('form');
        function kirim(e) { if (e) e.preventDefault(); var v = f.v.value.trim(); if (o.wajib !== false && !v) { UI.tandaiGalat(f, { v: (o.label || 'Alasan') + ' wajib diisi.' }); return; } if (o.cocok && v !== o.cocok) { UI.tandaiGalat(f, { v: 'Ketik ' + o.cocok + ' untuk melanjutkan.' }); return; } m.tutup(v); }
        f.onsubmit = kirim; m.el.querySelector('[data-ok]').onclick = kirim;
      });
    },
    kerja: function (tombol, fn, o) {
      o = o || {};
      if (tombol && tombol.classList.contains('memuat')) return new Promise(function () { });
      if (tombol) tombol.classList.add('memuat');
      return Promise.resolve().then(fn).then(function (r) { if (tombol) tombol.classList.remove('memuat'); return r; }, function (er) {
        if (tombol) tombol.classList.remove('memuat');
        if (o.form && er && er.fields) UI.tandaiGalat(o.form, er.fields);
        if (!o.diam) UI.galat(er); throw er;
      });
    },
    tandaiGalat: function (form, fields) {
      qsa('.fld.salah', form).forEach(function (f) { f.classList.remove('salah'); });
      var pertama = null;
      Object.keys(fields || {}).forEach(function (k) { var f = form.querySelector('.fld[data-k="' + k + '"]'); if (!f) return; f.classList.add('salah'); var g = f.querySelector('.galat'); if (g) g.textContent = fields[k]; if (!pertama) pertama = f; });
      if (pertama) { var i = pertama.querySelector('input,select,textarea'); if (i) try { i.focus({ preventScroll: true }); } catch (e) { } pertama.scrollIntoView({ block: 'center', behavior: U.gerakDikurangi() ? 'auto' : 'smooth' }); }
    },
    kerangka: function (jenis) {
      var baris = function (n) { var s = ''; for (var i = 1; i <= n; i++) s += '<div class="kr-baris"><div class="kerangka bulat"></div><div class="tumbuh"><div class="kerangka teks" style="width:' + (40 + i * 7 % 40) + '%"></div><div class="kerangka teks" style="width:' + (20 + i * 11 % 30) + '%"></div></div><div class="kerangka teks" style="width:80px"></div></div>'; return s; };
      var kepala = '<div class="kepala-hal"><div style="width:100%"><div class="kerangka teks" style="width:140px"></div><div class="kerangka judul" style="margin-top:10px"></div><div class="kerangka teks" style="width:30%;margin-top:10px"></div></div></div>';
      if (jenis === 'tabel') return kepala + '<div class="kartu pad">' + baris(7) + '</div>';
      return kepala + '<div class="grid g4 kpi-baris">' + [1, 2, 3, 4].map(function () { return '<div class="kartu pad"><div class="kerangka teks" style="width:50%"></div><div class="kerangka" style="height:30px;width:55%;margin-top:14px"></div><div class="kerangka teks" style="width:40%;margin-top:14px"></div></div>'; }).join('') + '</div>' +
        '<div class="grid g-2-1 jeda"><div class="kerangka blok" style="height:300px"></div><div class="kerangka blok" style="height:300px"></div></div>';
    },
    kosong: function (judul, sub, aksi, ikon) { return '<div class="kosong"><div class="ik-kosong">' + UI.ikon(ikon || 'inbox') + '</div><b>' + U.e(judul || 'Belum ada data') + '</b>' + (sub ? '<p>' + U.e(sub) + '</p>' : '') + (aksi || '') + '</div>'; },
    proses: function (judul, langkah, sub) {
      var el = D.createElement('div'); el.className = 'proses-lapis';
      el.innerHTML = '<div class="proses-kartu" role="status" aria-live="polite">' + htmlPemuat(judul, sub || 'Mohon tunggu, jangan tutup halaman ini') + '<div class="garis-maju"><i></i></div>' + (langkah ? '<ul class="langkah-proses">' + langkah.map(function (l) { return '<li><i></i>' + U.e(l) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
      D.body.appendChild(el); var li = qsa('li', el), idx = 0, tm = null;
      var api = {
        langkah: function (i) { idx = i; li.forEach(function (x, j) { x.className = j < i ? 'selesai' : j === i ? 'jalan' : ''; }); },
        otomatis: function (ms) { clearInterval(tm); tm = setInterval(function () { if (idx < li.length - 1) api.langkah(idx + 1); }, ms || 900); },
        selesai: function () { clearInterval(tm); li.forEach(function (x) { x.className = 'selesai'; }); setTimeout(function () { el.style.transition = 'opacity .25s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 250); }, 380); },
        gagal: function () { clearInterval(tm); el.remove(); }
      };
      api.langkah(0); return api;
    }
  };
  ['input', 'change'].forEach(function (ev) { D.addEventListener(ev, function (e) { var f = e.target && e.target.closest && e.target.closest('.fld.salah'); if (f) { f.classList.remove('salah'); var g = f.querySelector('.galat'); if (g) g.textContent = ''; } }, true); });

  /* ---------- Router instan ---------- */
  var Halaman = {}, HST = {};
  var Router = {
    awal: 'dashboard', sekarang: null, seq: 0, _ctx: null, penjaga: null, saatAktif: null,
    daftar: function (id, def) { Halaman[id] = def; }, def: function (id) { return Halaman[id]; },
    ke: function (rute, ganti) { var h = '#/' + String(rute).replace(/^#?\/?/, ''); if (ganti) history.replaceState(null, '', h); else if (location.hash !== h) { location.hash = h; return; } this.tampilkan(); },
    parse: function () {
      var h = decodeURI(location.hash.replace(/^#\/?/, '')), p = h.split('?'), seg = p[0].split('/').filter(Boolean), q = {};
      (p[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
      return { id: seg[0] || '', arg: seg.slice(1), q: q };
    },
    segarkanDiam: U.debounce(function () { if (Router._ctx && !UI.adaLapis()) Router.tampilkan({ diam: true }); }, 120),
    muatUlang: function () { Router.tampilkan({ diam: true, bingkai: true }); },
    lupakan: function () { Object.keys(HST).forEach(function (k) { delete HST[k]; }); },
    tampilkan: function (o) {
      o = o || {}; var r = this.parse(), self = this, isi = qs('#isi');
      if (!r.id) return this.ke(this.awal, true);
      var def = Halaman[r.id];
      if (this.penjaga && this.penjaga(r, def)) return;
      if (!isi) return;
      if (!def) { this.sekarang = r; isi.innerHTML = '<div class="kartu pad masuk">' + UI.kosong('Halaman tidak ditemukan', 'Alamat "' + r.id + '" tidak tersedia.') + '</div>'; return; }
      var pindah = !this.sekarang || this.sekarang.id !== r.id || this.sekarang.arg.join('/') !== r.arg.join('/');
      this.sekarang = r; if (this.saatAktif) this.saatAktif(r, def);
      var seq = ++this.seq, wadah = D.createElement('div'); wadah.className = 'isi-hal';
      var ctx = {
        id: r.id, arg: r.arg, q: r.q, st: (HST[r.id] = HST[r.id] || {}), el: wadah, seq: seq, _nanti: [], _ulang: [],
        basi: function () { return seq !== self.seq; },
        segar: function () { Router.muatUlang(); },
        on: function (ev, sel, fn) { wadah.addEventListener(ev, function (e) { var t = e.target.closest(sel); if (t && wadah.contains(t)) fn(t, e); }); },
        aksi: function (peta) { wadah.addEventListener('click', function (e) { var t = e.target.closest('[data-a]'); if (!t || !wadah.contains(t) || !peta[t.dataset.a]) return; e.preventDefault(); peta[t.dataset.a](t, e); }); },
        nanti: function (fn) { this._nanti.push(fn); },
        grafik: function (fn) { this._nanti.push(fn); this._ulang.push(fn); }
      };
      this._ctx = ctx;
      var tSkel = null, gulir = W.scrollY;
      if (o.bingkai) isi.classList.add('memuat-ulang');
      else if (!o.diam) tSkel = setTimeout(function () { if (seq === self.seq) isi.innerHTML = '<div class="pudar">' + UI.kerangka(def.kerangka) + '</div>'; }, 90);
      var jalan; try { jalan = Promise.resolve(def.render(ctx)); } catch (er) { jalan = Promise.reject(er); }
      jalan.then(function () {
        clearTimeout(tSkel); if (seq !== self.seq) return;
        isi.classList.remove('memuat-ulang');
        if (!o.diam || o.bingkai) wadah.classList.add(o.bingkai ? 'pudar' : 'masuk');
        isi.innerHTML = ''; isi.appendChild(wadah);
        if (o.diam) W.scrollTo(0, gulir); else if (pindah) W.scrollTo(0, 0);
        if (def.setelah) def.setelah(ctx);
        ctx._nanti.forEach(function (fn) { try { fn(); } catch (x) { if (W.console) console.error(x); } });
      }, function (er) {
        clearTimeout(tSkel); if (seq !== self.seq) return;
        isi.classList.remove('memuat-ulang');
        if (er && er.code === 'AUTH_REQUIRED') return;
        isi.innerHTML = '<div class="kartu pad masuk">' + UI.kosong('Gagal memuat data', er && er.message ? er.message : String(er), '<button type="button" class="btn primer kecil" data-ulang>' + UI.ikon('rotate-ccw') + 'Coba lagi</button>', 'circle-alert') + '</div>';
        var b = qs('[data-ulang]', isi); if (b) b.onclick = function () { Router.tampilkan(); };
        if (W.console) console.error(er);
      });
    }
  };
  W.addEventListener('hashchange', function () { Router.tampilkan(); });
  var lebarAkhir = W.innerWidth;
  W.addEventListener('resize', U.debounce(function () { if (Math.abs(W.innerWidth - lebarAkhir) < 30) return; lebarAkhir = W.innerWidth; var c = Router._ctx; if (c) c._ulang.forEach(function (fn) { try { fn(); } catch (x) { } }); }, 200));

  /* ---------- Shell ---------- */
  var Shell = {
    _terpasang: false,
    pasang: function () {
      if (this._terpasang) return; this._terpasang = true;
      D.addEventListener('click', function (e) {
        var k = qs('#kerangka'); if (!k) return;
        if (e.target.closest('[data-menu-hp]')) { k.classList.toggle('menu-buka'); return; }
        if (e.target.closest('[data-ciut]')) {
          if (W.innerWidth > 1100) { k.classList.toggle('ciut'); Pref.simpan('ciut', k.classList.contains('ciut') ? '1' : '0'); }
          else k.classList.toggle('lebar-paksa');
          return;
        }
        if (k.classList.contains('menu-buka') && !e.target.closest('.sidebar')) k.classList.remove('menu-buka');
      });
    },
    aktifkan: function (id) { qsa('[data-menu]').forEach(function (a) { a.classList.toggle('aktif', a.dataset.menu === id); }); var k = qs('#kerangka'); if (k) { k.classList.remove('menu-buka'); k.classList.remove('lebar-paksa'); } }
  };

  /* ---------- Pintasan ---------- */
  D.addEventListener('keydown', function (e) {
    var kunci = String(e.key || '').toLowerCase();
    var ketik = /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName) || (e.target && e.target.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && kunci === '/' && MR.palet) { e.preventDefault(); MR.palet(); return; }
    if ((e.metaKey || e.ctrlKey) && kunci === 'k' && MR.palet) { e.preventDefault(); MR.palet(); return; }
    if (kunci === 'escape') { if (MR.tutupTarik && MR.tutupTarik()) return; if (UI.tutupAtas()) return; var k = qs('#kerangka'); if (k) k.classList.remove('menu-buka'); return; }
    if (!kunci || ketik || e.metaKey || e.ctrlKey || e.altKey || UI.adaLapis()) return;
    if (kunci === '/') { var c = qs('#isi [data-f=q]'); if (c) { e.preventDefault(); c.focus(); } return; }
    var b = qs('#isi [data-kunci="' + kunci.replace(/"/g, '') + '"]'); if (b && b.offsetParent) { e.preventDefault(); b.click(); }
  });

  function daftarSW() { if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return; navigator.serviceWorker.register('sw.js').catch(function () { }); }
  function mulai(o) {
    o = o || {}; Shell.pasang();
    Promise.resolve().then(function () { return o.siapkan ? o.siapkan() : null; })
      .then(function () { Layar.sembunyikan(); }, function (er) { Layar.sembunyikan(); UI.galat(er); });
    if (o.sw !== false) { if (D.readyState === 'complete') daftarSW(); else W.addEventListener('load', daftarSW); }
  }
  MR.qs = qs; MR.qsa = qsa; MR.U = U; MR.Pref = Pref; MR.Muat = Muat; MR.Layar = Layar; MR.htmlPemuat = htmlPemuat; MR.htmlRak = htmlRak;
  MR.UI = UI; MR.Router = Router; MR.Shell = Shell; MR.mulai = mulai;
})(window, document);
