/* ui_status_v1.0.js — komponen status tampilan bersama (portal & AMI):
   splash, spinner, skeleton, halaman galat (offline/timeout/jaringan/500/404/pemeliharaan), onboarding, pemeriksaan status pemeliharaan.
   Skrip klasik tanpa dependensi. Dimuat sebelum app. */
(function () {
  'use strict';
  var CSS = '' +
    '@keyframes uis-spin{to{transform:rotate(360deg)}}@keyframes uis-sh{0%{background-position:200% 0}100%{background-position:-200% 0}}' +
    '.uis-spin{display:inline-block;width:18px;height:18px;border:3px solid #cfd8e3;border-top-color:#1f6f5c;border-radius:50%;animation:uis-spin .8s linear infinite;vertical-align:-3px;margin-right:8px}' +
    '.uis-wait{padding:26px;color:#5b6b7b;text-align:center}' +
    '.uis-sk{display:grid;gap:10px;padding:4px 0}.uis-sk .b{height:16px;border-radius:6px;background:linear-gradient(90deg,#e6ebf1 25%,#f4f7fa 37%,#e6ebf1 63%);background-size:400% 100%;animation:uis-sh 1.4s ease infinite}' +
    '.uis-sk .card{border:1px solid #e1e7ee;border-radius:10px;padding:14px;display:grid;gap:9px;background:#fff}.uis-sk .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}' +
    '.uis-state{max-width:520px;margin:40px auto;text-align:center;padding:26px 20px;border:1px solid #e1e7ee;border-radius:12px;background:#fff}' +
    '.uis-state .ic{font-size:42px;line-height:1}.uis-state h2{margin:10px 0 6px;font-size:20px}.uis-state p{margin:0 0 14px;color:#5b6b7b}.uis-state .kode{display:inline-block;background:#f0f3f7;color:#5b6b7b;border-radius:99px;padding:1px 10px;font-size:12px;margin-bottom:8px}' +
    '.uis-state .acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.uis-state button{font:inherit;border:1px solid #1f6f5c;background:#1f6f5c;color:#fff;border-radius:7px;padding:7px 14px;cursor:pointer}.uis-state button.g{background:#fff;color:#1f6f5c}' +
    '.uis-state.maint{border-color:#f0c36d;background:#fffaf0}' +
    '#uis-splash{position:fixed;inset:0;z-index:1000;background:#f4f7fa;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;transition:opacity .35s}#uis-splash.off{opacity:0;pointer-events:none}' +
    '#uis-splash .lg{font-size:26px;font-weight:700;color:#1f6f5c}#uis-splash .sp{width:34px;height:34px;border:4px solid #cfd8e3;border-top-color:#1f6f5c;border-radius:50%;animation:uis-spin .8s linear infinite}#uis-splash small{color:#5b6b7b}' +
    '.uis-banner{background:#fff3cd;border-bottom:1px solid #f0c36d;color:#7a5b00;padding:8px 14px;font-size:14px;text-align:center}' +
    '.uis-onb dialog{max-width:520px}.uis-steps{counter-reset:s;list-style:none;padding:0;margin:12px 0}.uis-steps li{counter-increment:s;position:relative;padding:8px 0 8px 38px;border-bottom:1px solid #eef1f5}.uis-steps li:before{content:counter(s);position:absolute;left:0;top:8px;width:26px;height:26px;border-radius:50%;background:#1f6f5c;color:#fff;text-align:center;line-height:26px;font-size:13px}';
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  function esc(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mkErr(kind, msg, code) { var e = new Error(msg); e.kind = kind; if (code) e.code = code; return e; }

  var KIND = {
    offline: { ic: '📡', t: 'Anda sedang offline', kode: 'Offline', m: 'Perangkat tidak terhubung ke internet. Periksa koneksi Anda, lalu coba lagi.' },
    timeout: { ic: '⏱️', t: 'Server tidak merespons', kode: 'Timeout', m: 'Permintaan terlalu lama menunggu jawaban. Server mungkin sibuk; coba lagi sebentar lagi.' },
    network: { ic: '🔌', t: 'Tidak dapat terhubung ke server', kode: 'Jaringan', m: 'Koneksi ke server gagal. Periksa internet Anda atau pengaturan API_URL pada config.' },
    server: { ic: '🛠️', t: 'Terjadi kesalahan pada server', kode: '500', m: 'Server memberi jawaban yang tidak dapat diproses. Coba lagi; bila berulang, hubungi admin.' },
    notfound: { ic: '🔎', t: 'Halaman tidak ditemukan', kode: '404', m: 'Alamat yang Anda buka tidak ada atau sudah dipindahkan.' },
    maint: { ic: '🚧', t: 'Sedang dalam pemeliharaan', kode: 'Pemeliharaan', m: 'Sistem sedang dipelihara. Silakan kembali beberapa saat lagi.' },
    gagal: { ic: '⚠️', t: 'Gagal memuat', kode: 'Gagal', m: 'Data tidak dapat dimuat.' }
  };
  function kindOf(e) { return (e && e.kind) || (e && e.code === 'MAINTENANCE' ? 'maint' : (e && e.code === 'SERVER' ? 'server' : 'gagal')); }

  /* ---- jaringan: POST JSON dengan batas waktu dan klasifikasi galat ---- */
  async function post(url, bodyObj, ms) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw mkErr('offline', KIND.offline.m);
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, ms || window.UIS_TIMEOUT_MS || 30000), res, j;
    try {
      try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(bodyObj), signal: ctl.signal }); }
      catch (e) {
        if (ctl.signal.aborted) throw mkErr('timeout', KIND.timeout.m);
        throw mkErr(navigator.onLine === false ? 'offline' : 'network', navigator.onLine === false ? KIND.offline.m : KIND.network.m);
      }
      if (res.status >= 500) throw mkErr('server', 'Server mengembalikan kesalahan ' + res.status + '. Coba lagi sebentar lagi.');
      try { j = await res.json(); }
      catch (e) { if (ctl.signal.aborted) throw mkErr('timeout', KIND.timeout.m); throw mkErr('server', 'Respon server tidak valid. Coba lagi; bila berulang, hubungi admin.'); }
      return j;
    } finally { clearTimeout(timer); }
  }

  /* ---- tampilan ---- */
  function spin(teks) { return '<div class="uis-wait"><span class="uis-spin"></span>' + esc(teks || 'Memuat…') + '</div>'; }
  function skel(tipe) {
    var b = function (w) { return '<div class="b" style="width:' + (w || 100) + '%"></div>'; };
    if (tipe === 'cards') { var c = '<div class="card">' + b(60) + b(90) + b(40) + '</div>'; return '<div class="uis-sk" aria-busy="true" aria-label="Memuat"><div class="card">' + b(35) + '</div><div class="grid">' + c + c + c + '</div></div>'; }
    if (tipe === 'table') { var r = ''; for (var i = 0; i < 7; i++) r += b(100); return '<div class="uis-sk" aria-busy="true" aria-label="Memuat"><div class="card">' + b(30) + r + '</div></div>'; }
    return '<div class="uis-sk" aria-busy="true" aria-label="Memuat"><div class="card">' + b(45) + b(100) + b(85) + b(70) + '</div></div>';
  }
  /* opsi: { pesan, coba: true (tombol Coba lagi), kembali: 'label' (tombol sekunder), pesanKhusus } — handler dipasang oleh pemanggil via data-uis="coba|kembali" */
  function state(kind, opt) {
    opt = opt || {}; var k = KIND[kind] || KIND.gagal;
    return '<div class="uis-state' + (kind === 'maint' ? ' maint' : '') + '" role="alert"><div class="ic">' + k.ic + '</div><div class="kode">' + esc(k.kode) + '</div><h2>' + esc(k.t) + '</h2><p>' + esc(opt.pesan || k.m) + '</p><div class="acts">' +
      (opt.coba ? '<button data-uis="coba">Coba lagi</button>' : '') + (opt.kembali ? '<button class="g" data-uis="kembali">' + esc(opt.kembali) + '</button>' : '') + '</div></div>';
  }
  function bind(root, onCoba, onKembali) {
    var a = root.querySelector('[data-uis="coba"]'), b = root.querySelector('[data-uis="kembali"]');
    if (a && onCoba) a.onclick = onCoba; if (b && onKembali) b.onclick = onKembali;
  }

  /* ---- splash ---- */
  var t0 = Date.now(), splashEl = null;
  function splashShow(nama, sub) {
    if (splashEl) return;
    splashEl = document.createElement('div'); splashEl.id = 'uis-splash';
    splashEl.innerHTML = '<div class="lg">' + esc(nama || '') + '</div><div class="sp"></div><small>' + esc(sub || 'Menyiapkan…') + '</small>';
    document.body.appendChild(splashEl);
  }
  function splashHide() {
    if (!splashEl) return;
    var el = splashEl, wait = Math.max(0, 500 - (Date.now() - t0)); splashEl = null;
    setTimeout(function () { el.className = 'off'; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400); }, wait);
  }

  /* ---- status pemeliharaan (publik) — kegagalan memeriksa status tidak memblokir aplikasi ---- */
  async function status(url) {
    if (!url) return { maintenance: false, pesan: '' };
    try { var j = await post(url, { action: 'status' }, 8000); if (j && j.ok && j.data) return { maintenance: !!j.data.maintenance, pesan: j.data.pesan || '' }; } catch (e) { /* abaikan */ }
    return { maintenance: false, pesan: '' };
  }
  function banner(teks) {
    var el = document.getElementById('uis-banner');
    if (!teks) { if (el) el.parentNode.removeChild(el); return; }
    if (!el) { el = document.createElement('div'); el.id = 'uis-banner'; el.className = 'uis-banner'; document.body.insertBefore(el, document.body.firstChild); }
    el.textContent = teks;
  }

  /* ---- onboarding: dialog langkah-langkah, tampil sekali per kunci ---- */
  function onboarding(kunci, judul, langkah, paksa) {
    var sudah = false; try { sudah = !!localStorage.getItem('onb_' + kunci); } catch (e) { /* abaikan */ }
    if (sudah && !paksa) return;
    var d = document.getElementById('uis-onb') || document.createElement('dialog'); d.id = 'uis-onb';
    d.innerHTML = '<h2 style="margin-top:0">' + esc(judul) + '</h2><ol class="uis-steps">' + langkah.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ol><div style="text-align:right"><button class="uis-ok" style="font:inherit;border:1px solid #1f6f5c;background:#1f6f5c;color:#fff;border-radius:7px;padding:7px 16px;cursor:pointer">Mengerti, mulai</button></div>';
    if (!d.parentNode) { d.style.cssText = 'border:0;border-radius:12px;padding:18px;max-width:520px;width:94vw;box-shadow:0 12px 40px rgba(0,0,0,.25)'; document.body.appendChild(d); }
    d.querySelector('.uis-ok').onclick = function () { try { localStorage.setItem('onb_' + kunci, '1'); } catch (e) { /* abaikan */ } d.close(); };
    if (!d.open) d.showModal();
  }

  /* ---- galat tak terduga (500 di sisi aplikasi): hanya skrip dari asal yang sama ---- */
  function jagaGalat(targetSel, retry) {
    function tampil(msg) {
      var v = document.querySelector(targetSel); if (!v) return;
      v.innerHTML = state('server', { pesan: 'Terjadi kesalahan tak terduga pada aplikasi. ' + (msg ? '(' + msg + ') ' : '') + 'Muat ulang halaman; bila berulang, hubungi admin.', coba: true });
      bind(v, retry || function () { location.reload(); });
    }
    window.addEventListener('error', function (e) { if (e.filename && e.filename.indexOf(location.origin) === 0) tampil(String(e.message || '').slice(0, 120)); });
    window.addEventListener('unhandledrejection', function (e) { var r = e.reason; if (r && r.kind) return; if (r && r.stack && r.stack.indexOf(location.origin) >= 0) tampil(String(r.message || '').slice(0, 120)); });
  }

  window.UIS = { post: post, spin: spin, skel: skel, state: state, bind: bind, kindOf: kindOf, esc: esc, splashShow: splashShow, splashHide: splashHide, status: status, banner: banner, onboarding: onboarding, jagaGalat: jagaGalat, KIND: KIND };
})();
