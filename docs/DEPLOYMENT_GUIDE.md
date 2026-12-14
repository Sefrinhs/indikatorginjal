# Panduan Deploy Gratis — NephroAI (Vercel + Render)

Panduan ini menyiapkan publikasi gratis project **Kidney Disease Indicator Classification (NephroAI)** menggunakan arsitektur **Split Hosting**:
- **Frontend (`frontend/`) → Vercel Hobby (Gratis):** menjalankan Next.js dan meneruskan permintaan `/api/*` secara server-side ke backend melalui `BACKEND_API_URL`.
- **Backend (`backend/`) → Render Free Web Service (Gratis, Docker):** menjalankan FastAPI + pipeline `.joblib` (`Logistic Regression`, `Random Forest`, `XGBoost`) + `SHAP` menggunakan `backend/Dockerfile` yang dikonfigurasi di `render.yaml`.

> **Catatan Sumber Daya Free Tier:**
> - **Render Free** menyediakan **512 MB RAM**, **0.1 vCPU**, dan akan *sleep* otomatis setelah **15 menit** tanpa trafik (*cold start* sekitar **30–60 detik** pada permintaan pertama setelah *sleep*).
> - **Koyeb Free** dapat dipakai sebagai alternatif dengan spesifikasi serupa (**512 MB RAM**, **0.1 vCPU**, *sleep* setelah 1 jam tanpa trafik) memakai `backend/Dockerfile`.
> - Proxy Next.js (`frontend/src/lib/backendProxy.ts`) telah dikonfigurasi dengan timeout default **75.000 ms (75 detik)** agar permintaan pertama tetap menunggu kontainer backend selesai bangun.

---

## Langkah 1 — Push Project ke GitHub

Jika repository Git lokal sudah diinisialisasi (`main`), buat **repository baru** (kosong, tanpa `README`/`.gitignore` tambahan) di [GitHub](https://github.com/new), lalu jalankan di terminal folder project:

```powershell
git remote add origin https://github.com/<username-anda>/<nama-repo>.git
git push -u origin main
```

**Catatan keamanan & ukuran file:**
- File `.gitignore` sudah mengecualikan `backend/.venv/`, `frontend/node_modules/`, `frontend/.next/`, serta file `.env*` lokal agar tidak ikut terunggah.
- Artefak penelitian (`backend/hasil_tahap3_modeling/*.joblib` total ~15 MB, dataset CSV ~500 KB, dan `backend/cache/analytics_cache_v1.json` ~1,6 MB) tetap disertakan karena dibutuhkan langsung oleh `backend/Dockerfile` dan berada jauh di bawah batas 100 MB per file GitHub.

---

## Langkah 2 — Deploy Backend di Render (Gratis)

File **`render.yaml`** di root repository sudah disiapkan untuk membangun container `backend/Dockerfile`.

### Opsi 2A — Menggunakan Blueprint (`render.yaml`, disarankan)
1. Masuk ke [Render Dashboard](https://dashboard.render.com/) menggunakan akun GitHub Anda.
2. Klik **New + → Blueprint**.
3. Pilih repository GitHub project Anda. Render otomatis membaca `render.yaml` (`nephroai-backend`, runtime `docker`, plan `free`, `dockerfilePath: ./backend/Dockerfile`, `healthCheckPath: /api/health`).
4. Klik **Deploy Blueprint** dan tunggu proses build Docker selesai.
5. Setelah status **Live**, salin URL publik backend Anda, misalnya:
   `https://nephroai-backend.onrender.com`
6. Uji endpoint kesehatan di browser:
   `https://<url-backend-anda>/api/health`
   Pastikan muncul JSON dengan `"status": "ok"` dan ketiga model termuat.

### Opsi 2B — Manual Web Service (jika tidak memakai Blueprint)
1. Klik **New + → Web Service** dan hubungkan repository GitHub Anda.
2. Isi pengaturan berikut:
   - **Language / Runtime:** `Docker`
   - **Root Directory:** `backend` *(Dockerfile Path otomatis `./Dockerfile`)*
   - **Instance Type:** `Free`
   - **Health Check Path:** `/api/health`
3. Tambahkan Environment Variables:
   - `ENABLE_API_DOCS` = `false`
   - `ALLOWED_ORIGINS` = `http://localhost:3000` *(akan diperbarui setelah Vercel live)*

---

## Langkah 3 — Deploy Frontend di Vercel (Gratis)

1. Masuk ke [Vercel Dashboard](https://vercel.com/new) menggunakan akun GitHub Anda.
2. Klik **Add New... → Project**, lalu **Import** repository GitHub Anda.
3. Pada bagian konfigurasi:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** klik **Edit** → pilih **`frontend`** *(wajib karena Next.js berada di subfolder `frontend/`)*.
4. Buka bagian **Environment Variables**, tambahkan:
   - `BACKEND_API_URL` = `https://<url-backend-render-anda>` *(tanpa garis miring `/` di akhir)*
   - `BACKEND_TIMEOUT_MS` = `75000` *(opsional, nilai default sudah `75000`)*
   - Pastikan **`NEXT_PUBLIC_API_URL` TIDAK diisi (biarkan kosong)** agar browser memanggil `/api/*` milik Vercel dan tidak memanggil backend secara langsung.
5. Klik **Deploy** dan tunggu proses build selesai.

---

## Langkah 4 — Hubungkan Domain & Verifikasi End-to-End

1. Setelah Vercel selesai deploy, salin URL domain Vercel Anda (misalnya `https://nephroai.vercel.app`).
2. Kembali ke **Render Dashboard → `nephroai-backend` → Environment**, ubah nilai `ALLOWED_ORIGINS` menjadi URL Vercel Anda (misal `https://nephroai.vercel.app`), lalu simpan (*Save & Deploy*).
3. Buka website Vercel Anda dan lakukan pengecekan:
   - Buka `https://<domain-vercel-anda>/api/health` → harus mengembalikan HTTP `200` dan JSON status backend.
   - Buka halaman **Klasifikasi (`/classify`)**, pilih salah satu preset NHANES, jalankan klasifikasi → pastikan berpindah ke **`/result`** dengan probabilitas ketiga model dan SHAP waterfall.
   - Periksa **Performa Model (`/performance`)**, **SHAP (`/shap`)**, **Tentang (`/about`)**, serta interaksi **Ginjal 3D** di Beranda (`/`).

---

## Langkah 5 — Troubleshooting Free Tier

- **Request pertama gagal atau terasa lama (30–60 detik):**  
  Pada Render Free, backend masuk mode *sleep* setelah 15 menit tanpa trafik. Tunggu ~30–60 detik lalu klik kirim ulang. Untuk demonstrasi ke dosen, buka `https://<domain-vercel-anda>/api/health` beberapa detik sebelum presentasi dimulai agar backend sudah *warm*.
- **Error `502` / `504` di Vercel:**  
  Pastikan `BACKEND_API_URL` di Vercel memakai `https://` tanpa `/` di belakang, dan cek tab **Logs** pada Render untuk memastikan server FastAPI berjalan tanpa `Out of Memory`.
- **Alternatif jika RAM 512 MB di Render Free terasa sempit saat beban puncak:**  
  Kombinasi `scikit-learn` + `xgboost` + `shap` + `random_forest.joblib` (~14,3 MB) + cache analitik (~1,6 MB) cukup padat untuk 512 MB RAM. Jika log Render menunjukkan *memory limit exceeded*, jalankan backend via `docker compose up --build -d` pada VPS/VM minimal 1 GB RAM atau gunakan layanan container berkapasitas RAM ≥ 1 GB.
