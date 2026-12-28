/**
 * 04_Butir_v1.18.gs — butir, penilaian, format borang, impor/salin butir, perhitungan borang.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Definisi butir & penilaian ============================ */

/**
 * Format opsi: "Label=nilai;Label=nilai" (dipisah titik koma). Nilai diambil setelah tanda "=" terakhir.
 * Untuk tipe "pilihan": opsi = pilihan jawaban. Untuk tipe "skala": opsi = label opsional per angka.
 */
function parseOpsi_(str) {
  var items = [], bad = false;
  s_(str).split(';').forEach(function (piece) {
    piece = piece.trim();
    if (!piece) return;
    var i = piece.lastIndexOf('=');
    var label = i > 0 ? piece.slice(0, i).trim() : '';
    var raw = i > 0 ? piece.slice(i + 1).trim() : '';
    var v = Number(raw);
    if (!label || raw === '' || !isFinite(v)) { bad = true; return; }
    items.push({ label: label, nilai: v });
  });
  return { items: items, bad: bad };
}

function defOf_(r) {
  var tipe = s_(r.tipe).toLowerCase() || 'skala';
  var d = {
    indikator_id: s_(r.indikator_id), standar: s_(r.standar) || 'Umum', kode: s_(r.kode),
    pernyataan: s_(r.pernyataan),
    bobot: Number(r.bobot) > 0 ? Number(r.bobot) : 1,
    aktif: isTrue_(r.aktif), tipe: tipe,
    urutan: s_(r.urutan) === '' ? 0 : Number(r.urutan),
    tahun_mulai: s_(r.tahun_mulai) === '' ? '' : Number(r.tahun_mulai),
    tahun_akhir: s_(r.tahun_akhir) === '' ? '' : Number(r.tahun_akhir),
    format_id: s_(r.format_id),
    skor_min: '', skor_max: '', opsi: [], opsi_raw: '', _opsiBad: false, target: '', arah: '',
    _row: r._row
  };
  if (tipe === 'skala' || tipe === 'pilihan') {
    d.opsi_raw = s_(r.opsi);
    var po = parseOpsi_(d.opsi_raw);
    d.opsi = po.items; d._opsiBad = po.bad;
  }
  if (tipe === 'skala') {
    d.skor_min = s_(r.skor_min) === '' ? 1 : Number(r.skor_min);
    d.skor_max = s_(r.skor_max) === '' ? 4 : Number(r.skor_max);
  } else if (tipe === 'angka') {
    d.target = s_(r.target) === '' ? NaN : Number(r.target);
    d.arah = s_(r.arah).toLowerCase() === 'turun' ? 'turun' : 'naik';
  }
  return d;
}

/** Mengembalikan pesan kesalahan (string) atau '' bila definisi valid. */
function validateDef_(d) {
  if (TIPE_VALID.indexOf(d.tipe) < 0) return 'Tipe jawaban tidak dikenal.';
  if (!d.kode) return 'Kode wajib diisi.';
  if (!d.pernyataan) return 'Pernyataan wajib diisi.';
  if (d.kode.length > 30 || d.standar.length > 100 || d.pernyataan.length > 1000) return 'Teks terlalu panjang.';
  if (!(d.bobot > 0 && d.bobot <= 1000)) return 'Bobot harus lebih dari 0.';
  if (!isFinite(d.urutan)) return 'Urutan harus angka.';
  var th = function (v) { return v === '' || (Number.isInteger(v) && v >= 2000 && v <= 2100); };
  if (!th(d.tahun_mulai) || !th(d.tahun_akhir)) return 'Tahun berlaku harus berupa tahun 2000–2100.';
  if (d.tahun_mulai !== '' && d.tahun_akhir !== '' && d.tahun_mulai > d.tahun_akhir) return 'Tahun mulai tidak boleh setelah tahun akhir.';
  if (d._opsiBad) return 'Format opsi salah. Tulis satu per baris: Label=nilai.';
  var labels = {};
  var okLabel = function (o) {
    if (o.label.length > 120) return 'Label opsi maksimal 120 karakter.';
    if (/^[=+\-@]/.test(o.label)) return 'Label opsi tidak boleh diawali = + - atau @.';
    if (labels[o.label]) return 'Label opsi tidak boleh kembar: ' + o.label;
    labels[o.label] = true; return '';
  };
  var i, e;
  if (d.tipe === 'skala') {
    if (!Number.isInteger(d.skor_min) || !Number.isInteger(d.skor_max)) return 'Skor minimum dan maksimum harus bilangan bulat.';
    if (d.skor_min < 0 || d.skor_max <= d.skor_min || d.skor_max > 100) return 'Rentang skala harus 0 ≤ minimum < maksimum ≤ 100.';
    var seen = {};
    for (i = 0; i < d.opsi.length; i++) {
      var o = d.opsi[i];
      if (!Number.isInteger(o.nilai) || o.nilai < d.skor_min || o.nilai > d.skor_max) return 'Label skala harus memakai angka bulat dalam rentang ' + d.skor_min + '–' + d.skor_max + '.';
      if (seen[o.nilai]) return 'Angka ' + o.nilai + ' diberi label lebih dari sekali.';
      seen[o.nilai] = true;
      e = okLabel(o); if (e) return e;
    }
  } else if (d.tipe === 'pilihan') {
    if (d.opsi.length < 2) return 'Tipe pilihan butuh minimal 2 opsi.';
    var mx = -Infinity, mn = Infinity;
    for (i = 0; i < d.opsi.length; i++) {
      if (d.opsi[i].nilai < 0) return 'Nilai opsi tidak boleh negatif.';
      mx = Math.max(mx, d.opsi[i].nilai); mn = Math.min(mn, d.opsi[i].nilai);
      e = okLabel(d.opsi[i]); if (e) return e;
    }
    if (!(mx > 0) || mx === mn) return 'Nilai opsi harus bervariasi dan nilai tertinggi lebih dari 0.';
  } else if (d.tipe === 'angka') {
    if (!isFinite(d.target) || !(d.target > 0)) return 'Target angka harus lebih dari 0.';
  }
  return '';
}

function allDefs_() {
  if (!REQ_.defs) REQ_.defs = readTable_('Indikator').map(defOf_);
  return REQ_.defs;
}

/* ---- Format borang: himpunan butir per level (prodi/fakultas), jenjang, dan rentang tahun ---- */

// Kategori dibandingkan tanpa membedakan huruf besar/kecil dan spasi ganda.
function kat_(v) { return s_(v).replace(/\s+/g, ' ').toLowerCase(); }
// Menambahkan header yang belum ada di akhir baris judul (sheet versi lama) agar kolom baru bisa ditulis.
function ensureHeaders_(name) {
  var sh = ss_().getSheetByName(name); if (!sh) return;
  var h = (sh.getDataRange().getValues()[0] || []).map(String);
  SHEETS[name].forEach(function (c) {
    if (h.indexOf(c) < 0) { sh.getRange(1, h.length + 1, 1, 1).setValues([[c]]).setFontWeight('bold'); h.push(c); }
  });
}
function jenjangCanon_(v) {
  var k = s_(v).toUpperCase().replace(/[\s.\-_]/g, '');
  return JENJANG_VALID.filter(function (j) { return j.toUpperCase() === k; })[0] || '';
}
function formatOf_(r) {
  var raw = list_(r.jenjang);
  return {
    format_id: s_(r.format_id), nama: s_(r.nama),
    level: levelOf_(r.level),
    jenjang: raw.map(jenjangCanon_).filter(Boolean), jenjang_raw: raw,
    tahun_mulai: s_(r.tahun_mulai) === '' ? '' : Number(r.tahun_mulai),
    tahun_akhir: s_(r.tahun_akhir) === '' ? '' : Number(r.tahun_akhir),
    aktif: isTrue_(r.aktif), kategori: s_(r.kategori), tambahan: isTrue_(r.tambahan), _row: r._row
  };
}
// Sheet "Format" boleh belum ada (basis data v1.3): dianggap tidak ada format.
function allFormats_() {
  if (!REQ_.fmts) REQ_.fmts = ss_().getSheetByName('Format') ? readTable_('Format').map(formatOf_) : [];
  return REQ_.fmts;
}
/**
 * Format yang berlaku untuk satu unit & tahun: yang aktif, selevel, mencakup jenjang dan tahunnya.
 * Bila lebih dari satu cocok: yang ber-kategori menang, lalu yang menyebut jenjang, lalu tahun mulai terbaru, lalu baris teratas.
 */
function formatCocok_(f, tahun, unit) {
  var jk = jenjangCanon_(unit.jenjang);
  if (!f.aktif || f.level !== unit.level) return false;
  if (f.tahun_mulai !== '' && tahun < f.tahun_mulai) return false;
  if (f.tahun_akhir !== '' && tahun > f.tahun_akhir) return false;
  if (unit.level === 'prodi' && f.jenjang.length && f.jenjang.indexOf(jk) < 0) return false;
  if (f.kategori && kat_(f.kategori) !== kat_(unit.kategori)) return false;
  return true;
}
function formatFor_(tahun, unit, formats) {
  formats = formats || allFormats_();
  var c = formats.filter(function (f) { return !f.tambahan && formatCocok_(f, tahun, unit); });
  c.sort(function (a, b) {
    return ((b.kategori ? 1 : 0) - (a.kategori ? 1 : 0)) || ((b.jenjang.length ? 1 : 0) - (a.jenjang.length ? 1 : 0)) ||
      ((b.tahun_mulai === '' ? 0 : b.tahun_mulai) - (a.tahun_mulai === '' ? 0 : a.tahun_mulai)) || (a._row - b._row);
  });
  return c[0] || null;
}
// Format tambahan ("standar tambahan"): semua yang cocok berlaku bersama format utama.
function tambahanFor_(tahun, unit, formats) {
  formats = formats || allFormats_();
  return formats.filter(function (f) { return f.tambahan && formatCocok_(f, tahun, unit); })
    .sort(function (a, b) { return a._row - b._row; });
}
// Semua format yang berlaku (utama lebih dulu, lalu tambahan).
function formatIds_(tahun, unit, formats) {
  var u = formatFor_(tahun, unit, formats), ids = u ? [u.format_id] : [];
  tambahanFor_(tahun, unit, formats).forEach(function (f) { ids.push(f.format_id); });
  return ids;
}
function formatKey_(tahun, unit, formats) {
  var u = formatFor_(tahun, unit, formats);
  return (u ? u.format_id : '') + '|' + tambahanFor_(tahun, unit, formats).map(function (f) { return f.format_id; }).sort().join(',');
}
// Nama format untuk tampilan: "Utama + Tambahan 1 + Tambahan 2".
function formatLabel_(tahun, unit) {
  var u = formatFor_(tahun, unit), n = u ? [u.nama] : [];
  tambahanFor_(tahun, unit).forEach(function (f) { n.push(f.nama); });
  return n.join(' + ');
}

// Unit borang: prodi (level "prodi") atau fakultas (level "fakultas", id "FAK:<fakultas_id>").
function prodiUnit_(p) { p.level = 'prodi'; return p; }
function fakUnit_(f) {
  return { prodi_id: 'FAK:' + s_(f.fakultas_id), nama: 'Borang Fakultas — ' + s_(f.nama), jenjang: 'Fakultas',
    jurusan_id: '', fakultas_id: s_(f.fakultas_id), kategori: s_(f.kategori), level: 'fakultas' };
}
function fakultasUnits_() { return readTable_('Fakultas').map(fakUnit_); }
// Borang jurusan: unit dengan id "JUR:<jurusan_id>"; mengikuti format level "jurusan".
function jurUnit_(j) {
  return { prodi_id: 'JUR:' + s_(j.jurusan_id), nama: 'Borang Jurusan — ' + s_(j.nama), jenjang: 'Jurusan',
    jurusan_id: s_(j.jurusan_id), fakultas_id: s_(j.fakultas_id), kategori: '', level: 'jurusan' };
}
function jurusanUnits_() { return readTable_('Jurusan').map(jurUnit_); }
// Borang universitas: satu unit "UNIV"; diisi Enumerator Universitas, disahkan Wakil Rektor setelah Auditor dan Supervisor.
function univUnit_() {
  return { prodi_id: 'UNIV', nama: 'Borang Universitas', jenjang: 'Universitas', jurusan_id: '', fakultas_id: '', kategori: '', level: 'universitas' };
}
function unitsByLevel_(level) {
  return level === 'universitas' ? [univUnit_()] : (level === 'fakultas' ? fakultasUnits_() : (level === 'jurusan' ? jurusanUnits_() : readTable_('Prodi').map(prodiUnit_)));
}
function unitIndex_() {
  var m = {};
  readTable_('Prodi').forEach(function (p) { m[s_(p.prodi_id)] = prodiUnit_(p); });
  fakultasUnits_().forEach(function (u) { m[u.prodi_id] = u; });
  jurusanUnits_().forEach(function (u) { m[u.prodi_id] = u; });
  m.UNIV = univUnit_();
  return m;
}

// Butir yang berlaku untuk unit pada suatu tahun (aktif, valid, dalam masa berlaku, sesuai format), terurut.
// Butir tanpa format_id = butir umum, berlaku di semua format level prodi.
function defsFor_(tahun, unit) {
  unit = unit || { level: 'prodi', jenjang: '' };
  var ids = formatIds_(tahun, unit);
  var key = 'defs_' + tahun + '_' + unit.level + '_' + ids.join(',');
  if (REQ_[key]) return REQ_[key];
  REQ_[key] = allDefs_().filter(function (d) {
    return d.aktif && !validateDef_(d) &&
      (d.tahun_mulai === '' || tahun >= d.tahun_mulai) &&
      (d.tahun_akhir === '' || tahun <= d.tahun_akhir) &&
      ((d.format_id !== '' && ids.indexOf(d.format_id) >= 0) || (d.format_id === '' && unit.level === 'prodi'));
  }).sort(function (a, b) { return (a.urutan - b.urutan) || (a._row - b._row); });
  return REQ_[key];
}

/**
 * Mengubah jawaban mentah menjadi {jawaban, nilai}. nilai dalam 0..1 (null/'' bila tidak dinilai).
 *  skala  : bilangan bulat min..max      -> nilai = jawaban / max
 *  pilihan: salah satu label opsi        -> nilai = nilai opsi / nilai opsi tertinggi
 *  angka  : bilangan >= 0                -> naik: jawaban/target ; turun: target/jawaban (maks 1)
 *  teks   : uraian bebas (maks 2000)     -> tidak dinilai
 */
function evalJawaban_(d, raw) {
  var v = (raw === undefined || raw === null) ? '' : (typeof raw === 'string' ? raw.trim() : raw);
  if (v === '') return { jawaban: '', nilai: '' };
  var pre = 'Butir ' + d.kode + ': ';
  switch (d.tipe) {
    case 'skala': {
      var n = Number(v);
      if (!Number.isInteger(n) || n < d.skor_min || n > d.skor_max) {
        throw fail_('BAD_REQUEST', pre + 'jawaban harus bilangan bulat ' + d.skor_min + '–' + d.skor_max + '.');
      }
      return { jawaban: n, nilai: round4_(n / d.skor_max) };
    }
    case 'pilihan': {
      var o = d.opsi.filter(function (x) { return x.label === String(v); })[0];
      if (!o) throw fail_('BAD_REQUEST', pre + 'pilihan jawaban tidak valid.');
      var mx = Math.max.apply(null, d.opsi.map(function (x) { return x.nilai; }));
      return { jawaban: o.label, nilai: round4_(o.nilai / mx) };
    }
    case 'angka': {
      var a = Number(v);
      if (!isFinite(a) || a < 0 || a > 1e9) throw fail_('BAD_REQUEST', pre + 'jawaban harus angka 0 atau lebih.');
      var ratio = d.arah === 'turun' ? (a <= d.target ? 1 : d.target / a) : a / d.target;
      return { jawaban: a, nilai: round4_(Math.min(1, ratio)) };
    }
    default:
      return { jawaban: String(v).slice(0, 2000), nilai: '' };
  }
}

// Skor tertimbang per standar dan keseluruhan (skala 0–4) untuk satu prodi & tahun.
function scoreOf_(defs, isianRows) {
  var by = {};
  isianRows.forEach(function (r) { by[s_(r.indikator_id)] = r; });
  var std = {}, order = [], tw = 0, ts = 0, answered = 0;
  defs.forEach(function (d) {
    if (!std[d.standar]) { std[d.standar] = { sw: 0, ss: 0 }; order.push(d.standar); }
    var r = by[d.indikator_id];
    if (!r || s_(r.jawaban) === '') return;
    answered++;
    if (d.tipe === 'teks' || s_(r.nilai) === '') return;
    var n = Number(r.nilai);
    if (isNaN(n)) return;
    std[d.standar].sw += d.bobot; std[d.standar].ss += n * d.bobot;
    tw += d.bobot; ts += n * d.bobot;
  });
  var standar = {};
  order.forEach(function (nm) { standar[nm] = std[nm].sw ? round2_(std[nm].ss / std[nm].sw * 4) : null; });
  return {
    skor: tw ? round2_(ts / tw * 4) : null,
    progres: defs.length ? Math.round(answered / defs.length * 100) : 0,
    standar: standar,
    order: order
  };
}

// Nilai audit menggantikan isian prodi pada butir yang sudah diaudit; butir lain memakai isian prodi.
function mergedRows_(isianRows, auditRows) {
  var by = {};
  isianRows.forEach(function (r) { by[s_(r.indikator_id)] = r; });
  auditRows.forEach(function (a) { if (s_(a.jawaban) !== '') by[s_(a.indikator_id)] = a; });
  return Object.keys(by).map(function (k) { return by[k]; });
}
function auditOf_(tahun, pid) {
  if (TBL_RO_) return (indeksRO_('Audit')[tahun + '|' + pid] || []).slice();
  return readTable_('Audit').filter(function (r) { return Number(r.tahun) === tahun && s_(r.prodi_id) === pid; });
}
// Persentase butir bernilai yang sudah diberi nilai audit.
function auditProgress_(defs, auditRows) {
  var scored = defs.filter(function (d) { return d.tipe !== 'teks'; });
  if (!scored.length) return 100;
  var done = {};
  auditRows.forEach(function (a) { if (s_(a.jawaban) !== '') done[s_(a.indikator_id)] = true; });
  return Math.round(scored.filter(function (d) { return done[d.indikator_id]; }).length / scored.length * 100);
}


/* ============================ Kelola butir (admin) ============================ */

function requireButir_(user) {
  requireIzin_(user, 'kelola_butir', 'Peran Anda tidak memiliki izin mengelola butir.');
}

// indikator_id -> { tahun: true } untuk butir yang sudah punya jawaban
function usedYears_() {
  var m = {};
  readTable_('Isian').forEach(function (r) {
    if (s_(r.jawaban) === '') return;
    var id = s_(r.indikator_id);
    (m[id] = m[id] || {})[Number(r.tahun)] = true;
  });
  return m;
}
function yearsOf_(used, id) {
  return Object.keys(used[id] || {}).map(Number).sort(function (a, b) { return a - b; });
}
function defOut_(d, used) {
  return {
    indikator_id: d.indikator_id, standar: d.standar, kode: d.kode, pernyataan: d.pernyataan, bobot: d.bobot,
    aktif: d.aktif, tipe: d.tipe, skor_min: d.skor_min, skor_max: d.skor_max, opsi: d.opsi,
    target: isFinite(d.target) ? d.target : '', arah: d.arah, urutan: d.urutan,
    tahun_mulai: d.tahun_mulai, tahun_akhir: d.tahun_akhir, format_id: d.format_id,
    dipakai: yearsOf_(used, d.indikator_id), error: validateDef_(d)
  };
}
// Tanda tangan bagian yang tidak boleh berubah setelah butir dipakai.
function sig_(d) {
  return JSON.stringify([d.tipe, d.bobot, d.tahun_mulai, d.skor_min, d.skor_max, d.opsi,
    isFinite(d.target) ? d.target : '', d.arah, d.format_id]);
}

function actIndikatorList_(user) {
  requireButir_(user);
  var used = usedYears_();
  var items = allDefs_().sort(function (a, b) { return (a.urutan - b.urutan) || (a._row - b._row); })
    .map(function (d) { return defOut_(d, used); });
  var standar = [];
  items.forEach(function (i) { if (standar.indexOf(i.standar) < 0) standar.push(i.standar); });
  return { items: items, standar: standar, tahunList: config_().tahunList,
    formats: allFormats_().map(function (f) { return { format_id: f.format_id, nama: f.nama, level: f.level, aktif: f.aktif }; }) };
}

function nextIndikatorId_(defs) {
  var mx = 0;
  defs.forEach(function (d) { var m = /^I(\d+)$/.exec(d.indikator_id); if (m) mx = Math.max(mx, Number(m[1])); });
  var n = String(mx + 1);
  return 'I' + (n.length < 2 ? '0' + n : n);
}

function actIndikatorSave_(user, p) {
  requireButir_(user);
  var bobot = Number(p.bobot);
  if (!(bobot > 0)) throw fail_('BAD_REQUEST', 'Bobot harus lebih dari 0.');
  var defs = allDefs_();
  var id = s_(p.indikator_id);
  var old = null;
  if (id) {
    old = defs.filter(function (d) { return d.indikator_id === id; })[0];
    if (!old) throw fail_('NOT_FOUND', 'Butir tidak ditemukan.');
  }
  var d = defOf_({
    indikator_id: id, standar: s_(p.standar), kode: s_(p.kode), pernyataan: s_(p.pernyataan), bobot: bobot,
    aktif: !(p.aktif === false || p.aktif === 'false'), tipe: s_(p.tipe).toLowerCase(),
    skor_min: p.skor_min, skor_max: p.skor_max, opsi: s_(p.opsi), target: p.target, arah: p.arah,
    urutan: p.urutan, tahun_mulai: p.tahun_mulai, tahun_akhir: p.tahun_akhir, format_id: s_(p.format_id)
  });
  var err = validateDef_(d);
  if (err) throw fail_('BAD_REQUEST', err);
  if (d.format_id && !allFormats_().some(function (f) { return f.format_id === d.format_id; })) throw fail_('BAD_REQUEST', 'Format borang tidak ditemukan: ' + d.format_id);

  if (old) {
    var years = yearsOf_(usedYears_(), id);
    if (years.length) {
      var lockMsg = 'Butir ini sudah dipakai pada tahun ' + years.join(', ') + '. ';
      if (sig_(d) !== sig_(old)) {
        throw fail_('LOCKED', lockMsg + 'Tipe, rentang/opsi, target, bobot, tahun mulai, dan format tidak dapat diubah. ' +
          'Buat butir baru, lalu akhiri butir lama dengan "berlaku sampai tahun".');
      }
      if (!d.aktif) throw fail_('LOCKED', lockMsg + 'Jangan dinonaktifkan; isi "berlaku sampai tahun" agar data lama tetap utuh.');
      if (d.tahun_akhir !== '' && d.tahun_akhir < years[years.length - 1]) {
        throw fail_('LOCKED', lockMsg + 'Tahun akhir tidak boleh lebih awal dari ' + years[years.length - 1] + '.');
      }
    }
  } else {
    d.indikator_id = nextIndikatorId_(defs);
    if (s_(p.urutan) === '') d.urutan = defs.reduce(function (m, x) { return Math.max(m, x.urutan); }, 0) + 1;
  }

  var row = [d.indikator_id, safeCell_(d.standar), safeCell_(d.kode), safeCell_(d.pernyataan), d.bobot, d.aktif, d.tipe,
    d.skor_min, d.skor_max, safeCell_(d.opsi_raw), isFinite(d.target) ? d.target : '', d.arah, d.urutan,
    d.tahun_mulai, d.tahun_akhir, d.format_id];
  var sh = ss_().getSheetByName('Indikator');
  if (old) sh.getRange(old._row, 1, 1, row.length).setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  memoReset_(); clearPublicCache_();
  log_(user, old ? 'BUTIR_UBAH' : 'BUTIR_BARU', '', '', d.indikator_id + ' ' + d.kode);
  return defOut_(defOf_(readTable_('Indikator').filter(function (r) { return s_(r.indikator_id) === d.indikator_id; })[0]), usedYears_());
}

function actIndikatorHapus_(user, p) {
  requireButir_(user);
  var id = s_(p.indikator_id);
  var d = allDefs_().filter(function (x) { return x.indikator_id === id; })[0];
  if (!d) throw fail_('NOT_FOUND', 'Butir tidak ditemukan.');
  var years = yearsOf_(usedYears_(), id);
  if (years.length) {
    throw fail_('LOCKED', 'Butir sudah dipakai pada tahun ' + years.join(', ') + ' dan tidak dapat dihapus. Isi "berlaku sampai tahun" untuk mengakhirinya.');
  }
  ss_().getSheetByName('Indikator').deleteRow(d._row);
  memoReset_(); clearPublicCache_();
  log_(user, 'BUTIR_HAPUS', '', '', id + ' ' + d.kode);
  return { dihapus: id };
}


/* ============================ Kelola format borang (admin) ============================ */

function actFormatList_(user) {
  requireButir_(user);
  var defs = allDefs_();
  var idx = unitIndex_();
  var pairs = {};
  readTable_('Isian').forEach(function (r) {
    if (s_(r.jawaban) === '') return;
    pairs[Number(r.tahun) + '|' + s_(r.prodi_id)] = [Number(r.tahun), s_(r.prodi_id)];
  });
  var dipakai = {};
  Object.keys(pairs).forEach(function (k) {
    var u = idx[pairs[k][1]]; if (!u) return;
    formatIds_(pairs[k][0], u).forEach(function (fid) { (dipakai[fid] = dipakai[fid] || {})[pairs[k][0]] = true; });
  });
  var jen = {}, kats = {};
  readTable_('Prodi').forEach(function (p) { var j = jenjangCanon_(p.jenjang); if (j) jen[j] = true; if (s_(p.kategori)) kats[s_(p.kategori)] = true; });
  readTable_('Fakultas').forEach(function (p) { if (s_(p.kategori)) kats[s_(p.kategori)] = true; });
  allFormats_().forEach(function (f) { if (f.kategori) kats[f.kategori] = true; });
  return {
    formats: allFormats_().map(function (f) {
      return {
        format_id: f.format_id, nama: f.nama, level: f.level, jenjang: f.jenjang, tahun_mulai: f.tahun_mulai,
        tahun_akhir: f.tahun_akhir, aktif: f.aktif, kategori: f.kategori, tambahan: f.tambahan,
        jumlah_butir: defs.filter(function (d) { return d.format_id === f.format_id; }).length,
        dipakai: Object.keys(dipakai[f.format_id] || {}).map(Number).sort()
      };
    }),
    umum: defs.filter(function (d) { return d.format_id === ''; }).length,
    jenjangList: JENJANG_VALID, jenjangAda: Object.keys(jen), kategoriList: Object.keys(kats).sort()
  };
}

function nextFormatId_(fm) {
  var mx = 0;
  fm.forEach(function (f) { var m = /^FM(\d+)$/.exec(f.format_id); if (m) mx = Math.max(mx, Number(m[1])); });
  var n = String(mx + 1);
  return 'FM' + (n.length < 2 ? '0' + n : n);
}

// Menolak perubahan format yang akan mengganti format borang yang SUDAH berisi data (agar data lama tetap utuh).
function guardFormat_(newFormats) {
  var cur = allFormats_(), idx = unitIndex_(), seen = {}, bad = [];
  readTable_('Isian').forEach(function (r) {
    if (s_(r.jawaban) === '') return;
    var k = Number(r.tahun) + '|' + s_(r.prodi_id);
    if (seen[k]) return; seen[k] = true;
    var u = idx[s_(r.prodi_id)]; if (!u) return;
    if (formatKey_(Number(r.tahun), u, cur) !== formatKey_(Number(r.tahun), u, newFormats)) bad.push(s_(u.nama) + ' ' + Number(r.tahun));
  });
  if (bad.length) {
    throw fail_('LOCKED', 'Perubahan ini akan mengganti format borang yang sudah berisi data (' + bad.slice(0, 5).join('; ') +
      (bad.length > 5 ? '; …' : '') + '). Atur "berlaku mulai" ke tahun yang belum berisi data.');
  }
}

function actFormatSave_(user, p) {
  requireButir_(user);
  var nama = s_(p.nama);
  if (!nama || nama.length > 100) throw fail_('BAD_REQUEST', 'Nama format wajib diisi (maks. 100 karakter).');
  if (/^[=+\-@]/.test(nama)) throw fail_('BAD_REQUEST', 'Nama format tidak boleh diawali = + - atau @.');
  var level = s_(p.level).toLowerCase();
  if (LEVEL_VALID.indexOf(level) < 0) throw fail_('BAD_REQUEST', 'Level harus prodi, jurusan, fakultas, atau universitas.');
  var rawJ = Array.isArray(p.jenjang) ? p.jenjang : list_(p.jenjang), jenjang = [];
  rawJ.forEach(function (j) {
    var c = jenjangCanon_(j);
    if (!c) throw fail_('BAD_REQUEST', 'Jenjang tidak dikenal: ' + s_(j) + '. Pilihan: ' + JENJANG_VALID.join(', ') + '.');
    if (jenjang.indexOf(c) < 0) jenjang.push(c);
  });
  if (level !== 'prodi' && jenjang.length) throw fail_('BAD_REQUEST', 'Format level ' + level + ' tidak memakai jenjang.');
  var th = function (v) { return v === '' ? '' : Number(v); };
  var tm = th(s_(p.tahun_mulai)), ta = th(s_(p.tahun_akhir));
  var okTh = function (v) { return v === '' || (Number.isInteger(v) && v >= 2000 && v <= 2100); };
  if (!okTh(tm) || !okTh(ta)) throw fail_('BAD_REQUEST', 'Tahun berlaku harus berupa tahun 2000–2100.');
  if (tm !== '' && ta !== '' && tm > ta) throw fail_('BAD_REQUEST', 'Tahun mulai tidak boleh setelah tahun akhir.');
  var aktif = !(p.aktif === false || p.aktif === 'false');
  var kategori = katOk_(p.kategori);
  var tambahan = p.tambahan === true || p.tambahan === 'true';

  var cur = allFormats_(), id = s_(p.format_id), old = null;
  if (id) {
    old = cur.filter(function (f) { return f.format_id === id; })[0];
    if (!old) throw fail_('NOT_FOUND', 'Format tidak ditemukan.');
    if (old.level !== level && defsUsedBy_(id)) throw fail_('LOCKED', 'Level format yang sudah memiliki butir tidak dapat diubah.');
  } else {
    id = nextFormatId_(cur);
  }
  var nf = { format_id: id, nama: nama, level: level, jenjang: jenjang, jenjang_raw: jenjang, tahun_mulai: tm, tahun_akhir: ta,
    aktif: aktif, kategori: kategori, tambahan: tambahan, _row: old ? old._row : 1e9 };
  guardFormat_(cur.filter(function (f) { return f.format_id !== id; }).concat([nf]));

  var sh = ss_().getSheetByName('Format');
  if (!sh) {
    sh = ss_().insertSheet('Format');
    sh.getRange(1, 1, 1, SHEETS.Format.length).setValues([SHEETS.Format]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else { ensureHeaders_('Format'); }
  var row = [id, safeCell_(nama), level, jenjang.join(','), tm, ta, aktif, safeCell_(kategori), tambahan];
  if (old) sh.getRange(old._row, 1, 1, row.length).setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  memoReset_(); clearPublicCache_();
  log_(user, old ? 'FORMAT_UBAH' : 'FORMAT_BARU', '', '', id + ' ' + nama + ' (' + level + (jenjang.length ? ': ' + jenjang.join('/') : '') + (kategori ? ', ' + kategori : '') + (tambahan ? ', tambahan' : '') + ')');
  return actFormatList_(user).formats.filter(function (f) { return f.format_id === id; })[0];
}
function defsUsedBy_(fid) { return allDefs_().some(function (d) { return d.format_id === fid; }); }


/* ============================ Impor & salin butir ============================ */

var IMPOR_MAKS = 500;
/**
 * Impor butir massal ke satu format (format_id kosong = butir umum). Semua-atau-tidak-sama-sekali:
 * bila ada baris bermasalah, tidak ada yang ditulis dan daftar kesalahan per baris dikembalikan.
 * p.baris: [{standar,kode,pernyataan,bobot,tipe,skor_min,skor_max,opsi,target,arah,tahun_mulai,tahun_akhir}]
 * p.cobaSaja = true: hanya validasi.
 */
function actIndikatorImpor_(user, p) {
  requireButir_(user);
  var fid = s_(p.format_id);
  if (fid && !allFormats_().some(function (f) { return f.format_id === fid; })) throw fail_('NOT_FOUND', 'Format borang tidak ditemukan.');
  var baris = Array.isArray(p.baris) ? p.baris : [];
  if (!baris.length) throw fail_('BAD_REQUEST', 'Tidak ada baris untuk diimpor.');
  if (baris.length > IMPOR_MAKS) throw fail_('BAD_REQUEST', 'Maksimal ' + IMPOR_MAKS + ' baris per impor.');
  var defs = allDefs_(), kodeAda = {}, id0 = 0, urut0 = 0;
  defs.forEach(function (d) {
    var m = /^I(\d+)$/.exec(d.indikator_id); if (m) id0 = Math.max(id0, Number(m[1]));
    urut0 = Math.max(urut0, d.urutan);
    if (d.format_id === fid) kodeAda[d.kode.toLowerCase()] = true;
  });
  var errs = [], out = [], seen = {};
  baris.forEach(function (r, i) {
    var no = i + 1, tipe = s_(r.tipe).toLowerCase() || 'skala';
    var d = defOf_({
      indikator_id: '', standar: s_(r.standar), kode: s_(r.kode), pernyataan: s_(r.pernyataan),
      bobot: s_(r.bobot) === '' ? 1 : Number(String(r.bobot).replace(',', '.')), aktif: true, tipe: tipe,
      skor_min: r.skor_min, skor_max: r.skor_max, opsi: s_(r.opsi),
      target: s_(r.target) === '' ? '' : Number(String(r.target).replace(',', '.')), arah: r.arah,
      urutan: urut0 + no, tahun_mulai: r.tahun_mulai, tahun_akhir: r.tahun_akhir, format_id: fid
    });
    var msg = Number(String(r.bobot === undefined || r.bobot === '' ? 1 : r.bobot).replace(',', '.')) > 0 ? validateDef_(d) : 'Bobot harus lebih dari 0.';
    if (!msg && kodeAda[d.kode.toLowerCase()]) msg = 'Kode "' + d.kode + '" sudah ada pada format ini.';
    if (!msg && seen[d.kode.toLowerCase()]) msg = 'Kode "' + d.kode + '" kembar dengan baris ' + seen[d.kode.toLowerCase()] + '.';
    if (msg) { errs.push({ baris: no, kode: s_(r.kode), pesan: msg }); return; }
    seen[d.kode.toLowerCase()] = no;
    d.indikator_id = 'I' + (function (n) { n = String(n); return n.length < 2 ? '0' + n : n; })(id0 + out.length + 1);
    out.push(d);
  });
  if (errs.length) return { ok: false, jumlah: baris.length, kesalahan: errs.slice(0, 50), lebih: Math.max(0, errs.length - 50) };
  if (p.cobaSaja === true || p.cobaSaja === 'true') return { ok: true, cobaSaja: true, jumlah: out.length };
  var vals = out.map(function (d) {
    return [d.indikator_id, safeCell_(d.standar), safeCell_(d.kode), safeCell_(d.pernyataan), d.bobot, true, d.tipe,
      d.skor_min, d.skor_max, safeCell_(d.opsi_raw), isFinite(d.target) ? d.target : '', d.arah, d.urutan,
      d.tahun_mulai, d.tahun_akhir, d.format_id];
  });
  var sh = ss_().getSheetByName('Indikator');
  sh.getRange(sh.getLastRow() + 1, 1, vals.length, vals[0].length).setValues(vals);
  memoReset_(); clearPublicCache_();
  log_(user, 'BUTIR_IMPOR', '', '', (fid || 'umum') + ': ' + vals.length + ' butir');
  return { ok: true, jumlah: vals.length, format_id: fid };
}

/** Menyalin semua butir aktif dari satu format ke format lain (level harus sama). Kode yang sudah ada di tujuan dilewati. */
function actIndikatorSalin_(user, p) {
  requireButir_(user);
  var dari = s_(p.dari), ke = s_(p.ke), fm = allFormats_();
  var fd = fm.filter(function (f) { return f.format_id === dari; })[0], fk = fm.filter(function (f) { return f.format_id === ke; })[0];
  if (!fd || !fk) throw fail_('NOT_FOUND', 'Format asal atau tujuan tidak ditemukan.');
  if (dari === ke) throw fail_('BAD_REQUEST', 'Format asal dan tujuan harus berbeda.');
  if (fd.level !== fk.level) throw fail_('BAD_REQUEST', 'Salin butir hanya antarformat dengan level yang sama.');
  var defs = allDefs_(), ada = {}, id0 = 0, urut0 = 0;
  defs.forEach(function (d) {
    var m = /^I(\d+)$/.exec(d.indikator_id); if (m) id0 = Math.max(id0, Number(m[1]));
    urut0 = Math.max(urut0, d.urutan);
    if (d.format_id === ke) ada[d.kode.toLowerCase()] = true;
  });
  var src = defs.filter(function (d) { return d.format_id === dari && d.aktif && !ada[d.kode.toLowerCase()]; });
  if (!src.length) return { disalin: 0, dilewati: defs.filter(function (d) { return d.format_id === dari; }).length };
  var vals = src.map(function (d, i) {
    var n = String(id0 + i + 1);
    return ['I' + (n.length < 2 ? '0' + n : n), safeCell_(d.standar), safeCell_(d.kode), safeCell_(d.pernyataan), d.bobot, true, d.tipe,
      d.skor_min, d.skor_max, safeCell_(d.opsi_raw), isFinite(d.target) ? d.target : '', d.arah, urut0 + i + 1, '', '', ke];
  });
  var sh = ss_().getSheetByName('Indikator');
  sh.getRange(sh.getLastRow() + 1, 1, vals.length, vals[0].length).setValues(vals);
  memoReset_(); clearPublicCache_();
  log_(user, 'BUTIR_SALIN', '', '', dari + ' -> ' + ke + ': ' + vals.length + ' butir');
  return { disalin: vals.length, dilewati: defs.filter(function (d) { return d.format_id === dari && d.aktif; }).length - vals.length };
}


/* ============================ Perhitungan Borang ============================ */

/**
 * Rincian perhitungan skor satu unit & tahun. Nilai resmi = nilai audit bila butir sudah diaudit, selain itu isian unit.
 * Skor standar dan skor total = Σ(nilai × bobot) / Σ(bobot) × 4, hanya butir bernilai (bukan teks) yang sudah dijawab.
 */
function actPerhitungan_(user, p) {
  var cfg = config_(), tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  var rows = isianOf_(tahun, pid), arows = auditOf_(tahun, pid);
  var a = getAlur_(tahun, pid);
  var status = a ? s_(a.status) : (rows.length ? 'DRAFT' : 'BELUM_MULAI');
  if (!(user.izin.skor_belum_sah || status === 'DISAHKAN')) {
    throw fail_('FORBIDDEN', 'Rincian perhitungan baru dapat dilihat setelah borang disahkan.');
  }
  var defs = defsFor_(tahun, prodi);
  var by = {}, aby = {};
  rows.forEach(function (r) { by[s_(r.indikator_id)] = r; });
  arows.forEach(function (r) { if (s_(r.jawaban) !== '') aby[s_(r.indikator_id)] = r; });
  var nilaiOf = function (r) { return r && s_(r.jawaban) !== '' && s_(r.nilai) !== '' && !isNaN(Number(r.nilai)) ? Number(r.nilai) : null; };
  var stdMap = {}, order = [], butir = [], tw = 0, ts = 0;
  defs.forEach(function (d) {
    var ri = by[d.indikator_id], ra = aby[d.indikator_id];
    var sumber = ra ? 'audit' : (ri && s_(ri.jawaban) !== '' ? 'isian' : '');
    var rr = ra || ri;
    var nilai = d.tipe === 'teks' ? null : nilaiOf(rr);
    if (!stdMap[d.standar]) { stdMap[d.standar] = { standar: d.standar, butir: 0, dinilai: 0, bobot: 0, jumlah: 0 }; order.push(d.standar); }
    var sm = stdMap[d.standar]; sm.butir++;
    var kontribusi = null;
    if (nilai !== null) { kontribusi = round4_(nilai * d.bobot); sm.dinilai++; sm.bobot += d.bobot; sm.jumlah += nilai * d.bobot; tw += d.bobot; ts += nilai * d.bobot; }
    butir.push({
      indikator_id: d.indikator_id, standar: d.standar, kode: d.kode, pernyataan: d.pernyataan, tipe: d.tipe, bobot: d.bobot,
      jawaban_isian: ri && s_(ri.jawaban) !== '' ? ri.jawaban : '', nilai_isian: d.tipe === 'teks' ? null : nilaiOf(ri),
      jawaban_audit: ra ? ra.jawaban : '', nilai_audit: d.tipe === 'teks' ? null : nilaiOf(ra),
      sumber: sumber, nilai: nilai, kontribusi: kontribusi
    });
  });
  var sc = scoreOf_(defs, mergedRows_(rows, arows));
  var standar = order.map(function (nm) {
    var s = stdMap[nm];
    return { standar: nm, butir: s.butir, dinilai: s.dinilai, bobot: round4_(s.bobot), jumlah: round4_(s.jumlah),
      skor: s.bobot ? round2_(s.jumlah / s.bobot * 4) : null };
  });
  var banding = user.izin.skor_pembanding;
  return {
    tahun: tahun, status: status, format: formatLabel_(tahun, prodi),
    prodi: { prodi_id: pid, nama: s_(prodi.nama), jenjang: s_(prodi.jenjang), level: prodi.level },
    butir: butir, standar: standar,
    total: { bobot: round4_(tw), jumlah: round4_(ts), skor: tw ? round2_(ts / tw * 4) : null, kategori: kategori_(sc.skor) },
    skor_prodi: banding ? scoreOf_(defs, rows).skor : null,
    skor_audit: banding ? scoreOf_(defs, arows.filter(function (r) { return s_(r.jawaban) !== ''; })).skor : null,
    rumus: 'Nilai butir 0–1 (skala: jawaban/maks; pilihan: nilai opsi/nilai tertinggi; angka: jawaban/target atau target/jawaban, maks. 1). ' +
      'Skor = Σ(nilai × bobot) / Σ(bobot) × 4. Butir bertipe teks dan butir belum dijawab tidak dihitung. Nilai audit menggantikan isian pada butir yang sudah diaudit.'
  };
}

