const assert = require('assert'), crypto = require('crypto');
const makeEnv = require('/home/claude/ami_test/gas_mock_v1.19.js');
console.error = () => {};
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  GAGAL ' + name + '\n       ' + String(e.message || e).split('\n')[0]); } }
const ok = r => { assert.strictEqual(r.ok, true, r.message || JSON.stringify(r)); return r.data; };
const kode = (r, k) => { assert.strictEqual(r.ok, false, 'seharusnya gagal'); assert.strictEqual(r.error, k, r.message); return r; };
const SECRET = 'kunci-rahasia-uji-0123456789';
const BE = '/home/claude/sistem-terpadu/backend/mauth_v1.2', AMI = '/home/claude/sistem-terpadu/backend/ami_v1.19';

const M = makeEnv(BE, { ADMIN_UTAMA_EMAIL: 'Utama@ulm.ac.id', MAUTH_SECRET: SECRET });
const tk = e => 'tok:' + e, c = (e, a, p) => M.call(tk(e), a, p);
const U = 'utama@ulm.ac.id';

console.log('Setup');
t('setup membuat semua sheet, peran awal, pemetaan AMI, admin utama', () => {
  const msg = M.ctx.setup();
  assert.ok(/utama@ulm.ac.id/.test(msg));
  ['Pengguna', 'Unit', 'PeranPortal', 'Pemetaan', 'Modul', 'PenetapanModul', 'Log'].forEach(n => assert.ok(M.ss.getSheetByName(n), n));
  assert.strictEqual(M.ss.getSheetByName('PeranPortal').rows.length - 1, 27);
  assert.strictEqual(M.ss.getSheetByName('Pemetaan').rows.length - 1, 27);
});
t('setup idempoten (dijalankan ulang tidak menggandakan)', () => {
  const n = ['Pengguna', 'Unit', 'PeranPortal', 'Pemetaan', 'Modul'].map(s => M.ss.getSheetByName(s).rows.length);
  M.ctx.setup();
  assert.deepStrictEqual(['Pengguna', 'Unit', 'PeranPortal', 'Pemetaan', 'Modul'].map(s => M.ss.getSheetByName(s).rows.length), n);
});
t('doGet melaporkan M-AUTH 1.2', () => { const o = JSON.parse(M.ctx.doGet().getContent()); assert.strictEqual(o.app, 'M-AUTH'); assert.strictEqual(o.version, '1.2'); });

console.log('Autentikasi');
t('tanpa token / token buruk → UNAUTH', () => { kode(M.call('', 'me'), 'UNAUTH'); kode(M.call('tok-badaud:' + U, 'me'), 'UNAUTH'); kode(M.call('tok-unverified:' + U, 'me'), 'UNAUTH'); kode(M.call('tok-expired:' + U, 'me'), 'UNAUTH'); kode(M.call('sampah', 'me'), 'UNAUTH'); });
t('akun belum terdaftar → FORBIDDEN', () => kode(c('asing@gmail.com', 'me'), 'FORBIDDEN'));
t('aksi tidak dikenal → BAD_REQUEST; info tanpa login', () => { kode(c(U, 'ngawur'), 'BAD_REQUEST'); assert.strictEqual(ok(M.call('', 'info')).app, 'M-AUTH'); });
t('email di-lowercase saat login (admin utama terdaftar dengan huruf besar di properti)', () => assert.strictEqual(ok(c(U, 'me')).adminUtama, true));

console.log('Unit (admin utama)');
const UNIT = [
  { unit_id: 'P03', tingkat: 'PRODI', nama: 'Prodi 3', induk_id: 'J02' }, { unit_id: 'P01', tingkat: 'PRODI', nama: 'Prodi 1', induk_id: 'J01' },
  { unit_id: 'J01', tingkat: 'JUR', nama: 'Jurusan 1', induk_id: 'F01' }, { unit_id: 'F02', tingkat: 'FAK', nama: 'Fakultas 2', induk_id: 'UNIV' },
  { unit_id: 'P02', tingkat: 'PRODI', nama: 'Prodi 2', induk_id: 'J01' }, { unit_id: 'F01', tingkat: 'FAK', nama: 'Fakultas 1', induk_id: 'UNIV' },
  { unit_id: 'J02', tingkat: 'JUR', nama: 'Jurusan 2', induk_id: 'F02' }, { unit_id: 'LEM01', tingkat: 'LEMBAGA', nama: 'LPPM', induk_id: 'UNIV' },
  { unit_id: 'PX', tingkat: 'PRODI', nama: 'Salah induk', induk_id: 'F01' }, { unit_id: 'bad id', tingkat: 'FAK', nama: 'x', induk_id: 'UNIV' }
];
t('impor unit urutan acak: induk diproses lebih dulu; baris salah dilaporkan', () => {
  const r = ok(c(U, 'unitImpor', { rows: UNIT }));
  assert.strictEqual(r.baru, 8); assert.strictEqual(r.gagal.length, 2);
  assert.deepStrictEqual(r.gagal.map(x => x.baris).sort((a, b) => a - b), [9, 10]);
  assert.strictEqual(ok(c(U, 'unitList')).unit.length, 9);
});
t('unitSave: induk tingkat salah, UNIV id salah, nama kosong ditolak', () => {
  kode(c(U, 'unitSave', { unit_id: 'P09', tingkat: 'PRODI', nama: 'x', induk_id: 'F01' }), 'BAD_REQUEST');
  kode(c(U, 'unitSave', { unit_id: 'U2', tingkat: 'UNIV', nama: 'x' }), 'BAD_REQUEST');
  kode(c(U, 'unitSave', { unit_id: 'P09', tingkat: 'PRODI', nama: '', induk_id: 'J01' }), 'BAD_REQUEST');
});
t('ubah nama unit berhasil; ubah tingkat unit yang punya anak ditolak', () => {
  assert.strictEqual(ok(c(U, 'unitSave', { unit_id: 'P01', tingkat: 'PRODI', nama: 'Prodi Satu', induk_id: 'J01' })).hasil, 'ubah');
  kode(c(U, 'unitSave', { unit_id: 'J01', tingkat: 'FAK', nama: 'x', induk_id: 'UNIV' }), 'BAD_REQUEST');
});
t('hapus unit: ditolak bila punya anak; berhasil bila kosong', () => {
  kode(c(U, 'unitHapus', { unit_id: 'F01' }), 'BAD_REQUEST');
  ok(c(U, 'unitSave', { unit_id: 'P99', tingkat: 'PRODI', nama: 'sementara', induk_id: 'J01' }));
  ok(c(U, 'unitHapus', { unit_id: 'P99' }));
});

console.log('Pengguna (admin utama)');
const PG = (email, peran, unit, nama) => ({ email, nama: nama || email.split('@')[0], peran_id: peran, unit_id: unit });
const daftar = [
  PG('adminfak1@ulm.ac.id', 'FAK_ADMIN', 'F01'), PG('adminfak2@ulm.ac.id', 'FAK_ADMIN', 'F02'), PG('adminjur@ulm.ac.id', 'JUR_ADMIN', 'J01'),
  PG('adminprodi@ulm.ac.id', 'PRODI_ADMIN', 'P01'), PG('kaprodi@ulm.ac.id', 'PRODI_KOORDINATOR', 'P01'), PG('mutuprodi@ulm.ac.id', 'PRODI_MUTU', 'P01,P02'),
  PG('dosen@ulm.ac.id', 'PRODI_DOSEN', 'P01'), PG('mhs@ulm.ac.id', 'PRODI_MAHASISWA', 'P01'), PG('kajur@ulm.ac.id', 'JUR_KETUA', 'J01'),
  PG('sekjur@ulm.ac.id', 'JUR_SEKRETARIS', 'J01'), PG('mutujur@ulm.ac.id', 'JUR_MUTU', 'J01'), PG('wd1@ulm.ac.id', 'FAK_WD1', 'F01'),
  PG('dekan@ulm.ac.id', 'FAK_DEKAN', 'F01'), PG('mutufak@ulm.ac.id', 'FAK_MUTU', 'F01'), PG('tendik@ulm.ac.id', 'FAK_TENDIK', 'F01'),
  PG('ketualem@ulm.ac.id', 'LEM_KETUA', 'LEM01'), PG('sekalem@ulm.ac.id', 'LEM_SEKRETARIS', 'LEM01'), PG('wr1@ulm.ac.id', 'UNIV_WR1', 'UNIV'),
  PG('rektor@ulm.ac.id', 'UNIV_REKTOR', 'UNIV'), PG('adminuniv@ulm.ac.id', 'UNIV_ADMIN', 'UNIV'), PG('prodi3@ulm.ac.id', 'PRODI_MUTU', 'P03'),
  PG('wd1f2@ulm.ac.id', 'FAK_WD1', 'F02')
];
t('impor 22 pengguna semua peran berhasil', () => { const r = ok(c(U, 'penggunaImpor', { rows: daftar })); assert.strictEqual(r.baru, 22); assert.strictEqual(r.gagal.length, 0); });
t('validasi: email buruk, peran tak dikenal, tingkat unit tak cocok, unit tak ada, unit kosong, nama kosong', () => {
  kode(c(U, 'penggunaSave', PG('bukan-email', 'PRODI_DOSEN', 'P01')), 'BAD_REQUEST');
  kode(c(U, 'penggunaSave', PG('a@ulm.ac.id', 'NGAWUR', 'P01')), 'BAD_REQUEST');
  kode(c(U, 'penggunaSave', PG('a@ulm.ac.id', 'PRODI_DOSEN', 'J01')), 'BAD_REQUEST');
  kode(c(U, 'penggunaSave', PG('a@ulm.ac.id', 'PRODI_DOSEN', 'P777')), 'BAD_REQUEST');
  kode(c(U, 'penggunaSave', PG('a@ulm.ac.id', 'PRODI_DOSEN', '')), 'BAD_REQUEST');
  kode(c(U, 'penggunaSave', { email: 'a@ulm.ac.id', nama: '', peran_id: 'PRODI_DOSEN', unit_id: 'P01' }), 'BAD_REQUEST');
});
t('impor sebagian gagal: baris benar tetap masuk, baris salah dilaporkan beserta nomor baris', () => {
  const r = ok(c(U, 'penggunaImpor', { rows: [PG('ok1@ulm.ac.id', 'PRODI_DOSEN', 'P01'), PG('salah@ulm.ac.id', 'PRODI_DOSEN', 'J01'), PG('ok1@ulm.ac.id', 'PRODI_DOSEN', 'P02')] }));
  assert.strictEqual(r.baru, 1); assert.strictEqual(r.ubah, 1); assert.deepStrictEqual(r.gagal.map(x => x.baris), [2]);
});
t('daftar admin utama melihat semua; nonaktif/aktif tersimpan', () => {
  assert.ok(ok(c(U, 'penggunaList')).pengguna.length >= 24);
  ok(c(U, 'penggunaSave', Object.assign(PG('ok1@ulm.ac.id', 'PRODI_DOSEN', 'P02'), { aktif: false })));
  kode(c('ok1@ulm.ac.id', 'me'), 'FORBIDDEN');
});
t('pengguna biasa tidak bisa memakai aksi admin', () => { kode(c('dosen@ulm.ac.id', 'penggunaList'), 'FORBIDDEN'); kode(c('dosen@ulm.ac.id', 'unitList'), 'FORBIDDEN'); kode(c('dosen@ulm.ac.id', 'logList'), 'FORBIDDEN'); kode(c('dosen@ulm.ac.id', 'penggunaSave', PG('z@ulm.ac.id', 'PRODI_DOSEN', 'P01')), 'FORBIDDEN'); });

console.log('Admin terdelegasi');
t('admin fakultas F01 hanya melihat pengguna dalam F01 (bukan F02, bukan admin utama)', () => {
  const l = ok(c('adminfak1@ulm.ac.id', 'penggunaList')).pengguna.map(x => x.email);
  assert.ok(l.includes('kaprodi@ulm.ac.id') && l.includes('wd1@ulm.ac.id') && l.includes('adminjur@ulm.ac.id'));
  assert.ok(!l.includes('prodi3@ulm.ac.id') && !l.includes('wd1f2@ulm.ac.id') && !l.includes(U) && !l.includes('wr1@ulm.ac.id') && !l.includes('ketualem@ulm.ac.id'));
});
t('admin fakultas F01 dapat menambah dosen di P02 tetapi tidak di P03 (F02)', () => {
  ok(c('adminfak1@ulm.ac.id', 'penggunaSave', PG('baru1@ulm.ac.id', 'PRODI_DOSEN', 'P02')));
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', PG('baru2@ulm.ac.id', 'PRODI_DOSEN', 'P03')), 'FORBIDDEN');
});
t('admin fakultas tidak dapat mengubah pengguna F02 maupun mengambil alih email yang sudah ada di luar lingkup', () => {
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', PG('prodi3@ulm.ac.id', 'PRODI_DOSEN', 'P02')), 'FORBIDDEN');
});
t('admin unit tidak dapat membuat/mengubah admin utama atau pengguna tingkat universitas', () => {
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', { email: 'x@ulm.ac.id', nama: 'x', peran_id: 'ADMIN_UTAMA' }), 'FORBIDDEN');
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', PG('x@ulm.ac.id', 'UNIV_WR1', 'UNIV')), 'FORBIDDEN');
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', Object.assign(PG(U, 'PRODI_DOSEN', 'P01'))), 'FORBIDDEN');
});
t('admin tidak dapat mengubah peran/unit/status akun sendiri (naik pangkat), tetapi boleh ganti nama', () => {
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', PG('adminfak1@ulm.ac.id', 'FAK_ADMIN', 'F02')), 'FORBIDDEN');
  kode(c('adminfak1@ulm.ac.id', 'penggunaSave', Object.assign(PG('adminfak1@ulm.ac.id', 'FAK_ADMIN', 'F01'), { aktif: false })), 'FORBIDDEN');
  ok(c('adminfak1@ulm.ac.id', 'penggunaSave', PG('adminfak1@ulm.ac.id', 'FAK_ADMIN', 'F01', 'Admin Fakultas Satu')));
});
t('admin prodi hanya mengelola prodinya; admin jurusan mencakup prodi di bawahnya', () => {
  kode(c('adminprodi@ulm.ac.id', 'penggunaSave', PG('n1@ulm.ac.id', 'PRODI_DOSEN', 'P02')), 'FORBIDDEN');
  ok(c('adminprodi@ulm.ac.id', 'penggunaSave', PG('n1@ulm.ac.id', 'PRODI_DOSEN', 'P01')));
  ok(c('adminjur@ulm.ac.id', 'penggunaSave', PG('n2@ulm.ac.id', 'PRODI_DOSEN', 'P02')));
  kode(c('adminjur@ulm.ac.id', 'penggunaSave', PG('n3@ulm.ac.id', 'FAK_DEKAN', 'F01')), 'FORBIDDEN');
});
t('admin universitas mengelola semuanya kecuali admin utama', () => {
  const l = ok(c('adminuniv@ulm.ac.id', 'penggunaList')).pengguna.map(x => x.email);
  assert.ok(l.includes('prodi3@ulm.ac.id') && l.includes('rektor@ulm.ac.id') && !l.includes(U));
  kode(c('adminuniv@ulm.ac.id', 'penggunaSave', { email: 'q@ulm.ac.id', nama: 'q', peran_id: 'ADMIN_UTAMA' }), 'FORBIDDEN');
});
t('hanya admin utama yang mengubah unit, peran, pemetaan, modul, penetapan', () => {
  ['unitSave', 'unitHapus', 'unitImpor', 'peranSave', 'peranHapus', 'pemetaanSave', 'modulSave', 'penetapanList', 'penetapanSave', 'penetapanHapus'].forEach(a =>
    kode(c('adminuniv@ulm.ac.id', a, { rows: [{}], unit_id: 'F01' }), 'FORBIDDEN'));
});
t('admin fakultas melihat daftar unit subpohon + rantai induk, bukan fakultas lain', () => {
  const ids = ok(c('adminfak1@ulm.ac.id', 'unitList')).unit.map(u => u.unit_id);
  assert.ok(ids.includes('F01') && ids.includes('UNIV') && ids.includes('P01') && !ids.includes('F02') && !ids.includes('P03') && !ids.includes('LEM01'));
});
t('admin utama tidak dapat menonaktifkan/menurunkan dirinya; admin utama lain dapat mengelola, lalu mengaktifkan kembali', () => {
  kode(c(U, 'penggunaSave', Object.assign(PG(U, 'ADMIN_UTAMA', ''), { aktif: false })), 'FORBIDDEN');
  ok(c(U, 'penggunaSave', { email: 'utama2@ulm.ac.id', nama: 'Utama 2', peran_id: 'ADMIN_UTAMA' }));
  ok(c('utama2@ulm.ac.id', 'penggunaSave', Object.assign(PG(U, 'ADMIN_UTAMA', ''), { aktif: false })));
  kode(c(U, 'me'), 'FORBIDDEN');
  ok(c('utama2@ulm.ac.id', 'penggunaSave', Object.assign(PG(U, 'ADMIN_UTAMA', ''), { aktif: true })));
  assert.strictEqual(ok(c(U, 'me')).adminUtama, true);
});

console.log('Menu modul, token, dan uji silang dengan backend AMI v1.18 (mode mauth)');
ok(c(U, 'modulSave', { modul: 'ami', nama: 'Audit Mutu Internal (AMI)', url: 'https://ami.contoh.ac.id/', aud: 'ami', peran_valid: 'admin,enumerator,enumerator_jur,enumerator_fak,enumerator_univ,koordinator,auditor,supervisor,kajur,wadek,warek,viewer', aktif: true }));
const A = makeEnv(AMI, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET }); A.ctx.setupSheets(); A.ctx.isiDataContoh();
const tokenAmi = e => ok(c(e, 'tokenModul', { modul: 'ami' })).token;
const ami = e => ok(A.call(tokenAmi(e), 'me'));
const TABEL = [
  ['kaprodi@ulm.ac.id', 'koordinator', 'P01', 'J01', 'F01'], ['mutuprodi@ulm.ac.id', 'enumerator', 'P01,P02', 'J01', 'F01'], ['kajur@ulm.ac.id', 'kajur', '', 'J01', 'F01'],
  ['sekjur@ulm.ac.id', 'viewer', '', 'J01', 'F01'], ['mutujur@ulm.ac.id', 'enumerator_jur', '', 'J01', 'F01'], ['wd1@ulm.ac.id', 'wadek', '', '', 'F01'],
  ['dekan@ulm.ac.id', 'viewer', '', '', 'F01'], ['mutufak@ulm.ac.id', 'enumerator_fak', '', '', 'F01'], ['ketualem@ulm.ac.id', 'supervisor', '', '', ''],
  ['sekalem@ulm.ac.id', 'supervisor', '', '', ''], ['wr1@ulm.ac.id', 'warek', '', '', ''], ['rektor@ulm.ac.id', 'viewer', '', '', ''],
  ['adminuniv@ulm.ac.id', 'enumerator_univ', '', '', ''], [U, 'admin', '', '', ''], ['wd1f2@ulm.ac.id', 'wadek', '', '', 'F02'], ['prodi3@ulm.ac.id', 'enumerator', 'P03', 'J02', 'F02']
];
TABEL.forEach(([e, peran, P, J, F]) => t('token ' + e + ' → AMI membaca peran ' + peran + ' dan lingkup ' + [P, J, F].join('|'), () => {
  const d = ami(e);
  assert.strictEqual(d.role, peran); assert.strictEqual(d.prodi_id, P); assert.strictEqual(d.jurusan_id, J); assert.strictEqual(d.fakultas_id, F);
  assert.strictEqual(d.email, e); assert.ok(d.izin && typeof d.izin === 'object');
}));
t('peran tanpa akses AMI (dosen, mahasiswa, tendik, admin unit) ditolak saat minta token', () => {
  ['dosen@ulm.ac.id', 'mhs@ulm.ac.id', 'tendik@ulm.ac.id', 'adminfak1@ulm.ac.id', 'adminprodi@ulm.ac.id'].forEach(e => {
    const r = kode(c(e, 'tokenModul', { modul: 'ami' }), 'FORBIDDEN'); assert.ok(/tidak memiliki akses/.test(r.message));
  });
});
t('menu modul (me): peran berhak melihat AMI beserta peran modulnya; yang tidak berhak tidak melihatnya', () => {
  const k = ok(c('kaprodi@ulm.ac.id', 'me')); assert.deepStrictEqual(k.modul.map(m => [m.modul, m.peran_modul]), [['ami', 'koordinator']]);
  assert.strictEqual(k.peran_nama, 'Koordinator Program Studi');
  assert.deepStrictEqual(ok(c('dosen@ulm.ac.id', 'me')).modul, []);
});
t('lingkup AMI dipakai nyata: enumerator P01 dapat membaca prodi sendiri, token menyempit sesuai klaim (uji dashboard)', () => {
  const r = A.call(tokenAmi('mutuprodi@ulm.ac.id'), 'dashboard', { tahun: 2025 });
  assert.strictEqual(r.ok, true, r.message);
});
t('token: audience khusus modul, kedaluwarsa sesuai TTL (60 menit bawaan), tanda tangan bergantung kunci modul', () => {
  const tkn = tokenAmi('kaprodi@ulm.ac.id'), cl = JSON.parse(Buffer.from(tkn.split('.')[0], 'base64url').toString());
  assert.strictEqual(cl.aud, 'ami'); assert.strictEqual(cl.exp - cl.iat, 3600); assert.strictEqual(cl.sub, 'kaprodi@ulm.ac.id');
  const A2 = makeEnv(AMI, { AUTH_MODE: 'mauth', MAUTH_SECRET: 'kunci-lain-yang-berbeda-9876543210' }); A2.ctx.setupSheets();
  kode(A2.call(tkn, 'me'), 'UNAUTH');
  const A3 = makeEnv(AMI, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_AUD: 'simpeg' }); A3.ctx.setupSheets();
  kode(A3.call(tkn, 'me'), 'UNAUTH');
});
t('MAUTH_TTL_MENIT mengatur masa berlaku (dibatasi 5–480 menit); nilai buruk kembali 60', () => {
  const ttl = v => { const E = makeEnv(BE, { MAUTH_SECRET: SECRET, MAUTH_TTL_MENIT: v }); E.ctx.setup(); E.call('tok:x', 'info');
    E.ss.getSheetByName('Pengguna').rows.push(['kp@ulm.ac.id', 'K', 'ADMIN_UTAMA', '', 'TRUE', '', '', '']);
    const d = ok(E.call('tok:kp@ulm.ac.id', 'tokenModul', { modul: 'ami' })); const cl = JSON.parse(Buffer.from(d.token.split('.')[0], 'base64url').toString()); return cl.exp - cl.iat; };
  assert.strictEqual(ttl('15'), 900); assert.strictEqual(ttl('2'), 3600); assert.strictEqual(ttl('99999'), 28800); assert.strictEqual(ttl('abc'), 3600);
});
t('kunci per modul (MAUTH_SECRET_AMI) mengalahkan kunci umum; tanpa kunci → SERVER', () => {
  const E = makeEnv(BE, { MAUTH_SECRET_AMI: 'kunci-khusus-ami-0123456789' }); E.ctx.setup(); E.ss.getSheetByName('Pengguna').rows.push(['kp@ulm.ac.id', 'K', 'ADMIN_UTAMA', '', 'TRUE', '', '', '']);
  const d = ok(E.call('tok:kp@ulm.ac.id', 'tokenModul', { modul: 'ami' }));
  const AA = makeEnv(AMI, { AUTH_MODE: 'mauth', MAUTH_SECRET: 'kunci-khusus-ami-0123456789' }); AA.ctx.setupSheets(); AA.ctx.isiDataContoh();
  ok(AA.call(d.token, 'me'));
  const E2 = makeEnv(BE, {}); E2.ctx.setup(); E2.ss.getSheetByName('Pengguna').rows.push(['kp@ulm.ac.id', 'K', 'ADMIN_UTAMA', '', 'TRUE', '', '', '']);
  const r = kode(E2.call('tok:kp@ulm.ac.id', 'tokenModul', { modul: 'ami' }), 'SERVER'); assert.ok(/MAUTH_SECRET/.test(r.message));
});
t('modul tidak dikenal → NOT_FOUND; modul nonaktif → tidak muncul di menu dan token ditolak', () => {
  kode(c('kaprodi@ulm.ac.id', 'tokenModul', { modul: 'ngawur' }), 'NOT_FOUND');
  ok(c(U, 'modulSave', { modul: 'ami', nama: 'Audit Mutu Internal (AMI)', url: 'https://ami.contoh.ac.id/', aud: 'ami', peran_valid: 'admin,enumerator,enumerator_jur,enumerator_fak,enumerator_univ,koordinator,auditor,supervisor,kajur,wadek,warek,viewer', aktif: false }));
  assert.deepStrictEqual(ok(c('kaprodi@ulm.ac.id', 'me')).modul, []); kode(c('kaprodi@ulm.ac.id', 'tokenModul', { modul: 'ami' }), 'FORBIDDEN');
  ok(c(U, 'modulSave', { modul: 'ami', nama: 'Audit Mutu Internal (AMI)', url: 'https://ami.contoh.ac.id/', aud: 'ami', peran_valid: 'admin,enumerator,enumerator_jur,enumerator_fak,enumerator_univ,koordinator,auditor,supervisor,kajur,wadek,warek,viewer', aktif: true }));
});
t('modulSave: id/URL tidak valid ditolak', () => { kode(c(U, 'modulSave', { modul: 'Ada Spasi', nama: 'x' }), 'BAD_REQUEST'); kode(c(U, 'modulSave', { modul: 'abc', nama: 'x', url: 'javascript:alert(1)' }), 'BAD_REQUEST'); });

console.log('Pemetaan dan penetapan khusus');
t('ubah pemetaan: Dosen → auditor berlaku pada token berikutnya; nilai tak dikenal modul ditolak', () => {
  kode(c(U, 'pemetaanSave', { peran_id: 'PRODI_DOSEN', modul: 'ami', peran_modul: 'dewa' }), 'BAD_REQUEST');
  kode(c(U, 'pemetaanSave', { peran_id: 'NGAWUR', modul: 'ami', peran_modul: 'viewer' }), 'BAD_REQUEST');
  ok(c(U, 'pemetaanSave', { peran_id: 'PRODI_DOSEN', modul: 'ami', peran_modul: 'auditor' }));
  assert.strictEqual(ami('dosen@ulm.ac.id').role, 'auditor');
  ok(c(U, 'pemetaanSave', { peran_id: 'PRODI_DOSEN', modul: 'ami', peran_modul: '' }));
  kode(c('dosen@ulm.ac.id', 'tokenModul', { modul: 'ami' }), 'FORBIDDEN');
});
t('penetapan khusus: dosen tertentu jadi auditor dengan lingkup sendiri; nonaktif/hapus mengembalikan', () => {
  kode(c(U, 'penetapanSave', { email: 'tidakada@ulm.ac.id', modul: 'ami', peran_modul: 'auditor' }), 'BAD_REQUEST');
  ok(c(U, 'penetapanSave', { email: 'dosen@ulm.ac.id', modul: 'ami', peran_modul: 'auditor', lingkup_prodi: 'P02,P03' }));
  const d = ami('dosen@ulm.ac.id'); assert.strictEqual(d.role, 'auditor'); assert.strictEqual(d.prodi_id, 'P02,P03');
  assert.strictEqual(ok(c(U, 'previewAkses', { email: 'dosen@ulm.ac.id' })).akses[0].sumber, 'penetapan');
  ok(c(U, 'penetapanSave', { email: 'dosen@ulm.ac.id', modul: 'ami', peran_modul: 'auditor', lingkup_prodi: 'P02', aktif: false }));
  kode(c('dosen@ulm.ac.id', 'tokenModul', { modul: 'ami' }), 'FORBIDDEN');
  ok(c(U, 'penetapanHapus', { email: 'dosen@ulm.ac.id', modul: 'ami' })); kode(c(U, 'penetapanHapus', { email: 'dosen@ulm.ac.id', modul: 'ami' }), 'NOT_FOUND');
});
t('penetapan kosong = blokir akses walau pemetaan memberi akses', () => {
  ok(c(U, 'penetapanSave', { email: 'kaprodi@ulm.ac.id', modul: 'ami', peran_modul: '' }));
  kode(c('kaprodi@ulm.ac.id', 'tokenModul', { modul: 'ami' }), 'FORBIDDEN');
  ok(c(U, 'penetapanHapus', { email: 'kaprodi@ulm.ac.id', modul: 'ami' })); ami('kaprodi@ulm.ac.id');
});
t('peran khusus baru: tambah, pakai, tidak bisa dihapus saat dipakai; ADMIN_UTAMA terlindungi', () => {
  ok(c(U, 'peranSave', { peran_id: 'prodi_gpm', nama: 'Gugus Penjaminan Mutu', tingkat: 'PRODI', admin: false }));
  ok(c(U, 'penggunaSave', PG('gpm@ulm.ac.id', 'PRODI_GPM', 'P01')));
  kode(c(U, 'peranHapus', { peran_id: 'PRODI_GPM' }), 'BAD_REQUEST');
  kode(c(U, 'peranSave', { peran_id: 'PRODI_GPM', nama: 'x', tingkat: 'JUR', admin: false }), 'BAD_REQUEST');
  kode(c(U, 'peranHapus', { peran_id: 'ADMIN_UTAMA' }), 'BAD_REQUEST');
  kode(c(U, 'peranSave', { peran_id: 'ADMIN_UTAMA', nama: 'x', tingkat: 'PRODI', admin: false }), 'BAD_REQUEST');
  ok(c(U, 'penggunaSave', Object.assign(PG('gpm@ulm.ac.id', 'PRODI_GPM', 'P01'), { aktif: false })));
  assert.ok(ok(c(U, 'peranList')).peran.find(p => p.peran_id === 'PRODI_GPM').jumlah === 1);
});

console.log('Pratinjau akses');
t('pratinjau berdasarkan email: peran modul, lingkup, alasan bila tanpa akses', () => {
  const k = ok(c(U, 'previewAkses', { email: 'kajur@ulm.ac.id' })).akses[0];
  assert.strictEqual(k.peran_modul, 'kajur'); assert.strictEqual(k.lingkup.jurusan_id, 'J01'); assert.strictEqual(k.lingkup.fakultas_id, 'F01');
  const d = ok(c(U, 'previewAkses', { email: 'mhs@ulm.ac.id' })).akses[0]; assert.strictEqual(d.peran_modul, ''); assert.ok(d.alasan.length > 5);
});
t('pratinjau andaikan (peran + unit) tanpa pengguna nyata', () => {
  const a = ok(c(U, 'previewAkses', { peran_id: 'FAK_WD2', unit_id: 'F02' })).akses[0];
  assert.strictEqual(a.peran_modul, 'wadek'); assert.strictEqual(a.lingkup.fakultas_id, 'F02');
  kode(c(U, 'previewAkses', { peran_id: 'FAK_WD2', unit_id: '' }), 'BAD_REQUEST');
});
t('pratinjau oleh admin unit dibatasi lingkupnya', () => {
  ok(c('adminfak1@ulm.ac.id', 'previewAkses', { email: 'kajur@ulm.ac.id' }));
  kode(c('adminfak1@ulm.ac.id', 'previewAkses', { email: 'prodi3@ulm.ac.id' }), 'FORBIDDEN');
  kode(c('adminfak1@ulm.ac.id', 'previewAkses', { email: U }), 'FORBIDDEN');
  kode(c('adminfak1@ulm.ac.id', 'previewAkses', { peran_id: 'FAK_WD2', unit_id: 'F02' }), 'FORBIDDEN');
  kode(c('dosen@ulm.ac.id', 'previewAkses', { email: 'dosen@ulm.ac.id' }), 'FORBIDDEN');
});

console.log('Log');
t('log mencatat perubahan; admin utama melihat semua, admin unit hanya lingkupnya', () => {
  const a = ok(c(U, 'logList', { limit: 1000 })).log;
  assert.ok(a.some(x => x.aksi === 'pengguna.baru') && a.some(x => x.aksi === 'unit.baru') && a.some(x => x.aksi === 'pemetaan') && a.some(x => x.aksi === 'token') && a.some(x => x.aksi === 'penetapan'));
  const b = ok(c('adminfak1@ulm.ac.id', 'logList', { limit: 1000 })).log;
  assert.ok(b.length > 0 && b.length < a.length);
  assert.ok(b.every(x => x.aktor === 'adminfak1@ulm.ac.id' || ['F01', 'J01', 'P01', 'P02'].includes(x.unit)), JSON.stringify(b.filter(x => !(x.aktor === 'adminfak1@ulm.ac.id' || ['F01', 'J01', 'P01', 'P02'].includes(x.unit)))[0]));
  assert.ok(!b.some(x => x.unit === 'P03'));
  assert.strictEqual(ok(c(U, 'logList', { aksi: 'unit', limit: 5 })).log.every(x => x.aksi.startsWith('unit')), true);
});
t('log terbaru di atas dan batas jumlah dihormati', () => { const l = ok(c(U, 'logList', { limit: 3 })).log; assert.strictEqual(l.length, 3); assert.ok(l[0].waktu >= l[2].waktu); });

console.log('\nLULUS ' + pass + '  GAGAL ' + fail);
process.exit(fail ? 1 : 0);
