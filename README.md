# Website RPA

Website statis yang memakai Google Sheets sebagai penyimpanan dan Google Apps Script sebagai API.

## Konfigurasi Apps Script

URL Web App diatur pada `js/app-config.js`. `js/api-client.js` mengirim permintaan baca melalui GET dan aksi lainnya melalui POST `text/plain`.

Pastikan Apps Script sudah di-deploy sebagai Web App dan memiliki izin ke Spreadsheet yang benar. Jika project Apps Script terikat ke Spreadsheet, script dapat memakai Spreadsheet aktif; jika berdiri sendiri, atur ID Spreadsheet di project Apps Script.

Untuk memeriksa koneksi, buka URL Web App dengan `?action=ping`. Respons yang diharapkan berisi `"status":"success"`.

## Statistik dan gambar

Statistik Home dimuat secara asinkron agar request tidak menahan konten halaman; Home dan dashboard admin memakai cache data yang masih segar, lalu menyinkronkan ulang setiap 60 detik selama halaman aktif. Cache buku tamu dan akun dibatalkan setelah data baru disimpan agar statistik dan riwayat segera mengikuti Spreadsheet. URL gambar Google Drive dikonversi ke URL pratinjau; file tetap harus dapat diakses melalui tautan publik. Sinkronisasi ini hanya menyegarkan tampilan frontend, sehingga deployment Apps Script tetap harus terhubung ke Spreadsheet dan tab yang benar. Source Apps Script dikelola di [project DB_Website_RPA](https://script.google.com/home/projects/1gPOCU1ok1ZtbqFijOL2aplfzcomdycqDwLJpLM8_vm2fk8Pc5t5kqFeP/edit), terpisah dari repository ini.

Dashboard statistik pengunjung juga membaca data profil dari `Visitor_Attendance` dan `Users` untuk demografi, serta mencatat perpindahan halaman, durasi aktif, jenis perangkat, dan perkiraan negara/kota ke tab `Analytics`. Negara/kota dicari otomatis dari IP jaringan saat halaman publik atau buku tamu dibuka melalui endpoint publik `https://ipwho.is/`, dengan respons dibatasi ke negara dan kota. Lookup IP adalah perkiraan jaringan (bisa tidak tepat atau tidak mencantumkan kota); browser tidak meminta akses GPS. Hasil lookup disertakan juga saat submit buku tamu. Tab `Analytics` menggunakan header `AnalyticsID`, `Timestamp`, `Page`, `DurationSeconds`, `DeviceType`, `EventType`, `SessionID`, `Country`, dan `City`; tab `Visitor_Attendance` menyimpan `Country` dan `City` setelah kolom `LocationIP`. Apps Script mengizinkan pembacaan publik dan penyisipan event ke `Analytics`, sementara handler `attendance` memetakan `country` dan `city` ke buku tamu. Durasi satu halaman disimpan saat pengunjung berpindah halaman atau meninggalkan website.

## Chat pribadi

Frontend menyediakan ruang Global publik, ruang khusus dengan admin, dan ruang anggota-ke-anggota yang dipisahkan per pasangan kontak. Profil chat (nama tampilan dan avatar emoji) disimpan lokal di browser; pesan baru menyertakan profil tersebut. Namun, perlindungan privasi yang sebenarnya harus diterapkan di Google Apps Script: validasi sesi pengirim dan batasi pembacaan `Live_Chat` berdasarkan kontak/ruang percakapannya sebelum mengirim respons. Kode Apps Script tidak tersedia di repository ini, jadi penyaringan frontend saja tidak dapat mencegah pengguna memeriksa respons API yang berisi pesan lain.

## Struktur frontend

- `index.html` adalah shell halaman dan memuat stylesheet serta script sesuai urutan dependensinya.
- `script.js` berisi state bersama, helper data, cache, dan notifikasi.
- File `js/*.js` lain membagi fitur ke modul buku tamu, visitor, navigasi, konten publik, admin, autentikasi, dashboard, dan chat. Pertahankan urutan pemuatan script di `index.html`.
- `style.css`, `css/public.css`, dan `css/auth.css` memisahkan gaya dasar, halaman publik, dan autentikasi.

Tidak diperlukan proses build untuk menjalankan frontend pada hosting statis.
