/* 03_borang_v1.20.js — detail prodi: isian, audit, alur persetujuan.
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.20.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- detail prodi ---------- */
function stepper(status, level) {
  var steps = level === 'universitas' ? STEPS_U : (level === 'fakultas' ? STEPS_F : (level === 'jurusan' ? STEPS_J : STEPS)), cur = (level === 'universitas' ? STEP_OF_U : (level === 'fakultas' ? STEP_OF_F : (level === 'jurusan' ? STEP_OF_J : STEP_OF)))[status];
  return '<ol class="steps">' + steps.map(function (t, i) {
    var cls = (status === 'REVISI' && i === 0) ? 'rev' : (i < cur ? 'done' : (i === cur && cur < steps.length ? 'cur' : ''));
    return '<li class="' + cls + '"><span>' + (i + 1) + '</span>' + esc(t) + '</li>';
  }).join('') + '</ol>';
}
function safeLink(u) {
  return /^https?:\/\//i.test(u || '') ? ' · <a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Bukti</a>' : '';
}
function labelSkala(it, n) {
  var o = (it.opsi || []).filter(function (x) { return x.nilai === n; })[0];
  if (o) return o.label;
  return (it.skor_min === 1 && it.skor_max === 4 && !(it.opsi || []).length) ? SKOR_LABEL[n] : '';
}
function hintText(it) {
  if (it.tipe === 'angka') return 'Target ' + it.target + ' · ' + (it.arah === 'turun' ? 'lebih kecil lebih baik' : 'lebih besar lebih baik');
  if (it.tipe === 'skala') return 'Skala ' + it.skor_min + '–' + it.skor_max;
  if (it.tipe === 'teks') return 'Uraian, tidak dinilai';
  return '';
}
function jawabanText(it, raw) {
  var j = raw === undefined ? it.jawaban : raw;
  if (j === '' || j == null) return '–';
  if (it.tipe === 'skala') { var lb = labelSkala(it, Number(j)); return j + (lb ? ' — ' + lb : ''); }
  if (it.tipe === 'angka') return j + ' (target ' + it.target + ')';
  return String(j);
}
function inputHTML(it, raw, f) {
  f = f || 'jawaban';
  var j = raw === undefined ? it.jawaban : raw;
  var v = (j === '' || j == null) ? '' : String(j);
  if (it.tipe === 'pilihan') {
    return '<select data-f="' + f + '"><option value="">—</option>' + (it.opsi || []).map(function (o) {
      return '<option value="' + esc(o.label) + '"' + (v === o.label ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('') + '</select>';
  }
  if (it.tipe === 'angka') return '<input data-f="' + f + '" type="number" step="any" min="0" value="' + esc(v) + '">';
  if (it.tipe === 'teks') return '<textarea data-f="' + f + '" rows="3" maxlength="2000">' + esc(v) + '</textarea>';
  var o = '';
  for (var n = it.skor_min; n <= it.skor_max; n++) {
    var lb = labelSkala(it, n);
    o += '<option value="' + n + '"' + (v === String(n) ? ' selected' : '') + '>' + n + (lb ? ' — ' + esc(lb) : '') + '</option>';
  }
  return '<select data-f="' + f + '"><option value="">—</option>' + o + '</select>';
}
function formHTML(d) {
  var h = '', cur = null;
  d.items.forEach(function (it) {
    if (it.standar !== cur) { cur = it.standar; h += '<h3 class="std">' + esc(cur) + '</h3>'; }
    h += '<div class="ind" data-id="' + esc(it.indikator_id) + '"><div class="q"><b>' + esc(it.kode) + '</b> ' + esc(it.pernyataan) +
      ' <small style="display:inline">· ' + (it.tipe === 'teks' ? 'tidak dinilai' : 'bobot ' + esc(it.bobot)) + '</small></div>';
    if (d.izin.edit) {
      h += '<div class="f"><label' + (it.tipe === 'teks' ? ' style="grid-column:1/-1"' : '') + '>Jawaban <span class="hint">' + esc(hintText(it)) + '</span>' + inputHTML(it) + '</label>' +
        '<label>Catatan<textarea data-f="catatan" rows="2" maxlength="1000">' + esc(it.catatan) + '</textarea></label>' +
        '<label>Tautan bukti<input data-f="bukti" type="url" maxlength="500" placeholder="https://drive.google.com/…" value="' + esc(it.bukti_url) + '"></label></div>';
    } else {
      h += '<div class="ro">Isian ' + unitName(d.prodi) + ': <b>' + esc(jawabanText(it)) + '</b>' + (it.nilai != null ? ' · capaian ' + Math.round(it.nilai * 100) + '%' : '') +
        (it.catatan ? ' · ' + esc(it.catatan) : '') + safeLink(it.bukti_url) + '</div>';
      if (d.izin.audit) {
        h += '<div class="f au"><label>Nilai audit <span class="hint">' + esc(hintText(it)) + '</span>' +
          (it.tipe === 'teks' ? '<small style="display:block">Butir uraian tidak dinilai</small>' : inputHTML(it, it.audit_jawaban, 'ajawaban')) + '</label>' +
          '<label>Temuan auditor<textarea data-f="temuan" rows="2" maxlength="1000">' + esc(it.temuan) + '</textarea></label></div>';
      } else if (it.tipe !== 'teks' && (it.audit_jawaban !== '' || it.temuan)) {
        h += '<div class="ro au">Nilai audit: <b>' + esc(jawabanText(it, it.audit_jawaban)) + '</b>' +
          (it.audit_nilai != null ? ' · capaian ' + Math.round(it.audit_nilai * 100) + '%' : '') + (it.temuan ? ' · Temuan: ' + esc(it.temuan) : '') + '</div>';
      } else if (it.temuan) {
        h += '<div class="ro au">Temuan auditor: ' + esc(it.temuan) + '</div>';
      }
    }
    h += '</div>';
  });
  return h || '<p class="muted">Belum ada butir yang berlaku pada tahun ini.</p>';
}
function actionsHTML(d) {
  var z = d.izin, h = '';
  if (z.edit) h += '<div class="actions"><button class="btn" id="bSave">Simpan draft</button><button class="btn ok" id="bSubmit">Ajukan ke Auditor</button></div>';
  if (z.audit) h += '<div class="card" style="margin-top:16px"><h3>Penilaian audit</h3><p class="muted">Progres penilaian: <b>' + d.progres_audit + '%</b>. Semua butir bernilai harus diberi nilai audit sebelum dikirim ke Supervisor.</p>' +
    '<textarea id="rc" rows="3" maxlength="1000" placeholder="Ringkasan audit (opsional) / alasan jika dikembalikan ke prodi (wajib)"></textarea>' +
    '<div class="actions"><button class="btn sec" id="bCopy" type="button">Salin semua dari isian prodi</button><button class="btn" id="bSaveAudit">Simpan audit</button>' +
    '<button class="btn ok" id="bAuditOk">Selesai audit &amp; kirim ke Supervisor</button><button class="btn bad" id="bNo">Kembalikan ke Enumerator</button></div></div>';
  else if (z.review && d.status === 'MENUNGGU_SUPERVISOR') h += '<div class="card" style="margin-top:16px"><h3>Penilaian kinerja auditor</h3>' +
    '<p class="muted">Periksa nilai audit dan temuan di atas. Auditor: <b>' + esc(d.diubah_oleh) + '</b></p>' +
    '<label class="muted" style="display:block;font-size:12px">Skor kinerja auditor<select id="sk" style="max-width:260px"><option value="">— pilih —</option>' +
    '<option value="4">4 — Sangat baik</option><option value="3">3 — Baik</option><option value="2">2 — Cukup</option><option value="1">1 — Kurang</option></select></label>' +
    '<textarea id="rc" rows="3" maxlength="1000" placeholder="Catatan kinerja (wajib jika dikembalikan ke Auditor)" style="margin-top:8px"></textarea>' +
    '<div class="actions"><button class="btn ok" id="bOk">Setujui audit &amp; teruskan ke ' + (d.prodi.level === 'universitas' ? 'Wakil Rektor' : (d.prodi.level === 'fakultas' ? 'Wakil Dekan' : (d.prodi.level === 'jurusan' ? 'Ketua Jurusan' : 'Koordinator'))) + '</button><button class="btn bad" id="bBack">Kembalikan ke Auditor</button></div></div>';
  else if (z.review) h += '<div class="card" style="margin-top:16px"><h3>Keputusan Anda</h3><textarea id="rc" rows="3" maxlength="1000" placeholder="Catatan (wajib jika menolak)"></textarea>' +
    '<div class="actions"><button class="btn ok" id="bOk">Setujui &amp; teruskan</button><button class="btn bad" id="bNo">Tolak (kembalikan ke Enumerator)</button></div></div>';
  if (z.reopen) h += '<div class="card" style="margin-top:16px"><h3>Admin</h3><textarea id="rc" rows="2" maxlength="1000" placeholder="Alasan membuka kembali"></textarea>' +
    '<div class="actions"><button class="btn bad" id="bReopen">Buka kembali untuk revisi</button></div></div>';
  return h;
}
function riwayatHTML(h) {
  if (!h.length) return '<p class="muted">Belum ada riwayat.</p>';
  return '<table><thead><tr><th>Waktu</th><th>Aksi</th><th>Oleh</th><th>Catatan</th></tr></thead><tbody>' +
    h.map(function (r) { return '<tr><td>' + esc(r.waktu) + '</td><td>' + esc(r.aksi) + '</td><td>' + esc(r.email) + '<small>' + esc(ROLE_LABEL[r.role] || r.role) + '</small></td><td>' + esc(r.detail) + '</td></tr>'; }).join('') + '</tbody></table>';
}

async function showProdi() {
  loading(); var my = S.seq;
  try {
    var res = await Promise.all([
      api('getIsian', { tahun: S.tahun, prodi_id: S.prodiId }),
      api('riwayat', { tahun: S.tahun, prodi_id: S.prodiId })
    ]);
    if (my !== S.seq) return;
    var d = res[0], h = res[1];
    var std = Object.keys(d.standar).map(function (k) { return esc(k) + ': <b>' + num(d.standar[k]) + '</b>'; }).join(' &nbsp;·&nbsp; ');
    $('#view').innerHTML = '<button class="btn sec" id="back">← Daftar ' + unitName(d.prodi) + '</button>' + (d.skor != null ? ' <button class="btn sec" id="toCalc">Rincian perhitungan skor</button>' : '') +
      '<div class="card" style="margin-top:12px"><h2>' + esc(d.prodi.nama) + ' <small style="display:inline">' + (d.prodi.level === 'prodi' ? '(' + esc(d.prodi.jenjang) + ') ' : '') + '· Tahun ' + esc(d.tahun) + (d.prodi.format ? ' · Format: ' + esc(d.prodi.format) : '') + '</small></h2>' +
      '<p>' + badge(d.status) + ' &nbsp; Progres isian <b>' + d.progres + '%</b> &nbsp; Skor resmi (0–4) <b>' + num(d.skor) + '</b> ' + esc(d.kategori || '') + '</p>' +
      (d.penugasan ? '<p class="muted">Auditor: <b>' + esc(d.penugasan.auditor.join(', ')) + '</b>' + (d.penugasan.tanggal ? ' · Tanggal audit: <b>' + esc(tgl(d.penugasan.tanggal)) + '</b>' : '') + (d.penugasan.kaprodi ? ' · Kaprodi/PJ: ' + esc(d.penugasan.kaprodi) : '') + '</p>' : '') +
      (d.skor_audit != null ? '<div class="cmp"><span>Skor isian ' + unitName(d.prodi) + ' <b>' + num(d.skor_prodi) + '</b></span><span>Skor audit <b>' + num(d.skor_audit) + '</b></span><span>Progres audit <b>' + d.progres_audit + '%</b></span></div>' : '') +
      (std ? '<p class="muted">' + std + '</p>' : '') + stepper(d.status, d.prodi.level) +
      (d.status === 'REVISI' && d.catatan_terakhir ? '<div class="alert red"><b>Catatan revisi:</b> ' + esc(d.catatan_terakhir) + '</div>' : '') +
      (d.izin.edit ? '<div class="alert blue">Isi seluruh butir lalu klik “Ajukan”. Borang diperiksa dan dinilai Auditor; setelah diajukan, borang dikunci sampai ada keputusan.</div>' : '') +
      (d.izin.audit ? '<div class="alert blue">Periksa bukti pada tiap butir, beri nilai audit, dan tulis temuan. Skor resmi memakai nilai audit Anda.</div>' : '') +
      (d.dikembalikan ? '<div class="alert red"><b>Dikembalikan Supervisor:</b> ' + esc(d.catatan_terakhir) + '</div>' : '') +
      (d.kinerja && d.kinerja.keputusan === 'setuju' ? '<div class="alert blue"><b>Penilaian Supervisor atas auditor:</b> skor ' + esc(d.kinerja.skor) + '/4' + (d.kinerja.catatan ? ' · ' + esc(d.kinerja.catatan) : '') + '</div>' : '') +
      '</div><div class="card">' + formHTML(d) + actionsHTML(d) + '</div>' +
      '<div class="card"><h3>Riwayat alur</h3>' + riwayatHTML(h) + '</div>';
    bindProdi(d);
  } catch (e) { if (my === S.seq) showErr(e, true); }
}

function collect() {
  return Array.prototype.map.call(document.querySelectorAll('.ind'), function (el) {
    return { indikator_id: el.dataset.id, jawaban: $('[data-f=jawaban]', el).value,
      catatan: $('[data-f=catatan]', el).value, bukti_url: $('[data-f=bukti]', el).value.trim() };
  });
}
function collectAudit() {
  return Array.prototype.map.call(document.querySelectorAll('.ind'), function (el) {
    var a = $('[data-f=ajawaban]', el);
    return { indikator_id: el.dataset.id, jawaban: a ? a.value : '', temuan: $('[data-f=temuan]', el).value };
  });
}
async function run(btn, fn, okMsg) {
  var all = document.querySelectorAll('.actions .btn'); all.forEach(function (b) { b.disabled = true; });
  try { await fn(); if (okMsg) toast(okMsg, 'ok'); await showProdi(); }
  catch (e) { toast(e.message, 'err'); all.forEach(function (b) { b.disabled = false; }); }
}
function bindProdi(d) {
  $('#back').onclick = function () { go('mine'); };
  if ($('#toCalc')) $('#toCalc').onclick = function () { S.calcId = S.prodiId; S.level = d.prodi.level; go('calc'); };
  var base = { tahun: S.tahun, prodi_id: S.prodiId };
  var save = function () { return api('saveIsian', Object.assign({ items: collect() }, base)); };
  if ($('#bSave')) $('#bSave').onclick = function () { run(this, save, 'Draft tersimpan.'); };
  if ($('#bSubmit')) $('#bSubmit').onclick = function () {
    if (!confirm('Ajukan borang ke Auditor? Setelah diajukan, isian tidak dapat diubah.')) return;
    run(this, async function () { await save(); await api('submit', base); }, 'Borang diajukan ke Auditor.');
  };
  var saveAudit = function () { return api('saveAudit', Object.assign({ items: collectAudit() }, base)); };
  if ($('#bCopy')) $('#bCopy').onclick = function () {
    var n = 0;
    d.items.forEach(function (it) {
      if (it.tipe === 'teks' || it.jawaban === '' || it.jawaban == null) return;
      var el = document.querySelector('.ind[data-id="' + it.indikator_id + '"] [data-f=ajawaban]');
      if (el && el.value === '') { el.value = String(it.jawaban); n++; }
    });
    toast(n ? n + ' butir disalin. Periksa lalu klik “Simpan audit”.' : 'Tidak ada butir kosong untuk disalin.', n ? 'ok' : '');
  };
  if ($('#bSaveAudit')) $('#bSaveAudit').onclick = function () { run(this, saveAudit, 'Audit tersimpan.'); };
  if ($('#bAuditOk')) $('#bAuditOk').onclick = function () {
    if (!confirm('Kirim hasil audit ke Supervisor? Setelah dikirim, nilai audit tidak dapat diubah kecuali dikembalikan.')) return;
    run(this, async function () { await saveAudit(); await api('review', Object.assign({ keputusan: 'setuju', catatan: $('#rc').value }, base)); }, 'Hasil audit dikirim ke Supervisor.');
  };
  if ($('#bOk')) $('#bOk').onclick = function () {
    var sk = $('#sk') ? $('#sk').value : null;
    if ($('#sk') && !sk) { toast('Pilih skor kinerja auditor (1–4) terlebih dahulu.', 'err'); return; }
    run(this, function () { return api('review', Object.assign({ keputusan: 'setuju', catatan: $('#rc').value, skor_kinerja: sk ? Number(sk) : undefined }, base)); }, 'Disetujui dan diteruskan.');
  };
  if ($('#bBack')) $('#bBack').onclick = function () {
    if ($('#rc').value.trim().length < 5) { toast('Alasan pengembalian wajib diisi (min. 5 karakter).', 'err'); return; }
    var sk = $('#sk').value;
    run(this, function () { return api('review', Object.assign({ keputusan: 'kembalikan', catatan: $('#rc').value, skor_kinerja: sk ? Number(sk) : undefined }, base)); }, 'Dikembalikan ke Auditor.');
  };
  if ($('#bNo')) $('#bNo').onclick = function () {
    if ($('#rc').value.trim().length < 5) { toast('Alasan penolakan wajib diisi (min. 5 karakter).', 'err'); return; }
    run(this, function () { return api('review', Object.assign({ keputusan: 'tolak', catatan: $('#rc').value }, base)); }, 'Dikembalikan ke Enumerator.');
  };
  if ($('#bReopen')) $('#bReopen').onclick = function () {
    if ($('#rc').value.trim().length < 5) { toast('Alasan wajib diisi.', 'err'); return; }
    run(this, function () { return api('reopen', Object.assign({ catatan: $('#rc').value }, base)); }, 'Borang dibuka kembali.');
  };
}

