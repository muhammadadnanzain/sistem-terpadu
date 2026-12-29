# Perubahan Portal v1.2 / M-AUTH v1.2 (AMI tidak berubah, tetap v1.19)

Halaman status dan galat (`shared/ui_status_v1.0.js`), dipakai portal:
- Splash screen, onboarding/panduan (sekali per pengguna; tombol "Panduan")
- Skeleton dan spinner; halaman galat offline, timeout (30 dtk), jaringan, 500, gagal dengan "Coba lagi"
- Dashboard ringkasan admin; 404 (`404.html`); landing (`index.html`) dengan status sistem
- Mode pemeliharaan: Admin Utama mengaktifkan di Dashboard portal; backend M-AUTH menolak non-Admin Utama (MAINTENANCE) dan portal menampilkan halaman pemeliharaan.

Backend: M-AUTH v1.2 (aksi `status` publik, `maintSave`).
Semua uji adalah simulasi lokal.

## AMI v1.20 (hanya frontend; backend AMI tetap v1.19)
AMI membaca status pemeliharaan dari M-AUTH (`status`), diatur oleh Admin Utama di Dashboard portal.
Non-admin melihat halaman pemeliharaan beserta pesan; admin tetap bisa masuk dan melihat banner. Ditambah splash, panduan, skeleton, dan halaman galat.
