/**
 * 03_Router_v1.18.gs — doPost/doGet dan pengarah aksi.
 * Bagian dari Sistem AMI Hirarki v1.18; tempel bersama berkas lain pada project Apps Script yang sama (urutan: 01_Inti paling atas).
 */

/* ============================ HTTP ============================ */

function doGet() {
  return json_({ ok: true, app: 'AMI Hirarki', version: APP_VERSION, auth: authMode_() });
}

function doPost(e) {
  var out;
  try {
    var p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, data: route_(p) };
  } catch (err) {
    if (err && err.code) {
      out = { ok: false, error: err.code, message: err.message };
    } else {
      console.error(err && err.stack ? err.stack : err);
      out = { ok: false, error: 'SERVER', message: 'Terjadi kesalahan pada server.' };
    }
  }
  return json_(out);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw fail_('BUSY', 'Server sibuk, coba lagi sebentar.');
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}

function route_(p) {
  memoReset_();
  var a = String(p.action || '');
  if (a === 'publicDashboard') return actPublic_(p);
  var user = getUser_(p.token);
  switch (a) {
    case 'me':             return actMe_(user);
    case 'dashboard':      return actDashboard_(user, p);
    case 'getIsian':       return actGetIsian_(user, p);
    case 'riwayat':        return actRiwayat_(user, p);
    case 'trenAudit':      return actTrenAudit_(user, p);
    case 'tugasAudit':     return actTugasAudit_(user, p);
    case 'riwayatAudit':   return actRiwayatAudit_(user, p);
    case 'saveIsian':      return withLock_(function () { return actSaveIsian_(user, p); });
    case 'submit':         return withLock_(function () { return actSubmit_(user, p); });
    case 'saveAudit':      return withLock_(function () { return actSaveAudit_(user, p); });
    case 'review':         return withLock_(function () { return actReview_(user, p); });
    case 'reopen':         return withLock_(function () { return actReopen_(user, p); });
    case 'rekap':          return actRekap_(user, p);
    case 'formatList':     return actFormatList_(user);
    case 'formatSave':     return withLock_(function () { return actFormatSave_(user, p); });
    case 'indikatorList':  return actIndikatorList_(user);
    case 'indikatorSave':  return withLock_(function () { return actIndikatorSave_(user, p); });
    case 'perhitungan':    return actPerhitungan_(user, p);
    case 'penugasanList':  return actPenugasanList_(user, p);
    case 'penugasanSave':  return withLock_(function () { return actPenugasanSave_(user, p); });
    case 'penugasanHapus': return withLock_(function () { return actPenugasanHapus_(user, p); });
    case 'penugasanImpor': return withLock_(function () { return actPenugasanImpor_(user, p); });
    case 'penugasanSalin': return withLock_(function () { return actPenugasanSalin_(user, p); });
    case 'hasilAuditor':   return actHasilAuditor_(user, p);
    case 'rekapFormat':    return actRekapFormat_(user, p);
    case 'masterImpor':    return withLock_(function () { return actMasterImpor_(user, p); });
    case 'masterList':     return actMasterList_(user);
    case 'masterSave':     return withLock_(function () { return actMasterSave_(user, p); });
    case 'masterHapus':    return withLock_(function () { return actMasterHapus_(user, p); });
    case 'indikatorImpor': return withLock_(function () { return actIndikatorImpor_(user, p); });
    case 'indikatorSalin': return withLock_(function () { return actIndikatorSalin_(user, p); });
    case 'indikatorHapus': return withLock_(function () { return actIndikatorHapus_(user, p); });
    case 'penggunaList':   return actPenggunaList_(user);
    case 'penggunaSave':   return withLock_(function () { return actPenggunaSave_(user, p); });
    case 'prodiKelola':    return actProdiKelola_(user, p);
    case 'prodiDetail':    return actProdiDetail_(user, p);
    case 'profilSave':     return withLock_(function () { return actProfilSave_(user, p); });
    case 'dokumenSave':    return withLock_(function () { return actDokumenSave_(user, p); });
    case 'dokumenHapus':   return withLock_(function () { return actDokumenHapus_(user, p); });
    case 'kaprodiSave':    return withLock_(function () { return actKaprodiSave_(user, p); });
    case 'kaprodiHapus':   return withLock_(function () { return actKaprodiHapus_(user, p); });
    case 'pimpinanSave':   return withLock_(function () { return actPimpinanSave_(user, p); });
    case 'pimpinanHapus':  return withLock_(function () { return actPimpinanHapus_(user, p); });
    case 'pohonUnit':      return actPohonUnit_(user, p);
    case 'unitSinkron':    return p.terapkan === true ? withLock_(function () { return actUnitSinkron_(user, p); }) : actUnitSinkron_(user, p);
    case 'tlList':         return actTlList_(user, p);
    case 'tlBuat':         return withLock_(function () { return actTlBuat_(user, p); });
    case 'tlUbahTemuan':   return withLock_(function () { return actTlUbahTemuan_(user, p); });
    case 'tlAksi':         return withLock_(function () { return actTlAksi_(user, p); });
    case 'tlHapus':        return withLock_(function () { return actTlHapus_(user, p); });
    case 'izinGet':        return actIzinGet_(user);
    case 'izinSave':       return withLock_(function () { return actIzinSave_(user, p); });
    default: throw fail_('BAD_REQUEST', 'Aksi tidak dikenal.');
  }
}

