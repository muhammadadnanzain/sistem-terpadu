/* 06_manajemen_v1.19.js — manajemen per lingkup, riwayat audit, tugas audit, skor/tren/cetak, tindak lanjut.
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.19.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- manajemen prodi (v1.8): profil, dokumen, Kaprodi, tindak lanjut ---------- */
var AKR_ST = { BERLAKU: ['Berlaku', 'green'], SEGERA_BERAKHIR: ['Segera berakhir', 'amber'], KEDALUWARSA: ['Kedaluwarsa', 'red'],
  BELUM_DIISI: ['Belum diisi', 'gray'], BELUM_AKREDITASI: ['Belum terakreditasi', 'gray'], TANPA_TANGGAL: ['Tanggal berlaku kosong', 'amber'], TIDAK_BERLAKU: ['Tidak berlaku', 'gray'] };
var TL_ST = { BARU: 'blue', PROSES: 'amber', SELESAI: 'blue', DIVERIFIKASI: 'green', DITOLAK: 'red' };
function akrBadge(st) { var a = AKR_ST[st] || [st, 'gray']; return '<span class="badge b-' + a[1] + '">' + esc(a[0]) + '</span>'; }
function tlBadge(t) {
  return '<span class="badge b-' + (TL_ST[t.status] || 'gray') + '">' + esc(t.status_label || t.status) + '</span>' + (t.terlambat ? ' <span class="badge b-red">Terlambat</span>' : '');
}
function optHtml(list, kosong) { return (kosong ? '<option value="">' + esc(kosong) + '</option>' : '') + list.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); }
function linkHtml(u) { return /^https?:\/\//i.test(u || '') ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Buka tautan</a>' : '<span class="muted">–</span>'; }

async function showPk() {
  loading(); var my = S.seq;
  var lv = (S.user.manajemen || {}).lihat || [];
  if (!S.pkLevel || lv.indexOf(S.pkLevel) < 0) S.pkLevel = lv[0] || 'prodi';
  renderTabs();
  try {
    var d = await api('prodiKelola', { tahun: S.tahun, level: S.pkLevel });
    if (my !== S.seq) return;
    S.pk = d; renderPk();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function bannerKelola(d) {
  return d.boleh_kelola
    ? '<div class="alert blue">Anda mengelola halaman ini sebagai <b>' + esc(d.pengelola) + '</b>: profil, pimpinan, dokumen, dan tindak lanjut dapat diubah.</div>'
    : '<div class="alert gray">Mode lihat saja. Data pada halaman ini hanya dapat diubah oleh <b>' + esc(d.pengelola) + '</b>.</div>';
}
function lengkapBar(l) {
  return '<span class="bar' + (l.skor < 60 ? ' lo' : '') + '"><i style="width:' + l.skor + '%"></i></span><b>' + l.skor + '%</b>' +
    (l.kurang.length ? '<small>Kurang: ' + esc(l.kurang.join(', ')) + '</small>' : '');
}
function renderPk() {
  var d = S.pk, r = d.ringkasan, lv = d.level, adaAkr = lv === 'prodi' || lv === 'universitas', nm = LEVEL_LABEL[lv], prodi = lv === 'prodi';
  var kp = kpi('Jumlah ' + nm.toLowerCase(), r.total) + kpi('Kelengkapan data', r.rata_lengkap + '%', 'rata-rata', r.rata_lengkap >= 80 ? 'ok' : 'warn') +
    kpi('Belum lengkap', r.belum_lengkap, '', r.belum_lengkap ? 'warn' : '');
  if (adaAkr) kp += kpi('Akreditasi berlaku', r.akreditasi_berlaku, '', 'ok') + kpi('Segera berakhir', r.segera_berakhir, 'dalam 180 hari', r.segera_berakhir ? 'warn' : '') +
    kpi('Kedaluwarsa', r.kedaluwarsa, '', r.kedaluwarsa ? 'hot' : '');
  kp += kpi('Tindak lanjut terbuka', r.tl_terbuka, r.tl_terlambat + ' terlambat', r.tl_terlambat ? 'hot' : '');
  var kol = 6 + (prodi ? 1 : 0);
  $('#view').innerHTML = head('Manajemen ' + nm + ' — Tahun ' + d.tahun, 'Profil, riwayat pimpinan, dokumen, dan tindak lanjut temuan audit untuk ' + nm.toLowerCase() + ' dalam cakupan Anda.') +
    bannerKelola(d) + '<div class="kpis">' + kp + '</div>' +
    '<div class="tools"><input id="pkq" placeholder="Cari ' + esc(nm.toLowerCase()) + ', fakultas, pimpinan…" value="' + esc(S.pkq || '') + '">' +
    (adaAkr ? '<select id="pks"><option value="">Semua status akreditasi</option>' + Object.keys(AKR_ST).map(function (k) { return '<option value="' + k + '">' + esc(AKR_ST[k][0]) + '</option>'; }).join('') + '</select>' : '') +
    '<select id="pkc"><option value="">Semua kelengkapan</option><option value="belum">Belum lengkap</option><option value="lengkap">Sudah lengkap</option></select></div>' +
    '<div class="actions" style="margin:0 0 12px"><button class="btn sec" id="pkExp">Ekspor CSV</button></div>' +
    '<div class="card"><div class="rk"><table><thead><tr><th>' + esc(nm) + '</th><th>Akreditasi</th><th>Berlaku sampai</th><th>Pimpinan</th>' + (prodi ? '<th>Mahasiswa / Dosen</th>' : '') +
    '<th>Kelengkapan</th><th>Dokumen</th><th>Tindak lanjut</th><th></th></tr></thead><tbody id="pktb"></tbody></table></div><p class="muted" id="pkcnt"></p></div>';
  if ($('#pks')) $('#pks').value = S.pks || '';
  $('#pkc').value = S.pkc || '';
  $('#pkq').oninput = function () { S.pkq = this.value; fillPk(); };
  if ($('#pks')) $('#pks').onchange = function () { S.pks = this.value; fillPk(); };
  $('#pkc').onchange = function () { S.pkc = this.value; fillPk(); };
  $('#pkExp').onclick = function () { unduhTeks('manajemen_' + lv + '_' + d.tahun + '_v1.19.csv', pkCsv(d)); };
  $('#pktb').onclick = function (e) { var tr = e.target.closest('tr[data-id]'); if (tr && e.target.closest('.pkk')) openPkDetail(tr.dataset.id); };
  fillPk();
}
function pkCsv(d) {
  var lines = [['unit', 'nama_unit', 'level', 'jenjang', 'fakultas', 'akreditasi', 'lembaga', 'berlaku_sampai', 'status_akreditasi', 'pimpinan', 'mahasiswa_aktif', 'dosen_tetap', 'dokumen', 'kelengkapan_persen', 'data_kurang', 'tl_terbuka', 'tl_terlambat'].map(csvCell).join(',')];
  d.unit.forEach(function (u) {
    lines.push([u.unit_id, u.nama, u.level, u.jenjang, u.fakultas, u.akreditasi, u.lembaga, u.berlaku_sampai, (AKR_ST[u.akr_status] || [u.akr_status])[0], u.kaprodi, u.mhs_aktif, u.dosen_tetap, u.dokumen,
      u.lengkap.skor, u.lengkap.kurang.join('; '), u.tl.terbuka, u.tl.terlambat].map(csvCell).join(','));
  });
  return '﻿' + lines.join('\r\n');
}
function fillPk() {
  var d = S.pk, q = (S.pkq || '').toLowerCase(), prodi = d.level === 'prodi', ubah = d.boleh_kelola;
  var rows = d.unit.filter(function (u) {
    if (S.pks && u.akr_status !== S.pks) return false;
    if (S.pkc === 'belum' && u.lengkap.skor >= 100) return false;
    if (S.pkc === 'lengkap' && u.lengkap.skor < 100) return false;
    return !q || (u.nama + ' ' + u.unit_id + ' ' + u.fakultas + ' ' + u.kaprodi + ' ' + u.akreditasi).toLowerCase().indexOf(q) >= 0;
  });
  $('#pktb').innerHTML = rows.map(function (u) {
    return '<tr data-id="' + esc(u.unit_id) + '"><td><b>' + esc(u.nama) + '</b><small>' + esc(levelSub(u, true)) + ' · ' + esc(u.unit_id) + '</small></td>' +
      '<td>' + (u.akreditasi ? '<b>' + esc(u.akreditasi) + '</b>' + (u.lembaga ? '<small>' + esc(u.lembaga) + '</small>' : '') + ' ' : '') + akrBadge(u.akr_status) + '</td>' +
      '<td>' + (u.berlaku_sampai ? esc(tgl(u.berlaku_sampai)) : '<span class="muted">–</span>') + '</td>' +
      '<td>' + (u.kaprodi ? esc(u.kaprodi) + (u.kaprodi_sumber === 'penugasan' ? '<small>dari penugasan audit</small>' : '<small>' + esc(u.pimpinan_jabatan || '') + '</small>') : '<span class="muted">–</span>') + '</td>' +
      (prodi ? '<td>' + (u.mhs_aktif === '' ? '–' : esc(u.mhs_aktif)) + ' / ' + (u.dosen_tetap === '' ? '–' : esc(u.dosen_tetap)) + '</td>' : '') +
      '<td>' + lengkapBar(u.lengkap) + '</td><td>' + esc(u.dokumen) + '</td>' +
      '<td>' + (u.tl.total ? esc(u.tl.terbuka) + ' terbuka' + (u.tl.terlambat ? ' <span class="badge b-red">' + esc(u.tl.terlambat) + ' terlambat</span>' : '') + '<small>dari ' + esc(u.tl.total) + ' temuan</small>' : '<span class="muted">–</span>') + '</td>' +
      '<td><button class="btn sec sm pkk">' + (ubah ? 'Kelola' : 'Lihat') + '</button></td></tr>';
  }).join('') || '<tr><td colspan="' + (prodi ? 9 : 8) + '" class="muted">Tidak ada unit yang cocok.</td></tr>';
  $('#pkcnt').textContent = rows.length + ' dari ' + d.unit.length + ' unit.';
}

/* ---------- v1.15: Riwayat Audit lintas tahun ---------- */
async function showRiwayat() {
  loading(); var my = S.seq;
  try { var d = await api('riwayatAudit', {}); if (my !== S.seq) return; S.rw = d; renderRiwayat(); } catch (e) { if (my === S.seq) showErr(e); }
}
function renderRiwayat() {
  var d = S.rw;
  $('#view').innerHTML = head('Riwayat Audit', 'Skor dan kategori audit setiap unit pada seluruh tahun yang terdaftar (skala 0–' + d.skor_maks + '), beserta arah perubahan dua tahun terakhir yang bernilai.') +
    '<div class="kpis">' + d.rata.map(function (r) { return kpi('Rata-rata ' + r.tahun, r.rata_skor === null ? '–' : num(r.rata_skor), r.unit_bernilai + ' unit bernilai'); }).join('') + '</div>' +
    '<div class="tools"><input id="rwq" placeholder="Cari unit atau fakultas…" value="' + esc(S.rwq || '') + '"><select id="rwl"><option value="">Semua tingkat</option>' +
    ['prodi', 'jurusan', 'fakultas', 'universitas'].map(function (l) { return '<option value="' + l + '">' + esc(LEVEL_LABEL[l]) + '</option>'; }).join('') + '</select></div>' +
    '<div class="actions" style="margin:0 0 12px"><button class="btn sec" id="rwCsv">Ekspor CSV</button><button class="btn sec" id="rwCetak">Cetak</button></div>' +
    '<div class="card"><div class="rk"><table><thead><tr><th>Unit</th>' + d.tahunList.map(function (t) { return '<th>' + esc(t) + '</th>'; }).join('') + '<th>Tren</th><th></th></tr></thead><tbody id="rwtb"></tbody></table></div><p class="muted" id="rwcnt"></p></div>';
  $('#rwl').value = S.rwl || '';
  $('#rwq').oninput = function () { S.rwq = this.value; fillRiwayat(); };
  $('#rwl').onchange = function () { S.rwl = this.value; fillRiwayat(); };
  $('#rwCsv').onclick = function () { unduhTeks('riwayat_audit_v1.19.csv', riwayatCsv()); };
  $('#rwCetak').onclick = cetakRiwayat;
  $('#rwtb').onclick = function (e) { var tr = e.target.closest('tr[data-id]'); if (tr && e.target.closest('.rwbuka')) { S.prodiId = tr.dataset.id; go('prodi'); } };
  fillRiwayat();
}
function riwayatRows() {
  var q = (S.rwq || '').toLowerCase();
  return S.rw.unit.filter(function (u) { return (!S.rwl || u.level === S.rwl) && (!q || (u.nama + ' ' + u.fakultas).toLowerCase().indexOf(q) >= 0); });
}
var ARAH = { naik: ['▲ naik', 'green'], turun: ['▼ turun', 'red'], tetap: ['= tetap', 'gray'] };
function fillRiwayat() {
  var d = S.rw, rows = riwayatRows();
  $('#rwtb').innerHTML = rows.map(function (u) {
    var a = ARAH[u.arah];
    return '<tr data-id="' + esc(u.unit_id) + '"><td><b>' + esc(u.nama) + '</b><small>' + esc(LEVEL_LABEL[u.level]) + (u.fakultas ? ' · ' + esc(u.fakultas) : '') + '</small></td>' +
      d.tahunList.map(function (t) {
        var x = u.tahun[t];
        if (!x) return '<td class="muted">–</td>';
        if (x.skor === null) return '<td><span class="muted">' + (x.status === 'BELUM_MULAI' ? '–' : 'belum tampil') + '</span></td>';
        return '<td><b>' + num(x.skor) + '</b><small>' + esc(x.kategori) + '</small></td>';
      }).join('') +
      '<td>' + (a ? '<span class="badge b-' + a[1] + '">' + a[0] + '</span><small>' + (u.selisih > 0 ? '+' : '') + num(u.selisih) + '</small>' : '<span class="muted">–</span>') + '</td>' +
      '<td><button class="btn sec sm rwbuka">Buka borang</button></td></tr>';
  }).join('') || '<tr><td colspan="' + (d.tahunList.length + 3) + '" class="muted">Tidak ada unit yang cocok.</td></tr>';
  $('#rwcnt').textContent = rows.length + ' dari ' + d.unit.length + ' unit.';
}
function riwayatCsv() {
  var d = S.rw, L = [['unit', 'tingkat', 'fakultas'].concat(d.tahunList.map(function (t) { return 'skor_' + t; })).concat(d.tahunList.map(function (t) { return 'kategori_' + t; })).concat(['arah', 'selisih']).map(csvCell).join(',')];
  riwayatRows().forEach(function (u) {
    L.push([u.nama, LEVEL_LABEL[u.level], u.fakultas].concat(d.tahunList.map(function (t) { var x = u.tahun[t]; return x && x.skor !== null ? x.skor : ''; }))
      .concat(d.tahunList.map(function (t) { var x = u.tahun[t]; return x ? x.kategori : ''; })).concat([u.arah, u.selisih === null ? '' : u.selisih]).map(csvCell).join(','));
  });
  return '﻿' + L.join('\r\n');
}
function cetakRiwayat() {
  var d = S.rw, rows = riwayatRows();
  cetak('Riwayat Audit Mutu Internal',
    '<table><thead><tr><th>No</th><th>Unit</th>' + d.tahunList.map(function (t) { return '<th>' + esc(t) + '</th>'; }).join('') + '<th>Tren</th></tr></thead><tbody>' +
    rows.map(function (u, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(u.nama) + ' <small>(' + esc(LEVEL_LABEL[u.level]) + ')</small></td>' +
        d.tahunList.map(function (t) { var x = u.tahun[t]; return '<td>' + (x && x.skor !== null ? num(x.skor) + ' ' + esc(x.kategori) : '–') + '</td>'; }).join('') +
        '<td>' + (u.arah ? esc(ARAH[u.arah][0]) + ' (' + (u.selisih > 0 ? '+' : '') + num(u.selisih) + ')' : '–') + '</td></tr>';
    }).join('') + '</tbody></table><p>Skala skor 0–' + d.skor_maks + '.</p>', { nama: 'Seluruh unit pada daftar (' + rows.length + ')', level: '' });
}


/* ---------- v1.14: Tugas Audit (sisi auditor) ---------- */
var TAHAP_C = { BELUM_SIAP: 'gray', PERLU_DINILAI: 'red', SEDANG_DINILAI: 'amber', SIAP_DIKIRIM: 'blue', DIKEMBALIKAN: 'red', SELESAI_DINILAI: 'green' };
async function showTugas() {
  loading(); var my = S.seq;
  try {
    var d = await api('tugasAudit', { tahun: S.tahun });
    if (my !== S.seq) return;
    S.tg = d; renderTugas();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderTugas() {
  var d = S.tg, r = d.ringkasan;
  $('#view').innerHTML = head('Tugas Audit — Tahun ' + d.tahun, d.role === 'auditor' ? 'Unit yang ditugaskan kepada Anda beserta tahap kerja, tanggal audit, progres penilaian, dan skor.' : 'Seluruh unit dalam cakupan Anda beserta auditor, tahap kerja, progres penilaian, dan skor.') +
    '<div class="kpis">' + kpi('Unit', r.total) + kpi('Perlu dinilai', r.perlu_dinilai, '', r.perlu_dinilai ? 'warn' : '') + kpi('Sedang dinilai', r.sedang_dinilai) +
    kpi('Siap dikirim', r.siap_dikirim) + kpi('Dikembalikan', r.dikembalikan, '', r.dikembalikan ? 'hot' : '') + kpi('Sudah dinilai', r.selesai, '', 'ok') +
    kpi('Rata-rata skor audit', r.rata_skor_audit === null ? '–' : num(r.rata_skor_audit), 'skala 0–4') + '</div>' +
    '<div class="tools"><input id="tgq" placeholder="Cari unit, fakultas, auditor…" value="' + esc(S.tgq || '') + '">' +
    '<select id="tgt"><option value="">Semua tahap</option>' + Object.keys(d.tahapList).map(function (k) { return '<option value="' + k + '">' + esc(d.tahapList[k]) + '</option>'; }).join('') + '</select>' +
    '<select id="tgl"><option value="">Semua tingkat</option>' + ['prodi', 'jurusan', 'fakultas', 'universitas'].map(function (l) { return '<option value="' + l + '">' + esc(LEVEL_LABEL[l]) + '</option>'; }).join('') + '</select></div>' +
    '<div class="actions" style="margin:0 0 12px"><button class="btn sec" id="tgCsv">Ekspor CSV</button><button class="btn sec" id="tgCetak">Cetak daftar</button></div>' +
    '<div class="card"><div class="rk"><table><thead><tr><th>Unit</th><th>Auditor</th><th>Tanggal audit</th><th>Tahap</th><th>Progres audit</th><th>Skor isian → audit</th><th>Temuan</th><th></th></tr></thead><tbody id="tgtb"></tbody></table></div><p class="muted" id="tgcnt"></p></div>';
  $('#tgt').value = S.tgt || ''; $('#tgl').value = S.tgl || '';
  $('#tgq').oninput = function () { S.tgq = this.value; fillTugas(); };
  $('#tgt').onchange = function () { S.tgt = this.value; fillTugas(); };
  $('#tgl').onchange = function () { S.tgl = this.value; fillTugas(); };
  $('#tgCsv').onclick = function () { unduhTeks('tugas_audit_' + d.tahun + '_v1.19.csv', tugasCsv(tugasRows())); };
  $('#tgCetak').onclick = cetakTugas;
  $('#tgtb').onclick = function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    if (e.target.closest('.tgbuka')) { S.prodiId = tr.dataset.id; go('prodi'); }
    else if (e.target.closest('.tgcetak')) cetakLembarAudit(tr.dataset.id);
  };
  fillTugas();
}
function tugasRows() {
  var d = S.tg, q = (S.tgq || '').toLowerCase();
  return d.unit.filter(function (u) {
    if (S.tgt && u.tahap !== S.tgt) return false;
    if (S.tgl && u.level !== S.tgl) return false;
    return !q || (u.nama + ' ' + u.fakultas + ' ' + u.auditor.join(' ')).toLowerCase().indexOf(q) >= 0;
  });
}
function tugasCsv(rows) {
  var lines = [['unit', 'tingkat', 'fakultas', 'auditor', 'tanggal_audit', 'tahap', 'status_alur', 'progres_audit', 'skor_isian', 'skor_audit', 'selisih', 'skor_resmi', 'kategori', 'temuan', 'tl_terbuka'].map(csvCell).join(',')];
  rows.forEach(function (u) {
    lines.push([u.nama, LEVEL_LABEL[u.level], u.fakultas, u.auditor.join('; '), u.tanggal, u.tahap_label, (STATUS[u.status] || { t: u.status }).t, u.progres_audit,
      u.skor_prodi === null ? '' : u.skor_prodi, u.skor_audit === null ? '' : u.skor_audit, u.selisih === null ? '' : u.selisih, u.skor === null ? '' : u.skor, u.kategori, u.temuan, u.tl_terbuka].map(csvCell).join(','));
  });
  return '﻿' + lines.join('\r\n');
}
function fillTugas() {
  var rows = tugasRows();
  $('#tgtb').innerHTML = rows.map(function (u) {
    return '<tr data-id="' + esc(u.unit_id) + '"><td><b>' + esc(u.nama) + '</b><small>' + esc(LEVEL_LABEL[u.level]) + (u.fakultas ? ' · ' + esc(u.fakultas) : '') + '</small></td>' +
      '<td>' + (u.auditor.length ? esc(u.auditor.join(', ')) : '<span class="muted">belum ditugaskan</span>') + '</td>' +
      '<td>' + (u.tanggal ? esc(tgl(u.tanggal)) : '<span class="muted">–</span>') + '</td>' +
      '<td><span class="badge b-' + (TAHAP_C[u.tahap] || 'gray') + '">' + esc(u.tahap_label) + '</span><small>' + esc((STATUS[u.status] || { t: u.status }).t) + '</small></td>' +
      '<td><span class="bar' + (u.progres_audit < 60 ? ' lo' : '') + '"><i style="width:' + u.progres_audit + '%"></i></span><b>' + u.progres_audit + '%</b></td>' +
      '<td style="white-space:nowrap">' + num(u.skor_prodi) + ' → <b>' + num(u.skor_audit) + '</b>' + (u.selisih === null ? '' : '<small>selisih ' + (u.selisih > 0 ? '+' : '') + num(u.selisih) + '</small>') + '</td>' +
      '<td>' + esc(u.temuan) + (u.tl_terbuka ? '<small>' + esc(u.tl_terbuka) + ' TL terbuka</small>' : '') + '</td>' +
      '<td><div style="display:flex;flex-direction:column;gap:4px;min-width:104px"><button class="btn sec sm tgbuka">Buka borang</button><button class="btn sec sm tgcetak">Cetak lembar</button></div></td></tr>';
  }).join('') || '<tr><td colspan="8" class="muted">Tidak ada tugas audit yang cocok.</td></tr>';
  $('#tgcnt').textContent = rows.length + ' dari ' + S.tg.unit.length + ' unit.';
}
function cetakTugas() {
  var rows = tugasRows(), d = S.tg;
  cetak('Daftar Tugas dan Skor Audit',
    '<table><thead><tr><th>No</th><th>Unit</th><th>Auditor</th><th>Tanggal audit</th><th>Tahap</th><th>Progres</th><th>Skor isian</th><th>Skor audit</th><th>Selisih</th><th>Temuan</th></tr></thead><tbody>' +
    rows.map(function (u, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(u.nama) + ' <small>(' + esc(LEVEL_LABEL[u.level]) + ')</small></td><td>' + esc(u.auditor.join(', ') || '–') + '</td><td>' + esc(u.tanggal ? tgl(u.tanggal) : '–') + '</td><td>' + esc(u.tahap_label) +
        '</td><td>' + u.progres_audit + '%</td><td>' + num(u.skor_prodi) + '</td><td>' + num(u.skor_audit) + '</td><td>' + (u.selisih === null ? '–' : num(u.selisih)) + '</td><td>' + esc(u.temuan) + '</td></tr>';
    }).join('') + '</tbody></table><p>Rata-rata skor audit: <b>' + (d.ringkasan.rata_skor_audit === null ? '–' : num(d.ringkasan.rata_skor_audit)) + '</b> dari 4.</p>',
    { nama: 'Seluruh unit pada daftar (' + rows.length + ')', level: '' });
}
async function cetakLembarAudit(id) {
  try {
    var g = await api('getIsian', { prodi_id: id, tahun: S.tahun }), cur = null, h = '';
    h += '<table class="pmeta"><tr><td>Status</td><td>: ' + esc((STATUS[g.status] || { t: g.status }).t) + '</td></tr>' +
      (g.penugasan ? '<tr><td>Auditor</td><td>: ' + esc(g.penugasan.auditor.join(', ')) + (g.penugasan.tanggal ? ' — tanggal audit ' + esc(tgl(g.penugasan.tanggal)) : '') + '</td></tr>' : '') +
      '<tr><td>Skor</td><td>: isian ' + num(g.skor_prodi) + ' · audit ' + num(g.skor_audit) + ' · resmi ' + num(g.skor) + ' ' + esc(g.kategori || '') + ' (skala 0–4)</td></tr></table>';
    g.items.forEach(function (it) {
      if (it.standar !== cur) { if (cur !== null) h += '</tbody></table>'; cur = it.standar; h += '<h3>' + esc(cur) + '</h3><table><thead><tr><th>Kode</th><th>Pernyataan</th><th>Jawaban unit</th><th>Bukti</th><th>Jawaban audit</th><th>Nilai audit</th><th>Temuan</th></tr></thead><tbody>'; }
      h += '<tr><td>' + esc(it.kode) + '</td><td>' + esc(it.pernyataan) + '</td><td>' + esc(it.jawaban === '' ? '–' : it.jawaban) + '</td><td>' + esc(it.bukti_url || '–') + '</td><td>' + esc(it.audit_jawaban === '' ? '–' : it.audit_jawaban) +
        '</td><td>' + (it.audit_nilai === null ? '–' : esc(num(it.audit_nilai))) + '</td><td>' + esc(it.temuan || '') + '</td></tr>';
    });
    if (cur !== null) h += '</tbody></table>';
    h += '<div class="ttd"><span>Auditor</span><span>Kepala unit</span></div>';
    var u = S.tg.unit.filter(function (x) { return x.unit_id === id; })[0] || { nama: g.prodi.nama, level: g.prodi.level };
    cetak('Lembar Audit', h, { nama: u.nama, level: u.level, pim: null });
  } catch (e) { toast(e.message, 'err'); }
}


/* ---------- v1.13: skor per bidang, tren tahunan, cetak ---------- */
function persen(s, m) { return s === null || s === undefined ? '–' : (Math.round(s / (m || 4) * 10000) / 100).toLocaleString('id-ID') + '%'; }
async function loadTren() {
  var my = S.seq, d = S.pkd, box = $('#trenBox');
  if (!box) return;
  try {
    var r = await api('trenAudit', { unit_id: d.unit.unit_id }, { silent: true });
    if (my !== S.seq || S.pkd !== d) return;
    S.tren = r; renderTren();
  } catch (e) { if (my === S.seq && $('#trenBox')) $('#trenBox').innerHTML = '<h3>Skor dan riwayat audit</h3><p class="muted">' + esc(e.message) + '</p>'; }
}
function renderTren() {
  var r = S.tren, d = S.pkd, box = $('#trenBox'), ini = r.tren.filter(function (x) { return x.tahun === S.tahun; })[0];
  var ada = r.tren.some(function (x) { return x.status !== 'BELUM_MULAI'; });
  var h = '<h3>Skor dan riwayat audit</h3>';
  if (!ada) { box.innerHTML = h + '<p class="muted">Belum ada borang yang diisi pada tahun mana pun.</p>'; return; }
  var st = ini ? STATUS[ini.status] : null;
  if (ini) {
    h += '<div class="kpis">' + kpi('Skor ' + ini.tahun, ini.tampil && ini.skor !== null ? num(ini.skor) : '–', ini.tampil ? persen(ini.skor, ini.skor_maks) + ' dari maks. ' + ini.skor_maks : 'belum dapat dilihat') +
      kpi('Kategori', ini.kategori || '–') + kpi('Status', st ? st.t : ini.status) + kpi('Progres isian', ini.progres + '%') + kpi('Temuan audit', ini.temuan, '', ini.temuan ? 'warn' : '') + '</div>';
  }
  var adaStd = ini && ini.standar.length;
  h += '<div class="grid2">' + (adaStd ? '<div class="card"><h3>Skor per bidang — ' + ini.tahun + '</h3><div class="cv"><canvas id="trb"></canvas></div></div>' : '') +
    '<div class="card"><h3>Tren skor per tahun</h3><div class="cv"><canvas id="trl"></canvas></div></div></div>';
  h += '<div class="rk"><table><thead><tr><th>Tahun</th><th>Status</th><th>Progres</th><th>Skor</th><th>Kategori</th><th>Temuan</th></tr></thead><tbody>' +
    r.tren.slice().reverse().map(function (x) {
      var s = STATUS[x.status];
      return '<tr><td><b>' + esc(x.tahun) + '</b></td><td>' + (s ? '<span class="badge b-' + s.c + '">' + esc(s.t) + '</span>' : esc(x.status)) + '</td><td>' + esc(x.progres) + '%</td><td>' +
        (x.tampil && x.skor !== null ? num(x.skor) + ' <small>' + persen(x.skor, x.skor_maks) + '</small>' : '–') + '</td><td>' + esc(x.kategori || '–') + '</td><td>' + esc(x.temuan) + '</td></tr>';
    }).join('') + '</tbody></table></div>' +
    '<div class="actions"><button class="btn sec" id="cSkor">Cetak skor instrumen</button><button class="btn sec" id="cJawab">Cetak jawaban</button><button class="btn sec" id="cRek">Cetak rekomendasi</button></div>';
  box.innerHTML = h;
  if (adaStd) chart('trb', { type: 'bar', data: { labels: ini.standar.map(function (x) { return x.standar; }),
    datasets: [{ label: 'Skor', data: ini.standar.map(function (x) { return x.skor; }), backgroundColor: '#0d9488' }, { label: 'Skor maksimum', data: ini.standar.map(function () { return ini.skor_maks; }), backgroundColor: '#e2e8f0' }] },
    options: { maintainAspectRatio: false, animation: false, scales: { y: { min: 0, max: 4 } } } });
  var dg = r.tren.filter(function (x) { return x.tampil && x.skor !== null; });
  chart('trl', { type: 'line', data: { labels: dg.map(function (x) { return x.tahun; }), datasets: [{ label: 'Skor', data: dg.map(function (x) { return x.skor; }), borderColor: '#0d9488', backgroundColor: '#0d9488', tension: .25 }] },
    options: { maintainAspectRatio: false, animation: false, scales: { y: { min: 0, max: 4 } }, plugins: { legend: { display: false } } } });
  $('#cSkor').onclick = cetakSkor; $('#cJawab').onclick = cetakJawaban; $('#cRek').onclick = cetakRekomendasi;
}
function cetak(judul, isi, ctxu) {
  var d = S.pkd, el = $('#printArea'), u = ctxu || d.unit, pim = ctxu ? (ctxu.pim || null) : ((d.pimpinan_aktif || [])[0] || (d.penugasan && d.penugasan.kaprodi ? { jabatan: 'Pimpinan', nama: d.penugasan.kaprodi } : null));
  el.innerHTML = '<h2>' + esc(judul) + ' — ' + esc(S.tahun) + '</h2><table class="pmeta"><tr><td>Institusi</td><td>: ' + esc((S.cfg && S.cfg.nama) || '') + '</td></tr>' +
    '<tr><td>' + esc(LEVEL_LABEL[u.level] || 'Unit') + ' yang diaudit</td><td>: ' + esc(u.nama) + '</td></tr>' +
    (pim ? '<tr><td>' + esc(pim.jabatan) + '</td><td>: ' + esc(pim.nama) + '</td></tr>' : '') +
    '<tr><td>Dicetak</td><td>: ' + esc(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })) + ' oleh ' + esc(S.user.nama) + '</td></tr></table>' + isi;
  var bersih = function () { document.body.classList.remove('printing'); el.innerHTML = ''; window.removeEventListener('afterprint', bersih); };
  window.addEventListener('afterprint', bersih);
  document.body.classList.add('printing');
  window.print();
}
function cetakSkor() {
  var ini = S.tren.tren.filter(function (x) { return x.tahun === S.tahun; })[0];
  if (!ini || !ini.tampil || ini.skor === null) { toast('Skor belum dapat dicetak: borang belum disahkan atau belum ada nilai.', 'err'); return; }
  cetak('Skor Instrumen Audit Mutu Internal',
    '<table class="pmeta"><tr><td>Nilai seluruh skor audit</td><td>: <b>' + esc(num(ini.skor)) + '</b> dari ' + ini.skor_maks + '</td></tr><tr><td>Persentase</td><td>: <b>' + esc(persen(ini.skor, ini.skor_maks)) + '</b> (' + esc(ini.kategori) + ')</td></tr></table>' +
    '<table><thead><tr><th>No</th><th>Perincian skor audit</th><th>Skor</th><th>Skor maks</th><th>%</th></tr></thead><tbody>' +
    ini.standar.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.standar) + '</td><td>' + (x.skor === null ? '–' : esc(num(x.skor))) + '</td><td>' + ini.skor_maks + '</td><td>' + esc(persen(x.skor, ini.skor_maks)) + '</td></tr>'; }).join('') +
    '</tbody></table><div class="ttd"><span>Auditor</span><span>Kepala unit</span></div>');
}
async function ambilIsian() { return api('getIsian', { prodi_id: S.pkd.unit.unit_id, tahun: S.tahun }); }
async function cetakJawaban() {
  try {
    var g = await ambilIsian(), cur = null, h = '';
    g.items.forEach(function (it) {
      if (it.standar !== cur) { if (cur !== null) h += '</tbody></table>'; cur = it.standar; h += '<h3>' + esc(cur) + '</h3><table><thead><tr><th>Kode</th><th>Pernyataan</th><th>Jawaban unit</th><th>Nilai</th><th>Jawaban audit</th><th>Catatan</th></tr></thead><tbody>'; }
      h += '<tr><td>' + esc(it.kode) + '</td><td>' + esc(it.pernyataan) + '</td><td>' + esc(it.jawaban === '' ? '–' : it.jawaban) + '</td><td>' + (it.nilai === null ? '–' : esc(num(it.nilai))) + '</td><td>' + esc(it.audit_jawaban === '' ? '–' : it.audit_jawaban) + '</td><td>' + esc(it.catatan || '') + '</td></tr>';
    });
    if (cur !== null) h += '</tbody></table>';
    cetak('Jawaban Borang', h || '<p>Tidak ada butir.</p>');
  } catch (e) { toast(e.message, 'err'); }
}
async function cetakRekomendasi() {
  try {
    var g = await ambilIsian(), d = S.pkd;
    var tm = g.items.filter(function (it) { return it.temuan; });
    var h = '<h3>Temuan dan rekomendasi auditor</h3><table><thead><tr><th>Kode</th><th>Pernyataan</th><th>Temuan / rekomendasi</th></tr></thead><tbody>' +
      (tm.map(function (it) { return '<tr><td>' + esc(it.kode) + '</td><td>' + esc(it.pernyataan) + '</td><td>' + esc(it.temuan) + '</td></tr>'; }).join('') || '<tr><td colspan="3">Tidak ada temuan.</td></tr>') + '</tbody></table>' +
      '<h3>Tindak lanjut</h3><table><thead><tr><th>No</th><th>Temuan</th><th>Kategori</th><th>Tindakan perbaikan</th><th>Penanggung jawab</th><th>Target</th><th>Status</th></tr></thead><tbody>' +
      (d.tindak_lanjut.map(function (t) { return '<tr><td>' + esc(t.tl_id) + '</td><td>' + esc(t.temuan) + '</td><td>' + esc(t.kategori) + '</td><td>' + esc(t.tindakan || '–') + '</td><td>' + esc(t.penanggung_jawab || '–') + '</td><td>' + esc(t.target_selesai ? tgl(t.target_selesai) : '–') + '</td><td>' + esc(t.status_label || t.status) + '</td></tr>'; }).join('') || '<tr><td colspan="7">Belum ada tindak lanjut.</td></tr>') + '</tbody></table>';
    cetak('Rekomendasi dan Tindak Lanjut', h);
  } catch (e) { toast(e.message, 'err'); }
}
async function openPkDetail(id) {
  loading(); var my = S.seq;
  try {
    var d = await api('prodiDetail', { unit_id: id, tahun: S.tahun });
    if (my !== S.seq) return;
    S.pkd = d; S.view = 'pk'; S.pkLevel = d.unit.level; renderTabs(); renderPkDetail();
  } catch (e) { if (my === S.seq) showErr(e); }
}
async function reloadPkDetail(msg) { if (msg) toast(msg, 'ok'); await openPkDetail(S.pkd.unit.unit_id); }
function renderPkDetail() {
  var d = S.pkd, u = d.unit, p = d.profil || {}, b = d.boleh, o = d.opsi, rt = d.ringkasan_tl;
  var ro = b.profil ? '' : ' disabled';
  var h = '<p><button class="btn sec" id="pkBack">← Daftar ' + esc(LEVEL_LABEL[S.pkLevel] || 'unit').toLowerCase() + '</button></p>' +
    head(u.nama, levelSub(u) + ' · ' + u.unit_id + ' · Tahun ' + d.tahun) + bannerKelola(d) +
    '<div class="card"><h3>Kelengkapan data</h3><p>' + lengkapBar(d.lengkap) + '</p></div>' +
    '<div class="card" id="trenBox"><h3>Skor dan riwayat audit</h3><p class="muted">Memuat…</p></div>' +
    (d.penugasan ? '<p class="muted">Auditor tahun ini: <b>' + esc(d.penugasan.auditor.join(', ')) + '</b>' + (d.penugasan.tanggal ? ' · Tanggal audit: <b>' + esc(tgl(d.penugasan.tanggal)) + '</b>' : '') + '</p>' : '') +
    '<div id="pkmsg"></div>' +
    '<div class="card"><h3>Profil &amp; akreditasi ' + akrBadge(d.akr_status) + '</h3>' +
    '<div class="fg"><label>Peringkat akreditasi<select id="pf_akr"' + ro + '>' + optHtml(o.akreditasi, '— belum diisi —') + '</select></label>' +
    '<label>Lembaga akreditasi<input id="pf_lem" maxlength="60" placeholder="mis. BAN-PT / LAMEMBA"' + ro + '></label>' +
    '<label>Nomor SK<input id="pf_sk" maxlength="60"' + ro + '></label>' +
    '<label>Tanggal SK<input type="date" id="pf_tsk"' + ro + '></label>' +
    '<label>Berlaku sampai<input type="date" id="pf_bs"' + ro + '></label>' +
    '<label>Mahasiswa aktif<input type="number" min="0" id="pf_mhs"' + ro + '></label>' +
    '<label>Dosen tetap<input type="number" min="0" id="pf_dos"' + ro + '></label>' +
    '<label>Tenaga kependidikan<input type="number" min="0" id="pf_ten"' + ro + '></label>' +
    '<label class="full">Kontak (email / telepon)<input id="pf_kon" maxlength="100"' + ro + '></label>' +
    '<label class="full">Sarana dan prasarana utama<input id="pf_sar" maxlength="300"' + ro + '></label>' +
    '<label class="full">Situs web (https://)<input id="pf_web" maxlength="500" placeholder="https://…"' + ro + '></label></div>' +
    (b.profil ? '<div class="actions"><button class="btn" id="pfSave">Simpan profil</button></div>' : '<p class="muted">Hanya ' + esc(d.pengelola) + ' yang dapat mengubah profil unit ini.</p>') + '</div>';
  if (d.agregat) h += agregatHtml(d.agregat, u.level, o.akreditasi);
  if ((d.anak || []).length) {
    h += '<div class="card"><h3>Unit di bawahnya (' + d.anak.length + ')</h3><div class="rk"><table><thead><tr><th>Unit</th><th>Tingkat</th><th></th></tr></thead><tbody>' +
      d.anak.map(function (x) {
        return '<tr data-unit="' + esc(x.unit_id) + '"><td><b>' + esc(x.nama) + '</b>' + (x.jenjang ? '<small>' + esc(x.jenjang) + '</small>' : '') + '</td><td>' + esc(LEVEL_LABEL[x.level] || x.level) + '</td>' +
          '<td>' + (x.akses ? '<button class="btn sec sm anakbuka">Buka</button>' : '<span class="muted">di luar cakupan Anda</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  // Riwayat pimpinan (semua tingkat)
  if (true) {
    var aktifSet = {};
    (d.pimpinan_aktif || []).forEach(function (x) { aktifSet[x.rk_id] = true; });
    var urut = d.jabatan_opsi || [];
    var daftar = (d.pimpinan || []).slice().sort(function (x, y) { return (urut.indexOf(x.jabatan) - urut.indexOf(y.jabatan)) || (x.mulai < y.mulai ? 1 : -1); });
    h += '<div class="card"><h3>Riwayat pimpinan</h3><div class="rk"><table><thead><tr><th>Jabatan</th><th>Nama</th><th>Email</th><th>Mulai</th><th>Selesai</th><th>No. SK</th><th></th></tr></thead><tbody>' +
      (daftar.map(function (k) {
        return '<tr data-id="' + esc(k.rk_id) + '"><td>' + esc(k.jabatan) + '</td><td><b>' + esc(k.nama) + '</b>' + (aktifSet[k.rk_id] ? ' <span class="badge b-green">Aktif</span>' : '') + '</td><td>' + esc(k.email || '–') + '</td><td>' + esc(tgl(k.mulai)) + '</td><td>' + (k.selesai ? esc(tgl(k.selesai)) : 'sekarang') + '</td><td>' + esc(k.no_sk || '–') + '</td>' +
          '<td style="white-space:nowrap">' + (b.pimpinan ? '<button class="btn sec sm kpe">Ubah</button> <button class="btn bad sm kph">Hapus</button>' : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="7" class="muted">Belum ada riwayat pimpinan.</td></tr>') + '</tbody></table></div>' +
      (b.pimpinan ? '<div id="kpbox"></div><div class="actions"><button class="btn sec" id="kpAdd">+ Tambah masa jabatan</button></div>' : '<p class="muted">Riwayat pimpinan hanya dapat diubah oleh ' + esc(d.pengelola) + '.</p>') + '</div>';
  }
  // Dokumen
  h += '<div class="card"><h3>Dokumen</h3><div class="tools"><input id="dkq" placeholder="Cari judul atau catatan…">' +
    '<select id="dkf"><option value="">Semua jenis</option>' + o.dokumen_jenis.map(function (j) { return '<option>' + esc(j) + '</option>'; }).join('') + '</select>' +
    '<button class="btn sec" id="dkCsv">Ekspor CSV</button></div>' +
    '<div class="rk"><table><thead><tr><th>Jenis</th><th>Judul</th><th>Tipe</th><th>Ukuran</th><th>Tahun</th><th>Tautan</th><th>Catatan</th><th></th></tr></thead><tbody id="dktb"></tbody></table></div><p class="muted" id="dkcnt"></p>' +
    (b.dokumen ? '<div id="dkbox"></div><div class="actions"><button class="btn sec" id="dkAdd">+ Tambah dokumen</button></div>' : '') + '</div>';
  // Tindak lanjut
  h += '<div class="card"><h3>Tindak lanjut temuan audit — ' + esc(d.tahun) + '</h3>' +
    '<p class="muted">Total ' + esc(rt.total) + ' · terbuka ' + esc(rt.terbuka) + ' · terlambat ' + esc(rt.terlambat) + ' · menunggu verifikasi ' + esc(rt.menunggu_verifikasi) + ' · terverifikasi ' + esc(rt.terverifikasi) + '</p>' +
    '<div class="rk"><table><thead><tr><th>No.</th><th>Butir</th><th>Temuan</th><th>Status</th><th>Target</th><th></th></tr></thead><tbody>' +
    (d.tindak_lanjut.map(function (t) {
      return '<tr data-id="' + esc(t.tl_id) + '"><td>' + esc(t.tl_id) + '<small>' + esc(t.kategori) + '</small></td><td>' + esc(t.kode || '–') + '</td><td>' + esc(t.temuan) + '</td><td>' + tlBadge(t) + '</td><td>' + (t.target_selesai ? esc(tgl(t.target_selesai)) : '–') + '</td><td><button class="btn sec sm tlk">Buka</button></td></tr>';
    }).join('') || '<tr><td colspan="6" class="muted">Belum ada temuan yang perlu ditindaklanjuti.</td></tr>') + '</tbody></table></div>' +
    '<div id="tlbox"></div>' +
    (b.temuan ? '<div class="actions"><button class="btn sec" id="tlAdd">+ Catat temuan</button></div>' : '') + '</div>';
  h += '<div class="card"><h3>Aktivitas terbaru</h3><div class="rk"><table><thead><tr><th>Waktu</th><th>Oleh</th><th>Aksi</th><th>Rincian</th></tr></thead><tbody>' +
    ((d.aktivitas || []).map(function (a) {
      return '<tr><td>' + esc(a.waktu) + '</td><td>' + esc(a.oleh) + '<small>' + esc(ROLE_LABEL[a.peran] || a.peran) + '</small></td><td>' + esc(a.aksi) + '</td><td>' + esc(a.detail) + '</td></tr>';
    }).join('') || '<tr><td colspan="4" class="muted">Belum ada aktivitas tercatat.</td></tr>') + '</tbody></table></div></div>';
  $('#view').innerHTML = h;
  loadTren();
  $('#view').querySelectorAll('.anakbuka').forEach(function (el) { el.onclick = function () { openPkDetail(el.closest('tr').dataset.unit); }; });
  $('#pkBack').onclick = function () { S.pkd = null; showPk(); };
  $('#pf_akr').value = p.akreditasi || ''; $('#pf_lem').value = p.lembaga || ''; $('#pf_sk').value = p.no_sk || '';
  $('#pf_tsk').value = p.tgl_sk || ''; $('#pf_bs').value = p.berlaku_sampai || '';
  $('#pf_mhs').value = p.mhs_aktif === undefined ? '' : p.mhs_aktif; $('#pf_dos').value = p.dosen_tetap === undefined ? '' : p.dosen_tetap;
  $('#pf_ten').value = p.tendik === undefined ? '' : p.tendik; $('#pf_kon').value = p.kontak || ''; $('#pf_sar').value = p.sarana || ''; $('#pf_web').value = p.website || '';
  if (b.profil) $('#pfSave').onclick = simpanProfil;
  var rowOf = function (list, key, el) { var tr = el.closest('tr[data-id]'); return tr ? list.filter(function (x) { return x[key] === tr.dataset.id; })[0] : null; };
  if (b.pimpinan) {
    $('#kpAdd').onclick = function () { openKaprodiForm(null); };
    $('#view').querySelectorAll('.kpe').forEach(function (el) { el.onclick = function () { openKaprodiForm(rowOf(d.pimpinan, 'rk_id', el)); }; });
    $('#view').querySelectorAll('.kph').forEach(function (el) { el.onclick = function () { hapusKaprodi(rowOf(d.pimpinan, 'rk_id', el)); }; });
  }
  S.dkq = ''; S.dkf = '';
  $('#dkq').oninput = function () { S.dkq = this.value; fillDok(); };
  $('#dkf').onchange = function () { S.dkf = this.value; fillDok(); };
  $('#dkCsv').onclick = function () { unduhTeks('dokumen_' + S.pkd.unit.unit_id.replace(/[^A-Za-z0-9]+/g, '_') + '_v1.19.csv', dokCsv()); };
  fillDok();
  if (b.dokumen) $('#dkAdd').onclick = function () { openDokForm(null); };
  $('#view').querySelectorAll('.tlk').forEach(function (el) { el.onclick = function () { openTl(rowOf(d.tindak_lanjut, 'tl_id', el)); }; });
  if (b.temuan) $('#tlAdd').onclick = function () { openTlBuat(); };
}
function agregatHtml(a, level, akrList) {
  var judul = { jurusan: 'Ringkasan jurusan', fakultas: 'Ringkasan fakultas', universitas: 'Ringkasan universitas' }[level] || 'Ringkasan';
  var k = '';
  if (level === 'universitas') k += kpi('Fakultas', a.jml_fakultas);
  if (level !== 'jurusan') k += kpi('Jurusan', a.jml_jurusan);
  k += kpi('Prodi', a.jml_prodi, a.prodi_berprofil + ' berprofil') + kpi('Mahasiswa aktif', a.mhs_aktif) + kpi('Dosen tetap', a.dosen_tetap) + kpi('Tenaga kependidikan', a.tendik);
  var akr = (akrList || Object.keys(a.akreditasi)).filter(function (x) { return a.akreditasi[x]; }).map(function (x) { return esc(x) + ': <b>' + a.akreditasi[x] + '</b>'; }).join(' · ');
  return '<div class="card" id="agrCard"><h3>' + judul + '</h3><p class="muted">Dihitung dari profil prodi di bawah unit ini.</p><div class="kpis">' + k + '</div>' +
    '<p class="muted">Akreditasi prodi: ' + (akr || 'belum ada data') + '</p></div>';
}

/* ---------- pemantauan tindak lanjut lintas unit ---------- */
async function showTl() {
  loading(); var my = S.seq;
  try {
    var d = await api('tlList', { tahun: S.tahun, status: S.tls || '' });
    if (my !== S.seq) return;
    S.tl = d; renderTl();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderTl() {
  var d = S.tl, r = d.ringkasan;
  $('#view').innerHTML = head('Tindak Lanjut Temuan — Tahun ' + d.tahun, 'Pantau perbaikan atas temuan audit pada seluruh unit dalam cakupan Anda. Klik unit untuk membuka dan memperbarui tindak lanjutnya.') +
    '<div class="kpis">' + kpi('Total temuan', r.total) + kpi('Terbuka', r.terbuka, '', r.terbuka ? 'warn' : '') + kpi('Terlambat', r.terlambat, '', r.terlambat ? 'hot' : '') +
    kpi('Menunggu verifikasi', r.menunggu_verifikasi) + kpi('Terverifikasi', r.terverifikasi, '', 'ok') + '</div>' +
    '<div class="tools"><input id="tlq" placeholder="Cari unit atau temuan…" value="' + esc(S.tlq || '') + '"><select id="tls"><option value="">Semua status</option>' +
    Object.keys(d.opsi.tl_status).map(function (k) { return '<option value="' + k + '">' + esc(d.opsi.tl_status[k]) + '</option>'; }).join('') + '</select>' +
    '<button class="btn sec" id="tlExp">Ekspor CSV</button></div>' +
    '<div class="card"><div class="rk"><table><thead><tr><th>No.</th><th>Unit</th><th>Butir</th><th>Temuan</th><th>Status</th><th>Target</th></tr></thead><tbody id="tltb"></tbody></table></div><p class="muted" id="tlcnt"></p></div>';
  $('#tls').value = S.tls || '';
  $('#tlq').oninput = function () { S.tlq = this.value; fillTl(); };
  $('#tls').onchange = function () { S.tls = this.value; showTl(); };
  $('#tlExp').onclick = function () {
    var lines = [['no', 'unit', 'tahun', 'kategori', 'butir', 'temuan', 'tindakan', 'penanggung_jawab', 'target', 'status', 'terlambat'].map(csvCell).join(',')];
    d.items.forEach(function (t) { lines.push([t.tl_id, t.unit_nama, t.tahun, t.kategori, t.kode, t.temuan, t.tindakan, t.penanggung_jawab, t.target_selesai, t.status_label, t.terlambat ? 'ya' : ''].map(csvCell).join(',')); });
    unduhTeks('tindak_lanjut_' + d.tahun + '_v1.19.csv', '﻿' + lines.join('\r\n'));
  };
  $('#tltb').onclick = function (e) { var tr = e.target.closest('tr[data-u]'); if (tr) openPkDetail(tr.dataset.u); };
  fillTl();
}
function fillTl() {
  var d = S.tl, q = (S.tlq || '').toLowerCase();
  var rows = d.items.filter(function (t) { return !q || (t.unit_nama + ' ' + t.temuan + ' ' + t.kode).toLowerCase().indexOf(q) >= 0; });
  $('#tltb').innerHTML = rows.map(function (t) {
    return '<tr data-u="' + esc(t.prodi_id) + '" style="cursor:pointer"><td>' + esc(t.tl_id) + '<small>' + esc(t.kategori) + '</small></td><td><b>' + esc(t.unit_nama) + '</b><small>' + esc(t.fakultas) + '</small></td><td>' + esc(t.kode || '–') + '</td><td>' + esc(t.temuan) + '</td><td>' + tlBadge(t) + '</td><td>' + (t.target_selesai ? esc(tgl(t.target_selesai)) : '–') + '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="muted">Belum ada temuan yang perlu ditindaklanjuti.</td></tr>';
  $('#tlcnt').textContent = rows.length + ' dari ' + d.items.length + ' temuan.';
}

