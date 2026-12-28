/**
 * 02_Auth_v1.18.gs — autentikasi dan pengguna.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Auth ============================ */

// Mode autentikasi (v1.18). Diatur di Project Settings > Script Properties:
//   AUTH_MODE    = google (bawaan: Google Sign-In + sheet Users)  |  mauth (token bertanda tangan dari M-AUTH)
//   MAUTH_SECRET = kunci HMAC bersama dengan M-AUTH (minimal 16 karakter; wajib bila AUTH_MODE = mauth)
//   MAUTH_AUD    = nilai "aud" token (bawaan: ami)
function prop_(k, bawaan) {
  try { var v = PropertiesService.getScriptProperties().getProperty(k); return v ? String(v) : bawaan; } catch (e) { return bawaan; }
}
function authMode_() { return prop_('AUTH_MODE', 'google').toLowerCase() === 'mauth' ? 'mauth' : 'google'; }

function verifyToken_(token) {
  return authMode_() === 'mauth' ? verifyTokenMauth_(token) : verifyTokenGoogle_(token);
}

function verifyTokenGoogle_(idToken) {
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
  var ttl = Math.min(300, Math.max(1, exp - Math.floor(Date.now() / 1000)));
  cache.put(key, JSON.stringify(info), ttl);
  return info;
}

// Token M-AUTH: base64url(payload JSON) + "." + base64url(HMAC-SHA256(secret, base64url(payload))).
// Klaim: sub (email), nama, aud, iat, exp (detik), peran, prodi_id, jurusan_id, fakultas_id.
function b64u_(x) { return String(x).replace(/=+$/, ''); }
function verifyTokenMauth_(token) {
  var gagal = function () { return fail_('UNAUTH', 'Sesi tidak valid atau sudah berakhir. Masuk kembali melalui portal.'); };
  if (!token || typeof token !== 'string') throw fail_('UNAUTH', 'Silakan masuk melalui portal.');
  var secret = prop_('MAUTH_SECRET', '');
  if (secret.length < 16) throw fail_('SERVER', 'Kunci M-AUTH belum diatur (Script Property MAUTH_SECRET, minimal 16 karakter).');
  var parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) throw gagal();
  var sig = b64u_(Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret)));
  var beda = sig.length === parts[1].length ? 0 : 1;
  for (var i = 0; i < sig.length && i < parts[1].length; i++) beda |= sig.charCodeAt(i) ^ parts[1].charCodeAt(i);
  if (beda !== 0) throw gagal();
  var c;
  var pl = parts[0]; while (pl.length % 4) pl += '=';
  try { c = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(pl)).getDataAsString()); } catch (e) { throw gagal(); }
  var exp = Number(c && c.exp);
  if (!c || c.aud !== prop_('MAUTH_AUD', 'ami') || !c.sub || !(exp * 1000 > Date.now())) throw gagal();
  return { email: String(c.sub).toLowerCase(), exp: exp, klaim: c };
}

function getUser_(token) {
  var t = verifyToken_(token);
  if (t.klaim) return userDariKlaim_(t);
  var u = readTable_('Users').filter(function (x) {
    return s_(x.email).toLowerCase() === t.email && isTrue_(x.aktif);
  })[0];
  var role = u ? s_(u.role).toLowerCase() : '';
  if (!u || ROLES_VALID.indexOf(role) < 0) {
    throw fail_('FORBIDDEN', 'Akun ' + t.email + ' belum terdaftar atau nonaktif. Hubungi admin.');
  }
  return {
    email: t.email, nama: s_(u.nama) || t.email, role: role,
    prodi_id: s_(u.prodi_id), jurusan_id: s_(u.jurusan_id), fakultas_id: s_(u.fakultas_id),
    izin: izinMatrix_()[role]
  };
}

// Pengguna dari klaim token M-AUTH (peran sudah dipetakan ke peran AMI oleh M-AUTH).
function userDariKlaim_(t) {
  var c = t.klaim, role = s_(c.peran).toLowerCase();
  if (ROLES_VALID.indexOf(role) < 0) throw fail_('FORBIDDEN', 'Akun ' + t.email + ' tidak memiliki peran yang dikenal di AMI. Hubungi admin.');
  return {
    email: t.email, nama: s_(c.nama) || t.email, role: role,
    prodi_id: s_(c.prodi_id), jurusan_id: s_(c.jurusan_id), fakultas_id: s_(c.fakultas_id),
    izin: izinMatrix_()[role]
  };
}

// Cakupan data per peran. Kolom id boleh berisi beberapa nilai dipisah koma.
function inScope_(user, prodi, tahun) {
  // Penugasan aktif pada tahun tersebut menggantikan cakupan tetap auditor untuk unit itu.
  if (user.role === 'auditor' && tahun !== undefined && tahun !== null) {
    var pn = penugasanAktif_(Number(tahun), s_(prodi.prodi_id));
    if (pn) return pn.auditor1 === user.email || pn.auditor2 === user.email;
  }
  // Tiga tingkat unit: prodi, jurusan ("JUR:<id>"), fakultas ("FAK:<id>"). Pengisi tiap tingkat hanya melihat tingkatnya sendiri.
  var lv = prodi.level || 'prodi', fak = lv === 'fakultas';
  switch (user.role) {
    case 'enumerator':
    case 'koordinator': return lv === 'prodi' && list_(user.prodi_id).indexOf(s_(prodi.prodi_id)) >= 0;
    case 'enumerator_univ': return lv === 'universitas';
    case 'enumerator_jur': return lv === 'jurusan' && list_(user.jurusan_id).indexOf(s_(prodi.jurusan_id)) >= 0;
    case 'enumerator_fak': return fak && list_(user.fakultas_id).indexOf(s_(prodi.fakultas_id)) >= 0;
    case 'auditor':
    case 'supervisor': {
      // Cakupan boleh berdasarkan prodi / jurusan / fakultas (salah satu cocok). Supervisor kosong = semua prodi.
      var P = list_(user.prodi_id), J = list_(user.jurusan_id), F = list_(user.fakultas_id);
      if (!P.length && !J.length && !F.length) return user.role === 'supervisor';
      if (lv === 'universitas') return P.indexOf('UNIV') >= 0;   // borang universitas: token "UNIV" pada kolom prodi_id
      return P.indexOf(s_(prodi.prodi_id)) >= 0 || J.indexOf(s_(prodi.jurusan_id)) >= 0 || F.indexOf(s_(prodi.fakultas_id)) >= 0;
    }
    case 'kajur':       return (lv === 'prodi' || lv === 'jurusan') && list_(user.jurusan_id).indexOf(s_(prodi.jurusan_id)) >= 0;
    case 'wadek':       return list_(user.fakultas_id).indexOf(s_(prodi.fakultas_id)) >= 0;
    case 'warek':
    case 'admin':
    case 'viewer':      return true;
    default:            return false;
  }
}

