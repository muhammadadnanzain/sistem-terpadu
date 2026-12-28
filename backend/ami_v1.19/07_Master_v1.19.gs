/**
 * 07_Master_v1.18.gs — data fakultas, jurusan, prodi dan impor massalnya.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Data Prodi (fakultas, jurusan, prodi) ============================ */

function requireAdmin_(user) {
  if (user.role !== 'admin') throw fail_('FORBIDDEN', 'Hanya Admin yang dapat mengelola data prodi.');
}
function katOk_(v) {
  var k = s_(v).replace(/\s+/g, ' ');
  if (k.length > 40) throw fail_('BAD_REQUEST', 'Kategori maksimal 40 karakter.');
  if (/^[=+\-@]/.test(k)) throw fail_('BAD_REQUEST', 'Kategori tidak boleh diawali = + - atau @.');
  return k;
}
function namaOk_(v, label) {
  var n = s_(v);
  if (!n || n.length > 100) throw fail_('BAD_REQUEST', 'Nama ' + label + ' wajib diisi (maks. 100 karakter).');
  if (/^[=+\-@]/.test(n)) throw fail_('BAD_REQUEST', 'Nama ' + label + ' tidak boleh diawali = + - atau @.');
  return n;
}
function idOk_(v) {
  var id = s_(v);
  if (id && !/^[A-Za-z0-9_-]{1,20}$/.test(id)) throw fail_('BAD_REQUEST', 'ID hanya boleh huruf, angka, - dan _ (maks. 20 karakter).');
  return id;
}
function nextMasterId_(rows, key, prefix) {
  var mx = 0, re = new RegExp('^' + prefix + '(\\d+)$');
  rows.forEach(function (r) { var m = re.exec(s_(r[key])); if (m) mx = Math.max(mx, Number(m[1])); });
  var n = String(mx + 1);
  return prefix + (n.length < 2 ? '0' + n : n);
}
// Unit (prodi_id atau FAK:id) -> true bila sudah punya data isian/alur/audit.
function unitBerData_() {
  var m = {};
  ['Isian', 'Alur', 'Audit', 'Penugasan', 'ProfilProdi', 'DokumenProdi', 'RiwayatKaprodi', 'TindakLanjut'].forEach(function (sh) {
    if (!ss_().getSheetByName(sh)) return;
    readTable_(sh).forEach(function (r) { if (s_(r.prodi_id)) m[s_(r.prodi_id)] = true; });
  });
  return m;
}
function userScope_() {
  var m = { prodi_id: {}, jurusan_id: {}, fakultas_id: {} };
  readTable_('Users').forEach(function (u) {
    Object.keys(m).forEach(function (k) { list_(u[k]).forEach(function (i) { m[k][i] = true; }); });
  });
  return m;
}
// Tolak perubahan unit yang mengganti format borang pada tahun yang sudah berisi jawaban.
function guardUnit_(oldUnit, newUnit) {
  var th = {};
  readTable_('Isian').forEach(function (r) {
    if (s_(r.prodi_id) === oldUnit.prodi_id && s_(r.jawaban) !== '') th[Number(r.tahun)] = true;
  });
  var bad = Object.keys(th).map(Number).filter(function (y) {
    return formatKey_(y, oldUnit) !== formatKey_(y, newUnit);
  });
  if (bad.length) {
    throw fail_('LOCKED', 'Perubahan jenjang/kategori ini akan mengganti format borang ' + s_(oldUnit.nama) + ' pada tahun ' + bad.sort().join(', ') +
      ' yang sudah berisi data. Ubah format berlaku (tahun mulai) atau biarkan data lama.');
  }
}

function actMasterList_(user) {
  requireAdmin_(user);
  var cfg = config_(), data = unitBerData_(), us = userScope_();
  var fak = readTable_('Fakultas'), jur = readTable_('Jurusan'), pro = readTable_('Prodi');
  var cJ = {}, cP = {}, cPJ = {}, kats = {};
  jur.forEach(function (j) { cJ[s_(j.fakultas_id)] = (cJ[s_(j.fakultas_id)] || 0) + 1; });
  pro.forEach(function (p) {
    cP[s_(p.fakultas_id)] = (cP[s_(p.fakultas_id)] || 0) + 1;
    cPJ[s_(p.jurusan_id)] = (cPJ[s_(p.jurusan_id)] || 0) + 1;
    if (s_(p.kategori)) kats[s_(p.kategori)] = true;
  });
  fak.forEach(function (f) { if (s_(f.kategori)) kats[s_(f.kategori)] = true; });
  allFormats_().forEach(function (f) { if (f.kategori) kats[f.kategori] = true; });
  return {
    fakultas: fak.map(function (f) {
      var id = s_(f.fakultas_id), fmLabel = formatLabel_(cfg.tahunAktif, fakUnit_(f));
      return { id: id, nama: s_(f.nama), kategori: s_(f.kategori), jurusan: cJ[id] || 0, prodi: cP[id] || 0,
        format: fmLabel, berdata: !!data['FAK:' + id], dipakai: !!us.fakultas_id[id] };
    }),
    jurusan: jur.map(function (j) {
      var id = s_(j.jurusan_id);
      var fmJ = formatLabel_(cfg.tahunAktif, jurUnit_(j));
      return { id: id, nama: s_(j.nama), fakultas_id: s_(j.fakultas_id), prodi: cPJ[id] || 0, dipakai: !!us.jurusan_id[id],
        format: fmJ, berdata: !!data['JUR:' + id] };
    }),
    prodi: pro.map(function (p) {
      var id = s_(p.prodi_id), fmLabel = formatLabel_(cfg.tahunAktif, prodiUnit_(p));
      return { id: id, nama: s_(p.nama), jenjang: s_(p.jenjang), jurusan_id: s_(p.jurusan_id), fakultas_id: s_(p.fakultas_id),
        kategori: s_(p.kategori), format: fmLabel, berdata: !!data[id], dipakai: !!us.prodi_id[id] };
    }),
    universitas: { id: 'UNIV', nama: cfg.nama, format: formatLabel_(cfg.tahunAktif, univUnit_()), berdata: !!data.UNIV },
    jenjangList: JENJANG_VALID, kategoriList: Object.keys(kats).sort(), tahunAktif: cfg.tahunAktif
  };
}

function actMasterSave_(user, p) {
  requireAdmin_(user);
  var jenis = s_(p.jenis), id = idOk_(p.id), sheet, key, prefix;
  if (jenis === 'fakultas') { sheet = 'Fakultas'; key = 'fakultas_id'; prefix = 'F'; }
  else if (jenis === 'jurusan') { sheet = 'Jurusan'; key = 'jurusan_id'; prefix = 'J'; }
  else if (jenis === 'prodi') { sheet = 'Prodi'; key = 'prodi_id'; prefix = 'P'; }
  else throw fail_('BAD_REQUEST', 'Jenis harus fakultas, jurusan, atau prodi.');
  var nama = namaOk_(p.nama, jenis);
  var rows = readTable_(sheet), fak = readTable_('Fakultas'), jur = readTable_('Jurusan');
  var old = null, isBaru = !s_(p.ubah);
  if (!isBaru) {
    id = s_(p.ubah);
    old = rows.filter(function (r) { return s_(r[key]) === id; })[0];
    if (!old) throw fail_('NOT_FOUND', 'Data tidak ditemukan.');
  } else {
    if (id && rows.some(function (r) { return s_(r[key]) === id; })) throw fail_('BAD_REQUEST', 'ID sudah dipakai: ' + id);
    if (!id) id = nextMasterId_(rows, key, prefix);
  }
  var row;
  if (jenis === 'fakultas') {
    var kf = katOk_(p.kategori);
    if (old) {
      var uf = fakUnit_(old), nf = fakUnit_({ fakultas_id: id, nama: nama, kategori: kf });
      guardUnit_(uf, nf);
    }
    row = [id, safeCell_(nama), safeCell_(kf)];
  } else if (jenis === 'jurusan') {
    var fid = s_(p.fakultas_id);
    if (!fak.some(function (f) { return s_(f.fakultas_id) === fid; })) throw fail_('BAD_REQUEST', 'Fakultas tidak ditemukan.');
    if (old && s_(old.fakultas_id) !== fid && readTable_('Prodi').some(function (x) { return s_(x.jurusan_id) === id; })) {
      throw fail_('LOCKED', 'Jurusan ini masih memiliki prodi. Pindahkan prodinya lebih dulu sebelum mengganti fakultas jurusan.');
    }
    row = [id, safeCell_(nama), fid];
  } else {
    var jk = jenjangCanon_(p.jenjang);
    if (!jk) throw fail_('BAD_REQUEST', 'Jenjang wajib dipilih: ' + JENJANG_VALID.join(', ') + '.');
    var pf = s_(p.fakultas_id), pj = s_(p.jurusan_id), kp = katOk_(p.kategori);
    if (!fak.some(function (f) { return s_(f.fakultas_id) === pf; })) throw fail_('BAD_REQUEST', 'Fakultas tidak ditemukan.');
    if (pj) {
      var jj = jur.filter(function (j) { return s_(j.jurusan_id) === pj; })[0];
      if (!jj) throw fail_('BAD_REQUEST', 'Jurusan tidak ditemukan.');
      if (s_(jj.fakultas_id) !== pf) throw fail_('BAD_REQUEST', 'Jurusan tersebut bukan bagian dari fakultas yang dipilih.');
    }
    if (old) {
      guardUnit_(prodiUnit_({ prodi_id: id, nama: s_(old.nama), jenjang: s_(old.jenjang), jurusan_id: s_(old.jurusan_id), fakultas_id: s_(old.fakultas_id), kategori: s_(old.kategori) }),
        prodiUnit_({ prodi_id: id, nama: nama, jenjang: jk, jurusan_id: pj, fakultas_id: pf, kategori: kp }));
    }
    row = [id, safeCell_(nama), jk, pj, pf, safeCell_(kp)];
  }
  ensureHeaders_(sheet);
  var sh = ss_().getSheetByName(sheet);
  if (old) sh.getRange(old._row, 1, 1, row.length).setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  memoReset_(); clearPublicCache_();
  log_(user, (old ? 'MASTER_UBAH_' : 'MASTER_BARU_') + jenis.toUpperCase(), '', jenis === 'prodi' ? id : '', id + ' ' + nama);
  var out = actMasterList_(user);
  return { id: id, jenis: jenis, data: out[jenis].filter(function (r) { return r.id === id; })[0] };
}

function actMasterHapus_(user, p) {
  requireAdmin_(user);
  var jenis = s_(p.jenis), id = s_(p.id), sheet, key;
  if (jenis === 'fakultas') { sheet = 'Fakultas'; key = 'fakultas_id'; }
  else if (jenis === 'jurusan') { sheet = 'Jurusan'; key = 'jurusan_id'; }
  else if (jenis === 'prodi') { sheet = 'Prodi'; key = 'prodi_id'; }
  else throw fail_('BAD_REQUEST', 'Jenis harus fakultas, jurusan, atau prodi.');
  var row = readTable_(sheet).filter(function (r) { return s_(r[key]) === id; })[0];
  if (!row) throw fail_('NOT_FOUND', 'Data tidak ditemukan.');
  var data = unitBerData_(), us = userScope_();
  if (jenis === 'prodi') {
    if (data[id]) throw fail_('LOCKED', 'Prodi ini sudah memiliki data borang atau penugasan audit dan tidak dapat dihapus.');
    if (us.prodi_id[id]) throw fail_('LOCKED', 'Prodi ini masih menjadi cakupan pengguna. Ubah cakupan pengguna lebih dulu.');
  } else if (jenis === 'jurusan') {
    if (readTable_('Prodi').some(function (x) { return s_(x.jurusan_id) === id; })) throw fail_('LOCKED', 'Jurusan ini masih memiliki prodi.');
    if (data['JUR:' + id]) throw fail_('LOCKED', 'Borang jurusan ini sudah berisi data atau penugasan audit dan tidak dapat dihapus.');
    if (us.jurusan_id[id]) throw fail_('LOCKED', 'Jurusan ini masih menjadi cakupan pengguna. Ubah cakupan pengguna lebih dulu.');
  } else {
    if (readTable_('Jurusan').some(function (x) { return s_(x.fakultas_id) === id; }) ||
        readTable_('Prodi').some(function (x) { return s_(x.fakultas_id) === id; })) throw fail_('LOCKED', 'Fakultas ini masih memiliki jurusan atau prodi.');
    if (data['FAK:' + id]) throw fail_('LOCKED', 'Borang fakultas ini sudah berisi data atau penugasan audit dan tidak dapat dihapus.');
    if (us.fakultas_id[id]) throw fail_('LOCKED', 'Fakultas ini masih menjadi cakupan pengguna. Ubah cakupan pengguna lebih dulu.');
  }
  ss_().getSheetByName(sheet).deleteRow(row._row);
  memoReset_(); clearPublicCache_();
  log_(user, 'MASTER_HAPUS_' + jenis.toUpperCase(), '', jenis === 'prodi' ? id : '', id + ' ' + s_(row.nama));
  return { dihapus: id, jenis: jenis };
}


/* ============================ Impor massal Data Prodi ============================ */

var MASTER_IMPOR_MAKS = 1000;
function pad2_(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
/**
 * Impor fakultas–jurusan–prodi dari tabel. Kolom: fakultas, jurusan, prodi, jenjang, kategori, kategori_fakultas.
 * Fakultas/jurusan dicocokkan menurut nama (tanpa beda huruf besar/kecil); yang belum ada dibuat otomatis.
 * Prodi dengan nama sama pada fakultas yang sama dilewati. Semua-atau-tidak-sama-sekali bila ada baris bermasalah.
 */
function actMasterImpor_(user, p) {
  requireAdmin_(user);
  var baris = Array.isArray(p.baris) ? p.baris : [];
  if (!baris.length) throw fail_('BAD_REQUEST', 'Tidak ada baris untuk diimpor.');
  if (baris.length > MASTER_IMPOR_MAKS) throw fail_('BAD_REQUEST', 'Maksimal ' + MASTER_IMPOR_MAKS + ' baris per impor.');
  var fak = readTable_('Fakultas'), jur = readTable_('Jurusan'), pro = readTable_('Prodi');
  var nk = function (v) { return s_(v).replace(/\s+/g, ' ').toLowerCase(); };
  var fIdx = {}, jIdx = {}, pIdx = {}, mx = { F: 0, J: 0, P: 0 };
  var bump = function (k, id) { var m = new RegExp('^' + k + '(\\d+)$').exec(s_(id)); if (m) mx[k] = Math.max(mx[k], Number(m[1])); };
  fak.forEach(function (f) { fIdx[nk(f.nama)] = s_(f.fakultas_id); bump('F', f.fakultas_id); });
  jur.forEach(function (j) { jIdx[s_(j.fakultas_id) + '|' + nk(j.nama)] = s_(j.jurusan_id); bump('J', j.jurusan_id); });
  pro.forEach(function (x) { pIdx[s_(x.fakultas_id) + '|' + nk(x.nama)] = true; bump('P', x.prodi_id); });
  var newF = [], newJ = [], newP = [], errs = [], lewat = 0;
  baris.forEach(function (r, i) {
    var no = i + 1;
    try {
      var fn = s_(r.fakultas), jn = s_(r.jurusan), pn = s_(r.prodi);
      if (!fn) throw fail_('BAD_REQUEST', 'Kolom fakultas wajib diisi.');
      if (!jn && !pn && !fn) throw fail_('BAD_REQUEST', 'Baris kosong.');
      namaOk_(fn, 'fakultas');
      var fid = fIdx[nk(fn)];
      if (!fid) {
        var kf = katOk_(r.kategori_fakultas);
        fid = 'F' + pad2_(++mx.F); fIdx[nk(fn)] = fid; newF.push([fid, safeCell_(fn), safeCell_(kf)]);
      }
      var jid = '';
      if (jn) {
        namaOk_(jn, 'jurusan');
        jid = jIdx[fid + '|' + nk(jn)];
        if (!jid) { jid = 'J' + pad2_(++mx.J); jIdx[fid + '|' + nk(jn)] = jid; newJ.push([jid, safeCell_(jn), fid]); }
      }
      if (pn) {
        namaOk_(pn, 'prodi');
        var jk = jenjangCanon_(r.jenjang);
        if (!jk) throw fail_('BAD_REQUEST', 'Jenjang tidak dikenal: "' + s_(r.jenjang) + '". Pilihan: ' + JENJANG_VALID.join(', ') + '.');
        var kp = katOk_(r.kategori);
        if (pIdx[fid + '|' + nk(pn)]) { lewat++; return; }
        pIdx[fid + '|' + nk(pn)] = true;
        newP.push(['P' + pad2_(++mx.P), safeCell_(pn), jk, jid, fid, safeCell_(kp)]);
      }
    } catch (e) { errs.push({ baris: no, pesan: e && e.message ? e.message : String(e) }); }
  });
  if (errs.length) return { ok: false, jumlah: baris.length, kesalahan: errs.slice(0, 50), lebih: Math.max(0, errs.length - 50) };
  var hasil = { ok: true, jumlah: baris.length, fakultas_baru: newF.length, jurusan_baru: newJ.length, prodi_baru: newP.length, dilewati: lewat };
  if (p.cobaSaja === true || p.cobaSaja === 'true') { hasil.cobaSaja = true; return hasil; }
  [['Fakultas', newF], ['Jurusan', newJ], ['Prodi', newP]].forEach(function (x) {
    if (!x[1].length) return;
    ensureHeaders_(x[0]);
    var sh = ss_().getSheetByName(x[0]);
    sh.getRange(sh.getLastRow() + 1, 1, x[1].length, x[1][0].length).setValues(x[1]);
  });
  memoReset_(); clearPublicCache_();
  log_(user, 'MASTER_IMPOR', '', '', 'F+' + newF.length + ' J+' + newJ.length + ' P+' + newP.length + ' lewat ' + lewat);
  return hasil;
}

