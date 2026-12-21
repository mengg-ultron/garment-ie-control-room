# Garment IE Control Room

React + Vite foundation for the Garment IE Control Room application.

## Development

```bash
npm install
npm run dev
```

Jika PowerShell memblokir `npm.ps1`, gunakan padanan Windows berikut:

```powershell
npm.cmd install
npm.cmd run dev
```

Tanpa Supabase, aplikasi tetap berjalan dalam mode demo. Form, filter, dan
ruang kerja pengukuran dapat dicoba, tetapi data tidak disimpan permanen.

## Deployment

The project is prepared for Vercel. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` in the Vercel project environment variables.

The first Supabase schema migration is available in
`../supabase/migrations/0001_initial_schema.sql`. Setelah environment variable
diisi, login, daftar studi, dan pembuatan studi baru menggunakan data Supabase.

Alur aktivasi data:

1. Jalankan migration pada Supabase SQL Editor.
2. Buat user pertama di Authentication > Users.
3. Buat satu baris `organizations` dan satu baris `profiles` yang memakai ID
   user tersebut. Detail SQL ada di `../supabase/README.md`.
4. Salin `.env.example` menjadi `.env.local`, lalu isi URL project dan
   publishable key.
