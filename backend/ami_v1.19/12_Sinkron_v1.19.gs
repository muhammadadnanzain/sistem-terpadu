/**
 * 12_Sinkron_v1.19.gs — sinkronisasi daftar fakultas, jurusan, dan prodi dari M-AUTH (portal).
 * Bagian dari Sistem AMI Hirarki v1.19; tempel bersama berkas lain pada project Apps Script yang sama.
 *
 * Prinsip:
 *  - Unit dikelola di portal (M-AUTH). AMI menarik daftar unit lewat token layanan (HMAC, umur 2 menit), tanpa login pengguna.
 *  - Yang disinkronkan: ID, nama, dan induk. Jenjang & kategori prodi/fakultas tetap data AMI (tidak ditimpa).
 *  - Unit baru dibuat. Unit yang sudah ada diperbarui nama dan induknya. TIDAK ADA yang dihapus.
 *  - Unit di AMI yang tidak ada (atau nonaktif) di portal hanya dilaporkan. AMI tidak punya kolom "aktif" untuk unit.
 *  - Prodi baru butuh jenjang; dibaca dari nama (S-1, S2, D3, Magister, Doktor, Profesi, dsb.). Bila tidak terbaca, prodi itu dilewati dan dilaporkan.
 *
 * Script Properties (selain AUTH_MODE, MAUTH_SECRET, MAUTH_AUD):
 *   MAUTH_URL   = alamat Web App M-AUTH (berakhiran /exec)   — wajib untuk sinkronisasi
 *   MAUTH_MODUL = id modul AMI di M-AUTH (bawaan: ami)
 */

var SINKRON_ID_AMI = /^[A-Za-z0-9_-]{1,20}$/;
var SINKRON_MAKS = 300;   // batas butir rincian yang dikirim ke layar

function jenjangDariNama_(nama) {
  var n = s_(nama);
  var m = /(?:^|[^A-Za-z0-9])([SD])\s*-?\s*([1-4])(?![0-9])/i.exec(n);
  if (m) { var c = jenjangCanon_(m[1] + m[2]); if (c) return c; }
  var low = n.toLowerCase();
  if (/\bppg\b/.test(low)) return 'PPG';
  if (/\bspesialis\b/.test(low)) return 'Spesialis';
  if (/\bprofesi\b/.test(low)) return 'Profesi';
  if (/\bmagister\b/.test(low)) return 'S2';
  if (/\bdoktor\b/.test(low)) return 'S3';
  return '';
}

// Tarik daftar unit dari M-AUTH dengan token layanan.
function tarikUnitPortal_() {
  var url = prop_('MAUTH_URL', '');
  if (!/^https:\/\/script\.google\.com\/(?:a\/macros\/[^\/]+\/|a\/[^\/]+\/macros\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(url)) {
    throw fail_('SERVER', 'Script Property MAUTH_URL belum diatur dengan benar (alamat Web App M-AUTH yang berakhiran /exec).');
  }
  var rahasia = prop_('MAUTH_SECRET', '');
  if (rahasia.length < 16) throw fail_('SERVER', 'Kunci M-AUTH belum diatur (Script Property MAUTH_SECRET, minimal 16 karakter).');
  var now = Math.floor(Date.now() / 1000);
  var payload = b64u_(Utilities.base64EncodeWebSafe(JSON.stringify({ iss: prop_('MAUTH_MODUL', 'ami'), aud: 'mauth-sync', iat: now, exp: now + 120 })));
  var sig = b64u_(Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, rahasia)));
  var res;
  try {
    res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain;charset=utf-8', followRedirects: true, muteHttpExceptions: true,
      payload: JSON.stringify({ action: 'unitSinkron', servis: payload + '.' + sig }) });
  } catch (e) { throw fail_('SERVER', 'M-AUTH tidak dapat dihubungi dari server AMI: ' + (e && e.message ? e.message : e)); }
  var j;
  try { j = JSON.parse(res.getContentText()); } catch (e) { throw fail_('SERVER', 'Jawaban M-AUTH tidak valid (kode ' + res.getResponseCode() + '). Periksa MAUTH_URL dan deployment M-AUTH v1.1.'); }
  if (!j || !j.ok) {
    var msg = j && j.message ? j.message : 'Permintaan ditolak.';
    if (j && j.error === 'BAD_REQUEST') msg += ' (M-AUTH perlu versi 1.1 atau lebih baru.)';
    if (j && j.error === 'UNAUTH') msg += ' Pastikan MAUTH_SECRET di AMI sama persis dengan di M-AUTH.';
    throw fail_('SERVER', 'M-AUTH menolak sinkronisasi: ' + msg);
  }
  return (j.data && j.data.unit) || [];
}

/**
 * Menyusun rencana perubahan (fungsi murni; tidak menulis apa pun).
 * unitPortal: [{unit_id,tingkat,nama,induk_id,aktif}], fak/jur/pro: isi sheet AMI (dengan _row).
 */
function rencanaSinkron_(unitPortal, fak, jur, pro) {
  var lower = function (v) { return s_(v).toLowerCase(); };
  var out = { ringkas: { fakultas: { baru: 0, ubah: 0 }, jurusan: { baru: 0, ubah: 0 }, prodi: { baru: 0, ubah: 0 }, sama: 0 },
    rincian: [], lewati: [], hanya_di_ami: [], tulis: { fakultas: { baru: [], ubah: [] }, jurusan: { baru: [], ubah: [] }, prodi: { baru: [], ubah: [] } } };
  var lewati = function (jenis, id, nama, alasan) { out.lewati.push({ jenis: jenis, id: id, nama: nama, alasan: alasan }); };
  var catat = function (jenis, id, nama, aksi, cat) { out.rincian.push({ jenis: jenis, id: id, nama: nama, aksi: aksi, catatan: cat || '' }); };

  var byTingkat = { FAK: [], JUR: [], PRODI: [] }, nonaktif = {};
  unitPortal.forEach(function (u) {
    var t = s_(u.tingkat).toUpperCase();
    if (!byTingkat[t]) return;   // UNIV dan LEMBAGA tidak dipakai AMI
    if (!u.aktif) { nonaktif[t + '|' + lower(u.unit_id)] = true; return; }
    byTingkat[t].push(u);
  });
  var idx = function (rows, key) { var m = {}; rows.forEach(function (r) { m[lower(r[key])] = r; }); return m; };
  var fakA = idx(fak, 'fakultas_id'), jurA = idx(jur, 'jurusan_id'), proA = idx(pro, 'prodi_id');
  var dipakai = { fakultas: {}, jurusan: {}, prodi: {} };
  var fakOk = {}, jurOk = {}, jurInduk = {};   // id (lower) -> id portal yang sah

  var cekDasar = function (jenis, u, petaA) {
    var id = s_(u.unit_id), nama = s_(u.nama);
    if (!SINKRON_ID_AMI.test(id)) { lewati(jenis, id, nama, 'ID tidak cocok dengan aturan AMI (huruf, angka, - dan _, maks. 20 karakter).'); return null; }
    try { namaOk_(nama, jenis); } catch (e) { lewati(jenis, id, nama, e.message); return null; }
    var ada = petaA[lower(id)] || null;
    if (ada && s_(ada[jenis === 'fakultas' ? 'fakultas_id' : jenis === 'jurusan' ? 'jurusan_id' : 'prodi_id']) !== id) {
      lewati(jenis, id, nama, 'ID berbeda huruf besar/kecil dengan data AMI (' + s_(ada[jenis === 'fakultas' ? 'fakultas_id' : jenis === 'jurusan' ? 'jurusan_id' : 'prodi_id']) + '). Samakan penulisannya.'); return null;
    }
    return { id: id, nama: nama, ada: ada };
  };

  byTingkat.FAK.forEach(function (u) {
    var d = cekDasar('fakultas', u, fakA); if (!d) return;
    dipakai.fakultas[lower(d.id)] = true; fakOk[lower(d.id)] = d.id;
    if (!d.ada) { out.ringkas.fakultas.baru++; out.tulis.fakultas.baru.push([d.id, safeCell_(d.nama), '']); catat('fakultas', d.id, d.nama, 'baru'); }
    else if (s_(d.ada.nama) !== d.nama) {
      out.ringkas.fakultas.ubah++; out.tulis.fakultas.ubah.push({ row: d.ada._row, nilai: [d.id, safeCell_(d.nama), s_(d.ada.kategori)] });
      catat('fakultas', d.id, d.nama, 'ubah', 'nama sebelumnya: ' + s_(d.ada.nama));
    } else out.ringkas.sama++;
  });

  byTingkat.JUR.forEach(function (u) {
    var d = cekDasar('jurusan', u, jurA); if (!d) return;
    var fid = fakOk[lower(u.induk_id)];
    if (!fid) { lewati('jurusan', d.id, d.nama, 'Induk (fakultas) ' + s_(u.induk_id) + ' tidak aktif, tidak ada, atau dilewati.'); return; }
    dipakai.jurusan[lower(d.id)] = true; jurOk[lower(d.id)] = d.id; jurInduk[lower(d.id)] = fid;
    if (!d.ada) { out.ringkas.jurusan.baru++; out.tulis.jurusan.baru.push([d.id, safeCell_(d.nama), fid]); catat('jurusan', d.id, d.nama, 'baru'); }
    else if (s_(d.ada.nama) !== d.nama || s_(d.ada.fakultas_id) !== fid) {
      out.ringkas.jurusan.ubah++; out.tulis.jurusan.ubah.push({ row: d.ada._row, nilai: [d.id, safeCell_(d.nama), fid] });
      var cj = []; if (s_(d.ada.nama) !== d.nama) cj.push('nama sebelumnya: ' + s_(d.ada.nama)); if (s_(d.ada.fakultas_id) !== fid) cj.push('pindah fakultas dari ' + s_(d.ada.fakultas_id) + ' ke ' + fid);
      catat('jurusan', d.id, d.nama, 'ubah', cj.join('; '));
    } else out.ringkas.sama++;
  });

  byTingkat.PRODI.forEach(function (u) {
    var d = cekDasar('prodi', u, proA); if (!d) return;
    var jid = jurOk[lower(u.induk_id)];
    if (!jid) { lewati('prodi', d.id, d.nama, 'Induk (jurusan) ' + s_(u.induk_id) + ' tidak aktif, tidak ada, atau dilewati.'); return; }
    var fid = jurInduk[lower(jid)];
    if (!d.ada) {
      var jk = jenjangDariNama_(d.nama);
      if (!jk) { lewati('prodi', d.id, d.nama, 'Jenjang tidak terbaca dari nama. Tulis jenjang pada nama (mis. "S-1 ' + d.nama + '") atau tambahkan prodi ini manual di Data Prodi.'); return; }
      dipakai.prodi[lower(d.id)] = true;
      out.ringkas.prodi.baru++; out.tulis.prodi.baru.push([d.id, safeCell_(d.nama), jk, jid, fid, '']); catat('prodi', d.id, d.nama, 'baru', 'jenjang ' + jk);
    } else {
      dipakai.prodi[lower(d.id)] = true;
      if (s_(d.ada.nama) !== d.nama || s_(d.ada.jurusan_id) !== jid || s_(d.ada.fakultas_id) !== fid) {
        out.ringkas.prodi.ubah++;
        out.tulis.prodi.ubah.push({ row: d.ada._row, nilai: [d.id, safeCell_(d.nama), s_(d.ada.jenjang), jid, fid, s_(d.ada.kategori)] });
        var cp = []; if (s_(d.ada.nama) !== d.nama) cp.push('nama sebelumnya: ' + s_(d.ada.nama));
        if (s_(d.ada.jurusan_id) !== jid || s_(d.ada.fakultas_id) !== fid) cp.push('induk berubah');
        catat('prodi', d.id, d.nama, 'ubah', cp.join('; '));
      } else out.ringkas.sama++;
    }
  });

  var sisa = function (rows, key, jenis, tingkat) {
    rows.forEach(function (r) {
      var id = s_(r[key]);
      if (dipakai[jenis][lower(id)]) return;
      out.hanya_di_ami.push({ jenis: jenis, id: id, nama: s_(r.nama), alasan: nonaktif[tingkat + '|' + lower(id)] ? 'nonaktif di portal' : 'tidak ada di portal' });
    });
  };
  sisa(fak, 'fakultas_id', 'fakultas', 'FAK'); sisa(jur, 'jurusan_id', 'jurusan', 'JUR'); sisa(pro, 'prodi_id', 'prodi', 'PRODI');
  return out;
}

function actUnitSinkron_(user, p) {
  requireAdmin_(user);
  if (authMode_() !== 'mauth') throw fail_('BAD_REQUEST', 'Sinkronisasi unit hanya tersedia pada mode masuk M-AUTH (AUTH_MODE = mauth).');
  var unit = tarikUnitPortal_();
  var fak = readTable_('Fakultas'), jur = readTable_('Jurusan'), pro = readTable_('Prodi');
  var r = rencanaSinkron_(unit, fak, jur, pro);
  var terapkan = p.terapkan === true;
  if (terapkan) {
    var tulisBaru = function (sheet, rows) {
      if (!rows.length) return;
      ensureHeaders_(sheet);
      var sh = ss_().getSheetByName(sheet);
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    };
    var tulisUbah = function (sheet, list) {
      if (!list.length) return;
      ensureHeaders_(sheet);
      var sh = ss_().getSheetByName(sheet);
      list.forEach(function (x) { sh.getRange(x.row, 1, 1, x.nilai.length).setValues([x.nilai]); });
    };
    tulisBaru('Fakultas', r.tulis.fakultas.baru); tulisUbah('Fakultas', r.tulis.fakultas.ubah);
    tulisBaru('Jurusan', r.tulis.jurusan.baru);   tulisUbah('Jurusan', r.tulis.jurusan.ubah);
    tulisBaru('Prodi', r.tulis.prodi.baru);       tulisUbah('Prodi', r.tulis.prodi.ubah);
    memoReset_(); clearPublicCache_();
    var rk = r.ringkas;
    log_(user, 'UNIT_SINKRON', '', '', 'F+' + rk.fakultas.baru + '/~' + rk.fakultas.ubah + ' J+' + rk.jurusan.baru + '/~' + rk.jurusan.ubah +
      ' P+' + rk.prodi.baru + '/~' + rk.prodi.ubah + ' lewati ' + r.lewati.length + ' hanya-di-AMI ' + r.hanya_di_ami.length);
  }
  return { terapkan: terapkan, ringkas: r.ringkas, rincian: r.rincian.slice(0, SINKRON_MAKS), rincian_total: r.rincian.length,
    lewati: r.lewati.slice(0, SINKRON_MAKS), hanya_di_ami: r.hanya_di_ami.slice(0, SINKRON_MAKS), jumlah_portal: unit.length };
}
