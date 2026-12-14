from __future__ import annotations

import math
import os
import socket
from contextlib import asynccontextmanager
from typing import Any, Literal

import pandas as pd
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator

from analytics import (
    FEATURE_META,
    MODEL_KEY_TO_LABEL,
    build_or_load_analytics,
    compute_single_shap,
)
from ml_loader import ALL_FEATURES, load_models_and_data

STATE: dict[str, Any] = {}


class PatientInput(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    age: float = Field(..., ge=18, le=80)
    gender: Literal["Female", "Male"]
    ethnicity: Literal[
        "Mexican American",
        "Non-Hispanic Asian",
        "Non-Hispanic Black",
        "Non-Hispanic White",
        "Other Hispanic",
        "Other/Multiracial",
    ]
    education_level: Literal["1", "2", "3", "4", "5"]
    poverty_income_ratio: float = Field(..., ge=0.0, le=5.0)
    bmi: float = Field(..., ge=12.0, le=80.0)
    bp_systolic: float = Field(..., ge=65.0, le=250.0)
    bp_diastolic: float = Field(..., ge=30.0, le=160.0)
    blood_urea_nitrogen: float = Field(..., ge=1.0, le=100.0)
    albumin_serum: float = Field(..., ge=1.5, le=6.0)
    phosphorus: float = Field(..., ge=1.0, le=8.0)
    bicarbonate: float = Field(..., ge=10.0, le=42.0)
    calcium: float = Field(..., ge=6.5, le=12.5)
    uric_acid: float = Field(..., ge=0.5, le=15.0)
    diabetes_diagnosed: Literal["1", "2"]
    ever_smoked: Literal["1", "2"]

    @field_validator("education_level", "diabetes_diagnosed", "ever_smoked", mode="before")
    @classmethod
    def coerce_code_str(cls, v: Any) -> str:
        if isinstance(v, (int, float)):
            return str(int(v))
        s = str(v).strip()
        if s.endswith(".0") and s[:-2].isdigit():
            return s[:-2]
        return s


@asynccontextmanager
async def lifespan(_: FastAPI):
    bundle = load_models_and_data()
    analytics_payload, explainers = build_or_load_analytics(bundle)
    STATE["models"] = bundle["models"]
    STATE["analytics"] = analytics_payload
    STATE["explainers"] = explainers
    yield
    STATE.clear()


ENABLE_API_DOCS = os.getenv("ENABLE_API_DOCS", "true").lower() == "true"

app = FastAPI(
    title="Kidney Disease Indicator Classification API",
    description="Real-time NHANES 2021–2023 inference with Logistic Regression, Random Forest, XGBoost & SHAP",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_API_DOCS else None,
    redoc_url="/redoc" if ENABLE_API_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_API_DOCS else None,
)

_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001",
)
ALLOWED_ORIGINS = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]
_allow_wildcard = ALLOWED_ORIGINS == ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=not _allow_wildcard,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


def _sanitize_for_json(obj: Any) -> Any:
    if isinstance(obj, float) and not math.isfinite(obj):
        return str(obj)
    if isinstance(obj, dict):
        return {k: _sanitize_for_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_for_json(v) for v in obj]
    return obj


def _format_validation_message(errors: list[Any]) -> str:
    parts: list[str] = []
    for err in errors[:3]:
        if not isinstance(err, dict):
            continue
        loc = err.get("loc", ())
        field = str(loc[-1]) if loc else "input"
        label = FEATURE_META.get(field, {}).get("label", field)
        err_type = str(err.get("type", ""))
        if err_type == "missing":
            parts.append(f"Kolom '{label}' wajib diisi.")
        elif err_type == "extra_forbidden":
            parts.append(f"Kolom tambahan '{field}' tidak diizinkan (hanya 16 variabel penelitian).")
        elif "greater_than" in err_type or "less_than" in err_type:
            rng = FEATURE_META.get(field, {})
            parts.append(
                f"Nilai '{label}' berada di luar batas wajar ({rng.get('min')}–{rng.get('max')} {rng.get('unit', '')}).".strip()
            )
        elif "literal_error" in err_type:
            parts.append(f"Pilihan kategori pada '{label}' tidak sesuai kode NHANES.")
        elif "json_invalid" in err_type:
            parts.append("Format data JSON tidak valid atau mengandung nilai kosong/NaN.")
        else:
            parts.append(f"Nilai pada '{label}' tidak valid.")
    return " ".join(parts) if parts else "Data input tidak memenuhi aturan validasi 16 variabel."


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    sanitized = _sanitize_for_json(exc.errors())
    return JSONResponse(
        status_code=422,
        content={
            "detail": sanitized,
            "message": _format_validation_message(sanitized if isinstance(sanitized, list) else []),
        },
    )


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "NephroAI — Kidney Disease Indicator Classification API",
        "status": "ok",
        "health": "/api/health",
    }


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "models_loaded": list(STATE["models"].keys()),
        "dataset_samples": STATE["analytics"]["dataset"]["total_samples"],
        "test_samples": STATE["analytics"]["dataset"]["test_samples"],
    }


@app.get("/api/metadata")
def metadata() -> dict[str, Any]:
    return {
        "features": [
            {"name": name, **FEATURE_META[name]} for name in ALL_FEATURES
        ],
        "presets": STATE["analytics"]["presets"],
        "dataset": {
            "name": STATE["analytics"]["dataset"]["name"],
            "total_samples": STATE["analytics"]["dataset"]["total_samples"],
            "n_features": STATE["analytics"]["dataset"]["n_features"],
        },
    }


@app.post("/api/predict")
def predict(payload: PatientInput) -> dict[str, Any]:
    if payload.bp_diastolic >= payload.bp_systolic:
        raise HTTPException(
            status_code=422,
            detail="Tekanan darah diastolik (bawah) harus lebih rendah dari tekanan darah sistolik (atas).",
        )

    row_dict = payload.model_dump()
    row_df = pd.DataFrame([row_dict], columns=ALL_FEATURES)

    models = STATE["models"]
    explainers = STATE["explainers"]

    predictions = []
    live_shap: dict[str, Any] = {}
    positive_votes = 0
    probs_list = []

    for key in ["logistic_regression", "random_forest", "xgboost"]:
        pipe = models[key]
        prob = float(pipe.predict_proba(row_df)[0, 1])
        pred = int(pipe.predict(row_df)[0])
        positive_votes += pred
        probs_list.append(prob)

        if prob >= 0.65:
            tier = "Tinggi"
        elif prob >= 0.40:
            tier = "Sedang"
        else:
            tier = "Rendah"

        predictions.append(
            {
                "model": key,
                "model_label": MODEL_KEY_TO_LABEL[key],
                "predicted_class": pred,
                "predicted_label": "Indikator Gangguan Ginjal Positif" if pred == 1 else "Indikator Gangguan Ginjal Negatif",
                "probability_positive": round(prob, 5),
                "probability_negative": round(1.0 - prob, 5),
                "risk_tier": tier,
            }
        )

        exp, ev = explainers[key]
        live_shap[key] = compute_single_shap(key, pipe, exp, ev, row_df)

    mean_prob = sum(probs_list) / len(probs_list)
    if positive_votes == 3:
        consensus = "Sepakat Positif (3/3 Model AI)"
        consensus_level = "high"
    elif positive_votes == 2:
        consensus = "Mayoritas Positif (2/3 Model AI)"
        consensus_level = "elevated"
    elif positive_votes == 1:
        consensus = "Terbelah / Batas (1/3 Model AI)"
        consensus_level = "borderline"
    else:
        consensus = "Sepakat Negatif (0/3 Model AI)"
        consensus_level = "low"

    return {
        "input": row_dict,
        "predictions": predictions,
        "ensemble": {
            "positive_votes": positive_votes,
            "total_models": 3,
            "mean_probability": round(mean_prob, 5),
            "spread": round(max(probs_list) - min(probs_list), 5),
            "consensus": consensus,
            "consensus_level": consensus_level,
        },
        "shap_waterfalls": live_shap,
        "disclaimer": (
            "Hasil ini merupakan klasifikasi indikator berbasis model Machine Learning pada data NHANES 2021–2023 "
            "(skor probabilitas output model belum dikalibrasi), bukan persentase risiko klinis dan bukan diagnosis medis resmi. "
            "Konsultasikan dengan tenaga kesehatan atau dokter untuk evaluasi klinis."
        ),
    }


@app.get("/api/performance")
def performance() -> dict[str, Any]:
    return STATE["analytics"]["performance"]


@app.get("/api/shap")
def shap_summary(
    model: Literal["xgboost", "random_forest", "logistic_regression"] = Query(
        default="xgboost"
    )
) -> dict[str, Any]:
    return STATE["analytics"]["shap"][model]


@app.get("/api/about")
def about() -> dict[str, Any]:
    return {
        "dataset": STATE["analytics"]["dataset"],
        "model_configs": STATE["analytics"]["model_configs"],
        "features": [{"name": name, **FEATURE_META[name]} for name in ALL_FEATURES],
    }


def _is_port_available(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.settimeout(0.25)
        if probe.connect_ex((host, port)) == 0:
            return False
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as binder:
        try:
            binder.bind((host, port))
            return True
        except OSError:
            return False


def resolve_backend_port(preferred_port: int = 8000, host: str = "127.0.0.1") -> int:
    for candidate in range(preferred_port, preferred_port + 20):
        if _is_port_available(host, candidate):
            return candidate
    raise RuntimeError(
        f"No available port found in range {preferred_port}-{preferred_port + 19}."
    )


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("BACKEND_HOST", "127.0.0.1")
    preferred = int(os.getenv("BACKEND_PORT", "8000"))
    chosen_port = resolve_backend_port(preferred, host=host)
    if chosen_port != preferred:
        print(
            f"[NephroAI] Port {preferred} sedang dipakai. "
            f"Backend dialihkan ke port alternatif {chosen_port}."
        )
    reload_enabled = os.getenv("BACKEND_RELOAD", "false").lower() == "true"
    uvicorn.run("main:app", host=host, port=chosen_port, reload=reload_enabled)
