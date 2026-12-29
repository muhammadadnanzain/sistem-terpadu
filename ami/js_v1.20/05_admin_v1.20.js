/* 05_admin_v1.20.js — pengguna, data prodi, penugasan audit, hak akses.
   Skrip klasik berbagi lingkup global; dimuat berurutan dari index_v1.20.html (01_inti paling awal, 07_mulai paling akhir). */
'use strict';
/* ---------- kelola pengguna ---------- */
function cakupanText(u) {
  var parts = [];
  if (u.prodi_id) parts.push('Prodi ' + u.prodi_id);
  if (u.jurusan_id) parts.push('Jurusan ' + u.jurusan_id);
  if (u.fakultas_id) parts.push('Fakultas ' + u.fakultas_id);
  if (parts.length) return parts.join(' · ');
  return (u.role === 'warek' || u.role === 'admin' || u.role === 'viewer' || u.role === 'supervisor') ? 'Semua prodi' : '–';
}
async function showPengguna() {
  loading(); var my = S.seq;
  try {
    var d = await api('penggunaList', {});
    if (my !== S.seq) return;
    S.peng = d; renderPengguna();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderPengguna() {
  var d = S.peng;
  var h = head('Pengguna & Peran', 'Daftarkan pengguna dengan email Google yang dipakai untuk masuk, tentukan perannya, dan batasi cakupan datanya. Hak akses tiap peran diatur di tab Hak Akses.') +
    '<div class="actions" style="margin:0 0 12px"><button class="btn" id="uNew">+ Tambah pengguna</button><input id="uq" placeholder="Cari nama / email / peran…" aria-label="Cari pengguna" style="max-width:320px"></div><div id="ubox"></div>' +
    '<div class="card"><table><thead><tr><th>Pengguna</th><th>Peran</th><th>Cakupan data</th><th>Status</th><th></th></tr></thead><tbody id="utb"></tbody></table></div>';
  $('#view').innerHTML = h;
  var fill = function () {
    var q = $('#uq').value.trim().toLowerCase();
    var rows = d.pengguna.filter(function (u) { return !q || (u.nama + ' ' + u.email + ' ' + (ROLE_LABEL[u.role] || u.role)).toLowerCase().indexOf(q) >= 0; });
    $('#utb').innerHTML = rows.map(function (u) {
      return '<tr data-e="' + esc(u.email) + '"><td>' + esc(u.nama) + '<small>' + esc(u.email) + '</small></td><td>' + esc(ROLE_LABEL[u.role] || u.role) + '</td><td>' + esc(cakupanText(u)) + '</td>' +
        '<td>' + (u.aktif ? '<span class="badge b-green">Aktif</span>' : '<span class="badge b-gray">Nonaktif</span>') + '</td><td><button class="btn sec sm ue">Ubah</button></td></tr>';
    }).join('') || '<tr><td colspan="5" class="muted">Tidak ada pengguna.</td></tr>';
  };
  fill(); $('#uq').oninput = fill;
  $('#uNew').onclick = function () { openUserForm(null); };
  $('#utb').onclick = function (e) {
    var tr = e.target.closest('tr[data-e]'); if (!tr || !e.target.closest('.ue')) return;
    openUserForm(d.pengguna.filter(function (u) { return u.email === tr.dataset.e; })[0]);
  };
}
function idHint(list) { return list.map(function (x) { return esc(x.id) + ' = ' + esc(x.nama); }).join('; '); }
function openUserForm(u) {
  var d = S.peng, e = u || { role: 'enumerator', aktif: true }, self = !!u && u.email === d.saya;
  $('#ubox').innerHTML = '<div class="card"><h3>' + (u ? 'Ubah pengguna' : 'Tambah pengguna') + '</h3>' +
    (self ? '<div class="alert blue">Ini akun Anda sendiri: peran dan status aktif tidak dapat diubah dari sini.</div>' : '') +
    '<div class="fg"><label>Email Google<input id="fu_email" type="email" maxlength="120" value="' + esc(e.email || '') + '"' + (u ? ' disabled' : '') + ' placeholder="nama@kampus.ac.id"></label>' +
    '<label>Nama<input id="fu_nama" maxlength="100" value="' + esc(e.nama || '') + '"></label>' +
    '<label>Peran<select id="fu_role"' + (self ? ' disabled' : '') + '>' + d.roles.map(function (r) { return '<option value="' + r + '">' + esc(ROLE_LABEL[r] || r) + '</option>'; }).join('') + '</select></label>' +
    '<label class="chk"><input id="fu_aktif" type="checkbox"' + (e.aktif === false ? '' : ' checked') + (self ? ' disabled' : '') + '> Aktif</label></div>' +
    '<div class="fg" id="fu_scope">' +
    '<label class="sc-prodi_id">ID Prodi (pisahkan dengan koma)<input id="fu_prodi_id" value="' + esc(e.prodi_id || '') + '" placeholder="P01,P02"></label>' +
    '<label class="sc-jurusan_id">ID Jurusan<input id="fu_jurusan_id" value="' + esc(e.jurusan_id || '') + '" placeholder="J01"></label>' +
    '<label class="sc-fakultas_id">ID Fakultas<input id="fu_fakultas_id" value="' + esc(e.fakultas_id || '') + '" placeholder="F01"></label></div>' +
    '<p class="muted" id="fu_note" style="margin:6px 0"></p>' +
    '<details><summary class="muted" style="cursor:pointer">Daftar ID yang tersedia</summary><p class="muted" style="font-size:12px">' +
    '<b>Prodi:</b> ' + idHint(d.prodi) + '<br><b>Universitas (khusus Auditor/Supervisor):</b> UNIV = borang universitas<br><b>Jurusan:</b> ' + idHint(d.jurusan) + '<br><b>Fakultas:</b> ' + idHint(d.fakultas) + '</p></details>' +
    '<div class="actions"><button class="btn" id="uSave">Simpan pengguna</button><button class="btn sec" id="uCancel">Batal</button></div></div>';
  $('#fu_role').value = e.role;
  var sync = function () {
    var r = $('#fu_role').value, use = CAKUPAN[r] || [];
    ['prodi_id', 'jurusan_id', 'fakultas_id'].forEach(function (k) { $('.sc-' + k).style.display = use.indexOf(k) >= 0 ? '' : 'none'; });
    $('#fu_scope').style.display = use.length ? '' : 'none';
    $('#fu_note').textContent = r === 'enumerator_jur' ? 'Enumerator Jurusan mengisi borang jurusan untuk jurusan yang diisikan dan hanya melihat borang itu.' : r === 'enumerator_fak' ? 'Enumerator Fakultas mengisi borang fakultas untuk fakultas yang diisikan.' : r === 'enumerator_univ' ? 'Enumerator Universitas mengisi borang universitas (satu unit untuk seluruh universitas); tidak perlu cakupan.' :
      r === 'auditor' ? 'Auditor hanya melihat unit pada cakupannya; isi salah satu (prodi, jurusan, atau fakultas). Cakupan fakultas meliputi borang fakultas dan seluruh prodi di fakultas itu. Tulis UNIV pada ID Prodi untuk borang universitas.' :
      r === 'supervisor' ? 'Kosongkan semua kolom bila Supervisor memeriksa seluruh unit (termasuk universitas). Tulis UNIV pada ID Prodi untuk membatasi ke borang universitas.' :
      (r === 'warek' || r === 'admin' || r === 'viewer') ? 'Peran ini melihat seluruh prodi; tidak perlu cakupan.' : '';
  };
  $('#fu_role').onchange = sync; sync();
  $('#uCancel').onclick = function () { $('#ubox').innerHTML = ''; };
  $('#uSave').onclick = async function () {
    var g = function (id) { return $('#' + id).value; }, btn = this; btn.disabled = true;
    try {
      await api('penggunaSave', { baru: !u, email: g('fu_email').trim(), nama: g('fu_nama').trim(), role: g('fu_role'), aktif: $('#fu_aktif').checked,
        prodi_id: g('fu_prodi_id').trim(), jurusan_id: g('fu_jurusan_id').trim(), fakultas_id: g('fu_fakultas_id').trim() });
      toast('Pengguna tersimpan.', 'ok'); await showPengguna();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#ubox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}


/* ---------- data prodi (admin) ---------- */
async function showMaster() {
  loading(); var my = S.seq;
  try {
    var d = await api('masterList', {});
    if (my !== S.seq) return;
    S.mst = d; if (!S.mj) S.mj = 'prodi'; renderMaster();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderMaster() {
  var d = S.mst, mj = S.mj, q = (S.mq || '').toLowerCase();
  var fn = {}, jn = {};
  d.fakultas.forEach(function (f) { fn[f.id] = f.nama; });
  d.jurusan.forEach(function (j) { jn[j.id] = j.nama; });
  var lbl = { prodi: 'Prodi', jurusan: 'Jurusan', fakultas: 'Fakultas' };
  var h = head('Data Prodi', 'Kelola fakultas, jurusan, dan prodi. Kategori (mis. LAM-PTKes, Kesehatan) dipakai untuk memilih format borang yang sesuai. Data yang sudah memiliki borang atau menjadi cakupan pengguna dilindungi dari penghapusan.') +
    (d.universitas ? '<div class="card" id="univCard"><b>Universitas</b> · ' + esc(d.universitas.nama) + ' <span class="muted">(UNIV)</span> · Format ' + esc(d.tahunAktif) + ': ' + (d.universitas.format ? esc(d.universitas.format) : '<span class="muted">belum ada format universitas</span>') + (d.universitas.berdata ? ' <span class="badge b-blue">Berdata</span>' : '') + '<small>Satu borang untuk seluruh universitas. Nama diambil dari pengaturan NAMA_INSTITUSI; format diatur di tab Format Borang (level Universitas).</small></div>' : '') +
    '<div class="seg" role="group" aria-label="Jenis data">' + ['prodi', 'jurusan', 'fakultas'].map(function (k) {
      return '<button type="button" class="mj' + (mj === k ? ' on' : '') + '" data-mj="' + k + '">' + lbl[k] + ' (' + d[k].length + ')</button>';
    }).join('') + '</div>' +
    '<div class="actions" style="margin:0 0 12px"><button class="btn" id="mNew">+ Tambah ' + lbl[mj].toLowerCase() + '</button><button class="btn sec" id="mImp">Impor (CSV/Excel)</button>' + (MAUTH ? '<button class="btn sec" id="mSync">Sinkronkan dari portal</button>' : '') + '<button class="btn sec" id="mExp">Ekspor CSV</button><input id="mq" placeholder="Cari…" value="' + esc(S.mq || '') + '" style="max-width:260px"></div><div id="mbox"></div>' +
    '<div class="card"><div class="rk"><table><thead><tr>';
  var rows = d[mj].filter(function (r) {
    return !q || (r.nama + ' ' + r.id + ' ' + (fn[r.fakultas_id] || '') + ' ' + (r.kategori || '')).toLowerCase().indexOf(q) >= 0;
  });
  var lock = function (r) { return (r.berdata ? '<span class="badge b-blue">Berdata</span> ' : '') + (r.dipakai ? '<span class="badge b-gray">Cakupan pengguna</span>' : ''); };
  if (mj === 'prodi') {
    h += '<th>Prodi</th><th>Jenjang</th><th>Fakultas / Jurusan</th><th>Kategori</th><th>Format ' + esc(d.tahunAktif) + '</th><th>Status</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr data-id="' + esc(r.id) + '"><td><b>' + esc(r.nama) + '</b><small>' + esc(r.id) + '</small></td><td>' + esc(r.jenjang) + '</td><td>' + esc(fn[r.fakultas_id] || r.fakultas_id) +
          '<small>' + esc(jn[r.jurusan_id] || '') + '</small></td><td>' + esc(r.kategori || '–') + '</td><td>' + (r.format ? esc(r.format) : '<small style="display:inline">Butir umum</small>') + '</td><td>' + lock(r) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sec sm me">Ubah</button> ' + (r.berdata || r.dipakai ? '' : '<button class="btn bad sm md">Hapus</button>') + '</td></tr>';
      }).join('');
  } else if (mj === 'jurusan') {
    h += '<th>Jurusan</th><th>Fakultas</th><th class="r">Prodi</th><th>Format ' + esc(d.tahunAktif) + '</th><th>Status</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr data-id="' + esc(r.id) + '"><td><b>' + esc(r.nama) + '</b><small>' + esc(r.id) + '</small></td><td>' + esc(fn[r.fakultas_id] || r.fakultas_id) + '</td><td class="r">' + r.prodi + '</td><td>' + (r.format ? esc(r.format) : '<small style="display:inline">Belum ada format jurusan</small>') + '</td><td>' + lock(r) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sec sm me">Ubah</button> ' + (r.prodi || r.dipakai || r.berdata ? '' : '<button class="btn bad sm md">Hapus</button>') + '</td></tr>';
      }).join('');
  } else {
    h += '<th>Fakultas</th><th>Kategori</th><th class="r">Jurusan</th><th class="r">Prodi</th><th>Format ' + esc(d.tahunAktif) + '</th><th>Status</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr data-id="' + esc(r.id) + '"><td><b>' + esc(r.nama) + '</b><small>' + esc(r.id) + '</small></td><td>' + esc(r.kategori || '–') + '</td><td class="r">' + r.jurusan + '</td><td class="r">' + r.prodi + '</td><td>' +
          (r.format ? esc(r.format) : '<small style="display:inline">–</small>') + '</td><td>' + lock(r) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sec sm me">Ubah</button> ' + (r.jurusan || r.prodi || r.berdata || r.dipakai ? '' : '<button class="btn bad sm md">Hapus</button>') + '</td></tr>';
      }).join('');
  }
  h += (rows.length ? '' : '<tr><td colspan="7" class="muted">Tidak ada data.</td></tr>') + '</tbody></table></div></div>';
  $('#view').innerHTML = h;
  document.querySelectorAll('.mj').forEach(function (b) { b.onclick = function () { S.mj = this.dataset.mj; S.mq = ''; renderMaster(); }; });
  $('#mq').oninput = function () { S.mq = this.value; var p = this.selectionStart; renderMaster(); var e = $('#mq'); e.focus(); e.setSelectionRange(p, p); };
  $('#mNew').onclick = function () { openMasterForm(null); };
  $('#mImp').onclick = openMasterImpor;
  if ($('#mSync')) $('#mSync').onclick = openSinkron;
  $('#mExp').onclick = function () { unduhTeks('data_prodi_' + S.tahun + '.csv', masterCsv(S.mst)); };
  $('#view').querySelector('tbody').onclick = function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    var it = d[mj].filter(function (x) { return x.id === tr.dataset.id; })[0];
    if (e.target.closest('.me')) openMasterForm(it);
    else if (e.target.closest('.md')) hapusMaster(it);
  };
}
function masterCsv(d) {
  var fk = {}, jr = {};
  d.fakultas.forEach(function (f) { fk[f.id] = f; });
  d.jurusan.forEach(function (j) { jr[j.id] = j; });
  var lines = [['fakultas', 'jurusan', 'prodi', 'jenjang', 'kategori', 'kategori_fakultas', 'id_prodi', 'format_' + d.tahunAktif].map(csvCell).join(',')];
  var used = {};
  d.prodi.forEach(function (p) {
    var f = fk[p.fakultas_id] || {}, j = jr[p.jurusan_id] || {};
    used[p.fakultas_id] = true;
    lines.push([f.nama || p.fakultas_id, j.nama || '', p.nama, p.jenjang, p.kategori, f.kategori || '', p.id, p.format].map(csvCell).join(','));
  });
  d.fakultas.forEach(function (f) { if (!used[f.id]) lines.push([f.nama, '', '', '', '', f.kategori || '', '', f.format].map(csvCell).join(',')); });
  return '﻿' + lines.join('\r\n');
}
function openMasterImpor() {
  $('#mbox').innerHTML = '<div class="card"><h3>Impor fakultas, jurusan, dan prodi</h3>' +
    '<p class="muted">Tempel dari Excel (kolom dipisah tab) atau pilih berkas .csv. Baris pertama = judul kolom: <b>fakultas, jurusan, prodi, jenjang, kategori, kategori_fakultas</b>. Hanya <b>fakultas</b> yang wajib; <b>jenjang</b> wajib bila ada prodi. Fakultas dan jurusan yang belum ada dibuat otomatis (dicocokkan menurut nama); prodi dengan nama sama pada fakultas yang sama dilewati. Hasil Ekspor CSV dapat diimpor kembali. Semua baris harus valid, kalau tidak tidak ada yang diimpor.</p>' +
    '<div class="fg"><label>Berkas (opsional)<input type="file" id="mi_file" accept=".csv,.tsv,.txt,text/csv,text/plain"></label></div>' +
    '<textarea id="mi_txt" class="ta" rows="8" placeholder="fakultas\tjurusan\tprodi\tjenjang\tkategori\nFakultas Teknik\tTeknik Sipil\tTeknik Sipil\tS1\t"></textarea>' +
    '<div class="actions"><button class="btn" id="miCek">Periksa</button><button class="btn" id="miGo" disabled>Impor</button><button class="btn sec" id="miTpl">Unduh templat</button><button class="btn sec" id="miX">Tutup</button></div><div id="mi_res"></div></div>';
  var ready = null;
  $('#mi_txt').oninput = function () { ready = null; $('#miGo').disabled = true; };
  $('#mi_file').onchange = function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 2097152) { $('#mi_res').innerHTML = '<div class="alert red">Berkas terlalu besar (maks. 2 MB).</div>'; return; }
    var fr = new FileReader(); fr.onload = function () { $('#mi_txt').value = fr.result; $('#mi_txt').oninput(); }; fr.readAsText(f, 'utf-8');
  };
  $('#miTpl').onclick = function () {
    unduhTeks('templat_impor_data_prodi_v1.20.csv', '﻿' + ['fakultas,jurusan,prodi,jenjang,kategori,kategori_fakultas',
      'Fakultas Teknik,Teknik Sipil,Teknik Sipil,S1,,',
      'Fakultas Teknik,Teknik Sipil,Magister Teknik Sipil,S2,,',
      'Fakultas Kedokteran,Keperawatan,Ilmu Keperawatan,S1,LAM-PTKes,Kesehatan'].join('\r\n'));
  };
  $('#miX').onclick = function () { $('#mbox').innerHTML = ''; };
  $('#miCek').onclick = async function () {
    var r = parseTabel($('#mi_txt').value, SPEC_MASTER);
    if (r.error) { $('#mi_res').innerHTML = '<div class="alert red">' + esc(r.error) + '</div>'; return; }
    var btn = this; btn.disabled = true;
    try {
      var x = await api('masterImpor', { baris: r.baris, cobaSaja: true });
      if (x.ok) {
        ready = r.baris; $('#miGo').disabled = false;
        $('#mi_res').innerHTML = '<div class="alert green">Valid. Akan dibuat: ' + x.fakultas_baru + ' fakultas, ' + x.jurusan_baru + ' jurusan, ' + x.prodi_baru + ' prodi' + (x.dilewati ? ' (' + x.dilewati + ' prodi dilewati karena sudah ada)' : '') + '.</div>';
      } else {
        $('#mi_res').innerHTML = '<div class="alert red">Ada ' + (x.kesalahan.length + (x.lebih || 0)) + ' baris bermasalah. Tidak ada yang diimpor.</div>' +
          '<table class="errt"><thead><tr><th>Baris</th><th>Masalah</th></tr></thead><tbody>' +
          x.kesalahan.map(function (e) { return '<tr><td>' + e.baris + '</td><td>' + esc(e.pesan) + '</td></tr>'; }).join('') + '</tbody></table>';
      }
    } catch (err) { toast(err.message, 'err'); }
    btn.disabled = false;
  };
  $('#miGo').onclick = async function () {
    if (!ready) return; var btn = this; btn.disabled = true;
    try {
      var x = await api('masterImpor', { baris: ready });
      toast(x.prodi_baru + ' prodi, ' + x.jurusan_baru + ' jurusan, ' + x.fakultas_baru + ' fakultas ditambahkan.', 'ok'); await showMaster();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#mbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function openMasterForm(it) {
  var d = S.mst, mj = S.mj, e = it || {}, lbl = { prodi: 'prodi', jurusan: 'jurusan', fakultas: 'fakultas' }[mj];
  var fOpt = d.fakultas.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.nama) + '</option>'; }).join('');
  var f = '<div class="card"><h3>' + (it ? 'Ubah ' + lbl + ' ' + esc(e.nama) : 'Tambah ' + lbl + ' baru') + '</h3><div class="fg">' +
    '<label>Nama ' + lbl + '<input id="m_nama" maxlength="100" value="' + esc(e.nama || '') + '"></label>' +
    (it ? '<label>ID<input value="' + esc(e.id) + '" disabled></label>' : '<label>ID (opsional)<input id="m_id" maxlength="20" placeholder="kosong = otomatis"></label>');
  if (mj !== 'fakultas') f += '<label>Fakultas<select id="m_fak">' + fOpt + '</select></label>';
  if (mj === 'prodi') {
    f += '<label>Jenjang<select id="m_jen">' + d.jenjangList.map(function (j) { return '<option>' + esc(j) + '</option>'; }).join('') + '</select></label>' +
      '<label>Jurusan<select id="m_jur"></select></label>';
  }
  if (mj !== 'jurusan') {
    f += '<label>Kategori / lembaga<input id="m_kat" maxlength="40" list="m_katl" value="' + esc(e.kategori || '') + '" placeholder="kosong = umum"><datalist id="m_katl">' +
      d.kategoriList.map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist></label>';
  }
  f += '</div><div class="actions"><button class="btn" id="mSave">Simpan</button><button class="btn sec" id="mCancel">Batal</button></div></div>';
  $('#mbox').innerHTML = f;
  if (mj !== 'fakultas') $('#m_fak').value = e.fakultas_id || (d.fakultas[0] && d.fakultas[0].id) || '';
  if (mj === 'prodi') {
    $('#m_jen').value = e.jenjang || 'S1';
    var fillJ = function () {
      var fk = $('#m_fak').value, cur = $('#m_jur').value || e.jurusan_id || '';
      $('#m_jur').innerHTML = '<option value="">(tanpa jurusan)</option>' + d.jurusan.filter(function (j) { return j.fakultas_id === fk; })
        .map(function (j) { return '<option value="' + esc(j.id) + '">' + esc(j.nama) + '</option>'; }).join('');
      $('#m_jur').value = cur;
    };
    $('#m_fak').onchange = function () { $('#m_jur').value = ''; fillJ(); }; fillJ();
  }
  $('#mCancel').onclick = function () { $('#mbox').innerHTML = ''; };
  $('#mSave').onclick = async function () {
    var btn = this, g = function (i) { var el = document.getElementById(i); return el ? el.value.trim() : ''; };
    btn.disabled = true;
    try {
      await api('masterSave', { jenis: mj, ubah: it ? it.id : '', id: g('m_id'), nama: g('m_nama'), fakultas_id: g('m_fak'),
        jenjang: g('m_jen'), jurusan_id: g('m_jur'), kategori: g('m_kat') });
      toast('Data tersimpan.', 'ok'); await showMaster();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#mbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function hapusMaster(it) {
  if (!confirm('Hapus ' + S.mj + ' ' + it.nama + '? Tindakan ini tidak dapat dibatalkan.')) return;
  try { await api('masterHapus', { jenis: S.mj, id: it.id }); toast('Data dihapus.', 'ok'); await showMaster(); }
  catch (err) { toast(err.message, 'err'); }
}


/* ---------- penugasan audit (admin) ---------- */
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function tgl(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Number(m[3]) + ' ' + BLN[Number(m[2]) - 1] + ' ' + m[1] : (s || '–'); }
var SPEC_PENUGASAN = { kolom: ['unit', 'auditor1', 'auditor2', 'tanggal_audit', 'kaprodi'], wajib: ['unit', 'auditor1'], maks: 1000,
  alias: { id_unit: 'unit', id_prodi: 'unit', unit_id: 'unit', prodi: 'unit', nama_prodi: 'unit', auditor_1: 'auditor1', auditor_2: 'auditor2',
    tanggal: 'tanggal_audit', tgl_audit: 'tanggal_audit', nama_kaprodi: 'kaprodi', penanggung_jawab: 'kaprodi' } };
function pnStatus(u) {
  var p = u.penugasan;
  if (!p) return 'belum';
  if (!p.aktif) return 'nonaktif';
  return p.valid ? 'ada' : 'perhatian';
}
async function showPenugasan() {
  loading(); var my = S.seq;
  try {
    var d = await api('penugasanList', { tahun: S.tahun });
    if (my !== S.seq) return;
    S.pn = d; renderPenugasan();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function pnCsv(d) {
  var lines = [['unit', 'nama_unit', 'jenjang', 'fakultas', 'format', 'status_borang', 'auditor1', 'auditor2', 'tanggal_audit', 'kaprodi'].map(csvCell).join(',')];
  d.unit.forEach(function (u) {
    var p = u.penugasan || {};
    lines.push([u.unit_id, u.nama, u.jenjang, u.fakultas, u.format, (STATUS[u.status] || { t: u.status }).t, p.auditor1 || '', p.auditor2 || '', p.tanggal || '', p.kaprodi || ''].map(csvCell).join(','));
  });
  return '﻿' + lines.join('\r\n');
}
function renderPenugasan() {
  var d = S.pn, r0 = d.ringkasan;
  var h = head('Penugasan Audit — Tahun ' + d.tahun, 'Tetapkan hingga dua auditor, tanggal audit, dan Kaprodi/penanggung jawab untuk tiap prodi, jurusan, dan fakultas. Unit yang punya penugasan aktif hanya dapat dibuka dan dinilai oleh auditor yang ditugaskan; unit tanpa penugasan memakai cakupan auditor di tab Pengguna. Format borang dipilih otomatis (tab Format Borang).') +
    '<div class="kpis">' + kpi('Total unit', r0.total) + kpi('Sudah ditugaskan', r0.ditugaskan, '', 'ok') + kpi('Belum ditugaskan', r0.belum, '', r0.belum ? 'warn' : '') + kpi('Penugasan nonaktif', r0.nonaktif) + '</div>' +
    '<div class="tools"><input id="pnq" placeholder="Cari unit, fakultas, auditor…" value="' + esc(S.pnq || '') + '">' +
    '<select id="pnl"><option value="">Semua level</option><option value="prodi">Prodi</option><option value="jurusan">Jurusan</option><option value="fakultas">Fakultas</option><option value="universitas">Universitas</option></select>' +
    '<select id="pns"><option value="">Semua status penugasan</option><option value="belum">Belum ditugaskan</option><option value="ada">Sudah ditugaskan</option><option value="perhatian">Perlu perhatian (auditor nonaktif)</option><option value="nonaktif">Nonaktif</option></select>' +
    '<select id="pna"><option value="">Semua auditor</option>' + d.auditor.map(function (a) { return '<option value="' + esc(a.email) + '">' + esc(a.nama) + ' (' + a.jumlah + ' unit)</option>'; }).join('') + '</select></div>' +
    '<div class="actions" style="margin:0 0 12px"><button class="btn sec" id="pnImp">Impor (CSV/Excel)</button><button class="btn sec" id="pnSal">Salin dari tahun lain</button><button class="btn sec" id="pnExp">Ekspor CSV</button></div>' +
    '<div id="pbox"></div>' +
    '<div class="card"><div class="rk"><table><thead><tr><th>Unit</th><th>Format</th><th>Status borang</th><th>Auditor 1</th><th>Auditor 2</th><th>Tanggal audit</th><th>Kaprodi / PJ</th><th></th></tr></thead><tbody id="pntb"></tbody></table></div><p class="muted" id="pncnt"></p></div>';
  $('#view').innerHTML = h;
  $('#pnl').value = S.pnl || ''; $('#pns').value = S.pns || ''; $('#pna').value = S.pna || '';
  $('#pnq').oninput = function () { S.pnq = this.value; fillPn(); };
  $('#pnl').onchange = function () { S.pnl = this.value; fillPn(); };
  $('#pns').onchange = function () { S.pns = this.value; fillPn(); };
  $('#pna').onchange = function () { S.pna = this.value; fillPn(); };
  $('#pnImp').onclick = openPenugasanImpor;
  $('#pnSal').onclick = openPenugasanSalin;
  $('#pnExp').onclick = function () { unduhTeks('penugasan_audit_' + d.tahun + '.csv', pnCsv(d)); };
  $('#pntb').onclick = function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    var u = d.unit.filter(function (x) { return x.unit_id === tr.dataset.id; })[0];
    if (e.target.closest('.pe')) openPenugasanForm(u);
    else if (e.target.closest('.pd')) hapusPenugasan(u);
  };
  fillPn();
}
function fillPn() {
  var d = S.pn, q = (S.pnq || '').toLowerCase();
  var rows = d.unit.filter(function (u) {
    if (S.pnl && u.level !== S.pnl) return false;
    var st = pnStatus(u);
    if (S.pns && (S.pns === 'ada' ? (st !== 'ada' && st !== 'perhatian') : st !== S.pns)) return false;
    if (S.pna && !(u.penugasan && (u.penugasan.auditor1 === S.pna || u.penugasan.auditor2 === S.pna))) return false;
    var p = u.penugasan;
    return !q || (u.nama + ' ' + u.unit_id + ' ' + u.fakultas + ' ' + u.jenjang + ' ' + (p ? p.nama1 + ' ' + p.nama2 + ' ' + p.kaprodi : '')).toLowerCase().indexOf(q) >= 0;
  });
  var aud = function (nama, email, p) {
    return nama ? esc(nama) + '<small>' + esc(email) + '</small>' : '<span class="muted">–</span>';
  };
  $('#pntb').innerHTML = rows.map(function (u) {
    var p = u.penugasan, st = pnStatus(u);
    var flag = st === 'nonaktif' ? ' <span class="badge b-gray">Nonaktif</span>' : (st === 'perhatian' ? ' <span class="badge b-red">Auditor nonaktif</span>' : '');
    return '<tr data-id="' + esc(u.unit_id) + '"><td><b>' + esc(u.nama) + '</b><small>' + esc(levelSub(u, true)) + ' · ' + esc(u.unit_id) + '</small></td>' +
      '<td>' + (u.format ? esc(u.format) : '<small style="display:inline">Butir umum</small>') + '</td><td>' + badge(u.status) + '</td>' +
      '<td>' + (p ? aud(p.nama1, p.auditor1) : '<span class="badge b-amber">Belum ditugaskan</span>') + flag + '</td>' +
      '<td>' + (p ? aud(p.nama2, p.auditor2) : '') + '</td><td>' + (p && p.tanggal ? esc(tgl(p.tanggal)) : '<span class="muted">–</span>') + '</td>' +
      '<td>' + (p && p.kaprodi ? esc(p.kaprodi) : '<span class="muted">–</span>') + '</td>' +
      '<td style="white-space:nowrap"><button class="btn sec sm pe">' + (p ? 'Ubah' : 'Atur') + '</button> ' + (p ? '<button class="btn bad sm pd">Hapus</button>' : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="8" class="muted">Tidak ada unit yang cocok.</td></tr>';
  $('#pncnt').textContent = rows.length + ' dari ' + d.unit.length + ' unit.';
}
function openPenugasanForm(u) {
  var d = S.pn, p = u.penugasan || {};
  var opts = function (cur) {
    return d.auditor.filter(function (a) { return a.aktif || a.email === cur; }).map(function (a) {
      return '<option value="' + esc(a.email) + '">' + esc(a.nama) + (a.aktif ? '' : ' (nonaktif)') + ' — ' + a.jumlah + ' unit</option>';
    }).join('');
  };
  $('#pbox').innerHTML = '<div class="card"><h3>' + (u.penugasan ? 'Ubah' : 'Atur') + ' penugasan — ' + esc(u.nama) + '</h3>' +
    '<p class="muted">Format borang: ' + (u.format ? esc(u.format) : 'butir umum') + ' · Status: ' + esc((STATUS[u.status] || { t: u.status }).t) + '</p>' +
    (d.auditor.some(function (a) { return a.aktif; }) ? '' : '<div class="alert red">Belum ada pengguna berperan Auditor yang aktif. Tambahkan di tab Pengguna.</div>') +
    '<div class="fg"><label>Auditor 1 (wajib)<select id="pn_a1"><option value="">— pilih —</option>' + opts(p.auditor1) + '</select></label>' +
    '<label>Auditor 2 (opsional)<select id="pn_a2"><option value="">— tidak ada —</option>' + opts(p.auditor2) + '</select></label>' +
    '<label>Tanggal audit<input type="date" id="pn_tgl"></label>' +
    '<label>Kaprodi / penanggung jawab<input id="pn_kp" maxlength="100"></label>' +
    '<label class="chk"><input type="checkbox" id="pn_ak"> Penugasan aktif</label></div>' +
    '<div class="actions"><button class="btn" id="pnSave">Simpan</button><button class="btn sec" id="pnCancel">Batal</button></div></div>';
  $('#pn_a1').value = p.auditor1 || ''; $('#pn_a2').value = p.auditor2 || ''; $('#pn_tgl').value = p.tanggal || '';
  $('#pn_kp').value = p.kaprodi || ''; $('#pn_ak').checked = u.penugasan ? !!p.aktif : true;
  $('#pnCancel').onclick = function () { $('#pbox').innerHTML = ''; };
  $('#pnSave').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      await api('penugasanSave', { tahun: d.tahun, unit_id: u.unit_id, auditor1: $('#pn_a1').value, auditor2: $('#pn_a2').value,
        tanggal_audit: $('#pn_tgl').value, kaprodi: $('#pn_kp').value.trim(), aktif: $('#pn_ak').checked });
      toast('Penugasan tersimpan.', 'ok'); await showPenugasan();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#pbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function hapusPenugasan(u) {
  if (!confirm('Hapus penugasan audit untuk ' + u.nama + '? Unit ini kembali memakai cakupan auditor di tab Pengguna.')) return;
  try { await api('penugasanHapus', { tahun: S.pn.tahun, unit_id: u.unit_id }); toast('Penugasan dihapus.', 'ok'); await showPenugasan(); }
  catch (err) { toast(err.message, 'err'); }
}
function openPenugasanImpor() {
  $('#pbox').innerHTML = '<div class="card"><h3>Impor penugasan audit — tahun ' + esc(S.pn.tahun) + '</h3>' +
    '<p class="muted">Tempel dari Excel (kolom dipisah tab) atau pilih berkas .csv. Baris pertama = judul kolom: <b>unit, auditor1, auditor2, tanggal_audit, kaprodi</b>. <b>unit</b> = id unit (mis. P01, FAK:F01), nama prodi, atau nama fakultas; <b>auditor</b> = email atau nama auditor; tanggal berformat tahun-bulan-tanggal atau hari/bulan/tahun. Hanya unit dan auditor1 yang wajib. Penugasan yang sudah ada diperbarui. Hasil Ekspor CSV dapat diedit lalu diimpor kembali. Semua baris harus valid, kalau tidak tidak ada yang diimpor.</p>' +
    '<div class="fg"><label>Berkas (opsional)<input type="file" id="pi_file" accept=".csv,.tsv,.txt,text/csv,text/plain"></label></div>' +
    '<textarea id="pi_txt" class="ta" rows="8" placeholder="unit\tauditor1\tauditor2\ttanggal_audit\tkaprodi\nP01\tauditor.a@univ.ac.id\tauditor.b@univ.ac.id\t2026-03-15\tDr. Contoh"></textarea>' +
    '<div class="actions"><button class="btn" id="piCek">Periksa</button><button class="btn" id="piGo" disabled>Impor</button><button class="btn sec" id="piTpl">Unduh daftar unit (templat)</button><button class="btn sec" id="piX">Tutup</button></div><div id="pi_res"></div></div>';
  var ready = null;
  $('#pi_txt').oninput = function () { ready = null; $('#piGo').disabled = true; };
  $('#pi_file').onchange = function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 2097152) { $('#pi_res').innerHTML = '<div class="alert red">Berkas terlalu besar (maks. 2 MB).</div>'; return; }
    var fr = new FileReader(); fr.onload = function () { $('#pi_txt').value = fr.result; $('#pi_txt').oninput(); }; fr.readAsText(f, 'utf-8');
  };
  $('#piTpl').onclick = function () { unduhTeks('templat_penugasan_audit_' + S.pn.tahun + '_v1.20.csv', pnCsv(S.pn)); };
  $('#piX').onclick = function () { $('#pbox').innerHTML = ''; };
  $('#piCek').onclick = async function () {
    var r = parseTabel($('#pi_txt').value, SPEC_PENUGASAN);
    if (r.error) { $('#pi_res').innerHTML = '<div class="alert red">' + esc(r.error) + '</div>'; return; }
    var btn = this; btn.disabled = true;
    try {
      var x = await api('penugasanImpor', { tahun: S.pn.tahun, baris: r.baris, cobaSaja: true });
      if (x.ok) {
        ready = r.baris; $('#piGo').disabled = false;
        $('#pi_res').innerHTML = '<div class="alert blue">Valid. Akan ditambahkan ' + x.baru + ' penugasan dan diperbarui ' + x.diperbarui + ' penugasan.</div>';
      } else {
        $('#pi_res').innerHTML = '<div class="alert red">Ada ' + (x.kesalahan.length + (x.lebih || 0)) + ' baris bermasalah. Tidak ada yang diimpor.</div>' +
          '<table class="errt"><thead><tr><th>Baris</th><th>Masalah</th></tr></thead><tbody>' +
          x.kesalahan.map(function (e) { return '<tr><td>' + e.baris + '</td><td>' + esc(e.pesan) + '</td></tr>'; }).join('') + '</tbody></table>';
      }
    } catch (err) { toast(err.message, 'err'); }
    btn.disabled = false;
  };
  $('#piGo').onclick = async function () {
    if (!ready) return; var btn = this; btn.disabled = true;
    try {
      var x = await api('penugasanImpor', { tahun: S.pn.tahun, baris: ready });
      toast(x.baru + ' penugasan ditambahkan, ' + x.diperbarui + ' diperbarui.', 'ok'); await showPenugasan();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#pbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function openPenugasanSalin() {
  var d = S.pn, yrs = (d.tahunList || []).filter(function (y) { return y !== d.tahun; });
  $('#pbox').innerHTML = '<div class="card"><h3>Salin penugasan ke tahun ' + esc(d.tahun) + '</h3>' +
    '<p class="muted">Menyalin penugasan aktif (auditor dan Kaprodi/PJ) dari tahun lain. Tanggal audit dikosongkan, unit yang sudah punya penugasan di tahun ini dilewati, dan auditor yang sudah nonaktif tidak disalin.</p>' +
    (yrs.length ? '<div class="fg"><label>Salin dari tahun<select id="ps_dari">' + yrs.map(function (y) { return '<option>' + esc(y) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="actions"><button class="btn" id="psGo">Salin</button><button class="btn sec" id="psX">Batal</button></div>'
      : '<div class="alert blue">Tidak ada tahun lain pada daftar tahun.</div><div class="actions"><button class="btn sec" id="psX">Tutup</button></div>') + '</div>';
  $('#psX').onclick = function () { $('#pbox').innerHTML = ''; };
  if ($('#psGo')) $('#psGo').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      var x = await api('penugasanSalin', { dari: Number($('#ps_dari').value), ke: d.tahun });
      toast(x.disalin + ' penugasan disalin' + (x.dilewati ? ', ' + x.dilewati + ' dilewati' : '') + (x.auditor_tidak_aktif ? ', ' + x.auditor_tidak_aktif + ' tidak disalin (auditor nonaktif)' : '') + '.', 'ok');
      await showPenugasan();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
  $('#pbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
}


/* ---------- hak akses per peran ---------- */
async function showIzin() {
  loading(); var my = S.seq;
  try {
    var d = await api('izinGet', {});
    if (my !== S.seq) return;
    S.izinD = d; renderIzin();
  } catch (e) { if (my === S.seq) showErr(e); }
}
function renderIzin() {
  var d = S.izinD;
  var h = head('Hak Akses per Peran', 'Centang apa yang boleh dilakukan tiap peran. Cakupan data (prodi/jurusan/fakultas) diatur per pengguna di tab Pengguna; urutan alur tetap.') +
    '<div class="alert blue">Mencabut “Menjalankan tahap alur” dari suatu peran menghentikan alur di tahap itu sampai izinnya dikembalikan. Izin admin untuk mengelola pengguna dan hak akses dikunci.</div>' +
    '<div class="card" style="overflow-x:auto"><table class="mx"><thead><tr><th>Izin</th>' +
    d.roles.map(function (r) { return '<th>' + esc(ROLE_SHORT[r] || r) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    d.keys.map(function (k) {
      var lb = IZIN_LABEL[k] || [k, ''];
      return '<tr data-k="' + k + '"><td><b>' + esc(lb[0]) + '</b><small>' + esc(lb[1]) + '</small></td>' + d.roles.map(function (r) {
        var locked = (d.terkunci[r] || []).indexOf(k) >= 0, na = (d.tidakBerlaku[r] || []).indexOf(k) >= 0;
        if (na) return '<td class="c muted" title="Tidak berlaku untuk peran ini">–</td>';
        return '<td class="c"><input type="checkbox" data-r="' + r + '" data-k="' + k + '"' + (d.matrix[r][k] ? ' checked' : '') + (locked ? ' disabled title="Dikunci agar admin tidak terkunci"' : '') + ' aria-label="' + esc((ROLE_SHORT[r] || r) + ': ' + lb[0]) + '"></td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>' +
    '<div class="actions"><button class="btn" id="iSave">Simpan hak akses</button><button class="btn sec" id="iReset" type="button">Kembalikan ke bawaan</button></div>';
  $('#view').innerHTML = h;
  var mark = function () {
    var diff = 0;
    document.querySelectorAll('.mx input[type=checkbox]').forEach(function (c) { if (c.checked !== !!d.matrix[c.dataset.r][c.dataset.k]) diff++; });
    $('#iSave').textContent = diff ? 'Simpan hak akses (' + diff + ' perubahan)' : 'Simpan hak akses';
  };
  $('.mx').onchange = mark;
  $('#iReset').onclick = function () {
    document.querySelectorAll('.mx input[type=checkbox]:not(:disabled)').forEach(function (c) { c.checked = !!d.bawaan[c.dataset.r][c.dataset.k]; });
    mark(); toast('Nilai bawaan dimuat. Klik “Simpan hak akses” untuk menerapkan.', 'ok');
  };
  $('#iSave').onclick = async function () {
    var m = {};
    document.querySelectorAll('.mx input[type=checkbox]:not(:disabled)').forEach(function (c) { (m[c.dataset.r] = m[c.dataset.r] || {})[c.dataset.k] = c.checked; });
    var btn = this; btn.disabled = true;
    try {
      var res = await api('izinSave', { matrix: m });
      toast(res.berubah ? 'Hak akses tersimpan (' + res.berubah + ' perubahan).' : 'Tidak ada perubahan.', 'ok');
      await loadMe(true); renderAuth(); render();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
}



/* ---------- v1.19: sinkronisasi unit dari portal (M-AUTH) ---------- */
function skBox(inner) { return '<div class="card"><h3>Sinkronkan unit dari portal</h3>' + inner + '</div>'; }
async function openSinkron() {
  var box = $('#mbox');
  box.innerHTML = skBox('<p class="muted">Memeriksa daftar unit di portal… (bisa beberapa detik)</p>');
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  var d;
  try { d = await api('unitSinkron', {}); }
  catch (err) {
    box.innerHTML = skBox('<div class="alert red">' + esc(err.message) + '</div><div class="actions"><button class="btn sec" id="skUlang">Coba lagi</button><button class="btn sec" id="skX">Tutup</button></div>');
    $('#skUlang').onclick = openSinkron; $('#skX').onclick = function () { box.innerHTML = ''; };
    return;
  }
  renderSinkron(d);
}
function renderSinkron(d) {
  var box = $('#mbox'), r = d.ringkas, JN = { fakultas: 'Fakultas', jurusan: 'Jurusan', prodi: 'Prodi' };
  var baru = r.fakultas.baru + r.jurusan.baru + r.prodi.baru, ubah = r.fakultas.ubah + r.jurusan.ubah + r.prodi.ubah;
  var h = '<p class="muted">Unit dikelola di portal. Sinkronisasi menyamakan <b>ID, nama, dan induk</b> fakultas, jurusan, dan prodi di AMI. Jenjang dan kategori tetap data AMI. <b>Tidak ada yang dihapus.</b></p>' +
    '<p><b>' + baru + '</b> unit baru · <b>' + ubah + '</b> diubah · <b>' + r.sama + '</b> sudah sama · <b>' + d.lewati.length + '</b> dilewati · <b>' + d.hanya_di_ami.length + '</b> hanya ada di AMI</p>';
  if (!baru && !ubah) h += '<div class="alert green">Tidak ada perubahan: unit di AMI sudah sesuai dengan portal.</div>';
  if (d.rincian.length) {
    h += '<h4>Akan dibuat atau diubah' + (d.rincian_total > d.rincian.length ? ' (' + d.rincian.length + ' dari ' + d.rincian_total + ')' : '') + '</h4><div class="rk"><table><thead><tr><th>Jenis</th><th>ID</th><th>Nama</th><th>Tindakan</th><th>Keterangan</th></tr></thead><tbody>' +
      d.rincian.map(function (x) { return '<tr><td>' + esc(JN[x.jenis] || x.jenis) + '</td><td>' + esc(x.id) + '</td><td>' + esc(x.nama) + '</td><td>' + (x.aksi === 'baru' ? '<span class="badge b-green">Baru</span>' : '<span class="badge b-blue">Ubah</span>') + '</td><td><small>' + esc(x.catatan || '') + '</small></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  if (d.lewati.length) {
    h += '<h4>Dilewati (perlu diperbaiki di portal atau ditambahkan manual)</h4><div class="rk"><table><thead><tr><th>Jenis</th><th>ID</th><th>Nama</th><th>Alasan</th></tr></thead><tbody>' +
      d.lewati.map(function (x) { return '<tr><td>' + esc(JN[x.jenis] || x.jenis) + '</td><td>' + esc(x.id) + '</td><td>' + esc(x.nama) + '</td><td><small>' + esc(x.alasan) + '</small></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  if (d.hanya_di_ami.length) {
    h += '<h4>Hanya ada di AMI (tidak diubah dan tidak dihapus)</h4><div class="rk"><table><thead><tr><th>Jenis</th><th>ID</th><th>Nama</th><th>Keterangan</th></tr></thead><tbody>' +
      d.hanya_di_ami.map(function (x) { return '<tr><td>' + esc(JN[x.jenis] || x.jenis) + '</td><td>' + esc(x.id) + '</td><td>' + esc(x.nama) + '</td><td><small>' + esc(x.alasan) + '</small></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="muted">Unit contoh atau unit yang belum dibuat di portal muncul di sini. Hapus lewat tombol Hapus di tabel Data Prodi bila memang tidak dipakai (hanya bisa bila belum berdata).</p>';
  }
  h += '<div class="actions"><button class="btn" id="skGo"' + (baru || ubah ? '' : ' disabled') + '>Terapkan perubahan</button><button class="btn sec" id="skUlang">Periksa ulang</button><button class="btn sec" id="skX">Tutup</button></div>';
  box.innerHTML = skBox(h);
  $('#skX').onclick = function () { box.innerHTML = ''; };
  $('#skUlang').onclick = openSinkron;
  $('#skGo').onclick = async function () {
    var btn = this; btn.disabled = true;
    try {
      var x = await api('unitSinkron', { terapkan: true }), q = x.ringkas;
      toast('Sinkron selesai: ' + (q.fakultas.baru + q.jurusan.baru + q.prodi.baru) + ' baru, ' + (q.fakultas.ubah + q.jurusan.ubah + q.prodi.ubah) + ' diubah.', 'ok');
      await showMaster();
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
}
