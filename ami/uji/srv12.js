// Server uji lokal M-AUTH: backend tiruan (GAS mock) + file statis. Port 8770.
const http = require('http'), fs = require('fs'), path = require('path');
const makeEnv = require('/home/claude/ami_test/gas_mock_v1.19.js');
const SECRET = 'kunci-rahasia-uji-0123456789', PORT = Number(process.env.PORT || 8770);
const env = makeEnv('/home/claude/sistem-terpadu/backend/mauth_v1.2', { ADMIN_UTAMA_EMAIL: 'utama@ulm.ac.id', MAUTH_SECRET: SECRET });
env.ctx.setup();
const c = (e, a, p) => env.call('tok:' + e, a, p);
c('utama@ulm.ac.id', 'unitImpor', { rows: [
  { unit_id: 'F01', tingkat: 'FAK', nama: 'Fakultas Perikanan', induk_id: 'UNIV' }, { unit_id: 'J01', tingkat: 'JUR', nama: 'Jurusan Sosial Ekonomi', induk_id: 'F01' },
  { unit_id: 'P01', tingkat: 'PRODI', nama: 'S-1 Sosial Ekonomi Perikanan', induk_id: 'J01' }, { unit_id: 'P02', tingkat: 'PRODI', nama: 'S-2 Ekonomi Pertanian', induk_id: 'J01' },
  { unit_id: 'F02', tingkat: 'FAK', nama: 'Fakultas Lain', induk_id: 'UNIV' }, { unit_id: 'LEM01', tingkat: 'LEMBAGA', nama: 'Lembaga Penjaminan Mutu', induk_id: 'UNIV' } ] });
c('utama@ulm.ac.id', 'modulSave', { modul: 'ami', nama: 'Audit Mutu Internal (AMI)', url: 'http://localhost:8771/', aud: 'ami', peran_valid: 'admin,enumerator,enumerator_jur,enumerator_fak,enumerator_univ,koordinator,auditor,supervisor,kajur,wadek,warek,viewer', aktif: true });
c('utama@ulm.ac.id', 'penggunaImpor', { rows: [
  { email: 'adminfak@ulm.ac.id', nama: 'Admin Fakultas', peran_id: 'FAK_ADMIN', unit_id: 'F01' }, { email: 'kaprodi@ulm.ac.id', nama: 'Dr. Kaprodi', peran_id: 'PRODI_KOORDINATOR', unit_id: 'P01' },
  { email: 'mutu@ulm.ac.id', nama: 'Mutu Prodi', peran_id: 'PRODI_MUTU', unit_id: 'P01' }, { email: 'dosen@ulm.ac.id', nama: 'Dosen Biasa', peran_id: 'PRODI_DOSEN', unit_id: 'P02' },
  { email: 'kajur@ulm.ac.id', nama: 'Ketua Jurusan', peran_id: 'JUR_KETUA', unit_id: 'J01' }, { email: 'adminuniv@ulm.ac.id', nama: 'Admin Universitas', peran_id: 'UNIV_ADMIN', unit_id: 'UNIV' }, { email: 'adminjur@ulm.ac.id', nama: 'Admin Jurusan', peran_id: 'JUR_ADMIN', unit_id: 'J01' }, { email: 'adminprodi@ulm.ac.id', nama: 'Admin Prodi', peran_id: 'PRODI_ADMIN', unit_id: 'P01' }, { email: 'asing@ulm.ac.id', nama: 'Fak Lain', peran_id: 'FAK_DEKAN', unit_id: 'F02' } ] });

const SECRET2 = SECRET;
const aEnv = makeEnv('/home/claude/sistem-terpadu/backend/ami_v1.19', { AUTH_MODE: 'mauth', MAUTH_SECRET: SECRET, MAUTH_URL: 'https://script.google.com/macros/s/TEST/exec' }, (u, o) => ({ getResponseCode: () => 200, getContentText: () => env.ctx.doPost({ postData: { contents: o.payload } }).getContent() }));
aEnv.ctx.setupSheets(); aEnv.ctx.isiDataContoh();
const fault = { m: 'none', a: 'none' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const ROOT = '/home/claude/sistem-terpadu';
function handle(target, e, req, res) {
  let b = ''; req.on('data', x => b += x);
  req.on('end', () => {
    const f = fault[target], p = JSON.parse(b || '{}');
    const go = () => {
      if (f === '500') { res.statusCode = 500; return res.end('boom'); }
      if (f === 'bad') { res.setHeader('Content-Type', 'text/html'); return res.end('<html>galat</html>'); }
      res.setHeader('Content-Type', 'application/json'); res.end(e.raw(p.token, p.action, p));
    };
    if (f === 'slow') return setTimeout(go, 6000);
    go();
  });
}
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const u = req.url.split('?')[0];
  if (u === '/fault') { const q = new URL(req.url, 'http://x').searchParams; fault[q.get('t')] = q.get('mode'); return res.end('ok'); }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Headers', '*'); res.statusCode = 204; return res.end(); }
  if (req.method === 'POST' && u === '/m') return handle('m', env, req, res);
  if (req.method === 'POST' && u === '/a') return handle('a', aEnv, req, res);
  let f = path.join(ROOT, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(fs.readFileSync(path.join(ROOT, '404.html'))); }
  let c = fs.readFileSync(f);
  if (/config_mauth_v1\.2\.js$/.test(f)) c = c.toString().replace(/API_URL: '[^']*'/, "API_URL: 'http://localhost:8780/m'");
  if (/ami\/config_v1\.20\.js$/.test(f)) c = c.toString().replace(/API_URL: '[^']*'/, "API_URL: 'http://localhost:8780/a'").replace(/MAUTH_API_URL: '[^']*'/, "MAUTH_API_URL: 'http://localhost:8780/m'").replace(/PORTAL_URL: '[^']*'/, "PORTAL_URL: 'http://localhost:8780/portal/index_mauth_v1.2.html'");
  res.setHeader('Content-Type', MIME[path.extname(f)] || 'text/plain'); res.end(c);
}).listen(8780, () => console.log('siap'));
