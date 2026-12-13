/* ============================================================
   全国洞察
   ============================================================ */
(function () {
  "use strict";
  const JP = window.JP;
  const { ui, state, PALETTE, METRICS } = JP;
  const { esc, fmtNum, fmtInt, fmtPct, icon, clamp } = ui;

  let geoPromise = null;

  function ensureChinaMap() {
    if (!geoPromise) {
      geoPromise = JP.fetchJSON("/static/data/china.geo.json")
        .then((geo) => {
          window.echarts.registerMap("china", geo);
          return true;
        })
        .catch((error) => {
          console.error("map load failed", error);
          geoPromise = null;
          return false;
        });
    }
    return geoPromise;
  }

  function mapAside(provinceName) {
    const data = state.data;
    if (!provinceName) {
      return `
        <div class="map-aside-label">全国视图 · 模型预测</div>
        <div class="map-aside-name">100 座城市</div>
        <div class="map-aside-meta">31 个省级行政区 · 年度截面</div>
        <div class="map-aside-values">
          <div><span>平均通勤率</span><strong>${fmtPct(data.national.avgIndex, 1)}</strong></div>
          <div><span>平均距离</span><strong>${fmtNum(data.national.avgDistance, 2)}<small style="font-size:9px;color:var(--faint);font-family:var(--font-sans);font-weight:400"> km</small></strong></div>
        </div>`;
    }
    const p = JP.provinceByName(provinceName);
    if (!p) return mapAside(null);
    return `
      <div class="map-aside-label">省级模型预测 · ${esc(p.region)}</div>
      <div class="map-aside-name">${esc(p.name)}</div>
      <div class="map-aside-meta">${p.cityCount} 城 · 最高通勤率 ${esc(p.topCity)}</div>
      <div class="map-aside-values">
        <div><span>平均通勤率</span><strong>${p.avgIndex == null ? "—" : fmtPct(p.avgIndex * 100, 1)}</strong></div>
        <div><span>平均距离</span><strong>${fmtNum(p.avgDistance, 1)}<small style="font-size:9px;color:var(--faint);font-family:var(--font-sans);font-weight:400"> km</small></strong></div>
      </div>`;
  }

  function rankList() {
    const n = state.data.national;
    const isIndex = state.rankMode === "index1hr";
    const rows = isIndex ? n.topIndex : n.topDistance;
    return rows.map((row, index) => {
      const value = isIndex ? row.value * 100 : row.value;
      const display = isIndex ? fmtPct(value, 1) : fmtNum(value, 1) + ` <small>km</small>`;
      const width = isIndex
        ? clamp(((row.value - 0.68) / 0.22) * 100, 4, 100)
        : clamp((row.value / 12) * 100, 4, 100);
      const shortProvince = row.province.replace("省", "").replace("市", "");
      const meta = shortProvince === row.name ? "" : `<em>${esc(shortProvince)}</em>`;
      return `<div class="rank-row" data-rank-city="${row.id}">
        <span class="rank-index">${String(index + 1).padStart(2, "0")}</span>
        <span>
          <span class="rank-name">${esc(row.name)}${meta}</span>
          <span class="rank-bar"><i style="width:${width}%"></i></span>
        </span>
        <span class="rank-value">${display}</span>
      </div>`;
    }).join("");
  }

  function render() {
    const data = state.data;
    const n = data.national;
    const topDistance = n.topDistance[0];
    const densest = n.topDensity[0];
    return `
      <section class="page-head">
        <div>
          <div class="eyebrow">National Commute Observatory · 全国通勤观测</div>
          <h1 class="page-title">读懂一座城的<br><span class="accent">通勤脉搏</span></h1>
          <p class="page-sub">目标指标已切换为第三轮模型预测口径：地图、排名与城市表显示模型预测值，实测值保留在城市画像中。切换指标、点击城市，观察效率与尺度之间的真实张力。</p>
        </div>
        <div class="page-actions">
          <span class="chip is-soft">${icon("database", "ico-sm")} ${n.cityCount} 城 · ${n.provinceCount} 省</span>
          <span class="tag green">模型预测口径</span>
          <a class="btn btn-ghost btn-sm" href="/api/export/cities.csv" download>${icon("download", "ico-sm")} CSV</a>
        </div>
      </section>

      <section class="kpi-grid" aria-label="全国关键指标">
        <article class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">覆盖城市</span><span class="kpi-icon">${icon("building")}</span></div>
          <div class="kpi-value"><strong>${n.cityCount}</strong><span>座</span></div>
          <div class="kpi-foot"><span class="kpi-delta">${n.validIndexCount} 城模型预测</span><span>实测 ${n.actualValidIndexCount} 城</span></div>
          <div class="kpi-bar"><i style="width:${(n.validIndexCount / n.cityCount) * 100}%"></i></div>
        </article>
        <article class="kpi-card is-green">
          <div class="kpi-top"><span class="kpi-label">模型预测通勤率</span><span class="kpi-icon">${icon("gauge")}</span></div>
          <div class="kpi-value"><strong>${fmtNum(n.avgIndex, 1)}</strong><span>%</span></div>
          <div class="kpi-foot"><span class="kpi-delta">${fmtNum(n.medianIndex, 1)}%</span><span>中位 · 实测 ${fmtNum(n.actualAvgIndex, 1)}%</span></div>
          <div class="kpi-bar"><i style="width:${n.avgIndex}%"></i></div>
        </article>
        <article class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">模型预测距离</span><span class="kpi-icon">${icon("route")}</span></div>
          <div class="kpi-value"><strong>${fmtNum(n.avgDistance, 2)}</strong><span>km</span></div>
          <div class="kpi-foot"><span class="kpi-delta">${esc(topDistance.name)} ${fmtNum(topDistance.value, 1)} km</span><span>最长 · 实测 ${fmtNum(n.actualAvgDistance, 2)} km</span></div>
          <div class="kpi-bar"><i style="width:${(n.avgDistance / 12) * 100}%"></i></div>
        </article>
        <article class="kpi-card is-amber">
          <div class="kpi-top"><span class="kpi-label">平均人口密度</span><span class="kpi-icon">${icon("users")}</span></div>
          <div class="kpi-value"><strong>${fmtInt(n.avgDensity)}</strong><span>人/km²</span></div>
          <div class="kpi-foot"><span class="kpi-delta">${esc(densest.name)}</span><span>最高 · 路网 ${fmtNum(n.avgRoad, 2)} km/km²</span></div>
          <div class="kpi-bar"><i style="width:64%"></i></div>
        </article>
      </section>

      <div class="grid">
        <section class="panel span-8 map-panel">
          <div class="panel-head">
            <div>
              <h2 class="panel-title">城市通勤地图</h2>
              <p class="panel-sub">省份底色为省级模型预测均值，圆点为城市；点选城市查看完整画像</p>
            </div>
            <div class="panel-actions">
              <div class="segmented" id="map-metrics" role="tablist" aria-label="地图指标">
                ${Object.entries(METRICS).map(([key, metric]) => `
                  <button class="seg-btn ${state.mapMetric === key ? "is-active" : ""}" data-map-metric="${key}" role="tab" aria-selected="${state.mapMetric === key}">${metric.short}</button>`).join("")}
              </div>
            </div>
          </div>
          <div class="map-shell">
            <div id="china-map" class="map-chart"></div>
            <div class="map-aside" id="map-aside">${mapAside(state.mapProvince)}</div>
            <div class="map-legend" id="map-legend">
              <span id="map-legend-min">低</span>
              <span class="legend-bar" id="map-legend-bar"></span>
              <span class="legend-max" id="map-legend-max">高</span>
            </div>
            <div class="map-hint">滚轮缩放 · 拖拽平移 · 点击城市</div>
          </div>
          <div class="map-stats">
            <span class="map-stat"><strong>${fmtNum(n.avgTime, 1)}</strong> 分钟 · 平均通勤时间</span>
            <span class="map-stat"><strong>${fmtNum(n.dataCompleteness, 1)}%</strong> 数据完整度</span>
            <span class="map-stat"><strong>${n.missingCells}</strong> 个缺失单元</span>
          </div>
          <p class="panel-note"><b>读图提示：</b>目标指标为第三轮模型预测值，人口密度采用省均值以避免单城极值压缩色阶；点击左侧省份可快速切换观察。</p>
        </section>

        <div class="span-4 stack">
          <section class="panel">
            <div class="panel-head">
              <div><h2 class="panel-title">城市排名</h2><p class="panel-sub">全国 Top 5 · 点击进入画像</p></div>
              <div class="rank-tabs" id="rank-tabs">
                <button class="seg-btn ${state.rankMode === "index1hr" ? "is-active" : ""}" data-rank-mode="index1hr">通勤率</button>
                <button class="seg-btn ${state.rankMode === "distance" ? "is-active" : ""}" data-rank-mode="distance">距离</button>
              </div>
            </div>
            <div class="rank-list" id="rank-list">${rankList()}</div>
          </section>
          <section class="panel">
            <div class="panel-head">
              <div><h2 class="panel-title">区域对照</h2><p class="panel-sub">七大区域平均一小时通勤率</p></div>
              <span class="tag green">区域均值</span>
            </div>
            <div class="panel-body" style="padding-top:8px"><div id="region-bars" class="chart" style="height:168px"></div></div>
          </section>
        </div>
      </div>

      <div class="grid">
        <section class="panel span-7">
          <div class="panel-head">
            <div><h2 class="panel-title">效率与尺度：全国通勤象限</h2><p class="panel-sub">横轴为平均通勤距离，纵轴为一小时通勤率，气泡大小代表人口密度</p></div>
            <span class="tag">${n.cityCount} 城</span>
          </div>
          <div class="panel-body" style="padding:8px 14px 10px"><div id="national-scatter" class="chart" style="height:336px"></div></div>
          <p class="panel-note" style="padding-top:0">右下象限：长距离、低通勤率，是通勤治理的优先观察区；左上象限：短距离、高通勤率，空间组织更紧凑。</p>
        </section>
        <section class="panel span-5">
          <div class="panel-head">
            <div><h2 class="panel-title">变量关系</h2><p class="panel-sub">城市通勤与空间经济指标的相关系数</p></div>
            <span class="tag amber">Pearson r</span>
          </div>
          <div class="panel-body" style="padding:6px 10px 8px"><div id="corr-heatmap" class="chart" style="height:360px"></div></div>
        </section>
      </div>

      <section class="insight-grid">
        ${n.insights.map((insight) => `
          <article class="insight-card ${insight.accent}">
            <span class="insight-tag"><i></i>${esc(insight.tag)}</span>
            <h3 class="insight-title">${esc(insight.title)}</h3>
            <p class="insight-body">${insight.body}</p>
          </article>`).join("")}
      </section>`;
  }

  function lerpColor(stops, t) {
    const n = stops.length - 1;
    const pos = clamp(t, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(pos));
    const local = pos - i;
    const a = hexRgb(stops[i]);
    const b = hexRgb(stops[i + 1]);
    const mix = a.map((v, k) => Math.round(v + (b[k] - v) * local));
    return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
  }

  function hexRgb(hex) {
    const value = hex.replace("#", "");
    return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
  }

  function mapOption() {
    const metricKey = state.mapMetric;
    const metric = METRICS[metricKey];
    const provs = state.data.provinces.map((p) => ({
      name: p.name,
      value: p[metric.provKey],
      count: p.cityCount,
      top: p.topCity,
    }));
    const values = provs.map((p) => p.value).filter((v) => Number.isFinite(v));
    const min = values.length ? Math.min(...values) : metric.min;
    const max = values.length ? Math.max(...values) : metric.max;
    const lo = metricKey === "index1hr" ? Math.max(0.6, min - 0.01) : Math.max(0, min * 0.9);
    const hi = metricKey === "index1hr" ? max + 0.01 : max * 1.05;
    const regions = provs.map((p) => ({
      name: p.name,
      itemStyle: {
        areaColor: p.value == null ? "#f1eee4" : lerpColor(metric.color, (p.value - lo) / Math.max(hi - lo, 0.0001)),
      },
    }));
    const cities = state.data.cities
      .filter((c) => Number.isFinite(c.lng) && Number.isFinite(c.lat))
      .map((c) => ({
        id: c.id,
        name: c.name,
        value: [c.lng, c.lat, c.density, c.index1hr, c.province],
        itemStyle: { color: metricKey === "index1hr" ? "#14231d" : "rgba(20,35,29,.78)" },
      }));
    return {
      animationDuration: 700,
      tooltip: {
        ...ui.tooltip,
        formatter: (params) => {
          if (params.seriesType === "scatter") {
            const p = params.data;
            return `<b>${esc(p.name)}</b><br><span style="color:#b7c8be">${esc(p.value[4])} · 人口密度 ${fmtInt(p.value[2])} 人/km²</span><br>一小时通勤率 ${p.value[3] == null ? "—" : fmtPct(p.value[3] * 100, 1)}`;
          }
          if (params.seriesType === "map") {
            const p = params.data;
            return `<b>${esc(p.name)}</b><br><span style="color:#b7c8be">${p.count} 个城市 · 最高 ${esc(p.top)}</span><br>${metric.label} ${p.value == null ? "暂无数据" : metric.format(p.value)}`;
          }
          return "";
        },
      },
      visualMap: {
        type: "continuous",
        min: lo,
        max: hi,
        left: 18,
        bottom: 46,
        itemWidth: 9,
        itemHeight: 88,
        calculable: false,
        text: [metricKey === "index1hr" ? "高" : "高", "低"],
        textStyle: { color: "#969b92", fontSize: 8, fontFamily: "Microsoft YaHei" },
        inRange: { color: metric.color },
        outOfRange: { color: "#f1eee4" },
      },
      geo: {
        map: "china",
        roam: true,
        zoom: 1.27,
        center: [104, 36],
        scaleLimit: { min: 0.9, max: 5 },
        regions,
        itemStyle: {
          areaColor: "#f1eee4",
          borderColor: "#c9c4b5",
          borderWidth: 0.75,
        },
        emphasis: {
          itemStyle: { areaColor: "rgba(217,239,130,.26)", borderColor: "#8aa997" },
          label: { show: false },
        },
        select: { disabled: true },
      },
      series: [
        {
          name: "省级均值",
          type: "map",
          map: "china",
          geoIndex: 0,
          data: provs,
          selectedMode: false,
          z: 1,
          itemStyle: { opacity: 0 },
          emphasis: { itemStyle: { opacity: 0 }, label: { show: false } },
          label: { show: false },
        },
        {
          name: "城市",
          type: "scatter",
          coordinateSystem: "geo",
          data: cities,
          symbolSize: (value) => clamp(4 + Math.sqrt(value[2] || 10) / 11, 4, 10.5),
          itemStyle: { borderColor: "#fcfbf7", borderWidth: 1, opacity: 0.92 },
          emphasis: {
            scale: 1.9,
            itemStyle: { color: PALETTE.amber, borderColor: "#fff", borderWidth: 1.5 },
            label: {
              show: true, position: "top", color: "#14231d", fontSize: 9,
              fontFamily: "Microsoft YaHei", backgroundColor: "rgba(252,251,247,.92)",
              padding: [3, 5], borderRadius: 4,
            },
          },
          z: 5,
        },
      ],
    };
  }

  function renderMap() {
    const ok = chartMap();
    if (!ok) return;
    const metric = METRICS[state.mapMetric];
    const values = state.data.provinces.map((p) => p[metric.provKey]).filter((v) => Number.isFinite(v));
    const min = values.length ? Math.min(...values) : metric.min;
    const max = values.length ? Math.max(...values) : metric.max;
    const minEl = document.getElementById("map-legend-min");
    const maxEl = document.getElementById("map-legend-max");
    const bar = document.getElementById("map-legend-bar");
    if (minEl) minEl.textContent = metricKeyFormat(state.mapMetric, Math.min(...values, min));
    if (maxEl) maxEl.textContent = metricKeyFormat(state.mapMetric, Math.max(...values, max));
    if (bar) bar.style.background = `linear-gradient(90deg, ${metric.color.join(",")})`;
  }

  function metricKeyFormat(key, value) {
    if (!Number.isFinite(value)) return "—";
    if (key === "index1hr") return fmtNum(value * 100, 0) + "%";
    if (key === "distance") return fmtNum(value, 1) + "km";
    if (key === "density") return fmtInt(value);
    return fmtNum(value, 1);
  }

  function chartMap() {
    const instance = ui.chart("china-map", mapOption());
    if (!instance) {
      const el = document.getElementById("china-map");
      if (el) el.innerHTML = `<div class="empty"><strong>地图组件未加载</strong>请检查 ECharts 静态资源。</div>`;
      return false;
    }
    instance.off("click");
    instance.on("click", (params) => {
      if (params.seriesType === "scatter" && params.data?.id) {
        JP.openCity(params.data.id);
      } else if (params.seriesType === "map" && params.name) {
        state.mapProvince = params.name;
        const aside = document.getElementById("map-aside");
        if (aside) aside.innerHTML = mapAside(params.name);
      }
    });
    return true;
  }

  function renderRankList() {
    const host = document.getElementById("rank-list");
    if (!host) return;
    host.innerHTML = rankList();
  }

  function renderRegionBars() {
    const rows = [...state.data.regions].sort((a, b) => b.avgIndex - a.avgIndex);
    ui.chart("region-bars", {
      animationDuration: 650,
      grid: { left: 38, right: 45, top: 4, bottom: 4 },
      tooltip: {
        ...ui.tooltip, trigger: "axis", axisPointer: { type: "shadow" },
        formatter: (params) => {
          const p = params[0];
          return `<b>${esc(p.name)}</b><br>平均一小时通勤率 ${fmtPct(p.value, 1)}`;
        },
      },
      xAxis: { type: "value", min: 0, max: 100, show: false },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.region),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#68736c", fontSize: 9, fontFamily: "Microsoft YaHei" },
      },
      series: [{
        type: "bar",
        data: rows.map((r) => ({
          value: (r.avgIndex || 0) * 100,
          itemStyle: { color: PALETTE.region[r.region] || PALETTE.green3, borderRadius: [0, 4, 4, 0] },
        })),
        barWidth: 8,
        label: {
          show: true, position: "right", color: "#68736c", fontSize: 8.5,
          formatter: (p) => fmtNum(p.value, 1) + "%", fontFamily: "Bahnschrift, sans-serif",
        },
        showBackground: true,
        backgroundStyle: { color: "rgba(227,223,212,.42)", borderRadius: 4 },
      }],
    });
  }

  function renderScatter() {
    const cities = state.data.cities.filter((c) => c.index1hr != null && c.distance != null);
    ui.chart("national-scatter", {
      animationDuration: 700,
      grid: { left: 48, right: 22, top: 22, bottom: 39 },
      tooltip: {
        ...ui.tooltip,
        formatter: (params) => {
          const d = params.data;
          return `<b>${esc(d.name)}</b><br><span style="color:#b7c8be">${esc(d.province)} · ${esc(d.region)}</span><br>通勤距离 ${fmtNum(d.distance, 1)} km<br>一小时通勤率 ${fmtPct(d.index, 1)}<br>人口密度 ${fmtInt(d.density)} 人/km²`;
        },
      },
      xAxis: {
        type: "value", name: "平均通勤距离 / km", nameLocation: "middle", nameGap: 25,
        nameTextStyle: { color: "#969b92", fontSize: 9, fontFamily: "Microsoft YaHei" },
        min: 5.5, max: 12.5,
        ...ui.axisStyle,
        splitLine: { show: false },
      },
      yAxis: {
        type: "value", name: "一小时通勤率 / %", nameLocation: "middle", nameGap: 37,
        nameTextStyle: { color: "#969b92", fontSize: 9, fontFamily: "Microsoft YaHei" },
        min: 68, max: 91,
        ...ui.axisStyle,
      },
      series: [{
        type: "scatter",
        data: cities.map((c) => ({
          id: c.id, name: c.name, province: c.province, region: c.region,
          density: c.density, distance: c.distance, index: c.index1hr * 100,
          value: [c.distance, c.index1hr * 100, c.density],
          itemStyle: { color: PALETTE.region[c.region] || PALETTE.green, opacity: 0.78, borderColor: "#fcfbf7", borderWidth: 1 },
        })),
        symbolSize: (value) => clamp(5 + Math.sqrt(value[2] || 10) / 14, 5, 13),
        emphasis: { scale: 1.7, itemStyle: { opacity: 1, borderWidth: 1.5 } },
        markLine: {
          silent: true, symbol: "none",
          lineStyle: { color: "#b9b3a4", type: "dashed", width: 1 },
          label: { color: "#969b92", fontSize: 8, formatter: "全国均值", position: "insideEndTop" },
          data: [
            { xAxis: state.data.national.avgDistance },
            { yAxis: state.data.national.avgIndex },
          ],
        },
        z: 3,
      }],
    });
  }

  function renderCorr() {
    const corr = state.data.national.correlations;
    const labels = corr.labels.map((l) => JP.CORR_SHORT[l] || l);
    const data = [];
    corr.rows.forEach((row, i) => {
      corr.rows.forEach((_, j) => {
        const value = row[corr.labels[j]];
        data.push([i, j, value]);
      });
    });
    ui.chart("corr-heatmap", {
      animationDuration: 650,
      grid: { left: 63, right: 13, top: 12, bottom: 62 },
      tooltip: {
        ...ui.tooltip,
        formatter: (p) => {
          const a = corr.labels[p.value[0]], b = corr.labels[p.value[1]];
          return `<b>${esc(a)} × ${esc(b)}</b><br>Pearson r = ${fmtNum(p.value[2], 2)}`;
        },
      },
      xAxis: {
        type: "category", data: labels, splitArea: { show: false },
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: "#68736c", fontSize: 8, rotate: 35, fontFamily: "Microsoft YaHei" },
      },
      yAxis: {
        type: "category", data: labels, splitArea: { show: false },
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: "#68736c", fontSize: 8, fontFamily: "Microsoft YaHei" },
      },
      visualMap: {
        min: -1, max: 1, calculable: false, orient: "horizontal",
        left: "center", bottom: 2, itemWidth: 9, itemHeight: 70,
        text: ["+1", "-1"], textStyle: { color: "#969b92", fontSize: 8 },
        inRange: { color: ["#c45a3b", "#f4ede2", "#1b5c4a"] },
      },
      series: [{
        type: "heatmap", data,
        label: {
          show: true, color: "#33433b", fontSize: 7,
          formatter: (p) => p.value[2] == null ? "" : (p.value[2] >= 0 ? "+" : "") + Number(p.value[2]).toFixed(2),
        },
        itemStyle: { borderColor: "#fcfbf7", borderWidth: 1.5, borderRadius: 2 },
        emphasis: { itemStyle: { borderColor: "#14231d", borderWidth: 1.5 } },
      }],
    });
  }

  function init() {
    const mapTabs = document.getElementById("map-metrics");
    mapTabs?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-map-metric]");
      if (!btn) return;
      state.mapMetric = btn.getAttribute("data-map-metric");
      mapTabs.querySelectorAll(".seg-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderMap();
    });
    const rankTabs = document.getElementById("rank-tabs");
    rankTabs?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-rank-mode]");
      if (!btn) return;
      state.rankMode = btn.getAttribute("data-rank-mode");
      rankTabs.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderRankList();
    });
    document.getElementById("rank-list")?.addEventListener("click", (event) => {
      const row = event.target.closest("[data-rank-city]");
      if (row) JP.openCity(row.getAttribute("data-rank-city"));
    });
    renderRegionBars();
    renderScatter();
    renderCorr();
    ensureChinaMap().then((ok) => {
      if (!ok) {
        const el = document.getElementById("china-map");
        if (el) el.innerHTML = `<div class="empty"><strong>地图资源加载失败</strong>请刷新页面或检查 /static/data/china.geo.json。</div>`;
        return;
      }
      renderMap();
    });
    setTimeout(() => {
      const scatter = JP.charts.get("national-scatter");
      scatter?.off("click");
      scatter?.on("click", (params) => {
        if (params.data?.id) JP.openCity(params.data.id);
      });
    }, 60);
  }

  JP.views.national = { render, init };
})();
