# -*- coding: utf-8 -*-
"""经纬 · 城市通勤与校园减碳实验室 — Flask 应用入口。

本地运行：
    python app.py
生产（Windows 也可）：
    waitress-serve --listen=0.0.0.0:8000 wsgi:app
"""
from __future__ import annotations

import csv
import io
import json
import math
import os
from pathlib import Path

import joblib
import numpy as np
from flask import Flask, Response, jsonify, render_template, request

import commute_ml

BASE_DIR = Path(__file__).resolve().parent
DASHBOARD_PATH = BASE_DIR / "static" / "data" / "dashboard.json"
MODEL_PATH = BASE_DIR / "models" / "commute_models.joblib"

with DASHBOARD_PATH.open("r", encoding="utf-8") as fh:
    DASHBOARD = json.load(fh)

MODEL_BUNDLE = joblib.load(MODEL_PATH)
CITY_INDEX = {city["id"]: city for city in DASHBOARD["cities"]}

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024
app.json.ensure_ascii = False
app.json.sort_keys = False


@app.after_request
def security_and_cache(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; img-src 'self' data:; script-src 'self'; "
        "style-src 'self' 'unsafe-inline'; font-src 'self' data:; "
        "connect-src 'self'; frame-ancestors 'self'; base-uri 'self'"
    )
    if request.path.startswith("/api/predict"):
        response.headers["Cache-Control"] = "no-store"
    elif request.path == "/api/bootstrap":
        # 模型 / 数据重建后立即生效，避免浏览器继续使用旧首屏数据
        response.headers["Cache-Control"] = "no-store"
    elif request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "public, max-age=60"
    elif request.path.startswith("/static/"):
        response.headers["Cache-Control"] = "public, max-age=86400"
    else:
        response.headers["Cache-Control"] = "no-cache"
    return response


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/premium")
@app.get("/premium/")
def premium():
    """Atelier 版研究界面；不改变原版 `/`。"""
    return render_template("premium.html")


@app.get("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "cities": len(DASHBOARD["cities"]),
        "modelFeatures": len(MODEL_BUNDLE["features"]),
        "generatedAt": DASHBOARD["generatedAt"],
    })


@app.get("/api/bootstrap")
def bootstrap():
    """首屏一次性拉取；体积约 180 KB，便于离线演示。"""
    return jsonify(DASHBOARD)


@app.get("/api/overview")
def overview():
    return jsonify({
        "national": DASHBOARD["national"],
        "provinces": DASHBOARD["provinces"],
        "regions": DASHBOARD["regions"],
    })


@app.get("/api/cities")
def cities():
    q = (request.args.get("q") or "").strip().lower()
    province = (request.args.get("province") or "全部").strip()
    region = (request.args.get("region") or "全部").strip()
    sort = request.args.get("sort") or "index1hr"
    order = (request.args.get("order") or "desc").lower()
    try:
        page = max(1, int(request.args.get("page", 1)))
        page_size = min(100, max(1, int(request.args.get("page_size", 20))))
    except ValueError:
        return jsonify({"error": "page/page_size 必须为整数"}), 400

    allowed_sort = {
        "name", "province", "index1hr", "distance", "density",
        "road", "commuteTime", "completeness",
    }
    if sort not in allowed_sort:
        return jsonify({"error": f"不支持的排序字段: {sort}"}), 400

    rows = list(DASHBOARD["cities"])
    if province != "全部":
        rows = [c for c in rows if c["province"] == province]
    if region != "全部":
        rows = [c for c in rows if c["region"] == region]
    if q:
        rows = [
            c for c in rows
            if q in f"{c['name']}{c['nameEn']}{c['province']}{c['region']}".lower()
        ]

    if sort in ("name", "province"):
        rows.sort(key=lambda c: c[sort], reverse=(order == "desc"))
    else:
        present = [c for c in rows if c.get(sort) is not None]
        missing = [c for c in rows if c.get(sort) is None]
        present.sort(key=lambda c: c[sort], reverse=(order == "desc"))
        rows = present + missing

    total = len(rows)
    start = (page - 1) * page_size
    page_rows = rows[start:start + page_size]
    return jsonify({
        "total": total,
        "page": page,
        "pageSize": page_size,
        "pages": math.ceil(total / page_size) if total else 0,
        "items": page_rows,
    })


@app.get("/api/cities/<city_id>")
def city_detail(city_id: str):
    city = CITY_INDEX.get(city_id)
    if not city:
        return jsonify({"error": "城市不存在"}), 404
    peers = similar_cities(city, 4)
    return jsonify({"city": city, "peers": peers})


def similar_cities(city: dict, count: int = 4) -> list[dict]:
    keys = ("density", "gdp", "distance")
    stats = {}
    for key in keys:
        values = [c[key] for c in DASHBOARD["cities"] if c.get(key) is not None]
        mean = float(np.mean(values))
        sd = float(np.std(values)) or 1.0
        stats[key] = (mean, sd)
    scored = []
    for other in DASHBOARD["cities"]:
        if other["id"] == city["id"] or other.get("index1hr") is None:
            continue
        score = 0.0
        for key in keys:
            a = (city[key] - stats[key][0]) / stats[key][1]
            b = (other[key] - stats[key][0]) / stats[key][1]
            score += (a - b) ** 2
        scored.append((score, other))
    scored.sort(key=lambda item: item[0])
    return [item[1] for item in scored[:count]]


@app.get("/api/model")
def model_info():
    return jsonify(DASHBOARD["model"])


@app.get("/api/yunnan")
def yunnan_info():
    return jsonify(DASHBOARD["yunnan"])


@app.post("/api/predict")
def predict():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "请求体需为 JSON 对象"}), 400
    features = payload.get("features", payload)
    if not isinstance(features, dict):
        return jsonify({"error": "features 需为对象"}), 400

    clean: dict[str, float] = {}
    for key, spec in MODEL_BUNDLE["formFields"].items():
        if key not in features:
            continue
        try:
            value = float(features[key])
        except (TypeError, ValueError):
            return jsonify({"error": f"{key} 必须为数值"}), 400
        if not math.isfinite(value):
            return jsonify({"error": f"{key} 不能为 NaN/Infinity"}), 400
        clean[key] = min(spec["max"], max(spec["min"], value))

    try:
        result = commute_ml.predict_bundle(MODEL_BUNDLE, clean)
    except Exception as exc:  # pragma: no cover - 防御性兜底
        app.logger.exception("prediction failed")
        return jsonify({"error": "推断失败", "detail": str(exc)}), 500
    return jsonify(result)


@app.get("/api/export/cities.csv")
def export_cities():
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "城市", "英文名", "省份", "区域", "一小时通勤率(模型预测,%)", "平均通勤距离(模型预测,km)",
        "一小时通勤率(实测,%)", "平均通勤距离(实测,km)",
        "人口密度(人/km²)", "路网密度(km/km²)", "平均通勤时间(min)", "GDP(亿元)",
        "公交45分钟覆盖(%)", "数据完整度(%)", "数据质量",
    ])
    for c in DASHBOARD["cities"]:
        writer.writerow([
            c["name"], c["nameEn"], c["province"], c["region"],
            c["index1hr"] if c["index1hr"] is not None else "",
            c["distance"],
            c.get("observedIndex1hr") if c.get("observedIndex1hr") is not None else "",
            c.get("observedDistance") if c.get("observedDistance") is not None else "",
            c["density"], c["road"], c["commuteTime"], c["gdp"],
            c["bus"] if c["bus"] is not None else "",
            c["completeness"], c["quality"],
        ])
    data = "\ufeff" + output.getvalue()
    return Response(
        data,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=city_commute_100.csv"},
    )


@app.errorhandler(404)
def not_found(error):
    if request.path.startswith("/api/"):
        return jsonify({"error": "资源不存在"}), 404
    return render_template("index.html"), 404


@app.errorhandler(500)
def server_error(error):  # pragma: no cover
    if request.path.startswith("/api/"):
        return jsonify({"error": "服务器内部错误"}), 500
    return "Internal Server Error", 500


def main():
    # 绑定 0.0.0.0 以便同一局域网的其他设备访问；仅建议在可信网络中使用。
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    try:
        from waitress import serve
        print(f"经纬工作台已启动：http://{host}:{port}")
        serve(app, host=host, port=port, threads=6)
    except ImportError:
        print(f"Waitress 未安装，使用 Flask 内置服务器：http://{host}:{port}")
        app.run(host=host, port=port, debug=False)


if __name__ == "__main__":
    main()
