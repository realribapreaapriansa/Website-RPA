# Website RPA — Firebase Spark

Website statis dan Firestore tetap menggunakan paket gratis Firebase Spark. API Node.js dijalankan di Vercel Hobby, sedangkan email OTP dikirim melalui Resend Free. Proyek ini tidak memakai Cloud Functions atau Firebase Storage.

## Batas layanan gratis

- Firestore Spark memiliki kuota harian; jika kuota terlampaui, permintaan dapat ditolak sampai kuota pulih.
- Vercel Hobby hanya untuk proyek personal/non-komersial dan memiliki batas penggunaan. Saat batas tercapai, fungsi dapat berhenti merespons sampai periode berikutnya.
- Resend Free memiliki batas kirim email harian dan bulanan. Domain pengirim harus diverifikasi melalui DNS.
- Upload file dinonaktifkan. Admin dapat menempel tautan publik untuk gambar/dokumen. Foto kamera wajah hanya diproses di browser; descriptor untuk pencocokan wajah disimpan di koleksi `Users` yang hanya dapat diakses API tepercaya.
- Tautan lama dari Firebase Storage mungkin tidak dapat dibuka pada paket Spark.

## Persiapan Firebase

1. Pilih project `website-rpa-519cc` di [Firebase Console](https://console.firebase.google.com/).
2. Pastikan **Firestore Database** sudah dibuat. Paket Spark cukup; pilih Production mode dan lokasi `asia-southeast1` jika database belum dibuat. Lokasi database tidak dapat diubah kemudian.
3. Jangan aktifkan Cloud Functions atau Firebase Storage untuk arsitektur ini. Firestore Rules menolak akses browser langsung; API Vercel memakai service account.
4. Di [Google Cloud Console](https://console.cloud.google.com/), pilih project yang sama, lalu buka **IAM & Admin → Service Accounts**:
   - Buat service account bernama `website-rpa-api`.
   - Beri role **Cloud Datastore User**.
   - Buat dan unduh key JSON.
   - Simpan file dengan aman di luar repository; jangan kirim ke siapa pun atau commit ke Git.

## Email OTP dengan Resend

1. Buat akun di [Resend](https://resend.com/) dan tambahkan domain yang Anda miliki.
2. Tambahkan record DNS yang diberikan Resend ke pengelola domain, lalu tunggu sampai status domain terverifikasi.
3. Buat API key Resend. Untuk `EMAIL_FROM`, gunakan alamat email saja (tanpa nama tampilan), misalnya `noreply@domain-anda.com`.

Resend Free memiliki batas kuota. Jika kuota atau verifikasi domain belum siap, pengiriman OTP tidak akan berfungsi.

## Deploy API ke Vercel

1. Pasang Node.js 22, lalu buka PowerShell di folder project:

   ```powershell
   cd D:\Website-RPA
   npm install
   npm install -g vercel
   vercel login
   vercel
   ```

   Saat diminta, buat project baru dan gunakan folder utama sebagai Root Directory.
2. Di dashboard Vercel, buka **Project → Settings → Environment Variables**, lalu tambahkan untuk Production:

   | Nama | Nilai |
   | --- | --- |
   | `FIREBASE_SERVICE_ACCOUNT_JSON` | Seluruh isi key JSON service account |
   | `RESEND_API_KEY` | API key dari Resend |
   | `EMAIL_FROM` | Alamat pengirim dari domain terverifikasi |
   | `FRONTEND_ORIGINS` | `https://website-rpa-519cc.web.app,https://website-rpa-519cc.firebaseapp.com` |

   Jika memakai domain website sendiri, tambahkan origin tersebut ke `FRONTEND_ORIGINS`, dipisahkan koma tanpa garis miring di akhir. Jangan masukkan rahasia ke file source code.
3. Deploy ulang dari folder project:

   ```powershell
   vercel --prod
   ```

4. Endpoint API akan berbentuk `https://nama-project-anda.vercel.app/api/index`. Ganti nilai `RPA_API_URL` di `js/firebase-config.js` dengan endpoint Vercel yang sebenarnya.

## Deploy website dan Firestore Rules

Pasang Node.js 22 atau lebih baru dan Firebase CLI, lalu jalankan dari PowerShell di folder project:

```powershell
cd D:\Website-RPA
npm install
npm install -g firebase-tools
firebase login
firebase use website-rpa-519cc
firebase deploy --only firestore:rules,hosting
```

Setelah deploy selesai, buka URL Hosting. Uji `https://nama-project-anda.vercel.app/api?action=ping`; hasil yang diharapkan berisi `"status":"success"`. Kemudian uji kirim OTP, buku tamu, registrasi, login, pemulihan akun, serta halaman admin.

## Admin pertama

Daftar melalui website dengan email yang dapat menerima OTP. Setelah akun tercatat, buka **Firestore Database → Data → Users**, cari dokumen akun Anda, lalu ubah field `Role` menjadi string `SuperAdmin`. Logout dan login kembali. Akun baru selalu dibuat sebagai `Visitor`.

## Impor CSV dari spreadsheet

Ekspor tab yang diperlukan sebagai CSV UTF-8 dengan header sesuai skema pada `functions/src/config.js`. Letakkan di `functions/data` dengan nama koleksi canonical, misalnya `Portfolio.csv`. Jangan impor koleksi OTP atau sesi.

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\path\ke\service-account.json'
npm run import:csv -- .\functions\data
```

Importer menolak ID kosong dan menghentikan proses jika menemukan dokumen yang sudah ada, agar data tidak tertimpa. Hapus atau amankan key service account setelah impor selesai.
