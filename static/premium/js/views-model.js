/* ============================================================
   模型实验室
   ============================================================ */
(function () {
  "use strict";
  const JP = window.JP;
  const { ui, state, PALETTE } = JP;
  const { esc, fmtNum, fmtInt, fmtPct, fmtSigned, icon, clamp } = ui;

  let predictTimer = null;
  let predictSeq = 0;

  function render() {
    const data = state.data;
    const online = data.model.online;
    const modelCount = data.model.modelCount || data.model.benchmark.modelCount || 17;
    const recs = data.model.benchmark.recommendations;
    const indexRec = recs.find((r) => r.target === "index");
    const distanceRec = recs.find((r) => r.target === "distance");
    return `
      <section class="page-head">
        <div>
          <div class="eyebrow">Model Lab · 模型实验室</div>
          <h1 class="page-title">从相关，到<span class="accent">可推演</span></h1>
          <p class="page-sub">第三轮 · ${modelCount} 个候选模型、2 个通勤目标、5×5 折交叉验证与单次留出集并列呈现。右侧输入城市条件，实时观察推断值与敏感度。城市表与全国指标已切换为模型预测口径。</p>
        </div>
        <div class="page-actions">
          <span class="chip is-soft">${icon("flask", "ico-sm")} ${modelCount} 模型 × 2 目标</span>
          <span class="chip is-soft">5×5 折 CV</span>
        </div>
      </section>

      <div class="model-summary-grid">
        ${summaryCard(indexRec, online.index, "index", true)}
        ${summaryCard(distanceRec, online.distance, "distance", false)}
      </div>

      <div class="grid">
        <section class="panel span-7">
          <div class="panel-head">
            <div><h2 class="panel-title">模型交叉验证对比</h2><p class="panel-sub">按 5×5 折交叉验证 R² 排序，越靠右越稳定</p></div>
            <div class="segmented" id="model-target-tabs">
              <button class="seg-btn ${state.modelTarget === "index" ? "is-active" : ""}" data-model-target="index">一小时通勤率</button>
              <button class="seg-btn ${state.modelTarget === "distance" ? "is-active" : ""}" data-model-target="distance">平均通勤距离</button>
            </div>
          </div>
          <div class="panel-body" style="padding:8px 14px 12px"><div id="model-cv-chart" class="chart" style="height:342px"></div></div>
          <p class="panel-note" style="padding-top:0">灰绿色为候选模型，深绿色为当前目标的最优模型。误差棒数据未在图中重复绘制，详见右侧表。</p>
        </section>
        <section class="panel span-5">
          <div class="panel-head"><div><h2 class="panel-title">指标明细</h2><p class="panel-sub">CV 与单次留出集两种口径</p></div><span class="tag">RMSE / R²</span></div>
          <div id="model-table-host">${tableHTML()}</div>
        </section>
      </div>

      <section class="panel" style="margin-bottom:16px">
        <div class="panel-head">
          <div><h2 class="panel-title">在线通勤推断</h2><p class="panel-sub">拖动城市条件，模型会同时给出基线预测与通勤时间、拥堵与公交三杠杆的优化情景</p></div>
          <span class="tag amber">实时推断 · 非实测</span>
        </div>
        <div class="panel-body">
          <div class="predict-grid">
            <div>
              <div class="predict-form" id="predict-form">${formFieldsHTML()}</div>
              <div class="predict-presets">
                <span class="toolbar-label">快速载入</span>
                <button class="chip" data-preset="mean">全国均值</button>
                <button class="chip" data-preset="metro">超大城市</button>
                <button class="chip" data-preset="kunming">昆明语境</button>
              </div>
            </div>
            <div class="predict-result" id="predict-result">
              <div class="predict-result-head">
                <div><span>LIVE INFERENCE</span><strong>在线推断结果</strong></div>
                <span class="predict-live"><i></i> 模型就绪</span>
              </div>
              <div class="predict-result-body" id="predict-result-body">
                <div class="empty" style="padding:30px 10px"><strong>正在校准…</strong>载入模型输入</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div class="grid">
        <section class="panel span-6 importance-panel">
          <div class="panel-head">
            <div><h2 class="panel-title">特征重要性 Top 10</h2><p class="panel-sub">置换重要性：打乱该特征后 R² 的平均下降量</p></div>
            <span class="tag">Permutation</span>
          </div>
          <div class="panel-body"><div id="importance-chart" class="chart" style="height:300px"></div></div>
        </section>
        <section class="panel span-6">
          <div class="panel-head"><div><h2 class="panel-title">怎么读这组模型指标</h2><p class="panel-sub">样本仅 100 城，单次留出集波动很大</p></div><span class="tag amber">小样本</span></div>
          <div class="panel-body" style="padding-top:12px">
            <div class="peer-list">
              <div class="peer" style="cursor:default"><span><span class="peer-name">CV 标准差</span><span class="peer-meta">25 折之间的 R² 波动</span></span><span class="peer-value">越小越稳</span></div>
              <div class="peer" style="cursor:default"><span><span class="peer-name">5×5 折 CV</span><span class="peer-meta">比单次留出集更稳的选型依据</span></span><span class="peer-value">推荐口径</span></div>
              <div class="peer" style="cursor:default"><span><span class="peer-name">留出集最优</span><span class="peer-meta">仅 19–20 条，R² 波动可达 ±0.15</span></span><span class="peer-value">仅作参考</span></div>
            </div>
            <div style="margin-top:13px;padding:12px 13px;border-radius:10px;background:var(--panel-soft);border:1px solid var(--line);color:var(--muted);font-size:10px;line-height:1.7">
              <b style="color:var(--ink-2)">在线推断引擎</b><br>
              一小时通勤率：${esc(online.index.engine)}，25 折 CV R² ${fmtNum(online.index.r2, 3)}。<br>
              平均通勤距离：${esc(online.distance.engine)}，25 折 CV R² ${fmtNum(online.distance.r2, 3)}。<br>
              输入值经范围校验后进入 pipeline；推断结果用于情景讨论，不替代实测调查。
            </div>
          </div>
        </section>
      </div>`;
  }

  function summaryCard(rec, online, target, dark) {
    const isIndex = target === "index";
    return `<article class="model-summary ${dark ? "dark" : ""}">
      <div class="model-summary-head">
        <div>
          <div class="model-summary-title">${isIndex ? "目标一 · 一小时通勤率" : "目标二 · 平均通勤距离"}</div>
          <div class="model-summary-name">${esc(rec?.model || "—")}</div>
        </div>
        <span class="tag ${dark ? "green" : "amber"}">回归 · 5×5折 CV</span>
      </div>
      <div class="model-summary-values">
        <div><span>CV R²</span><strong>${fmtNum(rec?.cvR2, 4)}</strong></div>
        <div><span>CV RMSE</span><strong>${fmtNum(rec?.cvRmse, isIndex ? 4 : 3)}<small>${isIndex ? "" : " km"}</small></strong></div>
        <div><span>留出集 R²</span><strong>${fmtNum(rec?.testR2, 3)}</strong></div>
      </div>
      <div class="model-summary-foot">在线引擎：${esc(online.engine)} · 25 折 CV R² ${fmtNum(online.r2, 3)} · n=${online.n}</div>
    </article>`;
  }

  function currentRows() {
    return state.data.model.benchmark.byTarget[state.modelTarget] || [];
  }

  function shortModel(name) {
    if (name.includes("加权集成")) return "加权集成·3模型";
    return name
      .replace("（Matérn 0.5）", "")
      .replace("（RBF核）", "·RBF")
      .replace("_多项式交互", "·交互")
      .replace("_huber损失", "·huber")
      .replace("Bagging(Ridge样条)", "Bagging·Ridge")
      .replace("Bagging(GPR)", "Bagging·GPR")
      .replace(" 回归", "")
      .replace(" 样条", "·样条");
  }

  function tableHTML() {
    const rows = currentRows();
    const best = rows[0]?.modelRaw;
    return `<div class="model-table-wrap">
      <table class="model-table">
        <thead><tr><th>模型</th><th>CV R²</th><th>CV RMSE</th><th>测试 R²</th><th>CV 标准差</th></tr></thead>
        <tbody>
          ${rows.map((row) => `<tr class="${row.modelRaw === best ? "is-best" : ""}">
            <td>${esc(row.model)}${row.modelRaw === best ? '<span class="model-badge">BEST</span>' : ""}</td>
            <td>${fmtNum(row.cvR2, 4)}</td>
            <td>${fmtNum(row.cvRmse, state.modelTarget === "index" ? 4 : 3)}</td>
            <td>${fmtNum(row.testR2, 3)}</td>
            <td>${fmtNum(row.cvR2Std, 3)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
    <p class="panel-note" style="padding:10px 15px 13px">最优模型按 <b>CV R²</b> 选择；${state.modelTarget === "index" ? "一小时通勤率经稳健残差剔除，n=93。" : "平均通勤距离同样稳健剔除，n=93。"}</p>`;
  }

  function renderModelChart() {
    const rows = [...currentRows()].sort((a, b) => a.cvR2 - b.cvR2);
    const isIndex = state.modelTarget === "index";
    ui.chart("model-cv-chart", {
      animationDuration: 700,
      grid: { left: 132, right: 42, top: 10, bottom: 28 },
      tooltip: {
        ...ui.tooltip, trigger: "axis", axisPointer: { type: "shadow" },
        formatter: (params) => {
          const p = params[0];
          const row = rows.find((r) => shortModel(r.model) === p.name);
          return `<b>${esc(row ? row.model : p.name)}</b><br>CV R² ${fmtNum(p.value, 4)}<br>CV RMSE ${fmtNum(row?.cvRmse, 4)}`;
        },
      },
      xAxis: {
        type: "value", min: 0, max: 0.9,
        ...ui.axisStyle,
        axisLabel: { color: "#999488", fontSize: 8, formatter: (v) => v.toFixed(1) },
      },
      yAxis: {
        type: "category", data: rows.map((r) => shortModel(r.model)),
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: "#6D6B60", fontSize: 9, fontFamily: "Manrope, Microsoft YaHei" },
      },
      series: [{
        type: "bar",
        data: rows.map((r, i) => ({
          value: r.cvR2,
          itemStyle: {
            color: i === rows.length - 1 ? PALETTE.green : "#b9cfc2",
            borderRadius: [0, 4, 4, 0],
          },
        })),
        barWidth: 9,
        label: {
          show: true, position: "right", color: "#6D6B60", fontSize: 8.5,
          fontFamily: "Instrument Serif, Bahnschrift, serif", formatter: (p) => Number(p.value).toFixed(3),
        },
        showBackground: true,
        backgroundStyle: { color: "rgba(227,223,212,.35)", borderRadius: 4 },
      }],
    });
  }

  function renderImportance() {
    const rows = [...(state.data.model.importance[state.modelTarget] || [])].reverse();
    ui.chart("importance-chart", {
      animationDuration: 700,
      grid: { left: 104, right: 44, top: 8, bottom: 20 },
      tooltip: {
        ...ui.tooltip, trigger: "axis", axisPointer: { type: "shadow" },
        formatter: (params) => `<b>${esc(params[0].name)}</b><br>重要性 ${fmtNum(params[0].value, 4)}`,
      },
      xAxis: { type: "value", ...ui.axisStyle, axisLabel: { show: false }, splitLine: { show: false } },
      yAxis: {
        type: "category", data: rows.map((r) => r.label),
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: "#6D6B60", fontSize: 8.5, fontFamily: "Manrope, Microsoft YaHei" },
      },
      series: [{
        type: "bar",
        data: rows.map((r, i) => ({
          value: r.value,
          itemStyle: {
            color: i >= rows.length - 3 ? PALETTE.amber : "#9fc1b0",
            borderRadius: [0, 4, 4, 0],
          },
        })),
        barWidth: 8,
        label: {
          show: true, position: "right", color: "#6D6B60", fontSize: 8,
          formatter: (p) => Number(p.value).toFixed(3),
        },
      }],
    });
  }

  function formFieldsHTML() {
    const specs = state.data.model.online.formFields;
    const values = state.modelInput;
    return Object.entries(specs).map(([key, spec]) => {
      const value = Number(values[key] ?? spec.default);
      const pct = ((value - spec.min) / (spec.max - spec.min)) * 100;
      return `<div class="slider-field">
        <div class="slider-head">
          <label for="range-${key}">${esc(spec.label)}<span style="color:var(--faint);font-size:8px;margin-left:3px">${esc(spec.unit || "")}</span></label>
          <output id="out-${key}">${formatField(key, value)}</output>
        </div>
        <input class="range" id="range-${key}" data-field="${key}" type="range"
          min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${value}" style="--pct:${clamp(pct, 0, 100)}%">
      </div>`;
    }).join("");
  }

  function formatField(key, value) {
    const spec = state.data.model.online.formFields[key];
    if (!spec) return fmtNum(value, 2);
    if (key === "gdp") return fmtInt(value);
    return fmtNum(value, spec.decimals ?? 1);
  }

  function setInputsFromPreset(preset) {
    const fields = state.data.model.online.formFields;
    let values;
    if (preset === "mean") {
      values = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.default]));
    } else if (preset === "metro") {
      values = {
        populationDensity: 5500, roadDensity: 7.6, commuteTime: 44,
        congestion: 1.55, peakSpeed: 29, busCapacity: 52,
        gdp: 36000, travelIntensity: 6.2, agingRate: 21,
      };
    } else {
      const city = JP.cityById("kunming");
      values = city ? JP.modelInputFromCity(city) : Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.default]));
    }
    Object.entries(values).forEach(([key, value]) => {
      if (!fields[key]) return;
      const v = clamp(value, fields[key].min, fields[key].max);
      state.modelInput[key] = v;
      const input = document.getElementById(`range-${key}`);
      if (input) {
        input.value = v;
        input.style.setProperty("--pct", `${((v - fields[key].min) / (fields[key].max - fields[key].min)) * 100}%`);
      }
      const out = document.getElementById(`out-${key}`);
      if (out) out.textContent = formatField(key, v);
    });
    predictNow();
  }

  function renderPrediction(result) {
    const host = document.getElementById("predict-result-body");
    if (!host) return;
    const opt = result.optimized;
    const maxSens = Math.max(...result.sensitivity.map((s) => s.score), 0.001);
    host.innerHTML = `
      <div class="result-pair">
        <div class="result-stat">
          <span>一小时通勤率</span>
          <strong>${fmtNum(result.commuteIndexPct, 1)}<small>%</small></strong>
          <div class="delta ${opt.deltaIndex < 0 ? "neg" : ""}">优化情景 ${fmtSigned(opt.deltaIndex, 2, " pp")}</div>
        </div>
        <div class="result-stat">
          <span>平均通勤距离</span>
          <strong>${fmtNum(result.commuteDistance, 2)}<small>km</small></strong>
          <div class="delta ${opt.deltaDistance > 0 ? "neg" : ""}">优化情景 ${fmtSigned(opt.deltaDistance, 2, " km")}</div>
        </div>
      </div>
      <div class="scenario-box">
        <span>优化情景 · 通勤时间 −5% / 拥堵 −5% / 公交 +10%</span>
        <p>通勤率 <b>${fmtNum(result.commuteIndexPct, 1)}%</b> → <b>${fmtNum(opt.commuteIndexPct, 1)}%</b>，距离 <b>${fmtNum(result.commuteDistance, 2)}</b> → <b>${fmtNum(opt.commuteDistance, 2)} km</b>。</p>
      </div>
      <div class="sensitivity">
        <div class="sensitivity-head"><span>敏感度 · 单变量 +10%</span><span>对预测值的影响</span></div>
        ${result.sensitivity.map((s) => `
          <div class="sens-row">
            <span class="sens-label">${esc(s.label)}</span>
            <span class="sens-track"><i style="width:${clamp((s.score / maxSens) * 100, 3, 100)}%"></i></span>
            <span class="sens-value">${fmtSigned(s.deltaIndex, 2)} pp</span>
          </div>`).join("")}
      </div>
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:8px;color:var(--faint);font-size:8.5px">
        <span>单程碳排 · 公交 ${fmtNum(result.carbon.busPerTripKg, 2)} kg / 燃油车 ${fmtNum(result.carbon.carPerTripKg, 2)} kg</span>
        <span>${esc(result.engine.split("/")[0].trim())}</span>
      </div>`;
  }

  function renderPredictionError() {
    const host = document.getElementById("predict-result-body");
    if (!host) return;
    host.innerHTML = `<div class="empty" style="padding:30px 10px"><strong>推断服务暂不可用</strong>请确认 /api/predict 已启动。</div>`;
  }

  async function predictNow() {
    clearTimeout(predictTimer);
    const seq = ++predictSeq;
    const result = document.getElementById("predict-result");
    result?.classList.add("predict-loading");
    try {
      const data = await JP.fetchJSON("/api/predict", {
        method: "POST",
        body: JSON.stringify({ features: state.modelInput }),
      });
      if (seq !== predictSeq) return;
      renderPrediction(data);
    } catch (error) {
      if (seq === predictSeq) renderPredictionError();
    } finally {
      if (seq === predictSeq) result?.classList.remove("predict-loading");
    }
  }

  function schedulePredict() {
    clearTimeout(predictTimer);
    predictTimer = setTimeout(predictNow, 260);
  }

  function init() {
    document.getElementById("model-target-tabs")?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-model-target]");
      if (!btn) return;
      state.modelTarget = btn.getAttribute("data-model-target");
      document.querySelectorAll("#model-target-tabs .seg-btn").forEach((el) => el.classList.toggle("is-active", el === btn));
      renderModelChart();
      const host = document.getElementById("model-table-host");
      if (host) host.innerHTML = tableHTML();
      renderImportance();
    });

    document.getElementById("predict-form")?.addEventListener("input", (event) => {
      const input = event.target.closest("[data-field]");
      if (!input) return;
      const key = input.getAttribute("data-field");
      const spec = state.data.model.online.formFields[key];
      const value = Number(input.value);
      state.modelInput[key] = value;
      const out = document.getElementById(`out-${key}`);
      if (out) out.textContent = formatField(key, value);
      input.style.setProperty("--pct", `${((value - spec.min) / (spec.max - spec.min)) * 100}%`);
      schedulePredict();
    });

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => setInputsFromPreset(btn.getAttribute("data-preset")));
    });

    renderModelChart();
    renderImportance();
    predictNow();
  }

  JP.views.model = { render, init };
})();
