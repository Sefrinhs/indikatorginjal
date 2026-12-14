from __future__ import annotations

import ctypes
from pathlib import Path
from typing import Any

import __main__
import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "hasil_tahap3_modeling"
DATASET_PATH = BASE_DIR / "CKD_NHANES_dataset_penelitian_tahap1.csv"
CV_METRICS_PATH = MODELS_DIR / "perbandingan_cv_tahap3.csv"

NUMERIC_FEATURES = [
    "age",
    "poverty_income_ratio",
    "bmi",
    "bp_systolic",
    "bp_diastolic",
    "blood_urea_nitrogen",
    "albumin_serum",
    "phosphorus",
    "bicarbonate",
    "calcium",
    "uric_acid",
]

CATEGORICAL_FEATURES = [
    "gender",
    "ethnicity",
    "education_level",
    "diabetes_diagnosed",
    "ever_smoked",
]

ALL_FEATURES = [
    "age",
    "gender",
    "ethnicity",
    "education_level",
    "poverty_income_ratio",
    "bmi",
    "bp_systolic",
    "bp_diastolic",
    "blood_urea_nitrogen",
    "albumin_serum",
    "phosphorus",
    "bicarbonate",
    "calcium",
    "uric_acid",
    "diabetes_diagnosed",
    "ever_smoked",
]

TARGET_COLUMN = "indikator_gangguan_ginjal"


def prepare_category_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Normalize categorical columns to string codes matching Colab training."""
    df = df.copy()
    for col in CATEGORICAL_FEATURES:
        if col in df.columns:
            def _fmt(v: Any) -> Any:
                if pd.isna(v):
                    return np.nan
                if isinstance(v, (int, np.integer)):
                    return str(int(v))
                if isinstance(v, (float, np.floating)):
                    return str(int(v)) if float(v).is_integer() else str(v)
                s = str(v).strip()
                if s == "" or s.lower() == "nan":
                    return np.nan
                if s.endswith(".0") and s[:-2].isdigit():
                    return s[:-2]
                return s

            df[col] = df[col].map(_fmt)
    return df


def _patch_xgboost_unpickle() -> None:
    """Ensure XGBoost Booster unpickling works across minor serialization diffs."""
    if getattr(xgb.Booster.__setstate__, "_patched_for_colab", False):
        return
    orig_setstate = xgb.Booster.__setstate__

    def patched_setstate(self: xgb.Booster, state: dict[str, Any]) -> None:
        try:
            orig_setstate(self, state)
        except Exception:
            buf = state.get("handle")
            if buf is not None:
                raw = bytes(buf)
                idx = raw.find(b"\x05Model{")
                if idx != -1:
                    model_ubj = bytearray(raw[idx + 6 : -1])
                    dmats = xgb.core.c_array(ctypes.c_void_p, [])
                    handle = ctypes.c_void_p()
                    xgb.core._check_call(
                        xgb.core._LIB.XGBoosterCreate(
                            dmats, xgb.core.c_bst_ulong(0), ctypes.byref(handle)
                        )
                    )
                    state["handle"] = handle
                    self.__dict__.update(state)
                    self.load_model(model_ubj)
                    return
            raise

    patched_setstate._patched_for_colab = True  # type: ignore[attr-defined]
    xgb.Booster.__setstate__ = patched_setstate  # type: ignore[method-assign]


def load_models_and_data() -> dict[str, Any]:
    """Load the three real Colab .joblib pipelines, dataset, and CV summary."""
    __main__.prepare_category_columns = prepare_category_columns
    _patch_xgboost_unpickle()

    models = {
        "logistic_regression": joblib.load(MODELS_DIR / "logistic_regression.joblib"),
        "random_forest": joblib.load(MODELS_DIR / "random_forest.joblib"),
        "xgboost": joblib.load(MODELS_DIR / "xgboost.joblib"),
    }

    df = pd.read_csv(DATASET_PATH)
    # Strip any UTF-8 BOM from column names just in case
    df.columns = [c.lstrip("\ufeff") for c in df.columns]

    cv_df = pd.read_csv(CV_METRICS_PATH)

    return {
        "models": models,
        "df": df,
        "cv_df": cv_df,
    }
