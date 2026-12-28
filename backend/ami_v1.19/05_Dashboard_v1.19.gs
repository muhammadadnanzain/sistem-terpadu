/**
 * 05_Dashboard_v1.18.gs — dashboard, rekap, hasil audit per auditor.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ Dashboard ============================ */

function group_(rows, keyFn, nameFn) {
  var g = {}, keys = [];
  rows.forEach(function (r) {
    var k = keyFn(r);
    if (!g[k]) { g[k] = { id: k, nama: nameFn(r), total: 0, disahkan: 0, s: [] }; keys.push(k); }
    g[k].total++;
    if (r.status === 'DISAHKAN') g[k].disahkan++;
    if (r.skor !== null) g[k].s.push(r.skor);
  });
  return keys.map(function (k) {
    var o = g[k];
    return { id: o.id, nama: o.nama, total: o.total, disahkan: o.disahkan, rata: avg_(o.s) };
  });
}

/**
 * opt.onlyFinal     : skor hanya ditampilkan untuk prodi berstatus DISAHKAN
 * opt.includeRows   : sertakan baris per prodi
 * opt.rowsOnlyFinal : baris per prodi hanya yang DISAHKAN (dashboard umum tingkat prodi)
 * opt.withJurusan   : sertakan agregat per jurusan
 */
function buildDashboard_(tahun, scopeFn, opt) {
  var level = levelOf_(opt.level);
  var prodi = unitsByLevel_(level).filter(scopeFn);
  var fak = {}, jur = {};
  readTable_('Fakultas').forEach(function (f) { fak[s_(f.fakultas_id)] = s_(f.nama); });
  readTable_('Jurusan').forEach(function (j) { jur[s_(j.jurusan_id)] = s_(j.nama); });
  var alur = {};
  readTable_('Alur').forEach(function (r) { if (Number(r.tahun) === tahun) alur[s_(r.prodi_id)] = r; });
  var isianBy = {}, auditBy = {};
  readTable_('Isian').forEach(function (r) {
    if (Number(r.tahun) !== tahun) return;
    var k = s_(r.prodi_id);
    (isianBy[k] = isianBy[k] || []).push(r);
  });
  readTable_('Audit').forEach(function (r) {
    if (Number(r.tahun) !== tahun) return;
    var k = s_(r.prodi_id);
    (auditBy[k] = auditBy[k] || []).push(r);
  });

  var order = [];
  var rows = prodi.map(function (p) {
    var id = s_(p.prodi_id);
    var defs = defsFor_(tahun, p), fmLabel = formatLabel_(tahun, p);
    defs.forEach(function (d) { if (order.indexOf(d.standar) < 0) order.push(d.standar); });
    var sp = scoreOf_(defs, isianBy[id] || []);
    var sc = scoreOf_(defs, mergedRows_(isianBy[id] || [], auditBy[id] || []));
    sc.progres = sp.progres;
    var status = alur[id] ? s_(alur[id].status) : (sc.progres > 0 ? 'DRAFT' : 'BELUM_MULAI');
    var show = !opt.onlyFinal || status === 'DISAHKAN';
    var skor = show ? sc.skor : null;
    return {
      prodi_id: id, nama: s_(p.nama), jenjang: s_(p.jenjang), format: fmLabel, format_id: (formatFor_(tahun, p) || {}).format_id || '',
      jurusan_id: s_(p.jurusan_id), jurusan: jur[s_(p.jurusan_id)] || '',
      fakultas_id: s_(p.fakultas_id), fakultas: fak[s_(p.fakultas_id)] || '',
      status: status, progres: sc.progres, skor: skor, kategori: kategori_(skor),
      skor_prodi: (opt.onlyFinal || opt.hidePembanding) ? null : sp.skor,
      _standar: show ? sc.standar : null
    };
  });

  var counts = {};
  rows.forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
  var scored = rows.filter(function (r) { return r.skor !== null; });
  var rata = avg_(scored.map(function (r) { return r.skor; }));

  var perStandar = order.map(function (nm) {
    var vals = [];
    scored.forEach(function (r) {
      var v = r._standar && r._standar[nm];
      if (v !== null && v !== undefined) vals.push(v);
    });
    return { standar: nm, rata: avg_(vals) };
  });

  var out = {
    tahun: tahun, level: level, standarList: order,
    ringkasan: {
      total: rows.length, counts: counts, disahkan: counts.DISAHKAN || 0,
      rataSkor: rata, kategori: kategori_(rata)
    },
    perFakultas: level === 'universitas' ? [] : group_(rows, function (r) { return r.fakultas_id; }, function (r) { return r.fakultas || r.fakultas_id; }),
    perJurusan: (opt.withJurusan && level === 'prodi')
      ? group_(rows, function (r) { return r.jurusan_id; }, function (r) { return r.jurusan || r.jurusan_id; })
      : [],
    perJenjang: level === 'prodi' ? group_(rows, function (r) { return r.jenjang; }, function (r) { return r.jenjang || '–'; }) : [],
    perStandar: perStandar,
    prodi: []
  };
  if (opt.includeRows) {
    out.prodi = rows
      .filter(function (r) { return !opt.rowsOnlyFinal || r.status === 'DISAHKAN'; })
      .map(function (r) { if (opt.withStandar) r.standar = r._standar || {}; delete r._standar; return r; });
  }
  return out;
}

function actPublic_(p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  var cache = CacheService.getScriptCache();
  var level = p.level === 'fakultas' ? 'fakultas' : 'prodi';
  var ck = 'pub_' + tahun + '_' + level;
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var d = buildDashboard_(tahun, function () { return true; }, {
    level: level, onlyFinal: true, includeRows: cfg.publicLevel === 'prodi' || level === 'fakultas', rowsOnlyFinal: true, withJurusan: false
  });
  d.config = pubCfg_(cfg);
  try { cache.put(ck, JSON.stringify(d), PUBLIC_CACHE_SEC); } catch (e) { /* abaikan jika terlalu besar */ }
  return d;
}

function actMe_(user) {
  var o = JSON.parse(JSON.stringify(user));
  o.config = pubCfg_(config_());
  o.manajemen = { lihat: mgLihat_(user), kelola: ENUM_LEVEL[user.role] || '' };
  return o;
}

function actDashboard_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'dashboard', 'Peran Anda tidak memiliki izin melihat dashboard.');
  var d = buildDashboard_(tahun, function (x) { return inScope_(user, x, tahun); }, {
    level: p.level, onlyFinal: !user.izin.skor_belum_sah, hidePembanding: !user.izin.skor_pembanding, includeRows: true, withJurusan: true
  });
  d.role = user.role;
  if (user.izin.lihat_kinerja) d.kinerjaAuditor = kinerjaAuditor_(tahun, d.prodi);
  return d;
}

// Rekap universitas: skor per standar untuk setiap unit dalam cakupan (prodi atau fakultas), plus agregat per fakultas & jenjang.
function actRekap_(user, p) {
  var cfg = config_();
  var tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'dashboard', 'Peran Anda tidak memiliki izin melihat rekap.');
  var d = buildDashboard_(tahun, function (x) { return inScope_(user, x, tahun); }, {
    level: p.level, onlyFinal: !user.izin.skor_belum_sah, hidePembanding: !user.izin.skor_pembanding,
    includeRows: true, withJurusan: false, withStandar: true
  });
  d.role = user.role;
  return d;
}

// Ringkasan kinerja per auditor (dari penilaian supervisor) untuk prodi dalam cakupan.
function kinerjaAuditor_(tahun, prodiRows) {
  var ids = {};
  prodiRows.forEach(function (r) { ids[r.prodi_id] = true; });
  var nama = {};
  readTable_('Users').forEach(function (u) { nama[s_(u.email).toLowerCase()] = s_(u.nama); });
  var g = {}, order = [];
  readTable_('KinerjaAuditor').forEach(function (r) {
    if (Number(r.tahun) !== tahun || !ids[s_(r.prodi_id)]) return;
    var k = s_(r.auditor).toLowerCase();
    if (!g[k]) { g[k] = { auditor: k, nama: nama[k] || k, disetujui: 0, dikembalikan: 0, s: [] }; order.push(k); }
    if (s_(r.keputusan) === 'setuju') g[k].disetujui++; else g[k].dikembalikan++;
    if (s_(r.skor) !== '' && !isNaN(Number(r.skor))) g[k].s.push(Number(r.skor));
  });
  return order.map(function (k) {
    var o = g[k];
    return { auditor: o.auditor, nama: o.nama, disetujui: o.disetujui, dikembalikan: o.dikembalikan, rata: avg_(o.s) };
  });
}


/* ============================ Hasil audit per auditor & rekap per format ============================ */

function actHasilAuditor_(user, p) {
  var cfg = config_(), tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'lihat_kinerja', 'Peran Anda tidak memiliki izin melihat hasil audit per auditor.');
  var level = levelOf_(p.level);
  var units = unitsByLevel_(level)
    .filter(function (u) { return inScope_(user, u, tahun); });
  var auds = auditorUsers_(), nama = namaUser_();
  var alur = {}, isianBy = {}, auditBy = {}, kinBy = {};
  readTable_('Alur').forEach(function (r) { if (Number(r.tahun) === tahun) alur[s_(r.prodi_id)] = s_(r.status); });
  readTable_('Isian').forEach(function (r) { if (Number(r.tahun) === tahun) (isianBy[s_(r.prodi_id)] = isianBy[s_(r.prodi_id)] || []).push(r); });
  readTable_('Audit').forEach(function (r) { if (Number(r.tahun) === tahun) (auditBy[s_(r.prodi_id)] = auditBy[s_(r.prodi_id)] || []).push(r); });
  readTable_('KinerjaAuditor').forEach(function (r) { if (Number(r.tahun) === tahun) (kinBy[s_(r.prodi_id)] = kinBy[s_(r.prodi_id)] || []).push(r); });
  var showAll = !!user.izin.skor_belum_sah, banding = !!user.izin.skor_pembanding;
  var G = {}, order = [], stdList = [], tanpa = 0;
  var grp = function (e) {
    if (!G[e]) { G[e] = { email: e, nama: nama[e] || e, units: [], std: {} }; order.push(e); }
    return G[e];
  };
  if (user.role === 'admin') auds.filter(function (a) { return a.aktif; }).forEach(function (a) { grp(a.email); });

  units.forEach(function (u) {
    var id = s_(u.prodi_id), pn = penugasanAktif_(tahun, id), emails, sumber;
    if (pn) { emails = [pn.auditor1, pn.auditor2].filter(Boolean); sumber = 'penugasan'; }
    else {
      emails = auds.filter(function (a) { return a.aktif && inScope_(a, u); }).map(function (a) { return a.email; });
      sumber = 'cakupan';
    }
    var semua = emails.slice();   // untuk menampilkan rekan auditor meski yang tampil hanya auditor yang sedang masuk
    if (user.role === 'auditor') emails = emails.filter(function (e) { return e === user.email; });
    if (!emails.length) { tanpa++; return; }
    var defs = defsFor_(tahun, u), ir = isianBy[id] || [], allAr = auditBy[id] || [];
    var ar = allAr.filter(function (r) { return s_(r.jawaban) !== ''; });
    var sp = scoreOf_(defs, ir), sa = scoreOf_(defs, ar), sc = scoreOf_(defs, mergedRows_(ir, allAr));
    var status = alur[id] || (sp.progres > 0 ? 'DRAFT' : 'BELUM_MULAI');
    var show = showAll || status === 'DISAHKAN';
    var kin = kinBy[id] || [];
    var temuan = allAr.filter(function (r) { return s_(r.temuan) !== ''; }).length;
    emails.forEach(function (e) {
      var g = grp(e);
      var mine = kin.filter(function (r) { return s_(r.auditor).toLowerCase() === e; });
      var lk = mine.length ? mine[mine.length - 1] : null;
      g.units.push({
        unit_id: id, nama: s_(u.nama), level: u.level, jenjang: s_(u.jenjang), format: formatLabel_(tahun, u), status: status,
        tanggal: pn ? pn.tanggal : '', sumber: sumber,
        rekan: semua.filter(function (x) { return x !== e; }).map(function (x) { return nama[x] || x; }),
        progres_audit: auditProgress_(defs, allAr), temuan: temuan,
        skor: show ? sc.skor : null, kategori: show ? kategori_(sc.skor) : '',
        skor_prodi: show && banding ? sp.skor : null, skor_audit: show && banding ? sa.skor : null,
        selisih: show && banding && sp.skor !== null && sa.skor !== null ? round2_(sa.skor - sp.skor) : null,
        kinerja_skor: lk && s_(lk.skor) !== '' ? Number(lk.skor) : null, kinerja_keputusan: lk ? s_(lk.keputusan) : '',
        dikembalikan: mine.filter(function (r) { return s_(r.keputusan) === 'kembalikan'; }).length
      });
      if (show) Object.keys(sc.standar).forEach(function (nm) {
        if (stdList.indexOf(nm) < 0) stdList.push(nm);
        if (sc.standar[nm] !== null && sc.standar[nm] !== undefined) (g.std[nm] = g.std[nm] || []).push(sc.standar[nm]);
      });
    });
  });

  var auditor = order.map(function (e) {
    var g = G[e], us = g.units;
    var sk = us.filter(function (x) { return x.skor !== null; }).map(function (x) { return x.skor; });
    var kn = us.filter(function (x) { return x.kinerja_skor !== null; }).map(function (x) { return x.kinerja_skor; });
    return {
      email: e, nama: g.nama, jumlah: us.length,
      selesai_audit: us.filter(function (x) { return LEWAT_AUDIT.indexOf(x.status) >= 0; }).length,
      disahkan: us.filter(function (x) { return x.status === 'DISAHKAN'; }).length,
      rata_skor: avg_(sk), temuan: us.reduce(function (a, x) { return a + x.temuan; }, 0),
      kinerja_rata: avg_(kn), dikembalikan: us.reduce(function (a, x) { return a + x.dikembalikan; }, 0),
      units: us.sort(function (a, b) { return a.nama.localeCompare(b.nama); })
    };
  }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });

  var matriks = order.filter(function (e) { return Object.keys(G[e].std).length; }).map(function (e) {
    var g = G[e], o = {}, all = [];
    stdList.forEach(function (nm) { o[nm] = g.std[nm] ? avg_(g.std[nm]) : null; if (g.std[nm]) all = all.concat(g.std[nm]); });
    return { email: e, nama: g.nama, n: g.units.filter(function (x) { return x.skor !== null; }).length, rata: avg_(all), standar: o };
  }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });

  return { tahun: tahun, level: level, role: user.role, standarList: stdList, auditor: auditor, matriks: matriks, tanpa_auditor: tanpa };
}

// Rekap per format borang: skor rata-rata, sebaran kategori, dan skor per standar untuk tiap format (utama + tambahan).
function actRekapFormat_(user, p) {
  var cfg = config_(), tahun = tahunOf_(p, cfg);
  requireIzin_(user, 'dashboard', 'Peran Anda tidak memiliki izin melihat rekap.');
  var d = buildDashboard_(tahun, function (x) { return inScope_(user, x, tahun); }, {
    level: p.level, onlyFinal: !user.izin.skor_belum_sah, hidePembanding: !user.izin.skor_pembanding,
    includeRows: true, withJurusan: false, withStandar: true
  });
  var G = {}, order = [];
  d.prodi.forEach(function (r) {
    var k = r.format || '(Tanpa format)';
    if (!G[k]) { G[k] = { format: k, format_id: r.format_id, rows: [] }; order.push(k); }
    G[k].rows.push(r);
  });
  var KAT = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];
  var format = order.map(function (k) {
    var g = G[k], sk = g.rows.filter(function (r) { return r.skor !== null; });
    var seb = {}; KAT.forEach(function (c) { seb[c] = 0; }); seb['Belum dinilai'] = 0;
    g.rows.forEach(function (r) { if (r.skor === null) seb['Belum dinilai']++; else seb[r.kategori]++; });
    var std = [], sv = {};
    sk.forEach(function (r) {
      Object.keys(r.standar || {}).forEach(function (nm) {
        if (std.indexOf(nm) < 0) std.push(nm);
        if (r.standar[nm] !== null && r.standar[nm] !== undefined) (sv[nm] = sv[nm] || []).push(r.standar[nm]);
      });
    });
    return {
      format: g.format, format_id: g.format_id, total: g.rows.length,
      disahkan: g.rows.filter(function (r) { return r.status === 'DISAHKAN'; }).length,
      dinilai: sk.length, rata: avg_(sk.map(function (r) { return r.skor; })), kategori: kategori_(avg_(sk.map(function (r) { return r.skor; }))),
      sebaran: seb,
      standar: std.map(function (nm) { return { standar: nm, rata: avg_(sv[nm] || []), n: (sv[nm] || []).length }; }),
      unit: g.rows.map(function (r) {
        return { prodi_id: r.prodi_id, nama: r.nama, jenjang: r.jenjang, fakultas: r.fakultas, status: r.status, skor: r.skor, kategori: r.kategori };
      }).sort(function (a, b) { return a.nama.localeCompare(b.nama); })
    };
  });
  return { tahun: tahun, level: d.level, role: user.role, ringkasan: d.ringkasan, format: format };
}

