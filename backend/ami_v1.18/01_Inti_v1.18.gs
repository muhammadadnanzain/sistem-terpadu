/**
 * SISTEM AMI HIRARKI — Backend Google Apps Script
 * Berkas: 01_Inti_v1.18.gs  (versi 1.18, dipecah dari Code_v1.17.gs)
 * Pecahan berkas 01–11 harus ditempel SEMUA ke project Apps Script yang sama; 01_Inti harus berada paling atas.
 * Baru di v1.18: kode dipecah per modul; lapisan autentikasi dapat diganti (AUTH_MODE google | mauth). Perilaku fitur tidak berubah.
 *
 * Baru di v1.17: cache baca-saja per permintaan (riwayatAudit & tugasAudit jauh lebih sedikit pembacaan sheet, hasil identik).
 * Baru di v1.16: ukuran/tipe dokumen otomatis dari Drive; Riwayat Audit menampilkan semua tahun.
 * Baru di v1.15: ukuran/tipe dokumen manual + Riwayat Audit.   Baru di v1.14: Tugas Audit.
 * v1.10–v1.13: lihat README_v1.10.md … README_v1.13.md.
 *
 * Baru di v1.9 (Hak Akses untuk Manajemen Prodi):
 *   - Lima izin baru pada matriks Hak Akses (tab Hak Akses), menggantikan aturan peran tetap v1.8:
 *       kelola_profil        — mengubah profil & akreditasi unit
 *       kelola_dokumen       — menambah/mengubah/menghapus dokumen unit
 *       catat_temuan         — mencatat & mengubah temuan, serta menghapus temuan miliknya selama berstatus Baru
 *       isi_tindak_lanjut    — mengisi akar masalah, tindakan, bukti, dan menyatakan selesai
 *       verifikasi_temuan    — memverifikasi atau menolak tindak lanjut yang sudah dinyatakan selesai
 *     Izin bekerja bersama cakupan data: tetap hanya pada unit yang dapat dibuka pengguna (izin lihat_borang + cakupan).
 *     Nilai bawaan sama dengan aturan v1.8 (Admin; Enumerator & Koordinator; Auditor & Supervisor) sehingga perilaku tidak berubah
 *     sampai Admin mengubahnya. Riwayat Kaprodi, penugasan audit, dan hapus/buka-kembali tindak lanjut tetap khusus Admin.
 *   - Tanpa migrasi: kolom izin baru yang belum ada di sheet Izin memakai nilai bawaan dan ditulis saat Hak Akses pertama kali disimpan.
 *     migrasiDariV18() (opsional) menuliskannya sekarang tanpa mengubah izin yang sudah Anda atur.
 *
 * Baru di v1.8 (Manajemen Prodi):
 *   - Profil & akreditasi unit (sheet "ProfilProdi"): peringkat, lembaga, no. SK, masa berlaku (status Berlaku / Segera berakhir /
 *     Kedaluwarsa), jumlah mahasiswa aktif, dosen tetap, tendik, kontak. Ringkasan lintas unit: prodiKelola.
 *   - Dokumen unit (sheet "DokumenProdi"): SK, kurikulum, akreditasi, laporan, SOP, bukti — berupa tautan.
 *   - Riwayat Kaprodi (sheet "RiwayatKaprodi"): masa jabatan tanpa tumpang tindih; Kaprodi aktif tampil di ringkasan.
 *   - Tindak lanjut temuan audit / PTK (sheet "TindakLanjut"): Auditor/Supervisor mencatat temuan (bisa dari kolom temuan audit),
 *     pengisi/koordinator mengisi akar masalah + tindakan + bukti, lalu Auditor/Supervisor memverifikasi atau menolak.
 *   - Hak akses v1.8 memakai peran tetap; sejak v1.9 diatur lewat matriks Hak Akses (lihat di atas).
 *   - Jalankan migrasiDariV17() sekali bila Anda memperbarui dari v1.7 (membuat empat sheet baru).
 *
 * Baru di v1.7:
 *   - Penugasan audit per tahun (sheet "Penugasan"; penugasanList / penugasanSave / penugasanHapus /
 *     penugasanImpor / penugasanSalin): admin menetapkan untuk tiap prodi/fakultas hingga DUA auditor, tanggal audit,
 *     dan nama Kaprodi/penanggung jawab. Bila sebuah unit punya penugasan aktif pada tahun itu, HANYA auditor yang
 *     ditugaskan yang dapat membuka dan menilainya; bila tidak ada, cakupan auditor di sheet Users tetap berlaku.
 *   - Hasil Audit per Auditor (hasilAuditor): unit yang diaudit tiap auditor, progres audit, temuan, skor audit vs isian,
 *     skor resmi, nilai kinerja dari supervisor, serta matriks skor per standar per auditor.
 *   - Rekap per Format Borang (rekapFormat): skor rata-rata, sebaran kategori, dan skor per standar untuk tiap format.
 *   - Format borang tetap dipilih otomatis (jenjang, kategori, tahun); penugasan menampilkannya sebagai informasi.
 *   - Jalankan migrasiDariV16() sekali bila Anda memperbarui dari v1.6 (membuat sheet Penugasan).
 *
 * Baru di v1.6:
 *   - Perhitungan Borang (perhitungan): rincian skor per butir dan per standar untuk satu unit/tahun
 *     (jawaban isian, nilai audit, sumber nilai resmi, bobot, kontribusi) beserta rumus dan total.
 *   - Standar Tambahan: format bertanda "tambahan" dipakai BERSAMA format utama (butirnya ditambahkan),
 *     bukan menggantikannya. Beberapa format tambahan boleh berlaku sekaligus.
 *   - Data Prodi massal (masterImpor): impor CSV/Excel fakultas-jurusan-prodi; fakultas/jurusan yang belum ada dibuat
 *     otomatis. Ekspor CSV dibuat di sisi aplikasi.
 *   - Perbaikan: butir umum (tanpa format) hanya berlaku untuk borang prodi; unit fakultas tanpa format tidak lagi
 *     ikut memuat butir umum.
 *   - Jalankan migrasiDariV15() sekali bila Anda memperbarui dari v1.5.
 *
 * Baru di v1.5:
 *   - Data Prodi di aplikasi (masterList / masterSave / masterHapus): admin menambah, mengubah, dan menghapus
 *     fakultas, jurusan, dan prodi tanpa membuka Sheet. Perubahan jenjang/kategori prodi yang akan mengganti format
 *     borang yang sudah terisi ditolak.
 *   - Kategori (rumpun/lembaga akreditasi, mis. "LAM-PTKes", "Kesehatan") pada Prodi, Fakultas, dan Format.
 *     Format ber-kategori hanya berlaku untuk unit dengan kategori yang sama; format tanpa kategori berlaku untuk semua.
 *   - Impor butir massal dari CSV/Excel (indikatorImpor) dan salin butir antarformat (indikatorSalin).
 *   - Jalankan migrasiDariV14() sekali bila Anda memperbarui dari v1.4.
 *
 * Baru di v1.3:
 *   - Matriks izin per peran (sheet "Izin"): admin mengatur apa yang boleh dilakukan tiap peran lewat aplikasi
 *     (izinGet / izinSave). Cakupan data per peran dan urutan alur tetap.
 *   - Kelola pengguna di aplikasi (penggunaList / penggunaSave): tambah/ubah pengguna, peran, cakupan, status aktif.
 *   - Jalankan migrasiDariV12() (atau migrasiDariV11()) sekali untuk membuat sheet Izin dengan nilai bawaan.
 *
 * Fitur v1.2 (tetap ada):
 *
 * Hirarki persetujuan:
 *   Enumerator Prodi -> Auditor -> Supervisor -> Koordinator Prodi -> Ketua Jurusan
 *   -> Wakil Dekan Bidang Akademik -> Wakil Rektor
 *
 * Baru di v1.2:
 *   - Auditor: memeriksa isian enumerator dan memberi NILAI AUDIT per butir (+ temuan). Skor resmi memakai nilai audit;
 *     skor isian prodi tetap disimpan sebagai pembanding. Auditor dapat mengembalikan borang ke prodi.
 *   - Supervisor: memeriksa kinerja auditor (skor kinerja 1–4 + catatan), lalu meneruskan atau mengembalikan ke auditor.
 *   - Sheet baru: Audit, KinerjaAuditor. Peran baru di sheet Users: auditor, supervisor.
 *   - Jalankan migrasiDariV11() sekali bila sebelumnya memakai v1.1.
 *
 * Fitur v1.1 (tetap ada):
 *   - Tipe jawaban fleksibel per butir: skala (rentang bebas), pilihan (opsi berlabel), angka (target), teks
 *   - Admin mengelola butir lewat aplikasi (indikatorList / indikatorSave / indikatorHapus)
 *   - Masa berlaku butir per tahun (tahun_mulai / tahun_akhir); butir yang sudah dipakai dikunci sebagian
 *   - Skor dinormalisasi: nilai butir = jawaban / maksimum (0..1); skor akhir = rata-rata tertimbang x 4 (skala 0–4)
 *   - Jalankan migrasiDariV10() sekali bila sebelumnya memakai v1.0 dan sudah ada data
 *
 * Database : Google Sheets (script ini terikat pada spreadsheet / container-bound)
 * Auth     : Google Sign-In (ID token diverifikasi ke Google, lalu dicocokkan dengan sheet "Users")
 */

const APP_VERSION = '1.18';
// Ganti dengan OAuth Client ID (tipe Web application) dari Google Cloud Console.
const CLIENT_ID = '436540061691-7kmrc1l897odv6v2tsti1772l5tm8q9a.apps.googleusercontent.com';
const PUBLIC_CACHE_SEC = 60;

// Izin yang dapat diatur admin per peran (kolom pada sheet "Izin").
const IZIN_KEYS = ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'lihat_kinerja', 'proses_alur',
                   'buka_kembali', 'kelola_butir', 'kelola_pengguna', 'kelola_izin',
                   'kelola_profil', 'kelola_dokumen', 'catat_temuan', 'isi_tindak_lanjut', 'verifikasi_temuan'];
const IZIN_BAWAAN = {
  admin:       ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'lihat_kinerja', 'buka_kembali', 'kelola_butir', 'kelola_pengguna', 'kelola_izin',
                'catat_temuan', 'verifikasi_temuan'],
  enumerator:  ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur', 'kelola_profil', 'kelola_dokumen', 'isi_tindak_lanjut'],
  enumerator_fak: ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur', 'kelola_profil', 'kelola_dokumen', 'isi_tindak_lanjut'],
  enumerator_jur: ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur', 'kelola_profil', 'kelola_dokumen', 'isi_tindak_lanjut'],
  enumerator_univ: ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur', 'kelola_profil', 'kelola_dokumen', 'isi_tindak_lanjut'],
  auditor:     ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'lihat_kinerja', 'proses_alur', 'catat_temuan', 'verifikasi_temuan'],
  supervisor:  ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'lihat_kinerja', 'proses_alur', 'catat_temuan', 'verifikasi_temuan'],
  koordinator: ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur'],
  kajur:       ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur'],
  wadek:       ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'proses_alur'],
  warek:       ['dashboard', 'lihat_borang', 'skor_belum_sah', 'skor_pembanding', 'lihat_kinerja', 'proses_alur'],
  viewer:      ['dashboard']
};
// Admin tidak boleh mencabut dua izin ini (agar tidak mengunci diri sendiri).
const IZIN_TERKUNCI = { admin: ['kelola_pengguna', 'kelola_izin'] };
// Tahap alur tidak berlaku untuk admin dan viewer.
const IZIN_TIDAK_BERLAKU = { admin: ['proses_alur'], viewer: ['proses_alur'] };

// v1.12: tiap lingkup punya halaman Manajemen sendiri. Hanya enumerator lingkup itu yang boleh mengubah datanya
// (profil, pimpinan, dokumen, pengisian tindak lanjut); peran lain hanya melihat sesuai cakupannya.
const ENUM_LEVEL = { enumerator: 'prodi', enumerator_jur: 'jurusan', enumerator_fak: 'fakultas', enumerator_univ: 'universitas' };
const MG_SEMUA = ['prodi', 'jurusan', 'fakultas', 'universitas'];
const MG_LIHAT = {
  admin: MG_SEMUA, warek: MG_SEMUA, auditor: MG_SEMUA, supervisor: MG_SEMUA,
  wadek: ['prodi', 'jurusan', 'fakultas'], kajur: ['prodi', 'jurusan'], koordinator: ['prodi'],
  enumerator: ['prodi'], enumerator_jur: ['jurusan'], enumerator_fak: ['fakultas'], enumerator_univ: ['universitas'], viewer: []
};
const MG_PENGELOLA = { prodi: 'Enumerator Prodi', jurusan: 'Enumerator Jurusan', fakultas: 'Enumerator Fakultas', universitas: 'Enumerator Universitas' };
const MG_NAMA = { prodi: 'Prodi', jurusan: 'Jurusan', fakultas: 'Fakultas', universitas: 'Universitas' };
function mgLihat_(user) { return user.izin && user.izin.lihat_borang ? (MG_LIHAT[user.role] || []) : []; }
function bolehKelola_(user, unit) { return ENUM_LEVEL[user.role] === unit.level; }
function wajibPengelola_(user, unit) {
  if (!bolehKelola_(user, unit)) {
    throw fail_('FORBIDDEN', 'Halaman Manajemen ' + MG_NAMA[unit.level] + ' hanya dapat dikelola oleh ' + MG_PENGELOLA[unit.level] + '. Peran Anda hanya dapat melihatnya.');
  }
}
// Akses penuh untuk mengubah data unit: dalam cakupan, enumerator lingkup yang sama, dan berizin kelola_profil.
function kelolaUnit_(user, unitId) {
  var unit = aksesUnit_(user, unitId);
  wajibPengelola_(user, unit);
  if (!user.izin.kelola_profil) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin mengelola data unit.');
  return unit;
}

const SHEETS = {
  Config:    ['key', 'value'],
  Fakultas:  ['fakultas_id', 'nama', 'kategori'],
  Jurusan:   ['jurusan_id', 'nama', 'fakultas_id'],
  Prodi:     ['prodi_id', 'nama', 'jenjang', 'jurusan_id', 'fakultas_id', 'kategori'],
  Users:     ['email', 'nama', 'role', 'prodi_id', 'jurusan_id', 'fakultas_id', 'aktif'],
  Indikator: ['indikator_id', 'standar', 'kode', 'pernyataan', 'bobot', 'aktif', 'tipe', 'skor_min', 'skor_max',
              'opsi', 'target', 'arah', 'urutan', 'tahun_mulai', 'tahun_akhir', 'format_id'],
  Isian:     ['tahun', 'prodi_id', 'indikator_id', 'jawaban', 'nilai', 'catatan', 'bukti_url', 'diubah_oleh', 'diubah_pada'],
  Alur:      ['tahun', 'prodi_id', 'status', 'catatan_terakhir', 'diubah_oleh', 'diubah_pada'],
  Format:    ['format_id', 'nama', 'level', 'jenjang', 'tahun_mulai', 'tahun_akhir', 'aktif', 'kategori', 'tambahan'],
  Izin:      ['peran'].concat(IZIN_KEYS),
  Audit:     ['tahun', 'prodi_id', 'indikator_id', 'jawaban', 'nilai', 'temuan', 'diubah_oleh', 'diubah_pada'],
  KinerjaAuditor: ['tahun', 'prodi_id', 'auditor', 'keputusan', 'skor', 'catatan', 'supervisor', 'waktu'],
  Penugasan: ['tahun', 'prodi_id', 'auditor1', 'auditor2', 'tanggal_audit', 'kaprodi', 'aktif', 'diubah_oleh', 'diubah_pada'],
  ProfilProdi: ['prodi_id', 'akreditasi', 'lembaga', 'no_sk', 'berlaku_sampai', 'tgl_sk', 'mhs_aktif', 'dosen_tetap', 'tendik', 'kontak', 'diubah_oleh', 'diubah_pada', 'sarana', 'website'],
  DokumenProdi: ['dok_id', 'prodi_id', 'jenis', 'judul', 'url', 'tahun', 'catatan', 'diubah_oleh', 'diubah_pada', 'ukuran_kb', 'tipe'],
  RiwayatKaprodi: ['rk_id', 'prodi_id', 'nama', 'email', 'mulai', 'selesai', 'no_sk', 'diubah_oleh', 'diubah_pada', 'jabatan'],
  TindakLanjut: ['tl_id', 'tahun', 'prodi_id', 'indikator_id', 'kode', 'temuan', 'kategori', 'akar_masalah', 'tindakan', 'penanggung_jawab',
                 'target_selesai', 'status', 'bukti_url', 'catatan_verifikasi', 'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada'],
  Log:       ['waktu', 'email', 'role', 'aksi', 'tahun', 'prodi_id', 'detail']
};

const ROLES_VALID = ['admin', 'enumerator', 'enumerator_fak', 'enumerator_jur', 'enumerator_univ', 'auditor', 'supervisor', 'koordinator', 'kajur', 'wadek', 'warek', 'viewer'];
const TIPE_VALID = ['skala', 'pilihan', 'angka', 'teks'];
const REVIEW_STATUS = {
  auditor: 'MENUNGGU_AUDITOR',
  supervisor: 'MENUNGGU_SUPERVISOR',
  koordinator: 'MENUNGGU_KOORDINATOR',
  kajur: 'MENUNGGU_KAJUR',
  wadek: 'MENUNGGU_WADEK',
  warek: 'MENUNGGU_WAREK'
};
const NEXT_STATUS = {
  MENUNGGU_AUDITOR: 'MENUNGGU_SUPERVISOR',
  MENUNGGU_SUPERVISOR: 'MENUNGGU_KOORDINATOR',
  MENUNGGU_KOORDINATOR: 'MENUNGGU_KAJUR',
  MENUNGGU_KAJUR: 'MENUNGGU_WADEK',
  MENUNGGU_WADEK: 'MENUNGGU_WAREK',
  MENUNGGU_WAREK: 'DISAHKAN'
};
const EDITABLE = ['BELUM_MULAI', 'DRAFT', 'REVISI'];
const JENJANG_VALID = ['D3', 'D4', 'S1', 'S2', 'S3', 'Profesi', 'Spesialis', 'PPG'];
const LEVEL_VALID = ['prodi', 'jurusan', 'fakultas', 'universitas'];
function levelOf_(v) { v = s_(v).toLowerCase(); return LEVEL_VALID.indexOf(v) >= 0 ? v : 'prodi'; }
function levelRank_(l) { return l === 'universitas' ? -1 : (l === 'fakultas' ? 0 : (l === 'jurusan' ? 1 : 2)); }

// Cache sebatas satu permintaan (global GAS dibuat ulang tiap eksekusi). Direset di awal route_ dan setelah penulisan.
var REQ_ = {};
function memoReset_() { REQ_ = {}; }
/**
 * Cache tabel khusus aksi BACA-SAJA yang melintasi banyak unit (v1.17): Isian, Audit, dan Alur dibaca satu kali lalu diindeks per "tahun|unit",
 * sehingga jumlah pembacaan sheet tidak lagi bertambah seiring jumlah unit. Hanya aktif di dalam denganCacheBaca_ (tidak ada penulisan di dalamnya).
 */
var TBL_RO_ = null;
function indeksRO_(name) {
  var k = 'idx_' + name;
  if (!TBL_RO_[k]) {
    var m = {};
    readTable_(name).forEach(function (r) { var key = Number(r.tahun) + '|' + s_(r.prodi_id); (m[key] = m[key] || []).push(r); });
    TBL_RO_[k] = m;
  }
  return TBL_RO_[k];
}
function denganCacheBaca_(fn) {
  var lama = TBL_RO_;
  TBL_RO_ = lama || {};
  try { return fn(); } finally { TBL_RO_ = lama; }
}
const KATEGORI = [[3.5, 'Sangat Baik'], [3.0, 'Baik'], [2.0, 'Cukup'], [0, 'Kurang']];


/* ============================ Util ============================ */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function s_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function list_(v) { return s_(v).split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean); }
function isTrue_(v) { return v === true || ['TRUE', 'YA', 'Y', '1', 'AKTIF'].indexOf(s_(v).toUpperCase()) >= 0; }
function fail_(code, message) { return { code: code, message: message }; }
function round2_(n) { return Math.round(n * 100) / 100; }
function round4_(n) { return Math.round(n * 10000) / 10000; }
function avg_(a) { return a.length ? round2_(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; }
// Cegah formula injection saat nilai ditulis ke sheet
function safeCell_(v) { v = s_(v); return /^[=+\-@]/.test(v) ? "'" + v : v; }
function fmt_(d) {
  return d instanceof Date ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') : s_(d);
}
function kategori_(s) {
  if (s === null || s === undefined) return '';
  for (var i = 0; i < KATEGORI.length; i++) if (s >= KATEGORI[i][0]) return KATEGORI[i][1];
  return '';
}

function readTable_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw fail_('SERVER', 'Sheet "' + name + '" belum ada. Jalankan setupSheets().');
  var v = sh.getDataRange().getValues();
  if (v.length < 2) return [];
  var h = v[0].map(String);
  var out = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i];
    if (!r.some(function (c) { return c !== ''; })) continue;
    var o = { _row: i + 1 };
    for (var j = 0; j < h.length; j++) o[h[j]] = r[j];
    out.push(o);
  }
  return out;
}

function config_() {
  var o = {};
  readTable_('Config').forEach(function (r) { o[s_(r.key)] = s_(r.value); });
  var aktif = Number(o.TAHUN_AKTIF) || new Date().getFullYear();
  var list = list_(o.TAHUN_LIST).map(Number).filter(Boolean);
  if (list.indexOf(aktif) < 0) list.push(aktif);
  list.sort(function (a, b) { return b - a; });
  return {
    nama: o.NAMA_INSTITUSI || 'Sistem AMI',
    tahunAktif: aktif,
    tahunList: list,
    publicLevel: (o.PUBLIC_LEVEL || 'fakultas').toLowerCase() === 'prodi' ? 'prodi' : 'fakultas'
  };
}
function pubCfg_(c) { return { nama: c.nama, tahunAktif: c.tahunAktif, tahunList: c.tahunList, publicLevel: c.publicLevel }; }
function tahunOf_(p, cfg) {
  var t = (p.tahun === undefined || p.tahun === null || p.tahun === '') ? cfg.tahunAktif : Number(p.tahun);
  if (cfg.tahunList.indexOf(t) < 0) throw fail_('BAD_REQUEST', 'Tahun tidak valid.');
  return t;
}
function clearPublicCache_() {
  var cache = CacheService.getScriptCache();
  config_().tahunList.forEach(function (t) { LEVEL_VALID.forEach(function (lv) { cache.remove('pub_' + t + '_' + lv); }); });
}
function clearPublicYear_(tahun) {
  var cache = CacheService.getScriptCache();
  LEVEL_VALID.forEach(function (lv) { cache.remove('pub_' + tahun + '_' + lv); });
}


/* ============================ Izin per peran ============================ */

function matrixBawaan_() {
  var m = {};
  ROLES_VALID.forEach(function (r) {
    m[r] = {};
    IZIN_KEYS.forEach(function (k) { m[r][k] = (IZIN_BAWAAN[r] || []).indexOf(k) >= 0; });
  });
  return m;
}
function terapkanKunci_(m) {
  Object.keys(IZIN_TERKUNCI).forEach(function (r) { IZIN_TERKUNCI[r].forEach(function (k) { m[r][k] = true; }); });
  Object.keys(IZIN_TIDAK_BERLAKU).forEach(function (r) { IZIN_TIDAK_BERLAKU[r].forEach(function (k) { m[r][k] = false; }); });
  return m;
}
// Nilai bawaan ditimpa isi sheet "Izin". Sheet/baris/kolom yang belum ada memakai nilai bawaan.
function izinMatrix_() {
  var m = matrixBawaan_();
  if (ss_().getSheetByName('Izin')) {
    readTable_('Izin').forEach(function (row) {
      var r = s_(row.peran).toLowerCase();
      if (!m[r]) return;
      IZIN_KEYS.forEach(function (k) { if (s_(row[k]) !== '') m[r][k] = isTrue_(row[k]); });
    });
  }
  return terapkanKunci_(m);
}
function requireIzin_(user, key, msg) {
  if (!user.izin || !user.izin[key]) throw fail_('FORBIDDEN', msg || 'Peran Anda tidak memiliki izin untuk tindakan ini.');
}

