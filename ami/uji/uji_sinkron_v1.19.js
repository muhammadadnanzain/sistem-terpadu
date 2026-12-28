process.env.MOCK_AUD = '436540061691-7kmrc1l897odv6v2tsti1772l5tm8q9a.apps.googleusercontent.com';
const assert = require('assert'), crypto = require('crypto');
const makeEnv = require('/home/claude/ami_test/gas_mock_v1.19.js');
console.error = () => {};
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  GAGAL ' + name + '\n       ' + String(e.message || e).split('\n')[0]); } }
const ok = r => { assert.strictEqual(r.ok, true, r.message || JSON.stringify(r)); return r.data; };
const kode = (r, k) => { assert.strictEqual(r.ok, false, 'seharusnya gagal'); assert.strictEqual(r.error, k, r.message); return r; };
const SECRET = 'kunci-rahasia-uji-0123456789';
const BE_M = '/home/claude/sistem-terpadu/backend/mauth_v1.1', BE_A = '/home/claude/sistem-terpadu/backend/ami_v1.19';
const MURL = 'https://script.google.com/macros/s/AKfycbyUJIMAUTH/exec';

const M = makeEnv(BE_M, { ADMIN_UTAMA_EMAIL: 'utama@ulm.ac.id', MAUTH_SECRET: SECRET });
M.ctx.setup();
const U = 'utama@ulm.ac.id', mc = (a, p) => M.call('tok:' + U, a, p);
let hookCount = 0;
const hook = (url, opts) => { hookCount++; assert.strictEqual(opts.method, 'post'); const out = M.ctx.doPost({ postData: { contents: opts.payload } }).getContent(); return { getResponseCode: () => 200, getContentText: () => out }; };
const A = makeEnv(BE_A, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_URL: MURL }, hook);
A.ctx.setupSheets(); A.ctx.isiDataContoh();
const buatAmi = (peran, prodi) => { const now = Math.floor(Date.now() / 1000); const p = Buffer.from(JSON.stringify({ sub: 'x@ulm.ac.id', nama: 'X', aud: 'ami', iat: now, exp: now + 3600, peran, prodi_id: prodi || '', jurusan_id: '', fakultas_id: '' })).toString('base64url'); return p + '.' + crypto.createHmac('sha256', SECRET).update(p).digest('base64url'); };
const ADM = buatAmi('admin');
const sinkron = (p, tk) => A.call(tk === undefined ? ADM : tk, 'unitSinkron', p || {});
const svc = (klaim, secret, ubah) => { const now = Math.floor(Date.now() / 1000); const c = Object.assign({ iss: 'ami', aud: 'mauth-sync', iat: now, exp: now + 120 }, klaim); let p = Buffer.from(JSON.stringify(c)).toString('base64url'); const sig = crypto.createHmac('sha256', secret || SECRET).update(p).digest('base64url'); if (ubah) p = ubah(p); return p + '.' + sig; };
const aksiM = (servis) => JSON.parse(M.raw('', 'unitSinkron', { servis }));

console.log('M-AUTH v1.1: aksi unitSinkron (token layanan)');
M.call('tok:' + U, 'unitImpor', { rows: [
  { unit_id: 'F01', tingkat: 'FAK', nama: 'Fakultas Perikanan dan Ilmu Kelautan', induk_id: 'UNIV' },
  { unit_id: 'J01', tingkat: 'JUR', nama: 'Jurusan Sosial Ekonomi Perikanan', induk_id: 'F01' },
  { unit_id: 'P01', tingkat: 'PRODI', nama: 'S-1 Sosial Ekonomi Perikanan', induk_id: 'J01' }
] });
t('doGet melaporkan versi 1.1', () => assert.strictEqual(JSON.parse(M.ctx.doGet().getContent()).version, '1.1'));
t('token layanan sah → daftar unit (UNIV, FAK, JUR, PRODI) dan tercatat di Log', () => {
  const r = aksiM(svc()); const d = ok(r);
  assert.ok(d.unit.some(u => u.unit_id === 'P01' && u.tingkat === 'PRODI' && u.induk_id === 'J01' && u.aktif === true));
  assert.ok(d.unit.some(u => u.tingkat === 'UNIV'));
  assert.ok(M.ss.getSheetByName('Log').rows.some(r => r.includes('unit.sinkron')));
});
t('tanpa servis / token rusak → UNAUTH', () => { kode(aksiM(''), 'UNAUTH'); kode(aksiM('abc'), 'UNAUTH'); kode(aksiM('a.b.c'), 'UNAUTH'); });
t('tanda tangan salah (kunci lain) → UNAUTH', () => kode(aksiM(svc({}, 'kunci-lain-yang-panjang-sekali')), 'UNAUTH'));
t('payload dirusak setelah ditandatangani → UNAUTH', () => kode(aksiM(svc({}, null, p => Buffer.from(JSON.stringify({ iss: 'ami', aud: 'mauth-sync', iat: 1, exp: 9999999999 })).toString('base64url'))), 'UNAUTH'));
t('aud salah (token modul biasa dipakai sebagai token layanan) → UNAUTH', () => kode(aksiM(svc({ aud: 'ami' })), 'UNAUTH'));
t('kedaluwarsa → UNAUTH', () => { const n = Math.floor(Date.now() / 1000); kode(aksiM(svc({ iat: n - 600, exp: n - 300 })), 'UNAUTH'); });
t('umur token lebih dari 5 menit → UNAUTH', () => { const n = Math.floor(Date.now() / 1000); kode(aksiM(svc({ iat: n, exp: n + 3600 })), 'UNAUTH'); });
t('iss modul tidak terdaftar → UNAUTH (kunci tidak cocok) atau FORBIDDEN', () => { const r = aksiM(svc({ iss: 'simpeg' })); assert.strictEqual(r.ok, false); });
t('modul ami dinonaktifkan di M-AUTH → FORBIDDEN', () => {
  const m0 = ok(mc('modulList')).modul.find(x => x.modul === 'ami');
  ok(mc('modulSave', Object.assign({}, m0, { aktif: false })));
  kode(aksiM(svc()), 'FORBIDDEN');
  ok(mc('modulSave', Object.assign({}, m0, { aktif: true })));
  ok(aksiM(svc()));
});
t('aksi lain tetap butuh login Google (tanpa token → UNAUTH)', () => kode(JSON.parse(M.raw('', 'unitList')), 'UNAUTH'));

console.log('AMI v1.19: pratinjau');
const th = new Date().getFullYear();
const snapIsian = JSON.stringify(A.ss.getSheetByName('Isian').rows);
let pv;
t('doGet melaporkan versi 1.19', () => assert.strictEqual(JSON.parse(A.ctx.doGet().getContent()).version, '1.19'));
t('pratinjau: 3 unit diubah namanya; unit contoh lain dilaporkan "tidak ada di portal"; tidak menulis apa pun', () => {
  const sebelum = JSON.stringify(['Fakultas', 'Jurusan', 'Prodi'].map(n => A.ss.getSheetByName(n).rows));
  pv = ok(sinkron());
  assert.strictEqual(pv.terapkan, false);
  assert.deepStrictEqual(pv.ringkas.fakultas, { baru: 0, ubah: 1 }); assert.deepStrictEqual(pv.ringkas.jurusan, { baru: 0, ubah: 1 }); assert.deepStrictEqual(pv.ringkas.prodi, { baru: 0, ubah: 1 });
  assert.ok(pv.hanya_di_ami.some(x => x.jenis === 'prodi' && x.id === 'P02' && x.alasan === 'tidak ada di portal'));
  assert.ok(pv.hanya_di_ami.some(x => x.jenis === 'fakultas' && x.id === 'F02'));
  assert.strictEqual(JSON.stringify(['Fakultas', 'Jurusan', 'Prodi'].map(n => A.ss.getSheetByName(n).rows)), sebelum);
});

console.log('AMI v1.19: terapkan');
t('terapkan: nama diperbarui, jenjang dan kategori prodi tetap, data isian tidak tersentuh', () => {
  const prodiAwal = A.ss.getSheetByName('Prodi').rows.find(r => r[0] === 'P01');
  const r = ok(sinkron({ terapkan: true }));
  assert.strictEqual(r.terapkan, true);
  const p = A.ss.getSheetByName('Prodi').rows.find(x => x[0] === 'P01');
  assert.strictEqual(p[1], 'S-1 Sosial Ekonomi Perikanan'); assert.strictEqual(p[2], prodiAwal[2]); assert.strictEqual(p[5], prodiAwal[5]);
  assert.strictEqual(A.ss.getSheetByName('Fakultas').rows.find(x => x[0] === 'F01')[1], 'Fakultas Perikanan dan Ilmu Kelautan');
  assert.strictEqual(A.ss.getSheetByName('Jurusan').rows.find(x => x[0] === 'J01')[1], 'Jurusan Sosial Ekonomi Perikanan');
  assert.strictEqual(JSON.stringify(A.ss.getSheetByName('Isian').rows), snapIsian);
  assert.ok(A.ss.getSheetByName('Log').rows.some(x => x.includes('UNIT_SINKRON')));
});
t('tidak ada yang dihapus: unit contoh lain masih ada', () => { ['P02', 'P03', 'P04', 'P05'].forEach(id => assert.ok(A.ss.getSheetByName('Prodi').rows.some(r => r[0] === id), id)); assert.ok(A.ss.getSheetByName('Fakultas').rows.some(r => r[0] === 'F02')); });
t('idempoten: sinkron ulang → tidak ada perubahan (3 sama)', () => { const r = ok(sinkron({ terapkan: true })); assert.strictEqual(r.ringkas.fakultas.ubah + r.ringkas.jurusan.ubah + r.ringkas.prodi.ubah + r.ringkas.fakultas.baru + r.ringkas.jurusan.baru + r.ringkas.prodi.baru, 0); assert.strictEqual(r.ringkas.sama, 3); });
t('pengguna dan dashboard tetap berjalan setelah sinkron (nama baru tampil)', () => {
  const d = ok(A.call(ADM, 'dashboard', { tahun: th })); assert.ok(JSON.stringify(d).includes('Sosial Ekonomi Perikanan'));
});

console.log('AMI v1.19: unit baru, pindah induk, kasus salah');
ok(mc('unitImpor', { rows: [
  { unit_id: 'F03', tingkat: 'FAK', nama: 'Fakultas Baru', induk_id: 'UNIV' },
  { unit_id: 'J05', tingkat: 'JUR', nama: 'Jurusan Baru', induk_id: 'F03' },
  { unit_id: 'P10', tingkat: 'PRODI', nama: 'S-2 Magister Baru', induk_id: 'J05' },
  { unit_id: 'P11', tingkat: 'PRODI', nama: 'Magister Hukum', induk_id: 'J05' },
  { unit_id: 'P12', tingkat: 'PRODI', nama: 'Tanpa Jenjang', induk_id: 'J05' },
  { unit_id: 'P13', tingkat: 'PRODI', nama: 'D-3 Akuntansi', induk_id: 'J05' },
  { unit_id: 'ID.TITIK', tingkat: 'PRODI', nama: 'S1 ID titik', induk_id: 'J05' },
  { unit_id: 'P14', tingkat: 'PRODI', nama: '=Rumus', induk_id: 'J05' },
  { unit_id: 'LEM01', tingkat: 'LEMBAGA', nama: 'LPPM', induk_id: 'UNIV' }
] }));
t('unit baru dibuat: fakultas, jurusan, prodi dengan jenjang dari nama', () => {
  const r = ok(sinkron({ terapkan: true }));
  assert.strictEqual(r.ringkas.fakultas.baru, 1); assert.strictEqual(r.ringkas.jurusan.baru, 1); assert.strictEqual(r.ringkas.prodi.baru, 3);
  const P = id => A.ss.getSheetByName('Prodi').rows.find(x => x[0] === id);
  assert.strictEqual(P('P10')[2], 'S2'); assert.strictEqual(P('P11')[2], 'S2'); assert.strictEqual(P('P13')[2], 'D3');
  assert.strictEqual(P('P10')[3], 'J05'); assert.strictEqual(P('P10')[4], 'F03');
});
t('dilewati dengan alasan: tanpa jenjang, ID tidak sesuai aturan AMI, nama diawali "="; LEMBAGA diabaikan', () => {
  const r = ok(sinkron()); const L = id => r.lewati.find(x => x.id === id);
  // pratinjau kedua: unit baru sudah dibuat, yang dilewati tetap dilaporkan
  assert.ok(/Jenjang tidak terbaca/.test(L('P12').alasan)); assert.ok(/ID tidak cocok/.test(L('ID.TITIK').alasan)); assert.ok(L('P14'));
  assert.ok(!r.lewati.some(x => x.id === 'LEM01'));
  assert.ok(!A.ss.getSheetByName('Prodi').rows.some(x => x[0] === 'P12' || x[0] === 'P14'));
});
t('pindah jurusan ke fakultas lain: fakultas_id jurusan dan prodi di bawahnya ikut berubah', () => {
  ok(mc('unitSave', { unit_id: 'J05', tingkat: 'JUR', nama: 'Jurusan Baru', induk_id: 'F01' }));
  const pr = ok(sinkron()); assert.ok(pr.rincian.some(x => x.id === 'J05' && /pindah fakultas/.test(x.catatan)));
  ok(sinkron({ terapkan: true }));
  assert.strictEqual(A.ss.getSheetByName('Jurusan').rows.find(x => x[0] === 'J05')[2], 'F01');
  assert.strictEqual(A.ss.getSheetByName('Prodi').rows.find(x => x[0] === 'P10')[4], 'F01');
});
t('unit nonaktif di portal tidak dibuat dan dilaporkan "nonaktif di portal" bila ada di AMI; tidak dihapus', () => {
  ok(mc('unitSave', { unit_id: 'P13', tingkat: 'PRODI', nama: 'D-3 Akuntansi', induk_id: 'J05', aktif: false }));
  const r = ok(sinkron({ terapkan: true }));
  assert.ok(r.hanya_di_ami.some(x => x.id === 'P13' && x.alasan === 'nonaktif di portal'));
  assert.ok(A.ss.getSheetByName('Prodi').rows.some(x => x[0] === 'P13'));
});
t('induk nonaktif: anak dilewati dengan alasan, dan tidak dibuat', () => {
  ok(mc('unitSave', { unit_id: 'F04', tingkat: 'FAK', nama: 'Fakultas Nonaktif', induk_id: 'UNIV', aktif: false }));
  ok(mc('unitSave', { unit_id: 'J06', tingkat: 'JUR', nama: 'Jurusan Anak', induk_id: 'F04' }));
  ok(mc('unitSave', { unit_id: 'P30', tingkat: 'PRODI', nama: 'S1 Cucu', induk_id: 'J06' }));
  const r = ok(sinkron({ terapkan: true }));
  assert.ok(/Induk \(fakultas\) F04/.test(r.lewati.find(x => x.id === 'J06').alasan)); assert.ok(/Induk \(jurusan\) J06/.test(r.lewati.find(x => x.id === 'P30').alasan));
  assert.ok(!A.ss.getSheetByName('Jurusan').rows.some(x => x[0] === 'J06') && !A.ss.getSheetByName('Fakultas').rows.some(x => x[0] === 'F04'));
});
t('ID berbeda huruf besar/kecil dengan AMI dilewati', () => {
  ok(A.call(ADM, 'masterSave', { jenis: 'prodi', id: 'P20', nama: 'Prodi AMI', jenjang: 'S1', fakultas_id: 'F01', jurusan_id: 'J01', kategori: '' }));
  ok(mc('unitSave', { unit_id: 'p20', tingkat: 'PRODI', nama: 'Prodi Portal', induk_id: 'J01' }));
  const r = ok(sinkron()); assert.ok(r.lewati.some(x => x.id === 'p20' && /huruf besar\/kecil/.test(x.alasan)));
});

console.log('AMI v1.19: keamanan dan konfigurasi');
t('peran non-admin (kajur, enumerator) → FORBIDDEN', () => { kode(sinkron({}, buatAmi('kajur')), 'FORBIDDEN'); kode(sinkron({}, buatAmi('enumerator', 'P01')), 'FORBIDDEN'); });
t('tanpa token → UNAUTH', () => kode(sinkron({}, ''), 'UNAUTH'));
t('terapkan harus bernilai true persis; "true" string hanya pratinjau', () => { const r = ok(sinkron({ terapkan: 'true' })); assert.strictEqual(r.terapkan, false); });
t('MAUTH_URL kosong atau bukan alamat Apps Script → SERVER dengan petunjuk', () => {
  const A2 = makeEnv(BE_A, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET }, hook); A2.ctx.setupSheets(); A2.ctx.isiDataContoh();
  kode(A2.call(ADM, 'unitSinkron', {}), 'SERVER');
  A2.props.MAUTH_URL = 'https://contoh.com/exec'; const r = A2.call(ADM, 'unitSinkron', {}); kode(r, 'SERVER'); assert.ok(/MAUTH_URL/.test(r.message));
  A2.props.MAUTH_URL = 'https://script.google.com/a/macros/ulm.ac.id/s/AKfycbyABC/exec'; ok(A2.call(ADM, 'unitSinkron', {}));
  A2.props.MAUTH_URL = 'https://script.google.com/a/ulm.ac.id/macros/s/AKfycbyABC/exec'; ok(A2.call(ADM, 'unitSinkron', {}));
});
t('MAUTH_SECRET AMI berbeda → pesan menyebut MAUTH_SECRET', () => {
  // token pengguna dibuat dengan SECRET; AMI memakai kunci lain hanya untuk token layanan: ubah props setelah token diverifikasi tidak mungkin, jadi uji lewat M-AUTH yang memakai kunci lain
  const M2 = makeEnv(BE_M, { ADMIN_UTAMA_EMAIL: 'utama@ulm.ac.id', MAUTH_SECRET: 'kunci-M-AUTH-berbeda-sekali-0987' }); M2.ctx.setup();
  const A2 = makeEnv(BE_A, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_URL: MURL }, (u, o) => ({ getResponseCode: () => 200, getContentText: () => M2.ctx.doPost({ postData: { contents: o.payload } }).getContent() }));
  A2.ctx.setupSheets(); A2.ctx.isiDataContoh();
  const r = A2.call(ADM, 'unitSinkron', {}); kode(r, 'SERVER'); assert.ok(/MAUTH_SECRET/.test(r.message), r.message);
});
t('mode google: sinkronisasi ditolak (BAD_REQUEST)', () => {
  const G = makeEnv(BE_A, { MAUTH_URL: MURL, MAUTH_SECRET: SECRET }, hook); G.ctx.setupSheets(); G.ctx.isiDataContoh();
  kode(G.call('tok:admin@contoh.ac.id', 'unitSinkron', {}), 'BAD_REQUEST');
});
t('M-AUTH tidak bisa dihubungi / jawaban bukan JSON → SERVER, tanpa bocor rahasia', () => {
  const A2 = makeEnv(BE_A, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_URL: MURL }, () => ({ getResponseCode: () => 500, getContentText: () => '<html>galat</html>' }));
  A2.ctx.setupSheets(); A2.ctx.isiDataContoh();
  const r = A2.call(ADM, 'unitSinkron', {}); kode(r, 'SERVER'); assert.ok(!JSON.stringify(r).includes(SECRET));
  const A3 = makeEnv(BE_A, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_URL: MURL }, () => { throw new Error('jaringan putus'); });
  A3.ctx.setupSheets(); A3.ctx.isiDataContoh(); kode(A3.call(ADM, 'unitSinkron', {}), 'SERVER');
});
t('token layanan yang dikirim AMI berumur ≤ 2 menit dan memuat iss/aud yang benar', () => {
  let tangkap; const A2 = makeEnv(BE_A, { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_URL: MURL }, (u, o) => { tangkap = JSON.parse(o.payload); return hook(u, o); });
  A2.ctx.setupSheets(); A2.ctx.isiDataContoh(); ok(A2.call(ADM, 'unitSinkron', {}));
  const c = JSON.parse(Buffer.from(tangkap.servis.split('.')[0], 'base64url').toString());
  assert.strictEqual(c.iss, 'ami'); assert.strictEqual(c.aud, 'mauth-sync'); assert.ok(c.exp - c.iat <= 120);
});

console.log('\n' + pass + ' lulus, ' + fail + ' gagal'); process.exit(fail ? 1 : 0);
