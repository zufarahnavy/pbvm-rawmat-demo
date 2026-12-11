/* =====================================================================
 * Komponen bersama: format, status, tabel klien, grafik SVG buatan sendiri,
 * tooltip, Excel (SheetJS lokal, dimuat saat perlu), draf WA.
 * ===================================================================== */
(function (W, D) {
  'use strict';
  var e = function (s) { return MR.U.e(s); };
  var BLN = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var F = {
    n: function (v, d) { if (v === null || v === undefined || v === '' || isNaN(v)) return '—'; return Number(v).toLocaleString('id-ID', { maximumFractionDigits: d === undefined ? 2 : d }); },
    q: function (v, sat) { return v === null || v === undefined || v === '' ? '—' : F.n(v) + (sat ? ' ' + sat : ''); },
    tgl: function (iso) { if (!iso) return '—'; var p = String(iso).slice(0, 10).split('-'); if (p.length < 3) return iso; return +p[2] + ' ' + BLN[+p[1]] + ' ' + p[0]; },
    tglP: function (iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return +p[2] + ' ' + BLN[+p[1]]; },
    hari: function (iso) { var d = new Date(String(iso).slice(0, 10) + 'T00:00:00'); return HARI[d.getDay()]; },
    bulan: function (ym) { var p = String(ym).split('-'); return BLN[+p[1]] + ' ' + p[0]; },
    waktu: function (s) { if (!s) return '—'; return F.tgl(String(s).slice(0, 10)) + (String(s).length > 10 ? ' · ' + String(s).slice(11, 16) : ''); },
    relatif: function (s) {
      if (!s) return 'belum pernah'; var t = new Date(String(s).replace(' ', 'T') + (String(s).length <= 19 ? '+07:00' : '')).getTime(); if (isNaN(t)) return s;
      var m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'baru saja'; if (m < 60) return m + ' menit lalu'; var j = Math.round(m / 60); if (j < 24) return j + ' jam lalu'; return Math.round(j / 24) + ' hari lalu';
    },
    tambahHari: function (iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
    hariIni: function () { var d = new Date(Date.now() + 7 * 3600000); return d.toISOString().slice(0, 10); },
    gL: function (kode) { var b = Sesi.boot, g = b && b.ref ? b.ref.gedung.filter(function (x) { return x.kode === kode; })[0] : null; return g ? g.label : (kode || '—'); },
    pN: function (id) { var b = Sesi.boot, p = b && b.ref ? b.ref.project.filter(function (x) { return x.id === id; })[0] : null; return p ? p.nama : (id || ''); },
    inisial: function (n) { var k = String(n || '?').replace(/[^A-Za-z\u00C0-\u024F0-9\s]/g, ' ').split(/\s+/).filter(Boolean); return (k.length ? k.map(function (x) { return x.charAt(0); }).join('') : '?').slice(0, 2).toUpperCase(); },
    /* angka dari input pengguna (koma desimal Indonesia) → Number */
    baca: function (v) { if (v === null || v === undefined) return null; var s = String(v).trim(); if (!s) return null; if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s); s = s.replace(/\./g, '').replace(',', '.'); var n = parseFloat(s); return isNaN(n) ? null : n; }
  };
  var ST = {
    siap: ['Siap', 'circle-check'], pas: ['Pas (tanpa cadangan)', 'circle-alert'], kurang: ['Kurang', 'circle-x'], kurang_gedung: ['Kurang di gedung', 'building-2'], belum_ada: ['Data stok belum ada', 'circle-question-mark'],
    luar: ['Gedung luar', 'building'], kosong: ['Tanpa kebutuhan', 'circle-dashed']
  };
  function status(k, label) { var s = ST[k] || [k, 'info']; return '<span class="status ' + e(k) + '">' + I(s[1]) + e(label || s[0]) + '</span>'; }
  var LV = { penting: ['Penting', 'bahaya', 'circle-x'], sedang: ['Sedang', 'warn', 'triangle-alert'], ringan: ['Ringan', 'info', 'info'], info: ['Info', 'abu', 'circle-question-mark'] };
  function tingkat(lv) { var x = LV[lv]; return x ? '<span class="pil kecil ' + x[1] + '">' + I(x[2]) + x[0] + '</span>' : ''; }
  var MS = { TGL: 'Tanggal belum pasti', QTY: 'Jumlah kosong', GDG: 'Gedung belum teridentifikasi', KMB: 'Kemungkinan baris kembar', KODE: 'Kode barang', SAT: 'Satuan belum baku', PRJ: 'Tanpa project', TUJ: 'Gedung tujuan beda', ARR: 'ARR/No. GIN kosong', NO: 'Nomor urut ganda', LOKP: 'Kolom P ≠ LOKASI', HIL: 'Hilang dari sheet' };
  var MSLV = { TGL: 'penting', QTY: 'penting', GDG: 'penting', KMB: 'penting', KODE: 'sedang', SAT: 'sedang', PRJ: 'sedang', TUJ: 'sedang', ARR: 'ringan', NO: 'ringan', LOKP: 'ringan', HIL: 'info' };
  var JENIS = { masuk: 'Masuk', keluar: 'Keluar', transfer: 'Transfer', penyesuaian_opname: 'Penyesuaian' };
  function jenis(j) { return '<span class="jenis ' + e(j) + '">' + e(JENIS[j] || j) + '</span>'; }
  var TAUT = { pasti: ['Pasti', 'ok'], dikonfirmasi: ['Dikonfirmasi', 'ok'], menunggu: ['Saran menunggu', 'warn'], ditolak: ['Ditolak', 'abu'], belum: ['Belum tertaut', 'bahaya'] };
  function taut(st) { var x = TAUT[st] || [st, 'abu']; return '<span class="pil kecil ' + x[1] + '">' + e(x[0]) + '</span>'; }

  /* ---------- Gedung segmen ---------- */
  function segGedung(aktif, opsi) {
    opsi = opsi || {}; var g = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.gedung : []).filter(function (x) { return x.kategori === 'dikelola'; });
    return '<div class="segmen" role="tablist" aria-label="Pilih gedung">' + (opsi.tanpaSemua ? '' : '<button type="button" data-a="gedung" data-g="" class="' + (!aktif ? 'aktif' : '') + '">Semua</button>') + g.map(function (x) { return '<button type="button" data-a="gedung" data-g="' + e(x.kode) + '" class="' + (aktif === x.kode ? 'aktif' : '') + '">' + e(x.label) + '</button>'; }).join('') + '</div>';
  }
  function opsiGedung(pilih, semua, hanyaDikelola) { var g = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.gedung : []).filter(function (x) { return !hanyaDikelola || x.kategori === 'dikelola'; }); return (semua ? '<option value="">' + e(semua) + '</option>' : '') + g.map(function (x) { return '<option value="' + e(x.kode) + '"' + (pilih === x.kode ? ' selected' : '') + '>' + e(x.label) + (x.kategori === 'luar' ? ' (luar)' : '') + '</option>'; }).join(''); }
  function opsiProject(pilih, semua, gedung, termasukSelesai) { var p = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.project : []).filter(function (x) { return (termasukSelesai || x.st !== 'selesai') && (!gedung || x.g === gedung); }); return (semua ? '<option value="">' + e(semua) + '</option>' : '') + p.map(function (x) { return '<option value="' + e(x.id) + '"' + (pilih === x.id ? ' selected' : '') + '>' + e(x.nama) + ' · ' + e(F.gL(x.g)) + '</option>'; }).join(''); }
  function opsiPO(pid, pilih) { var po = (Sesi.boot && Sesi.boot.ref ? Sesi.boot.ref.po : []).filter(function (x) { return x[0] === pid; }); return '<option value="">— Tanpa PO —</option>' + po.map(function (x) { return '<option' + (pilih === x[1] ? ' selected' : '') + '>' + e(x[1]) + '</option>'; }).join(''); }
  function kepala(o) {
    return '<div class="kepala-hal"><div class="judul">' + (o.remah ? '<div class="remah">' + I('house') + o.remah.map(function (r, i) { return (i ? I('chevron-right') : '') + (i === o.remah.length - 1 ? '<b>' + e(r) + '</b>' : e(r)); }).join('') + '</div>' : '') +
      '<h1>' + e(o.judul) + '</h1>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + (o.pil ? '<div class="pil-status">' + o.pil + '</div>' : '') + '</div>' + (o.aksi ? '<div class="aksi">' + o.aksi + '</div>' : '') + '</div>';
  }

  /* ---------- Tabel klien (filter, cari, paginasi di browser) ---------- */
  function Tabel(wadah, o) { this.w = wadah; this.o = o; this.hal = 1; this.baris = []; this.per = o.per || 25; this.pilih = {}; }
  Tabel.prototype = {
    set: function (baris) { this.baris = baris || []; this.hal = Math.min(this.hal, Math.max(1, Math.ceil(this.baris.length / this.per))); this.gambar(); },
    gambar: function () {
      var o = this.o, self = this, total = this.baris.length, mulai = (this.hal - 1) * this.per, isi = this.baris.slice(mulai, mulai + this.per);
      if (!total) { this.w.innerHTML = MR.UI.kosong(o.kosong || 'Tidak ada data', o.kosongSub || 'Ubah filter atau kata kunci.', '', o.kosongIkon || 'inbox'); return; }
      var cek = o.pilihan ? '<th style="width:36px"><input type="checkbox" class="cek" data-tb="semua" aria-label="Pilih semua di halaman"' + (isi.length && isi.every(function (r) { return self.pilih[o.kunci(r)]; }) ? ' checked' : '') + '></th>' : '';
      var h = (o.ekspor ? '<div class="tabel-alat"><span>' + F.n(total) + ' baris</span><span class="tumbuh"></span><button type="button" class="btn kecil hantu" data-tb="xlsx" title="Unduh semua baris (sesuai filter) sebagai Excel">' + I('file-spreadsheet') + 'Excel</button><button type="button" class="btn kecil hantu" data-tb="pdf" title="Unduh semua baris (sesuai filter) sebagai PDF">' + I('file-text') + 'PDF</button></div>' : '') +
        '<div class="tabel-wadah"><table class="tabel' + (o.responsif === false ? '' : ' responsif') + (o.rapat ? ' tabel-rapat' : '') + '"><thead><tr>' + cek + o.kolom.map(function (k) { return '<th class="' + (k.n ? 'n' : '') + '"' + (k.lebar ? ' style="width:' + k.lebar + '"' : '') + '>' + e(k.label) + '</th>'; }).join('') + '</tr></thead><tbody>';
      isi.forEach(function (r) {
        var key = o.kunci ? o.kunci(r) : '';
        h += '<tr' + (o.klik ? ' class="klik' + (o.kelasBaris ? ' ' + o.kelasBaris(r) : '') + '"' : (o.kelasBaris ? ' class="' + o.kelasBaris(r) + '"' : '')) + ' data-key="' + e(key) + '">' + (o.pilihan ? '<td class="cek-m"><input type="checkbox" class="cek" data-tb="pilih" aria-label="Pilih baris"' + (self.pilih[key] ? ' checked' : '') + '></td>' : '') +
          o.kolom.map(function (k, i) { var v = k.render ? k.render(r) : e(r[k.k]); return '<td class="' + (k.n ? 'n ' : '') + (i === 0 ? 'utama-m' : '') + '" data-l="' + e(k.label) + '">' + (v === undefined || v === null || v === '' ? (k.kosong === undefined ? '' : k.kosong) : v) + '</td>'; }).join('') + '</tr>';
      });
      h += '</tbody></table></div>';
      var nHal = Math.ceil(total / this.per);
      if (total > this.per || o.selaluInfo) {
        var tombol = [], a = Math.max(1, this.hal - 2), b = Math.min(nHal, a + 4); a = Math.max(1, b - 4);
        for (var i = a; i <= b; i++) tombol.push('<button type="button" data-tb="hal" data-h="' + i + '" class="' + (i === this.hal ? 'aktif' : '') + '">' + i + '</button>');
        h += '<div class="paginasi"><span>Menampilkan ' + (mulai + 1) + '–' + Math.min(total, mulai + this.per) + ' dari ' + F.n(total) + '</span><div class="hal"><button type="button" data-tb="hal" data-h="' + (this.hal - 1) + '"' + (this.hal === 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + I('chevron-left', 'kecil') + '</button>' + tombol.join('') + '<button type="button" data-tb="hal" data-h="' + (this.hal + 1) + '"' + (this.hal === nHal ? ' disabled' : '') + ' aria-label="Berikutnya">' + I('chevron-right', 'kecil') + '</button></div></div>';
      }
      this.w.innerHTML = h;
      if (!this._pasang) {
        this._pasang = true;
        this.w.addEventListener('click', function (ev) {
          var t = ev.target.closest('[data-tb]');
          if (t && (t.dataset.tb === 'xlsx' || t.dataset.tb === 'pdf')) { MR.UI.kerja(t, function () { return self.ekspor(t.dataset.tb); }).catch(function () { }); return; }
          if (t && t.dataset.tb === 'hal') { var hh = +t.dataset.h; if (hh >= 1 && hh <= Math.ceil(self.baris.length / self.per)) { self.hal = hh; self.gambar(); self.w.scrollIntoView({ block: 'nearest' }); } return; }
          if (t && t.dataset.tb === 'pilih') { var k = t.closest('tr').dataset.key; if (t.checked) self.pilih[k] = 1; else delete self.pilih[k]; if (o.saatPilih) o.saatPilih(self.dipilih()); return; }
          if (t && t.dataset.tb === 'semua') { var mulai2 = (self.hal - 1) * self.per; self.baris.slice(mulai2, mulai2 + self.per).forEach(function (r) { if (t.checked) self.pilih[o.kunci(r)] = 1; else delete self.pilih[o.kunci(r)]; }); self.gambar(); if (o.saatPilih) o.saatPilih(self.dipilih()); return; }
          if (ev.target.closest('a,button,input,select,label')) return;
          var tr = ev.target.closest('tr[data-key]'); if (tr && o.klik) { var r = self.baris.filter(function (x) { return o.kunci(x) === tr.dataset.key; })[0]; if (r) o.klik(r, tr); }
        });
      }
    },
    dipilih: function () { var self = this; return this.baris.filter(function (r) { return self.pilih[self.o.kunci(r)]; }); },
    /* Ekspor semua baris (sesuai filter/cari) dengan kolom yang sama seperti di layar (FR-22) */
    ekspor: function (jenis) {
      var o = this.o, ek = typeof o.ekspor === 'string' ? { judul: o.ekspor } : o.ekspor, kol = o.kolom.filter(function (k) { return k.ekspor !== false; });
      var kepala = kol.map(function (k) { return k.label; });
      var baris = this.baris.map(function (r) { return kol.map(function (k) { var v = k.teks ? k.teks(r) : k.render ? teksHtml(k.render(r)) : r[k.k]; if (v === null || v === undefined) v = ''; if (jenis === 'xlsx' && k.n && typeof v === 'string') { var nb = F.baca(v); if (nb !== null && /^[\d.,\s-]+$/.test(v)) v = nb; } return v; }); });
      return jenis === 'pdf' ? Ekspor.pdf(ek.judul, [{ kepala: kepala, baris: baris }], { sub: ek.sub ? ek.sub() : '', tegak: ek.tegak }) : Ekspor.xlsx(ek.judul, kepala, baris);
    },
    kosongkanPilih: function () { this.pilih = {}; this.gambar(); if (this.o.saatPilih) this.o.saatPilih([]); }
  };
  function cocok(teks, q) { if (!q) return true; q = String(q).toLowerCase(); return String(teks || '').toLowerCase().indexOf(q) > -1; }

  /* ---------- Tooltip grafik ---------- */
  var tip = null;
  function tooltip() { if (!tip) { tip = D.createElement('div'); tip.className = 'tooltip-g'; tip.setAttribute('role', 'tooltip'); D.body.appendChild(tip); } return tip; }
  D.addEventListener('pointerover', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tt]'); if (!t) return; var el = tooltip(); el.innerHTML = t.getAttribute('data-tt'); var r = t.getBoundingClientRect(); var x = Math.min(W.innerWidth - 140, Math.max(140, r.left + r.width / 2)); el.style.left = x + 'px'; el.style.top = Math.max(60, r.top) + 'px'; el.classList.add('tampil'); });
  D.addEventListener('pointerout', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tt]'); if (t && tip) tip.classList.remove('tampil'); });
  function sembunyiTip() { if (tip) tip.classList.remove('tampil'); }
  W.addEventListener('scroll', sembunyiTip, { passive: true }); W.addEventListener('hashchange', sembunyiTip); D.addEventListener('pointerdown', sembunyiTip, true);

  /* ---------- Grafik SVG ---------- */
  var G = {
    lebar: function (el) { return Math.max(280, Math.floor((el && el.clientWidth) || 600)); },
    skala: function (maks) { if (maks <= 0) return { maks: 1, langkah: [0, 1] }; var p = Math.pow(10, Math.floor(Math.log10(maks))), m = Math.ceil(maks / p * 2) / 2 * p; if (m / 4 % 1 && m > 4) m = Math.ceil(maks / p) * p; var l = []; for (var i = 0; i <= 4; i++) l.push(m * i / 4); return { maks: m, langkah: l }; },
    /* Batang: stok (teal) + bagian kurang (oranye) di atas jalur abu */
    batang: function (el, data, o) {
      o = o || {}; var w = G.lebar(el), h = o.tinggi || 260, kiri = 36, bawah = 34, atas = 14, n = Math.max(1, data.length);
      var hit = {}; data.forEach(function (d) { hit[d.nama] = (hit[d.nama] || 0) + 1; });
      data = data.map(function (d) { return hit[d.nama] > 1 && d.kd ? Object.assign({}, d, { nama: d.nama + ' ·' + String(d.kd).slice(-4), tt: d.tt || ('<b>' + d.nama + '</b> (' + (d.erp || d.kd) + ')<br>Stok ' + (d.S === null ? 'belum ada' : F.n(d.S)) + ' · Kebutuhan ' + F.n(d.B) + (Math.max(0, (d.B || 0) - Math.max(0, d.S || 0)) ? '<br>Kurang ' + F.n(Math.max(0, (d.B || 0) - Math.max(0, d.S || 0))) : '') + (d.g ? '<br>' + F.gL(d.g) : '')) }) : d; });
      var slot0 = (w - kiri) / n, muatHuruf = Math.floor((slot0 - 6) / 6.6), putar = muatHuruf < 6 && data.some(function (d) { return d.nama.length > muatHuruf; }); if (putar) { bawah = 64; h += 30; }
      var maks = G.skala(Math.max.apply(null, data.map(function (d) { return Math.max(d.S || 0, d.B || 0); }).concat([1]))), ph = h - bawah - atas, slot = (w - kiri) / n, lb = Math.min(46, slot * .56);
      var y = function (v) { return atas + ph - (v / maks.maks) * ph; };
      var s = '<svg class="grafik" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + e(o.label || 'Kebutuhan vs stok') + '">';
      maks.langkah.forEach(function (v) { s += '<line class="grid-g" x1="' + kiri + '" x2="' + w + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (kiri - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + F.n(v, 0) + '</text>'; });
      data.forEach(function (d, i) {
        var x = kiri + i * slot + (slot - lb) / 2, S = Math.max(0, d.S || 0), B = d.B || 0, kurang = Math.max(0, B - S), r = Math.min(6, lb / 2);
        s += '<g data-tt="' + e(d.tt || ('<b>' + d.nama + '</b><br>Stok ' + (d.S === null ? 'belum ada' : F.n(d.S)) + ' · Kebutuhan ' + F.n(B) + (kurang ? '<br>Kurang ' + F.n(kurang) : '') + (d.g ? '<br>' + F.gL(d.g) : ''))) + '">';
        s += '<rect class="jalur" x="' + x + '" y="' + atas + '" width="' + lb + '" height="' + ph + '" rx="' + r + '"/>';
        if (S > 0) s += '<rect class="s1" x="' + x + '" y="' + y(S) + '" width="' + lb + '" height="' + Math.max(1, y(0) - y(S)) + '" rx="' + r + '"/>';
        if (kurang > 0) { var y1 = y(S + kurang), y2 = y(S) - (S > 0 ? 2 : 0); s += '<rect class="s2" x="' + x + '" y="' + y1 + '" width="' + lb + '" height="' + Math.max(2, y2 - y1) + '" rx="' + r + '"/>'; if (y2 - y1 > 16 && lb > 26) s += '<text x="' + (x + lb / 2) + '" y="' + (y1 + 14) + '" text-anchor="middle" style="fill:#fff;font-weight:700">-' + F.n(kurang, 0) + '</text>'; }
        if (S > 0 && y(0) - y(S) > 18 && lb > 26) s += '<text x="' + (x + lb / 2) + '" y="' + (y(0) - 7) + '" text-anchor="middle" style="fill:#fff;font-weight:700">' + F.n(S, 0) + '</text>';
        var maxH = putar ? 12 : Math.max(4, muatHuruf), lab = d.nama.length > maxH ? d.nama.slice(0, maxH - 1) + '…' : d.nama, lx = x + lb / 2, ly = h - bawah + 16;
        s += putar ? '<text x="' + lx + '" y="' + ly + '" text-anchor="end" transform="rotate(-38 ' + lx + ' ' + ly + ')" style="fill:var(--tinta-2)">' + e(lab) + '</text></g>' : '<text x="' + lx + '" y="' + (h - 12) + '" text-anchor="middle" style="fill:var(--tinta-2)">' + e(lab) + '</text></g>';
      });
      el.innerHTML = s + '</svg>';
    },
    /* Garis proyeksi stok: garis nol, titik pertama negatif ditandai */
    garis: function (el, titik, o) {
      o = o || {}; var w = G.lebar(el), h = o.tinggi || 240, kiri = 44, bawah = 30, atas = 14;
      var nilai = titik.map(function (t) { return t.stok; }).filter(function (v) { return v !== null && v !== undefined; });
      if (!nilai.length) { el.innerHTML = MR.UI.kosong('Data stok belum ada', 'Proyeksi butuh stok awal atau Saldo Cepat.', '', 'circle-question-mark'); return; }
      var mn = Math.min(0, Math.min.apply(null, nilai)), mx = Math.max(1, Math.max.apply(null, nilai)), rentang = mx - mn || 1; mx += rentang * .08; mn -= mn < 0 ? rentang * .08 : 0;
      var ph = h - bawah - atas, n = titik.length, xs = function (i) { return kiri + i * (w - kiri - 10) / Math.max(1, n - 1); }, ys = function (v) { return atas + ph - (v - mn) / (mx - mn) * ph; };
      var s = '<svg class="grafik" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + e(o.label || 'Proyeksi stok') + '">';
      for (var k = 0; k <= 4; k++) { var v = mn + (mx - mn) * k / 4; s += '<line class="grid-g" x1="' + kiri + '" x2="' + w + '" y1="' + ys(v) + '" y2="' + ys(v) + '"/><text x="' + (kiri - 6) + '" y="' + (ys(v) + 4) + '" text-anchor="end">' + F.n(v, 0) + '</text>'; }
      s += '<line class="nol" x1="' + kiri + '" x2="' + w + '" y1="' + ys(0) + '" y2="' + ys(0) + '"/>';
      var langkahLabel = Math.ceil(n / Math.max(4, Math.floor((w - kiri) / 64)));
      titik.forEach(function (t, i) { if (i % langkahLabel === 0) s += '<text x="' + xs(i) + '" y="' + (h - 8) + '" text-anchor="middle"' + (t.tg === o.acuan ? ' style="fill:var(--merek-tua);font-weight:700"' : '') + '>' + F.tglP(t.tg) + '</text>'; });
      var idxAcuan = titik.findIndex(function (t) { return t.tg === o.acuan; });
      if (idxAcuan > -1) s += '<line class="silang" x1="' + xs(idxAcuan) + '" x2="' + xs(idxAcuan) + '" y1="' + atas + '" y2="' + (atas + ph) + '"/>';
      var d = '', lalu = '', mulaiGaris = false;
      titik.forEach(function (t, i) { if (t.stok === null || t.stok === undefined) { mulaiGaris = false; return; } var cmd = (mulaiGaris ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + ys(t.stok).toFixed(1); if (t.lalu) lalu += cmd; else d += (d ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + ys(t.stok).toFixed(1); mulaiGaris = true; });
      if (lalu) s += '<path class="garis-seri" d="' + lalu + '" style="stroke:var(--redup-2)"/>';
      s += '<path class="garis-seri" d="' + d + '" style="stroke:var(--seri-2)"/>';
      var habis = -1; titik.forEach(function (t, i) { if (habis < 0 && !t.lalu && t.stok !== null && t.stok < 0) habis = i; });
      titik.forEach(function (t, i) { if (t.stok === null || t.stok === undefined) return; s += '<rect class="hit" x="' + (xs(i) - (w / n) / 2) + '" y="' + atas + '" width="' + (w / n) + '" height="' + ph + '" data-tt="' + e('<b>' + F.tgl(t.tg) + '</b><br>' + (t.lalu ? 'Stok buku ' : 'Proyeksi ') + F.n(t.stok) + (t.keb ? '<br>Kebutuhan ' + F.n(t.keb) : '')) + '"/>'; });
      if (habis > -1) s += '<circle cx="' + xs(habis) + '" cy="' + ys(titik[habis].stok) + '" r="6" style="fill:var(--kartu);stroke:var(--seri-nol);stroke-width:2.5"/><text x="' + Math.min(w - 60, xs(habis) + 10) + '" y="' + (ys(titik[habis].stok) - 10) + '" style="fill:var(--seri-nol);font-weight:700">Habis ' + F.tglP(titik[habis].tg) + '</text>';
      el.innerHTML = s + '</svg>';
    },
    /* Area dua seri (masuk/keluar per bulan) */
    area: function (el, data, o) {
      o = o || {}; var w = G.lebar(el), h = o.tinggi || 220, kiri = 34, bawah = 28, atas = 12, n = data.length;
      if (!n) { el.innerHTML = MR.UI.kosong('Belum ada transaksi', '', '', 'chart-line'); return; }
      var mx = G.skala(Math.max.apply(null, data.map(function (d) { return Math.max(d.masuk, d.keluar); }).concat([1]))), ph = h - bawah - atas;
      var xs = function (i) { return kiri + (n === 1 ? (w - kiri) / 2 : i * (w - kiri - 12) / (n - 1)); }, ys = function (v) { return atas + ph - v / mx.maks * ph; };
      var s = '<svg class="grafik" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Transaksi per bulan">';
      mx.langkah.forEach(function (v) { s += '<line class="grid-g" x1="' + kiri + '" x2="' + w + '" y1="' + ys(v) + '" y2="' + ys(v) + '"/><text x="' + (kiri - 6) + '" y="' + (ys(v) + 4) + '" text-anchor="end">' + F.n(v, 0) + '</text>'; });
      ['keluar', 'masuk'].forEach(function (f) {
        var line = data.map(function (d, i) { return (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + ys(d[f]).toFixed(1); }).join('');
        s += '<path class="area-' + (f === 'keluar' ? 's2' : 's1') + '" d="' + line + 'L' + xs(n - 1) + ' ' + ys(0) + 'L' + xs(0) + ' ' + ys(0) + 'Z"/><path class="garis-seri" style="stroke:var(--seri-' + (f === 'keluar' ? 2 : 1) + ')" d="' + line + '"/>';
      });
      data.forEach(function (d, i) { s += '<text x="' + xs(i) + '" y="' + (h - 8) + '" text-anchor="middle">' + F.bulan(d.bulan).split(' ')[0] + '</text><rect class="hit" x="' + (xs(i) - (w / n) / 2) + '" y="' + atas + '" width="' + (w / n) + '" height="' + ph + '" data-tt="' + e('<b>' + F.bulan(d.bulan) + '</b><br>Masuk ' + d.masuk + ' · Keluar ' + d.keluar) + '"/>'; });
      el.innerHTML = s + '</svg>';
    },
    spark: function (arr, warna) {
      if (!arr || !arr.length) return ''; var w = 96, h = 30, mx = Math.max.apply(null, arr.concat([1])), mn = Math.min.apply(null, arr.concat([0]));
      var d = arr.map(function (v, i) { return (i ? 'L' : 'M') + (i * (w - 2) / Math.max(1, arr.length - 1) + 1).toFixed(1) + ' ' + (h - 3 - (v - mn) / (mx - mn || 1) * (h - 6)).toFixed(1); }).join('');
      return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="' + (warna || 'var(--seri-2)') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    },
    tumpuk: function (dist) {
      var urut = [['siap', '#16A34A'], ['pas', '#D97706'], ['kurang', '#DC2626'], ['kurang_gedung', '#9F1239'], ['belum_ada', '#94A3B8']], tot = urut.reduce(function (a, x) { return a + (dist[x[0]] || 0); }, 0);
      if (!tot) return MR.UI.kosong('Belum ada kebutuhan', 'Tidak ada kebutuhan material dalam jendela ini.', '', 'circle-dashed');
      return '<div class="tumpuk-bar" role="img" aria-label="Distribusi status kesiapan">' + urut.filter(function (x) { return dist[x[0]]; }).map(function (x) { return '<i style="flex:' + dist[x[0]] + ';background:' + x[1] + '" data-tt="' + e('<b>' + ST[x[0]][0] + '</b>: ' + dist[x[0]] + ' material') + '"></i>'; }).join('') + '</div>' +
        '<div class="legenda jeda-k">' + urut.map(function (x) { return '<span><i style="background:' + x[1] + ';border-radius:50%"></i>' + ST[x[0]][0] + ' <b>' + (dist[x[0]] || 0) + '</b></span>'; }).join('') + '</div>';
    },
    /* Bagan Gantt per Production Order (pola aplikasi trial): kotak tahap diwarnai menurut tanggal acuan
       (lewat = gelap, hari acuan = hijau, akan datang = garis), garis oranye = tanggal acuan.
       baris: [{ label, sub, st: [[tahap, 'yyyy-mm-dd'], …] }] */
    gantt: function (baris, dari, sampai, acuan, o) {
      o = o || {};
      var NAMA = { R: 'Revival', P1: 'Pasase 1', P2: 'Pasase 2', P3: 'Pasase 3', P4: 'Pasase 4', P5: 'Pasase 5', I: 'Inokulasi', H: 'Harvest' };
      function hari(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
      var N = Math.max(1, hari(dari, sampai) + 1), px = N > 120 ? 6 : N > 62 ? 10 : 18;
      function pos(d) { return ((hari(dari, d) + 0.5) / N * 100).toFixed(3); }
      var skala = '';
      if (N > 92) { for (var m = dari.slice(0, 7); m + '-01' <= sampai; m = (function (ym) { var p = ym.split('-'), k = +p[0] * 12 + +p[1]; return Math.floor(k / 12) + '-' + ('0' + (k % 12 + 1)).slice(-2); })(m)) { var t0 = m + '-01' < dari ? dari : m + '-01'; skala += '<span style="left:' + pos(t0) + '%">' + F.bulan(m) + '</span>'; } }
      else { var langkah = N > 45 ? 7 : N > 21 ? 4 : N > 10 ? 2 : 1; for (var i = 0; i < N; i += langkah) { var dt = F.tambahHari(dari, i); skala += '<span style="left:' + pos(dt) + '%"' + (dt === acuan ? ' class="acuan"' : '') + '>' + F.tglP(dt) + '</span>'; } }
      var garisAcuan = acuan >= dari && acuan <= sampai ? '<i class="gt-acuan" style="left:' + pos(acuan) + '%"></i>' : '';
      var isi = baris.map(function (b) {
        var st = (b.st || []).slice().sort(function (x, y) { return x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0; }), bar = '', tanda = '';
        if (st.length) {
          var a = st[0][1] < dari ? dari : st[0][1], z = st[st.length - 1][1] > sampai ? sampai : st[st.length - 1][1];
          if (a <= z) bar = '<i class="gt-bar" style="left:' + pos(a) + '%;width:' + (pos(z) - pos(a)).toFixed(3) + '%"></i>';
          tanda = st.filter(function (x) { return x[1] >= dari && x[1] <= sampai; }).map(function (x) {
            var k = x[1] < acuan ? 'lalu' : x[1] === acuan ? 'kini' : 'nanti';
            return '<span class="gt-tanda ' + k + '" style="left:' + pos(x[1]) + '%" data-tt="' + e('<b>' + b.label + '</b><br>' + (NAMA[x[0]] || x[0]) + ' · ' + F.hari(x[1]) + ', ' + F.tgl(x[1])) + '">' + e(x[0]) + '</span>';
          }).join('');
        }
        var kosong = !st.length ? '<em class="gt-kosong">belum ada tanggal di jadwal</em>' : (!tanda && !bar ? '<em class="gt-kosong">tidak ada tahap di periode ini</em>' : '');
        return '<div class="gt-baris"><div class="gt-label"><b title="' + e(b.label) + '">' + e(b.label) + '</b>' + (b.sub ? '<small>' + e(b.sub) + '</small>' : '') + '</div><div class="gt-jalur">' + bar + tanda + garisAcuan + kosong + '</div></div>';
      }).join('');
      return '<div class="gantt-wadah"><div class="gantt" style="min-width:' + Math.max(620, N * px + 200) + 'px"><div class="gt-skala">' + skala + '</div>' + isi +
        '<div class="gt-legenda"><span>R = Revival · P1–P5 = Pasase · I = Inokulasi · H = Harvest</span><span><i class="gt-kotak lalu"></i>selesai</span><span><i class="gt-kotak kini"></i>hari acuan</span><span><i class="gt-kotak nanti"></i>akan datang</span><span><i class="gt-garis"></i>' + F.tgl(acuan) + '</span></div></div></div>';
    },
    /* Geser bagan Gantt yang lebih lebar dari layar supaya garis tanggal acuan (atau tahap pertama) langsung terlihat */
    ganttGulir: function (akar) {
      (akar || D).querySelectorAll('.gantt-wadah').forEach(function (w) {
        if (w.scrollWidth <= w.clientWidth + 4) return;
        var t = w.querySelector('.gt-acuan') || w.querySelector('.gt-tanda'); if (!t) return;
        var x = t.getBoundingClientRect().left - w.getBoundingClientRect().left + w.scrollLeft, lbl = w.querySelector('.gt-label');
        w.scrollLeft = Math.max(0, x - (lbl ? lbl.offsetWidth : 0) - 60);
      });
    },
    warnaHeat: function (v, mx) { if (!v) return ''; var t = Math.min(1, v / (mx || 1)); var a = [[255, 228, 214], [251, 180, 140], [246, 133, 80], [229, 88, 26]], i = Math.min(3, Math.floor(t * 3.999)); return 'rgb(' + a[i].join(',') + ')'; },
    heat: function (baris, tanggal, o) {
      o = o || {}; var mx = 0; baris.forEach(function (b) { tanggal.forEach(function (t) { mx = Math.max(mx, b.hari[t] || 0); }); });
      var hariIni = o.hariIni || F.hariIni();
      return '<div class="tabel-wadah"><table class="heat-tabel"><thead><tr><th></th>' + tanggal.map(function (t) { return '<th class="' + (t === hariIni ? 'hari-ini' : '') + '">' + F.tglP(t).replace(' ', '<br>') + '</th>'; }).join('') + (o.total ? '<th>Total</th>' : '') + '</tr></thead><tbody>' +
        baris.map(function (b) { return '<tr><td class="nm" title="' + e(b.nama) + '">' + e(b.nama) + '</td>' + tanggal.map(function (t) { var v = b.hari[t] || 0; return '<td class="sel" style="' + (v ? 'background:' + G.warnaHeat(v, mx) : '') + '" data-tt="' + e('<b>' + b.nama + '</b><br>' + F.tgl(t) + ': ' + F.n(v)) + '">' + (v ? F.n(v) : '') + '</td>'; }).join('') + (o.total ? '<td class="n" style="padding-left:8px;font-weight:600">' + F.n(b.total) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
    }
  };

  /* ---------- Excel (SheetJS dimuat lokal saat perlu) ---------- */
  var XL = {
    _p: null,
    muat: function () { if (W.XLSX) return Promise.resolve(W.XLSX); if (this._p) return this._p; this._p = new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = 'vendor/xlsx.mini.min.js'; s.onload = function () { ok(W.XLSX); }; s.onerror = function () { XL._p = null; gagal(new Error('Pustaka Excel gagal dimuat.')); }; D.head.appendChild(s); }); return this._p; },
    baca: function (file) {
      return XL.muat().then(function (X) {
        return new Promise(function (ok, gagal) {
          var r = new FileReader(); r.onerror = function () { gagal(new Error('Berkas tidak bisa dibaca.')); };
          r.onload = function () { try { var wb = X.read(r.result, { type: 'array', cellDates: false }); var sh = wb.Sheets[wb.SheetNames[0]]; ok(X.utils.sheet_to_json(sh, { defval: '', raw: true })); } catch (er) { gagal(new Error('Format berkas tidak dikenali.')); } };
          r.readAsArrayBuffer(file);
        });
      });
    },
    unduh: function (nama, lembar) { return XL.muat().then(function (X) { var wb = X.utils.book_new(); Object.keys(lembar).forEach(function (k) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(lembar[k]), k.slice(0, 31)); }); X.writeFile(wb, nama); }); },
    /* Normalisasi judul kolom → kunci internal */
    petakan: function (rows, peta) { return rows.map(function (r) { var o = {}; Object.keys(r).forEach(function (h) { var k = String(h).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); Object.keys(peta).forEach(function (f) { if (peta[f].indexOf(k) > -1 && o[f] === undefined) o[f] = r[h]; }); }); return o; }); },
    tanggalSel: function (v) { if (typeof v === 'number' && v > 30000 && v < 80000) { var d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return d.toISOString().slice(0, 10); } return v; }
  };
  /* ---------- Ekspor Excel & PDF (FR-22). jsPDF + AutoTable lokal, dimuat hanya saat dipakai ---------- */
  function teksHtml(h) {
    if (h === null || h === undefined) return ''; var s = String(h); if (s.indexOf('<') === -1 && s.indexOf('&') === -1) return s;
    var d = D.createElement('div'); d.innerHTML = s.replace(/<br\s*\/?>/gi, ' · ').replace(/<\/(small|span|div|b|i|em|strong|a)>/gi, '$& ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function muatSkrip(src, sri) { return new Promise(function (ok, gagal) { var s = D.createElement('script'); if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; } s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Pustaka ' + src.split('/').pop() + ' gagal dimuat.')); }; D.head.appendChild(s); }); }
  var PDF = { _p: null, muat: function () {
    if (W.jspdf && W.jspdf.jsPDF && W.jspdf.jsPDF.API.autoTable) return Promise.resolve(W.jspdf.jsPDF); if (this._p) return this._p;
    /* berkas lokal di vendor/ dipakai lebih dulu; cadangan jsDelivr (versi dikunci + SRI) hanya bila berkas lokal tidak ada, mis. di pratinjau demo */
    function muat2(lokal, cdn, sri) { return muatSkrip(lokal).catch(function () { return muatSkrip(cdn, sri); }); }
    var self = this; this._p = muat2('vendor/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js', 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3').then(function () { return muat2('vendor/jspdf.plugin.autotable.min.js', 'https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js', 'sha384-A77YsHWitrPuAj8E0AuB033EXzymUxIajnWKPzrrzqFoYYSCEpFennDUjMG2R1L3'); }).then(function () { return W.jspdf.jsPDF; }, function (er) { self._p = null; throw er; });
    return this._p;
  } };
  /* huruf bawaan PDF (Helvetica) hanya memuat Latin: tanda panah dll. diganti padanannya */
  function pdfTeks(v) { return String(v === null || v === undefined ? '' : v).replace(/→/g, '->').replace(/←/g, '<-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/−/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\u0000-\u00FF\u2013\u2014\u2026\u2022]/g, '?'); }
  var Ekspor = {
    namaBerkas: function (judul) { return String(judul).replace(/[^\w\s.-]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ' + F.hariIni(); },
    xlsx: function (judul, kepala, baris) { var lembar = {}; lembar[String(judul).replace(/[\\/?*:[\]]/g, ' ').slice(0, 31)] = [kepala].concat(baris); return XL.unduh(Ekspor.namaBerkas(judul) + '.xlsx', lembar).then(function () { MR.UI.toast('Excel diunduh (' + F.n(baris.length) + ' baris).', 'ok'); }); },
    /* bagian: [{ judul?, kepala, baris }]; o: { sub, tegak, info: [[label, nilai]], keBlob } */
    pdf: function (judul, bagian, o) {
      o = o || {};
      return PDF.muat().then(function (J) {
        var doc = new J({ orientation: o.tegak ? 'portrait' : 'landscape', unit: 'mm', format: 'a4' }), lebar = doc.internal.pageSize.getWidth(), tinggi = doc.internal.pageSize.getHeight();
        var b = Sesi.boot || {}, me = b.me || {}, s = b.setting || {}, waktu = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(25, 28, 34); doc.text(pdfTeks(judul), 14, 16);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(107, 114, 128);
        doc.text(pdfTeks((o.sub ? o.sub + ' · ' : '') + (s.nama_instansi || 'Dept. PBVM') + ' · dicetak ' + waktu + ' WIB oleh ' + (me.nama || me.username || '-')), 14, 22, { maxWidth: lebar - 28 });
        var y = 28;
        if (o.info && o.info.length) { doc.autoTable({ body: o.info.map(function (x) { return [pdfTeks(x[0]), pdfTeks(x[1])]; }), startY: y, theme: 'plain', styles: { fontSize: 9, cellPadding: 1.2 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 52 } }, margin: { left: 14, right: 14 } }); y = doc.lastAutoTable.finalY + 6; }
        bagian.forEach(function (bg) {
          if (bg.judul) { if (y > tinggi - 30) { doc.addPage(); y = 16; } doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(25, 28, 34); doc.text(pdfTeks(bg.judul), 14, y); y += 3; }
          doc.autoTable({ head: [bg.kepala.map(pdfTeks)], body: bg.baris.length ? bg.baris.map(function (r) { return r.map(pdfTeks); }) : [[{ content: 'Tidak ada data', colSpan: bg.kepala.length }]], startY: y, styles: { fontSize: 8, cellPadding: 1.6, overflow: 'linebreak', textColor: [40, 44, 52] }, headStyles: { fillColor: [12, 75, 92], textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [247, 248, 250] }, margin: { left: 14, right: 14, bottom: 14 } });
          y = doc.lastAutoTable.finalY + 8;
        });
        var n = doc.internal.getNumberOfPages();
        for (var i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(140); doc.text(pdfTeks('Monitoring Raw Material PBVM · ' + judul), 14, tinggi - 7); doc.text(i + ' / ' + n, lebar - 14, tinggi - 7, { align: 'right' }); }
        var nama = Ekspor.namaBerkas(judul) + '.pdf';
        if (o.keBlob) return { nama: nama, base64: doc.output('datauristring').split(',')[1] };
        doc.save(nama); MR.UI.toast('PDF diunduh.', 'ok');
        return { nama: nama };
      });
    }
  };


  /* ---------- Draf WA siap kirim ---------- */
  var WA = {
    buka: function (judul, teks, nomor) {
      var no = String(nomor || '').replace(/[^0-9]/g, '').replace(/^0/, '62');
      var m = MR.UI.modal({ judul: judul || 'Draf pesan WhatsApp', sub: 'Periksa dan ubah bila perlu, lalu kirim lewat WhatsApp.', isi: '<div class="fld"><label>Isi pesan</label><textarea class="inp" rows="12" data-wa>' + e(teks) + '</textarea></div>' + (no ? '<p class="redup kecil-t jeda-k">Tujuan: +' + e(no) + ' (nomor supervisor dari Pengaturan)</p>' : '<p class="redup kecil-t jeda-k">Tanpa nomor tujuan: WhatsApp akan meminta Anda memilih kontak.</p>'),
        kaki: '<button type="button" class="btn" data-salin>' + I('copy') + 'Salin</button><a class="btn primer" data-kirim target="_blank" rel="noopener">' + I('send') + 'Buka WhatsApp</a>' });
      var ta = m.el.querySelector('[data-wa]'), kirim = m.el.querySelector('[data-kirim]');
      function tautan() { kirim.href = 'https://wa.me/' + no + '?text=' + encodeURIComponent(ta.value); }
      tautan(); ta.addEventListener('input', tautan);
      m.el.querySelector('[data-salin]').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { MR.UI.toast('Pesan disalin.', 'ok'); }, function () { ta.select(); D.execCommand('copy'); MR.UI.toast('Pesan disalin.', 'ok'); }); };
      kirim.addEventListener('click', function () { tautan(); setTimeout(function () { m.tutup(); }, 50); });   // tautan biasa: tetap bekerja di bingkai/aplikasi terpasang
    }
  };
  function unduhBerkas(nama, isi, tipe) { var b = new Blob([isi], { type: tipe || 'application/json' }), a = D.createElement('a'); a.href = URL.createObjectURL(b); a.download = nama; D.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function bolehTulis() { return Sesi.me && (Sesi.me.peran === 'admin' || Sesi.me.peran === 'operator'); }
  function admin() { return Sesi.me && Sesi.me.peran === 'admin'; }
  W.UIX = { F: F, status: status, tingkat: tingkat, jenis: jenis, taut: taut, MS: MS, MSLV: MSLV, ST: ST, segGedung: segGedung, opsiGedung: opsiGedung, opsiProject: opsiProject, opsiPO: opsiPO, kepala: kepala, Tabel: Tabel, cocok: cocok, G: G, XL: XL, Ekspor: Ekspor, teksHtml: teksHtml, WA: WA, unduhBerkas: unduhBerkas, bolehTulis: bolehTulis, admin: admin, e: e };
})(window, document);
