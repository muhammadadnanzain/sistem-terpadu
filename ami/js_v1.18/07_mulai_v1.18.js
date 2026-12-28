/* 07_mulai_v1.18.js — titik mulai aplikasi (dimuat paling akhir).
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.18.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- start ---------- */
async function init() {
  $('#appName').textContent = CFG.NAMA_APP || 'Sistem AMI Hirarki';
  try {
    var d = await api('publicDashboard', {}, { silent: true });
    applyCfg(d.config); S.tahun = d.config.tahunAktif; S.pre = d; fillYears();
  } catch (e) { showErr(e); return; }
  if (S.token) { try { await loadMe(true); S.view = can('dashboard') ? 'mine' : 'public'; } catch (e) { /* token kedaluwarsa: tetap di dashboard umum */ } }
  renderAuth(); render();
  if (!MAUTH) initGSI(0);
}
init();
