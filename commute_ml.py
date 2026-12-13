# -*- coding: utf-8 -*-
"""通勤预测在线推断引擎（第三轮最优模型）。

口径变更（相对前两轮）
------------------
* 异常值：由「目标 IQR + IsolationForest」改为「迭代 Huber + 学生化残差 |>3|」，
  按规律识别异常而非按数值大小识别；剔除后两目标样本量均为 93。
* 特征：用前向序列选择 + 重复 5 折交叉验证定特征数。
  一小时通勤率 k=17；平均通勤距离 k=5。
* 模型：
  - 一小时通勤率：ElasticNet(0.55) + Ridge-样条(0.23) + GPR(0.22) 加权集成，
    CV R²=0.6794，CV RMSE=0.0127；
  - 平均通勤距离：Huber 回归（ε=2.0, α=0.001），CV R²=0.8175，CV RMSE=0.3263。
* 评价：RepeatedKFold(5 折 × 5 次 = 25 折)；留出集仅用于并列参考。

模型仅在服务端加载；输入经范围校验后进入 pipeline。
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin, TransformerMixin
from sklearn.compose import ColumnTransformer
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import ConstantKernel, Matern, WhiteKernel
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import ElasticNet, HuberRegressor, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, RepeatedKFold, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import SplineTransformer, StandardScaler

RNG = 42
TARGETS = {
    "Commute_Index_1hr": "一小时通勤率",
    "Average_Commute_Distance": "平均通勤距离",
}
HEAVY = [
    "Population_Density", "GDP", "First_Industry_Value", "Second_Industry_Value",
    "Third_Industry_Value", "Retail_Sales", "Household_Deposit", "Staff_Wage",
    "Hospital_Count", "Student_Count",
]

# 第三轮选出的特征（前向序列选择 + 25 折交叉验证）
INDEX_COLS = [
    "log_GDP", "log_Second_Industry_Value", "log_Third_Industry_Value",
    "log_Staff_Wage", "log_Hospital_Count", "Aging_Rate",
    "Commute_Congestion_Index", "Average_Commute_Time_min", "Travel_Indensity",
    "share_primary", "share_secondary", "share_tertiary", "gdp_per_wage",
    "deposit_per_wage", "traffic_pressure", "supply_index", "hosp_per_density",
]
DISTANCE_COLS = [
    "log_Retail_Sales", "Aging_Rate", "Average_Commute_Time_min",
    "Traffic_Noise", "share_primary",
]
INDEX_SPLINE = [
    "log_GDP", "log_Second_Industry_Value", "log_Third_Industry_Value",
    "log_Staff_Wage", "log_Hospital_Count", "Aging_Rate",
    "Commute_Congestion_Index", "Average_Commute_Time_min",
]
INDEX_WEIGHTS = [0.55, 0.23, 0.22]  # ElasticNet / Ridge-样条 / GPR

# 原始表中可用于推断的字段（顺序固定，便于复现）
RAW_FIELDS = [
    "Population_Density", "Aging_Rate", "Actual_speed_during_peak_commuting_hours",
    "Commute_Congestion_Index", "Average_Commute_Time_min", "Road_Network_Density",
    "Bus_Service_Capacity_45min", "Travel_Indensity", "GDP", "First_Industry_Value",
    "Second_Industry_Value", "Third_Industry_Value", "Student_Count", "Traffic_Noise",
    "Hospital_Count", "Retail_Sales", "Staff_Wage", "Household_Deposit",
]

# 暴露给前端的字段（camelCase -> 原始列名）
FORM_FIELDS = {
    "populationDensity": "Population_Density",
    "roadDensity": "Road_Network_Density",
    "commuteTime": "Average_Commute_Time_min",
    "congestion": "Commute_Congestion_Index",
    "peakSpeed": "Actual_speed_during_peak_commuting_hours",
    "busCapacity": "Bus_Service_Capacity_45min",
    "gdp": "GDP",
    "travelIntensity": "Travel_Indensity",
    "agingRate": "Aging_Rate",
}

ENGINE_INDEX = "ElasticNet 0.55 + Ridge-样条 0.23 + GPR 0.22 加权集成"
ENGINE_DISTANCE = "Huber 回归（ε=2.0，α=0.001）"


class ColumnSubset(BaseEstimator, TransformerMixin):
    """按列名取子集并转 numpy，保证在线输入只喂选中的特征。"""

    def __init__(self, columns=None):
        self.columns = columns or []

    def fit(self, X, y=None):  # noqa: N803
        return self

    def transform(self, X):  # noqa: N803
        frame = X[self.columns] if isinstance(X, pd.DataFrame) else np.asarray(X)
        return np.asarray(frame, dtype=float)


class WeightedEnsemble(BaseEstimator, RegressorMixin):
    """定权重的成员集成；成员须在模块级定义以便 joblib 反序列化。"""

    def __init__(self, members=None, weights=None):
        self.members = members or []
        self.weights = weights

    def fit(self, X, y):  # noqa: N803
        from sklearn.base import clone

        self.fitted_ = [clone(m).fit(X, y) for m in self.members]
        return self

    def predict(self, X):  # noqa: N803
        stacked = np.column_stack([m.predict(X) for m in self.fitted_])
        return stacked @ np.asarray(self.weights, dtype=float)


def spline_block(n_features: int, cont_idx: list[int], n_knots: int = 3) -> ColumnTransformer:
    rest = [i for i in range(n_features) if i not in cont_idx]
    return ColumnTransformer([
        ("rest", Pipeline([("imp", SimpleImputer(strategy="median")),
                           ("sc", StandardScaler())]), rest),
        ("spl", Pipeline([("imp", SimpleImputer(strategy="median")),
                          ("sc", StandardScaler()),
                          ("spl", SplineTransformer(n_knots=n_knots, degree=3,
                                                    extrapolation="linear"))]), cont_idx),
    ])


def build_index_pipeline() -> Pipeline:
    cont_idx = [INDEX_COLS.index(c) for c in INDEX_SPLINE]
    members = [
        Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler()),
                  ("m", ElasticNet(alpha=0.000221221629107045, l1_ratio=0.1, max_iter=100000))]),
        Pipeline([("blk", spline_block(len(INDEX_COLS), cont_idx, 3)),
                  ("m", Ridge(alpha=0.2682695795279725))]),
        Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler()),
                  ("m", GaussianProcessRegressor(
                      normalize_y=True, alpha=0.01, random_state=RNG,
                      kernel=ConstantKernel(1.0) * Matern(length_scale=1.0, nu=0.5)
                      + WhiteKernel(1e-5)))]),
    ]
    return Pipeline([
        ("subset", ColumnSubset(INDEX_COLS)),
        ("model", WeightedEnsemble(members=members, weights=INDEX_WEIGHTS)),
    ])


def build_distance_pipeline() -> Pipeline:
    return Pipeline([
        ("subset", ColumnSubset(DISTANCE_COLS)),
        ("imp", SimpleImputer(strategy="median")),
        ("sc", StandardScaler()),
        ("model", HuberRegressor(alpha=0.001, epsilon=2.0, max_iter=2000)),
    ])


def load_city_frame(path: str) -> pd.DataFrame:
    df = pd.read_excel(path, sheet_name=0)
    df.columns = [str(c).strip().replace(" ", "_") for c in df.columns]
    return df


def build_features(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    """27 个数值特征；目标本身不进入特征。"""
    tot = (
        df["First_Industry_Value"] + df["Second_Industry_Value"]
        + df["Third_Industry_Value"]
    )
    feats = pd.DataFrame(index=df.index)
    for col in HEAVY:
        feats["log_" + col] = np.log1p(df[col].clip(lower=0))

    skip = set(HEAVY) | set(TARGETS) | {"City"}
    for col in df.select_dtypes(include=[np.number]).columns:
        if col not in skip:
            feats[col] = df[col]

    feats["share_primary"] = df["First_Industry_Value"] / tot
    feats["share_secondary"] = df["Second_Industry_Value"] / tot
    feats["share_tertiary"] = df["Third_Industry_Value"] / tot
    feats["gdp_per_wage"] = df["GDP"] / (df["Staff_Wage"] / 12.0)
    feats["deposit_per_wage"] = df["Household_Deposit"] / df["Staff_Wage"]
    feats["traffic_pressure"] = (
        df["Commute_Congestion_Index"]
        * df["Actual_speed_during_peak_commuting_hours"]
    )
    feats["supply_index"] = (
        df["Bus_Service_Capacity_45min"] * df["Road_Network_Density"]
    )
    feats["hosp_per_density"] = df["Hospital_Count"] / np.log1p(df["Population_Density"])
    feats["missing_cnt"] = df.select_dtypes(include=[np.number]).isna().sum(axis=1)

    names = [c for c in feats.columns if c not in TARGETS]
    return feats[names].astype(float), names


def robust_trim(X: pd.DataFrame, y: np.ndarray, z: float = 3.0, max_rounds: int = 4):
    """迭代 Huber 回归 + 学生化残差剔除（第三轮口径）。"""
    frame = X.fillna(X.median(numeric_only=True))
    Z = StandardScaler().fit_transform(frame.to_numpy(dtype=float))
    keep = np.ones(len(y), dtype=bool)
    for _ in range(max_rounds):
        hub = HuberRegressor(alpha=1e-3, epsilon=1.35, max_iter=800).fit(Z[keep], y[keep])
        resid = y - hub.predict(Z)
        sd = np.std(resid[keep], ddof=1)
        stud = resid / sd * np.sqrt(1 - 1 / keep.sum())
        bad = (np.abs(stud) > z) & keep
        if bad.sum() == 0:
            break
        keep &= ~bad
    return X[keep].reset_index(drop=True), np.asarray(y)[keep], keep


def _metrics(y, pred) -> dict[str, float]:
    mse = mean_squared_error(y, pred)
    return {
        "r2": float(r2_score(y, pred)),
        "rmse": float(np.sqrt(mse)),
        "mae": float(mean_absolute_error(y, pred)),
        "mse": float(mse),
    }


@dataclass
class TrainedBundle:
    bundle: dict[str, Any]
    metrics: dict[str, dict[str, float]]


def train_models(city_data_path: str) -> TrainedBundle:
    df = load_city_frame(city_data_path)
    defaults = {}
    for col in RAW_FIELDS:
        defaults[col] = float(pd.to_numeric(df[col], errors="coerce").median())

    d1 = df.dropna(subset=["Commute_Index_1hr"]).copy()
    X1_all, features = build_features(d1)
    y1_all = d1["Commute_Index_1hr"].to_numpy(dtype=float)
    X1, y1, _ = robust_trim(X1_all, y1_all)
    index_pipe = build_index_pipeline()
    index_pipe.fit(X1, y1)

    d2 = df.dropna(subset=["Average_Commute_Distance"]).copy()
    X2_all, _ = build_features(d2)
    y2_all = d2["Average_Commute_Distance"].to_numpy(dtype=float)
    X2, y2, _ = robust_trim(X2_all, y2_all)
    distance_pipe = build_distance_pipeline()
    distance_pipe.fit(X2, y2)

    # 与第三轮一致的重复 5 折（5×5=25 折）口径
    cv = RepeatedKFold(n_splits=5, n_repeats=5, random_state=RNG)
    scoring = {"r2": "r2", "rmse": "neg_root_mean_squared_error",
               "mae": "neg_mean_absolute_error", "mse": "neg_mean_squared_error"}
    s1 = cross_validate(index_pipe, X1, y1, cv=cv, scoring=scoring, n_jobs=1)
    s2 = cross_validate(distance_pipe, X2, y2, cv=cv, scoring=scoring, n_jobs=1)
    metrics = {
        "index": {"r2": float(s1["test_r2"].mean()), "rmse": float(-s1["test_rmse"].mean()),
                  "mae": float(-s1["test_mae"].mean()), "mse": float(-s1["test_mse"].mean()),
                  "n": int(len(y1)), "cv": "5×5 折交叉验证（25 折）"},
        "distance": {"r2": float(s2["test_r2"].mean()), "rmse": float(-s2["test_rmse"].mean()),
                     "mae": float(-s2["test_mae"].mean()), "mse": float(-s2["test_mse"].mean()),
                     "n": int(len(y2)), "cv": "5×5 折交叉验证（25 折）"},
    }

    # 置换重要性：在当前选中的特征空间里解释“哪组变量在支撑预测”
    pi1 = permutation_importance(
        index_pipe, X1[INDEX_COLS], y1, n_repeats=20, random_state=RNG, scoring="r2"
    )
    pi2 = permutation_importance(
        distance_pipe, X2[DISTANCE_COLS], y2, n_repeats=20, random_state=RNG, scoring="r2"
    )
    importance = {
        "index": [
            {"feature": col, "value": float(val)}
            for col, val in sorted(zip(INDEX_COLS, pi1.importances_mean), key=lambda x: x[1], reverse=True)
        ],
        "distance": [
            {"feature": col, "value": float(val)}
            for col, val in sorted(zip(DISTANCE_COLS, pi2.importances_mean), key=lambda x: x[1], reverse=True)
        ],
    }

    # 展示字段的合理输入范围：真实值 ±10%，并给出中位数默认值
    specs = {}
    meta = {
        "populationDensity": ("人口密度", "人/km²", 100, 100),
        "roadDensity": ("路网密度", "km/km²", 0.1, 0.1),
        "commuteTime": ("平均通勤时间", "分钟", 1, 1),
        "congestion": ("通勤拥堵指数", "", 0.01, 0.01),
        "peakSpeed": ("高峰通勤速度", "km/h", 0.1, 0.1),
        "busCapacity": ("45分钟公交覆盖", "%", 0.1, 0.1),
        "gdp": ("GDP", "亿元", 1, 10),
        "travelIntensity": ("出行强度", "", 0.01, 0.01),
        "agingRate": ("老龄化率", "%", 0.1, 0.1),
    }
    for key, col in FORM_FIELDS.items():
        series = pd.to_numeric(df[col], errors="coerce").dropna()
        raw_lo, raw_hi = float(series.min()), float(series.max())
        lo = raw_lo * 0.90 if raw_lo > 0 else 0.0
        hi = raw_hi * 1.10 if raw_hi > 0 else 1.0
        specs[key] = {
            "label": meta[key][0],
            "unit": meta[key][1],
            "min": round(float(lo), 4),
            "max": round(float(hi), 4),
            "step": meta[key][2],
            "default": round(float(series.median()), 4),
            "decimals": 2 if meta[key][3] == 0.01 else (1 if meta[key][3] == 0.1 else 0),
        }

    bundle = {
        "index": index_pipe,
        "distance": distance_pipe,
        "features": features,
        "indexColumns": INDEX_COLS,
        "distanceColumns": DISTANCE_COLS,
        "defaults": defaults,
        "formFields": specs,
        "rawFields": RAW_FIELDS,
        "engines": {"index": ENGINE_INDEX, "distance": ENGINE_DISTANCE},
        "importance": importance,
    }
    return TrainedBundle(bundle=bundle, metrics=metrics)


def frame_from_payload(payload: dict, defaults: dict, form_fields: dict) -> pd.DataFrame:
    """把表单值合并到中位数 baseline，再做特征工程。"""
    raw = dict(defaults)
    for key, col in form_fields.items():
        if key in payload and payload[key] is not None:
            try:
                value = float(payload[key])
            except (TypeError, ValueError):
                continue
            if np.isfinite(value):
                raw[col] = value
    frame = pd.DataFrame([raw])
    engineered, _ = build_features(frame)
    engineered["missing_cnt"] = 0
    return engineered


def predict_bundle(bundle: dict, payload: dict) -> dict:
    """返回基线/优化情景、敏感度与单位出行碳排。"""
    form_fields = FORM_FIELDS
    specs = bundle["formFields"]
    defaults = bundle["defaults"]

    base_frame = frame_from_payload(payload, defaults, form_fields)
    idx = float(np.asarray(bundle["index"].predict(base_frame)).ravel()[0])
    dist = float(np.asarray(bundle["distance"].predict(base_frame)).ravel()[0])
    idx = float(np.clip(idx, 0.50, 0.98))
    dist = float(np.clip(dist, 2.0, 20.0))

    optimized = dict(payload)
    # 第三轮模型的实际杠杆：通勤时间（两个目标都使用）、拥堵与出行强度（一小时通勤率），
    # 公交/路网通过 supply_index 进入一小时通勤率模型，因此保留温和改善。
    for key, factor in (("commuteTime", 0.95), ("congestion", 0.95), ("travelIntensity", 0.95)):
        if key in specs:
            optimized[key] = float(payload.get(key, specs[key]["default"])) * factor
    if "busCapacity" in specs:
        optimized["busCapacity"] = float(payload.get("busCapacity", specs["busCapacity"]["default"])) * 1.10
    if "roadDensity" in specs:
        optimized["roadDensity"] = float(payload.get("roadDensity", specs["roadDensity"]["default"])) * 1.05
    opt_frame = frame_from_payload(optimized, defaults, form_fields)
    idx_opt = float(np.clip(np.asarray(bundle["index"].predict(opt_frame)).ravel()[0], 0.50, 0.98))
    dist_opt = float(np.clip(np.asarray(bundle["distance"].predict(opt_frame)).ravel()[0], 2.0, 20.0))

    # 单变量 +10% 敏感度：解释模型当前输入下“哪根杠杆更有效”
    labels = {
        "populationDensity": "人口密度", "roadDensity": "路网密度",
        "commuteTime": "通勤时间", "congestion": "拥堵指数",
        "peakSpeed": "高峰速度", "busCapacity": "公交覆盖",
        "gdp": "GDP", "travelIntensity": "出行强度", "agingRate": "老龄化率",
    }
    sens = []
    for key in specs:
        base_value = float(payload.get(key, specs[key]["default"]))
        if abs(base_value) < 1e-9:
            continue
        probe = dict(payload)
        probe[key] = base_value * 1.10
        probe_frame = frame_from_payload(probe, defaults, form_fields)
        p_idx = float(np.asarray(bundle["index"].predict(probe_frame)).ravel()[0])
        p_dist = float(np.asarray(bundle["distance"].predict(probe_frame)).ravel()[0])
        sens.append({
            "field": key,
            "label": labels[key],
            "deltaIndex": round((p_idx - idx) * 100, 3),
            "deltaDistance": round(p_dist - dist, 3),
            "score": round(abs(p_idx - idx) * 100 + abs(p_dist - dist), 3),
        })
    sens.sort(key=lambda item: item["score"], reverse=True)

    return {
        "commuteIndex": round(idx, 4),
        "commuteIndexPct": round(idx * 100, 1),
        "commuteDistance": round(dist, 2),
        "optimized": {
            "commuteIndex": round(idx_opt, 4),
            "commuteIndexPct": round(idx_opt * 100, 1),
            "commuteDistance": round(dist_opt, 2),
            "deltaIndex": round((idx_opt - idx) * 100, 2),
            "deltaDistance": round(dist_opt - dist, 2),
        },
        "sensitivity": sens[:5],
        "carbon": {
            "busPerTripKg": round(dist * 0.105, 2),
            "carPerTripKg": round(dist * 0.192, 2),
            "metroPerTripKg": round(dist * 0.0286, 2),
        },
        "engine": f"{ENGINE_INDEX} / {ENGINE_DISTANCE}",
    }
