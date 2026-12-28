/**
 * 05_Setup_v1.1.gs — pembuatan sheet dan data awal. Jalankan setup() sekali dari editor Apps Script (idempoten).
 * Admin utama pertama = Script Property ADMIN_UTAMA_EMAIL, atau akun yang menjalankan setup bila properti kosong.
 */
var AMI_PERAN = 'admin,enumerator,enumerator_jur,enumerator_fak,enumerator_univ,koordinator,auditor,supervisor,kajur,wadek,warek,viewer';

var PERAN_AWAL = [
  ['ADMIN_UTAMA', 'Admin Utama', 'UTAMA', 'TRUE'],
  ['UNIV_REKTOR', 'Rektor', 'UNIV', 'FALSE'], ['UNIV_WR1', 'Wakil Rektor 1', 'UNIV', 'FALSE'], ['UNIV_WR2', 'Wakil Rektor 2', 'UNIV', 'FALSE'],
  ['UNIV_WR3', 'Wakil Rektor 3', 'UNIV', 'FALSE'], ['UNIV_WR4', 'Wakil Rektor 4', 'UNIV', 'FALSE'], ['UNIV_ADMIN', 'Admin Universitas', 'UNIV', 'TRUE'],
  ['LEM_KETUA', 'Ketua Lembaga', 'LEMBAGA', 'FALSE'], ['LEM_SEKRETARIS', 'Sekretaris Lembaga', 'LEMBAGA', 'FALSE'], ['LEM_ADMIN', 'Admin Lembaga', 'LEMBAGA', 'TRUE'],
  ['FAK_DEKAN', 'Dekan', 'FAK', 'FALSE'], ['FAK_WD1', 'Wakil Dekan 1', 'FAK', 'FALSE'], ['FAK_WD2', 'Wakil Dekan 2', 'FAK', 'FALSE'], ['FAK_WD3', 'Wakil Dekan 3', 'FAK', 'FALSE'],
  ['FAK_KERJASAMA', 'Bagian Kerjasama', 'FAK', 'FALSE'], ['FAK_TENDIK', 'Tenaga Kependidikan', 'FAK', 'FALSE'], ['FAK_MUTU', 'Mutu Fakultas', 'FAK', 'FALSE'], ['FAK_ADMIN', 'Admin Fakultas', 'FAK', 'TRUE'],
  ['JUR_KETUA', 'Ketua Jurusan', 'JUR', 'FALSE'], ['JUR_SEKRETARIS', 'Sekretaris Jurusan', 'JUR', 'FALSE'], ['JUR_MUTU', 'Mutu Jurusan', 'JUR', 'FALSE'], ['JUR_ADMIN', 'Admin Jurusan', 'JUR', 'TRUE'],
  ['PRODI_KOORDINATOR', 'Koordinator Program Studi', 'PRODI', 'FALSE'], ['PRODI_MUTU', 'Mutu Program Studi', 'PRODI', 'FALSE'], ['PRODI_DOSEN', 'Dosen', 'PRODI', 'FALSE'],
  ['PRODI_MAHASISWA', 'Mahasiswa', 'PRODI', 'FALSE'], ['PRODI_ADMIN', 'Admin Program Studi', 'PRODI', 'TRUE']
];
// Pemetaan awal peran portal → peran AMI ('' = tanpa akses). Dapat diubah di layar admin.
var PEMETAAN_AMI_AWAL = {
  ADMIN_UTAMA: 'admin',
  UNIV_REKTOR: 'viewer', UNIV_WR1: 'warek', UNIV_WR2: 'warek', UNIV_WR3: 'warek', UNIV_WR4: 'warek', UNIV_ADMIN: 'enumerator_univ',
  LEM_KETUA: 'supervisor', LEM_SEKRETARIS: 'supervisor', LEM_ADMIN: '',
  FAK_DEKAN: 'viewer', FAK_WD1: 'wadek', FAK_WD2: 'wadek', FAK_WD3: 'wadek', FAK_KERJASAMA: '', FAK_TENDIK: '', FAK_MUTU: 'enumerator_fak', FAK_ADMIN: '',
  JUR_KETUA: 'kajur', JUR_SEKRETARIS: 'viewer', JUR_MUTU: 'enumerator_jur', JUR_ADMIN: '',
  PRODI_KOORDINATOR: 'koordinator', PRODI_MUTU: 'enumerator', PRODI_DOSEN: '', PRODI_MAHASISWA: '', PRODI_ADMIN: ''
};

function setup() {
  Object.keys(SKEMA).forEach(function (n) { sheet_(n); });
  PERAN_AWAL.forEach(function (r) {
    if (!cari_('PeranPortal', { peran_id: r[0] })) tambah_('PeranPortal', { peran_id: r[0], nama: r[1], tingkat: r[2], admin: r[3] });
  });
  if (!cari_('Unit', { unit_id: 'UNIV' })) tambah_('Unit', { unit_id: 'UNIV', tingkat: 'UNIV', nama: 'Universitas', induk_id: '', aktif: 'TRUE' });
  if (!cari_('Modul', { modul: 'ami' })) tambah_('Modul', { modul: 'ami', nama: 'Audit Mutu Internal (AMI)', url: '', aud: 'ami', peran_valid: AMI_PERAN, aktif: 'TRUE' });
  Object.keys(PEMETAAN_AMI_AWAL).forEach(function (pid) {
    if (!cari_('Pemetaan', { peran_id: pid, modul: 'ami' })) tambah_('Pemetaan', { peran_id: pid, modul: 'ami', peran_modul: PEMETAAN_AMI_AWAL[pid] });
  });
  var email = prop_('ADMIN_UTAMA_EMAIL', '') || (function () { try { return Session.getEffectiveUser().getEmail(); } catch (e) { return ''; } })();
  email = s_(email).toLowerCase();
  if (email && !cari_('Pengguna', { email: email })) {
    tambah_('Pengguna', { email: email, nama: 'Admin Utama', peran_id: PERAN_UTAMA, unit_id: '', aktif: 'TRUE', dibuat: nowIso_(), dibuat_oleh: 'setup', login_terakhir: '' });
    catat_('setup', 'pengguna.baru', email, '', 'admin utama pertama');
  }
  return 'Setup selesai. Admin utama: ' + (email || '(belum ada — isi ADMIN_UTAMA_EMAIL lalu jalankan setup lagi)');
}
