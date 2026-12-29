/* 07_mulai_v1.20.js — titik mulai aplikasi (dimuat paling akhir).
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.20.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- start ---------- */
async function init() {
  $('#appName').textContent = CFG.NAMA_APP || 'Sistem AMI Hirarki';
  UIS.splashShow(CFG.NAMA_APP || 'Sistem AMI Hirarki', 'Menyiapkan sistem…');
  UIS.jagaGalat('#view');
  var st = await UIS.status(CFG.MAUTH_API_URL);           // status pemeliharaan dari M-AUTH (opsional; kosong = dilewati)
  S.maint = st.maintenance ? { pesan: st.pesan } : null;
  if (S.maint) {
    if (S.token) { try { await loadMe(true); } catch (e) { /* bukan admin / token kedaluwarsa */ } }
    if (maintBlok()) { renderAuth(); render(); UIS.splashHide(); if (!MAUTH) initGSI(0); return; }   // admin lolos dan melanjutkan
  }
  try {
    var d = await api('publicDashboard', {}, { silent: true });
    applyCfg(d.config); S.tahun = d.config.tahunAktif; S.pre = d; fillYears();
  } catch (e) { UIS.splashHide(); showErr(e); return; }
  if (S.token) { try { await loadMe(true); S.view = can('dashboard') ? 'mine' : 'public'; } catch (e) { /* token kedaluwarsa: tetap di dashboard umum */ } }
  renderAuth(); render();
  UIS.splashHide();
  if (!MAUTH) initGSI(0);
  if (S.user) panduan(false);
}
init();
