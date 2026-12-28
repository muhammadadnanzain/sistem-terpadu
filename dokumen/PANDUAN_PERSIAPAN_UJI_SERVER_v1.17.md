# Panduan Persiapan dan Pengujian di Webserver Statis Sebenarnya (AMI v1.17)

Tujuan: memastikan sistem berjalan di lingkungan nyata (domain HTTPS + Google Apps Script + Google Sign-In) sebelum dipakai resmi. Seluruh pengujian sebelumnya hanya simulasi lokal.

## A. Persiapan

### A1. Akun dan pembagian tanggung jawab
- [ ] Tentukan **akun Google pemilik** (disarankan akun institusi/akun bersama LPM, bukan akun pribadi) untuk Sheet, Apps Script, dan Google Cloud project.
- [ ] Tentukan **admin sistem** (minimal 2 orang) dan **penguji** per peran (lihat bagian D).
- [ ] Siapkan **Sheet percobaan terpisah** dari Sheet produksi. Jangan menguji di data asli.

### A2. Webserver statis
Syarat: **HTTPS** dengan domain tetap (Google Sign-In tidak berfungsi dari `file://`). Pilih salah satu:

| Opsi | Catatan |
|---|---|
| GitHub Pages / Netlify / Cloudflare Pages | Gratis, HTTPS otomatis, mudah diperbarui |
| Hosting kampus (Apache/Nginx/cPanel) | Pastikan sertifikat HTTPS valid; unggah lewat FTP/SSH |

Berkas yang diunggah: `index_v1.17.html` dan `config_v1.17.js` (boleh diganti nama menjadi `index.html`/`config.js`; bila diganti, ubah juga referensi `<script src>` di dalam index). Catat alamat akhir, mis. `https://ami.contoh.ac.id/`.

Bila memakai Nginx/Apache, pastikan:
- Berkas disajikan sebagai `text/html` dan `application/javascript`.
- Caching tidak terlalu lama untuk `config.js`/`index.html` (mis. `Cache-Control: no-cache`), agar pembaruan langsung terlihat.
- Tidak ada aturan yang memblokir pemuatan skrip `https://accounts.google.com/gsi/client`. Bila server mengirim header **Content-Security-Policy**, izinkan `accounts.google.com`, `script.google.com`, dan `script.googleusercontent.com`.

### A3. Google Cloud: OAuth Client ID
1. Buka Google Cloud Console → pilih/buat project → **APIs & Services → OAuth consent screen**.
2. Tipe pengguna: *Internal* bila akun institusi Google Workspace, atau *External* bila tidak. Isi nama aplikasi dan email dukungan.
3. Bila *External* dan status **Testing**: tambahkan semua akun penguji ke **Test users** (hanya akun ini yang bisa login; batas jumlahnya terbatas). Ubah ke *In production* saat siap dipakai luas.
4. **Credentials → Create credentials → OAuth client ID → Web application.**
5. **Authorized JavaScript origins**: isi `https://ami.contoh.ac.id` (tanpa garis miring akhir, tanpa path). Tambahkan juga `http://localhost:8000` bila ingin menguji dari komputer sendiri. Perubahan dapat butuh beberapa menit untuk berlaku.
6. Salin **Client ID**.

### A4. Apps Script dan Sheet
1. Buat Google Sheet baru → *Extensions → Apps Script*.
2. Tempel `Code_v1.17.gs`; isi `CLIENT_ID` dengan Client ID dari A3.
3. Jalankan `setupSheets`, setujui semua izin (termasuk Drive). Untuk uji, jalankan juga `isiDataContoh`.
4. **Deploy → New deployment → Web app**: *Execute as* = **Me**, *Who has access* = **Anyone**. Salin URL `/exec`.
5. Setiap mengubah kode: **Manage deployments → Edit → Version: New version → Deploy** (URL tetap sama).
6. Sheet **Config**: isi `NAMA_INSTITUSI`, `TAHUN_AKTIF`, `TAHUN_LIST`, `PUBLIC_LEVEL`.
7. Sheet **Users**: daftarkan email penguji dengan peran masing-masing (`email, nama, role, prodi_id, jurusan_id, fakultas_id, aktif`). Pastikan `aktif` bernilai TRUE dan email huruf-kecil sama persis dengan akun Google.

### A5. Konfigurasi frontend
Edit `config_v1.17.js`:
```js
window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec',
  GOOGLE_CLIENT_ID: '<sama dengan CLIENT_ID di Code>',
  NAMA_APP: 'Sistem AMI Hirarki'
};
```
Unggah ke server, lalu buka dengan **jendela penyamaran/incognito** (menghindari cache lama).

## B. Uji Asap (15 menit, wajib lulus sebelum lanjut)

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka alamat situs | Halaman muat tanpa galat; dashboard umum tampil |
| 2 | Buka konsol browser (F12 → Console/Network) | Tidak ada galat merah; `config.js` terbaca (200) |
| 3 | Tombol "Masuk dengan Google" muncul | Muncul. Bila tidak: cek origin (A3), Client ID, CSP |
| 4 | Login dengan akun Admin terdaftar | Masuk; tab Admin tampil |
| 5 | Login dengan akun yang tidak terdaftar | Ditolak dengan pesan jelas |
| 6 | Tab Network: permintaan ke `script.google.com/.../exec` | Status 200, respons JSON `ok:true` |
| 7 | Ganti Tahun, buka Dashboard | Data tampil |

Bila langkah 6 gagal: pastikan deploy "Anyone", URL berakhiran `/exec` (bukan `/dev`), dan sudah *New version* setelah perubahan kode.

## C. Uji Fungsional per Peran

Siapkan satu penguji per peran. Gunakan data contoh (`isiDataContoh`). Tandai Lulus/Gagal dan catat tangkapan layar bila gagal.

### C1. Admin
- [ ] Pengguna: tambah, ubah peran, nonaktifkan, lalu login ulang sebagai pengguna itu
- [ ] Hak Akses: cabut satu izin dari peran uji, pastikan tab hilang; kembalikan
- [ ] Data Prodi: tambah prodi; impor CSV kecil
- [ ] Format Borang: periksa format terpilih otomatis per jenjang
- [ ] Kelola Butir: tambah butir tiap tipe (skala, pilihan, angka, teks); impor; salin antartahun
- [ ] Penugasan Audit: tetapkan dua auditor + tanggal; impor/salin dari tahun lain
- [ ] Buka kembali borang berstatus Disahkan (alasan wajib)

### C2. Enumerator (prodi, jurusan, fakultas, universitas — uji minimal prodi dan satu lingkup lain)
- [ ] Mengisi borang semua tipe butir, Simpan draft, tutup, buka lagi (data tetap)
- [ ] Ajukan ke Auditor; pastikan isian terkunci
- [ ] Setelah ditolak/dikembalikan: status Perlu revisi, alasan tampil, dapat diedit dan diajukan lagi
- [ ] Manajemen unit: ubah profil/akreditasi, tambah pimpinan (cek tolak tumpang tindih), tambah dokumen dengan tautan Drive **tanpa mengisi ukuran** (ukuran otomatis terisi) dan dengan ukuran manual
- [ ] Tidak dapat mengubah data unit lain

### C3. Auditor
- [ ] Hanya melihat unit yang ditugaskan (Tugas Audit)
- [ ] Cetak lembar audit; isi nilai audit; Salin semua dari isian; Simpan audit
- [ ] Catat temuan; Selesai audit & kirim ke Supervisor
- [ ] Tidak dapat mengubah nilai audit setelah dikirim

### C4. Supervisor
- [ ] Menyetujui tanpa skor kinerja → ditolak sistem (skor 1–4 wajib)
- [ ] Setujui; Kembalikan ke Auditor (alasan wajib); Tolak ke Enumerator (alasan wajib)
- [ ] Hasil Audit Auditor menampilkan skor kinerja

### C5. Koordinator, Kajur, Wadek, Warek
- [ ] Jalur persetujuan sesuai tingkat: prodi (Koordinator→Kajur→Wadek→Warek), jurusan (Kajur→Wadek→Warek), fakultas (Wadek→Warek), universitas (Warek)
- [ ] Hanya melihat lingkup sesuai peran
- [ ] Persetujuan terakhir → status **Disahkan**; skor resmi tampil di rekap

### C6. Viewer
- [ ] Hanya dashboard progres; tidak ada tab lain

### C7. Laporan lintas peran
- [ ] Rekap Universitas, Rekap per Format, Pohon Unit, Perhitungan Borang: angka cocok dengan hitungan manual pada 1–2 unit contoh (skor = rata-rata tertimbang × 4)
- [ ] Riwayat Audit menampilkan semua tahun di `TAHUN_LIST`; unduh CSV dan buka di Excel
- [ ] Tindak lanjut: catat temuan → isi tindakan → selesai → verifikasi/tolak
- [ ] Cetak (PDF dari browser) rapi untuk lembar audit dan riwayat

## D. Uji Keamanan dan Ketahanan
- [ ] Akun Google tidak terdaftar tidak dapat masuk dan tidak dapat memanggil API
- [ ] Pengguna dinonaktifkan di sheet `Users` langsung ditolak pada permintaan berikutnya
- [ ] Peran terbatas tidak bisa membuka unit di luar cakupan (coba ganti unit lewat dashboard)
- [ ] Isi sel dengan `=1+1` pada kolom teks; di Sheet tampil sebagai teks (diawali apostrof), bukan rumus
- [ ] Dua pengguna menyimpan bersamaan: tidak ada data hilang (uji dua browser)
- [ ] Token kedaluwarsa (biarkan sesi >1 jam): aplikasi meminta login ulang tanpa merusak data

## E. Uji Kinerja
- [ ] Impor data sekitar jumlah unit sebenarnya (puluhan–ratusan unit) di Sheet percobaan
- [ ] Waktu muat dashboard, Riwayat Audit, Tugas Audit: catat (acuan wajar: beberapa detik; bila >10–15 detik, laporkan)
- [ ] Perhatikan kuota Apps Script (waktu eksekusi, jumlah permintaan per hari) pada Executions di editor
- [ ] Uji dengan 5–10 pengguna bersamaan (mis. sesi uji bersama)

## F. Kriteria Lulus (rilis percontohan)
1. Semua uji asap (B) lulus.
2. Semua alur C lulus tanpa galat yang menghilangkan/merusak data.
3. Tidak ada kelemahan pada D.
4. Waktu respons pada E dapat diterima pengguna.
5. Admin dapat memulihkan data dari cadangan (uji sekali: *File → Make a copy* atau *Version history*).

## G. Cadangan dan Rilis
- Buat salinan Sheet sebelum setiap pembaruan kode; beri nama dengan tanggal dan versi.
- Pembaruan kode: simpan kode lama, tempel kode baru, deploy *New version*; bila bermasalah, kembali ke versi sebelumnya lewat *Manage deployments*.
- Pembaruan frontend: unggah `index`/`config` baru; bila memakai nama berversi, ubah tautan di halaman induk; uji ulang di incognito.
- Setelah lulus: kosongkan data contoh (atau buat Sheet produksi baru dengan `setupSheets` tanpa `isiDataContoh`), impor data asli, daftarkan pengguna sebenarnya, dan ganti status OAuth ke *In production* bila perlu.

## H. Masalah Umum
| Gejala | Penyebab/solusi |
|---|---|
| `origin_mismatch` / tombol Google tidak jalan | Origin belum/tidak tepat di Credentials (skema, domain, tanpa `/` akhir); tunggu beberapa menit |
| "Access blocked" saat login | Aplikasi *Testing* dan akun belum jadi Test user |
| Galat CORS/jaringan pada `/exec` | Deploy bukan "Anyone", URL `/dev`, atau belum New version |
| Respons berisi halaman login Google | Akses Web App tidak "Anyone" |
| "Akun tidak terdaftar" | Email/peran/aktif di `Users` salah |
| Perubahan kode tidak terlihat | Belum New version; cache browser (uji di incognito) |
| Ukuran dokumen kosong | Izin Drive belum disetujui, berkas tak terbaca pemilik skrip, atau Google Docs/Sheets/Slides |
| Lambat | Terlalu banyak data per sheet; cek Executions; laporkan untuk optimasi |

## I. Lembar Catatan Uji (salin per sesi)
```
Tanggal:            Penguji:           Peran:
Versi kode/index:   Browser/perangkat:
No uji | Lulus/Gagal | Catatan/tangkapan layar
```
Kirim hasil Gagal ke pengembang untuk perbaikan pada v1.18.
