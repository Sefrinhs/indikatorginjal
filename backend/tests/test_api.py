from __future__ import annotations

import math
import sys
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from ml_loader import ALL_FEATURES  # noqa: E402


@pytest.fixture(scope="module")
def client() -> TestClient:
    with TestClient(main.app) as tc:
        yield tc


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert set(data["models_loaded"]) == {
        "logistic_regression",
        "random_forest",
        "xgboost",
    }
    assert data["dataset_samples"] == 5552
    assert data["test_samples"] == 1111


def test_metadata_and_presets_integrity(client: TestClient) -> None:
    res = client.get("/api/metadata")
    assert res.status_code == 200
    data = res.json()

    assert len(data["features"]) == 16
    assert [f["name"] for f in data["features"]] == ALL_FEATURES
    assert data["dataset"]["total_samples"] == 5552
    assert data["dataset"]["n_features"] == 16

    presets = {p["id"]: p for p in data["presets"]}
    assert set(presets.keys()) == {"low_risk", "moderate_risk", "high_risk"}
    assert presets["low_risk"]["actual_indicator"] == 0
    assert presets["high_risk"]["actual_indicator"] == 1
    for preset in presets.values():
        assert set(preset["values"].keys()) == set(ALL_FEATURES)


def test_predict_matches_real_joblib_pipelines(client: TestClient) -> None:
    meta = client.get("/api/metadata").json()
    presets = {p["id"]: p for p in meta["presets"]}

    for preset_id, preset in presets.items():
        payload = preset["values"]
        res = client.post("/api/predict", json=payload)
        assert res.status_code == 200, f"Failed for preset {preset_id}: {res.text}"
        body = res.json()

        assert len(body["predictions"]) == 3
        assert body["ensemble"]["total_models"] == 3
        assert "bukan diagnosis medis" in body["disclaimer"].lower()
        assert "indikator" in body["disclaimer"].lower()

        row_df = pd.DataFrame([payload], columns=ALL_FEATURES)
        for pred_item in body["predictions"]:
            model_key = pred_item["model"]
            pipe = main.STATE["models"][model_key]
            expected_prob = round(float(pipe.predict_proba(row_df)[0, 1]), 5)
            expected_cls = int(pipe.predict(row_df)[0])

            assert pred_item["probability_positive"] == pytest.approx(
                expected_prob, abs=1e-5
            )
            assert pred_item["predicted_class"] == expected_cls
            assert pred_item["probability_positive"] + pred_item[
                "probability_negative"
            ] == pytest.approx(1.0, abs=1e-4)

            wf = body["shap_waterfalls"][model_key]
            assert len(wf["contributions"]) == 16
            assert wf["predicted_probability"] == pytest.approx(
                expected_prob, abs=1e-5
            )

    low_res = client.post("/api/predict", json=presets["low_risk"]["values"]).json()
    assert low_res["ensemble"]["positive_votes"] == 0

    high_res = client.post("/api/predict", json=presets["high_risk"]["values"]).json()
    assert high_res["ensemble"]["positive_votes"] == 3


def test_predict_validation_errors(client: TestClient) -> None:
    meta = client.get("/api/metadata").json()
    valid = dict(meta["presets"][0]["values"])

    # 1. Incomplete input (missing blood_urea_nitrogen)
    incomplete = dict(valid)
    incomplete.pop("blood_urea_nitrogen")
    assert client.post("/api/predict", json=incomplete).status_code == 422

    # 2. Invalid category (gender / ethnicity / NHANES code)
    bad_gender = dict(valid, gender="Other")
    assert client.post("/api/predict", json=bad_gender).status_code == 422

    bad_code = dict(valid, education_level="9")
    assert client.post("/api/predict", json=bad_code).status_code == 422

    # 3. Out-of-range numeric value
    bad_age = dict(valid, age=12)
    assert client.post("/api/predict", json=bad_age).status_code == 422

    # 4. Illogical blood pressure (diastolic >= systolic)
    bad_bp = dict(valid, bp_systolic=115, bp_diastolic=130)
    bp_res = client.post("/api/predict", json=bad_bp)
    assert bp_res.status_code == 422
    assert "diastolik" in bp_res.json()["detail"].lower()

    equal_bp = dict(valid, bp_systolic=120, bp_diastolic=120)
    assert client.post("/api/predict", json=equal_bp).status_code == 422

    # 5. Coerced integer code strings accepted cleanly
    coerced = dict(valid, education_level=4, diabetes_diagnosed=2, ever_smoked=2)
    assert client.post("/api/predict", json=coerced).status_code == 200

    # 6. Non-finite values (NaN / Infinity) rejected cleanly
    raw_nan = '{"age": NaN, "gender": "Male", "ethnicity": "Non-Hispanic White", "education_level": "4", "poverty_income_ratio": 2.5, "bmi": 25.0, "bp_systolic": 120, "bp_diastolic": 78, "blood_urea_nitrogen": 12, "albumin_serum": 4.2, "phosphorus": 3.5, "bicarbonate": 25, "calcium": 9.4, "uric_acid": 5.0, "diabetes_diagnosed": "2", "ever_smoked": "2"}'
    nan_res = client.post(
        "/api/predict",
        content=raw_nan,
        headers={"Content-Type": "application/json"},
    )
    assert nan_res.status_code == 422

    # 7. Extra unexpected fields (e.g. direct label proxy egfr) strictly forbidden
    extra_col = dict(valid, egfr=55.0)
    extra_res = client.post("/api/predict", json=extra_col)
    assert extra_res.status_code == 422
    assert "egfr" in extra_res.json().get("message", "").lower()


def _assert_waterfall_additivity(wf: dict) -> None:
    total_contrib = sum(float(c["shap_value"]) for c in wf["contributions"])
    base_val = float(wf["base_value"])
    output_val = float(wf["output_value"])
    pred_prob = float(wf["predicted_probability"])

    assert base_val + total_contrib == pytest.approx(output_val, abs=2e-4)
    if wf["space"] == "log-odds":
        implied_prob = 1.0 / (1.0 + math.exp(-output_val))
    else:
        implied_prob = output_val
    assert implied_prob == pytest.approx(pred_prob, abs=2e-4)


def test_shap_additivity_live_and_cached(client: TestClient) -> None:
    meta = client.get("/api/metadata").json()
    for preset in meta["presets"]:
        pred_body = client.post("/api/predict", json=preset["values"]).json()
        # XGBoost live base_value must NOT be lazy 0.0
        assert abs(float(pred_body["shap_waterfalls"]["xgboost"]["base_value"])) > 0.01
        for mk in ("xgboost", "random_forest", "logistic_regression"):
            _assert_waterfall_additivity(pred_body["shap_waterfalls"][mk])

    for mk in ("xgboost", "random_forest", "logistic_regression"):
        shap_body = client.get(f"/api/shap?model={mk}").json()
        if mk == "xgboost":
            assert abs(float(shap_body["expected_value"])) > 0.01
        for wf in shap_body["waterfalls"]:
            assert "Label Asli:" in wf.get("case_label", "")
            _assert_waterfall_additivity(wf)


def test_cors_and_security_headers(client: TestClient) -> None:
    allowed = client.get(
        "/api/health",
        headers={"Origin": "http://localhost:3000"},
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"

    disallowed = client.get(
        "/api/health",
        headers={"Origin": "https://evil.example.com"},
    )
    assert disallowed.status_code == 200
    assert "access-control-allow-origin" not in disallowed.headers


def test_performance_endpoint_and_cv_consistency(client: TestClient) -> None:
    res = client.get("/api/performance")
    assert res.status_code == 200
    data = res.json()

    expected_models = {"logistic_regression", "random_forest", "xgboost"}
    assert set(data["cv_5fold"].keys()) == expected_models
    assert set(data["heldout_test"].keys()) == expected_models
    assert set(data["roc_curves"].keys()) == expected_models
    assert set(data["pr_curves"].keys()) == expected_models

    cv_csv = pd.read_csv(
        BACKEND_DIR / "hasil_tahap3_modeling" / "perbandingan_cv_tahap3.csv"
    )
    xgb_row = cv_csv.loc[cv_csv["Model"] == "XGBoost"].iloc[0]
    assert data["cv_5fold"]["xgboost"]["pr_auc"]["mean"] == pytest.approx(
        float(xgb_row["pr_auc_mean"]), abs=1e-6
    )

    for mk in expected_models:
        cm = data["heldout_test"][mk]["confusion_matrix"]
        assert cm["tn"] + cm["fp"] + cm["fn"] + cm["tp"] == 1111
        assert len(data["roc_curves"][mk]) > 10
        assert len(data["pr_curves"][mk]) > 10


def test_shap_endpoints(client: TestClient) -> None:
    for mk in ("xgboost", "random_forest", "logistic_regression"):
        res = client.get(f"/api/shap?model={mk}")
        assert res.status_code == 200
        body = res.json()
        assert body["model"] == mk
        assert len(body["feature_importance"]) == 16
        assert len(body["beeswarm"]) == 14
        assert len(body["dependence"]) == 16
        assert len(body["waterfalls"]) == 3

    bad_res = client.get("/api/shap?model=unknown_model")
    assert bad_res.status_code == 422


def test_about_endpoint(client: TestClient) -> None:
    res = client.get("/api/about")
    assert res.status_code == 200
    body = res.json()

    ds = body["dataset"]
    assert ds["total_samples"] == 5552
    assert ds["train_samples"] + ds["test_samples"] == 5552
    assert ds["positive_count"] + ds["negative_count"] == 5552
    assert ds["n_features"] == 16
    assert ds["n_transformed_features"] == 28
    assert len(body["features"]) == 16
    assert set(body["model_configs"].keys()) == {
        "logistic_regression",
        "random_forest",
        "xgboost",
    }
