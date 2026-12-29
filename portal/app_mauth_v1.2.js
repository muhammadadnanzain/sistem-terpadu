/* app_mauth_v1.2.js — antarmuka M-AUTH: menu modul + layar admin. Skrip klasik tunggal. */
'use strict';
var CFG = window.MAUTH_CONFIG || {};
var S = { token: '', me: null, tab: 'modul', gsi: false, cache: {}, maint: null };
try { S.token = sessionStorage.getItem('mauth_token') || ''; } catch (e) { /* abaikan */ }
var TINGKAT_NAMA = { UTAMA: 'Utama', UNIV: 'Universitas', LEMBAGA: 'Lembaga', FAK: 'Fakultas', JUR: 'Jurusan', PRODI: 'Program Studi' };
var TINGKAT_URUT = ['UTAMA', 'UNIV', 'LEMBAGA', 'FAK', 'JUR', 'PRODI'];

function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var tt = 0;
function toast(msg, err) {
  var t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (err ? ' err' : '');
  clearTimeout(tt); tt = setTimeout(function () { t.className = 'toast' + (err ? ' err' : ''); }, err ? 5000 : 2600);
}

/* ---------- API ---------- */
async function api(action, params, opt) {
  var j = await UIS.post(CFG.API_URL, Object.assign({ action: action, token: S.token }, params || {}));
  if (!j.ok) {
    var err = new Error(j.message || 'Permintaan gagal.'); err.code = j.error;
    if (j.error === 'UNAUTH') clearSession(!(opt && opt.silent));
    if (j.error === 'MAINTENANCE') { S.maint = { pesan: j.message || '' }; }
    throw err;
  }
  return j.data;
}
async function aksi(fn) { try { return await fn(); } catch (e) { toast(e.message, true); return null; } }

/* ---------- sesi ---------- */
function clearSession(notify) {
  var had = !!S.me;
  S.token = ''; S.me = null; S.cache = {}; S.tab = 'modul';
  try { sessionStorage.removeItem('mauth_token'); } catch (e) { /* abaikan */ }
  renderAuth(); render();
  if (notify && had) toast('Sesi berakhir, silakan masuk kembali.', true);
}
async function onCredential(resp) {
  S.token = resp.credential;
  try { sessionStorage.setItem('mauth_token', S.token); } catch (e) { /* abaikan */ }
  try { S.me = await api('me'); S.tab = 'modul'; renderAuth(); await render(); panduan(false); }
  catch (e) { S.token = ''; try { sessionStorage.removeItem('mauth_token'); } catch (x) { /* abaikan */ } renderAuth(); render(); if (e.code !== 'MAINTENANCE') toast(e.message, true); }
}
function initGSI(n) {
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: onCredential, auto_select: false });
    S.gsi = true; renderAuth();
  } else if (n < 60) setTimeout(function () { initGSI(n + 1); }, 250);
}
function renderAuth() {
  var el = $('#auth');
  if (S.me) {
    el.innerHTML = '<span class="who"><b>' + esc(S.me.nama) + '</b><small>' + esc(S.me.peran_nama) + '</small></span><button class="btn ghost" id="pdn">Panduan</button> <button class="btn ghost" id="out">Keluar</button>';
    $('#pdn').onclick = function () { panduan(true); };
    $('#out').onclick = function () { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); clearSession(false); };
  } else {
    el.innerHTML = '<div id="gbtn"></div>';
    if (S.gsi) google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'medium', text: 'signin_with', locale: 'id' });
  }
  renderTabs();
}

/* ---------- tab ---------- */
function daftarTab() {
  if (!S.me) return [];
  var t = [['modul', 'Sistem Saya']];
  if (S.me.admin) {
    t.push(['dashboard', 'Dashboard'], ['pengguna', 'Pengguna'], ['unit', 'Unit'], ['pemetaan', 'Peran & Pemetaan']);
    if (S.me.adminUtama) t.push(['modulkelola', 'Daftar Modul'], ['penetapan', 'Penetapan Khusus']);
    t.push(['pratinjau', 'Pratinjau Akses'], ['log', 'Log']);
  }
  return t;
}
function renderTabs() {
  var t = daftarTab(), el = $('#tabs');
  el.style.display = t.length > 1 ? '' : 'none';
  el.innerHTML = t.map(function (x) { return '<button data-t="' + x[0] + '" class="' + (S.tab === x[0] ? 'on' : '') + '">' + esc(x[1]) + '</button>'; }).join('');
  $$('button', el).forEach(function (b) { b.onclick = function () { S.tab = b.getAttribute('data-t'); renderTabs(); render(); }; });
}
function skelTab(tab) { return UIS.skel({ modul: 'cards', dashboard: 'cards' }[tab] || 'table'); }
function tampilPemeliharaan(v) {
  var pesan = (S.maint && S.maint.pesan) || '';
  v.innerHTML = UIS.state('maint', { pesan: (pesan ? pesan + ' ' : '') + 'Admin Utama dapat masuk lewat tombol di kanan atas.', coba: true });
  UIS.bind(v, function () { cekStatus().then(render); });
}
async function cekStatus() {
  var st = await UIS.status(CFG.API_URL);
  S.maint = st.maintenance ? { pesan: st.pesan } : null;
  return st;
}
async function render() {
  var v = $('#view');
  UIS.banner(S.maint && S.me && S.me.adminUtama ? 'Mode pemeliharaan aktif: hanya Admin Utama yang dapat memakai sistem.' : '');
  if (S.maint && !(S.me && S.me.adminUtama)) { tampilPemeliharaan(v); return; }
  if (!S.me) {
    v.innerHTML = '<div class="card hero"><h2>' + esc(CFG.NAMA_APP || 'Portal Sistem Informasi') + '</h2><p class="muted">Masuk dengan akun Google Anda yang sudah didaftarkan admin unit untuk membuka sistem yang menjadi hak akses Anda.</p></div>';
    return;
  }
  var f = { modul: vModul, dashboard: vDashboard, pengguna: vPengguna, unit: vUnit, pemetaan: vPemetaan, modulkelola: vModulKelola, penetapan: vPenetapan, pratinjau: vPratinjau, log: vLog }[S.tab];
  var tab = S.tab;
  v.innerHTML = skelTab(tab);
  try { await f(v); }
  catch (e) {
    if (S.tab !== tab) return;                      // pengguna sudah pindah tab
    if (e.code === 'UNAUTH') return;                // sesi berakhir: clearSession sudah menampilkan layar masuk
    if (e.code === 'MAINTENANCE') { tampilPemeliharaan(v); return; }
    v.innerHTML = UIS.state(UIS.kindOf(e), { pesan: e.kind ? undefined : e.message, coba: true });
    UIS.bind(v, render);
  }
}

/* ---------- dialog ---------- */
function dialog(html) {
  var d = $('#dlg'); d.innerHTML = html;
  if (!d.open) d.showModal();
  var x = $('[data-tutup]', d); if (x) x.onclick = function () { d.close(); };
  return d;
}
function tutup() { var d = $('#dlg'); if (d.open) d.close(); }

/* ---------- util data ---------- */
async function muat(kunci, aksiNama) {
  if (!S.cache[kunci]) S.cache[kunci] = await api(aksiNama);
  return S.cache[kunci];
}
function lupa() { S.cache = {}; }
function opsi(arr, nilai, label, sel) { return arr.map(function (x) { return '<option value="' + esc(nilai(x)) + '"' + (String(nilai(x)) === String(sel) ? ' selected' : '') + '>' + esc(label(x)) + '</option>'; }).join(''); }
function parseCsv(teks) {
  var rows = [], row = [], cur = '', q = false, i, c;
  teks = String(teks).replace(/^\uFEFF/, '');
  for (i = 0; i < teks.length; i++) {
    c = teks[i];
    if (q) { if (c === '"') { if (teks[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === ';' || c === '\t') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && teks[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row);
  if (!rows.length) return [];
  var h = rows[0].map(function (x) { return x.trim().toLowerCase(); });
  return rows.slice(1).map(function (r) { var o = {}; h.forEach(function (k, j) { o[k] = (r[j] || '').trim(); }); return o; });
}
function laporImpor(r) {
  var t = 'Baru: ' + r.baru + ', diubah: ' + r.ubah + ', gagal: ' + r.gagal.length;
  var d = r.gagal.length ? '<ul>' + r.gagal.slice(0, 50).map(function (g) { return '<li>Baris ' + g.baris + ': ' + esc(g.pesan) + '</li>'; }).join('') + '</ul>' : '';
  return '<div class="pv"><b>' + esc(t) + '</b>' + d + '</div>';
}

/* ============ Sistem Saya ============ */
async function vModul(v) {
  var me = await api('me'); S.me = me; renderAuth();
  var h = '<div class="card"><h2>Sistem Saya</h2><p class="muted">Peran portal Anda: <b>' + esc(me.peran_nama) + '</b>' + (me.unit_ids.length ? ' · Unit: ' + esc(me.unit_ids.join(', ')) : '') + '</p>';
  if (!me.modul.length) h += '<p>Akun Anda belum memiliki akses ke sistem mana pun. Hubungi admin unit Anda.</p>';
  else h += '<div class="grid">' + me.modul.map(function (m) {
    return '<div class="mod"><b>' + esc(m.nama) + '</b><span><span class="badge">Peran: ' + esc(m.peran_modul) + '</span>' + (m.sumber === 'penetapan' ? ' <span class="badge off">penetapan khusus</span>' : '') + '</span>' +
      '<button class="btn" data-buka="' + esc(m.modul) + '"' + (m.url ? '' : ' disabled title="URL modul belum diatur"') + '>' + (m.url ? 'Buka' : 'URL belum diatur') + '</button></div>';
  }).join('') + '</div>';
  v.innerHTML = h + '</div>';
  $$('[data-buka]', v).forEach(function (b) { b.onclick = function () { bukaModul(b.getAttribute('data-buka'), b); }; });
}
async function bukaModul(id, btn) {
  btn.disabled = true;
  var r = await aksi(function () { return api('tokenModul', { modul: id }); });
  btn.disabled = false;
  if (!r) return;
  var u = r.url + (r.url.indexOf('#') >= 0 ? '&' : '#') + 'token=' + encodeURIComponent(r.token);
  window.location.href = u;
}

/* ============ Pengguna ============ */
async function vPengguna(v) {
  var res = await Promise.all([api('penggunaList'), muat('unit', 'unitList'), muat('peran', 'peranList')]);
  var pg = res[0].pengguna, unit = res[1].unit, peran = res[2].peran;
  var pn = {}; peran.forEach(function (p) { pn[p.peran_id] = p; });
  v.innerHTML = '<div class="card"><h2>Pengguna</h2><div class="bar"><input id="q" placeholder="Cari nama / email / unit" size="28">' +
    '<select id="fp"><option value="">Semua peran</option>' + opsi(peran, function (p) { return p.peran_id; }, function (p) { return p.nama; }) + '</select>' +
    '<select id="fs"><option value="">Semua status</option><option value="1">Aktif</option><option value="0">Nonaktif</option></select>' +
    '<button class="btn" id="tbh">+ Tambah pengguna</button><button class="btn ghost" id="imp">Impor CSV</button><span class="muted" id="cnt"></span></div>' +
    '<div class="scroll"><table><thead><tr><th>Email</th><th>Nama</th><th>Peran</th><th>Unit</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody id="tb"></tbody></table></div></div>';
  function gambar() {
    var q = $('#q').value.toLowerCase(), fp = $('#fp').value, fs = $('#fs').value;
    var rows = pg.filter(function (p) {
      return (!q || (p.email + ' ' + p.nama + ' ' + p.unit_id).toLowerCase().indexOf(q) >= 0) && (!fp || p.peran_id === fp) && (!fs || (fs === '1') === p.aktif);
    });
    $('#cnt').textContent = rows.length + ' dari ' + pg.length;
    $('#tb').innerHTML = rows.map(function (p) {
      return '<tr><td>' + esc(p.email) + '</td><td>' + esc(p.nama) + '</td><td>' + esc((pn[p.peran_id] || {}).nama || p.peran_id) + '</td><td>' + esc(p.unit_id) + '</td><td><span class="badge ' + (p.aktif ? 'ok' : 'bad') + '">' + (p.aktif ? 'aktif' : 'nonaktif') + '</span></td><td>' +
        esc(p.login_terakhir ? p.login_terakhir.slice(0, 16).replace('T', ' ') : '–') + '</td><td><button class="btn ghost sm" data-ubah="' + esc(p.email) + '">Ubah</button></td></tr>';
    }).join('') || '<tr><td colspan="7" class="muted">Tidak ada pengguna.</td></tr>';
    $$('[data-ubah]', v).forEach(function (b) { b.onclick = function () { formPengguna(pg.filter(function (p) { return p.email === b.getAttribute('data-ubah'); })[0], unit, peran); }; });
  }
  ['q', 'fp', 'fs'].forEach(function (i) { $('#' + i).oninput = gambar; });
  $('#tbh').onclick = function () { formPengguna(null, unit, peran); };
  $('#imp').onclick = function () { formImporPengguna(); };
  gambar();
}
function formPengguna(p, unit, peran) {
  var baru = !p, utama = S.me.adminUtama;
  var boleh = peran.filter(function (x) { return utama || x.tingkat !== 'UTAMA'; }).sort(function (a, b) { return TINGKAT_URUT.indexOf(a.tingkat) - TINGKAT_URUT.indexOf(b.tingkat); });
  var d = dialog('<h2>' + (baru ? 'Tambah pengguna' : 'Ubah pengguna') + '</h2>' +
    '<label class="f">Email Google</label><input id="fe" type="email" style="width:100%" value="' + esc(p ? p.email : '') + '"' + (baru ? '' : ' disabled') + '>' +
    '<label class="f">Nama</label><input id="fn" style="width:100%" value="' + esc(p ? p.nama : '') + '">' +
    '<label class="f">Peran portal</label><select id="fr" style="width:100%">' + boleh.map(function (x) { return '<option value="' + esc(x.peran_id) + '"' + (p && p.peran_id === x.peran_id ? ' selected' : '') + '>' + esc(TINGKAT_NAMA[x.tingkat] + ' — ' + x.nama) + '</option>'; }).join('') + '</select>' +
    '<label class="f">Unit <small class="muted">(boleh lebih dari satu)</small></label><div id="fu" class="scroll" style="max-height:170px;padding:6px"></div>' +
    '<label class="f"><input type="checkbox" id="fa"' + (!p || p.aktif ? ' checked' : '') + '> Akun aktif</label>' +
    '<div class="bar" style="margin-top:12px"><button class="btn" id="sim">Simpan</button><button class="btn ghost" id="pvb">Pratinjau akses</button><button class="btn ghost" data-tutup>Batal</button></div><div id="pv"></div>');
  var pilih = p ? p.unit_id.split(',').filter(Boolean) : [];
  function unitBox() {
    var pr = peran.filter(function (x) { return x.peran_id === $('#fr').value; })[0];
    var el = $('#fu');
    if (!pr || pr.tingkat === 'UTAMA') { el.innerHTML = '<span class="muted">Admin utama tidak terikat unit.</span>'; return; }
    var us = unit.filter(function (u) { return u.tingkat === pr.tingkat && u.aktif; });
    el.innerHTML = us.map(function (u) { return '<label style="display:block"><input type="checkbox" value="' + esc(u.unit_id) + '"' + (pilih.indexOf(u.unit_id) >= 0 ? ' checked' : '') + '> ' + esc(u.unit_id) + ' — ' + esc(u.nama) + '</label>'; }).join('') || '<span class="muted">Belum ada unit tingkat ' + esc(TINGKAT_NAMA[pr.tingkat]) + ' dalam lingkup Anda.</span>';
    $$('input', el).forEach(function (c) { c.onchange = function () { pilih = $$('input:checked', el).map(function (x) { return x.value; }); }; });
    pilih = $$('input:checked', el).map(function (x) { return x.value; });
  }
  $('#fr').onchange = function () { pilih = []; unitBox(); };
  unitBox();
  function data() { return { email: $('#fe').value.trim(), nama: $('#fn').value.trim(), peran_id: $('#fr').value, unit_id: pilih.join(','), aktif: $('#fa').checked }; }
  $('#sim').onclick = async function () {
    var r = await aksi(function () { return api('penggunaSave', data()); });
    if (r) { tutup(); lupa(); toast('Pengguna disimpan.'); render(); }
  };
  $('#pvb').onclick = async function () {
    var x = data(), r = await aksi(function () { return api('previewAkses', { peran_id: x.peran_id, unit_id: x.unit_id }); });
    if (r) $('#pv').innerHTML = tabelAkses(r.akses);
  };
}
function tabelAkses(akses) {
  return '<div class="pv"><table><thead><tr><th>Sistem</th><th>Peran di sistem</th><th>Lingkup data</th></tr></thead><tbody>' + akses.map(function (a) {
    var l = a.lingkup, ls = [l.prodi_id && 'Prodi: ' + l.prodi_id, l.jurusan_id && 'Jurusan: ' + l.jurusan_id, l.fakultas_id && 'Fakultas: ' + l.fakultas_id].filter(Boolean).join(' · ');
    return '<tr><td>' + esc(a.nama) + '</td><td>' + (a.peran_modul ? '<span class="badge">' + esc(a.peran_modul) + '</span>' + (a.sumber === 'penetapan' ? ' <span class="badge off">khusus</span>' : '') : '<span class="badge off">tanpa akses</span>') + '</td><td>' +
      (a.peran_modul ? esc(ls || 'Sesuai peran (tanpa batas unit)') : '<span class="muted">' + esc(a.alasan) + '</span>') + '</td></tr>';
  }).join('') + '</tbody></table></div>';
}
function formImporPengguna() {
  var d = dialog('<h2>Impor pengguna (CSV)</h2><p class="muted">Kolom: <code>email,nama,peran_id,unit_id</code> (baris pertama = judul). Beberapa unit dipisah titik koma di dalam tanda kutip, mis. <code>"P01;P02"</code>. Maksimal 500 baris.</p><textarea id="csv" placeholder="email,nama,peran_id,unit_id&#10;dosen1@ulm.ac.id,Dosen Satu,PRODI_DOSEN,P01"></textarea>' +
    '<div class="bar"><input type="file" id="fl" accept=".csv,text/csv,text/plain"><button class="btn" id="go">Impor</button><button class="btn ghost" data-tutup>Tutup</button></div><div id="hs"></div>');
  $('#fl').onchange = function () { var f = this.files[0]; if (f) { var r = new FileReader(); r.onload = function () { $('#csv').value = r.result; }; r.readAsText(f); } };
  $('#go').onclick = async function () {
    var rows = parseCsv($('#csv').value).map(function (r) { r.unit_id = String(r.unit_id || '').replace(/;/g, ','); return r; });
    if (!rows.length) return toast('Tidak ada data.', true);
    var r = await aksi(function () { return api('penggunaImpor', { rows: rows }); });
    if (r) { $('#hs').innerHTML = laporImpor(r); lupa(); }
  };
  d.addEventListener('close', function () { if (S.tab === 'pengguna') render(); }, { once: true });
}

/* ============ Unit ============ */
async function vUnit(v) {
  var unit = (await muat('unit', 'unitList')).unit, utama = S.me.adminUtama;
  var anak = {}; unit.forEach(function (u) { (anak[u.induk_id] = anak[u.induk_id] || []).push(u); });
  var ids = {}; unit.forEach(function (u) { ids[u.unit_id] = 1; });
  var akar = unit.filter(function (u) { return !u.induk_id || !ids[u.induk_id]; });
  function pohon(u, dalam) {
    return '<div class="n" style="margin-left:' + dalam * 20 + 'px"><span class="t">' + esc(TINGKAT_NAMA[u.tingkat]) + '</span><b>' + esc(u.unit_id) + '</b> — ' + esc(u.nama) + (u.aktif ? '' : ' <span class="badge off">nonaktif</span>') +
      (utama ? ' <button class="btn ghost sm" data-u="' + esc(u.unit_id) + '">Ubah</button>' : '') + '</div>' + (anak[u.unit_id] || []).map(function (c) { return pohon(c, dalam + 1); }).join('');
  }
  v.innerHTML = '<div class="card"><h2>Unit</h2>' + (utama ? '<div class="bar"><button class="btn" id="tbh">+ Tambah unit</button><button class="btn ghost" id="imp">Impor CSV</button></div>' : '<p class="muted">Anda melihat unit dalam lingkup Anda. Penambahan unit dilakukan admin utama.</p>') +
    '<div class="tree">' + (akar.map(function (u) { return pohon(u, 0); }).join('') || '<span class="muted">Belum ada unit.</span>') + '</div></div>';
  if (!utama) return;
  $('#tbh').onclick = function () { formUnit(null, unit); };
  $('#imp').onclick = function () { formImporUnit(); };
  $$('[data-u]', v).forEach(function (b) { b.onclick = function () { formUnit(unit.filter(function (u) { return u.unit_id === b.getAttribute('data-u'); })[0], unit); }; });
}
function formUnit(u, unit) {
  var baru = !u;
  var d = dialog('<h2>' + (baru ? 'Tambah unit' : 'Ubah unit') + '</h2><div class="row2"><div><label class="f">ID unit</label><input id="ui" style="width:100%" value="' + esc(u ? u.unit_id : '') + '"' + (baru ? '' : ' disabled') + '></div>' +
    '<div><label class="f">Tingkat</label><select id="ut" style="width:100%">' + ['UNIV', 'LEMBAGA', 'FAK', 'JUR', 'PRODI'].map(function (t) { return '<option value="' + t + '"' + (u && u.tingkat === t ? ' selected' : '') + '>' + TINGKAT_NAMA[t] + '</option>'; }).join('') + '</select></div></div>' +
    '<label class="f">Nama</label><input id="un" style="width:100%" value="' + esc(u ? u.nama : '') + '"><label class="f">Induk</label><select id="uk" style="width:100%"></select>' +
    '<label class="f"><input type="checkbox" id="ua"' + (!u || u.aktif ? ' checked' : '') + '> Unit aktif</label>' +
    '<div class="bar" style="margin-top:12px"><button class="btn" id="sim">Simpan</button>' + (baru ? '' : '<button class="btn danger" id="hps">Hapus</button>') + '<button class="btn ghost" data-tutup>Batal</button></div>');
  var INDUK = { UNIV: '', LEMBAGA: 'UNIV', FAK: 'UNIV', JUR: 'FAK', PRODI: 'JUR' };
  function induk() {
    var t = INDUK[$('#ut').value], el = $('#uk');
    el.disabled = !t;
    el.innerHTML = t ? opsi(unit.filter(function (x) { return x.tingkat === t; }), function (x) { return x.unit_id; }, function (x) { return x.unit_id + ' — ' + x.nama; }, u ? u.induk_id : '') : '<option value="">(tidak ada)</option>';
  }
  $('#ut').onchange = induk; induk();
  $('#sim').onclick = async function () {
    var r = await aksi(function () { return api('unitSave', { unit_id: $('#ui').value.trim(), tingkat: $('#ut').value, nama: $('#un').value.trim(), induk_id: $('#uk').value, aktif: $('#ua').checked }); });
    if (r) { tutup(); lupa(); toast('Unit disimpan.'); render(); }
  };
  if (!baru) $('#hps').onclick = async function () {
    if (!confirm('Hapus unit ' + u.unit_id + '?')) return;
    var r = await aksi(function () { return api('unitHapus', { unit_id: u.unit_id }); });
    if (r) { tutup(); lupa(); toast('Unit dihapus.'); render(); }
  };
}
function formImporUnit() {
  var d = dialog('<h2>Impor unit (CSV)</h2><p class="muted">Kolom: <code>unit_id,tingkat,nama,induk_id</code>. Tingkat: UNIV, LEMBAGA, FAK, JUR, PRODI. Urutan baris bebas (induk diproses lebih dulu). ID unit prodi/jurusan/fakultas sebaiknya sama dengan ID yang dipakai di sistem AMI.</p><textarea id="csv" placeholder="unit_id,tingkat,nama,induk_id&#10;F01,FAK,Fakultas Perikanan,UNIV&#10;J01,JUR,Jurusan Sosial Ekonomi,F01&#10;P01,PRODI,S-1 Sosial Ekonomi Perikanan,J01"></textarea>' +
    '<div class="bar"><input type="file" id="fl" accept=".csv,text/csv,text/plain"><button class="btn" id="go">Impor</button><button class="btn ghost" data-tutup>Tutup</button></div><div id="hs"></div>');
  $('#fl').onchange = function () { var f = this.files[0]; if (f) { var r = new FileReader(); r.onload = function () { $('#csv').value = r.result; }; r.readAsText(f); } };
  $('#go').onclick = async function () {
    var rows = parseCsv($('#csv').value);
    if (!rows.length) return toast('Tidak ada data.', true);
    var r = await aksi(function () { return api('unitImpor', { rows: rows }); });
    if (r) { $('#hs').innerHTML = laporImpor(r); lupa(); }
  };
  d.addEventListener('close', function () { if (S.tab === 'unit') render(); }, { once: true });
}

/* ============ Peran & Pemetaan ============ */
async function vPemetaan(v) {
  var res = await Promise.all([api('peranList'), api('pemetaanList'), api('modulList')]);
  var peran = res[0].peran.sort(function (a, b) { return TINGKAT_URUT.indexOf(a.tingkat) - TINGKAT_URUT.indexOf(b.tingkat); }), pm = res[1].pemetaan, mod = res[2].modul.filter(function (m) { return m.aktif; });
  var utama = S.me.adminUtama, map = {};
  pm.forEach(function (x) { map[x.peran_id + '|' + x.modul] = x.peran_modul; });
  var h = '<div class="card"><h2>Peran portal & pemetaan ke peran sistem</h2><p class="muted">' + (utama ? 'Ubah pilihan untuk memetakan peran portal ke peran di setiap sistem; perubahan berlaku pada token berikutnya yang diterbitkan.' : 'Hanya admin utama yang dapat mengubah pemetaan.') + '</p>' +
    (utama ? '<div class="bar"><button class="btn" id="tbh">+ Peran portal baru</button></div>' : '') +
    '<div class="scroll"><table><thead><tr><th>Tingkat</th><th>Peran portal</th><th>Pengguna</th>' + mod.map(function (m) { return '<th>' + esc(m.nama) + '</th>'; }).join('') + '</tr></thead><tbody>';
  peran.forEach(function (p) {
    h += '<tr><td>' + esc(TINGKAT_NAMA[p.tingkat]) + '</td><td><b>' + esc(p.nama) + '</b>' + (p.admin ? ' <span class="badge">admin unit</span>' : '') + '<br><small class="muted">' + esc(p.peran_id) + '</small></td><td>' + p.jumlah + '</td>';
    mod.forEach(function (m) {
      var val = map[p.peran_id + '|' + m.modul] || '', valid = m.peran_valid ? m.peran_valid.split(',') : [];
      if (val && valid.indexOf(val) < 0) valid = valid.concat(val);
      h += '<td>' + (utama ? '<select data-p="' + esc(p.peran_id) + '" data-m="' + esc(m.modul) + '"><option value="">(tanpa akses)</option>' + valid.map(function (x) { return '<option' + (x === val ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' : (val ? '<span class="badge">' + esc(val) + '</span>' : '<span class="badge off">tanpa akses</span>')) + '</td>';
    });
    h += '</tr>';
  });
  v.innerHTML = h + '</tbody></table></div></div>';
  $$('select[data-p]', v).forEach(function (s) {
    s.onchange = async function () {
      var r = await aksi(function () { return api('pemetaanSave', { peran_id: s.getAttribute('data-p'), modul: s.getAttribute('data-m'), peran_modul: s.value }); });
      if (r) toast('Pemetaan disimpan.'); else render();
    };
  });
  if (utama) $('#tbh').onclick = function () {
    dialog('<h2>Peran portal baru</h2><label class="f">ID peran (huruf besar, angka, _)</label><input id="pi" style="width:100%" placeholder="PRODI_GPM"><label class="f">Nama</label><input id="pn" style="width:100%">' +
      '<label class="f">Tingkat</label><select id="pt" style="width:100%">' + ['UNIV', 'LEMBAGA', 'FAK', 'JUR', 'PRODI'].map(function (t) { return '<option value="' + t + '">' + TINGKAT_NAMA[t] + '</option>'; }).join('') + '</select>' +
      '<label class="f"><input type="checkbox" id="pa"> Admin unit (dapat mengelola pengguna di unitnya)</label><div class="bar" style="margin-top:12px"><button class="btn" id="sim">Simpan</button><button class="btn ghost" data-tutup>Batal</button></div>');
    $('#sim').onclick = async function () {
      var r = await aksi(function () { return api('peranSave', { peran_id: $('#pi').value.trim(), nama: $('#pn').value.trim(), tingkat: $('#pt').value, admin: $('#pa').checked }); });
      if (r) { tutup(); lupa(); toast('Peran disimpan.'); render(); }
    };
  };
}

/* ============ Daftar Modul ============ */
async function vModulKelola(v) {
  var mod = (await api('modulList')).modul;
  v.innerHTML = '<div class="card"><h2>Daftar modul (sistem)</h2><div class="bar"><button class="btn" id="tbh">+ Tambah modul</button></div><div class="scroll"><table><thead><tr><th>ID</th><th>Nama</th><th>URL</th><th>Audience token</th><th>Peran valid</th><th>Status</th><th></th></tr></thead><tbody>' +
    mod.map(function (m) { return '<tr><td>' + esc(m.modul) + '</td><td>' + esc(m.nama) + '</td><td>' + esc(m.url || '–') + '</td><td>' + esc(m.aud) + '</td><td style="max-width:260px">' + esc(m.peran_valid || '(bebas)') + '</td><td><span class="badge ' + (m.aktif ? 'ok' : 'bad') + '">' + (m.aktif ? 'aktif' : 'nonaktif') + '</span></td><td><button class="btn ghost sm" data-m="' + esc(m.modul) + '">Ubah</button></td></tr>'; }).join('') +
    '</tbody></table></div><p class="muted">Kunci token memakai Script Property <code>MAUTH_SECRET_&lt;ID&gt;</code> bila ada, jika tidak <code>MAUTH_SECRET</code>. Modul harus memakai kunci dan audience yang sama.</p></div>';
  function form(m) {
    dialog('<h2>' + (m ? 'Ubah modul' : 'Tambah modul') + '</h2><div class="row2"><div><label class="f">ID (huruf kecil)</label><input id="mi" style="width:100%" value="' + esc(m ? m.modul : '') + '"' + (m ? ' disabled' : '') + '></div><div><label class="f">Audience token</label><input id="ma" style="width:100%" value="' + esc(m ? m.aud : '') + '" placeholder="sama dengan ID"></div></div>' +
      '<label class="f">Nama</label><input id="mn" style="width:100%" value="' + esc(m ? m.nama : '') + '"><label class="f">URL sistem</label><input id="mu" style="width:100%" value="' + esc(m ? m.url : '') + '" placeholder="https://…">' +
      '<label class="f">Peran valid di sistem (pisahkan koma; kosong = bebas)</label><textarea id="mp" style="min-height:60px">' + esc(m ? m.peran_valid : '') + '</textarea>' +
      '<label class="f"><input type="checkbox" id="mk"' + (!m || m.aktif ? ' checked' : '') + '> Modul aktif</label><div class="bar" style="margin-top:12px"><button class="btn" id="sim">Simpan</button><button class="btn ghost" data-tutup>Batal</button></div>');
    $('#sim').onclick = async function () {
      var r = await aksi(function () { return api('modulSave', { modul: $('#mi').value.trim(), nama: $('#mn').value.trim(), url: $('#mu').value.trim(), aud: $('#ma').value.trim(), peran_valid: $('#mp').value.trim(), aktif: $('#mk').checked }); });
      if (r) { tutup(); lupa(); toast('Modul disimpan.'); render(); }
    };
  }
  $('#tbh').onclick = function () { form(null); };
  $$('[data-m]', v).forEach(function (b) { b.onclick = function () { form(mod.filter(function (m) { return m.modul === b.getAttribute('data-m'); })[0]); }; });
}

/* ============ Penetapan Khusus ============ */
async function vPenetapan(v) {
  var res = await Promise.all([api('penetapanList'), api('modulList'), api('penggunaList'), muat('unit', 'unitList')]);
  var pt = res[0].penetapan, mod = res[1].modul, pg = res[2].pengguna, unitAll = res[3].unit || [];
  v.innerHTML = '<div class="card"><h2>Penetapan khusus per pengguna</h2><p class="muted">Menimpa pemetaan peran untuk satu pengguna di satu sistem (mis. dosen yang bertugas sebagai auditor). Peran kosong = memblokir akses.</p><div class="bar"><button class="btn" id="tbh">+ Tambah penetapan</button></div>' +
    '<div class="scroll"><table><thead><tr><th>Email</th><th>Sistem</th><th>Peran di sistem</th><th>Lingkup (prodi / jurusan / fakultas)</th><th>Status</th><th></th></tr></thead><tbody>' +
    (pt.map(function (p) { return '<tr><td>' + esc(p.email) + '</td><td>' + esc(p.modul) + '</td><td>' + (p.peran_modul ? '<span class="badge">' + esc(p.peran_modul) + '</span>' : '<span class="badge bad">blokir</span>') + '</td><td>' + esc([p.lingkup_prodi, p.lingkup_jurusan, p.lingkup_fakultas].join(' / ') || '–') + '</td><td>' + (p.aktif ? 'aktif' : 'nonaktif') + '</td><td><button class="btn ghost sm" data-e="' + esc(p.email) + '" data-m="' + esc(p.modul) + '">Ubah</button> <button class="btn danger sm" data-h="' + esc(p.email) + '" data-m="' + esc(p.modul) + '">Hapus</button></td></tr>'; }).join('') || '<tr><td colspan="6" class="muted">Belum ada penetapan khusus.</td></tr>') + '</tbody></table></div></div>';
  /* v1.1: dropdown pilihan ganda untuk lingkup data (prodi / jurusan / fakultas), diisi dari daftar unit */
  function msel(id, judul, tingkat, nilai) {
    var pilih = String(nilai || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var daftar = unitAll.filter(function (u) { return u.tingkat === tingkat; });
    pilih.forEach(function (x) { if (!daftar.some(function (u) { return u.unit_id === x; })) daftar.push({ unit_id: x, nama: '(tidak ada di daftar unit)' }); });
    return '<details class="ms" id="' + id + '" data-j="' + esc(judul) + '"><summary>' + esc(judul) + '</summary><div class="msl">' +
      (daftar.map(function (u) { return '<label><input type="checkbox" value="' + esc(u.unit_id) + '"' + (pilih.indexOf(u.unit_id) >= 0 ? ' checked' : '') + '> ' + esc(u.nama) + ' <small class="muted">' + esc(u.unit_id) + '</small></label>'; }).join('') || '<span class="muted">Belum ada unit.</span>') + '</div></details>';
  }
  function mselVal(id) { return Array.prototype.map.call(document.querySelectorAll('#' + id + ' input:checked'), function (x) { return x.value; }).join(','); }
  function mselRingkas(id) {
    var d = document.getElementById(id), n = d.querySelectorAll('input:checked'), j = d.getAttribute('data-j');
    d.querySelector('summary').textContent = n.length ? j + ': ' + Array.prototype.map.call(n, function (x) { return x.value; }).join(', ') : j + ' (semua / ikut unit pengguna)';
  }
  function form(p) {
    dialog('<h2>' + (p ? 'Ubah penetapan' : 'Tambah penetapan') + '</h2><label class="f">Pengguna</label><select id="te" style="width:100%"' + (p ? ' disabled' : '') + '>' + opsi(pg, function (x) { return x.email; }, function (x) { return x.nama + ' <' + x.email + '>'; }, p ? p.email : '') + '</select>' +
      '<div class="row2"><div><label class="f">Sistem</label><select id="tm" style="width:100%"' + (p ? ' disabled' : '') + '>' + opsi(mod, function (x) { return x.modul; }, function (x) { return x.nama; }, p ? p.modul : '') + '</select></div><div><label class="f">Peran di sistem</label><div id="tpw"></div></div></div>' +
      '<label class="f">Lingkup data (opsional; kosong = ikut unit pengguna)</label><div class="row2"><div>' + msel('l1', 'Prodi', 'PRODI', p ? p.lingkup_prodi : '') + '</div><div>' + msel('l2', 'Jurusan', 'JUR', p ? p.lingkup_jurusan : '') + '</div></div><div style="margin-top:8px">' + msel('l3', 'Fakultas', 'FAK', p ? p.lingkup_fakultas : '') + '</div>' +
      '<label class="f"><input type="checkbox" id="tk"' + (!p || p.aktif ? ' checked' : '') + '> Aktif</label><div class="bar" style="margin-top:12px"><button class="btn" id="sim">Simpan</button><button class="btn ghost" data-tutup>Batal</button></div>');
    /* v1.1: peran berupa dropdown sesuai daftar "Peran valid" sistem yang dipilih; bila daftar kosong (bebas) tetap kotak teks */
    function isiPeran() {
      var m = mod.filter(function (x) { return x.modul === $('#tm').value; })[0] || {}, valid = m.peran_valid ? m.peran_valid.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [];
      var cur = ($('#tp') ? $('#tp').value : (p && p.modul === $('#tm').value ? p.peran_modul : '')) || '';
      if (!valid.length) { $('#tpw').innerHTML = '<input id="tp" style="width:100%" placeholder="kosong = blokir" value="' + esc(cur) + '">'; return; }
      if (cur && valid.indexOf(cur) < 0) valid.push(cur);
      $('#tpw').innerHTML = '<select id="tp" style="width:100%"><option value="">(blokir: tanpa akses)</option>' + valid.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    }
    ['l1', 'l2', 'l3'].forEach(function (id) { mselRingkas(id); document.getElementById(id).addEventListener('change', function () { mselRingkas(id); }); });
    isiPeran();
    $('#tm').onchange = function () { var t = $('#tp'); if (t) t.value = ''; isiPeran(); };
    $('#sim').onclick = async function () {
      var r = await aksi(function () { return api('penetapanSave', { email: $('#te').value, modul: $('#tm').value, peran_modul: $('#tp').value.trim(), lingkup_prodi: mselVal('l1'), lingkup_jurusan: mselVal('l2'), lingkup_fakultas: mselVal('l3'), aktif: $('#tk').checked }); });
      if (r) { tutup(); toast('Penetapan disimpan.'); render(); }
    };
  }
  $('#tbh').onclick = function () { form(null); };
  $$('[data-e]', v).forEach(function (b) { b.onclick = function () { form(pt.filter(function (p) { return p.email === b.getAttribute('data-e') && p.modul === b.getAttribute('data-m'); })[0]); }; });
  $$('[data-h]', v).forEach(function (b) { b.onclick = async function () {
    if (!confirm('Hapus penetapan ini?')) return;
    var r = await aksi(function () { return api('penetapanHapus', { email: b.getAttribute('data-h'), modul: b.getAttribute('data-m') }); });
    if (r) { toast('Dihapus.'); render(); }
  }; });
}

/* ============ Pratinjau Akses ============ */
async function vPratinjau(v) {
  var res = await Promise.all([api('penggunaList'), muat('unit', 'unitList'), muat('peran', 'peranList')]);
  var pg = res[0].pengguna, unit = res[1].unit, peran = res[2].peran.filter(function (p) { return S.me.adminUtama || p.tingkat !== 'UTAMA'; });
  v.innerHTML = '<div class="card"><h2>Pratinjau akses</h2><p class="muted">Lihat peran dan lingkup data yang akan diterima di setiap sistem — untuk pengguna nyata atau andaikan (peran + unit).</p>' +
    '<h3>Pengguna terdaftar</h3><div class="bar"><select id="pe" style="min-width:260px">' + opsi(pg, function (x) { return x.email; }, function (x) { return x.nama + ' <' + x.email + '>'; }) + '</select><button class="btn" id="pa">Tampilkan</button></div>' +
    '<h3>Andaikan</h3><div class="bar"><select id="pr">' + opsi(peran, function (x) { return x.peran_id; }, function (x) { return TINGKAT_NAMA[x.tingkat] + ' — ' + x.nama; }) + '</select><select id="pu" multiple size="4"></select><button class="btn" id="pb">Tampilkan</button></div><div id="hs"></div></div>';
  function isiUnit() {
    var pr = peran.filter(function (x) { return x.peran_id === $('#pr').value; })[0];
    $('#pu').innerHTML = pr ? opsi(unit.filter(function (u) { return u.tingkat === pr.tingkat; }), function (u) { return u.unit_id; }, function (u) { return u.unit_id + ' — ' + u.nama; }) : '';
  }
  $('#pr').onchange = isiUnit; isiUnit();
  $('#pa').onclick = async function () {
    var r = await aksi(function () { return api('previewAkses', { email: $('#pe').value }); });
    if (r) $('#hs').innerHTML = '<h3>' + esc(r.email) + '</h3>' + tabelAkses(r.akses);
  };
  $('#pb').onclick = async function () {
    var us = Array.prototype.slice.call($('#pu').selectedOptions).map(function (o) { return o.value; }).join(',');
    var r = await aksi(function () { return api('previewAkses', { peran_id: $('#pr').value, unit_id: us }); });
    if (r) $('#hs').innerHTML = '<h3>' + esc($('#pr').selectedOptions[0].textContent) + (us ? ' · ' + esc(us) : '') + '</h3>' + tabelAkses(r.akses);
  };
}

/* ============ Log ============ */
async function vLog(v) {
  v.innerHTML = '<div class="card"><h2>Log aktivitas</h2><div class="bar"><select id="la"><option value="">Semua aksi</option><option value="pengguna">Pengguna</option><option value="unit">Unit</option><option value="peran">Peran</option><option value="pemetaan">Pemetaan</option><option value="penetapan">Penetapan</option><option value="modul">Modul</option><option value="token">Token modul</option></select><button class="btn ghost" id="mu">Muat ulang</button></div><div class="scroll"><table><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Sasaran</th><th>Rincian</th></tr></thead><tbody id="tb"></tbody></table></div></div>';
  async function muatLog() {
    var r;
    try { r = await api('logList', { limit: 300, aksi: $('#la').value }); }
    catch (e) { if (e.code === 'UNAUTH') return; if (e.code === 'MAINTENANCE') { tampilPemeliharaan(v); return; } v.innerHTML = UIS.state(UIS.kindOf(e), { pesan: e.kind ? undefined : e.message, coba: true }); UIS.bind(v, render); return; }
    $('#tb').innerHTML = r.log.map(function (l) { return '<tr><td>' + esc(l.waktu.slice(0, 19).replace('T', ' ')) + '</td><td>' + esc(l.aktor) + '</td><td>' + esc(l.aksi) + '</td><td>' + esc(l.sasaran) + '</td><td>' + esc(l.rincian) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="muted">Belum ada catatan.</td></tr>';
  }
  $('#la').onchange = muatLog; $('#mu').onclick = muatLog; await muatLog();
}

/* ============ Dashboard (admin) & pemeliharaan ============ */
async function vDashboard(v) {
  var utama = S.me.adminUtama;
  var res = await Promise.all([api('penggunaList'), api('unitList'), utama ? api('modulList') : null, utama ? api('logList', { limit: 8 }).catch(function () { return null; }) : null, utama ? UIS.status(CFG.API_URL) : null]);
  var pg = res[0].pengguna, un = res[1].unit, mod = res[2] ? res[2].modul : null, lg = res[3] ? res[3].log : null, st = res[4];
  var aktif = pg.filter(function (x) { return x.aktif; }).length, per = {};
  un.forEach(function (u) { if (u.aktif) per[u.tingkat] = (per[u.tingkat] || 0) + 1; });
  function k(angka, label) { return '<div class="mod"><b style="font-size:26px">' + esc(angka) + '</b><span class="muted">' + esc(label) + '</span></div>'; }
  var h = '<div class="card"><h2>Dashboard</h2><p class="muted">Ringkasan data dalam lingkup Anda.</p><div class="grid">' +
    k(pg.length, 'Pengguna terdaftar') + k(aktif, 'Pengguna aktif') + k(pg.length - aktif, 'Pengguna nonaktif') +
    TINGKAT_URUT.filter(function (t) { return per[t]; }).map(function (t) { return k(per[t], 'Unit ' + TINGKAT_NAMA[t]); }).join('') +
    (mod ? k(mod.filter(function (m) { return m.aktif; }).length + ' / ' + mod.length, 'Sistem aktif') : '') + '</div></div>';
  if (utama) {
    h += '<div class="card" style="margin-top:14px"><h2>Mode pemeliharaan</h2><p class="muted">Saat aktif, semua pengguna selain Admin Utama melihat halaman pemeliharaan dan tidak dapat membuka sistem lain dari portal.</p>' +
      '<label class="f"><input type="checkbox" id="mmA"' + (st && st.maintenance ? ' checked' : '') + '> Aktifkan mode pemeliharaan</label>' +
      '<label class="f">Pesan untuk pengguna (opsional)</label><input id="mmP" style="width:100%" maxlength="300" placeholder="mis. Pemeliharaan sampai pukul 14.00 WITA" value="' + esc(st ? st.pesan : '') + '">' +
      '<div class="bar" style="margin-top:10px"><button class="btn" id="mmS">Simpan</button></div></div>';
    if (lg) h += '<div class="card" style="margin-top:14px"><h2>Aktivitas terakhir</h2><table><thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Sasaran</th></tr></thead><tbody>' + lg.map(function (l) { return '<tr><td>' + esc(String(l.waktu).slice(0, 19).replace('T', ' ')) + '</td><td>' + esc(l.aktor) + '</td><td>' + esc(l.aksi) + '</td><td>' + esc(l.sasaran || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  v.innerHTML = h;
  if (utama) $('#mmS').onclick = async function () {
    var aktifBaru = $('#mmA').checked;
    if (aktifBaru && !confirm('Aktifkan mode pemeliharaan? Semua pengguna selain Admin Utama akan ditolak sampai dimatikan.')) return;
    var r = await aksi(function () { return api('maintSave', { aktif: aktifBaru, pesan: $('#mmP').value.trim() }); });
    if (r) { S.maint = r.maintenance ? { pesan: r.pesan } : null; toast(r.maintenance ? 'Mode pemeliharaan DIAKTIFKAN.' : 'Mode pemeliharaan dimatikan.'); UIS.banner(r.maintenance ? 'Mode pemeliharaan aktif: hanya Admin Utama yang dapat memakai sistem.' : ''); }
  };
}
function panduan(paksa) {
  if (!S.me) return;
  var l = ['Buka tab <b>Sistem Saya</b> untuk melihat sistem yang boleh Anda pakai, lalu klik <b>Buka</b>. Anda tidak perlu masuk lagi di setiap sistem.'];
  if (S.me.admin) l.push('Tab <b>Dashboard</b> merangkum jumlah pengguna dan unit dalam lingkup Anda.', 'Daftarkan orang di tab <b>Pengguna</b> (email Google mereka, peran, dan unit), setelah unit dibuat di tab <b>Unit</b>.', 'Periksa hasil akhir hak akses seseorang di tab <b>Pratinjau Akses</b>.');
  if (S.me.adminUtama) l.push('Atur peran dan pemetaannya ke sistem di <b>Peran & Pemetaan</b>; pengecualian per orang di <b>Penetapan Khusus</b>; mode pemeliharaan ada di <b>Dashboard</b>.');
  l.push('Selesai? Klik <b>Keluar</b> di kanan atas. Tombol <b>Panduan</b> membuka petunjuk ini lagi.');
  UIS.onboarding('mauth_' + S.me.email, 'Selamat datang, ' + S.me.nama, l, paksa);
}

/* ---------- mulai ---------- */
async function init() {
  $('#appName').textContent = CFG.NAMA_APP || 'Portal Sistem Informasi';
  UIS.splashShow(CFG.NAMA_APP || 'Portal Sistem Informasi', 'Menyiapkan portal…');
  UIS.jagaGalat('#view');
  var st = await cekStatus();
  if (S.token && !S.maint) { try { S.me = await api('me', {}, { silent: true }); } catch (e) { /* token kedaluwarsa atau pemeliharaan */ } }
  else if (S.token && S.maint) { try { S.me = await api('me', {}, { silent: true }); } catch (e) { /* bukan Admin Utama */ } }
  renderAuth(); await render();
  UIS.splashHide();
  initGSI(0);
  if (S.me && !(S.maint && !S.me.adminUtama)) panduan(false);
}
init();
