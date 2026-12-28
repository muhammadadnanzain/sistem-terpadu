/**
 * 09_Pengguna_v1.18.gs — kelola pengguna dan hak akses.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Kelola pengguna & izin ============================ */

function userOut_(u) {
  return { email: s_(u.email).toLowerCase(), nama: s_(u.nama), role: s_(u.role).toLowerCase(),
    prodi_id: s_(u.prodi_id), jurusan_id: s_(u.jurusan_id), fakultas_id: s_(u.fakultas_id), aktif: isTrue_(u.aktif) };
}

function actPenggunaList_(user) {
  requireIzin_(user, 'kelola_pengguna', 'Peran Anda tidak memiliki izin mengelola pengguna.');
  var pick = function (sheet, idk) {
    return readTable_(sheet).map(function (r) { return { id: s_(r[idk]), nama: s_(r.nama) }; });
  };
  return {
    pengguna: readTable_('Users').map(userOut_).sort(function (a, b) { return a.email < b.email ? -1 : 1; }),
    roles: ROLES_VALID, saya: user.email,
    prodi: pick('Prodi', 'prodi_id'), jurusan: pick('Jurusan', 'jurusan_id'), fakultas: pick('Fakultas', 'fakultas_id')
  };
}

// Kolom cakupan yang dipakai tiap peran.
const CAKUPAN_PERAN = {
  enumerator: ['prodi_id'], enumerator_univ: [], enumerator_jur: ['jurusan_id'], enumerator_fak: ['fakultas_id'], koordinator: ['prodi_id'], kajur: ['jurusan_id'], wadek: ['fakultas_id'],
  auditor: ['prodi_id', 'jurusan_id', 'fakultas_id'], supervisor: ['prodi_id', 'jurusan_id', 'fakultas_id'],
  warek: [], admin: [], viewer: []
};

function actPenggunaSave_(user, p) {
  requireIzin_(user, 'kelola_pengguna', 'Peran Anda tidak memiliki izin mengelola pengguna.');
  var email = s_(p.email).toLowerCase();
  if (email.length > 120 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw fail_('BAD_REQUEST', 'Email tidak valid.');
  var nama = s_(p.nama);
  if (!nama || nama.length > 100) throw fail_('BAD_REQUEST', 'Nama wajib diisi (maks. 100 karakter).');
  var role = s_(p.role).toLowerCase();
  if (ROLES_VALID.indexOf(role) < 0) throw fail_('BAD_REQUEST', 'Peran tidak dikenal.');
  var aktif = !(p.aktif === false || p.aktif === 'false');

  var kolom = CAKUPAN_PERAN[role], sc = {};
  var master = { prodi_id: ['Prodi', 'prodi_id', 'Prodi'], jurusan_id: ['Jurusan', 'jurusan_id', 'Jurusan'], fakultas_id: ['Fakultas', 'fakultas_id', 'Fakultas'] };
  ['prodi_id', 'jurusan_id', 'fakultas_id'].forEach(function (k) {
    var vals = kolom.indexOf(k) >= 0 ? list_(p[k]) : [];
    var ada = {};
    readTable_(master[k][0]).forEach(function (r) { ada[s_(r[master[k][1]])] = true; });
    vals.forEach(function (v) { if (k === 'prodi_id' && v === 'UNIV' && (role === 'auditor' || role === 'supervisor')) return; if (!ada[v]) throw fail_('BAD_REQUEST', master[k][2] + ' tidak ditemukan: ' + v); });
    sc[k] = vals.join(',');
  });
  if (kolom.length && (role === 'enumerator' || role === 'koordinator') && !sc.prodi_id) throw fail_('BAD_REQUEST', 'Peran ini wajib diberi prodi.');
  if (role === 'kajur' && !sc.jurusan_id) throw fail_('BAD_REQUEST', 'Ketua Jurusan wajib diberi jurusan.');
  if (role === 'enumerator_jur' && !sc.jurusan_id) throw fail_('BAD_REQUEST', 'Enumerator Jurusan wajib diberi jurusan.');
  if (role === 'enumerator_fak' && !sc.fakultas_id) throw fail_('BAD_REQUEST', 'Enumerator Fakultas wajib diberi fakultas.');
  if (role === 'wadek' && !sc.fakultas_id) throw fail_('BAD_REQUEST', 'Wakil Dekan wajib diberi fakultas.');
  if (role === 'auditor' && !(sc.prodi_id || sc.jurusan_id || sc.fakultas_id)) throw fail_('BAD_REQUEST', 'Auditor wajib diberi cakupan (prodi, jurusan, atau fakultas).');

  var users = readTable_('Users');
  var old = users.filter(function (u) { return s_(u.email).toLowerCase() === email; })[0];
  if (p.baru) { if (old) throw fail_('BAD_REQUEST', 'Email sudah terdaftar.'); }
  else if (!old) throw fail_('NOT_FOUND', 'Pengguna tidak ditemukan.');

  if (email === user.email && (role !== user.role || !aktif)) {
    throw fail_('LOCKED', 'Anda tidak dapat mengubah peran atau menonaktifkan akun Anda sendiri.');
  }
  var adminAktif = users.filter(function (u) {
    return isTrue_(u.aktif) && s_(u.role).toLowerCase() === 'admin' && s_(u.email).toLowerCase() !== email;
  }).length + (role === 'admin' && aktif ? 1 : 0);
  if (adminAktif < 1) throw fail_('LOCKED', 'Harus tersisa minimal satu admin aktif.');

  var row = [email, safeCell_(nama), role, safeCell_(sc.prodi_id), safeCell_(sc.jurusan_id), safeCell_(sc.fakultas_id), aktif];
  var sh = ss_().getSheetByName('Users');
  if (old) sh.getRange(old._row, 1, 1, row.length).setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  log_(user, old ? 'PENGGUNA_UBAH' : 'PENGGUNA_BARU', '', '', email + ' (' + role + (aktif ? '' : ', nonaktif') + ')');
  return userOut_({ email: email, nama: nama, role: role, prodi_id: sc.prodi_id, jurusan_id: sc.jurusan_id, fakultas_id: sc.fakultas_id, aktif: aktif });
}

function actIzinGet_(user) {
  requireIzin_(user, 'kelola_izin', 'Peran Anda tidak memiliki izin mengatur hak akses.');
  return { roles: ROLES_VALID, keys: IZIN_KEYS, matrix: izinMatrix_(), bawaan: terapkanKunci_(matrixBawaan_()),
    terkunci: IZIN_TERKUNCI, tidakBerlaku: IZIN_TIDAK_BERLAKU };
}

function tulisIzin_(m) {
  var name = 'Izin', sh = ss_().getSheetByName(name);
  if (!sh) sh = ss_().insertSheet(name);
  sh.clear();
  var rows = [SHEETS.Izin].concat(ROLES_VALID.map(function (r) {
    return [r].concat(IZIN_KEYS.map(function (k) { return !!m[r][k]; }));
  }));
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sh.getRange(1, 1, 1, rows[0].length).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function actIzinSave_(user, p) {
  requireIzin_(user, 'kelola_izin', 'Peran Anda tidak memiliki izin mengatur hak akses.');
  var inp = p.matrix;
  if (!inp || typeof inp !== 'object') throw fail_('BAD_REQUEST', 'Data izin tidak valid.');
  var cur = izinMatrix_(), next = {}, diff = [];
  // Validasi seluruhnya dulu, baru tulis.
  ROLES_VALID.forEach(function (r) {
    next[r] = {};
    IZIN_KEYS.forEach(function (k) {
      var v = inp[r] && inp[r][k];
      if (v === undefined) { next[r][k] = cur[r][k]; return; }
      if (typeof v !== 'boolean') throw fail_('BAD_REQUEST', 'Nilai izin harus benar/salah (' + r + '.' + k + ').');
      if (!v && (IZIN_TERKUNCI[r] || []).indexOf(k) >= 0) {
        throw fail_('LOCKED', 'Izin "' + k + '" milik ' + r + ' tidak boleh dicabut agar admin tidak terkunci.');
      }
      next[r][k] = v;
    });
  });
  terapkanKunci_(next);
  ROLES_VALID.forEach(function (r) { IZIN_KEYS.forEach(function (k) { if (next[r][k] !== cur[r][k]) diff.push(r + '.' + k + '=' + next[r][k]); }); });
  tulisIzin_(next);
  log_(user, 'IZIN_UBAH', '', '', diff.length ? diff.slice(0, 40).join(', ') : 'tanpa perubahan');
  return { matrix: izinMatrix_(), berubah: diff.length };
}

