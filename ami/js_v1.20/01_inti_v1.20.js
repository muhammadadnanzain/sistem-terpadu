/* 01_inti_v1.20.js — util UI, API, autentikasi, konfigurasi, navigasi.
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.20.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
var CFG = window.APP_CONFIG || {};
var $ = function (s, el) { return (el || document).querySelector(s); };
var esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};
var num = function (v) { return v == null ? '–' : Number(v).toFixed(2); };

var ROLE_LABEL = { admin: 'Admin', enumerator: 'Enumerator Prodi', enumerator_fak: 'Enumerator Fakultas', enumerator_jur: 'Enumerator Jurusan', enumerator_univ: 'Enumerator Universitas', auditor: 'Auditor', supervisor: 'Supervisor Audit', koordinator: 'Koordinator Prodi', kajur: 'Ketua Jurusan',
  wadek: 'Wakil Dekan Bid. Akademik', warek: 'Wakil Rektor', viewer: 'Pengguna di luar hirarki' };
var STATUS = {
  BELUM_MULAI: { t: 'Belum mulai', c: 'gray', k: '#94a3b8' }, DRAFT: { t: 'Draft', c: 'gray', k: '#64748b' },
  REVISI: { t: 'Perlu revisi', c: 'red', k: '#dc2626' },
  MENUNGGU_AUDITOR: { t: 'Menunggu Auditor', c: 'amber', k: '#eab308' },
  MENUNGGU_SUPERVISOR: { t: 'Menunggu Supervisor', c: 'amber', k: '#d97706' },
  MENUNGGU_KOORDINATOR: { t: 'Menunggu Koordinator', c: 'amber', k: '#f59e0b' },
  MENUNGGU_KAJUR: { t: 'Menunggu Ketua Jurusan', c: 'amber', k: '#fb923c' },
  MENUNGGU_WADEK: { t: 'Menunggu Wakil Dekan', c: 'blue', k: '#3b82f6' },
  MENUNGGU_WAREK: { t: 'Menunggu Wakil Rektor', c: 'blue', k: '#6366f1' },
  DISAHKAN: { t: 'Disahkan', c: 'green', k: '#16a34a' }
};
var ROLE_SHORT = { admin: 'Admin', enumerator: 'Enumerator', enumerator_fak: 'Enum. Fakultas', enumerator_jur: 'Enum. Jurusan', enumerator_univ: 'Enum. Universitas', auditor: 'Auditor', supervisor: 'Supervisor', koordinator: 'Koordinator',
  kajur: 'Kajur', wadek: 'Wadek', warek: 'Warek', viewer: 'Viewer' };
var IZIN_LABEL = {
  dashboard: ['Dashboard Saya / Progres', 'Membuka dashboard sesuai cakupan datanya.'],
  lihat_borang: ['Membuka detail borang prodi', 'Melihat isian, bukti, nilai audit, dan riwayat. Diperlukan untuk semua tindakan pada borang.'],
  skor_belum_sah: ['Melihat skor sebelum disahkan', 'Jika dicabut, skor hanya tampil untuk borang berstatus Disahkan.'],
  skor_pembanding: ['Melihat skor pembanding', 'Skor isian prodi dan skor audit secara terpisah.'],
  lihat_kinerja: ['Melihat kinerja auditor', 'Ringkasan kinerja auditor, penilaian Supervisor, dan tab Hasil Audit Auditor.'],
  proses_alur: ['Menjalankan tahap alur', 'Mengisi dan mengajukan (Enumerator), mengaudit, atau menyetujui/menolak sesuai tahap milik perannya.'],
  buka_kembali: ['Membuka kembali borang', 'Mengembalikan borang yang diproses/disahkan ke revisi (dalam cakupannya).'],
  kelola_butir: ['Mengelola butir & format borang', 'Tab Format Borang dan Kelola Butir.'],
  kelola_pengguna: ['Mengelola pengguna', 'Tab Pengguna: tambah/ubah pengguna, peran, dan cakupan.'],
  kelola_izin: ['Mengatur hak akses', 'Tab Hak Akses (halaman ini).'],
  kelola_profil: ['Mengubah profil & akreditasi unit', 'Manajemen Prodi: peringkat, masa berlaku, jumlah mahasiswa/dosen, kontak. Berlaku pada unit dalam cakupannya.'],
  kelola_dokumen: ['Mengelola dokumen unit', 'Manajemen Prodi: menambah, mengubah, menghapus dokumen (tautan) unit dalam cakupannya.'],
  catat_temuan: ['Mencatat temuan audit', 'Mencatat dan mengubah temuan, serta menghapus temuan miliknya selama masih berstatus Baru.'],
  isi_tindak_lanjut: ['Mengisi tindak lanjut temuan', 'Mengisi akar masalah, tindakan, tautan bukti, dan menyatakan selesai.'],
  verifikasi_temuan: ['Memverifikasi tindak lanjut', 'Menyetujui atau menolak tindak lanjut yang sudah dinyatakan selesai.']
};
var CAKUPAN = { enumerator: ['prodi_id'], enumerator_univ: [], enumerator_jur: ['jurusan_id'], enumerator_fak: ['fakultas_id'], koordinator: ['prodi_id'], kajur: ['jurusan_id'], wadek: ['fakultas_id'],
  auditor: ['prodi_id', 'jurusan_id', 'fakultas_id'], supervisor: ['prodi_id', 'jurusan_id', 'fakultas_id'], warek: [], admin: [], viewer: [] };
var STEPS_F = ['Enumerator Fakultas', 'Auditor', 'Supervisor', 'Wakil Dekan Akademik', 'Wakil Rektor'];
var STEP_OF_F = { BELUM_MULAI: 0, DRAFT: 0, REVISI: 0, MENUNGGU_AUDITOR: 1, MENUNGGU_SUPERVISOR: 2, MENUNGGU_WADEK: 3, MENUNGGU_WAREK: 4, DISAHKAN: 5 };
var STEPS_U = ['Enumerator Universitas', 'Auditor', 'Supervisor', 'Wakil Rektor'];
var STEP_OF_U = { BELUM_MULAI: 0, DRAFT: 0, REVISI: 0, MENUNGGU_AUDITOR: 1, MENUNGGU_SUPERVISOR: 2, MENUNGGU_WAREK: 3, DISAHKAN: 4 };
var STEPS_J = ['Enumerator Jurusan', 'Auditor', 'Supervisor', 'Ketua Jurusan', 'Wakil Dekan Akademik', 'Wakil Rektor'];
var STEP_OF_J = { BELUM_MULAI: 0, DRAFT: 0, REVISI: 0, MENUNGGU_AUDITOR: 1, MENUNGGU_SUPERVISOR: 2, MENUNGGU_KAJUR: 3, MENUNGGU_WADEK: 4, MENUNGGU_WAREK: 5, DISAHKAN: 6 };
var LEVEL_LABEL = { prodi: 'Prodi', jurusan: 'Jurusan', fakultas: 'Fakultas', universitas: 'Universitas' };
function levelSub(u, withFak) {   // keterangan kecil di bawah nama unit
  if (u.level === 'universitas') return 'Universitas';
  if (u.level === 'fakultas') return 'Fakultas';
  if (u.level === 'jurusan') return 'Jurusan' + (withFak && u.fakultas ? ' · ' + u.fakultas : '');
  return (u.jenjang || '') + (withFak && u.fakultas ? ' · ' + u.fakultas : '');
}
var STEPS = ['Enumerator Prodi', 'Auditor', 'Supervisor', 'Koordinator Prodi', 'Ketua Jurusan', 'Wakil Dekan Akademik', 'Wakil Rektor'];
var STEP_OF = { BELUM_MULAI: 0, DRAFT: 0, REVISI: 0, MENUNGGU_AUDITOR: 1, MENUNGGU_SUPERVISOR: 2, MENUNGGU_KOORDINATOR: 3, MENUNGGU_KAJUR: 4, MENUNGGU_WADEK: 5, MENUNGGU_WAREK: 6, DISAHKAN: 7 };
var PROSES = ['MENUNGGU_AUDITOR', 'MENUNGGU_SUPERVISOR', 'MENUNGGU_KOORDINATOR', 'MENUNGGU_KAJUR', 'MENUNGGU_WADEK', 'MENUNGGU_WAREK'];
var REVIEW_STATUS = { auditor: 'MENUNGGU_AUDITOR', supervisor: 'MENUNGGU_SUPERVISOR', koordinator: 'MENUNGGU_KOORDINATOR', kajur: 'MENUNGGU_KAJUR', wadek: 'MENUNGGU_WADEK', warek: 'MENUNGGU_WAREK' };
var SKOR_LABEL = { 1: 'Kurang', 2: 'Cukup', 3: 'Baik', 4: 'Sangat Baik' };
var EDITABLE = ['BELUM_MULAI', 'DRAFT', 'REVISI'];

var S = { token: '', user: null, cfg: null, tahun: null, view: 'public', level: 'prodi', bfil: '', prodiId: null, charts: [], seq: 0, pre: null, gsi: false };
try { S.token = sessionStorage.getItem('ami_token') || ''; } catch (e) { /* abaikan */ }
/* v1.18: mode autentikasi. 'google' (bawaan) = Google Sign-In; 'mauth' = token bertanda tangan dari portal/M-AUTH, diterima lewat fragmen URL (#token=...). */
var MAUTH = (CFG.AUTH_MODE || 'google') === 'mauth';
if (MAUTH) {
  try {
    var mh = /(?:^#|&)token=([^&]+)/.exec(location.hash || '');
    if (mh) {
      S.token = decodeURIComponent(mh[1]);
      try { sessionStorage.setItem('ami_token', S.token); } catch (e) { /* abaikan */ }
      history.replaceState(null, '', location.pathname + location.search);
    }
  } catch (e) { /* abaikan */ }
}

function can(k) { return !!(S.user && S.user.izin && S.user.izin[k]); }

/* ---------- util UI ---------- */
var toastT;
function toast(msg, type) {
  var t = $('#toast'); t.textContent = msg; t.className = 'toast show ' + (type || '');
  clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast'; }, 4500);
}
function loading() { $('#view').innerHTML = UIS.skel('cards'); }
function badge(st) { var s = STATUS[st] || { t: st, c: 'gray' }; return '<span class="badge b-' + s.c + '">' + esc(s.t) + '</span>'; }
function showErr(e, back) {
  var v = $('#view'), kind = UIS.kindOf(e);
  v.innerHTML = UIS.state(kind, { pesan: e.kind ? undefined : (e.message || 'Terjadi kesalahan.'), coba: true, kembali: back ? '← Kembali' : '' });
  UIS.bind(v, function () { render(); }, back ? function () { go('mine'); } : null);
}
function clearCharts() { S.charts.forEach(function (c) { c.destroy(); }); S.charts = []; }
function chart(id, conf) { var el = document.getElementById(id); if (el && window.Chart) S.charts.push(new Chart(el, conf)); }

/* ---------- API ---------- */
async function api(action, params, opt) {
  var j = await UIS.post(CFG.API_URL, Object.assign({ action: action, token: S.token }, params || {}));
  if (!j.ok) {
    var err = new Error(j.message || 'Permintaan gagal.'); err.code = j.error;
    if (j.error === 'UNAUTH' || (j.error === 'FORBIDDEN' && action === 'me')) clearSession(!(opt && opt.silent));
    throw err;
  }
  return j.data;
}
function clearSession(notify) {
  var had = !!S.user;
  S.token = ''; S.user = null; S.levelSet = false; S.level = 'prodi';
  try { sessionStorage.removeItem('ami_token'); } catch (e) { /* abaikan */ }
  renderAuth();
  if (S.view !== 'public') { S.view = 'public'; render(); }
  if (notify && had) toast(MAUTH ? 'Sesi berakhir, silakan masuk kembali melalui portal.' : 'Sesi berakhir, silakan masuk kembali.', 'err');
}

/* ---------- auth ---------- */
function renderAuth() {
  var el = $('#auth');
  if (S.user) {
    el.innerHTML = '<span class="who"><b>' + esc(S.user.nama) + '</b><small>' + esc(ROLE_LABEL[S.user.role] || S.user.role) +
      '</small></span><button class="btn ghost" id="out">Keluar</button>';
    $('#out').onclick = logout;
  } else {
    if (MAUTH) {
      el.innerHTML = CFG.PORTAL_URL ? '<a class="btn ghost" id="portal" href="' + esc(CFG.PORTAL_URL) + '">Masuk melalui portal</a>' : '<span class="muted">Masuk melalui portal</span>';
      renderTabs(); return;
    }
    el.innerHTML = '<div id="gbtn"></div>';
    if (S.gsi) google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'medium', text: 'signin_with', locale: 'id' });
  }
  renderTabs();
}
function initGSI(n) {
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: onCredential, auto_select: false });
    S.gsi = true; renderAuth();
  } else if (n < 60) { setTimeout(function () { initGSI(n + 1); }, 250); }
}
async function onCredential(resp) {
  S.token = resp.credential;
  try { sessionStorage.setItem('ami_token', S.token); } catch (e) { /* abaikan */ }
  try { await loadMe(); fillYears(); renderAuth(); go(can('dashboard') ? 'mine' : 'public'); panduan(false); }
  catch (e) { toast(e.message, 'err'); }
}
async function loadMe(silent) {
  S.user = await api('me', {}, { silent: silent });
  applyCfg(S.user.config);
  if (!S.levelSet) { S.level = ({ enumerator_univ: 'universitas', enumerator_fak: 'fakultas', enumerator_jur: 'jurusan' })[S.user.role] || 'prodi'; S.levelSet = true; }
}
function logout() {
  if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
  clearSession(false); go('public');
}

/* ---------- konfigurasi & tahun ---------- */
function applyCfg(c) {
  S.cfg = c;
  $('#instName').textContent = c.nama || 'Audit Mutu Internal';
  document.title = (CFG.NAMA_APP || 'Sistem AMI') + ' — ' + (c.nama || '');
}
function fillYears() {
  var sel = $('#tahun');
  sel.innerHTML = S.cfg.tahunList.map(function (t) { return '<option value="' + t + '"' + (t === S.tahun ? ' selected' : '') + '>' + t + '</option>'; }).join('');
}
$('#tahun').onchange = function () {
  S.tahun = Number(this.value);
  if (S.view === 'prodi') S.view = 'mine';
  render();
};

/* ---------- navigasi ---------- */
function renderTabs() {
  var tabs = [['public', 'Dashboard Umum']];
  if (can('dashboard')) tabs.push(['mine', S.user.role === 'viewer' ? 'Dashboard Progres' : 'Dashboard Saya']);
  if (can('dashboard')) tabs.push(['rekap', 'Rekap Universitas']);
  if (can('dashboard')) tabs.push(['rekapfmt', 'Rekap per Format']);
  if (can('lihat_kinerja')) tabs.push(['tugas', 'Tugas Audit']);
  if (can('lihat_borang')) tabs.push(['riwayat', 'Riwayat Audit']);
  if (can('lihat_kinerja')) tabs.push(['hasilaud', 'Hasil Audit Auditor']);
  if (can('lihat_borang')) tabs.push(['calc', 'Perhitungan Borang']);
  if (S.user && S.user.role === 'admin') tabs.push(['penugasan', 'Penugasan Audit']);
  if (S.user && S.user.role === 'admin') tabs.push(['master', 'Data Prodi']);
  if (can('lihat_borang')) {
    ((S.user.manajemen || {}).lihat || []).forEach(function (lv) { tabs.push(['pk:' + lv, 'Manajemen ' + LEVEL_LABEL[lv]]); });
    tabs.push(['pohon', 'Pohon Unit']); tabs.push(['tl', 'Tindak Lanjut']);
  }
  if (can('kelola_butir')) { tabs.push(['format', 'Format Borang']); tabs.push(['butir', 'Kelola Butir']); }
  if (can('kelola_pengguna')) tabs.push(['pengguna', 'Pengguna']);
  if (can('kelola_izin')) tabs.push(['izin', 'Hak Akses']);
  $('#tabs').innerHTML = tabs.map(function (t) {
    var on = S.view === t[0] || (t[0] === 'mine' && S.view === 'prodi') || (S.view === 'pk' && t[0] === 'pk:' + S.pkLevel);
    return '<button class="tab' + (on ? ' on' : '') + '" data-v="' + t[0] + '">' + esc(t[1]) + '</button>';
  }).join('');
}
$('#tabs').addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (b) go(b.dataset.v); });
function go(v) {
  S.pkd = null;
  if (v.indexOf('pk:') === 0) { S.pkLevel = v.slice(3); S.pkq = ''; S.pks = ''; v = 'pk'; }
  S.view = v; render();
}
function maintBlok() { return !!(S.maint && !(S.user && S.user.role === 'admin')); }
function render() {
  S.seq++; clearCharts(); renderTabs();
  UIS.banner(S.maint && S.user && S.user.role === 'admin' ? 'Mode pemeliharaan aktif: hanya admin yang dapat memakai sistem.' : '');
  if (maintBlok()) {
    var mv = $('#view'); $('#tabs').innerHTML = '';
    mv.innerHTML = UIS.state('maint', { pesan: (S.maint.pesan ? S.maint.pesan + ' ' : '') + (MAUTH ? 'Admin dapat masuk melalui portal.' : ''), coba: true });
    UIS.bind(mv, function () { location.reload(); });
    return;
  }
  if (S.view === 'mine' && can('dashboard')) showMine();
  else if (S.view === 'prodi' && can('lihat_borang')) showProdi();
  else if (S.view === 'rekap' && can('dashboard')) showRekap();
  else if (S.view === 'rekapfmt' && can('dashboard')) showRekapFmt();
  else if (S.view === 'tugas' && can('lihat_kinerja')) showTugas();
  else if (S.view === 'riwayat' && can('lihat_borang')) showRiwayat();
  else if (S.view === 'hasilaud' && can('lihat_kinerja')) showHasilAud();
  else if (S.view === 'penugasan' && S.user && S.user.role === 'admin') showPenugasan();
  else if (S.view === 'calc' && can('lihat_borang')) showCalc();
  else if (S.view === 'master' && S.user && S.user.role === 'admin') showMaster();
  else if (S.view === 'pk' && can('lihat_borang')) { if (S.pkd) openPkDetail(S.pkd.unit.unit_id); else showPk(); }
  else if (S.view === 'pohon' && can('dashboard')) showPohon();
  else if (S.view === 'tl' && can('lihat_borang')) showTl();
  else if (S.view === 'format' && can('kelola_butir')) showFormat();
  else if (S.view === 'butir' && can('kelola_butir')) showButir();
  else if (S.view === 'pengguna' && can('kelola_pengguna')) showPengguna();
  else if (S.view === 'izin' && can('kelola_izin')) showIzin();
  else { S.view = 'public'; renderTabs(); showPublic(); }
}


/* ---------- v1.20: panduan awal ---------- */
function panduan(paksa) {
  if (!S.user) return;
  var l = ['Tab <b>Dashboard Umum</b> menampilkan ringkasan progres AMI yang boleh dilihat semua orang.'];
  if (can('dashboard')) l.push('<b>Dashboard Saya</b> menampilkan progres sesuai cakupan data Anda; pilih tahun di kanan atas.');
  if (can('lihat_borang')) l.push('Isi dan periksa borang di tab terkait; <b>Perhitungan Borang</b> menunjukkan skor otomatis.');
  if (S.user.role === 'admin') l.push('Admin mengatur unit di <b>Data Prodi</b> (tombol <b>Sinkronkan dari portal</b> menyamakan unit dengan portal) dan hak akses di <b>Hak Akses</b>.');
  l.push(MAUTH ? 'Untuk keluar atau pindah sistem, kembali ke portal.' : 'Klik <b>Keluar</b> di kanan atas setelah selesai.');
  UIS.onboarding('ami_' + S.user.email, 'Selamat datang di ' + (CFG.NAMA_APP || 'Sistem AMI'), l, paksa);
}
