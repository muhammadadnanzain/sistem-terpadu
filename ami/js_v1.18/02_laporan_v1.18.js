/* 02_laporan_v1.18.js — dashboard, rekap universitas, hasil audit auditor, rekap per format, pohon unit, perhitungan borang.
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.18.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- dashboard ---------- */
function kpi(label, val, sub, cls) {
  return '<div class="kpi ' + (cls || '') + '"><span>' + esc(label) + '</span><b>' + esc(val) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
}
function levelBar(pub) {
  return '<div class="seg" role="group" aria-label="Jenis borang">' +
    [['prodi', 'Borang Prodi'], ['jurusan', 'Borang Jurusan'], ['fakultas', 'Borang Fakultas'], ['universitas', 'Borang Universitas']].filter(function (x) { return !(pub && (x[0] === 'jurusan' || x[0] === 'universitas')); }).map(function (x) {
      return '<button type="button" class="lv' + (S.level === x[0] ? ' on' : '') + '" data-lv="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';
}
function bindLevel() {
  document.querySelectorAll('.lv').forEach(function (b) { b.onclick = function () { S.level = this.dataset.lv; render(); }; });
}
function unitName(d) { return (d && d.level === 'universitas') ? 'universitas' : ((d && d.level === 'fakultas') ? 'fakultas' : ((d && d.level === 'jurusan') ? 'jurusan' : 'prodi')); }
function head(title, sub) { return '<h1>' + esc(title) + '</h1><p class="muted">' + esc(sub) + '</p>'; }

function tableRows(rows, click) {
  if (!rows.length) return '<tr><td colspan="5" class="muted">Tidak ada data.</td></tr>';
  return rows.map(function (r) {
    var p = Math.max(0, Math.min(100, Number(r.progres) || 0));
    return '<tr' + (click ? ' class="click" data-id="' + esc(r.prodi_id) + '"' : '') + '><td>' + esc(r.nama) + '<small>' + esc(r.jenjang) + (r.format ? ' · ' + esc(r.format) : '') + '</small></td>' +
      '<td>' + esc(r.jurusan || '–') + '<small>' + esc(r.fakultas) + '</small></td><td>' + badge(r.status) + '</td>' +
      '<td><div class="bar"><i style="width:' + p + '%"></i></div><small>' + p + '%</small></td>' +
      '<td class="r">' + (r.skor == null ? '–' : num(r.skor)) + '<small>' + esc(r.kategori || '') + '</small>' +
      (r.skor != null && r.skor_prodi != null && r.skor_prodi !== r.skor ? '<small>isian prodi ' + num(r.skor_prodi) + '</small>' : '') + '</td></tr>';
  }).join('');
}

function dashHTML(d, o) {
  var r = d.ringkasan, c = r.counts || {};
  var proses = PROSES.reduce(function (a, k) { return a + (c[k] || 0); }, 0);
  var belum = (c.BELUM_MULAI || 0) + (c.DRAFT || 0) + (c.REVISI || 0);
  var un = unitName(d), UN = un.charAt(0).toUpperCase() + un.slice(1);
  var h = '<div class="kpis">' + kpi('Total ' + un, r.total) + kpi('Disahkan', r.disahkan, '', 'ok') +
    kpi('Dalam persetujuan', proses, '', 'warn') + kpi('Draft / belum / revisi', belum) +
    kpi('Rata-rata skor', num(r.rataSkor), r.kategori || '') +
    (o.perlu != null ? kpi('Perlu tindakan Anda', o.perlu, '', o.perlu ? 'hot' : '') : '') + '</div>';
  h += '<div class="grid2"><div class="card"><h3>Status borang</h3><div class="cv"><canvas id="ch1"></canvas></div></div>' +
    '<div class="card"><h3>Rata-rata skor per standar</h3><div class="cv"><canvas id="ch2"></canvas></div></div></div>';
  var grp = (d.perFakultas.length > 1 || !(d.perJurusan && d.perJurusan.length)) ? ['Fakultas', d.perFakultas] : ['Jurusan', d.perJurusan];
  d._grp = grp;
  h += '<div class="card"><h3>Rata-rata skor per ' + grp[0].toLowerCase() + '</h3><div class="cv tall"><canvas id="ch3"></canvas></div>' +
    '<table style="margin-top:12px"><thead><tr><th>' + grp[0] + '</th><th class="r">' + UN + '</th><th class="r">Disahkan</th><th class="r">Rata-rata skor</th></tr></thead><tbody>' +
    (grp[1].map(function (g) { return '<tr><td>' + esc(g.nama) + '</td><td class="r">' + g.total + '</td><td class="r">' + g.disahkan + '</td><td class="r">' + num(g.rata) + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="muted">Belum ada data.</td></tr>') +
    '</tbody></table></div>';
  if (d.prodi && d.prodi.length) {
    h += '<div class="card"><h3>Daftar ' + un + '</h3><div class="tools"><input id="q" placeholder="Cari ' + un + ' / jurusan / fakultas…" aria-label="Cari">' +
      '<select id="fs" aria-label="Filter status"><option value="">Semua status</option>' +
      (o.perluStatus ? '<option value="__perlu">Perlu tindakan saya</option>' : '') +
      Object.keys(STATUS).map(function (k) { return '<option value="' + k + '">' + esc(STATUS[k].t) + '</option>'; }).join('') +
      '</select></div><table><thead><tr><th>' + UN + '</th><th>Jurusan / Fakultas</th><th>Status</th><th>Progres</th><th class="r">Skor</th></tr></thead><tbody id="tb">' +
      tableRows(d.prodi, o.click) + '</tbody></table></div>';
  }
  return h;
}

function kinerjaHTML(d) {
  if (!d.kinerjaAuditor) return '';
  return '<div class="card"><h3>Kinerja auditor (penilaian Supervisor)</h3><table><thead><tr><th>Auditor</th><th class="r">Audit disetujui</th><th class="r">Dikembalikan</th><th class="r">Rata-rata skor kinerja (1–4)</th></tr></thead><tbody>' +
    (d.kinerjaAuditor.map(function (k) {
      return '<tr><td>' + esc(k.nama) + '<small>' + esc(k.auditor) + '</small></td><td class="r">' + k.disetujui + '</td><td class="r">' + k.dikembalikan + '</td><td class="r">' + num(k.rata) + '</td></tr>';
    }).join('') || '<tr><td colspan="4" class="muted">Belum ada penilaian kinerja.</td></tr>') + '</tbody></table></div>';
}

function afterDash(d, o) {
  var c = d.ringkasan.counts || {}, keys = Object.keys(c);
  chart('ch1', { type: 'doughnut', data: { labels: keys.map(function (k) { return (STATUS[k] || { t: k }).t; }),
    datasets: [{ data: keys.map(function (k) { return c[k]; }), backgroundColor: keys.map(function (k) { return (STATUS[k] || {}).k || '#94a3b8'; }) }] },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'right' } } } });
  chart('ch2', { type: 'bar', data: { labels: d.perStandar.map(function (x) { return x.standar; }),
    datasets: [{ label: 'Rata-rata skor', data: d.perStandar.map(function (x) { return x.rata; }), backgroundColor: '#0d9488' }] },
    options: { indexAxis: 'y', maintainAspectRatio: false, scales: { x: { min: 0, max: 4 } }, plugins: { legend: { display: false } } } });
  chart('ch3', { type: 'bar', data: { labels: d._grp[1].map(function (x) { return x.nama; }),
    datasets: [{ label: 'Rata-rata skor', data: d._grp[1].map(function (x) { return x.rata; }), backgroundColor: '#2563eb' }] },
    options: { maintainAspectRatio: false, scales: { y: { min: 0, max: 4 } }, plugins: { legend: { display: false } } } });

  var tb = $('#tb');
  if (!tb) return;
  var apply = function () {
    var q = $('#q').value.trim().toLowerCase(), fs = $('#fs').value;
    var rows = d.prodi.filter(function (r) {
      if (fs === '__perlu' ? r.status !== o.perluStatus : (fs && r.status !== fs)) return false;
      return !q || (r.nama + ' ' + r.jurusan + ' ' + r.fakultas + ' ' + r.jenjang).toLowerCase().indexOf(q) >= 0;
    });
    tb.innerHTML = tableRows(rows, o.click);
  };
  $('#q').oninput = apply; $('#fs').onchange = apply;
  if (o.click) tb.onclick = function (e) {
    var tr = e.target.closest('tr.click'); if (!tr) return;
    S.prodiId = tr.dataset.id; go('prodi');
  };
}

async function showPublic() {
  if (S.level === 'jurusan' || S.level === 'universitas') S.level = 'prodi';   // dashboard umum hanya prodi dan fakultas
  loading(); var my = S.seq;
  try {
    var d = (S.pre && S.pre.tahun === S.tahun && S.pre.level === S.level) ? S.pre : await api('publicDashboard', { tahun: S.tahun, level: S.level });
    S.pre = null;
    if (my !== S.seq) return;
    $('#view').innerHTML = head('Dashboard Umum — Tahun ' + S.tahun, 'Menampilkan hasil yang telah disahkan Wakil Rektor. Dapat diakses siapa saja, termasuk yang di luar hirarki.') + levelBar(true) + dashHTML(d, {});
    bindLevel(); afterDash(d, {});
  } catch (e) { if (my === S.seq) showErr(e); }
}

async function showMine() {
  loading(); var my = S.seq;
  try {
    var d = await api('dashboard', { tahun: S.tahun, level: S.level });
    if (my !== S.seq) return;
    var role = S.user.role, need = can('proses_alur') ? REVIEW_STATUS[role] : null, perlu = null;
    if (need) perlu = d.prodi.filter(function (r) { return r.status === need; }).length;
    else if ((role === 'enumerator' || role === 'enumerator_fak' || role === 'enumerator_jur' || role === 'enumerator_univ') && can('proses_alur')) perlu = d.prodi.filter(function (r) { return EDITABLE.indexOf(r.status) >= 0; }).length;
    var o = { click: can('lihat_borang'), perlu: perlu, perluStatus: need || null };
    var sub = ROLE_LABEL[role] + ' · cakupan ' + d.ringkasan.total + ' ' + unitName(d) +
      (!can('skor_belum_sah') ? ' · skor tampil setelah borang disahkan' : '');
    $('#view').innerHTML = head('Dashboard Saya — Tahun ' + S.tahun, sub) + levelBar() + dashHTML(d, o) + kinerjaHTML(d);
    bindLevel(); afterDash(d, o);
  } catch (e) { if (my === S.seq) showErr(e); }
}


/* ---------- rekap universitas ---------- */
function csvCell(v) {
  var s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;        // cegah formula injection di Excel/Sheets
  return '"' + s.replace(/"/g, '""') + '"';
}
function rekapCsv(d) {
  var cols = ['Unit', 'Jenjang', 'Format', 'Jurusan', 'Fakultas', 'Status', 'Progres (%)', 'Skor (0-4)', 'Kategori'].concat(d.standarList);
  var lines = [cols.map(csvCell).join(',')];
  d.prodi.forEach(function (r) {
    var base = [r.nama, r.jenjang, r.format, r.jurusan, r.fakultas, (STATUS[r.status] || { t: r.status }).t, r.progres, r.skor == null ? '' : r.skor, r.kategori || ''];
    lines.push(base.concat(d.standarList.map(function (s) { var v = r.standar && r.standar[s]; return v == null ? '' : v; })).map(csvCell).join(','));
  });
  return '﻿' + lines.join('\r\n');
}
async function showRekap() {
  loading(); var my = S.seq;
  try {
    var d = await api('rekap', { tahun: S.tahun, level: S.level });
    if (my !== S.seq) return;
    var un = unitName(d), UN = un.charAt(0).toUpperCase() + un.slice(1);
    var grp = function (title, rows) {
      return '<div class="card"><h3>' + esc(title) + '</h3><table><thead><tr><th>' + esc(title.replace('Rekap per ', '')) + '</th><th class="r">' + UN + '</th><th class="r">Disahkan</th><th class="r">Rata-rata skor</th></tr></thead><tbody>' +
        (rows.map(function (g) { return '<tr><td>' + esc(g.nama) + '</td><td class="r">' + g.total + '</td><td class="r">' + g.disahkan + '</td><td class="r">' + num(g.rata) + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="muted">Belum ada data.</td></tr>') + '</tbody></table></div>';
    };
    var h = head('Rekap Universitas — Tahun ' + S.tahun, 'Skor per standar untuk setiap ' + un + ' dalam cakupan Anda' + (can('skor_belum_sah') ? '.' : ', hanya yang telah disahkan.')) + levelBar() +
      '<div class="kpis">' + kpi('Total ' + un, d.ringkasan.total) + kpi('Disahkan', d.ringkasan.disahkan, '', 'ok') + kpi('Rata-rata skor', num(d.ringkasan.rataSkor), d.ringkasan.kategori || '') + '</div>' +
      '<div class="grid2">' + (d.level === 'universitas' ? '' : grp('Rekap per Fakultas', d.perFakultas)) + (d.level === 'prodi' ? grp('Rekap per Jenjang', d.perJenjang) : '') + '</div>' +
      '<div class="card"><div class="actions" style="margin:0 0 10px"><h3 style="margin:8px 0 0">Skor per standar</h3><button class="btn sec sm" id="csv">Unduh CSV</button></div><div class="rk"><table><thead><tr><th>' + UN + '</th><th>Status</th>' +
      d.standarList.map(function (s) { return '<th class="r">' + esc(s) + '</th>'; }).join('') + '<th class="r">Skor</th></tr></thead><tbody>' +
      (d.prodi.map(function (r) {
        return '<tr><td>' + esc(r.nama) + '<small>' + esc(r.jenjang) + (r.format ? ' · ' + esc(r.format) : '') + '</small></td><td>' + badge(r.status) + '</td>' +
          d.standarList.map(function (s) { var v = r.standar && r.standar[s]; return '<td class="r">' + (v == null ? '–' : num(v)) + '</td>'; }).join('') +
          '<td class="r"><b>' + (r.skor == null ? '–' : num(r.skor)) + '</b><small>' + esc(r.kategori || '') + '</small></td></tr>';
      }).join('') || '<tr><td colspan="' + (d.standarList.length + 3) + '" class="muted">Tidak ada data.</td></tr>') + '</tbody></table></div></div>';
    $('#view').innerHTML = h; bindLevel();
    $('#csv').onclick = function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([rekapCsv(d)], { type: 'text/csv;charset=utf-8' }));
      a.download = 'rekap_' + d.level + '_' + S.tahun + '.csv'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    };
  } catch (e) { if (my === S.seq) showErr(e); }
}


/* ---------- hasil audit per auditor ---------- */
async function showHasilAud() {
  loading(); var my = S.seq;
  try {
    var d = await api('hasilAuditor', { tahun: S.tahun, level: S.level });
    if (my !== S.seq) return;
    S.ha = d; renderHasilAud();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function hasilCsv(d) {
  var lines = [['Auditor', 'Email', 'Unit', 'Jenjang', 'Format', 'Status', 'Tanggal audit', 'Rekan auditor', 'Progres audit (%)', 'Temuan', 'Skor isian', 'Skor audit', 'Selisih audit-isian', 'Skor resmi', 'Kategori', 'Kinerja (1-4)', 'Dikembalikan'].map(csvCell).join(',')];
  d.auditor.forEach(function (a) {
    a.units.forEach(function (u) {
      lines.push([a.nama, a.email, u.nama, u.jenjang, u.format, (STATUS[u.status] || { t: u.status }).t, u.tanggal, u.rekan.join('; '), u.progres_audit, u.temuan,
        u.skor_prodi == null ? '' : u.skor_prodi, u.skor_audit == null ? '' : u.skor_audit, u.selisih == null ? '' : u.selisih, u.skor == null ? '' : u.skor, u.kategori || '',
        u.kinerja_skor == null ? '' : u.kinerja_skor, u.dikembalikan].map(csvCell).join(','));
    });
  });
  return '﻿' + lines.join('\r\n');
}
function matriksCsv(d) {
  var lines = [['Auditor', 'Email', 'Unit bernilai'].concat(d.standarList, ['Rata-rata']).map(csvCell).join(',')];
  d.matriks.forEach(function (m) {
    lines.push([m.nama, m.email, m.n].concat(d.standarList.map(function (s) { return m.standar[s] == null ? '' : m.standar[s]; }), [m.rata == null ? '' : m.rata]).map(csvCell).join(','));
  });
  return '﻿' + lines.join('\r\n');
}
function renderHasilAud() {
  var d = S.ha, un = unitName(d), UN = un.charAt(0).toUpperCase() + un.slice(1);
  var uniq = {}, selesai = {};
  d.auditor.forEach(function (a) { a.units.forEach(function (u) { uniq[u.unit_id] = true; if (['MENUNGGU_AUDITOR', 'DRAFT', 'BELUM_MULAI', 'REVISI'].indexOf(u.status) < 0) selesai[u.unit_id] = true; }); });
  var banding = d.auditor.some(function (a) { return a.units.some(function (u) { return u.skor_audit != null; }); });
  var h = head('Hasil Audit per Auditor — Tahun ' + S.tahun, d.role === 'auditor' ? 'Hasil audit ' + un + ' yang ditugaskan kepada Anda.' : 'Hasil audit tiap auditor: ' + un + ' yang diaudit, progres, temuan, skor, dan penilaian kinerja dari Supervisor.') + levelBar() +
    '<div class="kpis">' + kpi('Auditor', d.auditor.length) + kpi(UN + ' dengan auditor', Object.keys(uniq).length) + kpi('Selesai diaudit', Object.keys(selesai).length, '', 'ok') +
    (d.role === 'auditor' ? '' : kpi(UN + ' tanpa auditor', d.tanpa_auditor, '', d.tanpa_auditor ? 'warn' : '')) + '</div>' +
    '<div class="card"><div class="actions" style="margin:0 0 10px"><h3 style="margin:8px 0 0">Ringkasan per auditor</h3><button class="btn sec sm" id="haCsv">Unduh CSV</button></div><div class="rk"><table><thead><tr><th>Auditor</th><th class="r">' + UN + '</th><th class="r">Selesai audit</th><th class="r">Disahkan</th><th class="r">Rata-rata skor</th><th class="r">Temuan</th><th class="r">Dikembalikan</th><th class="r">Kinerja (1–4)</th></tr></thead><tbody>' +
    (d.auditor.map(function (a) {
      return '<tr><td><b>' + esc(a.nama) + '</b><small>' + esc(a.email) + '</small></td><td class="r">' + a.jumlah + '</td><td class="r">' + a.selesai_audit + '</td><td class="r">' + a.disahkan + '</td><td class="r">' + num(a.rata_skor) + '</td><td class="r">' + a.temuan + '</td><td class="r">' + a.dikembalikan + '</td><td class="r">' + num(a.kinerja_rata) + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="muted">Belum ada auditor atau ' + un + ' dalam cakupan Anda.</td></tr>') + '</tbody></table></div></div>';
  d.auditor.forEach(function (a, i) {
    h += '<details class="card"' + (d.auditor.length === 1 ? ' open' : '') + '><summary style="cursor:pointer"><b>' + esc(a.nama) + '</b> <span class="muted">· ' + a.jumlah + ' ' + un + ' · ' + a.selesai_audit + ' selesai audit</span></summary>' +
      '<div class="rk" style="margin-top:10px"><table><thead><tr><th>' + UN + '</th><th>Tanggal</th><th>Rekan</th><th>Status</th><th>Progres</th><th class="r">Temuan</th>' +
      (banding ? '<th class="r">Isian</th><th class="r">Audit</th><th class="r">Selisih</th>' : '') + '<th class="r">Resmi</th><th class="r">Kinerja</th></tr></thead><tbody class="hau" data-i="' + i + '">' +
      (a.units.map(function (u) {
        var p = Math.max(0, Math.min(100, Number(u.progres_audit) || 0));
        return '<tr class="click" data-id="' + esc(u.unit_id) + '"><td style="white-space:normal;min-width:150px"><b>' + esc(u.nama) + '</b><small>' + (u.level === 'prodi' ? esc(u.jenjang) + ' · ' : '') + esc(u.format || 'butir umum') + '</small></td>' +
          '<td>' + (u.tanggal ? esc(tgl(u.tanggal)) : '<span class="muted">–</span>') + '<small>' + (u.sumber === 'penugasan' ? 'penugasan' : 'cakupan tetap') + '</small></td>' +
          '<td style="white-space:normal;max-width:150px">' + (u.rekan.length ? esc(u.rekan.join(', ')) : '<span class="muted">–</span>') + '</td><td>' + badge(u.status) + '</td>' +
          '<td><div class="bar"><i style="width:' + p + '%"></i></div><small>' + p + '%</small></td><td class="r">' + u.temuan + '</td>' +
          (banding ? '<td class="r">' + num(u.skor_prodi) + '</td><td class="r">' + num(u.skor_audit) + '</td><td class="r">' + (u.selisih == null ? '–' : (u.selisih > 0 ? '+' : '') + num(u.selisih)) + '</td>' : '') +
          '<td class="r"><b>' + num(u.skor) + '</b><small>' + esc(u.kategori || '') + '</small></td>' +
          '<td class="r">' + (u.kinerja_skor == null ? '–' : u.kinerja_skor + '/4') + (u.dikembalikan ? '<small>dikembalikan ' + u.dikembalikan + '×</small>' : '') + '</td></tr>';
      }).join('')) + '</tbody></table></div></details>';
  });
  if (d.matriks.length) {
    h += '<div class="card"><div class="actions" style="margin:0 0 10px"><h3 style="margin:8px 0 0">Skor per standar per auditor</h3><button class="btn sec sm" id="mxCsv">Unduh CSV</button></div>' +
      '<p class="muted">Rata-rata skor resmi tiap standar dari ' + un + ' yang diaudit masing-masing auditor (hanya ' + un + ' yang skornya boleh Anda lihat).</p>' +
      '<div class="rk"><table><thead><tr><th>Auditor</th><th class="r">' + UN + ' bernilai</th>' + d.standarList.map(function (s) { return '<th class="r">' + esc(s) + '</th>'; }).join('') + '<th class="r">Rata-rata</th></tr></thead><tbody>' +
      d.matriks.map(function (m) {
        return '<tr><td><b>' + esc(m.nama) + '</b></td><td class="r">' + m.n + '</td>' + d.standarList.map(function (s) { return '<td class="r">' + num(m.standar[s]) + '</td>'; }).join('') + '<td class="r"><b>' + num(m.rata) + '</b></td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  $('#view').innerHTML = h; bindLevel();
  $('#haCsv').onclick = function () { unduhTeks('hasil_audit_auditor_' + d.level + '_' + S.tahun + '.csv', hasilCsv(d)); };
  if ($('#mxCsv')) $('#mxCsv').onclick = function () { unduhTeks('skor_standar_per_auditor_' + d.level + '_' + S.tahun + '.csv', matriksCsv(d)); };
  document.querySelectorAll('.hau').forEach(function (tb) {
    tb.onclick = function (e) {
      var tr = e.target.closest('tr.click'); if (!tr || !can('lihat_borang')) return;
      S.prodiId = tr.dataset.id; go('prodi');
    };
  });
}


/* ---------- rekap per format borang ---------- */
async function showRekapFmt() {
  loading(); var my = S.seq;
  try {
    var d = await api('rekapFormat', { tahun: S.tahun, level: S.level });
    if (my !== S.seq) return;
    S.rf = d; renderRekapFmt();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function rekapFmtCsv(d) {
  var lines = [['Format', 'ID format', 'Unit', 'ID unit', 'Jenjang', 'Fakultas', 'Status', 'Skor (0-4)', 'Kategori'].map(csvCell).join(',')];
  d.format.forEach(function (f) {
    f.unit.forEach(function (u) { lines.push([f.format, f.format_id, u.nama, u.prodi_id, u.jenjang, u.fakultas, (STATUS[u.status] || { t: u.status }).t, u.skor == null ? '' : u.skor, u.kategori || ''].map(csvCell).join(',')); });
  });
  lines.push([]);
  lines.push(['Format', 'Unit', 'Dinilai', 'Disahkan', 'Rata-rata skor', 'Kategori', 'Sangat Baik', 'Baik', 'Cukup', 'Kurang', 'Belum dinilai'].map(csvCell).join(','));
  d.format.forEach(function (f) {
    lines.push([f.format, f.total, f.dinilai, f.disahkan, f.rata == null ? '' : f.rata, f.kategori || '', f.sebaran['Sangat Baik'], f.sebaran['Baik'], f.sebaran['Cukup'], f.sebaran['Kurang'], f.sebaran['Belum dinilai']].map(csvCell).join(','));
  });
  lines.push([]);
  lines.push(['Format', 'Standar', 'Unit bernilai', 'Rata-rata skor'].map(csvCell).join(','));
  d.format.forEach(function (f) { f.standar.forEach(function (s) { lines.push([f.format, s.standar, s.n, s.rata == null ? '' : s.rata].map(csvCell).join(',')); }); });
  return '﻿' + lines.join('\r\n');
}
function renderRekapFmt() {
  var d = S.rf, un = unitName(d), UN = un.charAt(0).toUpperCase() + un.slice(1), r0 = d.ringkasan;
  var h = head('Rekap per Format Borang — Tahun ' + S.tahun, 'Skor rata-rata, sebaran kategori, dan skor per standar untuk setiap format borang' + (can('skor_belum_sah') ? '.' : ', hanya ' + un + ' yang telah disahkan.')) + levelBar() +
    '<div class="kpis">' + kpi('Format dipakai', d.format.length) + kpi('Total ' + un, r0.total) + kpi('Disahkan', r0.disahkan, '', 'ok') + kpi('Rata-rata skor', num(r0.rataSkor), r0.kategori || '') + '</div>' +
    (d.format.length ? '<div class="card"><h3>Rata-rata skor per format</h3><div class="cv"><canvas id="rfc"></canvas></div></div>' : '') +
    '<div class="card"><div class="actions" style="margin:0 0 10px"><h3 style="margin:8px 0 0">Ringkasan per format</h3><button class="btn sec sm" id="rfCsv">Unduh CSV</button></div><div class="rk"><table><thead><tr><th>Format</th><th class="r">' + UN + '</th><th class="r">Dinilai</th><th class="r">Disahkan</th><th class="r">Rata-rata</th><th class="r">Sangat Baik</th><th class="r">Baik</th><th class="r">Cukup</th><th class="r">Kurang</th><th class="r">Belum</th></tr></thead><tbody>' +
    (d.format.map(function (f) {
      return '<tr><td><b>' + esc(f.format) + '</b><small>' + esc(f.format_id) + '</small></td><td class="r">' + f.total + '</td><td class="r">' + f.dinilai + '</td><td class="r">' + f.disahkan + '</td><td class="r"><b>' + num(f.rata) + '</b><small>' + esc(f.kategori || '') + '</small></td>' +
        '<td class="r">' + f.sebaran['Sangat Baik'] + '</td><td class="r">' + f.sebaran['Baik'] + '</td><td class="r">' + f.sebaran['Cukup'] + '</td><td class="r">' + f.sebaran['Kurang'] + '</td><td class="r">' + f.sebaran['Belum dinilai'] + '</td></tr>';
    }).join('') || '<tr><td colspan="10" class="muted">Tidak ada data.</td></tr>') + '</tbody></table></div></div>';
  d.format.forEach(function (f) {
    h += '<details class="card"><summary style="cursor:pointer"><b>' + esc(f.format) + '</b> <span class="muted">· ' + f.total + ' ' + un + ' · rata-rata ' + num(f.rata) + '</span></summary>' +
      '<div class="grid2" style="margin-top:10px"><div><h3>Skor per standar</h3><table><thead><tr><th>Standar</th><th class="r">' + UN + ' bernilai</th><th class="r">Rata-rata</th></tr></thead><tbody>' +
      (f.standar.map(function (s) { return '<tr><td>' + esc(s.standar) + '</td><td class="r">' + s.n + '</td><td class="r">' + num(s.rata) + '</td></tr>'; }).join('') || '<tr><td colspan="3" class="muted">Belum ada skor.</td></tr>') + '</tbody></table></div>' +
      '<div><h3>Daftar ' + un + '</h3><table><thead><tr><th>' + UN + '</th><th>Status</th><th class="r">Skor</th></tr></thead><tbody>' +
      f.unit.map(function (u) { return '<tr><td>' + esc(u.nama) + '<small>' + esc(u.fakultas) + '</small></td><td>' + badge(u.status) + '</td><td class="r">' + num(u.skor) + '<small>' + esc(u.kategori || '') + '</small></td></tr>'; }).join('') + '</tbody></table></div></div></details>';
  });
  $('#view').innerHTML = h; bindLevel();
  $('#rfCsv').onclick = function () { unduhTeks('rekap_per_format_' + d.level + '_' + S.tahun + '.csv', rekapFmtCsv(d)); };
  if (d.format.length) chart('rfc', { type: 'bar', data: { labels: d.format.map(function (f) { return f.format; }),
    datasets: [{ label: 'Rata-rata skor', data: d.format.map(function (f) { return f.rata; }), backgroundColor: '#0d9488' }] },
    options: { maintainAspectRatio: false, animation: false, scales: { y: { min: 0, max: 4 } }, plugins: { legend: { display: false } } } });
}


/* ---------- pohon unit (v1.11): universitas > fakultas > jurusan > prodi ---------- */
async function showPohon() {
  loading(); var my = S.seq;
  try {
    var d = await api('pohonUnit', { tahun: S.tahun });
    if (my !== S.seq) return;
    S.poh = d; renderPohon();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function nodeHtml(n) {
  var st = STATUS[n.status] || null;
  var row = '<span class="tnl">' + esc(LEVEL_LABEL[n.level] || n.level) + '</span><b>' + esc(n.nama) + '</b>' +
    (n.akses ? ' ' + (st ? '<span class="badge b-' + st.c + '">' + esc(st.t) + '</span>' : '') + (n.progres != null ? ' <span class="muted">' + Math.round(n.progres) + '%</span>' : '') +
      (n.skor != null ? ' <span class="badge b-blue">Skor ' + num(n.skor) + (n.kategori ? ' · ' + esc(n.kategori) : '') + '</span>' : '') : ' <span class="muted">(di luar cakupan Anda)</span>') +
    (n.pimpinan ? '<small>' + esc(n.pimpinan.jabatan) + ': ' + esc(n.pimpinan.nama) + '</small>' : '');
  var link = n.akses && can('lihat_borang') ? ' data-unit="' + esc(n.unit_id) + '"' : '';
  if (!n.anak.length) return '<li class="tn leaf"' + link + '><div class="tnr">' + row + '</div></li>';
  return '<li class="tn"><details open><summary class="tnr"' + link + '>' + row + '</summary><ul>' + n.anak.map(nodeHtml).join('') + '</ul></details></li>';
}
function renderPohon() {
  var d = S.poh, r = d.ringkasan;
  $('#view').innerHTML = head('Pohon Unit — Tahun ' + d.tahun, 'Susunan universitas, fakultas, jurusan, dan prodi beserta status borang dan skornya. Hanya unit dalam cakupan Anda yang menampilkan data.') +
    '<div class="kpis">' + kpi('Unit pada pohon', r.total) + kpi('Dalam cakupan Anda', r.dalam_cakupan) + kpi('Disahkan', r.disahkan, '', 'ok') + '</div>' +
    '<div class="actions" style="margin:0 0 12px"><button class="btn sec" id="pohAll">Buka semua</button><button class="btn sec" id="pohNone">Tutup semua</button></div>' +
    '<div class="card"><ul class="tree" id="tree">' + nodeHtml(d.pohon) + '</ul></div>';
  $('#pohAll').onclick = function () { document.querySelectorAll('#tree details').forEach(function (x) { x.open = true; }); };
  $('#pohNone').onclick = function () { document.querySelectorAll('#tree details').forEach(function (x) { x.open = false; }); };
  $('#tree').onclick = function (e) {
    var el = e.target.closest('[data-unit]'); if (!el || e.target.closest('summary') && !e.target.closest('.tnr b')) return;
    S.view = 'pk'; S.pkd = null; openPkDetail(el.dataset.unit);
  };
}
async function simpanProfil() {
  var btn = this; btn.disabled = true;
  try {
    await api('profilSave', { unit_id: S.pkd.unit.unit_id, akreditasi: $('#pf_akr').value, lembaga: $('#pf_lem').value, no_sk: $('#pf_sk').value, tgl_sk: $('#pf_tsk').value,
      berlaku_sampai: $('#pf_bs').value, mhs_aktif: $('#pf_mhs').value, dosen_tetap: $('#pf_dos').value, tendik: $('#pf_ten').value, kontak: $('#pf_kon').value, sarana: $('#pf_sar').value, website: $('#pf_web').value });
    await reloadPkDetail('Profil tersimpan.');
  } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
}
function openKaprodiForm(k) {
  k = k || {};
  $('#kpbox').innerHTML = '<div class="card"><h3>' + (k.rk_id ? 'Ubah' : 'Tambah') + ' masa jabatan</h3><div class="fg">' +
    '<label>Jabatan<select id="kp_jab">' + optHtml(S.pkd.jabatan_opsi || []) + '</select></label>' +
    '<label>Nama (wajib)<input id="kp_nama" maxlength="100"></label><label>Email<input id="kp_email" type="email" maxlength="120"></label>' +
    '<label>Mulai (wajib)<input type="date" id="kp_mulai"></label><label>Selesai (kosong = masih menjabat)<input type="date" id="kp_selesai"></label>' +
    '<label>Nomor SK<input id="kp_sk" maxlength="60"></label></div>' +
    '<div class="actions"><button class="btn" id="kpSave">Simpan</button><button class="btn sec" id="kpCancel">Batal</button></div></div>';
  $('#kp_jab').value = k.jabatan || (S.pkd.jabatan_opsi || [''])[0]; $('#kp_nama').value = k.nama || ''; $('#kp_email').value = k.email || ''; $('#kp_mulai').value = k.mulai || ''; $('#kp_selesai').value = k.selesai || ''; $('#kp_sk').value = k.no_sk || '';
  $('#kpCancel').onclick = function () { $('#kpbox').innerHTML = ''; };
  $('#kpSave').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      await api('pimpinanSave', { unit_id: S.pkd.unit.unit_id, rk_id: k.rk_id || '', jabatan: $('#kp_jab').value, nama: $('#kp_nama').value, email: $('#kp_email').value, mulai: $('#kp_mulai').value, selesai: $('#kp_selesai').value, no_sk: $('#kp_sk').value });
      await reloadPkDetail('Riwayat pimpinan tersimpan.');
    } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
  };
  $('#kpbox').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
async function hapusKaprodi(k) {
  if (!k || !confirm('Hapus riwayat ' + k.jabatan + ' ' + k.nama + '?')) return;
  try { await api('pimpinanHapus', { unit_id: S.pkd.unit.unit_id, rk_id: k.rk_id }); await reloadPkDetail('Riwayat dihapus.'); } catch (e) { toast(e.message, 'err'); }
}
function fmtUkuran(kb) {
  if (kb === '' || kb === null || kb === undefined) return '–';
  return kb >= 1024 ? (Math.round(kb / 1024 * 10) / 10).toLocaleString('id-ID') + ' MB' : kb.toLocaleString('id-ID') + ' KB';
}
function dokRows() {
  var q = (S.dkq || '').toLowerCase();
  return S.pkd.dokumen.filter(function (x) { return (!S.dkf || x.jenis === S.dkf) && (!q || (x.judul + ' ' + (x.catatan || '')).toLowerCase().indexOf(q) >= 0); });
}
function dokCsv() {
  var L = [['jenis', 'judul', 'tipe', 'ukuran_kb', 'tahun', 'tautan', 'catatan'].map(csvCell).join(',')];
  dokRows().forEach(function (x) { L.push([x.jenis, x.judul, x.tipe, x.ukuran_kb, x.tahun, x.url, x.catatan].map(csvCell).join(',')); });
  return '﻿' + L.join('\r\n');
}
function fillDok() {
  var d = S.pkd, b = d.boleh, rows = dokRows(), tot = 0, n = 0;
  rows.forEach(function (x) { if (x.ukuran_kb !== '') { tot += x.ukuran_kb; n++; } });
  $('#dktb').innerHTML = rows.map(function (x) {
    return '<tr data-id="' + esc(x.dok_id) + '"><td><span class="badge b-blue">' + esc(x.jenis) + '</span></td><td><b>' + esc(x.judul) + '</b></td><td>' + esc(x.tipe) + '</td><td>' + esc(fmtUkuran(x.ukuran_kb)) + '</td><td>' + (x.tahun === '' ? '–' : esc(x.tahun)) + '</td><td>' + linkHtml(x.url) + '</td><td>' + esc(x.catatan || '') + '</td>' +
      '<td style="white-space:nowrap">' + (b.dokumen ? '<button class="btn sec sm dke">Ubah</button> <button class="btn bad sm dkh">Hapus</button>' : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="8" class="muted">' + (d.dokumen.length ? 'Tidak ada dokumen yang cocok.' : 'Belum ada dokumen.') + '</td></tr>';
  $('#dkcnt').textContent = rows.length + ' dari ' + d.dokumen.length + ' dokumen' + (n ? ' · total ukuran tercatat ' + fmtUkuran(tot) + ' (' + n + ' dokumen berukuran)' : '') + '.';
  var rowOf = function (el) { var tr = el.closest('tr[data-id]'); return tr ? d.dokumen.filter(function (x) { return x.dok_id === tr.dataset.id; })[0] : null; };
  $('#dktb').querySelectorAll('.dke').forEach(function (el) { el.onclick = function () { openDokForm(rowOf(el)); }; });
  $('#dktb').querySelectorAll('.dkh').forEach(function (el) { el.onclick = function () { hapusDok(rowOf(el)); }; });
}
function openDokForm(x) {
  x = x || {};
  $('#dkbox').innerHTML = '<div class="card"><h3>' + (x.dok_id ? 'Ubah' : 'Tambah') + ' dokumen</h3><div class="fg">' +
    '<label>Jenis<select id="dk_jenis">' + optHtml(S.pkd.opsi.dokumen_jenis) + '</select></label><label>Judul (wajib)<input id="dk_judul" maxlength="150"></label>' +
    '<label>Tautan https:// (wajib)<input id="dk_url" maxlength="500" placeholder="https://drive.google.com/…"></label><label>Tahun<input type="number" id="dk_tahun" min="2000" max="2100"></label>' +
    '<label>Ukuran berkas (opsional)<input id="dk_uk" inputmode="decimal" placeholder="kosongkan = otomatis dari Drive"></label><label>Satuan<select id="dk_sat"><option>KB</option><option>MB</option></select></label>' +
    '<label class="full">Catatan<input id="dk_cat" maxlength="300"></label></div><p class="muted">Ukuran dibaca otomatis untuk tautan berkas Google Drive bila kolom ukuran dikosongkan; untuk tautan lain atau berkas Google Docs/Sheets/Slides, isi manual bila perlu.</p>' +
    '<div class="actions"><button class="btn" id="dkSave">Simpan</button><button class="btn sec" id="dkCancel">Batal</button></div></div>';
  $('#dk_jenis').value = x.jenis || 'SK'; $('#dk_judul').value = x.judul || ''; $('#dk_url').value = x.url || ''; $('#dk_tahun').value = x.tahun === undefined ? '' : x.tahun; $('#dk_cat').value = x.catatan || '';
  if (x.ukuran_kb !== undefined && x.ukuran_kb !== '') { var mb = x.ukuran_kb >= 1024 && Math.round(Number((x.ukuran_kb / 1024).toFixed(2)) * 1024) === x.ukuran_kb; $('#dk_uk').value = mb ? Number((x.ukuran_kb / 1024).toFixed(2)) : x.ukuran_kb; $('#dk_sat').value = mb ? 'MB' : 'KB'; }
  $('#dkCancel').onclick = function () { $('#dkbox').innerHTML = ''; };
  $('#dkSave').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      var r = await api('dokumenSave', { unit_id: S.pkd.unit.unit_id, dok_id: x.dok_id || '', jenis: $('#dk_jenis').value, judul: $('#dk_judul').value, url: $('#dk_url').value, tahun: $('#dk_tahun').value, catatan: $('#dk_cat').value, ukuran: $('#dk_uk').value, satuan: $('#dk_sat').value });
      await reloadPkDetail(r.ukuran_otomatis ? 'Dokumen tersimpan; ukuran dibaca otomatis dari Drive.' : 'Dokumen tersimpan.');
    } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
  };
  $('#dkbox').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
async function hapusDok(x) {
  if (!x || !confirm('Hapus dokumen "' + x.judul + '"? (Hanya tautannya yang dihapus dari sistem.)')) return;
  try { await api('dokumenHapus', { unit_id: S.pkd.unit.unit_id, dok_id: x.dok_id }); await reloadPkDetail('Dokumen dihapus.'); } catch (e) { toast(e.message, 'err'); }
}
function openTlBuat() {
  var d = S.pkd;
  $('#tlbox').innerHTML = '<div class="card"><h3>Catat temuan</h3>' +
    (d.temuan_audit.length ? '<label>Ambil dari catatan temuan audit<select id="tb_src"><option value="">— tulis sendiri —</option>' + d.temuan_audit.map(function (t, i) {
      return '<option value="' + i + '">' + esc(t.kode + ' — ' + t.temuan.slice(0, 80)) + '</option>'; }).join('') + '</select></label>' : '<p class="muted">Tidak ada catatan temuan audit yang belum ditindaklanjuti.</p>') +
    '<div class="fg"><label>Kategori<select id="tb_kat">' + optHtml(d.opsi.tl_kategori) + '</select></label><label>Target selesai<input type="date" id="tb_tgt"></label>' +
    '<label class="full">Temuan (wajib)<textarea id="tb_tem" rows="3" maxlength="1000"></textarea></label></div>' +
    '<div class="actions"><button class="btn" id="tbSave">Simpan</button><button class="btn sec" id="tbCancel">Batal</button></div></div>';
  var iid = '';
  if ($('#tb_src')) $('#tb_src').onchange = function () {
    var t = d.temuan_audit[this.value]; iid = t ? t.indikator_id : ''; $('#tb_tem').value = t ? t.temuan : '';
  };
  $('#tbCancel').onclick = function () { $('#tlbox').innerHTML = ''; };
  $('#tbSave').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      await api('tlBuat', { tahun: d.tahun, unit_id: d.unit.unit_id, indikator_id: iid, temuan: $('#tb_tem').value, kategori: $('#tb_kat').value, target_selesai: $('#tb_tgt').value });
      await reloadPkDetail('Temuan dicatat.');
    } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
  };
  $('#tlbox').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function openTl(t) {
  if (!t) return;
  var d = S.pkd, b = d.boleh, me = S.user, admin = me.role === 'admin';
  var edit = b.tindak && ['BARU', 'PROSES', 'DITOLAK'].indexOf(t.status) >= 0;
  var ro = edit ? '' : ' disabled';
  var h = '<div class="card"><h3>' + esc(t.tl_id) + ' · ' + esc(t.kategori) + ' ' + tlBadge(t) + '</h3>' +
    '<p><b>Temuan' + (t.kode ? ' (butir ' + esc(t.kode) + ')' : '') + ':</b> ' + esc(t.temuan) + '</p>' +
    (t.catatan_verifikasi ? '<div class="alert blue">Catatan verifikasi: ' + esc(t.catatan_verifikasi) + '</div>' : '') +
    '<div class="fg"><label class="full">Akar masalah<textarea id="tl_akar" rows="2" maxlength="1000"' + ro + '></textarea></label>' +
    '<label class="full">Tindakan perbaikan<textarea id="tl_tind" rows="3" maxlength="1500"' + ro + '></textarea></label>' +
    '<label>Penanggung jawab<input id="tl_pj" maxlength="100"' + ro + '></label><label>Target selesai<input type="date" id="tl_tgt"' + ro + '></label>' +
    '<label class="full">Tautan bukti pelaksanaan (https://)<input id="tl_bukti" maxlength="500"' + ro + '></label></div><div class="actions">';
  if (edit) h += '<button class="btn" id="tlSimpan">Simpan</button><button class="btn" id="tlSelesai">Simpan &amp; nyatakan selesai</button>';
  if (b.verifikasi && t.status === 'SELESAI') h += '<input id="tl_cat" placeholder="Catatan verifikasi (wajib bila menolak)" style="min-width:260px"><button class="btn" id="tlVer">Verifikasi</button><button class="btn bad" id="tlTolak">Tolak</button>';
  if (admin && t.status === 'DIVERIFIKASI') h += '<button class="btn sec" id="tlBuka">Buka kembali</button>';
  if (b.temuan && t.status === 'BARU' && (admin || t.dibuat_oleh === me.email)) h += '<button class="btn sec" id="tlUbahTem">Ubah temuan</button>';
  if (admin || (b.temuan && t.status === 'BARU' && t.dibuat_oleh === me.email)) h += '<button class="btn bad" id="tlHapus">Hapus</button>';
  h += '<button class="btn sec" id="tlTutup">Tutup</button></div></div>';
  $('#tlbox').innerHTML = h;
  $('#tl_akar').value = t.akar_masalah || ''; $('#tl_tind').value = t.tindakan || ''; $('#tl_pj').value = t.penanggung_jawab || ''; $('#tl_tgt').value = t.target_selesai || ''; $('#tl_bukti').value = t.bukti_url || '';
  var aksi = async function (btn, a, extra, msg) {
    btn.disabled = true;
    try { await api('tlAksi', Object.assign({ tl_id: t.tl_id, aksi: a }, extra || {})); await reloadPkDetail(msg); } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
  };
  var isi = function () { return { akar_masalah: $('#tl_akar').value, tindakan: $('#tl_tind').value, penanggung_jawab: $('#tl_pj').value, target_selesai: $('#tl_tgt').value, bukti_url: $('#tl_bukti').value }; };
  $('#tlTutup').onclick = function () { $('#tlbox').innerHTML = ''; };
  if ($('#tlSimpan')) $('#tlSimpan').onclick = function () { aksi(this, 'simpan', isi(), 'Tindak lanjut tersimpan.'); };
  if ($('#tlSelesai')) $('#tlSelesai').onclick = function () { aksi(this, 'selesai', isi(), 'Dinyatakan selesai, menunggu verifikasi.'); };
  if ($('#tlVer')) $('#tlVer').onclick = function () { aksi(this, 'verifikasi', { catatan: $('#tl_cat').value }, 'Terverifikasi.'); };
  if ($('#tlTolak')) $('#tlTolak').onclick = function () { aksi(this, 'tolak', { catatan: $('#tl_cat').value }, 'Ditolak, dikembalikan untuk perbaikan.'); };
  if ($('#tlBuka')) $('#tlBuka').onclick = function () { aksi(this, 'buka', {}, 'Dibuka kembali.'); };
  if ($('#tlHapus')) $('#tlHapus').onclick = async function () {
    if (!confirm('Hapus ' + t.tl_id + '?')) return;
    try { await api('tlHapus', { tl_id: t.tl_id }); await reloadPkDetail('Dihapus.'); } catch (e) { toast(e.message, 'err'); }
  };
  if ($('#tlUbahTem')) $('#tlUbahTem').onclick = function () {
    var tem = prompt('Ubah teks temuan:', t.temuan);
    if (tem === null) return;
    api('tlUbahTemuan', { tl_id: t.tl_id, temuan: tem, kategori: t.kategori, target_selesai: t.target_selesai }).then(function () { return reloadPkDetail('Temuan diubah.'); }).catch(function (e) { toast(e.message, 'err'); });
  };
  $('#tlbox').scrollIntoView({ behavior: 'smooth', block: 'center' });
}


/* ---------- perhitungan borang ---------- */
var SUMBER = { audit: 'Audit', isian: 'Isian', '': '–' };
function jwb(v) { return v === '' || v == null ? '–' : esc(v); }
function nl(v) { return v == null ? '–' : Number(v).toFixed(2); }
function calcCsv(d) {
  var lines = [['Standar', 'Kode', 'Pernyataan', 'Tipe', 'Bobot', 'Jawaban isian', 'Nilai isian (0-1)', 'Jawaban audit', 'Nilai audit (0-1)', 'Sumber', 'Nilai resmi (0-1)', 'Nilai x Bobot'].map(csvCell).join(',')];
  d.butir.forEach(function (b) {
    lines.push([b.standar, b.kode, b.pernyataan, b.tipe, b.bobot, b.jawaban_isian, b.nilai_isian == null ? '' : b.nilai_isian, b.jawaban_audit, b.nilai_audit == null ? '' : b.nilai_audit,
      SUMBER[b.sumber] || '', b.nilai == null ? '' : b.nilai, b.kontribusi == null ? '' : b.kontribusi].map(csvCell).join(','));
  });
  lines.push([]); lines.push(['Standar', 'Butir', 'Dinilai', 'Total bobot', 'Total nilai x bobot', 'Skor (0-4)'].map(csvCell).join(','));
  d.standar.forEach(function (s) { lines.push([s.standar, s.butir, s.dinilai, s.bobot, s.jumlah, s.skor == null ? '' : s.skor].map(csvCell).join(',')); });
  lines.push(['TOTAL', '', '', d.total.bobot, d.total.jumlah, d.total.skor == null ? '' : d.total.skor].map(csvCell).join(','));
  return '﻿' + lines.join('\r\n');
}
async function showCalc() {
  loading(); var my = S.seq;
  try {
    var dash = await api('dashboard', { tahun: S.tahun, level: S.level });
    if (my !== S.seq) return;
    S.calcList = dash.prodi || [];
    var un = unitName(dash);
    if (!S.calcList.some(function (r) { return r.prodi_id === S.calcId; })) S.calcId = S.calcList.length ? S.calcList[0].prodi_id : '';
    var h = head('Perhitungan Borang — Tahun ' + S.tahun, 'Rincian bagaimana skor dihitung: nilai tiap butir, bobot, sumber nilai (isian atau audit), skor per standar, dan skor akhir.') + levelBar() +
      '<div class="actions" style="margin:0 0 12px"><select id="cu" aria-label="Pilih ' + un + '" style="max-width:420px">' +
      S.calcList.map(function (r) { return '<option value="' + esc(r.prodi_id) + '">' + esc(r.nama) + (r.jenjang && un === 'prodi' ? ' (' + esc(r.jenjang) + ')' : '') + '</option>'; }).join('') + '</select>' +
      '<button class="btn sec" id="calcCsv" disabled>Unduh CSV</button></div><div id="cbox"></div>';
    $('#view').innerHTML = h; bindLevel();
    if (!S.calcList.length) { $('#cbox').innerHTML = '<p class="muted">Tidak ada ' + un + ' dalam cakupan Anda.</p>'; return; }
    $('#cu').value = S.calcId;
    $('#cu').onchange = function () { S.calcId = this.value; loadCalc(); };
    loadCalc();
  } catch (e) { if (my === S.seq) showErr(e); }
}
async function loadCalc() {
  var my = S.seq;
  $('#cbox').innerHTML = '<p class="muted">Memuat…</p>'; $('#calcCsv').disabled = true;
  try {
    var d = await api('perhitungan', { tahun: S.tahun, prodi_id: S.calcId });
    if (my !== S.seq) return;
    var banding = d.skor_audit != null ? '<div class="cmp"><span>Skor isian <b>' + nl(d.skor_prodi) + '</b></span><span>Skor audit <b>' + nl(d.skor_audit) + '</b></span></div>' : '';
    var h = '<div class="card"><h2>' + esc(d.prodi.nama) + ' <small style="display:inline">· Tahun ' + esc(d.tahun) + (d.format ? ' · Format: ' + esc(d.format) : '') + '</small></h2>' +
      '<p>' + badge(d.status) + ' &nbsp; Skor resmi (0–4) <b>' + nl(d.total.skor) + '</b> ' + esc(d.total.kategori || '') + '</p>' + banding +
      '<p class="rumus">' + esc(d.rumus) + '</p></div>' +
      '<div class="card"><h3>Skor per standar</h3><table class="tt"><thead><tr><th>Standar</th><th class="r">Butir</th><th class="r">Dinilai</th><th class="r">Σ Bobot</th><th class="r">Σ Nilai × Bobot</th><th class="r">Skor (0–4)</th></tr></thead><tbody>' +
      d.standar.map(function (s) { return '<tr><td>' + esc(s.standar) + '</td><td class="r">' + s.butir + '</td><td class="r">' + s.dinilai + '</td><td class="r">' + s.bobot + '</td><td class="r">' + s.jumlah + '</td><td class="r"><b>' + nl(s.skor) + '</b></td></tr>'; }).join('') +
      '<tr class="tot"><td>Total</td><td class="r">' + d.butir.length + '</td><td class="r">' + d.standar.reduce(function (a, s) { return a + s.dinilai; }, 0) + '</td><td class="r">' + d.total.bobot + '</td><td class="r">' + d.total.jumlah + '</td><td class="r">' + nl(d.total.skor) + '</td></tr></tbody></table>' +
      '<p class="rumus">Skor akhir = ' + d.total.jumlah + ' ÷ ' + d.total.bobot + ' × 4 = <b>' + nl(d.total.skor) + '</b></p></div>' +
      '<div class="card"><h3>Rincian per butir</h3><div class="rk"><table class="tt" id="ctb"><thead><tr><th>Kode</th><th>Pernyataan</th><th class="r">Bobot</th><th>Isian</th><th>Audit</th><th>Sumber</th><th class="r">Nilai (0–1)</th><th class="r">Nilai × Bobot</th></tr></thead><tbody>';
    var cur = null;
    d.butir.forEach(function (b) {
      if (b.standar !== cur) { cur = b.standar; h += '<tr class="gstd"><td colspan="8">' + esc(cur) + '</td></tr>'; }
      h += '<tr><td><b>' + esc(b.kode) + '</b></td><td class="w">' + esc(b.pernyataan) + '</td><td class="r">' + (b.tipe === 'teks' ? '–' : esc(b.bobot)) + '</td>' +
        '<td>' + jwb(b.jawaban_isian) + (b.nilai_isian != null ? '<small>' + nl(b.nilai_isian) + '</small>' : '') + '</td>' +
        '<td>' + jwb(b.jawaban_audit) + (b.nilai_audit != null ? '<small>' + nl(b.nilai_audit) + '</small>' : '') + '</td>' +
        '<td class="' + (b.sumber === 'audit' ? 'src-a' : '') + '">' + (SUMBER[b.sumber] || '–') + (b.tipe === 'teks' ? '<small>tidak dinilai</small>' : '') + '</td>' +
        '<td class="r">' + nl(b.nilai) + '</td><td class="r">' + nl(b.kontribusi) + '</td></tr>';
    });
    h += '</tbody></table></div></div>';
    $('#cbox').innerHTML = h;
    $('#calcCsv').disabled = false;
    $('#calcCsv').onclick = function () { unduhTeks('perhitungan_' + d.prodi.prodi_id.replace(/[^A-Za-z0-9_-]/g, '_') + '_' + d.tahun + '.csv', calcCsv(d)); };
  } catch (e) { if (my === S.seq) $('#cbox').innerHTML = '<div class="alert red">' + esc(e.message) + '</div>'; }
}

