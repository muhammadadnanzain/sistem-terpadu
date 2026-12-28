/**
 * 08_Penugasan_v1.18.gs — penugasan audit per tahun.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Penugasan audit ============================ */

var PENUGASAN_IMPOR_MAKS = 1000;
var LEWAT_AUDIT = ['MENUNGGU_SUPERVISOR', 'MENUNGGU_KOORDINATOR', 'MENUNGGU_KAJUR', 'MENUNGGU_WADEK', 'MENUNGGU_WAREK', 'DISAHKAN'];

function tglOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return s_(v);
}
function penugasanOf_(r) {
  return { tahun: Number(r.tahun), unit: s_(r.prodi_id), auditor1: s_(r.auditor1).toLowerCase(), auditor2: s_(r.auditor2).toLowerCase(),
    tanggal: tglOf_(r.tanggal_audit), kaprodi: s_(r.kaprodi), aktif: isTrue_(r.aktif), _row: r._row };
}
// Sheet "Penugasan" boleh belum ada (basis data v1.6): dianggap tidak ada penugasan.
function allPenugasan_() {
  if (!REQ_.pen) REQ_.pen = ss_().getSheetByName('Penugasan') ? readTable_('Penugasan').map(penugasanOf_) : [];
  return REQ_.pen;
}
function penugasanAktif_(tahun, unitId) {
  return allPenugasan_().filter(function (x) { return x.tahun === tahun && x.unit === unitId && x.aktif; })[0] || null;
}
function namaUser_() {
  var m = {};
  readTable_('Users').forEach(function (u) { m[s_(u.email).toLowerCase()] = s_(u.nama) || s_(u.email).toLowerCase(); });
  return m;
}
function penugasanInfo_(tahun, pid) {
  var pn = penugasanAktif_(tahun, pid);
  if (!pn) return null;
  var nama = namaUser_();
  return { auditor: [pn.auditor1, pn.auditor2].filter(Boolean).map(function (e) { return nama[e] || e; }),
    tanggal: pn.tanggal, kaprodi: pn.kaprodi };
}
function auditorUsers_() {
  return readTable_('Users').filter(function (u) { return s_(u.role).toLowerCase() === 'auditor'; }).map(function (u) {
    return { email: s_(u.email).toLowerCase(), nama: s_(u.nama) || s_(u.email).toLowerCase(), aktif: isTrue_(u.aktif), role: 'auditor',
      prodi_id: s_(u.prodi_id), jurusan_id: s_(u.jurusan_id), fakultas_id: s_(u.fakultas_id) };
  });
}
function tahunOk_(v) {
  var t = Number(v);
  if (!Number.isInteger(t) || t < 2000 || t > 2100) throw fail_('BAD_REQUEST', 'Tahun tidak valid.');
  return t;
}
function tanggalOk_(v) {
  v = s_(v);
  if (v === '') return '';
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) {
    var y = +m[1], mo = +m[2], d = +m[3], dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) return y + '-' + pad2_(mo) + '-' + pad2_(d);
  } else {
    var n = /^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/.exec(v);   // dd/mm/yyyy dari Excel
    if (n) return tanggalOk_(n[3] + '-' + n[2] + '-' + n[1]);
  }
  throw fail_('BAD_REQUEST', 'Tanggal audit harus berformat tahun-bulan-tanggal (mis. 2026-03-15), tanggal "' + v + '" tidak valid.');
}
// Pencari auditor aktif menurut email atau nama (nama harus unik).
function auditorResolver_() {
  var byEmail = {}, byNama = {};
  auditorUsers_().filter(function (u) { return u.aktif; }).forEach(function (u) {
    byEmail[u.email] = u;
    var k = kat_(u.nama); (byNama[k] = byNama[k] || []).push(u);
  });
  return function (v, label) {
    v = s_(v);
    if (!v) return null;
    var e = byEmail[v.toLowerCase()];
    if (e) return e;
    var l = byNama[kat_(v)];
    if (l && l.length === 1) return l[0];
    if (l && l.length > 1) throw fail_('BAD_REQUEST', label + ' "' + v + '" ambigu (nama sama). Gunakan email.');
    throw fail_('BAD_REQUEST', label + ' "' + v + '" bukan pengguna berperan Auditor yang aktif.');
  };
}
// Tulis (upsert) satu atau banyak penugasan. items: {tahun, unit, a1, a2, tanggal, kaprodi, aktif}
function simpanPenugasan_(user, items) {
  var sh = ss_().getSheetByName('Penugasan');
  if (!sh) throw fail_('SERVER', 'Sheet "Penugasan" belum ada. Jalankan migrasiDariV16().');
  ensureHeaders_('Penugasan');
  try { sh.getRange(2, 5, Math.max(sh.getLastRow() + items.length + 50, 1000), 1).setNumberFormat('@'); } catch (e) { /* abaikan */ }
  var cur = {};
  allPenugasan_().forEach(function (x) { cur[x.tahun + '|' + x.unit] = x; });
  var now = new Date(), add = [], baru = 0, ubah = 0;
  items.forEach(function (it) {
    var row = [it.tahun, it.unit, it.a1, it.a2, it.tanggal, safeCell_(it.kaprodi), it.aktif ? true : false, user.email, now];
    var ex = cur[it.tahun + '|' + it.unit];
    if (ex) { sh.getRange(ex._row, 1, 1, row.length).setValues([row]); ubah++; }
    else { add.push(row); baru++; }
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
  memoReset_();
  return { baru: baru, diperbarui: ubah };
}

function actPenugasanList_(user, p) {
  requireAdmin_(user);
  var cfg = config_();
  var tahun = (p.tahun === undefined || p.tahun === null || p.tahun === '') ? cfg.tahunAktif : tahunOk_(p.tahun);
  var auds = auditorUsers_(), nama = namaUser_(), idx = unitIndex_();
  var fak = {};
  readTable_('Fakultas').forEach(function (f) { fak[s_(f.fakultas_id)] = s_(f.nama); });
  var alur = {};
  readTable_('Alur').forEach(function (r) { if (Number(r.tahun) === tahun) alur[s_(r.prodi_id)] = s_(r.status); });
  var pen = {};
  allPenugasan_().forEach(function (x) { if (x.tahun === tahun) pen[x.unit] = x; });
  var validE = {};
  auds.forEach(function (a) { if (a.aktif) validE[a.email] = true; });
  var jml = {};
  var rows = Object.keys(idx).map(function (id) {
    var u = idx[id], x = pen[id] || null;
    if (x && x.aktif) [x.auditor1, x.auditor2].filter(Boolean).forEach(function (e) { jml[e] = (jml[e] || 0) + 1; });
    return {
      unit_id: id, nama: s_(u.nama), level: u.level, jenjang: s_(u.jenjang), fakultas_id: s_(u.fakultas_id), fakultas: fak[s_(u.fakultas_id)] || '',
      kategori: s_(u.kategori), format: formatLabel_(tahun, u), status: alur[id] || 'BELUM_MULAI',
      penugasan: x ? { auditor1: x.auditor1, auditor2: x.auditor2, nama1: x.auditor1 ? (nama[x.auditor1] || x.auditor1) : '',
        nama2: x.auditor2 ? (nama[x.auditor2] || x.auditor2) : '', tanggal: x.tanggal, kaprodi: x.kaprodi, aktif: x.aktif,
        valid: !!x.auditor1 && !!validE[x.auditor1] && (!x.auditor2 || !!validE[x.auditor2]) } : null
    };
  });
  rows.sort(function (a, b) {
    return a.fakultas.localeCompare(b.fakultas) || (levelRank_(a.level) - levelRank_(b.level)) || a.nama.localeCompare(b.nama);
  });
  var aktif = rows.filter(function (r) { return r.penugasan && r.penugasan.aktif; }).length;
  return {
    tahun: tahun, tahunList: cfg.tahunList,
    auditor: auds.map(function (a) { return { email: a.email, nama: a.nama, aktif: a.aktif, jumlah: jml[a.email] || 0 }; })
      .sort(function (a, b) { return a.nama.localeCompare(b.nama); }),
    unit: rows,
    ringkasan: { total: rows.length, ditugaskan: aktif, belum: rows.length - aktif - rows.filter(function (r) { return r.penugasan && !r.penugasan.aktif; }).length,
      nonaktif: rows.filter(function (r) { return r.penugasan && !r.penugasan.aktif; }).length }
  };
}

function actPenugasanSave_(user, p) {
  requireAdmin_(user);
  var tahun = tahunOk_(p.tahun), unitId = s_(p.unit_id);
  var unit = unitIndex_()[unitId];
  if (!unit) throw fail_('NOT_FOUND', 'Unit tidak ditemukan.');
  var res = auditorResolver_();
  var a1 = res(p.auditor1, 'Auditor 1'), a2 = res(p.auditor2, 'Auditor 2');
  if (!a1) throw fail_('BAD_REQUEST', 'Auditor 1 wajib diisi.');
  if (a2 && a2.email === a1.email) throw fail_('BAD_REQUEST', 'Auditor 2 tidak boleh sama dengan Auditor 1.');
  var tgl = tanggalOk_(p.tanggal_audit);
  var kp = s_(p.kaprodi).slice(0, 100);
  var aktif = p.aktif === undefined ? true : (p.aktif === true || p.aktif === 'true');
  var r = simpanPenugasan_(user, [{ tahun: tahun, unit: unitId, a1: a1.email, a2: a2 ? a2.email : '', tanggal: tgl, kaprodi: kp, aktif: aktif }]);
  clearPublicCache_();
  log_(user, 'PENUGASAN_SIMPAN', tahun, unitId, a1.email + (a2 ? ', ' + a2.email : '') + (tgl ? ' | ' + tgl : '') + (aktif ? '' : ' | nonaktif'));
  return { tersimpan: true, baru: r.baru > 0 };
}

function actPenugasanHapus_(user, p) {
  requireAdmin_(user);
  var tahun = tahunOk_(p.tahun), unitId = s_(p.unit_id);
  var ex = allPenugasan_().filter(function (x) { return x.tahun === tahun && x.unit === unitId; })[0];
  if (!ex) throw fail_('NOT_FOUND', 'Penugasan tidak ditemukan.');
  ss_().getSheetByName('Penugasan').deleteRow(ex._row);
  memoReset_(); clearPublicCache_();
  log_(user, 'PENUGASAN_HAPUS', tahun, unitId, ex.auditor1 + (ex.auditor2 ? ', ' + ex.auditor2 : ''));
  return { terhapus: true };
}

/**
 * Impor penugasan dari tabel. Kolom: unit, auditor1, auditor2, tanggal_audit, kaprodi.
 * "unit" = id prodi, "FAK:<id>", nama prodi (unik), atau nama fakultas. Auditor = email atau nama (unik).
 * Semua-atau-tidak-sama-sekali bila ada baris bermasalah. Penugasan yang sudah ada pada tahun itu diperbarui.
 */
function actPenugasanImpor_(user, p) {
  requireAdmin_(user);
  var tahun = tahunOk_(p.tahun);
  var baris = Array.isArray(p.baris) ? p.baris : [];
  if (!baris.length) throw fail_('BAD_REQUEST', 'Tidak ada baris untuk diimpor.');
  if (baris.length > PENUGASAN_IMPOR_MAKS) throw fail_('BAD_REQUEST', 'Maksimal ' + PENUGASAN_IMPOR_MAKS + ' baris per impor.');
  var idx = unitIndex_(), byId = {}, byNama = {}, byFak = {};
  Object.keys(idx).forEach(function (id) {
    var u = idx[id]; byId[id.toLowerCase()] = id;
    if (u.level === 'prodi') { var k = kat_(u.nama); (byNama[k] = byNama[k] || []).push(id); }
    else if (u.level === 'universitas') { byFak['universitas'] = id; byFak['borang universitas'] = id; }
    else if (u.level === 'jurusan') { byFak[kat_(s_(u.nama).replace(/^Borang Jurusan — /, ''))] = id; }
    else { byFak[kat_(s_(readTable_('Fakultas').filter(function (f) { return s_(f.fakultas_id) === s_(u.fakultas_id); })[0].nama))] = id; }
  });
  var res = auditorResolver_();
  var items = [], seen = {}, errs = [], cur = {};
  allPenugasan_().forEach(function (x) { cur[x.tahun + '|' + x.unit] = true; });
  baris.forEach(function (r, i) {
    try {
      var uv = s_(r.unit);
      if (!uv) throw fail_('BAD_REQUEST', 'Kolom unit wajib diisi.');
      var id = byId[uv.toLowerCase()];
      if (!id) {
        var l = byNama[kat_(uv)];
        if (l && l.length > 1) throw fail_('BAD_REQUEST', 'Nama prodi "' + uv + '" ada lebih dari satu. Gunakan id prodi.');
        id = l ? l[0] : byFak[kat_(uv)];
      }
      if (!id) throw fail_('BAD_REQUEST', 'Unit "' + uv + '" tidak ditemukan.');
      if (seen[id]) throw fail_('BAD_REQUEST', 'Unit "' + uv + '" muncul lebih dari sekali.');
      seen[id] = true;
      var a1 = res(r.auditor1, 'Auditor 1'), a2 = res(r.auditor2, 'Auditor 2');
      if (!a1) throw fail_('BAD_REQUEST', 'Auditor 1 wajib diisi.');
      if (a2 && a2.email === a1.email) throw fail_('BAD_REQUEST', 'Auditor 2 tidak boleh sama dengan Auditor 1.');
      items.push({ tahun: tahun, unit: id, a1: a1.email, a2: a2 ? a2.email : '', tanggal: tanggalOk_(r.tanggal_audit),
        kaprodi: s_(r.kaprodi).slice(0, 100), aktif: true });
    } catch (e) { errs.push({ baris: i + 1, pesan: e && e.message ? e.message : String(e) }); }
  });
  if (errs.length) return { ok: false, jumlah: baris.length, kesalahan: errs.slice(0, 50), lebih: Math.max(0, errs.length - 50) };
  var diperbarui = items.filter(function (x) { return cur[x.tahun + '|' + x.unit]; }).length;
  var hasil = { ok: true, jumlah: baris.length, baru: items.length - diperbarui, diperbarui: diperbarui };
  if (p.cobaSaja === true || p.cobaSaja === 'true') { hasil.cobaSaja = true; return hasil; }
  simpanPenugasan_(user, items);
  clearPublicCache_();
  log_(user, 'PENUGASAN_IMPOR', tahun, '', 'baru ' + hasil.baru + ', diperbarui ' + hasil.diperbarui);
  return hasil;
}

// Salin penugasan aktif dari satu tahun ke tahun lain (tanggal audit dikosongkan; unit yang sudah punya penugasan dilewati).
function actPenugasanSalin_(user, p) {
  requireAdmin_(user);
  var dari = tahunOk_(p.dari), ke = tahunOk_(p.ke);
  if (dari === ke) throw fail_('BAD_REQUEST', 'Tahun asal dan tujuan harus berbeda.');
  var idx = unitIndex_(), valid = {};
  auditorUsers_().forEach(function (a) { if (a.aktif) valid[a.email] = true; });
  var ada = {};
  allPenugasan_().forEach(function (x) { if (x.tahun === ke) ada[x.unit] = true; });
  var items = [], lewat = 0, tidakValid = 0;
  allPenugasan_().forEach(function (x) {
    if (x.tahun !== dari || !x.aktif || !idx[x.unit]) return;
    if (ada[x.unit]) { lewat++; return; }
    if (!valid[x.auditor1]) { tidakValid++; return; }
    items.push({ tahun: ke, unit: x.unit, a1: x.auditor1, a2: x.auditor2 && valid[x.auditor2] ? x.auditor2 : '', tanggal: '',
      kaprodi: x.kaprodi, aktif: true });
  });
  if (items.length) { simpanPenugasan_(user, items); clearPublicCache_(); }
  log_(user, 'PENUGASAN_SALIN', ke, '', 'dari ' + dari + ': ' + items.length + ' disalin, ' + lewat + ' dilewati, ' + tidakValid + ' auditor tidak aktif');
  return { disalin: items.length, dilewati: lewat, auditor_tidak_aktif: tidakValid };
}

