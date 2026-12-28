# Panduan Deploy Sistem Terpadu (M-AUTH v1.0 + AMI v1.18) — Langkah per Langkah

> Paket ini: lihat `README_PAKET_v1.0.md` untuk peta folder. Folder `hosting/` siap diunggah ke hosting statis setelah file config diisi; folder `backend/` berisi kode yang ditempel ke Apps Script.

Panduan ini membawa Anda dari nol sampai portal dan sistem AMI berjalan di server sebenarnya. Untuk uji fungsional per peran setelah deploy, lanjutkan ke `PANDUAN_PERSIAPAN_UJI_SERVER_v1.17.md` (bagian B–H).

> **Catatan jujur:** semua kode sudah diuji dengan Apps Script tiruan di komputer, belum pada Google Apps Script, Google Sign-In, dan Google Sheets sungguhan. Nama menu Google dapat berbeda sedikit dari yang tertulis di sini. Lakukan deploy percobaan lebih dulu (Sheet terpisah dari data asli).

---

## 0. Gambaran dan urutan

```
Pengguna ──Google Sign-In──► PORTAL (M-AUTH web, statis)
                                  │  API (Apps Script M-AUTH + Sheet "M-AUTH Data")
                                  │  memeriksa pendaftaran, menerbitkan token
                                  ▼
                       klik "Buka" → https://…/ami/#token=…
                                  │
                       AMI web (statis) ──API──► Apps Script AMI + Sheet "AMI Data"
                                                 (memverifikasi token dengan kunci bersama)
```

Urutan kerja (jangan dibalik, karena ada nilai yang dibawa antar langkah):

| # | Langkah | Hasil yang dicatat |
|---|---|---|
| 1 | Siapkan akun dan keputusan | akun pemilik, admin utama |
| 2 | Google Cloud: OAuth Client ID | `CLIENT_ID` |
| 3 | Hosting statis | alamat portal & AMI |
| 4 | Deploy backend M-AUTH | `URL_MAUTH`, `MAUTH_SECRET` |
| 5 | Pasang frontend portal | portal bisa dibuka |
| 6 | Isi data M-AUTH (unit, modul, pengguna) | unit, pengguna terdaftar |
| 7 | Deploy backend AMI (mode mauth) | `URL_AMI_API` |
| 8 | Pasang frontend AMI | AMI bisa dibuka dari portal |
| 9 | Isi data AMI (unit sama dengan M-AUTH) | borang siap dipakai |
| 10 | Uji alur menyeluruh | lulus |

Salin tabel ini ke **Lembar Catatan** di bagian akhir dan isi saat bekerja.

---

## 1. Persiapan akun dan keputusan

1. Tentukan **akun Google pemilik** untuk Google Cloud, kedua Sheet, dan kedua project Apps Script. Disarankan akun institusi atau akun bersama (bukan akun pribadi satu orang), agar pengelolaan tidak terputus.
2. Tentukan **admin utama** (akun Google yang akan menjadi Admin Utama di M-AUTH) dan minimal satu cadangan.
3. Buat dua Google Sheet kosong: **"M-AUTH Data"** dan **"AMI Data"**. Di tiap Sheet: *File → Settings → Time zone* = zona Anda (mis. `Asia/Makassar` untuk WITA).
4. Putuskan alamat hosting (langkah 3). Anda butuh **HTTPS**; Google Sign-In tidak berfungsi dari `file://`.

---

## 2. Google Cloud: OAuth Client ID

1. Buka Google Cloud Console → buat atau pilih project → **APIs & Services → OAuth consent screen**.
2. Tipe pengguna: **Internal** bila akun Anda berada di Google Workspace institusi (hanya akun satu organisasi yang dapat masuk); **External** bila ingin akun Gmail pribadi/di luar organisasi juga dapat masuk. Isi nama aplikasi dan email dukungan.
3. Bila **External** dan status **Testing**: tambahkan semua akun penguji ke **Test users** (hanya mereka yang dapat masuk; jumlahnya terbatas). Saat siap dipakai luas, ubah ke **In production**. Aplikasi ini hanya meminta data dasar akun (email dan profil), yang umumnya tidak memerlukan verifikasi Google.
4. **Credentials → Create credentials → OAuth client ID → Web application.**
5. **Authorized JavaScript origins**: isi alamat hosting **tanpa path dan tanpa garis miring akhir**, mis. `https://namaanda.github.io` atau `https://portal.contoh.ac.id`. Bila portal dan AMI di domain yang sama, satu origin cukup; bila beda domain, isi kedua origin. Untuk uji dari komputer sendiri tambahkan `http://localhost:8000`.
6. Salin **Client ID** → catat sebagai `CLIENT_ID`. Perubahan origin dapat butuh beberapa menit untuk berlaku.

Client ID yang sama dipakai oleh portal M-AUTH dan (bila mode google) AMI. Pada mode `mauth`, AMI tidak memakai Google Sign-In langsung.

---

## 3. Hosting statis

Contoh memakai **GitHub Pages** (gratis, HTTPS otomatis). Hosting kampus (Apache/Nginx/cPanel) juga bisa; syaratnya HTTPS valid.

1. Buat repositori, mis. `sistem-terpadu`. Susun foldernya:

```
sistem-terpadu/
├── portal/                 ← isi folder hosting/portal/ pada paket ini
│   ├── index_mauth_v1.0.html
│   ├── config_mauth_v1.0.js
│   └── app_mauth_v1.0.js
└── ami/                    ← isi folder hosting/ami/ pada paket ini
    ├── index_v1.18.html
    ├── config_v1.18.js
    └── js_v1.18/           (7 berkas JS; folder ini WAJIB ikut)
```

2. **Settings → Pages →** Source: branch `main`, folder `/ (root)`. Tunggu sampai alamat muncul, mis. `https://namaanda.github.io/sistem-terpadu/`.
3. Alamat akhir: portal `…/sistem-terpadu/portal/index_mauth_v1.0.html`, AMI `…/sistem-terpadu/ami/index_v1.18.html`. Anda boleh mengganti nama berkas menjadi `index.html` agar alamat lebih pendek; bila begitu, ubah juga `<script src>` di dalam index yang bersangkutan.

> **Penting:** repositori GitHub Pages gratis bersifat publik. Itu aman selama **tidak ada rahasia di dalamnya**. `API_URL` dan `CLIENT_ID` bukan rahasia. Kunci `MAUTH_SECRET` hanya boleh berada di *Script Properties* Apps Script, tidak pernah di berkas ini.

Bila server mengirim header Content-Security-Policy, izinkan `accounts.google.com`, `script.google.com`, `script.googleusercontent.com`, dan `cdn.jsdelivr.net` (Chart.js untuk AMI).

---

## 4. Deploy backend M-AUTH

1. Buka Sheet **"M-AUTH Data"** → *Extensions → Apps Script*. Beri nama project "M-AUTH".
2. Buat **5 berkas** dengan tombol **+ → Script**, tempel isi masing-masing dari `backend/mauth_v1.0/`: `01_Inti_v1.0`, `02_Auth_v1.0`, `03_Router_v1.0`, `04_Aksi_v1.0`, `05_Setup_v1.0`. Pastikan `01_Inti` berada paling atas (seret bila perlu).
3. Di `01_Inti`, ganti `CLIENT_ID` dengan nilai dari langkah 2. Simpan.
4. **Project Settings (ikon roda gigi) → Script Properties → Add script property:**

| Properti | Nilai |
|---|---|
| `MAUTH_SECRET` | rangkaian acak ≥ 16 karakter (disarankan 32+; contoh pembuatan: `openssl rand -base64 32`) → **catat** |
| `ADMIN_UTAMA_EMAIL` | email Google admin utama pertama |
| `MAUTH_TTL_MENIT` | opsional; bawaan 60 |

5. Pilih fungsi `setup` di menu fungsi → **Run**. Setujui izin (Sheets, koneksi eksternal ke Google). Bila muncul "Google hasn't verified this app", pilih *Advanced → Go to M-AUTH (unsafe)* — ini skrip milik Anda sendiri.
6. Periksa Sheet: harus ada tab `Pengguna, Unit, PeranPortal, Pemetaan, Modul, PenetapanModul, Log`; `PeranPortal` berisi 27 peran; `Pengguna` berisi admin utama.
7. **Deploy → New deployment → ikon roda gigi → Web app**: *Execute as* = **Me**, *Who has access* = **Anyone** → Deploy. Salin URL berakhiran `/exec` → catat sebagai `URL_MAUTH`.
8. Uji: buka `URL_MAUTH` di browser. Harus tampil `{"ok":true,"app":"M-AUTH","version":"1.0"}`.

**Setiap kali kode diubah:** *Deploy → Manage deployments → ikon pensil → Version: New version → Deploy* (URL tidak berubah). Tanpa langkah ini, perubahan tidak berlaku.

---

## 5. Pasang frontend portal

1. Edit `portal/config_mauth_v1.0.js`:

```js
window.MAUTH_CONFIG = {
  API_URL: '<URL_MAUTH>',
  GOOGLE_CLIENT_ID: '<CLIENT_ID>',
  NAMA_APP: 'Portal Sistem Informasi'
};
```
2. Commit dan unggah (langkah 3). Tunggu GitHub Pages selesai membangun (1–2 menit).
3. Buka portal dengan jendela **incognito**. Tombol "Sign in with Google" harus tampil. Masuk dengan akun admin utama. Harus muncul 8 tab (Sistem Saya, Pengguna, Unit, Peran & Pemetaan, Daftar Modul, Penetapan Khusus, Pratinjau Akses, Log).

Bila tombol tidak muncul atau muncul galat "origin_mismatch": origin di langkah 2 belum cocok persis dengan alamat hosting (skema, host, tanpa path).

---

## 6. Isi data M-AUTH

Masuk sebagai admin utama.

1. **Unit** → *Impor CSV*. Format: `unit_id,tingkat,nama,induk_id`. Urutan baris bebas.

```csv
unit_id,tingkat,nama,induk_id
F01,FAK,Fakultas Perikanan dan Kelautan,UNIV
J01,JUR,Jurusan Sosial Ekonomi,F01
P01,PRODI,S-1 Sosial Ekonomi Perikanan,J01
LEM01,LEMBAGA,Lembaga Penjaminan Mutu,UNIV
```
   **Gunakan ID yang sama dengan yang nanti dipakai di AMI** (langkah 9), karena lingkup data AMI dicocokkan dengan ID itu. Unit `UNIV` sudah ada.
2. **Daftar Modul** → ubah modul `ami`: isi **URL** dengan alamat AMI (langkah 3), pastikan *Audience token* = `ami` dan modul aktif. (Bila kunci AMI dibedakan, buat Script Property `MAUTH_SECRET_AMI` di M-AUTH dan pakai nilai yang sama di AMI.)
3. **Peran & Pemetaan** → tinjau kolom AMI (pemetaan awal sudah terisi sesuai keputusan Anda). Ubah bila perlu; perubahan berlaku pada token berikutnya.
4. **Pengguna** → *Impor CSV*. Format: `email,nama,peran_id,unit_id`. Beberapa unit dipisah titik koma di dalam tanda kutip.

```csv
email,nama,peran_id,unit_id
kaprodi@contoh.ac.id,Dr. A,PRODI_KOORDINATOR,P01
mutu.prodi@contoh.ac.id,B,PRODI_MUTU,"P01;P02"
admin.fak@contoh.ac.id,C,FAK_ADMIN,F01
```
   Peran harus berpasangan dengan unit setingkat (peran Prodi → unit PRODI, dst.). Baris yang gagal dilaporkan beserta nomor barisnya.
5. Gunakan **Pratinjau Akses** untuk memeriksa peran AMI dan lingkup yang akan diterima beberapa pengguna contoh.
6. Delegasikan: buat Admin Fakultas/Jurusan/Prodi agar mereka mendaftarkan pengguna di unit masing-masing.

---

## 7. Deploy backend AMI (mode mauth)

1. Buka Sheet **"AMI Data"** → *Extensions → Apps Script*. Nama project "AMI".
2. Buat **11 berkas** dari `backend/ami_v1.18/` (`01_Inti_v1.18` … `11_Setup_v1.18`), `01_Inti` paling atas.
3. `01_Inti`: `CLIENT_ID` boleh diisi nilai langkah 2 (tidak dipakai saat mode mauth).
4. **Script Properties:**

| Properti | Nilai |
|---|---|
| `AUTH_MODE` | `mauth` |
| `MAUTH_SECRET` | **sama persis** dengan di M-AUTH (atau nilai `MAUTH_SECRET_AMI` bila dipakai) |
| `MAUTH_AUD` | `ami` (sama dengan *Audience token* modul) |

5. Jalankan fungsi `setupSheets` → setujui izin (termasuk Google Drive untuk dokumen). **Jangan** jalankan `isiDataContoh` di data produksi (hanya untuk uji).
6. **Deploy → New deployment → Web app** (Execute as: Me; Who has access: Anyone). Catat URL `/exec` → `URL_AMI_API`.
7. Uji: buka `URL_AMI_API` di browser → harus menampilkan `"auth":"mauth"` dan `"version":"1.18"`.

Pada mode ini sheet `Users` di AMI **tidak dipakai** untuk login; pengguna dikelola di M-AUTH.

---

## 8. Pasang frontend AMI

Edit `ami/config_v1.18.js`:

```js
window.APP_CONFIG = {
  API_URL: '<URL_AMI_API>',
  AUTH_MODE: 'mauth',
  GOOGLE_CLIENT_ID: '<CLIENT_ID>',      // tidak dipakai pada mode mauth
  PORTAL_URL: '<alamat portal>',        // tujuan tombol "Masuk melalui portal"
  NAMA_APP: 'Sistem AMI Hirarki'
};
```
Unggah (langkah 3). Membuka AMI langsung (tanpa lewat portal) menampilkan dashboard publik dan tombol "Masuk melalui portal".

---

## 9. Isi data AMI

Masuk ke AMI dari portal sebagai Admin Utama (peran AMI `admin`).

1. **Data Prodi → Impor**: daftar fakultas, jurusan, prodi dengan **ID yang sama dengan unit di M-AUTH** (langkah 6.1). Hapus unit contoh bawaan (`F01/F02`, `J01–J03`, `P01…`) bila tidak dipakai atau ID-nya bentrok dengan data nyata.
2. **Config** (Sheet): `NAMA_INSTITUSI`, `TAHUN_AKTIF`, `TAHUN_LIST`, `PUBLIC_LEVEL`.
3. **Format Borang**: sesuaikan format dan butir (butir dapat diimpor dari CSV atau disalin antar tahun).
4. **Hak Akses**: tinjau matriks izin per peran.
5. **Penugasan Audit**: tetapkan auditor per prodi/tahun. Dosen yang menjadi auditor perlu **Penetapan Khusus** di M-AUTH (peran AMI `auditor`, lingkup bila perlu) karena peran portal Dosen tidak punya akses AMI.

---

## 10. Uji alur menyeluruh

- [ ] Portal, akun belum terdaftar → ditolak dengan pesan "belum terdaftar".
- [ ] Portal, akun Koordinator Prodi → kartu AMI muncul dengan peran `koordinator` → *Buka* → AMI terbuka, nama dan peran tampil di pojok kanan atas, **alamat tidak lagi memuat `#token=`**.
- [ ] Pengguna prodi P01 hanya melihat data P01 (coba buka prodi lain → tidak muncul/ditolak).
- [ ] Enumerator mengisi dan mengajukan borang; Auditor menilai; persetujuan berjenjang Kajur → Wadek → Warek sampai "Disahkan".
- [ ] Nonaktifkan satu pengguna di M-AUTH → pengguna itu tidak bisa membuka AMI lagi (token yang sudah terbit tetap berlaku sampai habis masa berlakunya, bawaan 60 menit).
- [ ] Ubah satu pemetaan di M-AUTH → token berikutnya membawa peran baru.
- [ ] Tab penyamaran, tunggu token habis → AMI meminta masuk ulang melalui portal.

Uji lanjutan per peran: `PANDUAN_PERSIAPAN_UJI_SERVER_v1.17.md` bagian C–F.

---

## 11. Operasional

| Kebutuhan | Cara |
|---|---|
| Memperbarui kode backend | tempel berkas yang berubah → *Manage deployments → New version → Deploy* |
| Memperbarui frontend | ganti berkas di hosting; uji dengan incognito (cache) |
| Mengganti kunci token | ubah `MAUTH_SECRET` di **kedua** project, lalu semua pengguna perlu masuk ulang dari portal |
| Menonaktifkan pengguna | Portal → Pengguna → Ubah → hilangkan centang *Akun aktif* |
| Cadangan | *File → Make a copy* pada kedua Sheet secara berkala (mis. mingguan); simpan salinan di Drive bersama |
| Admin tidak dapat masuk | admin utama lain mengaktifkan kembali; bila tidak ada, edit sheet `Pengguna` langsung (kolom `aktif` = TRUE) |
| Menambah sistem lain (SIMPEG, Logbook, Ruangan) | tambah modul di M-AUTH, pasang pembaca token di sistem itu (lihat penjelasan sebelumnya), isi kolom pemetaannya |

Kuota dan batas Apps Script (waktu eksekusi, jumlah panggilan per hari) berlaku; pantau bila pengguna sudah banyak.

---

## 12. Masalah umum

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Tombol Google tidak muncul | skrip `gsi/client` terblokir; origin belum terdaftar | periksa konsol browser; samakan *Authorized JavaScript origins* persis dengan alamat |
| `origin_mismatch` | origin salah (ada path/garis miring, http vs https) | perbaiki di Cloud Console, tunggu beberapa menit |
| "Akun … belum terdaftar atau nonaktif" | email belum ada di M-AUTH / `aktif` FALSE / beda huruf | daftarkan email persis seperti akun Google |
| "Tidak dapat terhubung ke server" | `API_URL` salah atau deployment belum "Anyone" | cek URL `/exec` di browser; ulangi deploy |
| Kode diubah tetapi tidak berlaku | belum membuat *New version* | *Manage deployments → New version* |
| Kartu AMI tampil tetapi tombol "URL belum diatur" | URL modul kosong | Portal → Daftar Modul → isi URL |
| AMI: "Sesi tidak valid" tepat setelah Buka | `MAUTH_SECRET` atau `MAUTH_AUD` beda antara M-AUTH dan AMI | samakan kedua properti persis |
| AMI: "Kunci M-AUTH belum diatur" | `MAUTH_SECRET` kosong/kurang 16 karakter di AMI | isi di Script Properties AMI |
| AMI: "tidak memiliki peran yang dikenal" | pemetaan memberi peran di luar 12 peran AMI | perbaiki pemetaan (daftar *Peran valid* modul menolak nilai salah saat disimpan) |
| Pengguna masuk tetapi data kosong | ID unit di M-AUTH ≠ ID di AMI | samakan ID (langkah 6.1 dan 9.1) |
| Pengguna melihat terlalu banyak data (Dekan, Sekretaris Jurusan) | peran `viewer` di AMI v1.18 belum dibatasi lingkup | batasan yang diketahui; direncanakan di AMI v1.19 |
| "Server sibuk" | dua penulisan bersamaan | ulangi beberapa detik kemudian |

---

## 13. Lembar catatan (isi saat deploy)

| Item | Nilai |
|---|---|
| Akun pemilik Google | |
| Admin utama (dan cadangan) | |
| `CLIENT_ID` | |
| Alamat hosting portal | |
| Alamat hosting AMI | |
| Sheet M-AUTH Data (tautan) | |
| `URL_MAUTH` | |
| Sheet AMI Data (tautan) | |
| `URL_AMI_API` | |
| `MAUTH_SECRET` (simpan di pengelola kata sandi, **bukan** di repositori) | |
| Tanggal deploy / versi | M-AUTH 1.0 · AMI 1.18 |
