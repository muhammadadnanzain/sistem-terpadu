/**
 * 11_Setup_v1.18.gs — setupSheets, data contoh, migrasi (dijalankan manual).
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Setup (jalankan manual dari editor) ============================ */

/** Membuat semua sheet + header + data awal contoh. Aman dijalankan ulang (tidak menimpa data). */
function setupSheets() {
  var ss = ss_();
  Object.keys(SHEETS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
  var th = new Date().getFullYear();
  seed_('Config', [
    ['NAMA_INSTITUSI', 'Universitas Contoh'],
    ['TAHUN_AKTIF', th],
    ['TAHUN_LIST', (th - 1) + ',' + th],
    ['PUBLIC_LEVEL', 'fakultas']
  ]);
  var mb = terapkanKunci_(matrixBawaan_());
  seed_('Izin', ROLES_VALID.map(function (r) { return [r].concat(IZIN_KEYS.map(function (k) { return mb[r][k]; })); }));
  seed_('Format', [
    ['FM01', 'AMI Prodi S1', 'prodi', 'S1', th, '', true, '', false],
    ['FM02', 'AMI Prodi S2', 'prodi', 'S2', th, '', true, '', false],
    ['FM03', 'AMI Fakultas', 'fakultas', '', th, '', true, '', false],
    ['FM04', 'AMI Jurusan', 'jurusan', '', th, '', true, '', false],
    ['FM05', 'AMI Universitas', 'universitas', '', th, '', true, '', false]
  ]);
  seed_('Fakultas', [['F01', 'Fakultas Contoh A', ''], ['F02', 'Fakultas Contoh B', '']]);
  seed_('Jurusan', [
    ['J01', 'Jurusan Contoh A1', 'F01'], ['J02', 'Jurusan Contoh A2', 'F01'], ['J03', 'Jurusan Contoh B1', 'F02']
  ]);
  seed_('Prodi', [
    ['P01', 'Prodi Contoh 1', 'S1', 'J01', 'F01', ''],
    ['P02', 'Prodi Contoh 2', 'S1', 'J01', 'F01', ''],
    ['P03', 'Prodi Contoh 3', 'S2', 'J02', 'F01', ''],
    ['P04', 'Prodi Contoh 4', 'S1', 'J03', 'F02', ''],
    ['P05', 'Prodi Contoh 5', 'S1', 'J03', 'F02', '']
  ]);
  // indikator_id, standar, kode, pernyataan, bobot, aktif, tipe, skor_min, skor_max, opsi, target, arah, urutan, tahun_mulai, tahun_akhir
  seed_('Indikator', [
    ['I01', 'Visi & Misi', 'A1', 'Visi, misi, tujuan, dan strategi prodi terdokumentasi dan tersosialisasi.', 1, true, 'skala', 1, 4, '', '', '', 1, '', '', ''],
    ['I02', 'Visi & Misi', 'A2', 'Visi prodi selaras dengan visi fakultas dan universitas.', 1, true, 'pilihan', '', '', 'Ya=1;Tidak=0', '', '', 2, '', '', ''],
    ['I03', 'Visi & Misi', 'A3', 'Capaian tujuan prodi dimonitor secara berkala.', 1, true, 'skala', 1, 4, 'Tidak ada=1;Ada sebagian=2;Ada lengkap=3;Ada dan dievaluasi=4', '', '', 3, '', '', ''],
    ['I04', 'Pendidikan', 'B1', 'Kurikulum ditinjau secara berkala dan melibatkan pemangku kepentingan.', 2, true, 'skala', 1, 4, '', '', '', 4, '', '', ''],
    ['I05', 'Pendidikan', 'B2', 'Persentase mata kuliah yang memiliki RPS lengkap (%).', 2, true, 'angka', '', '', '', 100, 'naik', 5, '', '', ''],
    ['I06', 'Pendidikan', 'B3', 'Rasio mahasiswa terhadap dosen tetap.', 2, true, 'angka', '', '', '', 25, 'turun', 6, '', '', ''],
    ['I07', 'Penelitian', 'C1', 'Kualitas roadmap penelitian prodi (skala 1–5).', 1, true, 'skala', 1, 5, '', '', '', 7, '', '', ''],
    ['I08', 'Penelitian', 'C2', 'Jumlah publikasi terindeks dosen per tahun.', 1, true, 'angka', '', '', '', 10, 'naik', 8, '', '', ''],
    ['I09', 'Penelitian', 'C3', 'Mahasiswa dilibatkan dalam penelitian dosen.', 1, true, 'pilihan', '', '', 'Ya=1;Tidak=0', '', '', 9, '', '', ''],
    ['I10', 'Pengabdian', 'D1', 'Roadmap pengabdian kepada masyarakat tersedia dan dijalankan.', 1, true, 'skala', 1, 4, '', '', '', 10, '', '', ''],
    ['I11', 'Pengabdian', 'D2', 'Jumlah mitra eksternal kegiatan pengabdian.', 1, true, 'angka', '', '', '', 5, 'naik', 11, '', '', ''],
    ['I12', 'Pengabdian', 'D3', 'Uraikan diseminasi dan dokumentasi hasil pengabdian (tidak dinilai).', 1, true, 'teks', '', '', '', '', '', 12, '', '', ''],
    // Butir khusus format S2 (FM02)
    ['I13', 'Pendidikan', 'B4', 'Kualitas bimbingan tesis dan ujian tesis.', 2, true, 'skala', 1, 4, '', '', '', 13, '', '', 'FM02'],
    ['I14', 'Penelitian', 'C4', 'Publikasi mahasiswa S2 pada jurnal terindeks per tahun.', 1, true, 'angka', '', '', '', 1, 'naik', 14, '', '', 'FM02'],
    // Butir borang fakultas (FM03)
    ['I15', 'Tata Kelola Fakultas', 'F1', 'Fakultas memiliki renstra dan renop yang dievaluasi tahunan.', 2, true, 'skala', 1, 4, '', '', '', 15, '', '', 'FM03'],
    ['I16', 'Tata Kelola Fakultas', 'F2', 'Fakultas melaksanakan siklus PPEPP dan rapat tinjauan manajemen.', 2, true, 'pilihan', '', '', 'Ya=1;Tidak=0', '', '', 16, '', '', 'FM03'],
    ['I17', 'Sumber Daya Fakultas', 'F3', 'Persentase prodi terakreditasi minimal Baik (%).', 2, true, 'angka', '', '', '', 100, 'naik', 17, '', '', 'FM03'],
    ['I18', 'Sumber Daya Fakultas', 'F4', 'Uraikan tindak lanjut temuan AMI tahun sebelumnya (tidak dinilai).', 1, true, 'teks', '', '', '', '', '', 18, '', '', 'FM03'],
    // Butir borang jurusan (FM04)
    ['I19', 'Tata Kelola Jurusan', 'J1', 'Jurusan memiliki rencana kerja yang dipantau tiap semester.', 2, true, 'skala', 1, 4, '', '', '', 19, '', '', 'FM04'],
    ['I20', 'Tata Kelola Jurusan', 'J2', 'Jurusan mengoordinasikan kurikulum antarprodi secara berkala.', 2, true, 'pilihan', '', '', 'Ya=1;Tidak=0', '', '', 20, '', '', 'FM04'],
    ['I21', 'Sumber Daya Jurusan', 'J3', 'Jumlah kegiatan bersama antarprodi dalam jurusan per tahun.', 1, true, 'angka', '', '', '', 4, 'naik', 21, '', '', 'FM04'],
    ['I22', 'Sumber Daya Jurusan', 'J4', 'Uraikan pemanfaatan sarana bersama jurusan (tidak dinilai).', 1, true, 'teks', '', '', '', '', '', 22, '', '', 'FM04'],
    // Butir borang universitas (FM05)
    ['I23', 'Tata Kelola Universitas', 'U1', 'Universitas memiliki renstra yang dievaluasi tahunan.', 2, true, 'skala', 1, 4, '', '', '', 23, '', '', 'FM05'],
    ['I24', 'Tata Kelola Universitas', 'U2', 'Universitas menjalankan siklus PPEPP di seluruh fakultas.', 2, true, 'pilihan', '', '', 'Ya=1;Tidak=0', '', '', 24, '', '', 'FM05'],
    ['I25', 'Sumber Daya Universitas', 'U3', 'Persentase prodi terakreditasi minimal Baik (%).', 2, true, 'angka', '', '', '', 100, 'naik', 25, '', '', 'FM05'],
    ['I26', 'Sumber Daya Universitas', 'U4', 'Uraikan capaian utama universitas tahun ini (tidak dinilai).', 1, true, 'teks', '', '', '', '', '', 26, '', '', 'FM05']
  ]);
  var me = '';
  try { me = Session.getEffectiveUser().getEmail(); } catch (e) { /* abaikan */ }
  seed_('Users', [
    [me || 'admin@contoh.ac.id', 'Admin Sistem', 'admin', '', '', '', true],
    ['enumerator.p1@contoh.ac.id', 'Enumerator Prodi 1', 'enumerator', 'P01', '', '', true],
    ['enumerator.f01@contoh.ac.id', 'Enumerator Fakultas A', 'enumerator_fak', '', '', 'F01', true],
    ['enumerator.j01@contoh.ac.id', 'Enumerator Jurusan A1', 'enumerator_jur', '', 'J01', '', true],
    ['enumerator.u@contoh.ac.id', 'Enumerator Universitas', 'enumerator_univ', '', '', '', true],
    ['auditor.fak@contoh.ac.id', 'Auditor Fakultas A-B + Univ', 'auditor', 'UNIV', '', 'F01,F02', true],
    ['auditor.a@contoh.ac.id', 'Auditor A (Prodi 1-3)', 'auditor', 'P01,P02,P03', '', '', true],
    ['auditor.b@contoh.ac.id', 'Auditor B (Prodi 4-5)', 'auditor', 'P04,P05', '', '', true],
    ['supervisor@contoh.ac.id', 'Supervisor Audit', 'supervisor', '', '', '', true],
    ['koordinator.p1@contoh.ac.id', 'Koordinator Prodi 1', 'koordinator', 'P01', '', '', true],
    ['kajur.j01@contoh.ac.id', 'Ketua Jurusan A1', 'kajur', '', 'J01', '', true],
    ['wadek.f01@contoh.ac.id', 'Wakil Dekan Akademik Fak. A', 'wadek', '', '', 'F01', true],
    ['warek@contoh.ac.id', 'Wakil Rektor', 'warek', '', '', '', true],
    ['viewer@contoh.ac.id', 'Pengguna di Luar Hirarki', 'viewer', '', '', '', true]
  ]);
}

function seed_(name, rows) {
  var sh = ss_().getSheetByName(name);
  if (sh.getLastRow() > 1) return;
  sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function contohJawaban_(d, level) {
  switch (d.tipe) {
    case 'skala': return Math.max(d.skor_min, Math.min(d.skor_max, Math.round(d.skor_max * level)));
    case 'pilihan': {
      var mx = Math.max.apply(null, d.opsi.map(function (o) { return o.nilai; }));
      var best = d.opsi.slice().sort(function (a, b) { return Math.abs(a.nilai - level * mx) - Math.abs(b.nilai - level * mx); })[0];
      return best.label;
    }
    case 'angka': return round2_(d.arah === 'turun' ? d.target / Math.max(level, 0.1) : d.target * level);
    default: return 'Contoh uraian kegiatan.';
  }
}

/** OPSIONAL — hanya untuk demo: mengisi data contoh agar dashboard tidak kosong. Jangan dijalankan di data produksi. */
function isiDataContoh() {
  var cfg = config_();
  var tahun = cfg.tahunAktif;
  var prodi = readTable_('Prodi').map(prodiUnit_);
  // [status, tingkat isian prodi, bagian terisi, tingkat nilai audit (null = belum diaudit)]
  var plan = [['DISAHKAN', 0.85, 1, 0.8], ['MENUNGGU_AUDITOR', 0.7, 1, null], ['MENUNGGU_SUPERVISOR', 0.6, 1, 0.55],
              ['DRAFT', 0.5, 0.5, null], ['REVISI', 0.75, 1, null]];
  var rows = [], arows = [], now = new Date();
  var alur = ss_().getSheetByName('Alur');
  var units = prodi.slice(0, plan.length).concat(fakultasUnits_().slice(0, 2)).concat(jurusanUnits_().slice(0, 2)).concat([univUnit_()]);
  // Borang fakultas: F01 disahkan (sudah diaudit), F02 menunggu auditor.
  plan = plan.concat([['DISAHKAN', 0.85, 1, 0.8], ['MENUNGGU_AUDITOR', 0.7, 1, null]]);
  // Borang jurusan: J01 menunggu Kajur (sudah diaudit), J02 masih draft.
  plan = plan.concat([['MENUNGGU_KAJUR', 0.75, 1, 0.7], ['DRAFT', 0.5, 0.5, null]]);
  // Borang universitas: menunggu Wakil Rektor (sudah diaudit).
  plan = plan.concat([['MENUNGGU_WAREK', 0.8, 1, 0.75]]);
  units.forEach(function (p, i) {
    var defs = defsFor_(tahun, p);
    var n = Math.ceil(defs.length * plan[i][2]);
    defs.slice(0, n).forEach(function (d) {
      var ev = evalJawaban_(d, contohJawaban_(d, plan[i][1]));
      rows.push([tahun, s_(p.prodi_id), d.indikator_id, ev.jawaban, ev.nilai, 'Data contoh', '', 'contoh@sistem', now]);
      if (plan[i][3] !== null && d.tipe !== 'teks') {
        var ea = evalJawaban_(d, contohJawaban_(d, plan[i][3]));
        arows.push([tahun, s_(p.prodi_id), d.indikator_id, ea.jawaban, ea.nilai, 'Sesuai bukti yang dilampirkan.', p.level === 'prodi' ? 'auditor.a@contoh.ac.id' : 'auditor.fak@contoh.ac.id', now]);
      }
    });
    alur.appendRow([tahun, s_(p.prodi_id), plan[i][0],
      plan[i][0] === 'REVISI' ? 'Mohon lengkapi bukti dokumen.' : '', 'contoh@sistem', now]);
  });
  if (rows.length) {
    var sh = ss_().getSheetByName('Isian');
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  if (arows.length) {
    var ash = ss_().getSheetByName('Audit');
    ash.getRange(ash.getLastRow() + 1, 1, arows.length, arows[0].length).setValues(arows);
  }
  // Contoh penilaian kinerja auditor untuk prodi yang sudah disahkan.
  var kin = ss_().getSheetByName('KinerjaAuditor');
  kin.appendRow([tahun, s_(prodi[0].prodi_id), 'auditor.a@contoh.ac.id', 'setuju', 3,
    'Audit lengkap dan tepat waktu.', 'supervisor@contoh.ac.id', now]);
  kin.appendRow([tahun, 'FAK:F01', 'auditor.fak@contoh.ac.id', 'setuju', 4,
    'Audit fakultas lengkap.', 'supervisor@contoh.ac.id', now]);
}

/**
 * Migrasi dari v1.0 -> v1.1 (jalankan SEKALI bila sudah ada data v1.0).
 *  - Indikator: semua butir menjadi tipe "skala" 1–4
 *  - Isian: kolom "skor" menjadi "jawaban" + "nilai" (= skor / 4)
 * Cadangkan spreadsheet (File > Make a copy) sebelum menjalankan.
 */
function migrasiDariV10() {
  var ss = ss_();
  var hasil = [];
  var nonEmpty = function (r) { return r.some(function (c) { return c !== ''; }); };

  var ind = ss.getSheetByName('Indikator');
  var iv = ind.getDataRange().getValues();
  if (iv.length && iv[0].map(String).indexOf('tipe') < 0) {
    var ih = iv[0].map(String);
    var irows = iv.slice(1).filter(nonEmpty).map(function (r, i) {
      var o = {}; ih.forEach(function (k, j) { o[k] = r[j]; });
      return [o.indikator_id, o.standar, o.kode, o.pernyataan, o.bobot, o.aktif, 'skala', 1, 4, '', '', '', i + 1, '', ''];
    });
    ind.clear();
    ind.getRange(1, 1, 1, SHEETS.Indikator.length).setValues([SHEETS.Indikator]).setFontWeight('bold');
    if (irows.length) ind.getRange(2, 1, irows.length, irows[0].length).setValues(irows);
    hasil.push('Indikator: ' + irows.length + ' butir');
  }

  var isi = ss.getSheetByName('Isian');
  var sv = isi.getDataRange().getValues();
  if (sv.length && sv[0].map(String).indexOf('jawaban') < 0) {
    var sh = sv[0].map(String);
    var srows = sv.slice(1).filter(nonEmpty).map(function (r) {
      var o = {}; sh.forEach(function (k, j) { o[k] = r[j]; });
      var sk = s_(o.skor) === '' ? '' : Number(o.skor);
      return [o.tahun, o.prodi_id, o.indikator_id, sk, sk === '' ? '' : round4_(sk / 4),
        o.catatan, o.bukti_url, o.diubah_oleh, o.diubah_pada];
    });
    isi.clear();
    isi.getRange(1, 1, 1, SHEETS.Isian.length).setValues([SHEETS.Isian]).setFontWeight('bold');
    if (srows.length) isi.getRange(2, 1, srows.length, srows[0].length).setValues(srows);
    hasil.push('Isian: ' + srows.length + ' baris');
  }
  return hasil.length ? hasil.join('; ') : 'Tidak ada yang perlu dimigrasi.';
}

/**
 * Migrasi dari v1.1 -> v1.3 (jalankan SEKALI bila sudah ada data v1.1). Aman dijalankan ulang.
 *  - Membuat sheet baru: Audit, KinerjaAuditor, dan Izin (nilai bawaan) (struktur Indikator, Isian, Alur tidak berubah)
 *  - Tambahkan sendiri pengguna berperan "auditor" dan "supervisor" di sheet Users
 * Borang yang SUDAH DISAHKAN tetap sah (skor resmi memakai isian prodi karena belum ada nilai audit).
 * Borang yang masih dalam proses persetujuan dapat dikembalikan ke tahap audit dengan kembalikanProsesKeAuditor().
 */
function migrasiDariV11() {
  var ss = ss_(), dibuat = [];
  ['Audit', 'KinerjaAuditor', 'Izin'].forEach(function (name) {
    if (ss.getSheetByName(name)) return;
    var sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (name === 'Izin') {
      var mb = terapkanKunci_(matrixBawaan_());
      var rows = ROLES_VALID.map(function (r) { return [r].concat(IZIN_KEYS.map(function (k) { return mb[r][k]; })); });
      sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    }
    dibuat.push(name);
  });
  return dibuat.length ? 'Sheet dibuat: ' + dibuat.join(', ') : 'Tidak ada yang perlu dimigrasi.';
}

/** Migrasi dari v1.2 -> v1.3: membuat sheet "Izin" berisi nilai bawaan (perilaku sama seperti v1.2). Aman diulang. */
function migrasiDariV12() { return migrasiDariV11(); }

/**
 * Migrasi dari v1.3 -> v1.4 (jalankan SEKALI; aman diulang):
 *  - Sheet baru "Format" (kosong: perilaku sama seperti v1.3, semua prodi memakai butir umum)
 *  - Sheet "Indikator": kolom baru "format_id" di kolom ke-16 (dikosongkan = butir umum)
 *  - Sheet "Izin": baris untuk peran baru "enumerator_fak"
 */
function migrasiDariV13() {
  var ss = ss_(), hasil = [];
  if (!ss.getSheetByName('Format')) {
    var f = ss.insertSheet('Format');
    f.getRange(1, 1, 1, SHEETS.Format.length).setValues([SHEETS.Format]).setFontWeight('bold');
    f.setFrozenRows(1);
    hasil.push('sheet Format dibuat');
  }
  var ind = ss.getSheetByName('Indikator');
  var h = (ind.getDataRange().getValues()[0] || []).map(String);
  if (h.indexOf('format_id') < 0) {
    ind.getRange(1, h.length + 1, 1, 1).setValues([['format_id']]).setFontWeight('bold');
    hasil.push('kolom format_id ditambahkan di Indikator');
  }
  var iz = ss.getSheetByName('Izin');
  if (iz && !readTable_('Izin').some(function (r) { return s_(r.peran) === 'enumerator_fak'; })) {
    var mb = terapkanKunci_(matrixBawaan_());
    iz.appendRow(['enumerator_fak'].concat(IZIN_KEYS.map(function (k) { return mb.enumerator_fak[k]; })));
    hasil.push('izin enumerator_fak ditambahkan');
  }
  return hasil.length ? hasil.join('; ') : 'Tidak ada yang perlu dimigrasi.';
}

/**
 * Migrasi dari v1.4 -> v1.5 (jalankan SEKALI; aman diulang): menambah kolom "kategori" pada sheet Fakultas, Prodi, dan Format.
 */
function migrasiDariV14() {
  var hasil = [];
  ['Fakultas', 'Prodi', 'Format'].forEach(function (n) {
    var sh = ss_().getSheetByName(n);
    if (!sh) { if (n === 'Format') return; throw fail_('SERVER', 'Sheet ' + n + ' tidak ada.'); }
    var h = (sh.getDataRange().getValues()[0] || []).map(String);
    if (h.indexOf('kategori') < 0) { ensureHeaders_(n); hasil.push('kolom kategori ditambahkan di ' + n); }
  });
  return hasil.length ? hasil.join('; ') : 'Tidak ada yang perlu dimigrasi.';
}

/** Migrasi dari v1.5 -> v1.6 (jalankan SEKALI; aman diulang): menambah kolom "tambahan" pada sheet Format. */
function migrasiDariV15() {
  var sh = ss_().getSheetByName('Format');
  if (!sh) return 'Sheet Format belum ada. Jalankan migrasiDariV13() lebih dulu.';
  var h = (sh.getDataRange().getValues()[0] || []).map(String);
  if (h.indexOf('kategori') < 0 || h.indexOf('tambahan') < 0) { ensureHeaders_('Format'); return 'kolom kategori/tambahan ditambahkan di Format'; }
  return 'Tidak ada yang perlu dimigrasi.';
}

/** Migrasi dari v1.6 -> v1.7 (jalankan SEKALI; aman diulang): membuat sheet Penugasan. */
function migrasiDariV16() {
  var ss = ss_();
  if (ss.getSheetByName('Penugasan')) return 'Tidak ada yang perlu dimigrasi.';
  var sh = ss.insertSheet('Penugasan');
  sh.getRange(1, 1, 1, SHEETS.Penugasan.length).setValues([SHEETS.Penugasan]).setFontWeight('bold');
  sh.setFrozenRows(1);
  return 'Sheet Penugasan dibuat.';
}

/** Migrasi dari v1.7 -> v1.8 (jalankan SEKALI; aman diulang): membuat sheet ProfilProdi, DokumenProdi, RiwayatKaprodi, TindakLanjut. */
function migrasiDariV17() {
  var ss = ss_(), dibuat = [];
  ['ProfilProdi', 'DokumenProdi', 'RiwayatKaprodi', 'TindakLanjut'].forEach(function (name) {
    if (ss.getSheetByName(name)) return;
    var sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    dibuat.push(name);
  });
  return dibuat.length ? 'Sheet dibuat: ' + dibuat.join(', ') + '.' : 'Tidak ada yang perlu dimigrasi.';
}

/** Migrasi dari v1.8 -> v1.9 (OPSIONAL; aman diulang): menambahkan kolom lima izin baru ke sheet Izin tanpa mengubah izin yang sudah diatur. */
function migrasiDariV18() {
  if (!ss_().getSheetByName('Izin')) return 'Sheet Izin belum ada; jalankan setupSheets().';
  memoReset_();
  var m = izinMatrix_();
  tulisIzin_(m);
  memoReset_();
  return 'Sheet Izin diperbarui dengan ' + IZIN_KEYS.length + ' izin.';
}

/** OPSIONAL: borang v1.1 yang sedang menunggu Koordinator/Kajur/Wadek/Warek dikembalikan ke tahap Auditor. */
function kembalikanProsesKeAuditor() {
  var sh = ss_().getSheetByName('Alur');
  var n = 0;
  readTable_('Alur').forEach(function (r) {
    if (['MENUNGGU_KOORDINATOR', 'MENUNGGU_KAJUR', 'MENUNGGU_WADEK', 'MENUNGGU_WAREK'].indexOf(s_(r.status)) < 0) return;
    sh.getRange(r._row, 3, 1, 4).setValues([['MENUNGGU_AUDITOR', 'Menunggu audit (alur v1.2).', 'migrasi@sistem', new Date()]]);
    n++;
  });
  clearPublicCache_();
  return n + ' borang dikembalikan ke tahap Auditor.';
}


/**
 * OPSIONAL — migrasi dari v1.9 ke v1.10 (jalankan SEKALI; cadangkan spreadsheet dulu).
 *  - Sheet "Izin": ditambah baris peran "enumerator_jur" (izin bawaan sama seperti Enumerator Fakultas); izin lain tidak berubah.
 * Tanpa migrasi pun sistem tetap berjalan (peran yang belum ada barisnya memakai nilai bawaan).
 * Format level "jurusan" dan pengguna Enumerator Jurusan dibuat sendiri oleh Admin di tab Format Borang dan Pengguna.
 */
function migrasiDariV19() {
  var hasil = [];
  if (ss_().getSheetByName('Izin')) {
    tulisIzin_(izinMatrix_());
    hasil.push('sheet Izin ditulis ulang dengan ' + ROLES_VALID.length + ' peran');
  }
  memoReset_(); clearPublicCache_();
  return hasil.length ? hasil.join('; ') : 'tidak ada yang perlu dimigrasi';
}


/**
 * OPSIONAL — migrasi dari v1.10 ke v1.11 (jalankan SEKALI; aman diulang; cadangkan spreadsheet dulu).
 *  - RiwayatKaprodi: kolom "jabatan" (baris lama = pimpinan utama unit)
 *  - ProfilProdi: kolom "sarana" dan "website"
 *  - Izin: baris peran "enumerator_univ"
 * Tanpa migrasi, kolom baru ditambahkan otomatis saat data pertama disimpan.
 */
function migrasiDariV110() {
  var hasil = [];
  ['RiwayatKaprodi', 'ProfilProdi'].forEach(function (n) {
    if (ss_().getSheetByName(n)) { ensureHeaders_(n); hasil.push('kolom ' + n + ' dilengkapi'); }
  });
  if (ss_().getSheetByName('Izin')) { tulisIzin_(izinMatrix_()); hasil.push('sheet Izin ditulis ulang dengan ' + ROLES_VALID.length + ' peran'); }
  memoReset_();
  return hasil.length ? hasil.join('; ') : 'tidak ada yang perlu dimigrasi';
}

