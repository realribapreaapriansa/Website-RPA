# Website RPA — Google Sheets + Apps Script

Database website menggunakan Google Sheets, dan API dijalankan oleh Google Apps Script. Domain serta hosting website yang sudah ada tidak diubah oleh konfigurasi ini.

## Yang digunakan website

- **Google Sheets** menyimpan data website.
- **Google Apps Script** membaca/menulis Spreadsheet, mengirim OTP melalui Gmail, dan mengelola file di Google Drive.
- **Hosting website yang sudah terpasang** tetap digunakan; perubahan ini tidak mengubah DNS atau domain.

Firebase Firestore, Vercel API, dan Resend tidak diperlukan untuk alur database ini. Jangan hapus project atau kredensial lama sebelum website selesai diuji.

## URL Apps Script

URL Web App lama sudah diatur di `js/app-config.js`. `js/api-client.js` memakai GET untuk membaca data dan POST `text/plain` untuk aksi lain agar sesuai dengan endpoint Apps Script.

Jika URL lama tidak lagi aktif:

1. Buka project Google Apps Script yang terhubung ke Spreadsheet website.
2. Pilih **Deploy → Manage deployments** dan periksa deployment tipe **Web app**.
3. Jika perlu, edit deployment atau buat deployment baru dengan **Execute as: Me** dan akses **Anyone**.
4. Salin URL Web App yang berakhiran `/exec` ke `window.RPA_API_URL` di `js/app-config.js`.
5. Saat Google meminta izin, izinkan Apps Script mengakses Spreadsheet, Drive, dan mengirim email.

Pastikan Apps Script terhubung ke Spreadsheet yang benar. Bila project Apps Script berdiri sendiri, isi `SPREADSHEET_ID` pada `APP_CONFIG` dengan ID Spreadsheet; bila script terikat pada Spreadsheet yang benar, pengaturan itu dapat dibiarkan kosong.

## Memeriksa API

Buka URL Web App dengan `?action=ping`. Respons yang diharapkan berisi `"status":"success"` dan pesan `"RPA Studio API Active"`. Setelah itu uji pemuatan halaman, buku tamu, OTP, login, dan perubahan konten admin.

Setelah perubahan source code, commit dan push melalui GitHub Desktop agar hosting website yang sudah terhubung dapat memperbarui file.
