/* =====================================================================
 * Lapisan data (standar gas-scale-turbo2): API fetch text/plain (tanpa
 * preflight), SWR 30 dtk, dedupe in-flight, epoch tulis, penggabung batch
 * per tik, prefetch, _sesudah, sesi per tab (sessionStorage).
 * ===================================================================== */
(function (W) {
  'use strict';
  var CFG = W.CONFIG || {};
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
  function ApiError(code, message, fields, extra) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; this.extra = extra || null; }
  ApiError.prototype = Object.create(Error.prototype);
  var BACA = {};
  'auth.boot dash.data kesiapan.data project.list project.detail jadwal.data trx.list trx.detail validasi.data kualitas.data stoklokasi.data material.data bukustok.bulanan saldo.data opname.list opname.detail koneksi.data riwayat.list master.data admin.data cadangan.unduh ping'.split(' ').forEach(function (a) { BACA[a] = 1; });

  var Sesi = {
    token: '', me: null, boot: null, uid: '',
    pulihkan: function () { try { this.token = sessionStorage.getItem('pbvm_tok') || ''; this.me = JSON.parse(sessionStorage.getItem('pbvm_me') || 'null'); this.uid = this.me ? this.me.username : ''; } catch (e) { } API.token = this.token; return !!this.token; },
    simpan: function (token, me) { this.token = token; this.me = me; this.uid = me.username; API.token = token; try { sessionStorage.setItem('pbvm_tok', token); sessionStorage.setItem('pbvm_me', JSON.stringify(me)); } catch (e) { } },
    simpanToken: function (t) { this.token = t; API.token = t; try { sessionStorage.setItem('pbvm_tok', t); } catch (e) { } },
    terapkanBoot: function (b) { this.boot = b; if (b && b.me) { this.me = b.me; try { sessionStorage.setItem('pbvm_me', JSON.stringify(b.me)); sessionStorage.setItem('pbvm_boot_' + this.uid, JSON.stringify(b)); } catch (e) { } } },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('pbvm_boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    hapus: function () { Data.hapusSemua(); this.token = ''; this.me = null; this.boot = null; API.token = ''; try { Object.keys(sessionStorage).forEach(function (k) { if (/^(pbvm_|swr_)/.test(k)) sessionStorage.removeItem(k); }); } catch (e) { } },
    berakhir: function (pesan) { if (!this.token) return; this.hapus(); if (W.App && W.App.keLogin) W.App.keLogin(pesan || 'Sesi berakhir. Silakan masuk lagi.'); }
  };

  var API = {
    token: '', putus: false, lastMs: 0, versiServer: '',
    demo: function () { return !!W.DEMO_AKTIF; },
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: this.token, payload: payload || {} };
      if (!BACA[action] && action !== 'batch' && !o.tanpaEpoch && !/^auth\./.test(action) && !(action === 'sinkron.jalankan' && payload && payload.dryRun)) o.sesudah = Data.sesudahHalaman(o.sesudah);
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) MR.Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) MR.Muat.selesai();
        if (res.tokenBaru) Sesi.simpanToken(res.tokenBaru);
        if (res.ms != null) self.lastMs = res.ms; if (res.v) self.versiServer = res.v;
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          if (er.code === 'GANTI_PIN' && W.App) W.App.wajibGantiPin();
          throw new ApiError(er.code, er.message, er.fields, er.extra);
        }
        if (!BACA[action] && action !== 'batch' && action !== 'sinkron.jalankan' && !o.tanpaEpoch) Data.setelahTulis(o.sesudah, res.sesudah);
        if (action === 'sinkron.jalankan' && !(payload && payload.dryRun)) Data.setelahTulis(o.sesudah, res.sesudah);
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) MR.Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this;
      if (this.demo()) return W.DEMO.kirim(req);
      if (!CFG.GAS_API_URL || /GANTI|XXXX/.test(CFG.GAS_API_URL)) return Promise.reject(new ApiError('KONFIG', 'URL backend belum diisi di js/config.js.'));
      var ctrl = W.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || (req.action === 'sinkron.jalankan' ? 330000 : 45000));
      var bolehUlang = BACA[req.action] || req.action === 'batch';
      return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Anyone".'); } })
        .then(function (res) {
          self.putus = false;
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          self.putus = true;
          throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa internet.');
        });
    },
    hangatkan: function (lingkup) {
      if (this.demo() || !CFG.GAS_API_URL || /GANTI/.test(CFG.GAS_API_URL)) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };

  var Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1; this.catatHalaman(a, p);
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
      return this._jaringan(a, p, k, false, o.paksa);
    },
    /* Data yang dibaca halaman yang sedang tampil: ikut diminta di _sesudah setiap TULIS, jadi layar terbarui dalam 1 panggilan */
    kini: [], kiniSeq: -1,
    catatHalaman: function (a, p) {
      var seq = W.MR && MR.Router ? MR.Router.seq : 0; if (seq !== this.kiniSeq) { this.kini = []; this.kiniSeq = seq; }
      var k = this.kunci(a, p); if (!this.kini.some(function (x) { return x[2] === k; })) this.kini.push([a, p || {}, k]);
    },
    sesudahHalaman: function (minta) {
      var ada = {}, out = (minta || []).slice(); out.forEach(function (x) { ada[Data.kunci(x[0], x[1])] = 1; });
      this.kini.forEach(function (x) { if (!ada[x[2]] && out.length < 6) { ada[x[2]] = 1; out.push([x[0], x[1]]); } });
      return out.length ? out : null;
    },
    ada: function (a, p) { var e = this.c[this.kunci(a, p)]; return e && !e.tulis ? e.d : null; },
    _jaringan: function (a, p, k, latar, fresh) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pp = fresh ? Object.assign({}, p || {}, { _fresh: true }) : p;
      var pr = this._antre(a, pp, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h }; self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) MR.Router.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) Sesi.simpanToken(r.tokenBaru);
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; if (r && r.ok && q && q[0] === 'auth.boot' && W.App) W.App.terapkanBoot(r.data); });
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (W.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).filter(function (k) { return !/^(trx\.list|cadangan)/.test(k); }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 24).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  W.Q = function (a, p, o) { return Data.ambil(a, p, o); };
  W.T = function (a, p, o) { return API.panggil(a, p, o); };
  W.API = API; W.Data = Data; W.Sesi = Sesi; W.ApiError = ApiError; W.hashData = hashData;
})(window);
