# Dokumentasi Teknis & Laporan Akhir — NephroAI (Kidney Disease Indicator Classification)

Dokumen ini merangkum arsitektur sistem, alur klasifikasi end-to-end, fungsi setiap halaman website, audit ilmiah dataset & anti-data-leakage, panduan instalasi/pengujian/deployment, serta daftar bukti screenshot yang perlu dikumpulkan untuk laporan penelitian/project.

---

## 1. Arsitektur Sistem & Alur Klasifikasi

### 1.1 Gambaran Arsitektur
Aplikasi dibangun menggunakan pola **Decoupled Full-Stack with Server-Side API Proxy**:
1. **Frontend (Next.js 16 App Router + TypeScript + Tailwind CSS + Three.js/R3F + Recharts):**
   - Menyajikan antarmuka interaktif futuristik bertema medis (dark navy, cyan, teal, glassmorphism), visualisasi ginjal 3D WebGL, grafik evaluasi model, dan laboratorium interpretasi SHAP.
   - Seluruh pemanggilan API browser diarahkan ke origin yang sama (`/api/*`) melalui `frontend/src/lib/api.ts` (default `API_BASE = ""`), sehingga terhindar dari eksposur URL internal backend maupun kendala CORS di production.
2. **Next.js API Proxy Layer (`frontend/src/app/api/*/route.ts` + `frontend/src/lib/backendProxy.ts`):**
   - Membaca variabel lingkungan **server-only** `BACKEND_API_URL` (default `http://127.0.0.1:8000`) untuk meneruskan request ke FastAPI dengan timeout `30` detik dan sanitasi pesan error di mode `production`.
3. **Backend Inference & Analytics Engine (Python 3.12 + FastAPI + Scikit-learn + XGBoost + SHAP):**
   - Memuat tiga pipeline terlatih Google Colab (`.joblib`) ke memori saat startup (`lifespan` di `backend/main.py`).
   - Memanfaatkan cache analitik (`backend/cache/analytics_cache_v1.json`) untuk metrik test, kurva ROC/PR, confusion matrix, SHAP global, serta preset profil pasien NHANES riil.

### 1.2 Alur Klasifikasi End-to-End (`POST /api/predict`)
```text
[1] Pengguna mengisi 16 variabel di /classify (atau memilih preset NHANES riil)
       │  Validasi client-side: rentang klinis tiap biomarker & bp_diastolic < bp_systolic
       ▼
[2] Browser mengirim POST /api/predict -> Next.js Route Handler (/api/predict/route.ts)
       │  Validasi JSON object non-array -> diteruskan ke ${BACKEND_API_URL}/api/predict
       ▼
[3] FastAPI PatientInput (Pydantic v2, allow_inf_nan=False, extra="forbid")
       │  - Memastikan tepat 16 field lengkap (menolak kolom tambahan dengan 422), kode kategorik valid
       │  - Menolak nilai non-finite (NaN/Inf -> 422) & bp_diastolic >= bp_systolic (422) beserta pesan ramah pengguna
       ▼
[4] Eksekusi 3 Pipeline .joblib Secara Simultan (Logistic Regression, Random Forest, XGBoost)
       │  - Step 1: prepare_category_columns (normalisasi tipe string kode kategorik)
       │  - Step 2: ColumnTransformer -> 11 fitur numerik (SimpleImputer median + StandardScaler)
       │           + 5 fitur kategorik (SimpleImputer most_frequent + OneHotEncoder -> 28 dimensi)
       │  - Step 3: predict_proba() & predict() dari estimator asli Colab
       ▼
[5] Perhitungan Konsensus Ansambel & Live SHAP Waterfall
       │  - Voting positif (0/3, 1/3, 2/3, 3/3), mean probability, dan spread antar model
       │  - LinearExplainer (LogReg) & TreeExplainer (RF, XGBoost) pada 28 dimensi -> diagregasi
       │    secara aditif kembali menjadi 16 kontribusi klinis
       ▼
[6] Hasil disimpan sementara di sessionStorage tab browser -> redirect ke /result
    (Tanpa penyimpanan data kesehatan di database/server + disertai disclaimer non-diagnosis)
```

---

## 2. Fungsi Setiap Halaman & Komponen Utama

| Halaman / Route | Fungsi Utama | Sumber Data API |
|---|---|---|
| `/` (**Beranda**) | Hero kontras tinggi bebas gradasi dengan **Model Ginjal 3D** (`Kidney3DCanvas.tsx`: rotasi 360°, zoom, reset kamera, mode Tembus, Rangka, Putar, dan 4 pin anatomi terproyeksi), telemetry live ROC-AUC Data Uji XGBoost, serta kartu 3 algoritma dengan pemisahan eksplisit **Data Uji Terpisah (`n = 1.111`)** dan **5-Fold CV (`n = 4.441`)**. | `GET /api/health` (Navbar), `GET /api/performance` |
| `/classify` (**Klasifikasi**) | Formulir terstruktur 4 klaster (Data Diri & Sosial Ekonomi, Tekanan Darah & Ukuran Tubuh, Hasil Laboratorium Darah & Ginjal, Riwayat Penyakit & Kebiasaan) untuk 16 variabel, tombol Quick-Load 3 preset NHANES riil (`Profil Risiko Rendah`, `Profil Batas / Menengah`, `Profil Risiko Tinggi`), dan validasi real-time. | `GET /api/metadata`, `POST /api/predict` |
| `/result` (**Hasil Prediksi**) | Menampilkan **Ringkasan Kesepakatan 3 Model AI**, catatan ilmiah skor probabilitas output belum dikalibrasi & ambang skor visual (`0,40` / `0,65`), 3 radial gauge per model, grafik perbandingan skor antar algoritma, ringkasan data pasien, dan **Live SHAP Waterfall** terverifikasi aditif. | `sessionStorage` (+ fallback contoh pasien via `GET /api/metadata` & `POST /api/predict`) |
| `/performance` (**Performa Model**) | Perbandingan terpisah **Validasi 5-Fold (`n = 4.441`)** vs **Data Uji Terpisah (`n = 1.111`)**, kartu metrik dengan label sumber split eksplisit (`Akurasi`, `Presisi`, `Sensitivitas`, `Skor F1`, `ROC-AUC`, `Average Precision (AP)`), Grouped Bar Chart, Radar Chart, kurva **ROC-AUC** & **Precision-Recall (AP)**, serta **Confusion Matrix** interaktif (`TN/FP/FN/TP`). | `GET /api/performance` |
| `/shap` (**Analisis SHAP**) | Catatan metodologi (`300` sampel uji, agregasi aditif `28 → 16` fitur, transparansi peringkat BUN vs Diabetes, non-kausalitas), peringkat kontribusi fitur global, **Beeswarm Plot** (14 fitur teratas), **Dependence Plot** interaktif, dan **SHAP Waterfall Explorer** berlabel skor prediksi + Label Asli NHANES (termasuk `Data Input Terakhir Anda`). | `GET /api/shap?model=...` |
| `/about` (**Tentang Proyek**) | Dokumentasi kohort **NHANES 2021–2023**, KPI ketidakseimbangan kelas (`1 : 4,85`), stepper 5 tahap pengembangan model, hyperparameter langsung dari `.joblib`, definisi target `indikator_gangguan_ginjal` & status verifikasi eGFR/ACR, **6 keterbatasan penelitian**, serta tabel statistik biomarker. | `GET /api/about` |

---

## 3. Audit Ilmiah Dataset, Target `indikator_gangguan_ginjal`, eGFR/ACR, dan Data Leakage

Berdasarkan pemeriksaan langsung terhadap [CKD_NHANES_dataset_penelitian_tahap1.csv](file:///c:/Kuliah/ML/kidney-disease-indicator-classification/backend/CKD_NHANES_dataset_penelitian_tahap1.csv) dan ketiga artefak `.joblib` pada [backend/hasil_tahap3_modeling/](file:///c:/Kuliah/ML/kidney-disease-indicator-classification/backend/hasil_tahap3_modeling/):

1. **Profil Dataset Aktual:**
   - Dimensi: **5.552 baris × 17 kolom** (16 fitur input + 1 kolom target biner `indikator_gangguan_ginjal`).
   - Distribusi target: `4.603` negatif (`82,91%`) dan `949` positif (`17,09%`), rasio ketidakseimbangan `4,85 : 1`.
   - Duplikasi: `0` baris duplikat eksak dan `0` vektor fitur duplikat.
   - Pembagian split stratifikasi (`test_size=0.2, random_state=42`): **4.441 data latih** (`759` positif) dan **1.111 held-out test** (`190` positif).

2. **Pembuktian Bebas Data Leakage pada Preprocessing:**
   - Seluruh 16 variabel input (`ALL_FEATURES`) **tidak mengandung** variabel pembentuk definisi CKD langsung seperti kreatinin serum, eGFR, albumin urin, kreatinin urin, maupun ACR. Hal ini mencegah kebocoran target (*target leakage*) sehingga model benar-benar memprediksi indikator dari profil demografi, tanda vital, panel serum umum (BUN, albumin serum, fosfor, bikarbonat, kalsium, asam urat), serta riwayat diabetes/merokok.
   - Pemeriksaan numerik langsung pada parameter `SimpleImputer.statistics_` dan `StandardScaler.mean_` di dalam ketiga `.joblib` membuktikan kesesuaian eksak (`max_diff = 0.0`) terhadap statistik **80% data latih (`4.441` baris)** saja—bukan keseluruhan dataset (`5.552` baris, di mana selisih median `0.1` dan mean `0.0947` terdeteksi). Dengan demikian, **tidak terjadi preprocessing data leakage** dari held-out test set.

3. **Temuan Audit Terkait Pembentukan Target & Referensi eGFR/ACR (Untuk Ditinjau):**
   - Dataset yang tersedia di repositori (`CKD_NHANES_dataset_penelitian_tahap1.csv`) adalah output pasca-pelabelan Tahap 1, sedangkan **notebook Google Colab asal (Tahap 1 & Tahap 2)** beserta file mentah NHANES `.XPT` (`BIOPRO_L`, `ALB_CR_L`, `KIQ_U_L`, dll.) yang menghitung nilai **eGFR** dan **ACR** untuk membentuk label biner `indikator_gangguan_ginjal` **tidak tersimpan di dalam repositori ini**.
   - Akibatnya, formula eGFR spesifik (misalnya CKD-EPI 2021) dan ambang batas klinis persis yang dipakai saat membentuk kolom `indikator_gangguan_ginjal` berstatus **UNVERIFIED dari artefak repositori saja** dan perlu dirujuk langsung dari notebook Colab penelitian Tahap 1 saat menyusun laporan akademik.
   - Pada seluruh antarmuka website (`DisclaimerBanner.tsx`, `/api/predict`, `README.md`), aplikasi secara konsisten menyatakan bahwa prediksi sistem merupakan **indikator risiko gangguan ginjal berbasis ML** dan bukan pengganti uji laboratorium eGFR/ACR ataupun diagnosis medis.

---

## 4. Ringkasan Instalasi, Pengujian & Persiapan Deployment

- **Instalasi & Menjalankan Lokal:** Lihat bagian *Instalasi & Menjalankan Secara Lokal* pada [README.md](file:///c:/Kuliah/ML/kidney-disease-indicator-classification/README.md) atau gunakan `run_all.bat` (Windows, otomatis mencari port bebas jika `8000` terpakai).
- **Verifikasi Kualitas Kode & Model:**
  - Backend: `backend\.venv\Scripts\python.exe -m pytest -v tests\test_api.py`
  - Frontend: `npx tsc --noEmit`, `npm run lint`, `npm run build`
- **Persiapan Deployment:**
  - **Containerized (`docker-compose.yml`):** Menggunakan `backend/Dockerfile` (`python:3.12-slim` + `libgomp1` untuk XGBoost) dan `frontend/Dockerfile` (`node:22-alpine` multi-stage build). *(Catatan: karena Docker tidak terpasang di mesin audit ini, eksekusi `docker compose up --build` masih berstatus **UNVERIFIED** dan wajib diuji terlebih dahulu di host ber-Docker).*
  - **Split Cloud (Vercel + Railway/Render/Cloud Run):** Backend dijalankan sebagai service Docker terpisah dengan `ALLOWED_ORIGINS` dan `ENABLE_API_DOCS=false`; frontend di Vercel mengarah ke backend melalui `BACKEND_API_URL` server-side.

---

## 5. Daftar Bukti Screenshot untuk Laporan Project

Berikut daftar screenshot yang disarankan untuk diambil saat backend dan frontend berjalan bersama (`http://localhost:3000`):

| No | Nama File Disarankan | Halaman / URL | Skenario & Elemen Wajib yang Harus Terlihat |
|---|---|---|---|
| **01** | `01_landing_hero_3d.png` | `/` (Desktop `1440×900`) | Hero section berbahasa Indonesia, badge Navbar `Sistem AI Siap (3/3 Model)`, telemetry live (`5.552`, `3 Model`, `81.2%`), kartu 3 model dengan pemisahan `Data Uji Terpisah (n = 1.111)` & `5-Fold CV (n = 4.441)`, serta model ginjal 3D dengan 4 pin anatomi aktif. |
| **02** | `02_landing_3d_xray_medulla.png` | `/` (Desktop) | Kondisi model ginjal 3D setelah diputar/zoom dengan mode **Tembus** aktif dan pin **Medula Ginjal** dipilih (menampilkan catatan edukasi fisiologi umum & biomarker terkait). |
| **03** | `03_classify_form_presets.png` | `/classify` (Desktop) | Tampilan tombol 3 preset NHANES (`Profil Risiko Rendah`, `Profil Batas / Menengah`, `Profil Risiko Tinggi` dengan badge `Data Asli: Negatif (0)` / `Positif (1)`) dan sebagian form 16 variabel. |
| **04** | `04_classify_validation_error.png` | `/classify` (Desktop) | Validasi klinis aktif ketika `bp_diastolic >= bp_systolic` (pesan error merah + tombol `Jalankan Klasifikasi 3 Model` nonaktif). |
| **05** | `05_result_high_risk_consensus.png` | `/result` (Desktop) | Hasil prediksi `Profil Risiko Tinggi (NHANES)`: banner `Sepakat Positif (3/3 Model AI)`, catatan skor probabilitas belum dikalibrasi, 3 radial gauge, grafik perbandingan skor output, dan **SHAP Waterfall** (`Nilai Awal Dasar: 0.0403` untuk XGBoost). |
| **06** | `06_result_low_risk_consensus.png` | `/result` (Desktop) | Hasil prediksi `Profil Risiko Rendah (NHANES)`: banner `Sepakat Negatif (0/3 Model AI)`, radial gauge skor rendah, dan disclaimer non-diagnosis medis. |
| **07** | `07_performance_cv_charts.png` | `/performance` (Desktop) | Mode **Validasi 5-Fold (Rata-rata ± Std)**, 6 kartu metrik berlabel `5-Fold CV (n = 4.441)` termasuk `Average Precision (AP)`, Grouped Bar Chart, dan Radar Chart. |
| **08** | `08_performance_roc_pr_cm.png` | `/performance` (Desktop) | Mode **Data Uji Terpisah (`n = 1.111`)**, kurva **ROC-AUC**, **Kurva Precision–Recall & Average Precision (AP)**, dan **Confusion Matrix** interaktif. |
| **09** | `09_shap_importance_beeswarm.png` | `/shap` (Desktop) | Catatan metodologi (`300` sampel uji & agregasi `28 → 16` fitur), peringkat kontribusi fitur global, dan **SHAP Beeswarm Plot** untuk XGBoost. |
| **10** | `10_shap_dependence_waterfall.png` | `/shap` (Desktop) | **Grafik Hubungan Faktor (Dependence Plot)** dan **SHAP Waterfall Explorer** dengan tombol `Skor Prediksi ... · Label Asli: ...` serta `Data Input Terakhir Anda`. |
| **11** | `11_about_methodology_limitations.png` | `/about` (Desktop) | KPI kohort NHANES, stepper 5 tahap, hyperparameter `.joblib`, bagian **Definisi Target & Status eGFR/ACR**, serta **6 Keterbatasan Penelitian**. |
| **12** | `12_responsive_mobile_tablet.png` | `/` & `/classify` (`390×844` & `768×1024`) | Bukti layout responsif di Tablet & Mobile (termasuk menu navigasi mobile terbuka tanpa overflow horizontal). |
| **13** | `13_error_handling_offline.png` | `/performance` (Backend dimatikan) | Bukti penanganan error ramah pengguna (`Gagal Memuat Metrik Evaluasi` + tombol **Coba Lagi**) saat backend tidak tersedia. |
| **14** | `14_terminal_tests_pass.png` | Terminal VS Code | Output kelulusan `pytest -v tests\test_api.py` (`9 passed`, termasuk uji aditivitas SHAP), `npx tsc --noEmit`, `npm run lint`, dan `npm run build`. |
