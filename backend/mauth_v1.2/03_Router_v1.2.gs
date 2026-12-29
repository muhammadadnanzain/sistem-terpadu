/**
 * 03_Router_v1.2.gs — doGet/doPost dan pengarah aksi.
 */
function doGet() { return json_({ ok: true, app: 'M-AUTH', version: APP_VERSION }); }

function doPost(e) {
  var out;
  try {
    var p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, data: route_(p) };
  } catch (err) {
    if (err && err.code) out = { ok: false, error: err.code, message: err.message };
    else { console.error(err && err.stack ? err.stack : err); out = { ok: false, error: 'SERVER', message: 'Terjadi kesalahan pada server.' }; }
  }
  return json_(out);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw fail_('BUSY', 'Server sibuk, coba lagi sebentar.');
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}

function route_(p) {
  var a = String(p.action || '');
  if (a === 'info') return { app: 'M-AUTH', version: APP_VERSION };
  if (a === 'unitSinkron') return actUnitSinkron_(p);   // v1.2: autentikasi token layanan, bukan login pengguna
  if (a === 'status') return actStatus_();               // v1.2: publik (tanpa login) — dipakai halaman pemeliharaan
  var user = getUser_(p.token);
  // v1.2: mode pemeliharaan — hanya Admin Utama yang boleh memakai API selama pemeliharaan aktif
  if (!user.adminUtama && prop_('MAINT_AKTIF', '') === '1') throw fail_('MAINTENANCE', prop_('MAINT_PESAN', '') || 'Sistem sedang dalam pemeliharaan.');
  switch (a) {
    case 'maintSave':        return actMaintSave_(user, p);
    case 'me':               return actMe_(user);
    case 'tokenModul':       return actTokenModul_(user, p);
    case 'penggunaList':     return actPenggunaList_(user);
    case 'penggunaSave':     return withLock_(function () { return actPenggunaSave_(user, p); });
    case 'penggunaImpor':    return withLock_(function () { return actPenggunaImpor_(user, p); });
    case 'unitList':         return actUnitList_(user);
    case 'unitSave':         return withLock_(function () { return actUnitSave_(user, p); });
    case 'unitHapus':        return withLock_(function () { return actUnitHapus_(user, p); });
    case 'unitImpor':        return withLock_(function () { return actUnitImpor_(user, p); });
    case 'peranList':        return actPeranList_(user);
    case 'peranSave':        return withLock_(function () { return actPeranSave_(user, p); });
    case 'peranHapus':       return withLock_(function () { return actPeranHapus_(user, p); });
    case 'pemetaanList':     return actPemetaanList_(user);
    case 'pemetaanSave':     return withLock_(function () { return actPemetaanSave_(user, p); });
    case 'modulList':        return actModulList_(user);
    case 'modulSave':        return withLock_(function () { return actModulSave_(user, p); });
    case 'penetapanList':    return actPenetapanList_(user);
    case 'penetapanSave':    return withLock_(function () { return actPenetapanSave_(user, p); });
    case 'penetapanHapus':   return withLock_(function () { return actPenetapanHapus_(user, p); });
    case 'previewAkses':     return actPreviewAkses_(user, p);
    case 'logList':          return actLogList_(user, p);
    default: throw fail_('BAD_REQUEST', 'Aksi tidak dikenal: ' + a);
  }
}
