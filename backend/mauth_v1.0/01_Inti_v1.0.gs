/**
 * M-AUTH v1.0 — autentikasi terpusat untuk sistem informasi terpadu (portal + modul: AMI, SIMPEG, Logbook, Ruangan).
 * Pemasangan: buat project Apps Script BARU yang terikat ke Google Sheet baru; tempel SEMUA berkas .gs (01_Inti paling atas);
 * isi CLIENT_ID di bawah; atur Script Properties (lihat README); jalankan setup() sekali; Deploy > Web app
 * (Execute as: Me, Who has access: Anyone).
 *
 * 01_Inti: konstanta, util, akses sheet, skema.
 */

var APP_VERSION = '1.0';
// OAuth Client ID (Web application) yang sama dengan yang dipakai di config frontend M-AUTH.
var CLIENT_ID = '436540061691-7kmrc1l897odv6v2tsti1772l5tm8q9a.apps.googleusercontent.com';

// Peran portal khusus: pengelola seluruh sistem.
var PERAN_UTAMA = 'ADMIN_UTAMA';
var TINGKAT = ['UTAMA', 'UNIV', 'LEMBAGA', 'FAK', 'JUR', 'PRODI'];
// Tingkat unit yang valid pada sheet Unit, dan tingkat induknya.
var INDUK_TINGKAT = { UNIV: '', LEMBAGA: 'UNIV', FAK: 'UNIV', JUR: 'FAK', PRODI: 'JUR' };

var SKEMA = {
  Pengguna:        ['email', 'nama', 'peran_id', 'unit_id', 'aktif', 'dibuat', 'dibuat_oleh', 'login_terakhir'],
  Unit:            ['unit_id', 'tingkat', 'nama', 'induk_id', 'aktif'],
  PeranPortal:     ['peran_id', 'nama', 'tingkat', 'admin'],
  Pemetaan:        ['peran_id', 'modul', 'peran_modul'],
  Modul:           ['modul', 'nama', 'url', 'aud', 'peran_valid', 'aktif'],
  PenetapanModul:  ['email', 'modul', 'peran_modul', 'lingkup_prodi', 'lingkup_jurusan', 'lingkup_fakultas', 'aktif'],
  Log:             ['waktu', 'aktor', 'aksi', 'sasaran', 'unit', 'rincian']
};
// Kolom kunci tiap sheet (untuk cari/ubah/hapus baris).
var KUNCI = {
  Pengguna: ['email'], Unit: ['unit_id'], PeranPortal: ['peran_id'], Pemetaan: ['peran_id', 'modul'],
  Modul: ['modul'], PenetapanModul: ['email', 'modul']
};

/* ---------- util ---------- */
function s_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function list_(v) { return s_(v).split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean); }
function isTrue_(v) { return v === true || ['TRUE', 'YA', 'Y', '1', 'AKTIF'].indexOf(s_(v).toUpperCase()) >= 0; }
function fail_(code, message) { return { code: code, message: message }; }
function prop_(k, bawaan) {
  try { var v = PropertiesService.getScriptProperties().getProperty(k); return v ? String(v) : bawaan; } catch (e) { return bawaan; }
}
function nowIso_() { return new Date().toISOString(); }
function uniq_(a) { var o = [], m = {}; a.forEach(function (x) { if (x && !m[x]) { m[x] = 1; o.push(x); } }); return o; }
function emailOk_(e) { return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e); }

/* ---------- akses sheet ---------- */
function sheet_(nama) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.appendRow(SKEMA[nama]);
    if (sh.setFrozenRows) sh.setFrozenRows(1);
  }
  return sh;
}
function readTable_(nama) {
  var vals = sheet_(nama).getDataRange().getValues();
  if (vals.length < 2) return [];
  var h = vals[0].map(s_), out = [];
  for (var i = 1; i < vals.length; i++) {
    var o = { _row: i + 1 }, kosong = true;
    for (var j = 0; j < h.length; j++) { o[h[j]] = vals[i][j]; if (s_(vals[i][j]) !== '') kosong = false; }
    if (!kosong) out.push(o);
  }
  return out;
}
function barisArr_(nama, obj) { return SKEMA[nama].map(function (k) { var v = obj[k]; return v === undefined || v === null ? '' : v; }); }
function tambah_(nama, obj) { sheet_(nama).appendRow(barisArr_(nama, obj)); }
function ubah_(nama, row, obj) {
  var arr = barisArr_(nama, obj);
  sheet_(nama).getRange(row, 1, 1, arr.length).setValues([arr]);
}
function hapusBaris_(nama, row) { sheet_(nama).deleteRow(row); }
function cari_(nama, kunciObj) {
  var ks = KUNCI[nama];
  return readTable_(nama).filter(function (r) {
    return ks.every(function (k) { return s_(r[k]).toLowerCase() === s_(kunciObj[k]).toLowerCase(); });
  })[0] || null;
}

function catat_(aktor, aksi, sasaran, unit, rincian) {
  sheet_('Log').appendRow([nowIso_(), aktor || '', aksi, sasaran || '', unit || '', rincian ? String(rincian).slice(0, 500) : '']);
}
