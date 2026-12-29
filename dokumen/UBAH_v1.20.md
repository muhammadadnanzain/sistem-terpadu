# Perubahan v1.20 (AMI) / Portal v1.2 / M-AUTH v1.2

Halaman status dan galat bersama (`shared/ui_status_v1.0.js`):
- Splash screen, onboarding/panduan (sekali per pengguna, tombol "Panduan" untuk membuka lagi)
- Skeleton screen dan spinner saat memuat
- Halaman galat: offline, timeout (30 dtk, `window.UIS_TIMEOUT_MS`), jaringan, server (500), gagal; tombol "Coba lagi"
- Halaman 404 (`404.html`), landing page (`index.html`) dengan status sistem
- Dashboard ringkasan di portal untuk admin
- Mode pemeliharaan: Admin Utama mengaktifkan di Dashboard portal. M-AUTH menolak non-Admin Utama (kode MAINTENANCE); AMI dan portal menampilkan halaman pemeliharaan.

Backend: M-AUTH v1.2 (aksi `status` publik, `maintSave`). Backend AMI tetap v1.19.
Catatan: sesi AMI yang sudah terbit tetap berlaku hingga 60 menit. Semua uji adalah simulasi lokal.
