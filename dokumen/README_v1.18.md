# AMI SPMI Berhirarki v1.18

Perilaku aplikasi **tidak berubah** dari v1.17. Perubahan hanya pada struktur kode dan lapisan autentikasi.

## Perubahan

- **Backend dipecah menjadi 11 berkas** (`backend_v1.18/`): `01_Inti`, `02_Auth`, `03_Router`, `04_Butir`, `05_Dashboard`, `06_Borang`, `07_Master`, `08_Penugasan`, `09_Pengguna`, `10_Manajemen`, `11_Setup`.
- **Frontend dipecah menjadi 7 berkas JS** (`js_v1.18/`), dimuat berurutan oleh `index_v1.18.html`: `01_inti` ... `07_mulai` (yang terakhir harus dimuat paling akhir).
- **Lapisan autentikasi dapat diganti** lewat `AUTH_MODE`:
  - `google` (bawaan): Google Sign-In + sheet `Users`, sama seperti v1.17.
  - `mauth`: token bertanda tangan HMAC dari portal/M-AUTH. Peran sudah dipetakan ke 12 peran AMI di sisi M-AUTH. Sheet `Users` tidak dipakai untuk login.
- `doGet` melaporkan versi dan mode autentikasi.

## Pemasangan (mode google, sama seperti sebelumnya)

1. Buat proyek Apps Script. **Tempel semua 11 berkas `.gs`** sebagai berkas terpisah; `01_Inti` harus paling atas.
2. Isi `CLIENT_ID` di `01_Inti`, jalankan setup, otorisasi, deploy Web App versi baru.
3. Letakkan `index_v1.18.html`, `config_v1.18.js`, dan folder `js_v1.18/` pada hosting statis (struktur folder dipertahankan). Isi `API_URL` dan `GOOGLE_CLIENT_ID` di `config_v1.18.js`.

Tanpa perubahan skema sheet.

## Mode portal (`mauth`)

Script Properties (Project Settings di Apps Script):

| Properti | Isi |
|---|---|
| `AUTH_MODE` | `mauth` |
| `MAUTH_SECRET` | kunci rahasia bersama, minimal 16 karakter (wajib) |
| `MAUTH_AUD` | audiens token, bawaan `ami` |

Di `config_v1.18.js`: `AUTH_MODE: 'mauth'` dan `PORTAL_URL` (alamat portal untuk tombol masuk).

Format token: `base64url(payload).base64url(HMAC-SHA256(secret, base64url(payload)))`. Klaim: `sub` (email), `nama`, `aud`, `iat`, `exp` (detik), `peran` (peran AMI yang sudah dipetakan), `prodi_id`, `jurusan_id`, `fakultas_id`. Token diterima frontend lewat fragmen URL `#token=...`, disimpan di sessionStorage, lalu fragmen dihapus dari URL. Nilai `AUTH_MODE` tidak valid kembali ke `google`.

## Pengujian (simulasi lokal)

- Backend: seluruh suite regresi v1.17 lulus tanpa perubahan terhadap `backend_v1.18/` (253 kasus), termasuk saat urutan berkas dibalik.
- Autentikasi: 20 kasus lulus (token valid, rusak, kedaluwarsa, aud salah, kunci salah, peran tak dikenal, pembatasan lingkup, mode tidak valid).
- UI: seluruh uji UI v1.17 lulus pada v1.18; uji mode portal 12 kasus lulus.

**Catatan:** semua pengujian memakai Apps Script tiruan. Belum diuji di Google Apps Script, Google Sign-In, atau M-AUTH sungguhan (M-AUTH belum dibuat). Lihat `PANDUAN_PERSIAPAN_UJI_SERVER_v1.17.md` untuk uji pada server sebenarnya.
