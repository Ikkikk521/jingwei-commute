/* ============================================================
   云南高校 · 绿色出行专题
   ============================================================ */
(function () {
  "use strict";
  const JP = window.JP;
  const { ui, state, PALETTE } = JP;
  const { esc, fmtNum, fmtInt, fmtPct, icon, clamp } = ui;

  const MODE_KEYS = ["walk", "bike", "ebike", "bus", "metro", "car"];

  function yunnan() { return state.data.yunnan; }
  function campus() {
    return yunnan().campuses.find((c) => c.id === state.campusId) || yunnan().campuses[0];
  }

  function render() {
    const d = yunnan();
    const camp = campus();
    const province = d.province;
    return `
      <section class="yunnan-hero">
        <div class="yunnan-main">
          <div class="eyebrow">Yunnan Campus Mobility · 云南高校专题</div>
          <h1 class="yunnan-title">把“135”写进<br><em>学生的日常路线</em></h1>
          <p class="yunnan-sub">基于 23 所本科高校、12,568 份有效问卷与 CatBoost 减碳测算，把短途高频的校园出行拆成可观察、可推演、可行动的绿色路线。当前展示 ${province.featuredCampuses} 个代表校区。</p>
        </div>
        <div class="yunnan-stats">
          <div class="yunnan-stat"><span>本科高校</span><strong>${province.universities}<small>所</small></strong></div>
          <div class="yunnan-stat"><span>有效问卷</span><strong>${fmtInt(province.samples)}<small>份</small></strong></div>
          <div class="yunnan-stat"><span>年减碳潜力</span><strong>${fmtNum(province.annualPotentialTons / 10000, 1)}<small>万吨</small></strong></div>
          <div class="yunnan-stat"><span>周减碳率</span><strong>${fmtNum(province.reductionRate, 1)}<small>%</small></strong></div>
        </div>
      </section>

      <div class="campus-strip" id="campus-strip">
        ${d.campuses.map((item) => `
          <button class="campus-card ${item.id === camp.id ? "is-active" : ""}" data-campus-id="${item.id}">
            <span class="campus-name">${esc(item.name)}</span>
            <span class="campus-meta">${esc(item.campus)} · ${fmtInt(item.students)} 人</span>
            <span class="campus-score">${item.greenShare}<small>% 绿色</small></span>
          </button>`).join("")}
      </div>

      <div class="campus-kpis">
        <div class="campus-kpi">
          <span>年碳排放 · 样本折算</span>
          <strong>${fmtNum(camp.annualEmission, 0)}<small>tCO₂e</small></strong>
          <div class="sub">每生约 ${fmtNum(camp.perStudentEmission, 0)} kg / 年</div>
        </div>
        <div class="campus-kpi">
          <span>年减碳潜力</span>
          <strong>${fmtNum(camp.annualPotential, 0)}<small>tCO₂e</small></strong>
          <div class="sub">严格执行 135 策略 · 全量释放</div>
        </div>
        <div class="campus-kpi">
          <span>绿色出行占比</span>
          <strong>${fmtNum(camp.greenShare, 1)}<small>%</small></strong>
          <div class="sub">步行 / 骑行 / 公交 / 地铁</div>
        </div>
        <div class="campus-kpi">
          <span>在校学生 · 样本映射</span>
          <strong>${fmtInt(camp.students)}<small>人</small></strong>
          <div class="sub">问卷映射 ${fmtInt(camp.sample)} 份</div>
        </div>
      </div>

      <section class="panel" style="margin-bottom:16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px 0">
          <div style="display:flex;align-items:baseline;gap:8px"><strong style="font-size:11px">${esc(camp.name)} · ${esc(camp.campus)}</strong><span style="color:var(--faint);font-size:9px">当前方式结构</span></div>
          <span class="tag green">${esc(camp.district)}</span>
        </div>
        <div style="padding:0 16px 12px">
          <div class="mode-strip">${camp.modeMix.map((m) => `<i style="width:${m.value}%;background:${m.color}" title="${esc(m.label)} ${m.value}%"></i>`).join("")}</div>
          <div class="mode-strip-legend">${camp.modeMix.map((m) => `<span><i style="background:${m.color}"></i>${esc(m.label)} ${m.value}%</span>`).join("")}</div>
        </div>
      </section>

      <div class="grid">
        <section class="panel span-7">
          <div class="panel-head">
            <div><h2 class="panel-title">不同距离，如何选择出行方式</h2><p class="panel-sub">100% 堆积 · 依据报告图 7 的核心占比校准</p></div>
            <span class="tag">4 个距离区间</span>
          </div>
          <div class="panel-body" style="padding:6px 10px 10px"><div id="mode-distance-chart" class="chart" style="height:326px"></div></div>
          <p class="panel-note" style="padding-top:0"><b>短途高频：</b>1 km 内自行车/电动车占 44%；1–3 km 公交升至 29%；3–5 km 地铁占 23%；5 km 以上地铁以 31% 成为首选。</p>
        </section>
        <section class="panel span-5">
          <div class="panel-head">
            <div><h2 class="panel-title">校区绿色画像</h2><p class="panel-sub">六维指数 · 与 8 校均值对照</p></div>
            <span class="tag amber">0–100</span>
          </div>
          <div class="panel-body" style="padding:2px 4px 0"><div id="campus-radar" class="chart" style="height:318px"></div></div>
          <p class="panel-note" style="padding-top:0">画像指数为校区展示参数：绿色出行、成本敏感、设施便利、低碳认知、政策覆盖、短途适配。</p>
        </section>
      </div>

      <div class="grid">
        <section class="panel span-7 scenario-card">
          <div class="panel-head">
            <div><h2 class="panel-title">135 策略 · 减碳情景模拟</h2><p class="panel-sub">拖动策略覆盖率，观察可释放的年度减碳量</p></div>
            <span class="tag green">Scenario</span>
          </div>
          <div class="panel-body">
            <div class="scenario-top">
              <div>
                <div class="scenario-big" id="scenario-avoided">—<small>tCO₂e / 年</small></div>
                <p class="scenario-caption" id="scenario-caption">选择校区，开始模拟</p>
              </div>
              <div class="segmented scenario-scope" id="scope-tabs">
                <button class="seg-btn ${state.scope === "campus" ? "is-active" : ""}" data-scope="campus">当前校区</button>
                <button class="seg-btn ${state.scope === "province" ? "is-active" : ""}" data-scope="province">全省高校</button>
              </div>
            </div>
            <div class="scenario-slider">
              <div class="slider-head"><label for="coverage-range">135 策略覆盖率</label><output id="scenario-coverage-label">60%</output></div>
              <input class="range" id="coverage-range" type="range" min="0" max="100" step="1" value="${state.coverage}" style="--pct:${state.coverage}%">
            </div>
            <div class="preset-row" id="scenario-presets">
              ${yunnan().scenario.presets.map((p) => `<button class="chip ${state.coverage === p.coverage ? "is-active" : ""}" data-coverage="${p.coverage}" title="${esc(p.description)}">${p.label} · ${p.coverage}%</button>`).join("")}
            </div>
            <div style="display:grid;grid-template-columns:minmax(0,1fr) 176px;gap:12px;align-items:center;margin-top:13px">
              <div class="environment-grid" style="grid-template-columns:1fr;margin-top:0">
                <div class="env-card"><span>相当于植树</span><strong id="scenario-trees">—<small>棵 / 年</small></strong></div>
                <div class="env-card"><span>停驶燃油车</span><strong id="scenario-cars">—<small>辆 / 年</small></strong></div>
                <div class="env-card"><span>可释放潜力占比</span><strong id="scenario-percent">—<small>%</small></strong></div>
              </div>
              <div id="scenario-ring" class="scenario-ring" style="height:164px"></div>
            </div>
            <p class="panel-note" style="padding:10px 0 0" id="scenario-note"></p>
          </div>
        </section>

        <section class="panel span-5">
          <div class="panel-head">
            <div><h2 class="panel-title">通勤碳足迹计算器</h2><p class="panel-sub">按单程距离、方式与每周次数估算</p></div>
            <span class="tag">CO₂e</span>
          </div>
          <div class="panel-body">
            <div class="calc-modes" id="calc-modes">
              ${yunnan().carbonFactors.map((f) => `
                <button class="mode-chip ${state.calc.mode === f.key ? "is-active" : ""}" data-calc-mode="${f.key}">
                  <i style="background:${f.color}"></i>${esc(f.mode)}
                </button>`).join("")}
            </div>
            <div class="scenario-slider">
              <div class="slider-head"><label for="calc-distance">单程距离</label><output id="calc-distance-label">3.0 km</output></div>
              <input class="range" id="calc-distance" type="range" min="0.5" max="15" step="0.5" value="${state.calc.distance}" style="--pct:${((state.calc.distance - 0.5) / 14.5) * 100}%">
            </div>
            <div class="scenario-slider" style="margin-top:9px">
              <div class="slider-head"><label for="calc-trips">每周出行次数</label><output id="calc-trips-label">6 次</output></div>
              <input class="range" id="calc-trips" type="range" min="1" max="20" step="1" value="${state.calc.trips}" style="--pct:${((state.calc.trips - 1) / 19) * 100}%">
            </div>
            <div class="calc-output">
              <div><div class="calc-number" id="calc-weekly">—<small>kg / 周</small></div><div class="sub" id="calc-annual" style="color:var(--faint);font-size:9px;margin-top:4px">学年 — kg</div></div>
              <div class="calc-save" id="calc-save">—</div>
            </div>
            <p class="panel-note" style="padding:10px 0 0">因子来自报告表 3：公交 105、地铁 28.6、电动车 53、燃油车 192 g/(人·km)；步行与自行车为 0。学年按 32 周计。</p>
          </div>
        </section>
      </div>

      <section class="panel campus-table" style="margin-bottom:16px">
        <div class="panel-head">
          <div><h2 class="panel-title">代表校区一览</h2><p class="panel-sub">点击任意校区，切换上方画像与情景参数</p></div>
          <span class="tag green">${d.campuses.length} 个代表校区</span>
        </div>
        <div class="table-wrap" style="padding-top:8px">
          <table class="data-table">
            <thead><tr><th>校区</th><th class="num">学生规模</th><th class="num">绿色出行</th><th class="num">年排放</th><th class="num">年减碳潜力</th><th class="num">135 覆盖</th><th></th></tr></thead>
            <tbody>
              ${d.campuses.map((item) => `<tr data-campus-row="${item.id}" class="${item.id === camp.id ? "is-selected" : ""}" style="${item.id === camp.id ? "background:rgba(207,227,216,.3)" : ""}">
                <td><div class="city-cell"><span class="city-dot"></span><span><span class="city-title">${esc(item.name)}</span><span class="city-sub">${esc(item.campus)} · ${esc(item.city)}</span></span></div></td>
                <td class="num mono">${fmtInt(item.students)}</td>
                <td class="num"><span class="green-bar"><span><i style="width:${item.greenShare}%"></i></span><span class="mono">${item.greenShare}%</span></span></td>
                <td class="num mono">${fmtNum(item.annualEmission, 0)} t</td>
                <td class="num mono" style="color:var(--green);font-weight:600">${fmtNum(item.annualPotential, 0)} t</td>
                <td class="num mono">${item.policyCoverage}%</td>
                <td><span class="row-action">${icon("arrow-up-right", "ico-sm")}</span></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <p class="panel-note" style="padding:11px 18px 14px">说明：校区学生数与样本为展示映射；年排放按报告样本周均 7.54 kg/人、年 52 周折算，年减碳潜力按周均 2.44 kg/人释放折算。</p>
      </section>

      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">数据与方法边界</h2><p class="panel-sub">让每个数字都能回到来源</p></div>${icon("info", "ico-sm")}</div>
        <div class="panel-body" style="padding-top:9px">
          <div class="gov-grid" style="grid-template-columns:repeat(3,1fr)">
            <div class="gov-card"><span>${icon("book", "ico-sm")}</span><strong>省级样本</strong><p>23 所本科高校、12,568 份有效问卷；Cronbach's α = 0.9627，KMO = 0.9531。</p></div>
            <div class="gov-card"><span>${icon("leaf", "ico-sm")}</span><strong>减碳测算</strong><p>省级年潜力 16.4 万吨来自报告；校区级采用样本周均折算，属于潜力区间而非已实现减排。</p></div>
            <div class="gov-card"><span>${icon("target", "ico-sm")}</span><strong>135 策略</strong><p>1 km 步行、3 km 骑行、5 km 公交；情景模拟假设策略覆盖率提升，不改变出行需求总量。</p></div>
          </div>
        </div>
      </section>`;
  }

  function renderModeChart() {
    const d = yunnan();
    const bands = d.distanceBands;
    const labels = bands.map((b) => b.label);
    const factors = d.carbonFactors;
    const modeMeta = [
      { key: "walk", label: "步行", color: "#123C32" },
      { key: "bike", label: "自行车", color: "#7F9F8B" },
      { key: "ebike", label: "电动自行车", color: "#a8c98f" },
      { key: "bus", label: "公交", color: "#e3b15b" },
      { key: "metro", label: "地铁", color: "#71888A" },
      { key: "car", label: "网约车/私家车", color: "#c95a3d" },
    ];
    ui.chart("mode-distance-chart", {
      animationDuration: 700,
      grid: { left: 40, right: 18, top: 12, bottom: 62 },
      tooltip: {
        ...ui.tooltip, trigger: "axis", axisPointer: { type: "shadow" },
        formatter: (params) => {
          const title = params[0]?.axisValue || "";
          return `<b>${esc(title)}</b><br>${params.map((p) => `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${p.color};margin-right:5px"></span>${esc(p.seriesName)} <b>${p.value}%</b>`).join("<br>")}`;
        },
      },
      legend: {
        bottom: 4, left: "center", itemWidth: 7, itemHeight: 7, icon: "circle",
        textStyle: { color: "#6D6B60", fontSize: 8.5, fontFamily: "Manrope, Microsoft YaHei" },
      },
      xAxis: {
        type: "category", data: labels,
        axisLine: { lineStyle: { color: "#dcd7ca" } }, axisTick: { show: false },
        axisLabel: { color: "#6D6B60", fontSize: 9, fontFamily: "Manrope, Microsoft YaHei" },
      },
      yAxis: {
        type: "value", min: 0, max: 100,
        ...ui.axisStyle,
        axisLabel: { color: "#999488", fontSize: 8, formatter: "{value}%" },
      },
      series: modeMeta.map((meta) => ({
        name: meta.label, type: "bar", stack: "total", barWidth: 38,
        data: bands.map((b) => b[meta.key]),
        itemStyle: { color: meta.color },
        emphasis: { focus: "series" },
      })),
    });
  }

  function renderCampusRadar() {
    const d = yunnan();
    const camp = campus();
    const avg = [0, 0, 0, 0, 0, 0];
    d.campuses.forEach((c) => c.radar.forEach((v, i) => { avg[i] += v / d.campuses.length; }));
    ui.chart("campus-radar", {
      animationDuration: 650,
      tooltip: { ...ui.tooltip, trigger: "item" },
      legend: {
        bottom: 0, left: "center", itemWidth: 7, itemHeight: 7, icon: "circle",
        textStyle: { color: "#6D6B60", fontSize: 8.5, fontFamily: "Manrope, Microsoft YaHei" },
      },
      radar: {
        center: ["50%", "48%"], radius: "62%", splitNumber: 3,
        indicator: [
          { name: "绿色出行", max: 100 }, { name: "成本敏感", max: 100 },
          { name: "设施便利", max: 100 }, { name: "低碳认知", max: 100 },
          { name: "政策覆盖", max: 100 }, { name: "短途适配", max: 100 },
        ],
        axisName: { color: "#6D6B60", fontSize: 8, fontFamily: "Manrope, Microsoft YaHei" },
        splitLine: { lineStyle: { color: "#DED8CB" } },
        splitArea: { areaStyle: { color: ["rgba(252,251,247,.7)", "rgba(243,240,232,.55)"] } },
        axisLine: { lineStyle: { color: "#DED8CB" } },
      },
      series: [{
        type: "radar", symbolSize: 3,
        data: [
          {
            name: camp.name, value: camp.radar,
            itemStyle: { color: PALETTE.green }, lineStyle: { color: PALETTE.green, width: 2 },
            areaStyle: { color: "rgba(47,122,99,.2)" },
          },
          {
            name: "8 校均值", value: avg,
            itemStyle: { color: PALETTE.amber }, lineStyle: { color: PALETTE.amber, width: 1, type: "dashed" },
            areaStyle: { color: "rgba(216,154,74,.07)" },
          },
        ],
      }],
    });
  }

  function scenarioState() {
    const d = yunnan();
    const camp = campus();
    const isCampus = state.scope === "campus";
    const potential = isCampus ? camp.annualPotential : d.province.annualPotentialTons;
    const coverage = clamp(state.coverage, 0, 100);
    const avoided = potential * coverage / 100;
    const trees = avoided * 1000 / d.scenario.treeKgPerYear;
    const cars = avoided / d.scenario.carTonsPerYear;
    return { camp, potential, coverage, avoided, trees, cars, isCampus };
  }

  function renderScenario() {
    const s = scenarioState();
    const d = yunnan();
    const avoidedEl = document.getElementById("scenario-avoided");
    if (!avoidedEl) return;
    avoidedEl.innerHTML = `${fmtNum(s.avoided, 0)}<small>tCO₂e / 年</small>`;
    document.getElementById("scenario-caption").textContent = `${s.isCampus ? `${s.camp.name} · ${s.camp.campus}` : "云南省 23 所本科高校"} · 潜力基数 ${fmtNum(s.potential, 0)} t/年`;
    document.getElementById("scenario-coverage-label").textContent = `${s.coverage}%`;
    document.getElementById("scenario-trees").innerHTML = `${fmtNum(s.trees, 0)}<small>棵 / 年</small>`;
    document.getElementById("scenario-cars").innerHTML = `${fmtNum(s.cars, 0)}<small>辆 / 年</small>`;
    document.getElementById("scenario-percent").innerHTML = `${fmtNum(s.coverage, 0)}<small>%</small>`;
    document.getElementById("scenario-note").textContent = `在当前覆盖率下，${s.isCampus ? "该校区" : "全省高校"}可释放 ${fmtNum(s.avoided, 0)} tCO₂e/年；100% 覆盖时释放 ${fmtNum(s.potential, 0)} tCO₂e/年。`;
    const range = document.getElementById("coverage-range");
    if (range) {
      range.value = s.coverage;
      range.style.setProperty("--pct", `${s.coverage}%`);
    }
    document.querySelectorAll("#scenario-presets [data-coverage]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-coverage")) === s.coverage);
    });
    const ring = JP.charts.get("scenario-ring");
    if (ring) {
      ring.setOption({
        series: [{ data: [{ value: s.coverage }] }],
      });
    }
  }

  function renderScenarioRing() {
    ui.chart("scenario-ring", {
      animationDuration: 700,
      series: [{
        type: "gauge", startAngle: 220, endAngle: -40, min: 0, max: 100,
        radius: "92%", center: ["50%", "56%"], pointer: { show: false },
        progress: { show: true, width: 10, roundCap: true, itemStyle: { color: PALETTE.green } },
        axisLine: { lineStyle: { width: 10, color: [[1, "#e9e5da"]] } },
        axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
        anchor: { show: false },
        title: { offsetCenter: [0, "34%"], color: "#999488", fontSize: 9, fontFamily: "Manrope, Microsoft YaHei" },
        detail: {
          offsetCenter: [0, "-2%"], color: "#111C17", fontSize: 22, fontWeight: 600,
          fontFamily: "Instrument Serif, Bahnschrift, serif", formatter: "{value}%",
        },
        data: [{ value: state.coverage, name: "策略覆盖率" }],
      }],
    });
  }

  function renderCalc() {
    const d = yunnan();
    const factor = d.carbonFactors.find((f) => f.key === state.calc.mode) || d.carbonFactors[0];
    const weekly = factor.factor * state.calc.distance * state.calc.trips / 1000;
    const annual = weekly * 32;
    const fuelWeekly = 192 * state.calc.distance * state.calc.trips / 1000;
    const saved = (192 - factor.factor) * state.calc.distance * state.calc.trips * 32 / 1000;
    const weeklyEl = document.getElementById("calc-weekly");
    if (!weeklyEl) return;
    weeklyEl.innerHTML = `${fmtNum(weekly, 2)}<small>kg / 周</small>`;
    document.getElementById("calc-annual").textContent = `学年约 ${fmtNum(annual, 1)} kgCO₂e · 燃油车基准 ${fmtNum(fuelWeekly, 2)} kg/周`;
    document.getElementById("calc-save").innerHTML = factor.factor >= 192
      ? `当前为最高碳方式<br><b>0</b> kg 可减`
      : `较燃油车 · 学年少排<br><b>${fmtNum(saved, 0)}</b> kgCO₂e`;
    document.getElementById("calc-distance-label").textContent = `${fmtNum(state.calc.distance, 1)} km`;
    document.getElementById("calc-trips-label").textContent = `${state.calc.trips} 次`;
    const dRange = document.getElementById("calc-distance");
    if (dRange) dRange.style.setProperty("--pct", `${((state.calc.distance - 0.5) / 14.5) * 100}%`);
    const tRange = document.getElementById("calc-trips");
    if (tRange) tRange.style.setProperty("--pct", `${((state.calc.trips - 1) / 19) * 100}%`);
    document.querySelectorAll("#calc-modes [data-calc-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-calc-mode") === state.calc.mode);
    });
  }

  function refreshCampus() {
    const y = window.scrollY;
    ui.disposeCharts();
    const host = document.getElementById("view");
    host.innerHTML = render();
    ui.hydrateIcons(host);
    init();
    window.scrollTo({ top: y, behavior: "auto" });
  }

  function init() {
    document.getElementById("campus-strip")?.addEventListener("click", (event) => {
      const card = event.target.closest("[data-campus-id]");
      if (!card) return;
      state.campusId = card.getAttribute("data-campus-id");
      refreshCampus();
    });
    document.querySelectorAll("[data-campus-row]").forEach((row) => {
      row.addEventListener("click", () => {
        state.campusId = row.getAttribute("data-campus-row");
        refreshCampus();
      });
    });

    renderModeChart();
    renderCampusRadar();
    renderScenarioRing();
    renderScenario();
    renderCalc();

    document.getElementById("scope-tabs")?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-scope]");
      if (!btn) return;
      state.scope = btn.getAttribute("data-scope");
      document.querySelectorAll("#scope-tabs .seg-btn").forEach((el) => el.classList.toggle("is-active", el === btn));
      renderScenario();
    });

    const coverage = document.getElementById("coverage-range");
    coverage?.addEventListener("input", () => {
      state.coverage = Number(coverage.value);
      renderScenario();
    });

    document.getElementById("scenario-presets")?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-coverage]");
      if (!btn) return;
      state.coverage = Number(btn.getAttribute("data-coverage"));
      renderScenario();
    });

    document.getElementById("calc-modes")?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-calc-mode]");
      if (!btn) return;
      state.calc.mode = btn.getAttribute("data-calc-mode");
      renderCalc();
    });
    document.getElementById("calc-distance")?.addEventListener("input", (event) => {
      state.calc.distance = Number(event.target.value);
      renderCalc();
    });
    document.getElementById("calc-trips")?.addEventListener("input", (event) => {
      state.calc.trips = Number(event.target.value);
      renderCalc();
    });
  }

  JP.views.yunnan = { render, init };
})();
