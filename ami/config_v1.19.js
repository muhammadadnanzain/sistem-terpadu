// config_v1.19.js — satu-satunya file yang perlu Anda sesuaikan di sisi frontend.
window.APP_CONFIG = {
  // URL Web App Apps Script (berakhiran /exec) setelah Deploy
  API_URL: 'https://script.google.com/macros/s/AKfycbx-SFH7AtlzZwgZ7GeIvfevyYb24XAaNy0_V86BWR7e_MrT6vZGBaN24FhvWygJwIUoHw/exec',
  // Mode masuk: 'google' (bawaan, Google Sign-In + sheet Users) atau 'mauth' (token dari portal/M-AUTH; backend: Script Property AUTH_MODE = mauth)
  AUTH_MODE: 'mauth',
  // OAuth Client ID (Web application) — HARUS sama dengan CLIENT_ID di 01_Inti_v1.19.gs. Dipakai bila AUTH_MODE = 'google'.
  GOOGLE_CLIENT_ID: '436540061691-7kmrc1l897odv6v2tsti1772l5tm8q9a.apps.googleusercontent.com',
  // Alamat portal untuk tombol "Masuk melalui portal". Dipakai bila AUTH_MODE = 'mauth'.
  PORTAL_URL: 'https://muhammadadnanzain.github.io/sistem-terpadu/portal/index_mauth_v1.1.html',
  NAMA_APP: 'Sistem AMI Hirarki'
};
