from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import shap
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split

from ml_loader import (
    ALL_FEATURES,
    BASE_DIR,
    CATEGORICAL_FEATURES,
    NUMERIC_FEATURES,
    TARGET_COLUMN,
)

CACHE_PATH = BASE_DIR / "cache" / "analytics_cache_v1.json"

MODEL_KEY_TO_LABEL = {
    "logistic_regression": "Logistic Regression",
    "random_forest": "Random Forest",
    "xgboost": "XGBoost",
}

FEATURE_META: dict[str, dict[str, Any]] = {
    "age": {
        "label": "Usia",
        "label_id": "Usia",
        "unit": "tahun",
        "group": "demographics",
        "type": "number",
        "min": 18,
        "max": 80,
        "step": 1,
        "normal_range": "18–80 tahun",
        "description": "Usia peserta saat pemeriksaan kesehatan NHANES (dewasa 18–80 tahun).",
    },
    "gender": {
        "label": "Jenis Kelamin",
        "label_id": "Jenis Kelamin",
        "unit": "",
        "group": "demographics",
        "type": "select",
        "options": [
            {"value": "Female", "label": "Perempuan"},
            {"value": "Male", "label": "Laki-laki"},
        ],
        "description": "Jenis kelamin biologis peserta dalam data pemeriksaan NHANES.",
    },
    "ethnicity": {
        "label": "Ras / Etnisitas",
        "label_id": "Etnisitas",
        "unit": "",
        "group": "demographics",
        "type": "select",
        "options": [
            {"value": "Non-Hispanic White", "label": "Kulit Putih Non-Hispanik"},
            {"value": "Non-Hispanic Black", "label": "Kulit Hitam Non-Hispanik"},
            {"value": "Non-Hispanic Asian", "label": "Asia Non-Hispanik"},
            {"value": "Mexican American", "label": "Meksiko-Amerika"},
            {"value": "Other Hispanic", "label": "Hispanik Lainnya"},
            {"value": "Other/Multiracial", "label": "Lainnya / Multiras"},
        ],
        "description": "Kategori latar belakang ras atau etnisitas peserta survei NHANES 2021–2023.",
    },
    "education_level": {
        "label": "Tingkat Pendidikan",
        "label_id": "Tingkat Pendidikan",
        "unit": "Kode 1–5",
        "group": "demographics",
        "type": "select",
        "options": [
            {"value": "1", "label": "1 — Kurang dari SMP (Kelas < 9)"},
            {"value": "2", "label": "2 — SMA Tidak Tamat (Kelas 9–11)"},
            {"value": "3", "label": "3 — Lulusan SMA / Sederajat"},
            {"value": "4", "label": "4 — Pernah Kuliah / Diploma"},
            {"value": "5", "label": "5 — Sarjana (S1) atau Lebih Tinggi"},
        ],
        "description": "Jenjang pendidikan tertinggi yang telah ditempuh peserta.",
    },
    "poverty_income_ratio": {
        "label": "Rasio Pendapatan Keluarga",
        "label_id": "Rasio Pendapatan Keluarga",
        "unit": "rasio",
        "group": "demographics",
        "type": "number",
        "min": 0.0,
        "max": 5.0,
        "step": 0.01,
        "normal_range": "0.00–5.00",
        "description": "Perbandingan pendapatan keluarga terhadap garis kemiskinan (skala 0 hingga 5).",
    },
    "bmi": {
        "label": "Indeks Massa Tubuh (BMI)",
        "label_id": "Indeks Massa Tubuh (BMI)",
        "unit": "kg/m²",
        "group": "vitals",
        "type": "number",
        "min": 12.0,
        "max": 80.0,
        "step": 0.1,
        "normal_range": "18.5–24.9 kg/m²",
        "description": "Perbandingan berat badan dan tinggi badan untuk menilai status gizi.",
    },
    "bp_systolic": {
        "label": "Tekanan Darah Sistolik (Atas)",
        "label_id": "Tekanan Darah Sistolik",
        "unit": "mmHg",
        "group": "vitals",
        "type": "number",
        "min": 65,
        "max": 250,
        "step": 1,
        "normal_range": "90–120 mmHg",
        "description": "Tekanan darah saat jantung memompa (angka atas); tekanan tinggi membebani saringan ginjal.",
    },
    "bp_diastolic": {
        "label": "Tekanan Darah Diastolik (Bawah)",
        "label_id": "Tekanan Darah Diastolik",
        "unit": "mmHg",
        "group": "vitals",
        "type": "number",
        "min": 30,
        "max": 160,
        "step": 1,
        "normal_range": "60–80 mmHg",
        "description": "Tekanan darah saat jantung beristirahat di antara detak (angka bawah).",
    },
    "blood_urea_nitrogen": {
        "label": "Ureum Darah (BUN)",
        "label_id": "Ureum Darah (BUN)",
        "unit": "mg/dL",
        "group": "renal_panel",
        "type": "number",
        "min": 1.0,
        "max": 100.0,
        "step": 0.5,
        "normal_range": "7–20 mg/dL",
        "description": "Kadar sisa nitrogen urea dalam darah yang disaring ginjal; naik bila fungsi saring menurun.",
    },
    "albumin_serum": {
        "label": "Albumin Serum",
        "label_id": "Albumin Serum",
        "unit": "g/dL",
        "group": "renal_panel",
        "type": "number",
        "min": 1.5,
        "max": 6.0,
        "step": 0.1,
        "normal_range": "3.5–5.0 g/dL",
        "description": "Protein utama dalam darah; kadar rendah dapat menandakan kebocoran protein atau gangguan kronis.",
    },
    "phosphorus": {
        "label": "Fosfor Serum",
        "label_id": "Fosfor Serum",
        "unit": "mg/dL",
        "group": "renal_panel",
        "type": "number",
        "min": 1.0,
        "max": 8.0,
        "step": 0.1,
        "normal_range": "2.5–4.5 mg/dL",
        "description": "Mineral darah yang diatur ginjal; cenderung meningkat bila pembuangan oleh ginjal terganggu.",
    },
    "bicarbonate": {
        "label": "Bikarbonat Serum (CO₂)",
        "label_id": "Bikarbonat Serum",
        "unit": "mmol/L",
        "group": "renal_panel",
        "type": "number",
        "min": 10.0,
        "max": 42.0,
        "step": 0.5,
        "normal_range": "22–29 mmol/L",
        "description": "Penjaga keseimbangan asam-basa darah oleh ginjal; menurun saat darah terlalu asam.",
    },
    "calcium": {
        "label": "Kalsium Total Serum",
        "label_id": "Kalsium Serum",
        "unit": "mg/dL",
        "group": "renal_panel",
        "type": "number",
        "min": 6.5,
        "max": 12.5,
        "step": 0.1,
        "normal_range": "8.5–10.2 mg/dL",
        "description": "Kadar kalsium darah yang berkaitan erat dengan fungsi vitamin D dan ginjal.",
    },
    "uric_acid": {
        "label": "Asam Urat Serum",
        "label_id": "Asam Urat Serum",
        "unit": "mg/dL",
        "group": "renal_panel",
        "type": "number",
        "min": 0.5,
        "max": 15.0,
        "step": 0.1,
        "normal_range": "3.4–7.0 mg/dL",
        "description": "Zat sisa yang dibuang melalui ginjal; kadar tinggi sering menyertai gangguan pembuluh ginjal.",
    },
    "diabetes_diagnosed": {
        "label": "Riwayat Diabetes (Kencing Manis)",
        "label_id": "Riwayat Diabetes",
        "unit": "Kode Ya/Tidak",
        "group": "history",
        "type": "select",
        "options": [
            {"value": "2", "label": "Tidak (Belum Pernah Didiagnosis Diabetes)"},
            {"value": "1", "label": "Ya (Pernah Didiagnosis Dokter)"},
        ],
        "description": "Apakah peserta pernah dinyatakan menderita diabetes oleh dokter.",
    },
    "ever_smoked": {
        "label": "Riwayat Merokok (≥100 Batang)",
        "label_id": "Riwayat Merokok",
        "unit": "Kode Ya/Tidak",
        "group": "history",
        "type": "select",
        "options": [
            {"value": "2", "label": "Tidak (Kurang dari 100 Batang Seumur Hidup)"},
            {"value": "1", "label": "Ya (Pernah Merokok ≥100 Batang)"},
        ],
        "description": "Riwayat merokok seumur hidup; asap rokok mempercepat penyempitan pembuluh darah ginjal.",
    },
}


def _aggregate_shap_to_16(
    shap_28: np.ndarray,
    feature_names_28: list[str],
) -> tuple[list[str], np.ndarray]:
    """Sum additive one-hot SHAP attributions back to the 16 clinical features."""
    col_indices: dict[str, list[int]] = {f: [] for f in ALL_FEATURES}
    for idx, fname in enumerate(feature_names_28):
        if fname.startswith("num__"):
            raw = fname[len("num__") :]
            if raw in col_indices:
                col_indices[raw].append(idx)
        elif fname.startswith("cat__"):
            rest = fname[len("cat__") :]
            for cat in CATEGORICAL_FEATURES:
                if rest.startswith(f"{cat}_"):
                    col_indices[cat].append(idx)
                    break

    agg = np.zeros((shap_28.shape[0], len(ALL_FEATURES)), dtype=float)
    for j, feat in enumerate(ALL_FEATURES):
        idxs = col_indices[feat]
        if idxs:
            agg[:, j] = shap_28[:, idxs].sum(axis=1)
    return ALL_FEATURES, agg


def _downsample_curve(x: np.ndarray, y: np.ndarray, t: np.ndarray, max_pts: int = 90) -> list[dict[str, float]]:
    if len(x) <= max_pts:
        indices = np.arange(len(x))
    else:
        indices = np.unique(np.linspace(0, len(x) - 1, max_pts, dtype=int))
    pts = []
    for i in indices:
        thr = float(t[i]) if i < len(t) else 0.5
        if not np.isfinite(thr):
            thr = 1.0
        pts.append({"x": round(float(x[i]), 4), "y": round(float(y[i]), 4), "threshold": round(thr, 4)})
    return pts


def _extract_model_shap(
    model_key: str,
    pipeline: Any,
    X_train_raw: pd.DataFrame,
    X_sample_raw: pd.DataFrame,
) -> tuple[Any, float, np.ndarray]:
    """Compute raw 28-feature SHAP values and base value for a model pipeline."""
    prep_cat = pipeline.named_steps["prepare_category"]
    preprocess = pipeline.named_steps["preprocess"]
    estimator = pipeline.named_steps["model"]

    X_sample_trans = preprocess.transform(prep_cat.transform(X_sample_raw))

    if model_key == "xgboost":
        explainer = shap.TreeExplainer(estimator)
        sv = np.asarray(explainer.shap_values(X_sample_trans), dtype=float)
        ev = float(np.asarray(explainer.expected_value).reshape(-1)[0])
        return explainer, ev, sv

    if model_key == "random_forest":
        explainer = shap.TreeExplainer(estimator)
        sv_raw = np.asarray(explainer.shap_values(X_sample_trans), dtype=float)
        if sv_raw.ndim == 3:
            sv = sv_raw[:, :, 1]
        else:
            sv = sv_raw
        ev_arr = np.asarray(explainer.expected_value).reshape(-1)
        ev = float(ev_arr[1] if len(ev_arr) > 1 else ev_arr[0])
        return explainer, ev, sv

    # Logistic Regression
    X_bg_trans = preprocess.transform(prep_cat.transform(X_train_raw.sample(n=min(400, len(X_train_raw)), random_state=42)))
    explainer = shap.LinearExplainer(estimator, X_bg_trans)
    sv = np.asarray(explainer.shap_values(X_sample_trans), dtype=float)
    ev = float(np.asarray(explainer.expected_value).reshape(-1)[0])
    return explainer, ev, sv


def compute_single_shap(
    model_key: str,
    pipeline: Any,
    explainer: Any,
    expected_value: float,
    row_df: pd.DataFrame,
) -> dict[str, Any]:
    """Compute live per-patient SHAP waterfall for a single prediction."""
    prep_cat = pipeline.named_steps["prepare_category"]
    preprocess = pipeline.named_steps["preprocess"]
    feature_names_28 = list(preprocess.get_feature_names_out())

    X_trans = preprocess.transform(prep_cat.transform(row_df))
    sv_raw = np.asarray(explainer.shap_values(X_trans), dtype=float)
    if model_key == "random_forest" and sv_raw.ndim == 3:
        sv_28 = sv_raw[:, :, 1]
    elif sv_raw.ndim == 1:
        sv_28 = sv_raw.reshape(1, -1)
    else:
        sv_28 = sv_raw

    # Resolve expected_value after shap_values() so lazy TreeExplainer (shap >= 0.50) is populated
    ev_arr = np.asarray(explainer.expected_value).reshape(-1)
    if len(ev_arr) > 0:
        resolved_ev = float(ev_arr[1] if (model_key == "random_forest" and len(ev_arr) > 1) else ev_arr[0])
    else:
        resolved_ev = float(expected_value)

    _, agg = _aggregate_shap_to_16(sv_28, feature_names_28)
    row_dict = row_df.iloc[0].to_dict()

    contributions = []
    for idx, feat in enumerate(ALL_FEATURES):
        val = row_dict[feat]
        if pd.isna(val):
            display_val = "Imputed"
        elif feat in NUMERIC_FEATURES:
            display_val = f"{float(val):.2f}" if float(val) % 1 else f"{int(float(val))}"
        else:
            display_val = str(val)
        contributions.append(
            {
                "feature": feat,
                "label": FEATURE_META[feat]["label"],
                "value": display_val,
                "unit": FEATURE_META[feat]["unit"],
                "shap_value": round(float(agg[0, idx]), 5),
                "abs_shap": round(abs(float(agg[0, idx])), 5),
            }
        )

    contributions.sort(key=lambda x: x["abs_shap"], reverse=True)
    prob = float(pipeline.predict_proba(row_df)[0, 1])
    space = "probability" if model_key == "random_forest" else "log-odds"
    return {
        "model": model_key,
        "model_label": MODEL_KEY_TO_LABEL[model_key],
        "space": space,
        "base_value": round(resolved_ev, 5),
        "output_value": round(float(resolved_ev + agg[0].sum()), 5),
        "predicted_probability": round(prob, 5),
        "contributions": contributions,
    }


def _encode_numeric_for_color(series: pd.Series, feat: str) -> np.ndarray:
    """Map raw feature values (numeric or categorical) to [0, 1] for SHAP coloring."""
    if feat in NUMERIC_FEATURES:
        arr = pd.to_numeric(series, errors="coerce").to_numpy(dtype=float)
    else:
        cats = [opt["value"] for opt in FEATURE_META[feat]["options"]]
        mapping = {v: float(i) for i, v in enumerate(cats)}
        arr = series.astype(str).map(mapping).to_numpy(dtype=float)
    med = np.nanmedian(arr) if np.any(~np.isnan(arr)) else 0.0
    arr = np.where(np.isnan(arr), med, arr)
    lo, hi = np.nanpercentile(arr, 2), np.nanpercentile(arr, 98)
    if hi <= lo:
        return np.full_like(arr, 0.5)
    return np.clip((arr - lo) / (hi - lo), 0.0, 1.0)


def build_or_load_analytics(bundle: dict[str, Any]) -> tuple[dict[str, Any], dict[str, tuple[Any, float]]]:
    """Build or load cached real evaluation + SHAP payload, and return live explainers."""
    models = bundle["models"]
    df: pd.DataFrame = bundle["df"]
    cv_df: pd.DataFrame = bundle["cv_df"]

    X = df[ALL_FEATURES]
    y = df[TARGET_COLUMN].to_numpy(dtype=int)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    # Always prepare live explainers quickly for real-time /api/predict SHAP waterfalls
    explainers: dict[str, tuple[Any, float]] = {}
    X_sample = X_test.iloc[:300].copy()
    y_sample = y_test[:300]

    # If cache exists, only build explainers (very fast) without recomputing test curves
    if CACHE_PATH.exists():
        cached = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        warmup_raw = X_sample.iloc[:1]
        for key, pipe in models.items():
            prep_cat = pipe.named_steps["prepare_category"]
            preprocess = pipe.named_steps["preprocess"]
            if key == "logistic_regression":
                bg = preprocess.transform(
                    prep_cat.transform(X_train.sample(n=min(400, len(X_train)), random_state=42))
                )
                exp = shap.LinearExplainer(pipe.named_steps["model"], bg)
                ev = float(np.asarray(exp.expected_value).reshape(-1)[0])
            elif key == "random_forest":
                exp = shap.TreeExplainer(pipe.named_steps["model"])
                _ = exp.shap_values(preprocess.transform(prep_cat.transform(warmup_raw)))
                ev_arr = np.asarray(exp.expected_value).reshape(-1)
                ev = float(ev_arr[1] if len(ev_arr) > 1 else ev_arr[0])
            else:
                exp = shap.TreeExplainer(pipe.named_steps["model"])
                # shap >= 0.50 populates TreeExplainer.expected_value for XGBoost after shap_values()
                _ = exp.shap_values(preprocess.transform(prep_cat.transform(warmup_raw)))
                ev = float(np.asarray(exp.expected_value).reshape(-1)[0])
            explainers[key] = (exp, ev)
        return cached, explainers

    # 1. CV Metrics directly from perbandingan_cv_tahap3.csv
    cv_records: dict[str, Any] = {}
    label_to_key = {v: k for k, v in MODEL_KEY_TO_LABEL.items()}
    for _, row in cv_df.iterrows():
        key = label_to_key[row["Model"]]
        cv_records[key] = {
            "model": key,
            "model_label": row["Model"],
            "accuracy": {"mean": float(row["accuracy_mean"]), "std": float(row["accuracy_std"])},
            "precision": {"mean": float(row["precision_mean"]), "std": float(row["precision_std"])},
            "recall": {"mean": float(row["recall_mean"]), "std": float(row["recall_std"])},
            "f1": {"mean": float(row["f1_mean"]), "std": float(row["f1_std"])},
            "roc_auc": {"mean": float(row["roc_auc_mean"]), "std": float(row["roc_auc_std"])},
            "pr_auc": {"mean": float(row["pr_auc_mean"]), "std": float(row["pr_auc_std"])},
        }

    # 2. Held-out test evaluation (n=1,111) + ROC/PR curves + Confusion Matrices
    test_records: dict[str, Any] = {}
    roc_curves: dict[str, list[dict[str, float]]] = {}
    pr_curves: dict[str, list[dict[str, float]]] = {}

    for key, pipe in models.items():
        probs = pipe.predict_proba(X_test)[:, 1]
        preds = pipe.predict(X_test)
        cm = confusion_matrix(y_test, preds).tolist()
        tn, fp, fn, tp = cm[0][0], cm[0][1], cm[1][0], cm[1][1]
        specificity = tn / (tn + fp) if (tn + fp) else 0.0
        npv = tn / (tn + fn) if (tn + fn) else 0.0

        test_records[key] = {
            "model": key,
            "model_label": MODEL_KEY_TO_LABEL[key],
            "accuracy": float(accuracy_score(y_test, preds)),
            "precision": float(precision_score(y_test, preds)),
            "recall": float(recall_score(y_test, preds)),
            "f1": float(f1_score(y_test, preds)),
            "roc_auc": float(roc_auc_score(y_test, probs)),
            "pr_auc": float(average_precision_score(y_test, probs)),
            "specificity": float(specificity),
            "npv": float(npv),
            "confusion_matrix": {
                "matrix": cm,
                "tn": int(tn),
                "fp": int(fp),
                "fn": int(fn),
                "tp": int(tp),
            },
        }

        fpr, tpr, roc_thr = roc_curve(y_test, probs)
        roc_curves[key] = _downsample_curve(fpr, tpr, roc_thr)

        prec_arr, rec_arr, pr_thr = precision_recall_curve(y_test, probs)
        pr_curves[key] = _downsample_curve(rec_arr, prec_arr, pr_thr)

    # 3. SHAP Global Importance, Beeswarm, Dependence, and Sample Waterfalls on X_sample (300 held-out patients)
    shap_payload: dict[str, Any] = {}
    prep_cat_sample = models["xgboost"].named_steps["prepare_category"].transform(X_sample)
    feature_names_28 = list(models["xgboost"].named_steps["preprocess"].get_feature_names_out())

    for key, pipe in models.items():
        exp, ev, sv_28 = _extract_model_shap(key, pipe, X_train, X_sample)
        explainers[key] = (exp, ev)
        _, sv_16 = _aggregate_shap_to_16(sv_28, feature_names_28)

        mean_abs = np.mean(np.abs(sv_16), axis=0)
        order = np.argsort(-mean_abs)

        feature_importance = []
        for idx in order:
            feat = ALL_FEATURES[idx]
            feature_importance.append(
                {
                    "feature": feat,
                    "label": FEATURE_META[feat]["label"],
                    "unit": FEATURE_META[feat]["unit"],
                    "mean_abs_shap": round(float(mean_abs[idx]), 5),
                    "mean_signed_shap": round(float(np.mean(sv_16[:, idx])), 5),
                }
            )

        # Beeswarm points for top 14 features (180 stratified points per feature for snappy rendering)
        beeswarm: list[dict[str, Any]] = []
        sample_idx = np.arange(min(180, len(X_sample)))
        norm_cache = {
            feat: _encode_numeric_for_color(prep_cat_sample[feat].iloc[sample_idx], feat)
            for feat in ALL_FEATURES
        }
        for rank, f_idx in enumerate(order[:14]):
            feat = ALL_FEATURES[f_idx]
            vals_shap = sv_16[sample_idx, f_idx]
            raw_series = prep_cat_sample[feat].iloc[sample_idx]
            norm_vals = norm_cache[feat]
            points = []
            for p_i, s_i in enumerate(sample_idx):
                raw_v = raw_series.iloc[p_i]
                raw_str = "Imputed" if pd.isna(raw_v) else str(raw_v)
                points.append(
                    {
                        "id": int(s_i),
                        "shap": round(float(vals_shap[p_i]), 5),
                        "norm": round(float(norm_vals[p_i]), 3),
                        "raw": raw_str,
                        "target": int(y_sample[s_i]),
                    }
                )
            beeswarm.append(
                {
                    "feature": feat,
                    "label": FEATURE_META[feat]["label"],
                    "mean_abs_shap": round(float(mean_abs[f_idx]), 5),
                    "points": points,
                }
            )

        # Dependence plot data for all numeric + key categorical features (using 250 test samples)
        dependence: dict[str, Any] = {}
        dep_n = min(250, len(X_sample))
        for f_idx, feat in enumerate(ALL_FEATURES):
            # Pick strongest correlated interacting feature by |corr(shap_f, norm_other)|
            best_inter = ALL_FEATURES[order[0]] if ALL_FEATURES[order[0]] != feat else ALL_FEATURES[order[1]]
            best_score = -1.0
            for o_idx in order[:8]:
                other = ALL_FEATURES[o_idx]
                if other == feat:
                    continue
                c_vals = _encode_numeric_for_color(prep_cat_sample[other].iloc[:dep_n], other)
                if np.std(c_vals) > 1e-6 and np.std(sv_16[:dep_n, f_idx]) > 1e-6:
                    corr = abs(float(np.corrcoef(sv_16[:dep_n, f_idx], c_vals)[0, 1]))
                    if corr > best_score:
                        best_score = corr
                        best_inter = other

            inter_norm = _encode_numeric_for_color(prep_cat_sample[best_inter].iloc[:dep_n], best_inter)
            pts = []
            for p_i in range(dep_n):
                raw_x = prep_cat_sample[feat].iloc[p_i]
                if pd.isna(raw_x):
                    continue
                if feat in NUMERIC_FEATURES:
                    x_val: float | str = round(float(raw_x), 3)
                else:
                    x_val = str(raw_x)
                raw_inter = prep_cat_sample[best_inter].iloc[p_i]
                pts.append(
                    {
                        "x": x_val,
                        "shap": round(float(sv_16[p_i, f_idx]), 5),
                        "color_norm": round(float(inter_norm[p_i]), 3),
                        "inter_raw": "Imputed" if pd.isna(raw_inter) else str(raw_inter),
                        "target": int(y_sample[p_i]),
                    }
                )
            dependence[feat] = {
                "feature": feat,
                "label": FEATURE_META[feat]["label"],
                "unit": FEATURE_META[feat]["unit"],
                "is_numeric": feat in NUMERIC_FEATURES,
                "interaction_feature": best_inter,
                "interaction_label": FEATURE_META[best_inter]["label"],
                "points": pts,
            }

        # Curated 3 real held-out patient waterfall examples (High Risk, Borderline, Low Risk)
        probs_sample = pipe.predict_proba(X_sample)[:, 1]
        hi_idx = int(np.argmax(probs_sample))
        lo_idx = int(np.argmin(probs_sample))
        mid_idx = int(np.argmin(np.abs(probs_sample - 0.5)))

        waterfalls = []
        for base_tag, r_idx in [
            ("Skor Prediksi Tertinggi", hi_idx),
            ("Skor Batas (~0,50)", mid_idx),
            ("Skor Prediksi Terendah", lo_idx),
        ]:
            actual_val = int(y_sample[r_idx])
            actual_lbl = "Label Asli: Positif (1)" if actual_val == 1 else "Label Asli: Negatif (0)"
            wf = compute_single_shap(key, pipe, exp, ev, X_sample.iloc[[r_idx]])
            wf["case_label"] = f"{base_tag} · {actual_lbl}"
            wf["actual_target"] = actual_val
            waterfalls.append(wf)

        shap_payload[key] = {
            "model": key,
            "model_label": MODEL_KEY_TO_LABEL[key],
            "space": "probability" if key == "random_forest" else "log-odds",
            "expected_value": round(float(ev), 5),
            "sample_size": int(len(X_sample)),
            "feature_importance": feature_importance,
            "beeswarm": beeswarm,
            "dependence": dependence,
            "waterfalls": waterfalls,
        }

    # 4. Dataset Summary + Clinical Presets from Real NHANES Rows
    probs_xgb_test = models["xgboost"].predict_proba(X_test)[:, 1]
    neg_indices = np.where(y_test == 0)[0]
    pos_indices = np.where(y_test == 1)[0]
    preset_indices = {
        "low_risk": int(neg_indices[np.argmin(probs_xgb_test[neg_indices])]),
        "moderate_risk": int(np.argmin(np.abs(probs_xgb_test - 0.52))),
        "high_risk": int(pos_indices[np.argmax(probs_xgb_test[pos_indices])]),
    }
    presets = []
    preset_titles = {
        "low_risk": ("Profil Risiko Rendah (NHANES)", "Profil dewasa dengan hasil darah ginjal terjaga dan tekanan darah normal"),
        "moderate_risk": ("Profil Batas / Menengah (NHANES)", "Profil batas dengan peningkatan ringan pada beberapa faktor metabolik"),
        "high_risk": ("Profil Risiko Tinggi (NHANES)", "Kadar ureum (BUN) dan asam urat tinggi disertai faktor usia serta diabetes"),
    }
    for p_key, r_idx in preset_indices.items():
        row_raw = X_test.iloc[r_idx]
        # Fill any missing in preset with training median/mode so form is complete
        clean_vals: dict[str, Any] = {}
        prep_row = models["xgboost"].named_steps["prepare_category"].transform(X_test.iloc[[r_idx]]).iloc[0]
        for f in ALL_FEATURES:
            val = prep_row[f]
            if pd.isna(val):
                if f in NUMERIC_FEATURES:
                    val = float(X_train[f].median())
                else:
                    val = str(models["xgboost"].named_steps["prepare_category"].transform(X_train)[f].mode()[0])
            clean_vals[f] = round(float(val), 2) if f in NUMERIC_FEATURES else str(val)
        title, subtitle = preset_titles[p_key]
        presets.append(
            {
                "id": p_key,
                "title": title,
                "subtitle": subtitle,
                "actual_indicator": int(y_test[r_idx]),
                "values": clean_vals,
            }
        )

    # Dataset distribution summary & model hyperparameters
    missing_counts = {col: int(df[col].isna().sum()) for col in ALL_FEATURES}
    numeric_stats = {}
    for col in NUMERIC_FEATURES:
        pos_s = df.loc[df[TARGET_COLUMN] == 1, col].dropna()
        neg_s = df.loc[df[TARGET_COLUMN] == 0, col].dropna()
        numeric_stats[col] = {
            "label": FEATURE_META[col]["label"],
            "unit": FEATURE_META[col]["unit"],
            "overall_median": round(float(df[col].median()), 2),
            "overall_mean": round(float(df[col].mean()), 2),
            "positive_mean": round(float(pos_s.mean()), 2),
            "negative_mean": round(float(neg_s.mean()), 2),
            "missing": missing_counts[col],
        }

    model_configs = {
        "logistic_regression": {
            "name": "Logistic Regression",
            "params": {
                k: str(v)
                for k, v in models["logistic_regression"].named_steps["model"].get_params().items()
                if k in ["C", "penalty", "solver", "class_weight", "max_iter", "random_state"]
            },
        },
        "random_forest": {
            "name": "Random Forest",
            "params": {
                k: ("None (tanpa batas)" if k == "max_depth" and v is None else str(v))
                for k, v in models["random_forest"].named_steps["model"].get_params().items()
                if k in ["n_estimators", "criterion", "max_depth", "min_samples_leaf", "max_features", "class_weight", "random_state"]
            },
        },
        "xgboost": {
            "name": "XGBoost",
            "params": {
                k: ("1.0 (default)" if k == "reg_lambda" and v is None else str(v))
                for k, v in models["xgboost"].named_steps["model"].get_params().items()
                if k in ["n_estimators", "max_depth", "learning_rate", "subsample", "colsample_bytree", "scale_pos_weight", "reg_lambda", "random_state"]
            },
        },
    }
    # Ensure scale_pos_weight is accurately displayed from model config if None in wrapper
    if model_configs["xgboost"]["params"].get("scale_pos_weight") == "None":
        model_configs["xgboost"]["params"]["scale_pos_weight"] = f"{(y_train == 0).sum() / (y_train == 1).sum():.5f}"

    payload = {
        "dataset": {
            "name": "NHANES 2021–2023 (Kohort Riset Penyakit Ginjal)",
            "total_samples": int(len(df)),
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
            "n_features": len(ALL_FEATURES),
            "n_transformed_features": len(feature_names_28),
            "positive_count": int((y == 1).sum()),
            "negative_count": int((y == 0).sum()),
            "positive_rate": round(float((y == 1).mean()), 4),
            "imbalance_ratio": round(float((y == 0).sum() / (y == 1).sum()), 2),
            "numeric_stats": numeric_stats,
            "missing_counts": missing_counts,
        },
        "presets": presets,
        "performance": {
            "cv_5fold": cv_records,
            "heldout_test": test_records,
            "roc_curves": roc_curves,
            "pr_curves": pr_curves,
        },
        "shap": shap_payload,
        "model_configs": model_configs,
    }

    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(json.dumps(payload), encoding="utf-8")
    return payload, explainers
