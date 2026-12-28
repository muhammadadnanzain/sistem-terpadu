# Sistem Informasi Terpadu

M-AUTH v1.0 (portal + autentikasi terpusat) dan AMI Hirarki v1.18 (audit mutu internal).

- `portal/` — frontend M-AUTH (statis)
- `ami/` — frontend AMI (statis, folder `js_v1.18/` wajib ikut)
- `backend/` — kode Google Apps Script (ditempel ke editor Apps Script; **bukan** dijalankan oleh GitHub Pages)
- `dokumen/` — README dan panduan uji
- `PANDUAN_DEPLOY_SISTEM_TERPADU_v1.0.md` — panduan deploy langkah per langkah

Alamat (GitHub Pages): https://muhammadadnanzain.github.io/sistem-terpadu/

Sebelum dipakai, isi `API_URL` dan `GOOGLE_CLIENT_ID` di `portal/config_mauth_v1.0.js` dan `ami/config_v1.18.js` (lihat panduan). Repositori ini publik: jangan menaruh `MAUTH_SECRET` atau rahasia lain di sini; kunci hanya disimpan di Script Properties Apps Script.
