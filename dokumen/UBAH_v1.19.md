# Perubahan v1.19 (AMI) dan v1.1 (M-AUTH): sinkronisasi unit dari portal

- M-AUTH v1.1: aksi `unitSinkron` (hanya baca), dijaga token layanan (iss = id modul, aud = mauth-sync, umur maks 5 menit, HMAC dengan kunci modul).
- AMI v1.19: tombol "Sinkronkan dari portal" di Data Prodi (admin, mode mauth). Pratinjau dulu, lalu Terapkan.
- Yang disamakan: ID, nama, induk. Jenjang dan kategori tetap milik AMI. Tidak ada yang dihapus.
- Prodi baru wajib punya jenjang terbaca dari nama (S-1, S1, D3, Magister, Doktor, PPG, Spesialis, Profesi); jika tidak, dilewati dan dilaporkan.
- Script Property baru di AMI: `MAUTH_URL` (alamat /exec M-AUTH). Redeploy perlu otorisasi ulang (permintaan eksternal).
- Uji lokal (simulasi, belum di Google asli): sinkronisasi 31, regresi AMI semua lulus, M-AUTH 59, UI 7.
