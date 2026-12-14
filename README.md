# NephroAI — Kidney Disease Indicator Classification

Platform web berbasis AI untuk **klasifikasi indikator gangguan ginjal** menggunakan dataset penelitian **NHANES 2021–2023 (CDC)** (`n = 5.552`) dan tiga algoritma Machine Learning terlatih: **Logistic Regression**, **Random Forest**, dan **XGBoost**, lengkap dengan visualisasi anatomi ginjal 3D interaktif dan interpretasi **SHAP (SHapley Additive exPlanations)**.

> **Disclaimer Medis & Metodologis:** Seluruh hasil klasifikasi, skor probabilitas output model (`predict_proba`, belum dikalibrasi), dan interpretasi kontribusi fitur SHAP (non-kausal) pada aplikasi ini adalah **indikator prediktif berbasis model Machine Learning untuk riset/edukasi**, **bukan persentase risiko klinis dan bukan diagnosis medis resmi**. Konsultasikan evaluasi klinis, eGFR, maupun ACR dengan dokter atau nefrologis profesional.

---

## 1. Fitur Utama & Halaman Website

| Route | Halaman | Deskripsi Fungsional |
|---|---|---|
| `/` | **Landing Page & 3D Renal Atlas** | Model ginjal 3D interaktif (rotasi 360°, zoom, reset, X-Ray, Wireframe, Orbit, aliran partikel arteri/vena/ureter, serta 4 pin anatomi klikable), telemetry live dari backend, dan ringkasan metrik tiga model. |
| `/classify` | **Classification Intake (16 Variabel)** | Formulir tervalidasi untuk 16 parameter demografi, antropometri, tekanan darah, panel biokimia serum, serta riwayat diabetes & merokok, dilengkapi 3 preset pasien riil dari held-out test set NHANES (`low_risk`, `moderate_risk`, `high_risk`). |
| `/result` | **Hasil Klasifikasi 3 Model AI** | Hasil klasifikasi simultan **Logistic Regression**, **Random Forest**, dan **XGBoost**, skor probabilitas output (belum dikalibrasi), kategori skor visual, konsensus ensemble voting, serta **Live Patient SHAP Waterfall** terverifikasi aditif. |
| `/performance` | **Laboratorium Performa Model** | Perbandingan terpisah 5-Fold Stratified CV (`perbandingan_cv_tahap3.csv`, `n = 4.441`) vs Data Uji Terpisah (`n = 1.111`), termasuk **Average Precision (AP)**, kurva ROC-AUC, Precision-Recall Curve, Radar Chart, dan Confusion Matrix interaktif. |
| `/shap` | **Laboratorium Interpretasi SHAP** | Peringkat kontribusi fitur global (`300` sampel uji, agregasi aditif `28 → 16` fitur asli), Beeswarm Plot (14 fitur teratas), Dependence Plot interaktif, catatan non-kausalitas, serta Waterfall Case Explorer dengan Label Asli NHANES. |
| `/about` | **Tentang Proyek & Studi NHANES** | Statistik kohort NHANES 2021–2023, stepper metodologi 5 tahap, hyperparameter asli dari `.joblib`, definisi target & status verifikasi eGFR/ACR, keterbatasan penelitian, serta profil distribusi biomarker. |

---

## 2. Arsitektur Sistem & Alur Prediksi

```text
Browser (Next.js 16 Client / Three.js / Recharts)
   │  fetch("/api/*")  [same-origin, tanpa CORS & tanpa penyimpanan server]
   ▼
Next.js Route Handlers (frontend/src/app/api/* -> frontend/src/lib/backendProxy.ts)
   │  Membaca env server-only: BACKEND_API_URL (default: http://127.0.0.1:8000)
   │  Timeout 30s, sanitasi error production, validasi JSON body
   ▼
FastAPI Backend (backend/main.py)
   ├─ Validasi Pydantic PatientInput (16 variabel ketat extra="forbid", range klinis, NaN/Inf blocked, bp_diastolic < bp_systolic)
   ├─ Menjalankan 3 pipeline .joblib Colab secara paralel:
   │    prepare_category_columns -> ColumnTransformer (SimpleImputer + StandardScaler + OneHotEncoder -> 28 dims) -> Model
   ├─ Menghitung Live SHAP Waterfall (LinearExplainer / TreeExplainer -> diagregasi kembali ke 16 fitur klinis)
   └─ Mengembalikan prediksi, probabilitas, konsensus ensemble, SHAP, dan disclaimer non-diagnosis
```

**Keamanan & Privasi Data:**
- File model `.joblib` (~15.4 MB total) dan dataset `.csv` (~488 KB) **hanya berada di `backend/`**, tidak pernah ditempatkan di `frontend/public/` atau diakses langsung oleh browser.
- Tidak ada database atau penyimpanan riwayat kesehatan pasien di server; hasil prediksi terakhir hanya disimpan sementara di `sessionStorage` tab browser untuk navigasi `/classify` → `/result` → `/shap` dan otomatis hilang saat tab ditutup.

---

## 3. Struktur Direktori

```text
kidney-disease-indicator-classification/
├── backend/
│   ├── hasil_tahap3_modeling/
│   │   ├── logistic_regression.joblib            # Pipeline LogReg terlatih (Colab)
│   │   ├── random_forest.joblib                  # Pipeline Random Forest terlatih (Colab)
│   │   ├── xgboost.joblib                        # Pipeline XGBoost terlatih (Colab)
│   │   └── perbandingan_cv_tahap3.csv            # Benchmark 5-Fold Stratified CV
│   ├── cache/
│   │   └── analytics_cache_v1.json               # Cache metrik test, kurva, SHAP, preset
│   ├── tests/
│   │   └── test_api.py                           # Automated pytest suite (FastAPI + .joblib)
│   ├── CKD_NHANES_dataset_penelitian_tahap1.csv  # Dataset kohort NHANES 2021–2023 (5.552 baris)
│   ├── analytics.py                              # Evaluasi test set, SHAP engine & preset NHANES
│   ├── ml_loader.py                              # Loader .joblib & prepare_category_columns
│   ├── main.py                                   # Server FastAPI REST API + port resolver
│   ├── requirements.txt                          # Dependensi Python
│   ├── .env.example                              # Template konfigurasi env backend
│   ├── Dockerfile                                # Image produksi FastAPI + XGBoost (libgomp1)
│   └── .dockerignore
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── api/                              # Next.js API Proxy Routes (/api/*)
│   │   │   ├── classify/page.tsx                 # Halaman input 16 variabel
│   │   │   ├── result/page.tsx                   # Halaman hasil tri-model + SHAP waterfall
│   │   │   ├── performance/page.tsx              # Halaman metrik & kurva ROC/PR
│   │   │   ├── shap/page.tsx                     # Halaman SHAP Beeswarm & Dependence
│   │   │   ├── about/page.tsx                    # Halaman metodologi riset
│   │   │   ├── page.tsx                          # Landing page & 3D Renal Atlas
│   │   │   ├── layout.tsx                        # Layout global & ParticleField
│   │   │   └── globals.css                       # Tema futuristic medical glassmorphism
│   │   ├── components/
│   │   │   ├── Kidney3DCanvas.tsx                # Visualisasi ginjal 3D + pin terproyeksi
│   │   │   ├── ShapWaterfallChart.tsx            # Chart SHAP waterfall diverging
│   │   │   ├── Navbar.tsx / Footer.tsx / DisclaimerBanner.tsx
│   │   ├── lib/
│   │   │   ├── api.ts                            # Client API & sessionStorage snapshot store
│   │   │   ├── backendProxy.ts                   # Helper proxy server-side Next.js
│   │   │   └── types.ts                          # Kontrak TypeScript
│   ├── .env.example                              # Template konfigurasi env frontend
│   ├── Dockerfile                                # Multi-stage production build Next.js
│   ├── .dockerignore
│   ├── next.config.ts
│   └── package.json
├── docker-compose.yml                            # Orkestrasi produksi backend + frontend
├── run_all.bat                                   # Peluncur otomatis Windows (auto port fallback)
├── .gitignore
└── README.md
```

---

## 4. Konfigurasi Environment Variable

### Backend (`backend/.env.example`)
| Variabel | Default | Keterangan |
|---|---|---|
| `BACKEND_HOST` | `127.0.0.1` | Host bind saat menjalankan `python main.py`. Gunakan `0.0.0.0` di container. |
| `BACKEND_PORT` | `8000` | Port preferensi FastAPI; otomatis pindah ke port bebas (`8001+`) bila terpakai. |
| `BACKEND_RELOAD` | `false` | Set `true` hanya saat pengembangan lokal. |
| `ALLOWED_ORIGINS` | `http://localhost:3000,...` | Daftar origin frontend yang diizinkan CORS (dipisahkan koma). |
| `ENABLE_API_DOCS` | `true` | Set `false` di production jika ingin menonaktifkan `/docs` & `/openapi.json`. |

### Frontend (`frontend/.env.example`)
| Variabel | Default | Keterangan |
|---|---|---|
| `BACKEND_API_URL` | `http://127.0.0.1:8000` | **Server-only** URL FastAPI untuk Next.js Route Handlers (`/api/*`). Di production, isi dengan URL layanan backend. |
| `NEXT_PUBLIC_API_URL` | `""` (kosong) | Opsional. Kosongkan agar seluruh request browser melewati proxy Next.js (`/api/*`) tanpa self-loop atau masalah CORS. |

---

## 5. Instalasi & Menjalankan Secara Lokal

### Prasyarat
- **Python 3.12+** (disarankan `uv` atau `venv`)
- **Node.js 20+** dan `npm`

### Cara Cepat (Windows)
Klik dua kali atau jalankan [run_all.bat](file:///c:/Kuliah/ML/kidney-disease-indicator-classification/run_all.bat). Script otomatis mendeteksi port bebas jika `8000` terpakai lalu meneruskan `BACKEND_API_URL` ke Next.js.

### Cara Manual

#### 1. Setup & Jalankan Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Opsi A (otomatis pilih port bebas jika 8000 sedang terpakai):
python main.py

# Opsi B (uvicorn eksplisit):
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

#### 2. Setup & Jalankan Frontend
```powershell
cd frontend
npm ci
copy .env.example .env.local   # Sesuaikan BACKEND_API_URL jika backend bukan di port 8000
npm run dev
```
Buka browser pada [http://localhost:3000](http://localhost:3000).

---

## 6. Cara Menggunakan Website
1. **Jelajahi 3D Renal Atlas (`/`):** Putar model ginjal 360°, zoom, aktifkan mode **X-Ray** / **Mesh**, atau klik 4 pin anatomi untuk melihat biomarker terkait.
2. **Input Parameter (`/classify`):** Isi 16 variabel klinis dan demografi, atau klik salah satu preset pasien NHANES 2021–2023 (`Profil Risiko Rendah`, `Profil Batas / Menengah`, `Profil Risiko Tinggi`), lalu klik **Jalankan Klasifikasi 3 Model**.
3. **Evaluasi Hasil (`/result`):** Bandingkan skor probabilitas output (belum dikalibrasi) dari **Logistic Regression**, **Random Forest**, dan **XGBoost**, lihat konsensus ansambel, dan periksa kontribusi fitur non-kausal pada **SHAP Waterfall**.
4. **Analisis Metrik (`/performance`) & SHAP Global (`/shap`):** Bandingkan kinerja 5-Fold CV vs Data Uji Terpisah (termasuk **Average Precision (AP)**), eksplorasi kurva ROC/PR & Confusion Matrix, serta pelajari Beeswarm dan Dependence Plot.

---

## 7. Pengujian

```powershell
# Backend tests (FastAPI endpoints + validasi konsistensi pipeline .joblib)
cd backend
.\.venv\Scripts\python.exe -m pytest -v tests\test_api.py

# Frontend static checks & production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## 8. Panduan Deployment Production

### Opsi A — Docker Compose (Single Server / VPS / Cloud VM)
Pastikan Docker & Docker Compose tersedia, lalu jalankan:
```bash
docker compose up --build -d
```
- Backend container memakai `python:3.12-slim` + `libgomp1` (wajib untuk XGBoost Linux) dengan healthcheck pada `/api/health`.
- Frontend container membangun bundle produksi Next.js (`npm run build`) dan meneruskan `/api/*` ke `http://backend:8000`.

### Opsi B — Split Cloud Hosting Gratis (Vercel Full-Stack — Tanpa Kartu Kredit)
Konfigurasi container backend **`backend/Dockerfile.vercel`** dan panduan lengkap tersedia di **[docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md)**:
1. **Backend FastAPI → Vercel (Container Runtime via `backend/Dockerfile.vercel`):**
   - Import repository di Vercel dengan Root Directory **`backend`** (otomatis memakai `Dockerfile.vercel` dengan `libgomp1`, 2 GB RAM di paket Hobby gratis tanpa kartu kredit).
   - Set env: `ALLOWED_ORIGINS=https://<domain-frontend-anda>`, `ENABLE_API_DOCS=false`.
2. **Frontend Next.js → Vercel:**
   - Import repository yang sama sebagai project kedua dengan Root Directory **`frontend`**.
   - Set env server-side di dashboard Vercel: `BACKEND_API_URL=https://<domain-backend-anda>` (opsional `BACKEND_TIMEOUT_MS=75000`), dan biarkan `NEXT_PUBLIC_API_URL` kosong.
   - *(Alternatif lain: `render.yaml` tersedia untuk Render jika akun mendukung tanpa kartu, atau `backend/Dockerfile` untuk Koyeb / Cloud Run / VPS.)*

---

## 9. Dokumentasi Lanjutan & Bukti Laporan

Untuk detail lengkap arsitektur sistem, diagram alur klasifikasi, hasil audit ilmiah bebas *data leakage* pada dataset/eGFR/ACR, serta **14 daftar bukti screenshot untuk laporan project**, lihat:
- **[docs/FINAL_DOCUMENTATION.md](docs/FINAL_DOCUMENTATION.md)**

