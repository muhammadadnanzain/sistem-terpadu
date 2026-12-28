/**
 * 02_Auth_v1.1.gs — verifikasi Google Sign-In, hierarki unit, hak admin terdelegasi, penerbitan token modul.
 */

/* ---------- Google Sign-In ---------- */
function verifyGoogle_(idToken) {
  if (!idToken || typeof idToken !== 'string') throw fail_('UNAUTH', 'Silakan masuk dengan akun Google.');
  var cache = CacheService.getScriptCache();
  var key = 'tok_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)).slice(0, 40);
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw fail_('UNAUTH', 'Sesi tidak valid atau sudah berakhir.');
  var p = JSON.parse(res.getContentText());
  var verified = p.email_verified === true || p.email_verified === 'true';
  var exp = Number(p.exp);
  if (p.aud !== CLIENT_ID || !verified || !p.email || !(exp * 1000 > Date.now())) {
    throw fail_('UNAUTH', 'Sesi tidak valid atau sudah berakhir.');
  }
  var info = { email: String(p.email).toLowerCase(), exp: exp };
  cache.put(key, JSON.stringify(info), Math.min(300, Math.max(1, exp - Math.floor(Date.now() / 1000))));
  return info;
}

/* ---------- hierarki unit ---------- */
function peta_(rows, kunci) { var m = {}; rows.forEach(function (r) { m[s_(r[kunci]).toLowerCase()] = r; }); return m; }
function unitAktif_(u) { return u && isTrue_(u.aktif); }

// Semua unit_id keturunan (termasuk dirinya) dari daftar unit.
function subpohon_(unitIds, units) {
  var anak = {};
  units.forEach(function (u) { var p = s_(u.induk_id); (anak[p] = anak[p] || []).push(s_(u.unit_id)); });
  var hasil = {}, tumpuk = unitIds.slice();
  while (tumpuk.length) {
    var id = tumpuk.pop();
    if (hasil[id]) continue;
    hasil[id] = true;
    (anak[id] || []).forEach(function (c) { tumpuk.push(c); });
  }
  return Object.keys(hasil);
}

// Lingkup (prodi_id, jurusan_id, fakultas_id) dari daftar unit pengguna.
function lingkupDariUnit_(unitIds, unitMap) {
  var P = [], J = [], F = [];
  unitIds.forEach(function (id) {
    var u = unitMap[id.toLowerCase()];
    if (!u) return;
    var t = s_(u.tingkat), j = null, f = null;
    if (t === 'PRODI') { P.push(s_(u.unit_id)); j = unitMap[s_(u.induk_id).toLowerCase()]; }
    else if (t === 'JUR') { j = u; }
    else if (t === 'FAK') { f = u; }
    if (j && s_(j.tingkat) === 'JUR') { J.push(s_(j.unit_id)); f = unitMap[s_(j.induk_id).toLowerCase()]; }
    if (f && s_(f.tingkat) === 'FAK') F.push(s_(f.unit_id));
  });
  return { prodi_id: uniq_(P).join(','), jurusan_id: uniq_(J).join(','), fakultas_id: uniq_(F).join(',') };
}

/* ---------- pengguna yang sedang masuk ---------- */
function ambilPeran_() { return peta_(readTable_('PeranPortal'), 'peran_id'); }

function getUser_(token) {
  var t = verifyGoogle_(token);
  var u = cari_('Pengguna', { email: t.email });
  if (!u || !isTrue_(u.aktif)) throw fail_('FORBIDDEN', 'Akun ' + t.email + ' belum terdaftar atau nonaktif. Hubungi admin unit Anda.');
  var peran = ambilPeran_()[s_(u.peran_id).toLowerCase()];
  if (!peran) throw fail_('FORBIDDEN', 'Peran akun ini tidak dikenal. Hubungi admin.');
  var utama = s_(u.peran_id) === PERAN_UTAMA;
  var unitIds = list_(u.unit_id);
  var user = {
    email: t.email, nama: s_(u.nama) || t.email, peran_id: s_(u.peran_id), peran_nama: s_(peran.nama),
    tingkat: s_(peran.tingkat), unit_ids: unitIds, adminUtama: utama,
    admin: utama || isTrue_(peran.admin), _row: u._row
  };
  user.subpohon = user.adminUtama ? null : subpohon_(unitIds, readTable_('Unit'));
  return user;
}

// Admin boleh mengelola unit tertentu? Admin utama: semua. Admin unit: hanya unit dalam subpohonnya.
function bolehUnit_(user, unitId) {
  if (user.adminUtama) return true;
  return !!user.subpohon && user.subpohon.indexOf(s_(unitId)) >= 0;
}
function wajibAdmin_(user) { if (!user.admin) throw fail_('FORBIDDEN', 'Hanya admin yang dapat melakukan ini.'); }
function wajibUtama_(user) { if (!user.adminUtama) throw fail_('FORBIDDEN', 'Hanya admin utama yang dapat melakukan ini.'); }

/* ---------- perhitungan akses & token ---------- */
// Hitung akses seseorang (baris Pengguna) pada satu modul. Mengembalikan {modul,peran_modul,sumber,lingkup,alasan}.
function hitungAkses_(pg, modul, ctx) {
  var out = { modul: s_(modul.modul), nama: s_(modul.nama), url: s_(modul.url), peran_modul: '', sumber: 'pemetaan', lingkup: { prodi_id: '', jurusan_id: '', fakultas_id: '' }, alasan: '' };
  if (!isTrue_(pg.aktif)) { out.alasan = 'Akun nonaktif.'; return out; }
  if (!isTrue_(modul.aktif)) { out.alasan = 'Modul nonaktif.'; return out; }
  var unitIds = list_(pg.unit_id);
  var unitMap = ctx.unitMap;
  var peran = s_(pg.peran_id);
  var map = ctx.pemetaan.filter(function (m) { return s_(m.peran_id) === peran && s_(m.modul).toLowerCase() === s_(modul.modul).toLowerCase(); })[0];
  var pm = map ? s_(map.peran_modul).toLowerCase() : '';
  var lingkup = lingkupDariUnit_(unitIds, unitMap);
  var ov = ctx.penetapan.filter(function (p) {
    return s_(p.email).toLowerCase() === s_(pg.email).toLowerCase() && s_(p.modul).toLowerCase() === s_(modul.modul).toLowerCase() && isTrue_(p.aktif);
  })[0];
  if (ov) {
    out.sumber = 'penetapan';
    pm = s_(ov.peran_modul).toLowerCase();
    if (s_(ov.lingkup_prodi) || s_(ov.lingkup_jurusan) || s_(ov.lingkup_fakultas)) {
      lingkup = { prodi_id: list_(ov.lingkup_prodi).join(','), jurusan_id: list_(ov.lingkup_jurusan).join(','), fakultas_id: list_(ov.lingkup_fakultas).join(',') };
    }
  }
  if (!pm) { out.alasan = ov ? 'Penetapan khusus: tanpa akses.' : (map ? 'Peran ini tidak punya akses ke modul.' : 'Belum ada pemetaan peran untuk modul ini.'); return out; }
  var valid = list_(modul.peran_valid).map(function (x) { return x.toLowerCase(); });
  if (valid.length && valid.indexOf(pm) < 0) { out.alasan = 'Peran modul "' + pm + '" tidak dikenal modul.'; return out; }
  out.peran_modul = pm; out.lingkup = lingkup;
  return out;
}

function ctxAkses_() {
  return { unitMap: peta_(readTable_('Unit'), 'unit_id'), pemetaan: readTable_('Pemetaan'), penetapan: readTable_('PenetapanModul') };
}

function ttlDetik_() {
  var m = Number(prop_('MAUTH_TTL_MENIT', '60'));
  if (!(m >= 5)) m = 60;
  return Math.min(480, m) * 60;
}
function secretModul_(modulId) {
  var k = prop_('MAUTH_SECRET_' + String(modulId).toUpperCase().replace(/[^A-Z0-9]/g, '_'), '') || prop_('MAUTH_SECRET', '');
  if (k.length < 16) throw fail_('SERVER', 'Kunci token belum diatur (Script Property MAUTH_SECRET, minimal 16 karakter).');
  return k;
}
function terbitkanToken_(user, modul, akses) {
  var now = Math.floor(Date.now() / 1000);
  var klaim = {
    sub: user.email, nama: user.nama, aud: s_(modul.aud) || s_(modul.modul).toLowerCase(),
    iat: now, exp: now + ttlDetik_(), peran: akses.peran_modul,
    prodi_id: akses.lingkup.prodi_id, jurusan_id: akses.lingkup.jurusan_id, fakultas_id: akses.lingkup.fakultas_id
  };
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify(klaim)).replace(/=+$/, '');
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secretModul_(modul.modul))).replace(/=+$/, '');
  return { token: payload + '.' + sig, exp: klaim.exp };
}

/* ---------- token layanan (v1.1): dipakai sistem lain, mis. AMI, untuk menarik daftar unit dari M-AUTH ---------- */
// Format sama dengan token modul: base64url(payload) + "." + base64url(HMAC-SHA256). Kunci = MAUTH_SECRET_<MODUL> atau MAUTH_SECRET.
// Klaim wajib: aud = "mauth-sync", iss = id modul penarik (mis. "ami"), exp. Umur token maksimal 5 menit.
function verifikasiTokenLayanan_(token) {
  var gagal = function () { return fail_('UNAUTH', 'Token layanan tidak valid atau sudah berakhir.'); };
  if (!token || typeof token !== 'string') throw gagal();
  var parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) throw gagal();
  var c;
  var pl = parts[0]; while (pl.length % 4) pl += '=';
  try { c = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(pl)).getDataAsString()); } catch (e) { throw gagal(); }
  var iss = s_(c && c.iss).toLowerCase();
  if (!iss || !/^[a-z0-9_\-]{1,40}$/.test(iss)) throw gagal();
  var rahasia = secretModul_(iss);
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], rahasia)).replace(/=+$/, '');
  var beda = sig.length === parts[1].length ? 0 : 1;
  for (var i = 0; i < sig.length && i < parts[1].length; i++) beda |= sig.charCodeAt(i) ^ parts[1].charCodeAt(i);
  if (beda !== 0) throw gagal();
  var exp = Number(c.exp), iat = Number(c.iat);
  if (c.aud !== 'mauth-sync' || !(exp * 1000 > Date.now()) || !(exp - iat > 0 && exp - iat <= 300)) throw gagal();
  var modul = cari_('Modul', { modul: iss });
  if (!modul || !isTrue_(modul.aktif)) throw fail_('FORBIDDEN', 'Modul ' + iss + ' tidak terdaftar atau nonaktif di M-AUTH.');
  return { modul: iss };
}
