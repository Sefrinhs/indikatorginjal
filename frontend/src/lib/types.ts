export type ModelKey = "logistic_regression" | "random_forest" | "xgboost";

export interface FeatureOption {
  value: string;
  label: string;
}

export interface FeatureMeta {
  name: string;
  label: string;
  label_id: string;
  unit: string;
  group: "demographics" | "vitals" | "renal_panel" | "history";
  type: "number" | "select";
  min?: number;
  max?: number;
  step?: number;
  normal_range?: string;
  options?: FeatureOption[];
  description: string;
}

export interface PatientPayload {
  age: number;
  gender: "Female" | "Male";
  ethnicity:
    | "Mexican American"
    | "Non-Hispanic Asian"
    | "Non-Hispanic Black"
    | "Non-Hispanic White"
    | "Other Hispanic"
    | "Other/Multiracial";
  education_level: "1" | "2" | "3" | "4" | "5";
  poverty_income_ratio: number;
  bmi: number;
  bp_systolic: number;
  bp_diastolic: number;
  blood_urea_nitrogen: number;
  albumin_serum: number;
  phosphorus: number;
  bicarbonate: number;
  calcium: number;
  uric_acid: number;
  diabetes_diagnosed: "1" | "2";
  ever_smoked: "1" | "2";
}

export interface PresetProfile {
  id: string;
  title: string;
  subtitle: string;
  actual_indicator: number;
  values: PatientPayload;
}

export interface ModelPrediction {
  model: ModelKey;
  model_label: string;
  predicted_class: number;
  predicted_label: string;
  probability_positive: number;
  probability_negative: number;
  risk_tier: string;
}

export interface ShapContribution {
  feature: string;
  label: string;
  value: string;
  unit: string;
  shap_value: number;
  abs_shap: number;
}

export interface ShapWaterfall {
  model: ModelKey;
  model_label: string;
  space: string;
  base_value: number;
  output_value: number;
  predicted_probability: number;
  contributions: ShapContribution[];
  case_label?: string;
  actual_target?: number;
}

export interface PredictionResponse {
  input: PatientPayload;
  predictions: ModelPrediction[];
  ensemble: {
    positive_votes: number;
    total_models: number;
    mean_probability: number;
    spread: number;
    consensus: string;
    consensus_level: "high" | "elevated" | "borderline" | "low";
  };
  shap_waterfalls: Record<ModelKey, ShapWaterfall>;
  disclaimer: string;
}

export interface MetricMeanStd {
  mean: number;
  std: number;
}

export interface CvModelMetrics {
  model: ModelKey;
  model_label: string;
  accuracy: MetricMeanStd;
  precision: MetricMeanStd;
  recall: MetricMeanStd;
  f1: MetricMeanStd;
  roc_auc: MetricMeanStd;
  pr_auc: MetricMeanStd;
}

export interface TestModelMetrics {
  model: ModelKey;
  model_label: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  pr_auc: number;
  specificity: number;
  npv: number;
  confusion_matrix: {
    matrix: number[][];
    tn: number;
    fp: number;
    fn: number;
    tp: number;
  };
}

export interface CurvePoint {
  x: number;
  y: number;
  threshold: number;
}

export interface PerformancePayload {
  cv_5fold: Record<ModelKey, CvModelMetrics>;
  heldout_test: Record<ModelKey, TestModelMetrics>;
  roc_curves: Record<ModelKey, CurvePoint[]>;
  pr_curves: Record<ModelKey, CurvePoint[]>;
}

export interface ShapFeatureImportance {
  feature: string;
  label: string;
  unit: string;
  mean_abs_shap: number;
  mean_signed_shap: number;
}

export interface BeeswarmFeature {
  feature: string;
  label: string;
  mean_abs_shap: number;
  points: {
    id: number;
    shap: number;
    norm: number;
    raw: string;
    target: number;
  }[];
}

export interface DependenceFeature {
  feature: string;
  label: string;
  unit: string;
  is_numeric: boolean;
  interaction_feature: string;
  interaction_label: string;
  points: {
    x: number | string;
    shap: number;
    color_norm: number;
    inter_raw: string;
    target: number;
  }[];
}

export interface ShapPayload {
  model: ModelKey;
  model_label: string;
  space: string;
  expected_value: number;
  sample_size: number;
  feature_importance: ShapFeatureImportance[];
  beeswarm: BeeswarmFeature[];
  dependence: Record<string, DependenceFeature>;
  waterfalls: ShapWaterfall[];
}

export interface AboutPayload {
  dataset: {
    name: string;
    total_samples: number;
    train_samples: number;
    test_samples: number;
    n_features: number;
    n_transformed_features: number;
    positive_count: number;
    negative_count: number;
    positive_rate: number;
    imbalance_ratio: number;
    numeric_stats: Record<
      string,
      {
        label: string;
        unit: string;
        overall_median: number;
        overall_mean: number;
        positive_mean: number;
        negative_mean: number;
        missing: number;
      }
    >;
    missing_counts: Record<string, number>;
  };
  model_configs: Record<
    ModelKey,
    {
      name: string;
      params: Record<string, string>;
    }
  >;
  features: FeatureMeta[];
}
