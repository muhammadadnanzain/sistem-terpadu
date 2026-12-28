/* 04_butir_v1.19.js — kelola butir, impor dan salin butir, format borang.
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.19.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- kelola butir (admin) ---------- */
function ringkasTipe(it) {
  if (it.tipe === 'skala') return 'Skala ' + it.skor_min + '–' + it.skor_max + ((it.opsi || []).length ? ' (berlabel)' : '');
  if (it.tipe === 'pilihan') return 'Pilihan: ' + (it.opsi || []).map(function (o) { return o.label; }).join(' / ');
  if (it.tipe === 'angka') return 'Angka, target ' + it.target + (it.arah === 'turun' ? ' (lebih kecil lebih baik)' : ' (lebih besar lebih baik)');
  return 'Teks (tidak dinilai)';
}
async function showButir() {
  loading(); var my = S.seq;
  try {
    var d = await api('indikatorList', {});
    if (my !== S.seq) return;
    S.butir = d; renderButir();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderButir() {
  var d = S.butir, cur = null;
  var h = head('Kelola Butir Borang', 'Tambah, ubah, dan atur masa berlaku butir beserta tipe jawabannya. Butir yang sudah dipakai mengisi dikunci sebagian agar data lama tetap konsisten.') +
    '<div class="actions" style="margin:0 0 12px"><button class="btn" id="bNew">+ Tambah butir</button><button class="btn sec" id="bImp">Impor butir (CSV/Excel)</button><button class="btn sec" id="bCopy">Salin butir antarformat</button>' +
    '<select id="bfil" aria-label="Filter format" style="max-width:300px"><option value="">Semua format</option><option value="__umum">Butir umum (semua format prodi)</option>' +
    (d.formats || []).map(function (f) { return '<option value="' + esc(f.format_id) + '">' + esc(f.nama) + ' (' + (f.level || 'prodi') + ')</option>'; }).join('') + '</select></div><div id="fbox"></div>' +
    '<div class="card"><table><thead><tr><th>Kode</th><th>Pernyataan</th><th>Format</th><th>Jenis jawaban</th><th class="r">Bobot</th><th>Berlaku</th><th>Status</th><th></th></tr></thead><tbody id="btb">';
  var fname = {};
  (d.formats || []).forEach(function (f) { fname[f.format_id] = f.nama; });
  var items = d.items.filter(function (it) { return !S.bfil || (S.bfil === '__umum' ? !it.format_id : it.format_id === S.bfil); });
  items.forEach(function (it) {
    if (it.standar !== cur) { cur = it.standar; h += '<tr class="gstd"><td colspan="8">' + esc(cur) + '</td></tr>'; }
    var st = it.error ? '<span class="badge b-red" title="' + esc(it.error) + '">Tidak valid</span><small>' + esc(it.error) + '</small>' :
      (it.aktif ? '<span class="badge b-green">Aktif</span>' : '<span class="badge b-gray">Nonaktif</span>');
    h += '<tr data-id="' + esc(it.indikator_id) + '"><td><b>' + esc(it.kode) + '</b></td><td>' + esc(it.pernyataan) +
      (it.dipakai.length ? '<small>Dipakai tahun: ' + esc(it.dipakai.join(', ')) + '</small>' : '') + '</td><td>' + (it.format_id ? esc(fname[it.format_id] || it.format_id) : '<small style="display:inline">Umum</small>') + '</td><td>' + esc(ringkasTipe(it)) + '</td>' +
      '<td class="r">' + (it.tipe === 'teks' ? '–' : esc(it.bobot)) + '</td><td>' + (it.tahun_mulai || it.tahun_akhir ? esc((it.tahun_mulai || '…') + ' – ' + (it.tahun_akhir || '…')) : 'Semua tahun') + '</td><td>' + st + '</td>' +
      '<td style="white-space:nowrap"><button class="btn sec sm eb">Ubah</button> ' + (it.dipakai.length ? '' : '<button class="btn bad sm db">Hapus</button>') + '</td></tr>';
  });
  h += (items.length ? '' : '<tr><td colspan="8" class="muted">Belum ada butir.</td></tr>') + '</tbody></table></div>';
  $('#view').innerHTML = h;
  $('#bfil').value = S.bfil; $('#bfil').onchange = function () { S.bfil = this.value; renderButir(); };
  $('#bNew').onclick = function () { openButirForm(null); };
  $('#bImp').onclick = openImpor;
  $('#bCopy').onclick = openSalin;
  $('#btb').onclick = function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    var it = d.items.filter(function (x) { return x.indikator_id === tr.dataset.id; })[0];
    if (e.target.closest('.eb')) openButirForm(it);
    else if (e.target.closest('.db')) hapusButir(it);
  };
}
function opsiLines(it) { return (it && it.opsi ? it.opsi : []).map(function (o) { return o.label + '=' + o.nilai; }).join('\n'); }
function openButirForm(it) {
  S.edit = it || {};
  var e = S.edit, used = !!(e.dipakai && e.dipakai.length), dis = used ? ' disabled' : '';
  var tipe = e.tipe || 'skala';
  var std = (S.butir.standar || []).map(function (s) { return '<option value="' + esc(s) + '">'; }).join('');
  $('#fbox').innerHTML = '<div class="card"><h3>' + (it ? 'Ubah butir ' + esc(e.kode) : 'Tambah butir baru') + '</h3>' +
    (used ? '<div class="alert blue">Sudah dipakai pada tahun ' + esc(e.dipakai.join(', ')) + '. Jenis jawaban, rentang/opsi, target, bobot, tahun mulai, dan format dikunci. Untuk mengganti, buat butir baru dan isi “berlaku sampai tahun” pada butir ini.</div>' : '') +
    '<div class="fg"><label>Standar<input id="fb_standar" list="dlstd" maxlength="100" value="' + esc(e.standar || '') + '"><datalist id="dlstd">' + std + '</datalist></label>' +
    '<label>Kode<input id="fb_kode" maxlength="30" value="' + esc(e.kode || '') + '"></label>' +
    '<label>Bobot<input id="fb_bobot" type="number" step="any" min="0" value="' + esc(e.bobot || 1) + '"' + dis + '></label>' +
    '<label>Urutan<input id="fb_urutan" type="number" value="' + esc(e.urutan == null ? '' : e.urutan) + '" placeholder="otomatis"></label>' +
    '<label>Berlaku dari tahun<input id="fb_tm" type="number" value="' + esc(e.tahun_mulai || '') + '" placeholder="kosong = semua"' + dis + '></label>' +
    '<label>Berlaku sampai tahun<input id="fb_ta" type="number" value="' + esc(e.tahun_akhir || '') + '" placeholder="kosong = seterusnya"></label>' +
    '<label>Format borang<select id="fb_format"' + dis + '><option value="">Umum (semua format prodi)</option>' +
    (S.butir.formats || []).map(function (f) { return '<option value="' + esc(f.format_id) + '">' + esc(f.nama) + ' (' + (f.level || 'prodi') + ')</option>'; }).join('') + '</select></label>' +
    '<label class="chk"><input id="fb_aktif" type="checkbox"' + (e.aktif === false ? '' : ' checked') + (used ? ' disabled' : '') + '> Aktif</label>' +
    '<label class="full">Pernyataan<textarea id="fb_pern" rows="2" maxlength="1000">' + esc(e.pernyataan || '') + '</textarea></label>' +
    '<label>Jenis jawaban<select id="fb_tipe"' + dis + '><option value="skala">Skala angka (rentang bebas)</option><option value="pilihan">Pilihan berlabel (mis. Ya/Tidak)</option>' +
    '<option value="angka">Angka dengan target</option><option value="teks">Teks uraian (tidak dinilai)</option></select></label></div>' +
    '<div class="fg p-skala"><label>Skor minimum<input id="fb_min" type="number" value="' + esc(e.skor_min === '' || e.skor_min == null ? 1 : e.skor_min) + '"' + dis + '></label>' +
    '<label>Skor maksimum<input id="fb_max" type="number" value="' + esc(e.skor_max === '' || e.skor_max == null ? 4 : e.skor_max) + '"' + dis + '></label>' +
    '<label class="full">Label tiap angka (opsional, satu per baris: Label=angka)<textarea id="fb_os" rows="4" placeholder="Tidak ada=1&#10;Ada sebagian=2"' + dis + '>' + (e.tipe === 'skala' ? esc(opsiLines(e)) : '') + '</textarea></label></div>' +
    '<div class="fg p-pilihan"><label class="full">Pilihan jawaban (satu per baris: Label=nilai). Nilai tertinggi = capaian 100%.<textarea id="fb_op" rows="4"' + dis + '>' + (e.tipe === 'pilihan' ? esc(opsiLines(e)) : 'Ya=1\nTidak=0') + '</textarea></label>' +
    '<div class="full"><button class="btn sec sm" type="button" id="pYT"' + dis + '>Isi: Ya / Tidak</button> <button class="btn sec sm" type="button" id="pYST"' + dis + '>Isi: Ya / Sebagian / Tidak</button></div></div>' +
    '<div class="fg p-angka"><label>Target<input id="fb_target" type="number" step="any" min="0" value="' + esc(e.target === '' || e.target == null ? '' : e.target) + '"' + dis + '></label>' +
    '<label>Arah penilaian<select id="fb_arah"' + dis + '><option value="naik">Lebih besar lebih baik</option><option value="turun">Lebih kecil lebih baik</option></select></label></div>' +
    '<div class="actions"><button class="btn" id="bSaveButir">Simpan butir</button><button class="btn sec" id="bCancelButir">Batal</button></div></div>';
  $('#fb_tipe').value = tipe; $('#fb_arah').value = e.arah || 'naik'; $('#fb_format').value = e.format_id || (!it && S.bfil && S.bfil !== '__umum' ? S.bfil : '');
  var sync = function () {
    var t = $('#fb_tipe').value;
    ['skala', 'pilihan', 'angka'].forEach(function (k) { $('.p-' + k).style.display = t === k ? '' : 'none'; });
  };
  $('#fb_tipe').onchange = sync; sync();
  $('#pYT').onclick = function () { $('#fb_op').value = 'Ya=1\nTidak=0'; };
  $('#pYST').onclick = function () { $('#fb_op').value = 'Ya=2\nSebagian=1\nTidak=0'; };
  $('#bCancelButir').onclick = function () { $('#fbox').innerHTML = ''; };
  $('#bSaveButir').onclick = saveButir;
  $('#fbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function saveButir() {
  var g = function (id) { return $('#' + id).value; };
  var lines = function (id) { return g(id).split('\n').map(function (x) { return x.trim(); }).filter(Boolean).join(';'); };
  var tipe = g('fb_tipe');
  var p = { indikator_id: S.edit.indikator_id || '', standar: g('fb_standar').trim(), kode: g('fb_kode').trim(), pernyataan: g('fb_pern').trim(),
    bobot: g('fb_bobot'), urutan: g('fb_urutan'), tahun_mulai: g('fb_tm'), tahun_akhir: g('fb_ta'), aktif: $('#fb_aktif').checked, tipe: tipe,
    skor_min: g('fb_min'), skor_max: g('fb_max'), opsi: tipe === 'pilihan' ? lines('fb_op') : (tipe === 'skala' ? lines('fb_os') : ''),
    target: g('fb_target'), arah: g('fb_arah'), format_id: g('fb_format') };
  var btn = $('#bSaveButir'); btn.disabled = true;
  try { await api('indikatorSave', p); toast('Butir tersimpan.', 'ok'); await showButir(); }
  catch (e) { toast(e.message, 'err'); btn.disabled = false; }
}
async function hapusButir(it) {
  if (!confirm('Hapus butir ' + it.kode + '? Tindakan ini tidak dapat dibatalkan.')) return;
  try { await api('indikatorHapus', { indikator_id: it.indikator_id }); toast('Butir dihapus.', 'ok'); await showButir(); }
  catch (e) { toast(e.message, 'err'); }
}


/* ---------- impor & salin butir ---------- */
var IMPOR_KOLOM = ['standar', 'kode', 'pernyataan', 'bobot', 'tipe', 'skor_min', 'skor_max', 'opsi', 'target', 'arah', 'tahun_mulai', 'tahun_akhir'];
var IMPOR_ALIAS = { butir: 'pernyataan', pernyataan_butir: 'pernyataan', jenis: 'tipe', jenis_jawaban: 'tipe', min: 'skor_min', max: 'skor_max',
  mulai: 'tahun_mulai', akhir: 'tahun_akhir', berlaku_mulai: 'tahun_mulai', berlaku_sampai: 'tahun_akhir', nomor: 'kode', no: 'kode' };
// Parser CSV/TSV (kutip ganda, pemisah tab/titik koma/koma ditebak dari baris judul).
var SPEC_BUTIR = { kolom: IMPOR_KOLOM, alias: IMPOR_ALIAS, wajib: ['kode', 'pernyataan'], maks: 500 };
var SPEC_MASTER = { kolom: ['fakultas', 'jurusan', 'prodi', 'jenjang', 'kategori', 'kategori_fakultas'], wajib: ['fakultas'], maks: 1000,
  alias: { program_studi: 'prodi', nama_prodi: 'prodi', nama_jurusan: 'jurusan', nama_fakultas: 'fakultas', tk: 'jenjang', tingkat: 'jenjang', kategori_prodi: 'kategori' } };
function parseTabel(txt, spec) {
  spec = spec || SPEC_BUTIR;
  txt = String(txt || '').replace(/^﻿/, '');
  var first = txt.split(/\r?\n/)[0] || '';
  var cnt = function (c) { return first.split(c).length - 1; };
  var dl = cnt('\t') > 0 ? '\t' : (cnt(';') > cnt(',') ? ';' : ',');
  var rows = [], row = [], cell = '', q = false, i, c;
  for (i = 0; i < txt.length; i++) {
    c = txt[i];
    if (q) {
      if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === dl) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cell); cell = ''; rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  rows = rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  if (!rows.length) return { error: 'Data kosong.' };
  var head = rows[0].map(function (h) {
    h = String(h).trim().toLowerCase().replace(/[\s\-]+/g, '_');
    return spec.alias[h] || h;
  });
  if (spec.wajib.some(function (w) { return head.indexOf(w) < 0; })) return { error: 'Baris pertama harus berisi judul kolom, minimal: ' + spec.wajib.join(', ') + '.' };
  var baris = rows.slice(1).map(function (r) {
    var o = {}; head.forEach(function (h, j) { if (spec.kolom.indexOf(h) >= 0) o[h] = String(r[j] == null ? '' : r[j]).trim(); });
    return o;
  });
  if (!baris.length) return { error: 'Tidak ada baris data di bawah judul kolom.' };
  if (baris.length > spec.maks) return { error: 'Maksimal ' + spec.maks + ' baris per impor (ada ' + baris.length + ').' };
  return { baris: baris };
}
function unduhTeks(nama, teks) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([teks], { type: 'text/csv;charset=utf-8' }));
  a.download = nama; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function fmtOptions(formats, withUmum) {
  return (withUmum ? '<option value="">Umum (semua format prodi)</option>' : '') +
    (formats || []).map(function (f) { return '<option value="' + esc(f.format_id) + '">' + esc(f.nama) + ' (' + (f.level || 'prodi') + ')</option>'; }).join('');
}
function openImpor() {
  var d = S.butir;
  $('#fbox').innerHTML = '<div class="card"><h3>Impor butir dari CSV / Excel</h3>' +
    '<p class="muted">Tempel dari Excel (kolom dipisah tab) atau pilih berkas .csv. Baris pertama = judul kolom: <b>' + IMPOR_KOLOM.join(', ') + '</b>. Hanya <b>kode</b> dan <b>pernyataan</b> yang wajib; tipe kosong = skala 1–4, bobot kosong = 1. Opsi ditulis <code>Ya=1;Tidak=0</code>. Semua baris harus valid, kalau tidak tidak ada yang diimpor.</p>' +
    '<div class="fg"><label>Format tujuan<select id="im_fmt">' + fmtOptions(d.formats, true) + '</select></label>' +
    '<label>Berkas (opsional)<input type="file" id="im_file" accept=".csv,.tsv,.txt,text/csv,text/plain"></label></div>' +
    '<textarea id="im_txt" class="ta" rows="8" placeholder="standar\tkode\tpernyataan\tbobot\ttipe\nVisi\tV1\tVisi dipahami seluruh dosen\t2\tskala"></textarea>' +
    '<div class="actions"><button class="btn" id="imCek">Periksa</button><button class="btn" id="imGo" disabled>Impor</button><button class="btn sec" id="imTpl">Unduh templat</button><button class="btn sec" id="imX">Tutup</button></div><div id="im_res"></div></div>';
  if (S.bfil && S.bfil !== '__umum') $('#im_fmt').value = S.bfil;
  var ready = null;
  var kumpul = function () {
    var r = parseTabel($('#im_txt').value);
    if (r.error) { $('#im_res').innerHTML = '<div class="alert red">' + esc(r.error) + '</div>'; return null; }
    return r.baris;
  };
  $('#im_txt').oninput = function () { ready = null; $('#imGo').disabled = true; };
  $('#im_fmt').onchange = $('#im_txt').oninput;
  $('#im_file').onchange = function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 1048576) { $('#im_res').innerHTML = '<div class="alert red">Berkas terlalu besar (maks. 1 MB).</div>'; return; }
    var fr = new FileReader();
    fr.onload = function () { $('#im_txt').value = fr.result; $('#im_txt').oninput(); };
    fr.readAsText(f, 'utf-8');
  };
  $('#imTpl').onclick = function () {
    unduhTeks('templat_impor_butir_v1.5.csv', '﻿' + [IMPOR_KOLOM.join(','),
      'Visi dan Misi,V1,Visi dan misi dipahami seluruh dosen,2,skala,1,4,,,,,',
      'Visi dan Misi,V2,Tersedia dokumen visi misi,1,pilihan,,,Ya=1;Tidak=0,,,,',
      'Sumber Daya,S1,Rasio dosen terhadap mahasiswa,1,angka,,,,25,turun,,',
      'Sumber Daya,S2,Uraikan tindak lanjut temuan (tidak dinilai),1,teks,,,,,,,'].join('\r\n'));
  };
  $('#imX').onclick = function () { $('#fbox').innerHTML = ''; };
  $('#imCek').onclick = async function () {
    var baris = kumpul(); if (!baris) return;
    var btn = this; btn.disabled = true;
    try {
      var r = await api('indikatorImpor', { format_id: $('#im_fmt').value, baris: baris, cobaSaja: true });
      if (r.ok) {
        ready = baris; $('#imGo').disabled = false;
        $('#im_res').innerHTML = '<div class="alert green">' + r.jumlah + ' butir valid dan siap diimpor.</div>';
      } else {
        ready = null; $('#imGo').disabled = true;
        $('#im_res').innerHTML = '<div class="alert red">Ada ' + (r.kesalahan.length + (r.lebih || 0)) + ' baris bermasalah. Tidak ada yang diimpor.</div>' +
          '<table class="errt"><thead><tr><th>Baris</th><th>Kode</th><th>Masalah</th></tr></thead><tbody>' +
          r.kesalahan.map(function (e) { return '<tr><td>' + e.baris + '</td><td>' + esc(e.kode) + '</td><td>' + esc(e.pesan) + '</td></tr>'; }).join('') +
          '</tbody></table>' + (r.lebih ? '<p class="muted">…dan ' + r.lebih + ' kesalahan lain.</p>' : '');
      }
    } catch (err) { toast(err.message, 'err'); }
    btn.disabled = false;
  };
  $('#imGo').onclick = async function () {
    if (!ready) return;
    var btn = this; btn.disabled = true;
    try {
      var fid = $('#im_fmt').value;
      var r = await api('indikatorImpor', { format_id: fid, baris: ready });
      toast(r.jumlah + ' butir berhasil diimpor.', 'ok');
      S.bfil = fid || '__umum'; await showButir();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#fbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function openSalin() {
  var d = S.butir;
  $('#fbox').innerHTML = '<div class="card"><h3>Salin butir antarformat</h3>' +
    '<p class="muted">Menyalin semua butir aktif dari satu format ke format lain dengan level yang sama (prodi→prodi, jurusan→jurusan, atau fakultas→fakultas). Butir hasil salinan berdiri sendiri (berlaku semua tahun); kode yang sudah ada di format tujuan dilewati.</p>' +
    '<div class="fg"><label>Dari format<select id="sl_dari">' + fmtOptions(d.formats, false) + '</select></label>' +
    '<label>Ke format<select id="sl_ke">' + fmtOptions(d.formats, false) + '</select></label></div>' +
    '<div class="actions"><button class="btn" id="slGo">Salin</button><button class="btn sec" id="slX">Batal</button></div></div>';
  var fm = d.formats || [];
  if (fm.length > 1) $('#sl_ke').value = fm[1].format_id;
  $('#slX').onclick = function () { $('#fbox').innerHTML = ''; };
  $('#slGo').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      var ke = $('#sl_ke').value, r = await api('indikatorSalin', { dari: $('#sl_dari').value, ke: ke });
      toast(r.disalin + ' butir disalin' + (r.dilewati ? ', ' + r.dilewati + ' dilewati (kode sudah ada).' : '.'), 'ok');
      S.bfil = ke; await showButir();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#fbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}


/* ---------- format borang (admin) ---------- */
async function showFormat() {
  loading(); var my = S.seq;
  try {
    var d = await api('formatList', {});
    if (my !== S.seq) return;
    S.fmt = d; renderFormat();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderFormat() {
  var d = S.fmt;
  var h = head('Format Borang', 'Format menentukan himpunan butir yang dipakai tiap unit: per level (prodi, jurusan, atau fakultas), per jenjang, per kategori/lembaga akreditasi (mis. LAM-PTKes), dan per rentang tahun. Butir diberi format di tab Kelola Butir; butir umum (tanpa format) berlaku di semua format prodi.') +
    '<div class="actions" style="margin:0 0 12px"><button class="btn" id="fNew">+ Tambah format</button></div><div id="ffbox"></div>' +
    '<div class="card"><table><thead><tr><th>Format</th><th>Level</th><th>Jenis</th><th>Jenjang</th><th>Kategori</th><th>Berlaku</th><th class="r">Butir khusus</th><th>Status</th><th></th></tr></thead><tbody id="ftb">';
  d.formats.forEach(function (f) {
    h += '<tr data-id="' + esc(f.format_id) + '"><td><b>' + esc(f.nama) + '</b><small>' + esc(f.format_id) + (f.dipakai.length ? ' · dipakai tahun ' + esc(f.dipakai.join(', ')) : '') + '</small></td>' +
      '<td>' + (LEVEL_LABEL[f.level] || 'Prodi') + '</td><td>' + (f.tambahan ? '<span class="badge b-amber">Tambahan</span>' : '<span class="badge b-blue">Utama</span>') + '</td><td>' + (f.level !== 'prodi' ? '–' : (f.jenjang.length ? esc(f.jenjang.join(', ')) : 'Semua jenjang')) + '</td>' +
      '<td>' + (f.kategori ? esc(f.kategori) : 'Semua') + '</td><td>' + (f.tahun_mulai !== '' || f.tahun_akhir !== '' ? esc((f.tahun_mulai || '…') + ' – ' + (f.tahun_akhir || '…')) : 'Semua tahun') + '</td>' +
      '<td class="r">' + f.jumlah_butir + '</td><td>' + (f.aktif ? '<span class="badge b-green">Aktif</span>' : '<span class="badge b-gray">Nonaktif</span>') + '</td>' +
      '<td><button class="btn sec sm fe">Ubah</button></td></tr>';
  });
  h += (d.formats.length ? '' : '<tr><td colspan="9" class="muted">Belum ada format. Semua prodi memakai ' + d.umum + ' butir umum.</td></tr>') + '</tbody></table>' +
    '<p class="muted" style="margin:10px 0 0">' + d.umum + ' butir umum berlaku di semua format prodi. Bila beberapa format cocok, yang ber-kategori dipilih lebih dulu, lalu yang menyebut jenjang, lalu yang berlaku mulai paling baru. Format ber-kategori hanya berlaku untuk prodi/fakultas dengan kategori yang sama (diatur di tab Data Prodi). Format bertanda Tambahan (standar tambahan) tidak menggantikan format utama: butirnya ditambahkan, dan beberapa format tambahan dapat berlaku sekaligus.</p></div>';
  $('#view').innerHTML = h;
  $('#fNew').onclick = function () { openFormatForm(null); };
  $('#ftb').onclick = function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr || !e.target.closest('.fe')) return;
    openFormatForm(d.formats.filter(function (x) { return x.format_id === tr.dataset.id; })[0]);
  };
}
function openFormatForm(f) {
  var d = S.fmt, e = f || { level: 'prodi', aktif: true, jenjang: [] };
  $('#ffbox').innerHTML = '<div class="card"><h3>' + (f ? 'Ubah format ' + esc(e.nama) : 'Tambah format baru') + '</h3>' +
    '<div class="fg"><label>Nama format<input id="ff_nama" maxlength="100" value="' + esc(e.nama || '') + '" placeholder="mis. AMI Prodi S2 2027"></label>' +
    '<label>Level<select id="ff_level"><option value="prodi">Prodi</option><option value="jurusan">Jurusan</option><option value="fakultas">Fakultas</option><option value="universitas">Universitas</option></select></label>' +
    '<label>Berlaku dari tahun<input id="ff_tm" type="number" value="' + esc(e.tahun_mulai === '' || e.tahun_mulai == null ? '' : e.tahun_mulai) + '" placeholder="kosong = semua"></label>' +
    '<label>Berlaku sampai tahun<input id="ff_ta" type="number" value="' + esc(e.tahun_akhir === '' || e.tahun_akhir == null ? '' : e.tahun_akhir) + '" placeholder="kosong = seterusnya"></label>' +
    '<label>Kategori / lembaga<input id="ff_kat" maxlength="40" list="ff_katl" value="' + esc(e.kategori || '') + '" placeholder="kosong = semua kategori"><datalist id="ff_katl">' + (d.kategoriList || []).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist></label>' +
    '<label class="chk"><input id="ff_tmb" type="checkbox"' + (e.tambahan ? ' checked' : '') + '> Format tambahan (dipakai bersama format utama)</label>' +
    '<label class="chk"><input id="ff_aktif" type="checkbox"' + (e.aktif === false ? '' : ' checked') + '> Aktif</label></div>' +
    '<div id="ff_j" class="jk"><div class="muted" style="font-size:12px;margin-bottom:4px">Jenjang yang memakai format ini (kosongkan = semua jenjang)</div>' +
    d.jenjangList.map(function (j) { return '<label><input type="checkbox" class="fj" value="' + esc(j) + '"' + ((e.jenjang || []).indexOf(j) >= 0 ? ' checked' : '') + '>' + esc(j) + '</label>'; }).join('') + '</div>' +
    '<div class="actions"><button class="btn" id="fSave">Simpan format</button><button class="btn sec" id="fCancel">Batal</button></div></div>';
  $('#ff_level').value = e.level;
  var sync = function () { $('#ff_j').style.display = $('#ff_level').value !== 'prodi' ? 'none' : ''; };
  $('#ff_level').onchange = sync; sync();
  $('#fCancel').onclick = function () { $('#ffbox').innerHTML = ''; };
  $('#fSave').onclick = async function () {
    var btn = this; btn.disabled = true;
    var js = Array.prototype.filter.call(document.querySelectorAll('.fj'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    try {
      await api('formatSave', { format_id: f ? f.format_id : '', nama: $('#ff_nama').value.trim(), level: $('#ff_level').value,
        jenjang: $('#ff_level').value !== 'prodi' ? [] : js, tahun_mulai: $('#ff_tm').value, tahun_akhir: $('#ff_ta').value, aktif: $('#ff_aktif').checked, kategori: $('#ff_kat').value.trim(), tambahan: $('#ff_tmb').checked });
      toast('Format tersimpan.', 'ok'); await showFormat();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#ffbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

