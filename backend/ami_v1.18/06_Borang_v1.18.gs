/**
 * 06_Borang_v1.18.gs — isian, alur persetujuan, status.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Isian & alur ============================ */

function loadProdi_(id) {
  id = s_(id);
  if (id === 'UNIV') return univUnit_();
  if (id.indexOf('FAK:') === 0) {
    var f = readTable_('Fakultas').filter(function (x) { return s_(x.fakultas_id) === id.slice(4); })[0];
    if (!f) throw fail_('NOT_FOUND', 'Fakultas tidak ditemukan.');
    return fakUnit_(f);
  }
  if (id.indexOf('JUR:') === 0) {
    var j = readTable_('Jurusan').filter(function (x) { return s_(x.jurusan_id) === id.slice(4); })[0];
    if (!j) throw fail_('NOT_FOUND', 'Jurusan tidak ditemukan.');
    return jurUnit_(j);
  }
  var p = readTable_('Prodi').filter(function (x) { return s_(x.prodi_id) === id; })[0];
  if (!p) throw fail_('NOT_FOUND', 'Prodi tidak ditemukan.');
  return prodiUnit_(p);
}
// Pengisi borang: Enumerator Prodi untuk borang prodi, Enumerator Fakultas untuk borang fakultas.
// Pengisi borang: Enumerator Prodi (borang prodi), Enumerator Jurusan (borang jurusan), Enumerator Fakultas (borang fakultas).
function isPengisi_(user, unit) { return user.role === ({ fakultas: 'enumerator_fak', jurusan: 'enumerator_jur', universitas: 'enumerator_univ' }[unit.level] || 'enumerator'); }
function nextStatus_(status, unit) {
  if (unit.level === 'fakultas' && status === 'MENUNGGU_SUPERVISOR') return 'MENUNGGU_WADEK';
  if (unit.level === 'jurusan' && status === 'MENUNGGU_SUPERVISOR') return 'MENUNGGU_KAJUR';   // tanpa Koordinator Prodi
  if (unit.level === 'universitas' && status === 'MENUNGGU_SUPERVISOR') return 'MENUNGGU_WAREK';   // Auditor -> Supervisor -> Wakil Rektor
  return NEXT_STATUS[status];
}
function requireAccess_(user, prodi, tahun) {
  if (!user.izin.lihat_borang || !inScope_(user, prodi, tahun)) {
    throw fail_('FORBIDDEN', 'Anda tidak memiliki akses ke prodi ini.');
  }
}
function getAlur_(tahun, prodiId) {
  if (TBL_RO_) return (indeksRO_('Alur')[tahun + '|' + prodiId] || [])[0];
  return readTable_('Alur').filter(function (r) {
    return Number(r.tahun) === tahun && s_(r.prodi_id) === prodiId;
  })[0];
}
function statusOf_(tahun, prodiId) {
  var a = getAlur_(tahun, prodiId);
  return a ? s_(a.status) : 'BELUM_MULAI';
}
function setStatus_(user, tahun, prodiId, status, catatan) {
  var sh = ss_().getSheetByName('Alur');
  var a = getAlur_(tahun, prodiId);
  var row = [tahun, prodiId, status, safeCell_(catatan || ''), user.email, new Date()];
  if (a) sh.getRange(a._row, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
}
function log_(user, aksi, tahun, prodiId, detail) {
  ss_().getSheetByName('Log').appendRow([new Date(), user.email, user.role, aksi, tahun, prodiId, safeCell_(detail || '')]);
}
function isianOf_(tahun, pid) {
  if (TBL_RO_) return (indeksRO_('Isian')[tahun + '|' + pid] || []).slice();
  return readTable_('Isian').filter(function (r) { return Number(r.tahun) === tahun && s_(r.prodi_id) === pid; });
}

function actGetIsian_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  var defs = defsFor_(tahun, prodi), fmLabel = formatLabel_(tahun, prodi);
  var rows = isianOf_(tahun, pid);
  var by = {};
  rows.forEach(function (r) { by[s_(r.indikator_id)] = r; });
  var a = getAlur_(tahun, pid);
  var status = a ? s_(a.status) : (rows.length ? 'DRAFT' : 'BELUM_MULAI');
  var arows = auditOf_(tahun, pid);
  var aby = {};
  arows.forEach(function (r) { aby[s_(r.indikator_id)] = r; });
  var sp = scoreOf_(defs, rows);
  var sc = scoreOf_(defs, mergedRows_(rows, arows));
  var sa = scoreOf_(defs, arows.filter(function (r) { return s_(r.jawaban) !== ''; }));
  var kin = readTable_('KinerjaAuditor').filter(function (r) { return Number(r.tahun) === tahun && s_(r.prodi_id) === pid; });
  var lk = kin.length ? kin[kin.length - 1] : null;
  var showSkor = user.izin.skor_belum_sah || status === 'DISAHKAN';
  var showBanding = showSkor && user.izin.skor_pembanding;
  return {
    tahun: tahun,
    prodi: { prodi_id: pid, nama: s_(prodi.nama), jenjang: s_(prodi.jenjang), level: prodi.level, format: fmLabel },
    status: status,
    penugasan: penugasanInfo_(tahun, pid),
    catatan_terakhir: a ? s_(a.catatan_terakhir) : '',
    diubah_oleh: a ? s_(a.diubah_oleh) : '',
    diubah_pada: a ? fmt_(a.diubah_pada) : '',
    skor: showSkor ? sc.skor : null, kategori: showSkor ? kategori_(sc.skor) : '', progres: sp.progres,
    standar: showSkor ? sc.standar : {},
    skor_prodi: showBanding ? sp.skor : null, skor_audit: showBanding ? sa.skor : null,
    progres_audit: showBanding ? auditProgress_(defs, arows) : null,
    dikembalikan: status === 'MENUNGGU_AUDITOR' && !!lk && s_(lk.keputusan) === 'kembalikan',
    kinerja: lk && user.izin.lihat_kinerja ? { keputusan: s_(lk.keputusan), skor: s_(lk.skor) === '' ? null : Number(lk.skor), catatan: s_(lk.catatan),
      auditor: s_(lk.auditor), supervisor: s_(lk.supervisor), waktu: fmt_(lk.waktu) } : null,
    izin: {
      edit: isPengisi_(user, prodi) && !!user.izin.proses_alur && EDITABLE.indexOf(status) >= 0,
      audit: user.role === 'auditor' && !!user.izin.proses_alur && status === 'MENUNGGU_AUDITOR',
      review: !!user.izin.proses_alur && REVIEW_STATUS[user.role] === status,
      reopen: !!user.izin.buka_kembali && EDITABLE.indexOf(status) < 0
    },
    items: defs.map(function (d) {
      var r = by[d.indikator_id] || {};
      return {
        indikator_id: d.indikator_id, standar: d.standar, kode: d.kode, pernyataan: d.pernyataan,
        bobot: d.bobot, tipe: d.tipe, skor_min: d.skor_min, skor_max: d.skor_max,
        opsi: d.opsi, target: d.target, arah: d.arah,
        jawaban: s_(r.jawaban) === '' ? '' : r.jawaban,
        nilai: !showSkor || s_(r.nilai) === '' ? null : Number(r.nilai),
        catatan: s_(r.catatan), bukti_url: s_(r.bukti_url),
        audit_jawaban: aby[d.indikator_id] && s_(aby[d.indikator_id].jawaban) !== '' ? aby[d.indikator_id].jawaban : '',
        audit_nilai: showSkor && aby[d.indikator_id] && s_(aby[d.indikator_id].nilai) !== '' ? Number(aby[d.indikator_id].nilai) : null,
        temuan: aby[d.indikator_id] ? s_(aby[d.indikator_id].temuan) : ''
      };
    })
  };
}

function actSaveIsian_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  if (!isPengisi_(user, prodi) || !user.izin.proses_alur) throw fail_('FORBIDDEN', 'Hanya Enumerator (Prodi/Fakultas) pemilik borang yang dapat mengisi.');
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  var status = statusOf_(tahun, pid);
  if (EDITABLE.indexOf(status) < 0) {
    throw fail_('LOCKED', 'Borang sedang diproses/sudah disahkan dan tidak dapat diubah.');
  }
  var items = Array.isArray(p.items) ? p.items : [];
  if (!items.length || items.length > 500) throw fail_('BAD_REQUEST', 'Data isian tidak valid.');

  var defById = {};
  defsFor_(tahun, prodi).forEach(function (d) { defById[d.indikator_id] = d; });
  var existing = {};
  var oldAns = {};
  isianOf_(tahun, pid).forEach(function (r) { existing[s_(r.indikator_id)] = r._row; oldAns[s_(r.indikator_id)] = s_(r.jawaban); });

  // Validasi semua butir dulu agar tidak ada tulis sebagian.
  var now = new Date();
  var prepared = items.filter(function (it) { return it && defById[s_(it.indikator_id)]; }).map(function (it) {
    var d = defById[s_(it.indikator_id)];
    var ev = evalJawaban_(d, it.jawaban);
    var url = s_(it.bukti_url).slice(0, 500);
    if (url && !/^https?:\/\//i.test(url)) {
      throw fail_('BAD_REQUEST', 'Tautan bukti harus diawali http:// atau https://');
    }
    var jw = typeof ev.jawaban === 'string' ? safeCell_(ev.jawaban) : ev.jawaban;
    return { iid: d.indikator_id, row: [tahun, pid, d.indikator_id, jw, ev.nilai,
      safeCell_(s_(it.catatan).slice(0, 1000)), safeCell_(url), user.email, now] };
  });

  var sh = ss_().getSheetByName('Isian');
  var add = [];
  prepared.forEach(function (x) {
    if (existing[x.iid]) sh.getRange(existing[x.iid], 1, 1, x.row.length).setValues([x.row]);
    else add.push(x.row);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
  // Jawaban yang berubah membuat nilai audit lamanya tidak berlaku: kosongkan agar diaudit ulang.
  var newAns = {};
  prepared.forEach(function (x) { newAns[x.iid] = s_(x.row[3]); });
  var ash = ss_().getSheetByName('Audit');
  auditOf_(tahun, pid).forEach(function (a) {
    var id = s_(a.indikator_id);
    if (s_(a.jawaban) !== '' && newAns[id] !== undefined && newAns[id] !== oldAns[id]) {
      ash.getRange(a._row, 1, 1, 8).setValues([[tahun, pid, id, '', '', safeCell_(a.temuan), a.diubah_oleh, now]]);
    }
  });
  if (status === 'BELUM_MULAI') setStatus_(user, tahun, pid, 'DRAFT', '');
  log_(user, 'SIMPAN', tahun, pid, prepared.length + ' butir');
  return { tersimpan: prepared.length };
}

function actSubmit_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  if (!isPengisi_(user, prodi) || !user.izin.proses_alur) throw fail_('FORBIDDEN', 'Hanya Enumerator (Prodi/Fakultas) pemilik borang yang dapat mengajukan.');
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  if (EDITABLE.indexOf(statusOf_(tahun, pid)) < 0) throw fail_('STATE', 'Borang sudah diajukan.');
  var sc = scoreOf_(defsFor_(tahun, prodi), isianOf_(tahun, pid));
  if (sc.progres < 100) {
    throw fail_('INCOMPLETE', 'Masih ada butir yang belum diisi (progres ' + sc.progres + '%).');
  }
  setStatus_(user, tahun, pid, 'MENUNGGU_AUDITOR', '');
  log_(user, 'AJUKAN', tahun, pid, 'skor isian ' + sc.skor);
  return { status: 'MENUNGGU_AUDITOR' };
}

function actSaveAudit_(user, p) {
  if (user.role !== 'auditor' || !user.izin.proses_alur) throw fail_('FORBIDDEN', 'Hanya Auditor yang dapat menilai isian.');
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  if (statusOf_(tahun, pid) !== 'MENUNGGU_AUDITOR') {
    throw fail_('LOCKED', 'Borang tidak sedang menunggu audit.');
  }
  var items = Array.isArray(p.items) ? p.items : [];
  if (!items.length || items.length > 500) throw fail_('BAD_REQUEST', 'Data audit tidak valid.');
  var defById = {};
  defsFor_(tahun, prodi).forEach(function (d) { defById[d.indikator_id] = d; });
  var existing = {};
  auditOf_(tahun, pid).forEach(function (r) { existing[s_(r.indikator_id)] = r._row; });

  var now = new Date();
  var prepared = [];
  items.forEach(function (it) {
    var d = it && defById[s_(it.indikator_id)];
    if (!d) return;
    var ev = d.tipe === 'teks' ? { jawaban: '', nilai: '' } : evalJawaban_(d, it.jawaban);
    var temuan = s_(it.temuan).slice(0, 1000);
    if (ev.jawaban === '' && !temuan && !existing[d.indikator_id]) return;
    var jw = typeof ev.jawaban === 'string' ? safeCell_(ev.jawaban) : ev.jawaban;
    prepared.push({ iid: d.indikator_id, row: [tahun, pid, d.indikator_id, jw, ev.nilai, safeCell_(temuan), user.email, now] });
  });
  var sh = ss_().getSheetByName('Audit');
  var add = [];
  prepared.forEach(function (x) {
    if (existing[x.iid]) sh.getRange(existing[x.iid], 1, 1, x.row.length).setValues([x.row]);
    else add.push(x.row);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
  log_(user, 'SIMPAN_AUDIT', tahun, pid, prepared.length + ' butir');
  return { tersimpan: prepared.length, progres_audit: auditProgress_(defsFor_(tahun, prodi), auditOf_(tahun, pid)) };
}

function actReview_(user, p) {
  var need = REVIEW_STATUS[user.role];
  if (!need || !user.izin.proses_alur) throw fail_('FORBIDDEN', 'Peran Anda tidak memiliki wewenang persetujuan.');
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  var status = statusOf_(tahun, pid);
  if (status !== need) throw fail_('STATE', 'Borang ini belum/tidak lagi menunggu persetujuan Anda.');
  var catatan = s_(p.catatan).slice(0, 1000);
  var keputusan = p.keputusan;
  var kin = ss_().getSheetByName('KinerjaAuditor');
  var auditor = (getAlur_(tahun, pid) || {}).diubah_oleh;

  if (keputusan === 'kembalikan') {
    // Supervisor mengembalikan hasil audit ke auditor.
    if (user.role !== 'supervisor') throw fail_('BAD_REQUEST', 'Hanya Supervisor yang dapat mengembalikan ke Auditor.');
    if (catatan.length < 5) throw fail_('BAD_REQUEST', 'Alasan pengembalian wajib diisi (min. 5 karakter).');
    var sk0 = s_(p.skor_kinerja) === '' ? '' : Number(p.skor_kinerja);
    if (sk0 !== '' && !(Number.isInteger(sk0) && sk0 >= 1 && sk0 <= 4)) throw fail_('BAD_REQUEST', 'Skor kinerja harus bilangan bulat 1–4.');
    kin.appendRow([tahun, pid, s_(auditor).toLowerCase(), 'kembalikan', sk0, safeCell_(catatan), user.email, new Date()]);
    setStatus_(user, tahun, pid, 'MENUNGGU_AUDITOR', catatan);
    log_(user, 'KEMBALIKAN_AUDIT', tahun, pid, catatan);
    return { status: 'MENUNGGU_AUDITOR' };
  }
  if (keputusan === 'tolak') {
    if (user.role === 'supervisor') throw fail_('BAD_REQUEST', 'Supervisor mengembalikan hasil audit ke Auditor (pilih "kembalikan").');
    if (catatan.length < 5) throw fail_('BAD_REQUEST', 'Alasan penolakan wajib diisi (min. 5 karakter).');
    setStatus_(user, tahun, pid, 'REVISI', catatan);
    log_(user, 'TOLAK', tahun, pid, catatan);
    return { status: 'REVISI' };
  }
  if (keputusan === 'setuju') {
    if (user.role === 'auditor') {
      var defs = defsFor_(tahun, prodi), done = {};
      auditOf_(tahun, pid).forEach(function (a) { if (s_(a.jawaban) !== '') done[s_(a.indikator_id)] = true; });
      var missing = defs.filter(function (d) { return d.tipe !== 'teks' && !done[d.indikator_id]; })
        .map(function (d) { return d.kode; });
      if (missing.length) {
        throw fail_('INCOMPLETE', 'Masih ada butir yang belum dinilai audit: ' + missing.slice(0, 10).join(', ') + (missing.length > 10 ? ', …' : '') + '.');
      }
    }
    if (user.role === 'supervisor') {
      var sk = Number(p.skor_kinerja);
      if (!(Number.isInteger(sk) && sk >= 1 && sk <= 4)) throw fail_('BAD_REQUEST', 'Skor kinerja auditor wajib diisi (bilangan bulat 1–4).');
      kin.appendRow([tahun, pid, s_(auditor).toLowerCase(), 'setuju', sk, safeCell_(catatan), user.email, new Date()]);
    }
    var next = nextStatus_(status, prodi);
    setStatus_(user, tahun, pid, next, catatan);
    log_(user, user.role === 'auditor' ? 'AUDIT_SELESAI' : 'SETUJU', tahun, pid,
      user.role === 'supervisor' ? 'kinerja auditor ' + Number(p.skor_kinerja) + '/4. ' + (catatan || 'tanpa catatan') : (catatan || 'tanpa catatan'));
    if (next === 'DISAHKAN') clearPublicYear_(tahun);
    return { status: next };
  }
  throw fail_('BAD_REQUEST', 'Keputusan harus "setuju", "tolak", atau "kembalikan".');
}

function actReopen_(user, p) {
  requireIzin_(user, 'buka_kembali', 'Peran Anda tidak memiliki izin membuka kembali borang.');
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  if (!inScope_(user, prodi, tahun)) throw fail_('FORBIDDEN', 'Anda tidak memiliki akses ke prodi ini.');
  var pid = s_(prodi.prodi_id);
  var catatan = s_(p.catatan).slice(0, 1000);
  if (catatan.length < 5) throw fail_('BAD_REQUEST', 'Alasan membuka kembali wajib diisi.');
  if (EDITABLE.indexOf(statusOf_(tahun, pid)) >= 0) throw fail_('STATE', 'Borang sudah dapat diedit.');
  setStatus_(user, tahun, pid, 'REVISI', catatan);
  log_(user, 'BUKA_KEMBALI', tahun, pid, catatan);
  clearPublicYear_(tahun);
  return { status: 'REVISI' };
}

function actRiwayat_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var prodi = loadProdi_(p.prodi_id);
  requireAccess_(user, prodi, tahun);
  var pid = s_(prodi.prodi_id);
  var rows = readTable_('Log').filter(function (r) {
    return Number(r.tahun) === tahun && s_(r.prodi_id) === pid && r.aksi !== 'SIMPAN' && r.aksi !== 'SIMPAN_AUDIT';
  });
  return rows.slice(-100).reverse().map(function (r) {
    return { waktu: fmt_(r.waktu), email: s_(r.email), role: s_(r.role), aksi: s_(r.aksi), detail: s_(r.detail) };
  });
}

