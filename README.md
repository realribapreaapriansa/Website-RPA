# Website RPA

Website statis yang memakai Google Sheets sebagai penyimpanan dan Google Apps Script sebagai API.

## Konfigurasi Apps Script

URL Web App diatur pada `js/app-config.js`. `js/api-client.js` mengirim permintaan baca melalui GET dan aksi lainnya melalui POST `text/plain`.

Pastikan Apps Script sudah di-deploy sebagai Web App dan memiliki izin ke Spreadsheet yang benar. Jika project Apps Script terikat ke Spreadsheet, script dapat memakai Spreadsheet aktif; jika berdiri sendiri, atur ID Spreadsheet di project Apps Script.

Untuk memeriksa koneksi, buka URL Web App dengan `?action=ping`. Respons yang diharapkan berisi `"status":"success"`.

## Struktur frontend

- `index.html` adalah shell halaman dan memuat stylesheet serta script sesuai urutan dependensinya.
- `script.js` berisi state bersama, helper data, cache, dan notifikasi.
- File `js/*.js` lain membagi fitur ke modul buku tamu, visitor, navigasi, konten publik, admin, autentikasi, dashboard, dan chat. Pertahankan urutan pemuatan script di `index.html`.
- `style.css`, `css/public.css`, dan `css/auth.css` memisahkan gaya dasar, halaman publik, dan autentikasi.

Tidak diperlukan proses build untuk menjalankan frontend pada hosting statis.
