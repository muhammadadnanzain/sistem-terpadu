/**
 * 04_Aksi_v1.2.gs — aksi untuk pengguna biasa (me, token) dan admin (pengguna, unit, peran, pemetaan, modul, penetapan, log).
 */

/* ============================ Pengguna biasa ============================ */
function modulDapat_(pgRow) {
  var ctx = ctxAkses_(), out = [];
  readTable_('Modul').forEach(function (m) {
    var ak = hitungAkses_(pgRow, m, ctx);
    if (ak.peran_modul) out.push({ modul: ak.modul, nama: ak.nama, url: ak.url, peran_modul: ak.peran_modul, sumber: ak.sumber });
  });
  return out;
}

function actMe_(user) {
  var pgRow = cari_('Pengguna', { email: user.email });
  var cache = CacheService.getScriptCache(), k = 'll_' + user.email;
  if (!cache.get(k)) {   // catat login terakhir paling sering sekali per 10 menit
    pgRow.login_terakhir = nowIso_(); ubah_('Pengguna', pgRow._row, pgRow); cache.put(k, '1', 600);
  }
  return {
    email: user.email, nama: user.nama, peran_id: user.peran_id, peran_nama: user.peran_nama, tingkat: user.tingkat,
    unit_ids: user.unit_ids, admin: user.admin, adminUtama: user.adminUtama, modul: modulDapat_(pgRow)
  };
}

function actTokenModul_(user, p) {
  var id = s_(p.modul).toLowerCase();
  var m = readTable_('Modul').filter(function (x) { return s_(x.modul).toLowerCase() === id; })[0];
  if (!m) throw fail_('NOT_FOUND', 'Modul tidak ditemukan.');
  var ak = hitungAkses_(cari_('Pengguna', { email: user.email }), m, ctxAkses_());
  if (!ak.peran_modul) throw fail_('FORBIDDEN', 'Anda tidak memiliki akses ke ' + ak.nama + '. ' + ak.alasan);
  var t = terbitkanToken_(user, m, ak);
  catat_(user.email, 'token', ak.modul, '', 'peran=' + ak.peran_modul);
  return { token: t.token, exp: t.exp, url: ak.url, peran_modul: ak.peran_modul };
}

/* ============================ Pengguna (admin) ============================ */
function pgPublik_(r) {
  return { email: s_(r.email).toLowerCase(), nama: s_(r.nama), peran_id: s_(r.peran_id), unit_id: s_(r.unit_id), aktif: isTrue_(r.aktif),
    dibuat: s_(r.dibuat), dibuat_oleh: s_(r.dibuat_oleh), login_terakhir: s_(r.login_terakhir) };
}
function semuaUnitDalam_(user, unitIds) { return unitIds.length > 0 && unitIds.every(function (id) { return bolehUnit_(user, id); }); }

function actPenggunaList_(user) {
  wajibAdmin_(user);
  var rows = readTable_('Pengguna').filter(function (r) {
    if (user.adminUtama) return true;
    if (s_(r.peran_id) === PERAN_UTAMA) return false;
    return semuaUnitDalam_(user, list_(r.unit_id));
  });
  return { pengguna: rows.map(pgPublik_) };
}

// Validasi + simpan satu pengguna. ctx: {peran, unitMap, pengguna[]} (pengguna diperbarui di tempat).
function simpanPengguna_(user, rec, ctx) {
  var email = s_(rec.email).toLowerCase();
  if (!emailOk_(email)) throw fail_('BAD_REQUEST', 'Email tidak valid.');
  var nama = s_(rec.nama);
  if (!nama) throw fail_('BAD_REQUEST', 'Nama wajib diisi.');
  var peran = ctx.peran[s_(rec.peran_id).toLowerCase()];
  if (!peran) throw fail_('BAD_REQUEST', 'Peran tidak dikenal: ' + s_(rec.peran_id));
  var peranId = s_(peran.peran_id), utama = peranId === PERAN_UTAMA;
  var aktif = rec.aktif === undefined ? true : isTrue_(rec.aktif);
  var unitIds = list_(rec.unit_id);
  if (utama) {
    wajibUtama_(user);
    unitIds = [];
  } else {
    if (!unitIds.length) throw fail_('BAD_REQUEST', 'Unit wajib diisi.');
    unitIds = uniq_(unitIds);
    unitIds.forEach(function (id) {
      var u = ctx.unitMap[id.toLowerCase()];
      if (!u || !unitAktif_(u)) throw fail_('BAD_REQUEST', 'Unit tidak ada atau nonaktif: ' + id);
      if (s_(u.tingkat) !== s_(peran.tingkat)) throw fail_('BAD_REQUEST', 'Peran "' + s_(peran.nama) + '" berlaku untuk unit tingkat ' + s_(peran.tingkat) + ', bukan ' + s_(u.tingkat) + ' (' + id + ').');
      unitIds[unitIds.indexOf(id)] = s_(u.unit_id);
    });
    if (!semuaUnitDalam_(user, unitIds)) throw fail_('FORBIDDEN', 'Unit di luar lingkup Anda.');
  }
  var ada = ctx.pengguna.filter(function (r) { return s_(r.email).toLowerCase() === email; })[0] || null;
  if (ada) {
    var lamaUtama = s_(ada.peran_id) === PERAN_UTAMA;
    if (lamaUtama) wajibUtama_(user);
    else if (!semuaUnitDalam_(user, list_(ada.unit_id))) throw fail_('FORBIDDEN', 'Pengguna ini di luar lingkup Anda.');
    if (email === user.email && (peranId !== s_(ada.peran_id) || unitIds.join(',') !== list_(ada.unit_id).join(',') || aktif !== isTrue_(ada.aktif))) {
      throw fail_('FORBIDDEN', 'Anda tidak dapat mengubah peran, unit, atau status akun Anda sendiri.');
    }
    if (lamaUtama && (!utama || !aktif)) {
      var sisa = ctx.pengguna.filter(function (r) { return s_(r.peran_id) === PERAN_UTAMA && isTrue_(r.aktif) && s_(r.email).toLowerCase() !== email; });
      if (!sisa.length) throw fail_('BAD_REQUEST', 'Harus ada minimal satu admin utama aktif.');
    }
  }
  var baru = { email: email, nama: nama, peran_id: peranId, unit_id: unitIds.join(','), aktif: aktif ? 'TRUE' : 'FALSE' };
  if (ada) {
    baru.dibuat = ada.dibuat; baru.dibuat_oleh = ada.dibuat_oleh; baru.login_terakhir = ada.login_terakhir;
    ubah_('Pengguna', ada._row, baru);
    Object.keys(baru).forEach(function (k) { ada[k] = baru[k]; });
    catat_(user.email, 'pengguna.ubah', email, unitIds[0] || '', 'peran=' + peranId + '; unit=' + baru.unit_id + '; aktif=' + baru.aktif);
    return 'ubah';
  }
  baru.dibuat = nowIso_(); baru.dibuat_oleh = user.email; baru.login_terakhir = '';
  tambah_('Pengguna', baru);
  baru._row = sheet_('Pengguna').getLastRow();
  ctx.pengguna.push(baru);
  catat_(user.email, 'pengguna.baru', email, unitIds[0] || '', 'peran=' + peranId + '; unit=' + baru.unit_id);
  return 'baru';
}
function ctxPengguna_() {
  return { peran: ambilPeran_(), unitMap: peta_(readTable_('Unit'), 'unit_id'), pengguna: readTable_('Pengguna') };
}
function actPenggunaSave_(user, p) {
  wajibAdmin_(user);
  var h = simpanPengguna_(user, p, ctxPengguna_());
  return { hasil: h };
}
function actPenggunaImpor_(user, p) {
  wajibAdmin_(user);
  var rows = p.rows;
  if (!Array.isArray(rows) || !rows.length) throw fail_('BAD_REQUEST', 'Tidak ada baris untuk diimpor.');
  if (rows.length > 500) throw fail_('BAD_REQUEST', 'Maksimal 500 baris per impor.');
  var ctx = ctxPengguna_(), baru = 0, ubah = 0, gagal = [];
  rows.forEach(function (r, i) {
    try { var h = simpanPengguna_(user, r || {}, ctx); if (h === 'baru') baru++; else ubah++; }
    catch (e) { if (e && e.code) gagal.push({ baris: i + 1, pesan: e.message }); else throw e; }
  });
  return { baru: baru, ubah: ubah, gagal: gagal };
}

/* ============================ Unit ============================ */
function unitPublik_(u) { return { unit_id: s_(u.unit_id), tingkat: s_(u.tingkat), nama: s_(u.nama), induk_id: s_(u.induk_id), aktif: isTrue_(u.aktif) }; }

function actUnitList_(user) {
  wajibAdmin_(user);
  var rows = readTable_('Unit');
  if (!user.adminUtama) {
    // Admin unit melihat subpohonnya, ditambah rantai induk untuk konteks.
    var peta = peta_(rows, 'unit_id'), boleh = {};
    user.subpohon.forEach(function (id) { boleh[id] = 1; });
    user.unit_ids.forEach(function (id) {
      var u = peta[id.toLowerCase()], n = 0;
      while (u && n++ < 10) { boleh[s_(u.unit_id)] = 1; u = peta[s_(u.induk_id).toLowerCase()]; }
    });
    rows = rows.filter(function (u) { return boleh[s_(u.unit_id)]; });
  }
  return { unit: rows.map(unitPublik_) };
}

function simpanUnit_(user, rec, ctx) {
  var id = s_(rec.unit_id), t = s_(rec.tingkat).toUpperCase(), nama = s_(rec.nama), induk = s_(rec.induk_id);
  if (!/^[A-Za-z0-9_.\-]{1,40}$/.test(id)) throw fail_('BAD_REQUEST', 'unit_id hanya huruf, angka, titik, garis (maks 40): ' + id);
  if (!INDUK_TINGKAT.hasOwnProperty(t)) throw fail_('BAD_REQUEST', 'Tingkat unit tidak valid: ' + t);
  if (!nama) throw fail_('BAD_REQUEST', 'Nama unit wajib diisi.');
  if (t === 'UNIV') { if (id !== 'UNIV') throw fail_('BAD_REQUEST', 'Unit universitas harus ber-id UNIV.'); induk = ''; }
  else {
    var pu = ctx.unitMap[induk.toLowerCase()];
    if (!pu || s_(pu.tingkat) !== INDUK_TINGKAT[t]) throw fail_('BAD_REQUEST', 'Induk unit ' + id + ' harus berupa unit tingkat ' + INDUK_TINGKAT[t] + '.');
    induk = s_(pu.unit_id);
  }
  var aktif = rec.aktif === undefined ? true : isTrue_(rec.aktif);
  var ada = ctx.unitMap[id.toLowerCase()] || null;
  var baru = { unit_id: ada ? s_(ada.unit_id) : id, tingkat: t, nama: nama, induk_id: induk, aktif: aktif ? 'TRUE' : 'FALSE' };
  if (ada) {
    if (s_(ada.tingkat) !== t) {
      var punyaAnak = ctx.rows.some(function (u) { return s_(u.induk_id).toLowerCase() === id.toLowerCase(); });
      var dipakai = ctx.pengguna.some(function (r) { return list_(r.unit_id).map(function (x) { return x.toLowerCase(); }).indexOf(id.toLowerCase()) >= 0; });
      if (punyaAnak || dipakai) throw fail_('BAD_REQUEST', 'Tingkat unit tidak dapat diubah karena sudah punya unit di bawahnya atau pengguna.');
    }
    ubah_('Unit', ada._row, baru);
    Object.keys(baru).forEach(function (k) { ada[k] = baru[k]; });
    catat_(user.email, 'unit.ubah', baru.unit_id, baru.unit_id, 'tingkat=' + t + '; induk=' + induk + '; aktif=' + baru.aktif);
    return 'ubah';
  }
  tambah_('Unit', baru);
  baru._row = sheet_('Unit').getLastRow();
  ctx.rows.push(baru); ctx.unitMap[id.toLowerCase()] = baru;
  catat_(user.email, 'unit.baru', baru.unit_id, baru.unit_id, 'tingkat=' + t + '; induk=' + induk);
  return 'baru';
}
function ctxUnit_() { var rows = readTable_('Unit'); return { rows: rows, unitMap: peta_(rows, 'unit_id'), pengguna: readTable_('Pengguna') }; }

function actUnitSave_(user, p) { wajibUtama_(user); return { hasil: simpanUnit_(user, p, ctxUnit_()) }; }
function actUnitImpor_(user, p) {
  wajibUtama_(user);
  var rows = p.rows;
  if (!Array.isArray(rows) || !rows.length) throw fail_('BAD_REQUEST', 'Tidak ada baris untuk diimpor.');
  if (rows.length > 1000) throw fail_('BAD_REQUEST', 'Maksimal 1000 baris per impor.');
  var urut = TINGKAT, ctx = ctxUnit_(), baru = 0, ubah = 0, gagal = [];
  var idx = rows.map(function (r, i) { return { r: r || {}, i: i }; });
  idx.sort(function (a, b) { return urut.indexOf(s_(a.r.tingkat).toUpperCase()) - urut.indexOf(s_(b.r.tingkat).toUpperCase()) || a.i - b.i; });  // induk lebih dulu
  idx.forEach(function (x) {
    try { var h = simpanUnit_(user, x.r, ctx); if (h === 'baru') baru++; else ubah++; }
    catch (e) { if (e && e.code) gagal.push({ baris: x.i + 1, pesan: e.message }); else throw e; }
  });
  gagal.sort(function (a, b) { return a.baris - b.baris; });
  return { baru: baru, ubah: ubah, gagal: gagal };
}
function actUnitHapus_(user, p) {
  wajibUtama_(user);
  var id = s_(p.unit_id).toLowerCase(), c = ctxUnit_(), u = c.unitMap[id];
  if (!u) throw fail_('NOT_FOUND', 'Unit tidak ditemukan.');
  if (c.rows.some(function (x) { return s_(x.induk_id).toLowerCase() === id; })) throw fail_('BAD_REQUEST', 'Unit masih punya unit di bawahnya.');
  if (c.pengguna.some(function (r) { return list_(r.unit_id).map(function (x) { return x.toLowerCase(); }).indexOf(id) >= 0; })) throw fail_('BAD_REQUEST', 'Unit masih dipakai pengguna. Nonaktifkan unit sebagai gantinya.');
  hapusBaris_('Unit', u._row);
  catat_(user.email, 'unit.hapus', s_(u.unit_id), s_(u.unit_id), '');
  return { ok: true };
}

/* ============================ Peran portal ============================ */
function actPeranList_(user) {
  wajibAdmin_(user);
  var pg = readTable_('Pengguna'), cnt = {};
  pg.forEach(function (r) { var k = s_(r.peran_id); cnt[k] = (cnt[k] || 0) + 1; });
  return { peran: readTable_('PeranPortal').map(function (r) {
    return { peran_id: s_(r.peran_id), nama: s_(r.nama), tingkat: s_(r.tingkat), admin: isTrue_(r.admin), jumlah: cnt[s_(r.peran_id)] || 0 };
  }) };
}
function actPeranSave_(user, p) {
  wajibUtama_(user);
  var id = s_(p.peran_id).toUpperCase(), t = s_(p.tingkat).toUpperCase(), nama = s_(p.nama);
  if (!/^[A-Z0-9_]{2,40}$/.test(id)) throw fail_('BAD_REQUEST', 'peran_id hanya huruf besar, angka, garis bawah.');
  if (TINGKAT.indexOf(t) < 0) throw fail_('BAD_REQUEST', 'Tingkat tidak valid.');
  if (!nama) throw fail_('BAD_REQUEST', 'Nama peran wajib diisi.');
  if (id === PERAN_UTAMA && (t !== 'UTAMA' || !isTrue_(p.admin))) throw fail_('BAD_REQUEST', 'Peran ADMIN_UTAMA tidak dapat diubah tingkat/hak adminnya.');
  var ada = cari_('PeranPortal', { peran_id: id });
  var baru = { peran_id: id, nama: nama, tingkat: t, admin: isTrue_(p.admin) ? 'TRUE' : 'FALSE' };
  if (ada) {
    if (s_(ada.tingkat) !== t && readTable_('Pengguna').some(function (r) { return s_(r.peran_id) === id; })) throw fail_('BAD_REQUEST', 'Tingkat tidak dapat diubah karena peran sudah dipakai pengguna.');
    ubah_('PeranPortal', ada._row, baru);
  } else tambah_('PeranPortal', baru);
  catat_(user.email, ada ? 'peran.ubah' : 'peran.baru', id, '', 'tingkat=' + t + '; admin=' + baru.admin);
  return { hasil: ada ? 'ubah' : 'baru' };
}
function actPeranHapus_(user, p) {
  wajibUtama_(user);
  var id = s_(p.peran_id).toUpperCase();
  if (id === PERAN_UTAMA) throw fail_('BAD_REQUEST', 'ADMIN_UTAMA tidak dapat dihapus.');
  var ada = cari_('PeranPortal', { peran_id: id });
  if (!ada) throw fail_('NOT_FOUND', 'Peran tidak ditemukan.');
  if (readTable_('Pengguna').some(function (r) { return s_(r.peran_id) === id; })) throw fail_('BAD_REQUEST', 'Peran masih dipakai pengguna.');
  readTable_('Pemetaan').filter(function (m) { return s_(m.peran_id) === id; }).map(function (m) { return m._row; })
    .sort(function (a, b) { return b - a; }).forEach(function (r) { hapusBaris_('Pemetaan', r); });
  hapusBaris_('PeranPortal', ada._row);
  catat_(user.email, 'peran.hapus', id, '', '');
  return { ok: true };
}

/* ============================ Pemetaan & Modul ============================ */
function actPemetaanList_(user) {
  wajibAdmin_(user);
  return { pemetaan: readTable_('Pemetaan').map(function (r) { return { peran_id: s_(r.peran_id), modul: s_(r.modul).toLowerCase(), peran_modul: s_(r.peran_modul).toLowerCase() }; }) };
}
function actPemetaanSave_(user, p) {
  wajibUtama_(user);
  var peran = cari_('PeranPortal', { peran_id: s_(p.peran_id).toUpperCase() });
  if (!peran) throw fail_('BAD_REQUEST', 'Peran tidak dikenal.');
  var m = cari_('Modul', { modul: s_(p.modul) });
  if (!m) throw fail_('BAD_REQUEST', 'Modul tidak dikenal.');
  var pm = s_(p.peran_modul).toLowerCase();
  var valid = list_(m.peran_valid).map(function (x) { return x.toLowerCase(); });
  if (pm && valid.length && valid.indexOf(pm) < 0) throw fail_('BAD_REQUEST', 'Peran modul "' + pm + '" tidak dikenal modul ' + s_(m.modul) + '.');
  var key = { peran_id: s_(peran.peran_id), modul: s_(m.modul).toLowerCase() };
  var ada = cari_('Pemetaan', key), baru = { peran_id: key.peran_id, modul: key.modul, peran_modul: pm };
  if (ada) ubah_('Pemetaan', ada._row, baru); else tambah_('Pemetaan', baru);
  catat_(user.email, 'pemetaan', key.peran_id + '→' + key.modul, '', 'peran_modul=' + (pm || '(tanpa akses)'));
  return { ok: true };
}
function modulPublik_(m) {
  return { modul: s_(m.modul).toLowerCase(), nama: s_(m.nama), url: s_(m.url), aud: s_(m.aud), peran_valid: list_(m.peran_valid).join(','), aktif: isTrue_(m.aktif) };
}
function actModulList_(user) { wajibAdmin_(user); return { modul: readTable_('Modul').map(modulPublik_) }; }
function actModulSave_(user, p) {
  wajibUtama_(user);
  var id = s_(p.modul).toLowerCase();
  if (!/^[a-z0-9_]{2,30}$/.test(id)) throw fail_('BAD_REQUEST', 'ID modul hanya huruf kecil, angka, garis bawah.');
  if (!s_(p.nama)) throw fail_('BAD_REQUEST', 'Nama modul wajib diisi.');
  var url = s_(p.url);
  if (url && !/^https?:\/\//i.test(url)) throw fail_('BAD_REQUEST', 'URL modul harus diawali http:// atau https://.');
  var ada = cari_('Modul', { modul: id });
  var baru = { modul: id, nama: s_(p.nama), url: url, aud: s_(p.aud) || id, peran_valid: list_(p.peran_valid).join(','), aktif: (p.aktif === undefined ? true : isTrue_(p.aktif)) ? 'TRUE' : 'FALSE' };
  if (ada) ubah_('Modul', ada._row, baru); else tambah_('Modul', baru);
  catat_(user.email, ada ? 'modul.ubah' : 'modul.baru', id, '', 'aktif=' + baru.aktif);
  return { hasil: ada ? 'ubah' : 'baru' };
}

/* ============================ Penetapan khusus per pengguna ============================ */
function actPenetapanList_(user) {
  wajibUtama_(user);
  return { penetapan: readTable_('PenetapanModul').map(function (r) {
    return { email: s_(r.email).toLowerCase(), modul: s_(r.modul).toLowerCase(), peran_modul: s_(r.peran_modul).toLowerCase(),
      lingkup_prodi: s_(r.lingkup_prodi), lingkup_jurusan: s_(r.lingkup_jurusan), lingkup_fakultas: s_(r.lingkup_fakultas), aktif: isTrue_(r.aktif) };
  }) };
}
function actPenetapanSave_(user, p) {
  wajibUtama_(user);
  var email = s_(p.email).toLowerCase();
  if (!cari_('Pengguna', { email: email })) throw fail_('BAD_REQUEST', 'Pengguna belum terdaftar.');
  var m = cari_('Modul', { modul: s_(p.modul) });
  if (!m) throw fail_('BAD_REQUEST', 'Modul tidak dikenal.');
  var pm = s_(p.peran_modul).toLowerCase(), valid = list_(m.peran_valid).map(function (x) { return x.toLowerCase(); });
  if (pm && valid.length && valid.indexOf(pm) < 0) throw fail_('BAD_REQUEST', 'Peran modul "' + pm + '" tidak dikenal modul.');
  var key = { email: email, modul: s_(m.modul).toLowerCase() };
  var ada = cari_('PenetapanModul', key);
  var baru = { email: email, modul: key.modul, peran_modul: pm, lingkup_prodi: list_(p.lingkup_prodi).join(','), lingkup_jurusan: list_(p.lingkup_jurusan).join(','),
    lingkup_fakultas: list_(p.lingkup_fakultas).join(','), aktif: (p.aktif === undefined ? true : isTrue_(p.aktif)) ? 'TRUE' : 'FALSE' };
  if (ada) ubah_('PenetapanModul', ada._row, baru); else tambah_('PenetapanModul', baru);
  catat_(user.email, 'penetapan', email + '→' + key.modul, '', 'peran_modul=' + (pm || '(tanpa akses)') + '; aktif=' + baru.aktif);
  return { hasil: ada ? 'ubah' : 'baru' };
}
function actPenetapanHapus_(user, p) {
  wajibUtama_(user);
  var ada = cari_('PenetapanModul', { email: s_(p.email), modul: s_(p.modul) });
  if (!ada) throw fail_('NOT_FOUND', 'Penetapan tidak ditemukan.');
  hapusBaris_('PenetapanModul', ada._row);
  catat_(user.email, 'penetapan.hapus', s_(p.email).toLowerCase() + '→' + s_(p.modul).toLowerCase(), '', '');
  return { ok: true };
}

/* ============================ Pratinjau akses ============================ */
// Dengan email: akses nyata pengguna. Dengan peran_id + unit_id: akses andaikan (untuk memeriksa pemetaan).
function actPreviewAkses_(user, p) {
  wajibAdmin_(user);
  var ctx = ctxAkses_(), pg;
  if (s_(p.email)) {
    var r = cari_('Pengguna', { email: s_(p.email).toLowerCase() });
    if (!r) throw fail_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (!user.adminUtama && (s_(r.peran_id) === PERAN_UTAMA || !semuaUnitDalam_(user, list_(r.unit_id)))) throw fail_('FORBIDDEN', 'Pengguna ini di luar lingkup Anda.');
    pg = r;
  } else {
    var peran = cari_('PeranPortal', { peran_id: s_(p.peran_id).toUpperCase() });
    if (!peran) throw fail_('BAD_REQUEST', 'Peran tidak dikenal.');
    if (s_(peran.peran_id) !== PERAN_UTAMA) {
      var ids = list_(p.unit_id);
      if (!ids.length) throw fail_('BAD_REQUEST', 'Unit wajib diisi.');
      if (!semuaUnitDalam_(user, ids)) throw fail_('FORBIDDEN', 'Unit di luar lingkup Anda.');
    } else wajibUtama_(user);
    pg = { email: '(andaikan)', nama: '', peran_id: s_(peran.peran_id), unit_id: list_(p.unit_id).join(','), aktif: 'TRUE' };
  }
  var hasil = readTable_('Modul').map(function (m) {
    var a = hitungAkses_(pg, m, ctx);
    return { modul: a.modul, nama: a.nama, peran_modul: a.peran_modul, sumber: a.sumber, lingkup: a.lingkup, alasan: a.alasan };
  });
  return { email: s_(pg.email), peran_id: s_(pg.peran_id), unit_id: s_(pg.unit_id), akses: hasil };
}

/* ============================ Log ============================ */
function actLogList_(user, p) {
  wajibAdmin_(user);
  var lim = Math.min(1000, Math.max(1, Number(p.limit) || 200));
  var rows = readTable_('Log');
  if (!user.adminUtama) rows = rows.filter(function (r) { return s_(r.aktor).toLowerCase() === user.email || (s_(r.unit) && user.subpohon.indexOf(s_(r.unit)) >= 0); });
  rows = rows.filter(function (r) { return !s_(p.aksi) || s_(r.aksi).indexOf(s_(p.aksi)) === 0; });
  return { log: rows.slice(-lim).reverse().map(function (r) {
    return { waktu: s_(r.waktu), aktor: s_(r.aktor), aksi: s_(r.aksi), sasaran: s_(r.sasaran), unit: s_(r.unit), rincian: s_(r.rincian) };
  }) };
}

/* ============================ Sinkronisasi unit ke sistem lain (v1.2) ============================ */
// Dipanggil server-ke-server oleh modul (mis. AMI) dengan token layanan. Hanya-baca: mengembalikan daftar unit.
function actUnitSinkron_(p) {
  var who = verifikasiTokenLayanan_(p.servis);
  var unit = readTable_('Unit').map(function (u) {
    return { unit_id: s_(u.unit_id), tingkat: s_(u.tingkat).toUpperCase(), nama: s_(u.nama), induk_id: s_(u.induk_id), aktif: isTrue_(u.aktif) };
  });
  catat_('(layanan) ' + who.modul, 'unit.sinkron', who.modul, '', 'jumlah=' + unit.length);
  return { unit: unit, versi: APP_VERSION };
}


/* ============================ Pemeliharaan (v1.2) ============================ */
function actStatus_() {
  return { maintenance: prop_('MAINT_AKTIF', '') === '1', pesan: prop_('MAINT_PESAN', ''), versi: APP_VERSION };
}
function actMaintSave_(user, p) {
  wajibUtama_(user);
  var aktif = p.aktif === true, pesan = s_(p.pesan).slice(0, 300);
  var sp = PropertiesService.getScriptProperties();
  sp.setProperty('MAINT_AKTIF', aktif ? '1' : '0');
  sp.setProperty('MAINT_PESAN', pesan);
  catat_(user.email, aktif ? 'maint.aktif' : 'maint.nonaktif', 'sistem', '', pesan);
  return { maintenance: aktif, pesan: pesan };
}
