# Panduan Deploy Gratis (Tanpa Kartu Kredit) — Vercel Full-Stack

Panduan ini menjelaskan cara deploy **100% gratis tanpa kartu kredit** untuk project **Kidney Disease Indicator Classification (NephroAI)** menggunakan **Vercel Hobby** dengan 2 project dari repository GitHub yang sama (`backend/` dan `frontend/`).

---

## Mengapa Vercel untuk Keduanya?
- **Tanpa kartu kredit:** Akun Vercel Hobby ($0/bulan) tidak memerlukan kartu kredit.
- **RAM 2 GB gratis untuk ML backend:** Runtime Container pada Vercel Hobby menyediakan **2 GB RAM / 1 vCPU** (jauh lebih lega dari 512 MB), cukup untuk memuat `scikit-learn`, `xgboost`, `shap`, dan `random_forest.joblib` (~14,3 MB) + cache analitik (~1,6 MB).
- **Sistem library lengkap:** File **`backend/Dockerfile.vercel`** memasang `libgomp1` yang dibutuhkan `xgboost` di Linux serta mendengarkan port `$PORT` (default `80`).
- **Arsitektur aman:** Browser tetap memanggil `/api/*` di Project Frontend Next.js, yang meneruskan request secara server-side lewat `BACKEND_API_URL` ke Project Backend FastAPI.

> **Catatan Batas Vercel Hobby:**
> - Container di Vercel bersifat *stateless* dan otomatis *scale to zero* setelah ~5 menit tanpa trafik (*cold start* beberapa detik saat bangun kembali). Proxy Next.js sudah memakai timeout `75000 ms`.
> - Pastikan `BACKEND_API_URL` diisi **URL Production** backend (`https://<backend-project>.vercel.app`), **bukan** URL Preview deployment (karena URL Preview dilindungi Vercel Authentication secara default).

---

## Langkah 1 — Deploy Backend FastAPI di Vercel

1. Masuk ke [Vercel Dashboard → New Project](https://vercel.com/new) menggunakan akun GitHub Anda.
2. Pilih **Import** pada repository **`Sefrinhs/indikatorginjal`**.
3. Atur konfigurasi berikut:
   - **Project Name:** misalnya `indikatorginjal-api`
   - **Root Directory:** klik **Edit** → pilih **`backend`** *(wajib, agar Vercel membaca `backend/Dockerfile.vercel`)*
4. Buka **Environment Variables**, tambahkan:
   - `ENABLE_API_DOCS` = `false`
   - `ALLOWED_ORIGINS` = `http://localhost:3000` *(akan diperbarui dengan URL frontend pada Langkah 3)*
5. Klik **Deploy** dan tunggu proses build container selesai.
6. Setelah status **Ready**, salin **Domain Production** backend Anda (misal `https://indikatorginjal-api.vercel.app`), lalu uji di browser:
   `https://<domain-backend-anda>/api/health`
   Pastikan muncul JSON dengan `"status": "ok"` dan ketiga model termuat.

---

## Langkah 2 — Deploy Frontend Next.js di Vercel

1. Buka kembali [Vercel Dashboard → New Project](https://vercel.com/new).
2. Pilih **Import** repository **`Sefrinhs/indikatorginjal`** lagi.
3. Atur konfigurasi berikut:
   - **Project Name:** misalnya `indikatorginjal`
   - **Framework Preset:** `Next.js`
   - **Root Directory:** klik **Edit** → pilih **`frontend`** *(wajib)*
4. Buka **Environment Variables**, tambahkan:
   - `BACKEND_API_URL` = `https://<domain-backend-anda>` *(URL Production dari Langkah 1, tanpa garis miring `/` di akhir)*
   - `BACKEND_TIMEOUT_MS` = `75000` *(opsional, nilai default sudah `75000`)*
   - Pastikan **`NEXT_PUBLIC_API_URL` TIDAK diisi (kosong)**.
5. Klik **Deploy** dan tunggu build Next.js selesai.

---

## Langkah 3 — Update CORS & Verifikasi Live

1. Salin **Domain Production** frontend Anda dari Langkah 2 (misal `https://indikatorginjal.vercel.app`).
2. Buka Project Backend (`indikatorginjal-api`) → **Settings → Environment Variables** → ubah nilai `ALLOWED_ORIGINS` menjadi URL frontend Anda (`https://indikatorginjal.vercel.app`), lalu **Redeploy** deployment terakhir backend.
3. Uji website live di browser:
   - `https://<domain-frontend-anda>/api/health` → harus HTTP `200` dengan `"status": "ok"`.
   - Buka **`/classify`**, pilih salah satu preset NHANES, jalankan klasifikasi → pastikan masuk ke **`/result`** lengkap dengan probabilitas 3 algoritma dan grafik SHAP waterfall.
   - Cek **`/performance`**, **`/shap`**, **`/about`**, serta ginjal 3D di **`/`**.

---

## Alternatif Hosting Lain (Docker / VPS / Render)

- **Render (`render.yaml`):** Blueprint sudah tersedia di [`render.yaml`](../render.yaml) (`plan: free`, 512 MB RAM), namun Render dapat meminta verifikasi kartu kredit ($1 otorisasi sementara) saat membuat Blueprint/akun tertentu.
- **Docker Compose Lokal / Cloud VM:** Gunakan `docker compose up --build -d` di root project (lihat [`docker-compose.yml`](../docker-compose.yml)).
