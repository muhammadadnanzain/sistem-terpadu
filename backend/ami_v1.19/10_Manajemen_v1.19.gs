/**
 * 10_Manajemen_v1.18.gs — halaman Manajemen per lingkup, tindak lanjut, dokumen.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Manajemen prodi (v1.8) ============================
 * Profil & akreditasi, dokumen, riwayat Kaprodi, dan tindak lanjut temuan audit (PTK).
 * Sheet opsional: bila belum ada (basis data v1.7), pembacaan dianggap kosong dan penulisan meminta migrasiDariV17().
 * Kolom id unit memakai nama "prodi_id" (prodi: id prodi; fakultas: "FAK:<id>") seperti sheet lain.
 */
const AKREDITASI_VALID = ['Unggul', 'Baik Sekali', 'Baik', 'A', 'B', 'C', 'Terakreditasi', 'Belum Terakreditasi'];
const DOK_JENIS = ['SK', 'Kurikulum', 'Akreditasi', 'Laporan', 'SOP', 'Bukti', 'Lainnya'];
const TL_KATEGORI = ['Mayor', 'Minor', 'Observasi'];
const TL_STATUS = { BARU: 'Baru', PROSES: 'Dalam proses', SELESAI: 'Menunggu verifikasi', DIVERIFIKASI: 'Terverifikasi', DITOLAK: 'Ditolak (perlu perbaikan)' };
const TL_TERBUKA = ['BARU', 'PROSES', 'SELESAI', 'DITOLAK'];
const PRODI_DOK_MAKS = 200;
const TL_MAKS = 300;
const AKREDITASI_PERINGATAN_HARI = 180;

function tabelOpsi_(name) { return ss_().getSheetByName(name) ? readTable_(name) : []; }
function sheetTulis_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw fail_('SERVER', 'Sheet "' + name + '" belum ada. Jalankan migrasiDariV17().');
  ensureHeaders_(name);
  return sh;
}
function teksOk_(v, label, maks, wajib) {
  v = s_(v).replace(/[\r\n\t]+/g, ' ');
  if (wajib && !v) throw fail_('BAD_REQUEST', label + ' wajib diisi.');
  if (v.length > maks) throw fail_('BAD_REQUEST', label + ' maksimal ' + maks + ' karakter.');
  return v;
}
function teksPanjangOk_(v, label, maks) {
  v = s_(v);
  if (v.length > maks) throw fail_('BAD_REQUEST', label + ' maksimal ' + maks + ' karakter.');
  return v;
}
function tanggalLabel_(v, label) {
  try { return tanggalOk_(v); }
  catch (e) { throw fail_('BAD_REQUEST', label + ' harus berformat tahun-bulan-tanggal (mis. 2026-03-15) dan tanggalnya valid.'); }
}
function angkaOk_(v, label) {
  v = s_(v);
  if (v === '') return '';
  var n = Number(v.replace(',', '.'));
  if (!Number.isInteger(n) || n < 0 || n > 1000000) throw fail_('BAD_REQUEST', label + ' harus bilangan bulat 0–1.000.000.');
  return n;
}
function urlOk_(v, label) {
  v = s_(v);
  if (v === '') return '';
  if (v.length > 500 || !/^https?:\/\/[^\s]+$/i.test(v)) throw fail_('BAD_REQUEST', label + ' harus berupa tautan http:// atau https:// (maks 500 karakter).');
  return v;
}
function emailOpsiOk_(v) {
  v = s_(v).toLowerCase();
  if (v === '') return '';
  if (v.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw fail_('BAD_REQUEST', 'Email tidak valid.');
  return v;
}
function hariIni_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function tambahHari_(iso, n) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso), d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}
function idBerikut_(rows, key, awalan) {
  var mx = 0;
  rows.forEach(function (r) { var m = new RegExp('^' + awalan + '(\\d+)$').exec(s_(r[key])); if (m) mx = Math.max(mx, Number(m[1])); });
  var n = String(mx + 1);
  while (n.length < 4) n = '0' + n;
  return awalan + n;
}
function setTeksKolom_(sh, kolom, n) {
  try { sh.getRange(2, kolom, Math.max(sh.getLastRow() + n + 50, 1000), 1).setNumberFormat('@'); } catch (e) { /* abaikan */ }
}

// Akses ke unit: harus dapat melihat borang dan berada dalam cakupan. Mengembalikan unit.
function aksesUnit_(user, unitId, tahun) {
  var unit = loadProdi_(unitId);
  var t = tahun === undefined || tahun === null || tahun === '' ? config_().tahunAktif : Number(tahun);
  if (!user.izin.lihat_borang || !inScope_(user, unit, t)) throw fail_('FORBIDDEN', 'Anda tidak memiliki akses ke unit ini.');
  return unit;
}
// Hak mengubah profil, dokumen, tindakan perbaikan, dan temuan ditentukan oleh izin pada matriks Hak Akses (v1.9) + cakupan unit (aksesUnit_).

function profilOf_(r) {
  return {
    prodi_id: s_(r.prodi_id), akreditasi: s_(r.akreditasi), lembaga: s_(r.lembaga), no_sk: s_(r.no_sk), tgl_sk: tglOf_(r.tgl_sk),
    berlaku_sampai: tglOf_(r.berlaku_sampai), mhs_aktif: s_(r.mhs_aktif) === '' ? '' : Number(r.mhs_aktif),
    dosen_tetap: s_(r.dosen_tetap) === '' ? '' : Number(r.dosen_tetap), tendik: s_(r.tendik) === '' ? '' : Number(r.tendik),
    kontak: s_(r.kontak), sarana: s_(r.sarana), website: s_(r.website), diubah_oleh: s_(r.diubah_oleh), diubah_pada: fmt_(r.diubah_pada), _row: r._row
  };
}
// Akreditasi tidak berlaku untuk jurusan dan fakultas (kecuali bila sudah diisi); berlaku untuk prodi dan universitas (akreditasi institusi).
function akreditasiStatus_(pr, level) {
  if ((!pr || !pr.akreditasi) && (level === 'jurusan' || level === 'fakultas')) return 'TIDAK_BERLAKU';
  if (!pr || !pr.akreditasi) return 'BELUM_DIISI';
  if (pr.akreditasi === 'Belum Terakreditasi') return 'BELUM_AKREDITASI';
  if (!pr.berlaku_sampai) return 'TANPA_TANGGAL';
  var h = hariIni_();
  if (pr.berlaku_sampai < h) return 'KEDALUWARSA';
  if (pr.berlaku_sampai <= tambahHari_(h, AKREDITASI_PERINGATAN_HARI)) return 'SEGERA_BERAKHIR';
  return 'BERLAKU';
}
// Jabatan pimpinan per tingkat; yang pertama = pimpinan utama (baris lama tanpa jabatan dianggap pimpinan utama).
const JABATAN = {
  prodi: ['Kaprodi', 'Sekretaris Prodi'],
  jurusan: ['Ketua Jurusan', 'Sekretaris Jurusan'],
  fakultas: ['Dekan', 'Wakil Dekan I', 'Wakil Dekan II', 'Wakil Dekan III'],
  universitas: ['Rektor', 'Wakil Rektor I', 'Wakil Rektor II', 'Wakil Rektor III', 'Wakil Rektor IV']
};
function jabatanUtama_(level) { return JABATAN[level || 'prodi'][0]; }
function kaprodiOf_(r) {
  return { rk_id: s_(r.rk_id), prodi_id: s_(r.prodi_id), nama: s_(r.nama), email: s_(r.email).toLowerCase(), mulai: tglOf_(r.mulai),
    selesai: tglOf_(r.selesai), no_sk: s_(r.no_sk), jabatan: s_(r.jabatan), _row: r._row };
}
function pimpinanOf_(r, level) { var k = kaprodiOf_(r); k.jabatan = k.jabatan || jabatanUtama_(level); return k; }
function bersih_(o) { var x = {}; Object.keys(o).forEach(function (k) { if (k !== '_row') x[k] = o[k]; }); return x; }
function kaprodiAktif_(list) {
  var h = hariIni_();
  return list.filter(function (k) { return k.mulai <= h && (!k.selesai || k.selesai >= h); })
    .sort(function (a, b) { return a.mulai < b.mulai ? 1 : -1; })[0] || null;
}
function dokOf_(r) {
  return { dok_id: s_(r.dok_id), prodi_id: s_(r.prodi_id), jenis: s_(r.jenis), judul: s_(r.judul), url: s_(r.url),
    tahun: s_(r.tahun) === '' ? '' : Number(r.tahun), catatan: s_(r.catatan), diubah_oleh: s_(r.diubah_oleh), diubah_pada: fmt_(r.diubah_pada),
    ukuran_kb: s_(r.ukuran_kb) === '' ? '' : Number(r.ukuran_kb), tipe: s_(r.tipe) || tipeDok_(s_(r.url)), _row: r._row };
}
function tlOf_(r) {
  return { tl_id: s_(r.tl_id), tahun: Number(r.tahun), prodi_id: s_(r.prodi_id), indikator_id: s_(r.indikator_id), kode: s_(r.kode),
    temuan: s_(r.temuan), kategori: s_(r.kategori), akar_masalah: s_(r.akar_masalah), tindakan: s_(r.tindakan),
    penanggung_jawab: s_(r.penanggung_jawab), target_selesai: tglOf_(r.target_selesai), status: s_(r.status) || 'BARU', bukti_url: s_(r.bukti_url),
    catatan_verifikasi: s_(r.catatan_verifikasi), dibuat_oleh: s_(r.dibuat_oleh), dibuat_pada: fmt_(r.dibuat_pada),
    diubah_oleh: s_(r.diubah_oleh), diubah_pada: fmt_(r.diubah_pada), _row: r._row };
}
function tlTerlambat_(t) { return TL_TERBUKA.indexOf(t.status) >= 0 && t.status !== 'SELESAI' && !!t.target_selesai && t.target_selesai < hariIni_(); }
function tlPublik_(t) { var o = {}; Object.keys(t).forEach(function (k) { if (k !== '_row') o[k] = t[k]; }); o.status_label = TL_STATUS[t.status] || t.status; o.terlambat = tlTerlambat_(t); return o; }
function tlRingkas_(list) {
  var terbuka = list.filter(function (t) { return TL_TERBUKA.indexOf(t.status) >= 0; });
  return { total: list.length, terbuka: terbuka.length, terlambat: list.filter(tlTerlambat_).length,
    menunggu_verifikasi: list.filter(function (t) { return t.status === 'SELESAI'; }).length,
    terverifikasi: list.filter(function (t) { return t.status === 'DIVERIFIKASI'; }).length };
}

// Kelengkapan data unit (0-100): kontak, akreditasi, pimpinan aktif, dan minimal satu dokumen.
function lengkapUnit_(u, pr, adaPimpinan, jmlDok) {
  var st = akreditasiStatus_(pr, u.level);
  var cek = [['Kontak unit', !!(pr && s_(pr.kontak) !== '')],
    ['Akreditasi', ['BERLAKU', 'SEGERA_BERAKHIR', 'TIDAK_BERLAKU', 'BELUM_AKREDITASI'].indexOf(st) >= 0],
    ['Pimpinan aktif', !!adaPimpinan], ['Dokumen', jmlDok > 0]];
  var ok = cek.filter(function (c) { return c[1]; }).length;
  return { skor: Math.round(ok * 100 / cek.length), kurang: cek.filter(function (c) { return !c[1]; }).map(function (c) { return c[0]; }) };
}

var TAHAP_AUDIT = { BELUM_SIAP: 'Menunggu unit mengajukan', PERLU_DINILAI: 'Perlu dinilai', SEDANG_DINILAI: 'Sedang dinilai', SIAP_DIKIRIM: 'Siap dikirim ke Supervisor',
  DIKEMBALIKAN: 'Dikembalikan Supervisor', SELESAI_DINILAI: 'Sudah dinilai' };
/**
 * v1.14: daftar tugas audit pada suatu tahun untuk semua unit dalam cakupan pengguna (Auditor: unit yang ditugaskan; Supervisor/Warek/Admin: seluruh cakupan).
 * Memuat tahap kerja, tanggal audit, rekan auditor, progres audit, skor isian/audit/resmi, temuan, dan tindak lanjut terbuka.
 */
function actTugasAudit_(user, p) { return denganCacheBaca_(function () { return actTugasAuditInti_(user, p); }); }
function actTugasAuditInti_(user, p) {
  var cfg = config_(), tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'lihat_kinerja', 'Peran Anda tidak memiliki izin melihat tugas audit.');
  requireIzin_(user, 'lihat_borang', 'Peran Anda tidak memiliki izin melihat borang.');
  var idx = unitIndex_(), fak = {}, tlBuka = {}, rows = [], nama = namaUser_();
  readTable_('Fakultas').forEach(function (f) { fak[s_(f.fakultas_id)] = s_(f.nama); });
  tabelOpsi_('TindakLanjut').forEach(function (r) { var t = tlOf_(r); if (t.tahun === tahun && TL_TERBUKA.indexOf(t.status) >= 0) tlBuka[t.prodi_id] = (tlBuka[t.prodi_id] || 0) + 1; });
  var kin = readTable_('KinerjaAuditor').filter(function (r) { return Number(r.tahun) === tahun; });
  Object.keys(idx).forEach(function (id) {
    var u = idx[id];
    if (!inScope_(user, u, tahun)) return;
    var isi = isianOf_(tahun, id), arows = auditOf_(tahun, id), a = getAlur_(tahun, id), defs = defsFor_(tahun, u);
    var status = a ? s_(a.status) : (isi.length ? 'DRAFT' : 'BELUM_MULAI');
    var tampil = !!user.izin.skor_belum_sah || status === 'DISAHKAN';
    var banding = tampil && !!user.izin.skor_pembanding;
    var pa = auditProgress_(defs, arows), pn = penugasanAktif_(tahun, id);
    var lk = kin.filter(function (r) { return s_(r.prodi_id) === id; }).slice(-1)[0];
    var dikembalikan = status === 'MENUNGGU_AUDITOR' && !!lk && s_(lk.keputusan) === 'kembalikan';
    var tahap = ['BELUM_MULAI', 'DRAFT', 'REVISI'].indexOf(status) >= 0 ? 'BELUM_SIAP'
      : (status === 'MENUNGGU_AUDITOR' ? (dikembalikan ? 'DIKEMBALIKAN' : (pa >= 100 ? 'SIAP_DIKIRIM' : (pa > 0 ? 'SEDANG_DINILAI' : 'PERLU_DINILAI'))) : 'SELESAI_DINILAI');
    var sp = banding ? scoreOf_(defs, isi).skor : null;
    var sa = banding ? scoreOf_(defs, arows.filter(function (r) { return s_(r.jawaban) !== ''; })).skor : null;
    var sr = tampil ? scoreOf_(defs, mergedRows_(isi, arows)).skor : null;
    var emails = pn ? [pn.auditor1, pn.auditor2].filter(Boolean) : [];
    rows.push({
      unit_id: id, nama: s_(u.nama), level: u.level, jenjang: s_(u.jenjang), fakultas: fak[s_(u.fakultas_id)] || '',
      status: status, tahap: tahap, tahap_label: TAHAP_AUDIT[tahap], progres_audit: pa,
      auditor: emails.map(function (e) { return nama[e] || e; }), saya: emails.indexOf(user.email) >= 0,
      tanggal: pn ? pn.tanggal : '', skor_prodi: sp, skor_audit: sa, selisih: sp !== null && sa !== null ? round2_(sa - sp) : null,
      skor: sr, kategori: sr !== null ? kategori_(sr) : '', temuan: arows.filter(function (r) { return s_(r.temuan) !== ''; }).length, tl_terbuka: tlBuka[id] || 0
    });
  });
  rows.sort(function (x, y) { return (x.tanggal || '9999').localeCompare(y.tanggal || '9999') || (levelRank_(x.level) - levelRank_(y.level)) || x.nama.localeCompare(y.nama); });
  var cnt = function (t) { return rows.filter(function (r) { return r.tahap === t; }).length; };
  var sk = rows.filter(function (r) { return r.skor_audit !== null; });
  return {
    tahun: tahun, tahunList: cfg.tahunList, role: user.role, tahapList: TAHAP_AUDIT, unit: rows,
    ringkasan: { total: rows.length, perlu_dinilai: cnt('PERLU_DINILAI'), sedang_dinilai: cnt('SEDANG_DINILAI'), siap_dikirim: cnt('SIAP_DIKIRIM'),
      dikembalikan: cnt('DIKEMBALIKAN'), selesai: cnt('SELESAI_DINILAI'), belum_siap: cnt('BELUM_SIAP'),
      rata_skor_audit: sk.length ? round2_(sk.reduce(function (a, r) { return a + r.skor_audit; }, 0) / sk.length) : null,
      temuan: rows.reduce(function (a, r) { return a + r.temuan; }, 0) }
  };
}

/** v1.13: skor dan status audit sebuah unit pada semua tahun (tren), mengikuti hak melihat skor (belum disahkan disembunyikan bagi peran tanpa izin). */
function actTrenAudit_(user, p) {
  var cfg = config_();
  var unit = loadProdi_(p.unit_id), pid = s_(unit.prodi_id), tren = [];
  if (!user.izin.lihat_borang) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin melihat borang.');
  var tahunList = cfg.tahunList.slice().sort();
  tahunList.forEach(function (th) {
    if (!inScope_(user, unit, th)) return;
    var rows = isianOf_(th, pid), arows = auditOf_(th, pid), a = getAlur_(th, pid);
    var status = a ? s_(a.status) : (rows.length ? 'DRAFT' : 'BELUM_MULAI');
    var defs = defsFor_(th, unit);
    var tampil = !!user.izin.skor_belum_sah || status === 'DISAHKAN';
    var sc = tampil ? scoreOf_(defs, mergedRows_(rows, arows)) : null;
    tren.push({
      tahun: th, status: status, progres: scoreOf_(defs, rows).progres, tampil: tampil, skor_maks: 4,
      skor: sc ? sc.skor : null, kategori: sc && sc.skor !== null ? kategori_(sc.skor) : '',
      standar: sc ? sc.order.map(function (nm) { return { standar: nm, skor: sc.standar[nm] }; }) : [],
      temuan: arows.filter(function (r) { return s_(r.temuan) !== ''; }).length
    });
  });
  if (!tren.length) throw fail_('FORBIDDEN', 'Anda tidak memiliki akses ke unit ini.');
  return { unit: { unit_id: pid, nama: s_(unit.nama), level: unit.level }, tren: tren };
}

/**
 * Riwayat audit lintas tahun (v1.15): matriks unit x tahun (skor, kategori, status), arah tren dua tahun terakhir, dan rata-rata per tahun.
 * Skor belum disahkan hanya tampil bagi peran dengan izin skor_belum_sah; cakupan unit mengikuti inScope_ per tahun.
 */
function actRiwayatAudit_(user, p) { return denganCacheBaca_(function () { return actRiwayatAuditInti_(user, p); }); }
function actRiwayatAuditInti_(user, p) {
  if (!user.izin.lihat_borang) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin melihat borang.');
  var cfg = config_(), tahunList = cfg.tahunList.slice().sort(), idx = unitIndex_(), levelF = s_(p.level).toLowerCase();
  if (levelF && LEVEL_VALID.indexOf(levelF) < 0) throw fail_('BAD_REQUEST', 'Tingkat tidak valid.');
  var rows = [], jum = {}, fak = {};
  readTable_('Fakultas').forEach(function (f) { fak[s_(f.fakultas_id)] = s_(f.nama); });
  Object.keys(idx).forEach(function (id) {
    var u = idx[id];
    if (levelF && u.level !== levelF) return;
    var per = {}, ada = false;
    tahunList.forEach(function (th) {
      if (!inScope_(user, u, th)) return;
      ada = true;
      var isi = isianOf_(th, id), aud = auditOf_(th, id), a = getAlur_(th, id);
      var status = a ? s_(a.status) : (isi.length ? 'DRAFT' : 'BELUM_MULAI');
      var tampil = !!user.izin.skor_belum_sah || status === 'DISAHKAN';
      var sc = tampil && status !== 'BELUM_MULAI' ? scoreOf_(defsFor_(th, u), mergedRows_(isi, aud)) : null;
      var skor = sc && sc.skor !== null ? sc.skor : null;
      per[th] = { status: status, skor: skor, kategori: skor === null ? '' : kategori_(skor),
        temuan: aud.filter(function (r) { return s_(r.temuan) !== ''; }).length };
      if (skor !== null) { jum[th] = jum[th] || { s: 0, n: 0 }; jum[th].s += skor; jum[th].n++; }
    });
    if (!ada) return;
    var ada2 = Object.keys(per).map(Number).filter(function (th) { return per[th].skor !== null; }).sort();
    var arah = '', selisih = null;
    if (ada2.length >= 2) {
      selisih = round2_(per[ada2[ada2.length - 1]].skor - per[ada2[ada2.length - 2]].skor);
      arah = selisih >= 0.05 ? 'naik' : (selisih <= -0.05 ? 'turun' : 'tetap');
    }
    rows.push({ unit_id: id, nama: s_(u.nama), level: u.level, jenjang: s_(u.jenjang), fakultas: fak[s_(u.fakultas_id)] || '', tahun: per, arah: arah, selisih: selisih });
  });
  rows.sort(function (a, b) { return (levelRank_(a.level) - levelRank_(b.level)) || (a.nama < b.nama ? -1 : 1); });
  if (!rows.length) throw fail_('FORBIDDEN', 'Tidak ada unit dalam cakupan Anda.');
  return { tahunList: tahunList, skor_maks: 4, unit: rows,
    rata: tahunList.map(function (t) { return { tahun: t, rata_skor: jum[t] ? round2_(jum[t].s / jum[t].n) : null, unit_bernilai: jum[t] ? jum[t].n : 0 }; }) };
}

/** Halaman Manajemen satu lingkup (p.level): unit dalam cakupan beserta profil, akreditasi, pimpinan aktif, dokumen, kelengkapan, dan tindak lanjut. */
function actProdiKelola_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'lihat_borang', 'Peran Anda tidak memiliki izin melihat data unit.');
  var boleh = mgLihat_(user);
  var level = s_(p.level) === '' ? boleh[0] : levelOf_(p.level);
  if (!level || boleh.indexOf(level) < 0) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki halaman Manajemen ' + (MG_NAMA[level] || '') + '.');
  var idx = unitIndex_(), fak = {};
  readTable_('Fakultas').forEach(function (f) { fak[s_(f.fakultas_id)] = s_(f.nama); });
  var prof = {}, kap = {}, dok = {}, tl = {};
  tabelOpsi_('ProfilProdi').forEach(function (r) { prof[s_(r.prodi_id)] = profilOf_(r); });
  tabelOpsi_('RiwayatKaprodi').forEach(function (r) { var k = kaprodiOf_(r); (kap[k.prodi_id] = kap[k.prodi_id] || []).push(k); });
  tabelOpsi_('DokumenProdi').forEach(function (r) { var k = s_(r.prodi_id); dok[k] = (dok[k] || 0) + 1; });
  tabelOpsi_('TindakLanjut').forEach(function (r) { var t = tlOf_(r); if (t.tahun === tahun) (tl[t.prodi_id] = tl[t.prodi_id] || []).push(t); });
  var rows = [];
  Object.keys(idx).forEach(function (id) {
    var u = idx[id];
    if (u.level !== level || !inScope_(user, u, tahun)) return;
    var utama = jabatanUtama_(u.level), pr = prof[id] || null;
    var ka = kaprodiAktif_((kap[id] || []).map(function (k) { k.jabatan = k.jabatan || utama; return k; }).filter(function (k) { return k.jabatan === utama; }));
    var pn = penugasanAktif_(tahun, id);
    rows.push({
      unit_id: id, nama: s_(u.nama), level: u.level, jenjang: s_(u.jenjang), fakultas_id: s_(u.fakultas_id), fakultas: fak[s_(u.fakultas_id)] || '',
      akreditasi: pr ? pr.akreditasi : '', lembaga: pr ? pr.lembaga : '', berlaku_sampai: pr ? pr.berlaku_sampai : '', akr_status: akreditasiStatus_(pr, u.level),
      mhs_aktif: pr ? pr.mhs_aktif : '', dosen_tetap: pr ? pr.dosen_tetap : '',
      pimpinan_jabatan: utama,
      kaprodi: ka ? ka.nama : (pn && pn.kaprodi ? pn.kaprodi : ''), kaprodi_sumber: ka ? 'riwayat' : (pn && pn.kaprodi ? 'penugasan' : ''),
      dokumen: dok[id] || 0, tl: tlRingkas_(tl[id] || []), lengkap: lengkapUnit_(u, pr, !!ka, dok[id] || 0)
    });
  });
  rows.sort(function (a, b) { return a.fakultas.localeCompare(b.fakultas) || a.nama.localeCompare(b.nama); });
  var cnt = function (st) { return rows.filter(function (r) { return r.akr_status === st; }).length; };
  return {
    tahun: tahun, tahunList: cfg.tahunList, level: level, levels: boleh, boleh_kelola: ENUM_LEVEL[user.role] === level, pengelola: MG_PENGELOLA[level], unit: rows,
    ringkasan: { total: rows.length, akreditasi_berlaku: cnt('BERLAKU'), segera_berakhir: cnt('SEGERA_BERAKHIR'), kedaluwarsa: cnt('KEDALUWARSA'),
      belum_diisi: cnt('BELUM_DIISI') + cnt('TANPA_TANGGAL'), tl_terbuka: rows.reduce(function (a, r) { return a + r.tl.terbuka; }, 0),
      tl_terlambat: rows.reduce(function (a, r) { return a + r.tl.terlambat; }, 0),
      rata_lengkap: rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.lengkap.skor; }, 0) / rows.length) : 0,
      belum_lengkap: rows.filter(function (r) { return r.lengkap.skor < 100; }).length },
    opsi: { akreditasi: AKREDITASI_VALID, dokumen_jenis: DOK_JENIS, tl_kategori: TL_KATEGORI, tl_status: TL_STATUS }
  };
}

// Unit di bawah suatu unit (universitas > fakultas; fakultas > jurusan dan prodi; jurusan > prodi).
function anakUnit_(unit, tahun, user) {
  var idx = unitIndex_(), out = [];
  Object.keys(idx).forEach(function (id) {
    var c = idx[id];
    var anak = unit.level === 'universitas' ? c.level === 'fakultas'
      : (unit.level === 'fakultas' ? (c.level === 'jurusan' || c.level === 'prodi') && s_(c.fakultas_id) === s_(unit.fakultas_id)
      : (unit.level === 'jurusan' ? c.level === 'prodi' && s_(c.jurusan_id) === s_(unit.jurusan_id) : false));
    if (anak) out.push({ unit_id: id, nama: s_(c.nama), level: c.level, jenjang: s_(c.jenjang), akses: !!inScope_(user, c, tahun) });
  });
  return out.sort(function (a, b) { return (levelRank_(a.level) - levelRank_(b.level)) || a.nama.localeCompare(b.nama); });
}
// Aktivitas terbaru pada unit (dari log): siapa mengubah apa dan kapan.
function aktivitasUnit_(id, maks) {
  var rows = readTable_('Log').filter(function (r) { return s_(r.prodi_id) === id; });
  return rows.slice(-maks).reverse().map(function (r) {
    return { waktu: fmt_(r.waktu), oleh: s_(r.email), peran: s_(r.role), aksi: s_(r.aksi), tahun: s_(r.tahun), detail: s_(r.detail) };
  });
}

function actProdiDetail_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var unit = aksesUnit_(user, p.unit_id, tahun), id = s_(unit.prodi_id);
  var pr = tabelOpsi_('ProfilProdi').filter(function (r) { return s_(r.prodi_id) === id; }).map(profilOf_)[0] || null;
  var semuaPim = tabelOpsi_('RiwayatKaprodi').filter(function (r) { return s_(r.prodi_id) === id; })
    .map(function (r) { return pimpinanOf_(r, unit.level); }).sort(function (a, b) { return a.mulai < b.mulai ? 1 : -1; });
  var utama = jabatanUtama_(unit.level);
  var kap = semuaPim.filter(function (k) { return k.jabatan === utama; });
  var dok = tabelOpsi_('DokumenProdi').map(dokOf_).filter(function (d) { return d.prodi_id === id; })
    .sort(function (a, b) { return a.jenis.localeCompare(b.jenis) || a.judul.localeCompare(b.judul); });
  var tl = tabelOpsi_('TindakLanjut').map(tlOf_).filter(function (t) { return t.prodi_id === id && t.tahun === tahun; });
  var terpakai = {};
  tl.forEach(function (t) { if (t.indikator_id) terpakai[t.indikator_id] = true; });
  var defById = {};
  defsFor_(tahun, unit).forEach(function (d) { defById[d.indikator_id] = d; });
  var temuan = [];
  if (user.izin.catat_temuan) {
    auditOf_(tahun, id).forEach(function (r) {
      var iid = s_(r.indikator_id), d = defById[iid];
      if (d && s_(r.temuan) !== '' && !terpakai[iid]) temuan.push({ indikator_id: iid, kode: d.kode, standar: d.standar, pernyataan: d.pernyataan, temuan: s_(r.temuan) });
    });
  }
  var pn = penugasanInfo_(tahun, id);
  return {
    tahun: tahun, tahunList: cfg.tahunList,
    unit: { unit_id: id, nama: s_(unit.nama), level: unit.level, jenjang: s_(unit.jenjang), fakultas_id: s_(unit.fakultas_id), kategori: s_(unit.kategori) },
    profil: pr ? (function (o) { delete o._row; return o; })(pr) : null, akr_status: akreditasiStatus_(pr, unit.level),
    kaprodi: kap.map(bersih_),
    kaprodi_aktif: (kaprodiAktif_(kap) || {}).rk_id || '',
    pimpinan: semuaPim.map(bersih_), jabatan_opsi: JABATAN[unit.level], jabatan_utama: utama,
    pimpinan_aktif: JABATAN[unit.level].map(function (j) {
      var a = kaprodiAktif_(semuaPim.filter(function (k) { return k.jabatan === j; }));
      return a ? { jabatan: j, nama: a.nama, rk_id: a.rk_id } : null;
    }).filter(Boolean),
    agregat: unit.level === 'prodi' ? null : agregatUnit_(unit),
    penugasan: pn,
    dokumen: dok.map(function (d) { var o = {}; Object.keys(d).forEach(function (x) { if (x !== '_row') o[x] = d[x]; }); return o; }),
    tindak_lanjut: tl.map(tlPublik_).sort(function (a, b) { return a.tl_id < b.tl_id ? -1 : 1; }),
    ringkasan_tl: tlRingkas_(tl), temuan_audit: temuan,
    pengelola: MG_PENGELOLA[unit.level], boleh_kelola: bolehKelola_(user, unit),
    lengkap: lengkapUnit_(unit, pr, !!kaprodiAktif_(kap), dok.length),
    anak: anakUnit_(unit, tahun, user), aktivitas: aktivitasUnit_(id, 15),
    boleh: { profil: bolehKelola_(user, unit) && !!user.izin.kelola_profil, dokumen: bolehKelola_(user, unit) && !!user.izin.kelola_dokumen,
      tindak: bolehKelola_(user, unit) && !!user.izin.isi_tindak_lanjut, kaprodi: bolehKelola_(user, unit) && unit.level === 'prodi' && !!user.izin.kelola_profil,
      pimpinan: bolehKelola_(user, unit) && !!user.izin.kelola_profil, temuan: !!user.izin.catat_temuan, verifikasi: !!user.izin.verifikasi_temuan },
    opsi: { akreditasi: AKREDITASI_VALID, dokumen_jenis: DOK_JENIS, tl_kategori: TL_KATEGORI, tl_status: TL_STATUS }
  };
}

function actProfilSave_(user, p) {
  var unit = aksesUnit_(user, p.unit_id), id = s_(unit.prodi_id);
  wajibPengelola_(user, unit);
  if (!user.izin.kelola_profil) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin mengubah profil unit.');
  var akr = '';
  if (s_(p.akreditasi) !== '') {
    akr = AKREDITASI_VALID.filter(function (a) { return a.toLowerCase() === s_(p.akreditasi).toLowerCase(); })[0];
    if (!akr) throw fail_('BAD_REQUEST', 'Peringkat akreditasi harus salah satu dari: ' + AKREDITASI_VALID.join(', ') + '.');
  }
  var tglSk = tanggalLabel_(p.tgl_sk, 'Tanggal SK'), sampai = tanggalLabel_(p.berlaku_sampai, 'Tanggal berlaku sampai');
  if (tglSk && sampai && sampai < tglSk) throw fail_('BAD_REQUEST', 'Tanggal berlaku sampai tidak boleh sebelum tanggal SK.');
  if (!akr && (tglSk || sampai || s_(p.no_sk) || s_(p.lembaga))) throw fail_('BAD_REQUEST', 'Isi peringkat akreditasi lebih dulu.');
  var row = [id, akr, safeCell_(teksOk_(p.lembaga, 'Lembaga akreditasi', 60)), safeCell_(teksOk_(p.no_sk, 'Nomor SK', 60)), sampai, tglSk,
    angkaOk_(p.mhs_aktif, 'Jumlah mahasiswa aktif'), angkaOk_(p.dosen_tetap, 'Jumlah dosen tetap'), angkaOk_(p.tendik, 'Jumlah tenaga kependidikan'),
    safeCell_(teksOk_(p.kontak, 'Kontak', 100)), user.email, new Date(), safeCell_(teksOk_(p.sarana, 'Sarana', 300)), urlOk_(p.website, 'Situs web')];
  var sh = sheetTulis_('ProfilProdi');
  setTeksKolom_(sh, 5, 1); setTeksKolom_(sh, 6, 1);
  var ex = readTable_('ProfilProdi').filter(function (r) { return s_(r.prodi_id) === id; })[0];
  if (ex) sh.getRange(ex._row, 1, 1, row.length).setValues([row]); else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  memoReset_();
  log_(user, 'PROFIL_SIMPAN', '', id, (akr || 'tanpa akreditasi') + (sampai ? ' s.d. ' + sampai : ''));
  return { tersimpan: true, baru: !ex };
}

function actDokumenSave_(user, p) {
  var unit = aksesUnit_(user, p.unit_id), id = s_(unit.prodi_id);
  wajibPengelola_(user, unit);
  if (!user.izin.kelola_dokumen) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin mengelola dokumen unit.');
  var jenis = DOK_JENIS.filter(function (j) { return j.toLowerCase() === s_(p.jenis).toLowerCase(); })[0];
  if (!jenis) throw fail_('BAD_REQUEST', 'Jenis dokumen harus salah satu dari: ' + DOK_JENIS.join(', ') + '.');
  var judul = teksOk_(p.judul, 'Judul dokumen', 150, true), url = urlOk_(p.url, 'Tautan dokumen');
  if (!url) throw fail_('BAD_REQUEST', 'Tautan dokumen wajib diisi.');
  var tahun = s_(p.tahun) === '' ? '' : tahunOk_(p.tahun);
  var cat = teksOk_(p.catatan, 'Catatan', 300);
  var ukuran = ukuranKbOk_(p.ukuran, p.satuan), tipe = tipeDok_(url), auto = null;
  if (ukuran === '') { auto = ukuranDrive_(url); if (auto) { ukuran = auto.kb; tipe = tipeDariMime_(auto.mime) || tipe; } }
  var sh = sheetTulis_('DokumenProdi');
  var all = readTable_('DokumenProdi'), dokId = s_(p.dok_id), ex = null;
  if (dokId) {
    ex = all.filter(function (r) { return s_(r.dok_id) === dokId && s_(r.prodi_id) === id; })[0];
    if (!ex) throw fail_('NOT_FOUND', 'Dokumen tidak ditemukan.');
  } else if (all.filter(function (r) { return s_(r.prodi_id) === id; }).length >= PRODI_DOK_MAKS) {
    throw fail_('LOCKED', 'Maksimal ' + PRODI_DOK_MAKS + ' dokumen per unit.');
  }
  var row = [ex ? dokId : idBerikut_(all, 'dok_id', 'DK'), id, jenis, safeCell_(judul), url, tahun, safeCell_(cat), user.email, new Date(), ukuran, tipe];
  if (ex) sh.getRange(ex._row, 1, 1, row.length).setValues([row]); else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  memoReset_();
  log_(user, ex ? 'DOKUMEN_UBAH' : 'DOKUMEN_TAMBAH', '', id, jenis + ': ' + judul);
  return { tersimpan: true, dok_id: row[0], ukuran_otomatis: !!auto };
}
/** Jenis berkas dari tautan: Google Docs/Sheets/Slides/Drive, atau ekstensi (PDF, DOCX, ...); selain itu "Tautan". */
function tipeDok_(url) {
  var u = s_(url).toLowerCase();
  if (/^https?:\/\/docs\.google\.com\/document\//.test(u)) return 'Google Docs';
  if (/^https?:\/\/docs\.google\.com\/spreadsheets\//.test(u)) return 'Google Sheets';
  if (/^https?:\/\/docs\.google\.com\/presentation\//.test(u)) return 'Google Slides';
  var m = u.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/);
  if (m && ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'zip', 'rar', 'jpg', 'jpeg', 'png', 'mp4'].indexOf(m[1]) >= 0) return m[1].toUpperCase();
  if (/^https?:\/\/(drive|docs)\.google\.com\//.test(u)) return 'Berkas Drive';
  return 'Tautan';
}
/**
 * Ukuran berkas otomatis (v1.16): untuk tautan berkas Google Drive yang dapat dibaca akun pemilik skrip.
 * Memerlukan izin Drive (DriveApp); bila izin/berkas tidak tersedia atau berkas Google Docs/Sheets/Slides (ukuran 0), hasilnya null dan ukuran dibiarkan kosong.
 */
function driveIdDariUrl_(url) {
  var m = s_(url).match(/^https?:\/\/drive\.google\.com\/(?:file\/d\/|open\?(?:[^#]*&)?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : '';
}
function ukuranDrive_(url) {
  try {
    if (typeof DriveApp === 'undefined') return null;
    var id = driveIdDariUrl_(url);
    if (!id) return null;
    var f = DriveApp.getFileById(id), b = Number(f.getSize());
    if (!isFinite(b) || b <= 0) return null;
    var kb = Math.max(1, Math.round(b / 1024));
    return kb > 2097152 ? null : { kb: kb, mime: String(f.getMimeType() || '') };
  } catch (err) { return null; }
}
function tipeDariMime_(mime) {
  var m = { 'application/pdf': 'PDF', 'application/msword': 'DOC', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'application/vnd.ms-excel': 'XLS', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX', 'application/vnd.ms-powerpoint': 'PPT',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX', 'text/csv': 'CSV', 'text/plain': 'TXT', 'application/zip': 'ZIP',
    'image/jpeg': 'JPG', 'image/png': 'PNG', 'video/mp4': 'MP4' };
  return m[s_(mime).toLowerCase()] || '';
}
/** Ukuran berkas (opsional) dalam KB: angka positif dengan satuan KB atau MB, maksimum 2 GB. */
function ukuranKbOk_(v, satuan) {
  if (s_(v) === '') return '';
  var n = Number(String(v).replace(',', '.'));
  if (!isFinite(n) || n <= 0) throw fail_('BAD_REQUEST', 'Ukuran berkas harus berupa angka lebih dari 0.');
  var sat = s_(satuan).toUpperCase() || 'KB';
  if (sat !== 'KB' && sat !== 'MB') throw fail_('BAD_REQUEST', 'Satuan ukuran harus KB atau MB.');
  var kb = Math.round(sat === 'MB' ? n * 1024 : n);
  if (kb < 1 || kb > 2097152) throw fail_('BAD_REQUEST', 'Ukuran berkas harus antara 1 KB dan 2 GB.');
  return kb;
}
function actDokumenHapus_(user, p) {
  var unit = aksesUnit_(user, p.unit_id), id = s_(unit.prodi_id);
  wajibPengelola_(user, unit);
  if (!user.izin.kelola_dokumen) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin mengelola dokumen unit.');
  var ex = tabelOpsi_('DokumenProdi').filter(function (r) { return s_(r.dok_id) === s_(p.dok_id) && s_(r.prodi_id) === id; })[0];
  if (!ex) throw fail_('NOT_FOUND', 'Dokumen tidak ditemukan.');
  ss_().getSheetByName('DokumenProdi').deleteRow(ex._row);
  memoReset_();
  log_(user, 'DOKUMEN_HAPUS', '', id, s_(ex.judul));
  return { terhapus: true };
}

function simpanPimpinan_(user, p, unit, jabatan, istilah) {
  var id = s_(unit.prodi_id);
  var nama = teksOk_(p.nama, 'Nama ' + istilah, 100, true), email = emailOpsiOk_(p.email);
  var mulai = tanggalLabel_(p.mulai, 'Tanggal mulai'), selesai = tanggalLabel_(p.selesai, 'Tanggal selesai');
  if (!mulai) throw fail_('BAD_REQUEST', 'Tanggal mulai wajib diisi.');
  if (selesai && selesai < mulai) throw fail_('BAD_REQUEST', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  var sh = sheetTulis_('RiwayatKaprodi');
  var all = readTable_('RiwayatKaprodi'), rkId = s_(p.rk_id), ex = null;
  if (rkId) {
    ex = all.filter(function (r) { return s_(r.rk_id) === rkId && s_(r.prodi_id) === id; })[0];
    if (!ex) throw fail_('NOT_FOUND', 'Riwayat ' + istilah + ' tidak ditemukan.');
  }
  var tabrak = all.map(function (r) { return pimpinanOf_(r, unit.level); }).filter(function (k) {
    if (k.prodi_id !== id || k.jabatan !== jabatan || (ex && k.rk_id === rkId)) return false;
    return mulai <= (k.selesai || '9999-12-31') && k.mulai <= (selesai || '9999-12-31');
  })[0];
  if (tabrak) throw fail_('BAD_REQUEST', 'Masa jabatan bertabrakan dengan ' + tabrak.nama + ' (' + tabrak.mulai + ' s.d. ' + (tabrak.selesai || 'sekarang') +
    '). Isi tanggal selesai jabatan sebelumnya lebih dulu.');
  var row = [ex ? rkId : idBerikut_(all, 'rk_id', 'RK'), id, safeCell_(nama), email, mulai, selesai, safeCell_(teksOk_(p.no_sk, 'Nomor SK', 60)), user.email, new Date(), jabatan];
  setTeksKolom_(sh, 5, 1); setTeksKolom_(sh, 6, 1);
  if (ex) sh.getRange(ex._row, 1, 1, row.length).setValues([row]); else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  memoReset_();
  var kode = unit.level === 'prodi' && jabatan === 'Kaprodi' ? 'KAPRODI' : 'PIMPINAN';
  log_(user, kode + (ex ? '_UBAH' : '_TAMBAH'), '', id, jabatan + ': ' + nama + ' ' + mulai + ' s.d. ' + (selesai || 'sekarang'));
  return { tersimpan: true, rk_id: row[0], jabatan: jabatan };
}
function hapusPimpinan_(user, p, istilah) {
  var id = s_(p.unit_id);
  var ex = tabelOpsi_('RiwayatKaprodi').filter(function (r) { return s_(r.rk_id) === s_(p.rk_id) && s_(r.prodi_id) === id; })[0];
  if (!ex) throw fail_('NOT_FOUND', 'Riwayat ' + istilah + ' tidak ditemukan.');
  ss_().getSheetByName('RiwayatKaprodi').deleteRow(ex._row);
  memoReset_();
  log_(user, istilah === 'Kaprodi' ? 'KAPRODI_HAPUS' : 'PIMPINAN_HAPUS', '', id, s_(ex.nama));
  return { terhapus: true };
}
// Kaprodi (khusus prodi), dipertahankan agar kompatibel dengan v1.10.
function actKaprodiSave_(user, p) {
  var unit = kelolaUnit_(user, p.unit_id);
  if (unit.level !== 'prodi') throw fail_('BAD_REQUEST', 'Hanya unit prodi yang memiliki Kaprodi.');
  return simpanPimpinan_(user, p, unit, 'Kaprodi', 'Kaprodi');
}
function actKaprodiHapus_(user, p) { kelolaUnit_(user, p.unit_id); return hapusPimpinan_(user, p, 'Kaprodi'); }
// Riwayat pimpinan semua tingkat (khusus Admin). Jabatan: lihat JABATAN. Tidak boleh tumpang tindih per jabatan.
function actPimpinanSave_(user, p) {
  var unit = kelolaUnit_(user, p.unit_id);
  var opsi = JABATAN[unit.level];
  var jabatan = s_(p.jabatan) === '' ? opsi[0] : opsi.filter(function (j) { return j.toLowerCase() === s_(p.jabatan).toLowerCase(); })[0];
  if (!jabatan) throw fail_('BAD_REQUEST', 'Jabatan harus salah satu dari: ' + opsi.join(', ') + '.');
  return simpanPimpinan_(user, p, unit, jabatan, 'pimpinan');
}
function actPimpinanHapus_(user, p) { kelolaUnit_(user, p.unit_id); return hapusPimpinan_(user, p, 'pimpinan'); }

// Ringkasan agregat dari profil prodi di bawah unit (jurusan, fakultas, atau universitas).
function agregatUnit_(unit) {
  var prodi = readTable_('Prodi').filter(function (x) {
    return unit.level === 'universitas' || (unit.level === 'fakultas' && s_(x.fakultas_id) === s_(unit.fakultas_id)) ||
      (unit.level === 'jurusan' && s_(x.jurusan_id) === s_(unit.jurusan_id));
  });
  var prof = {};
  tabelOpsi_('ProfilProdi').forEach(function (r) { prof[s_(r.prodi_id)] = profilOf_(r); });
  var jur = readTable_('Jurusan').filter(function (j) { return unit.level === 'universitas' || (unit.level === 'fakultas' && s_(j.fakultas_id) === s_(unit.fakultas_id)); });
  var o = { jml_prodi: prodi.length, jml_jurusan: unit.level === 'jurusan' ? 1 : jur.length,
    jml_fakultas: unit.level === 'universitas' ? readTable_('Fakultas').length : null,
    mhs_aktif: 0, dosen_tetap: 0, tendik: 0, prodi_berprofil: 0, akreditasi: {} };
  AKREDITASI_VALID.forEach(function (a) { o.akreditasi[a] = 0; });
  prodi.forEach(function (x) {
    var p = prof[s_(x.prodi_id)];
    if (!p) return;
    o.prodi_berprofil++;
    ['mhs_aktif', 'dosen_tetap', 'tendik'].forEach(function (k) { if (p[k] !== '') o[k] += Number(p[k]); });
    if (p.akreditasi && o.akreditasi[p.akreditasi] !== undefined) o.akreditasi[p.akreditasi]++;
  });
  return o;
}

/* ---- Pohon unit: universitas > fakultas > jurusan > prodi, dibatasi cakupan pengguna ---- */
function actPohonUnit_(user, p) {
  var cfg = config_(), tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'dashboard', 'Peran Anda tidak memiliki izin melihat dashboard.');
  var data = {};
  LEVEL_VALID.forEach(function (lv) {
    var d = buildDashboard_(tahun, function (x) { return inScope_(user, x, tahun); }, {
      level: lv, onlyFinal: !user.izin.skor_belum_sah, hidePembanding: !user.izin.skor_pembanding, includeRows: true, withJurusan: false });
    d.prodi.forEach(function (r) { data[r.prodi_id] = r; });
  });
  var aktif = {};
  if (user.izin.lihat_borang) {
    var per = {};
    tabelOpsi_('RiwayatKaprodi').forEach(function (r) { var k = s_(r.prodi_id); (per[k] = per[k] || []).push(r); });
    Object.keys(per).forEach(function (uid) {
      if (!data[uid]) return;
      var lv = uid === 'UNIV' ? 'universitas' : (uid.indexOf('FAK:') === 0 ? 'fakultas' : (uid.indexOf('JUR:') === 0 ? 'jurusan' : 'prodi'));
      var ut = jabatanUtama_(lv);
      var a = kaprodiAktif_(per[uid].map(function (r) { return pimpinanOf_(r, lv); }).filter(function (k) { return k.jabatan === ut; }));
      if (a) aktif[uid] = { jabatan: ut, nama: a.nama };
    });
  }
  var node = function (id, level, nama) {
    var r = data[id];
    return { unit_id: id, level: level, nama: nama, akses: !!r, status: r ? r.status : '', progres: r ? r.progres : null,
      skor: r ? r.skor : null, kategori: r ? r.kategori : '', format: r ? r.format : '', pimpinan: aktif[id] || null, anak: [] };
  };
  var root = node('UNIV', 'universitas', cfg.nama);
  var fakNode = {}, jurNode = {};
  readTable_('Fakultas').forEach(function (f) {
    var n = node('FAK:' + s_(f.fakultas_id), 'fakultas', s_(f.nama)); fakNode[s_(f.fakultas_id)] = n; root.anak.push(n);
  });
  readTable_('Jurusan').forEach(function (j) {
    var f = fakNode[s_(j.fakultas_id)]; if (!f) return;
    var n = node('JUR:' + s_(j.jurusan_id), 'jurusan', s_(j.nama)); jurNode[s_(j.jurusan_id)] = n; f.anak.push(n);
  });
  readTable_('Prodi').forEach(function (x) {
    var par = jurNode[s_(x.jurusan_id)] || fakNode[s_(x.fakultas_id)]; if (!par) return;
    par.anak.push(node(s_(x.prodi_id), 'prodi', s_(x.nama) + ' (' + s_(x.jenjang) + ')'));
  });
  // Buang cabang yang seluruhnya di luar cakupan; induk di luar cakupan hanya tampil sebagai nama (akses=false) bila punya anak dalam cakupan.
  var pangkas = function (n) { n.anak = n.anak.filter(pangkas); return n.akses || n.anak.length > 0; };
  pangkas(root);
  var hitung = function (n, a) { a.total++; if (n.akses) a.dalam_cakupan++; if (n.status === 'DISAHKAN') a.disahkan++; n.anak.forEach(function (c) { hitung(c, a); }); return a; };
  return { tahun: tahun, tahunList: cfg.tahunList, pohon: root, ringkasan: hitung(root, { total: 0, dalam_cakupan: 0, disahkan: 0 }) };
}

/* ----- Tindak lanjut temuan ----- */
function tlKategoriOk_(v) {
  var k = TL_KATEGORI.filter(function (x) { return x.toLowerCase() === s_(v).toLowerCase(); })[0];
  if (!k) throw fail_('BAD_REQUEST', 'Kategori temuan harus salah satu dari: ' + TL_KATEGORI.join(', ') + '.');
  return k;
}
function tlTulis_(sh, t, ex) {
  var row = [t.tl_id, t.tahun, t.prodi_id, t.indikator_id, safeCell_(t.kode), safeCell_(t.temuan), t.kategori, safeCell_(t.akar_masalah), safeCell_(t.tindakan),
    safeCell_(t.penanggung_jawab), t.target_selesai, t.status, t.bukti_url, safeCell_(t.catatan_verifikasi), t.dibuat_oleh, t.dibuat_pada, t.diubah_oleh, t.diubah_pada];
  if (ex) sh.getRange(ex._row, 1, 1, row.length).setValues([row]); else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
}
function tlAmbil_(user, p) {
  var ex = tabelOpsi_('TindakLanjut').map(tlOf_).filter(function (t) { return t.tl_id === s_(p.tl_id); })[0];
  if (!ex) throw fail_('NOT_FOUND', 'Tindak lanjut tidak ditemukan.');
  var unit = aksesUnit_(user, ex.prodi_id, ex.tahun);
  return { t: ex, unit: unit };
}

/** Auditor/Supervisor/Admin mencatat temuan (opsional terkait butir) yang perlu ditindaklanjuti. */
function actTlBuat_(user, p) {
  if (!user.izin.catat_temuan) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin mencatat temuan.');
  var tahun = tahunOk_(p.tahun);
  var unit = aksesUnit_(user, p.unit_id, tahun), id = s_(unit.prodi_id);
  var temuan = teksPanjangOk_(p.temuan, 'Temuan', 1000);
  if (!temuan) throw fail_('BAD_REQUEST', 'Temuan wajib diisi.');
  var kat = tlKategoriOk_(p.kategori);
  var iid = s_(p.indikator_id), kode = '';
  if (iid) {
    var d = defsFor_(tahun, unit).filter(function (x) { return x.indikator_id === iid; })[0];
    if (!d) throw fail_('BAD_REQUEST', 'Butir tidak termasuk format borang unit ini pada tahun tersebut.');
    kode = d.kode;
  }
  var target = tanggalLabel_(p.target_selesai, 'Target selesai');
  var sh = sheetTulis_('TindakLanjut');
  var all = readTable_('TindakLanjut').map(tlOf_);
  if (all.filter(function (t) { return t.prodi_id === id && t.tahun === tahun; }).length >= TL_MAKS) throw fail_('LOCKED', 'Maksimal ' + TL_MAKS + ' tindak lanjut per unit per tahun.');
  if (iid && all.some(function (t) { return t.prodi_id === id && t.tahun === tahun && t.indikator_id === iid; })) {
    throw fail_('BAD_REQUEST', 'Butir ' + kode + ' sudah memiliki tindak lanjut pada tahun ini.');
  }
  var now = new Date();
  var t = { tl_id: idBerikut_(readTable_('TindakLanjut'), 'tl_id', 'TL'), tahun: tahun, prodi_id: id, indikator_id: iid, kode: kode, temuan: temuan, kategori: kat,
    akar_masalah: '', tindakan: '', penanggung_jawab: '', target_selesai: target, status: 'BARU', bukti_url: '', catatan_verifikasi: '',
    dibuat_oleh: user.email, dibuat_pada: now, diubah_oleh: user.email, diubah_pada: now };
  setTeksKolom_(sh, 11, 1);
  tlTulis_(sh, t, null);
  memoReset_();
  log_(user, 'TL_BUAT', tahun, id, t.tl_id + ' ' + kat + (kode ? ' ' + kode : ''));
  return { tersimpan: true, tl_id: t.tl_id };
}

/** Ubah isi temuan (pembuat atau admin, selama status Baru). */
function actTlUbahTemuan_(user, p) {
  var r = tlAmbil_(user, p), t = r.t;
  if (!user.izin.catat_temuan || (user.role !== 'admin' && t.dibuat_oleh !== user.email)) throw fail_('FORBIDDEN', 'Hanya pembuat temuan (berizin mencatat temuan) atau Admin yang dapat mengubah temuan.');
  if (t.status !== 'BARU') throw fail_('LOCKED', 'Temuan hanya dapat diubah selama berstatus Baru.');
  t.temuan = teksPanjangOk_(p.temuan, 'Temuan', 1000);
  if (!t.temuan) throw fail_('BAD_REQUEST', 'Temuan wajib diisi.');
  t.kategori = tlKategoriOk_(p.kategori || t.kategori);
  t.target_selesai = p.target_selesai === undefined ? t.target_selesai : tanggalLabel_(p.target_selesai, 'Target selesai');
  t.diubah_oleh = user.email; t.diubah_pada = new Date();
  var sh = sheetTulis_('TindakLanjut'); setTeksKolom_(sh, 11, 1);
  tlTulis_(sh, t, t);
  memoReset_();
  log_(user, 'TL_UBAH_TEMUAN', t.tahun, t.prodi_id, t.tl_id);
  return { tersimpan: true };
}

/**
 * Perkembangan tindak lanjut. aksi:
 *   simpan     — pengisi/koordinator/admin mengisi akar masalah, tindakan, PJ, target, bukti (Baru/Ditolak -> Dalam proses bila tindakan terisi)
 *   selesai    — pengisi/koordinator/admin menyatakan selesai (tindakan wajib) -> Menunggu verifikasi
 *   verifikasi — auditor/supervisor/admin menyetujui -> Terverifikasi
 *   tolak      — auditor/supervisor/admin menolak dengan catatan -> Ditolak (dapat diperbaiki lalu diselesaikan lagi)
 *   buka       — admin membuka kembali tindak lanjut Terverifikasi -> Dalam proses
 */
function actTlAksi_(user, p) {
  var r = tlAmbil_(user, p), t = r.t, unit = r.unit, aksi = s_(p.aksi), now = new Date();
  var sh = sheetTulis_('TindakLanjut'); setTeksKolom_(sh, 11, 1);
  if (aksi === 'simpan' || aksi === 'selesai') {
    wajibPengelola_(user, unit);
    if (!user.izin.isi_tindak_lanjut) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin mengisi tindak lanjut.');
    if (['BARU', 'PROSES', 'DITOLAK'].indexOf(t.status) < 0) throw fail_('LOCKED', 'Tindak lanjut berstatus "' + (TL_STATUS[t.status] || t.status) + '" tidak dapat diubah.');
    t.akar_masalah = teksPanjangOk_(p.akar_masalah === undefined ? t.akar_masalah : p.akar_masalah, 'Akar masalah', 1000);
    t.tindakan = teksPanjangOk_(p.tindakan === undefined ? t.tindakan : p.tindakan, 'Tindakan perbaikan', 1500);
    t.penanggung_jawab = teksOk_(p.penanggung_jawab === undefined ? t.penanggung_jawab : p.penanggung_jawab, 'Penanggung jawab', 100);
    t.target_selesai = p.target_selesai === undefined ? t.target_selesai : tanggalLabel_(p.target_selesai, 'Target selesai');
    t.bukti_url = p.bukti_url === undefined ? t.bukti_url : urlOk_(p.bukti_url, 'Tautan bukti');
    if (aksi === 'selesai') {
      if (!t.tindakan) throw fail_('BAD_REQUEST', 'Isi tindakan perbaikan sebelum menyatakan selesai.');
      if (!t.bukti_url) throw fail_('BAD_REQUEST', 'Tautan bukti pelaksanaan wajib diisi sebelum menyatakan selesai.');
      t.status = 'SELESAI';
    } else {
      t.status = t.tindakan ? 'PROSES' : t.status;
    }
  } else if (aksi === 'verifikasi' || aksi === 'tolak') {
    if (!user.izin.verifikasi_temuan) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki izin memverifikasi tindak lanjut.');
    if (t.status !== 'SELESAI') throw fail_('LOCKED', 'Hanya tindak lanjut berstatus Menunggu verifikasi yang dapat diverifikasi.');
    var cat = teksPanjangOk_(p.catatan, 'Catatan verifikasi', 500);
    if (aksi === 'tolak' && !cat) throw fail_('BAD_REQUEST', 'Catatan wajib diisi saat menolak.');
    t.catatan_verifikasi = cat;
    t.status = aksi === 'verifikasi' ? 'DIVERIFIKASI' : 'DITOLAK';
  } else if (aksi === 'buka') {
    requireAdmin_(user);
    if (t.status !== 'DIVERIFIKASI') throw fail_('LOCKED', 'Hanya tindak lanjut Terverifikasi yang dapat dibuka kembali.');
    t.status = 'PROSES';
  } else throw fail_('BAD_REQUEST', 'Aksi tindak lanjut tidak dikenal.');
  t.diubah_oleh = user.email; t.diubah_pada = now;
  tlTulis_(sh, t, t);
  memoReset_();
  log_(user, 'TL_' + aksi.toUpperCase(), t.tahun, t.prodi_id, t.tl_id + ' -> ' + t.status);
  return { tersimpan: true, status: t.status, status_label: TL_STATUS[t.status] };
}
function actTlHapus_(user, p) {
  var r = tlAmbil_(user, p), t = r.t;
  if (!(user.role === 'admin' || (user.izin.catat_temuan && t.dibuat_oleh === user.email && t.status === 'BARU'))) {
    throw fail_('FORBIDDEN', 'Hanya Admin, atau pembuat temuan selama berstatus Baru, yang dapat menghapus.');
  }
  ss_().getSheetByName('TindakLanjut').deleteRow(t._row);
  memoReset_();
  log_(user, 'TL_HAPUS', t.tahun, t.prodi_id, t.tl_id);
  return { terhapus: true };
}

/** Pemantauan lintas unit dalam cakupan: semua tindak lanjut pada suatu tahun (filter status/unit opsional). */
function actTlList_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'lihat_borang', 'Peran Anda tidak memiliki izin melihat tindak lanjut.');
  var idx = unitIndex_(), ok = {};
  Object.keys(idx).forEach(function (id) { if (inScope_(user, idx[id], tahun)) ok[id] = idx[id]; });
  var fak = {};
  readTable_('Fakultas').forEach(function (f) { fak[s_(f.fakultas_id)] = s_(f.nama); });
  var rows = tabelOpsi_('TindakLanjut').map(tlOf_).filter(function (t) { return t.tahun === tahun && ok[t.prodi_id]; })
    .filter(function (t) { return !s_(p.status) || t.status === s_(p.status); })
    .filter(function (t) { return !s_(p.unit_id) || t.prodi_id === s_(p.unit_id); });
  return {
    tahun: tahun, tahunList: cfg.tahunList, ringkasan: tlRingkas_(rows),
    items: rows.map(function (t) {
      var o = tlPublik_(t), u = ok[t.prodi_id];
      o.unit_nama = s_(u.nama); o.level = u.level; o.fakultas = fak[s_(u.fakultas_id)] || '';
      return o;
    }).sort(function (a, b) { return a.unit_nama.localeCompare(b.unit_nama) || (a.tl_id < b.tl_id ? -1 : 1); }),
    opsi: { tl_kategori: TL_KATEGORI, tl_status: TL_STATUS }
  };
}

