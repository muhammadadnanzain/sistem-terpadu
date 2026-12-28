# M-AUTH v1.0 — autentikasi terpusat untuk sistem informasi terpadu

Satu tempat untuk mendaftarkan pengguna, unit, peran portal, dan pemetaannya ke peran di setiap sistem (AMI lebih dulu). Pengguna masuk sekali dengan Google, lalu membuka sistem dari menu; M-AUTH menerbitkan token bertanda tangan yang dibaca AMI v1.18 (mode `mauth`).

## Isi paket

- `backend_v1.0/` — 5 berkas `.gs` (project Apps Script **baru**, terikat ke Google Sheet baru)
- `web/` — `index_mauth_v1.0.html`, `config_mauth_v1.0.js`, `app_mauth_v1.0.js` (hosting statis)

## Pemasangan

1. Buat Google Sheet baru → Extensions → Apps Script. Tempel **kelima** berkas `.gs` (01_Inti paling atas).
2. Isi `CLIENT_ID` di `01_Inti` (OAuth Client ID tipe Web application; tambahkan alamat hosting frontend ke Authorized JavaScript origins).
3. Project Settings → Script Properties:

| Properti | Isi |
|---|---|
| `MAUTH_SECRET` | kunci rahasia bersama dengan AMI, minimal 16 karakter (wajib) |
| `MAUTH_SECRET_<ID modul>` | opsional, kunci khusus satu modul (mis. `MAUTH_SECRET_AMI`); menggantikan kunci umum untuk modul itu |
| `MAUTH_TTL_MENIT` | masa berlaku token, bawaan 60 (dibatasi 5–480) |
| `ADMIN_UTAMA_EMAIL` | email admin utama pertama (bila kosong dipakai akun yang menjalankan setup) |

4. Jalankan `setup()` sekali (membuat 7 sheet, 27 peran portal, unit `UNIV`, modul `ami`, pemetaan awal, admin utama). Aman dijalankan ulang.
5. Deploy → Web app (Execute as: Me; Who has access: Anyone). Salin URL `/exec`.
6. Isi `API_URL` dan `GOOGLE_CLIENT_ID` di `web/config_mauth_v1.0.js`, unggah folder `web/` ke hosting.
7. Masuk sebagai admin utama → tab **Unit** (impor CSV unit) → **Daftar Modul** (isi URL AMI) → **Pengguna** (impor CSV).
8. Di AMI v1.18: Script Properties `AUTH_MODE=mauth`, `MAUTH_SECRET` (sama), `MAUTH_AUD=ami`; di `config_v1.18.js`: `AUTH_MODE:'mauth'`, `PORTAL_URL` = alamat M-AUTH.

## Cara kerja

- Pengguna didaftarkan admin (email Google + peran portal + unit), lalu terverifikasi lewat Google Sign-In. Akun yang tidak terdaftar atau nonaktif ditolak.
- **Admin terdelegasi**: Admin Prodi/Jurusan/Fakultas/Lembaga/Universitas hanya mengelola pengguna di unit miliknya dan unit di bawahnya; tidak dapat membuat admin utama, mengubah akun sendiri, atau menyentuh unit lain. Unit, peran, pemetaan, modul, dan penetapan khusus hanya dapat diubah admin utama.
- **Pemetaan peran** (peran portal → peran sistem) ada di tab *Peran & Pemetaan*; perubahan berlaku pada token berikutnya. **Penetapan khusus** menimpa pemetaan untuk satu pengguna (mis. dosen yang bertugas sebagai auditor).
- **Pratinjau akses** menampilkan peran dan lingkup data yang akan diterima, untuk pengguna nyata atau andaikan (peran + unit), termasuk di dalam formulir pengguna.
- Token: `base64url(payload).base64url(HMAC-SHA256)`; klaim `sub, nama, aud, iat, exp, peran, prodi_id, jurusan_id, fakultas_id`. Dikirim ke sistem lewat fragmen URL `#token=`.
- Log mencatat perubahan pengguna/unit/peran/pemetaan/modul/penetapan dan penerbitan token.

## Pemetaan awal ke AMI

Koordinator Prodi→koordinator; Mutu Prodi→enumerator; Ketua Jurusan→kajur; Sekretaris Jurusan→viewer; Mutu Jurusan→enumerator_jur; Wakil Dekan 1–3→wadek; Dekan→viewer; Mutu Fakultas→enumerator_fak; Ketua & Sekretaris Lembaga→supervisor; Wakil Rektor 1–4→warek; Rektor→viewer; Admin Universitas→enumerator_univ; Admin Utama→admin. Dosen, Mahasiswa, Bagian Kerjasama, Tenaga Kependidikan, dan admin Prodi/Jurusan/Fakultas/Lembaga: tanpa akses AMI.

## Batasan yang perlu diketahui

- **ID unit harus sama dengan ID di AMI** (kolom prodi/jurusan/fakultas), karena lingkup data AMI dicocokkan dengan ID itu. Pembacaan unit langsung dari M-AUTH direncanakan di AMI v1.19.
- Peran `viewer` di AMI v1.18 melihat **semua** unit (belum dibatasi lingkup). Karena itu Sekretaris Jurusan dan Dekan saat ini melihat data semua unit di AMI. Pembatasan lingkup viewer direncanakan di AMI v1.19.
- Ketua/Sekretaris Lembaga bertipe supervisor tanpa lingkup, sehingga di AMI mereka mengawasi semua prodi.
- Hak pantau Mutu Jurusan atas semua prodi di jurusannya belum ada di AMI v1.18 (hanya mengisi borang jurusan); direncanakan di AMI v1.19.
- Satu pengguna = satu peran portal (boleh beberapa unit pada tingkat yang sama). Kebutuhan lain dapat ditangani dengan *penetapan khusus*.
- Sesi portal memakai ID token Google (±1 jam). Setelah itu pengguna perlu masuk ulang ke portal; token modul punya masa berlaku sendiri.

## Pengujian (simulasi lokal)

- Backend: 59 kasus lulus (autentikasi, hierarki unit, admin terdelegasi, impor, pemetaan, penetapan, TTL/kunci, log) — termasuk uji silang: token M-AUTH untuk 16 peran dibaca benar oleh backend AMI v1.18 mode `mauth`.
- UI (Chrome headless): 30 pemeriksaan lulus (menu modul, pengguna, impor CSV, unit, pemetaan, penetapan, pratinjau, log, admin fakultas, pengguna biasa, ponsel).
- **Belum diuji** pada Google Apps Script, Google Sign-In, dan Google Sheets sungguhan; semua pengujian memakai Apps Script tiruan.
