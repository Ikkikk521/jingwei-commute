/* ============================================================
   城市图谱
   ============================================================ */
(function () {
  "use strict";
  const JP = window.JP;
  const { ui, state } = JP;
  const { esc, fmtNum, fmtInt, fmtPct, icon, clamp } = ui;

  const REGIONS = ["全部", "华北", "东北", "华东", "华中", "华南", "西南", "西北"];
  const SORT_LABELS = {
    name: "城市", province: "省份", index1hr: "一小时通勤率",
    distance: "平均通勤距离", density: "人口密度", road: "路网密度",
    commuteTime: "平均通勤时间", completeness: "数据完整度",
  };

  function render() {
    const data = state.data;
    return `
      <section class="page-head">
        <div>
          <div class="eyebrow">City Atlas · 城市图谱</div>
          <h1 class="page-title">一百座城市，<span class="accent">一百种尺度</span></h1>
          <p class="page-sub">按省份、区域与指标自由筛选，点击任意城市打开通勤画像。目标列已切换为第三轮模型预测，实测值保留在画像对照中；辅助指标仍来自原始年度数据。</p>
        </div>
        <div class="page-actions">
          <span class="chip is-soft">${icon("grid", "ico-sm")} ${data.cities.length} 城 · ${data.provinces.length} 省</span>
          <a class="btn btn-ghost btn-sm" href="/api/export/cities.csv" download>${icon("download", "ico-sm")} 导出全表</a>
        </div>
      </section>

      <div class="toolbar">
        <div class="toolbar-left">
          <div class="field">
            ${icon("search", "ico-sm field-icon")}
            <input class="input" id="city-search" type="search" placeholder="搜索城市 / 拼音 / 省份" value="${esc(state.table.query)}" autocomplete="off">
          </div>
          <select class="select" id="filter-province" aria-label="按省份筛选">
            <option value="全部">全部省份</option>
            ${data.provinces.map((p) => `<option value="${esc(p.name)}" ${state.table.province === p.name ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
          </select>
          <span class="toolbar-label" id="filter-count">共 ${data.cities.length} 城</span>
        </div>
        <div class="toolbar-right">
          <div class="chips" id="region-chips">
            ${REGIONS.map((region) => `<button class="chip ${state.table.region === region ? "is-active" : ""}" data-region="${region}">${region}</button>`).join("")}
          </div>
          <button class="btn btn-ghost btn-sm" id="reset-filters">${icon("refresh", "ico-sm")} 重置</button>
        </div>
      </div>

      <section class="panel">
        <div id="city-table-host">${tableHTML()}</div>
      </section>

      <div class="grid" style="margin-top:16px">
        <section class="panel span-4">
          <div class="panel-head"><div><h2 class="panel-title">读表方式</h2><p class="panel-sub">三个需要留意的数据边界</p></div><span class="tag">Data notes</span></div>
          <div class="panel-body" style="padding-top:12px">
            <div class="compare-list">
              <div class="compare-row" style="grid-template-columns: 86px 1fr">
                <span class="compare-label">主指标</span>
                <span style="color:var(--muted);font-size:10px;line-height:1.6">一小时通勤率实测 98 城，第三轮模型预测覆盖 100 城</span>
              </div>
              <div class="compare-row" style="grid-template-columns: 86px 1fr">
                <span class="compare-label">辅助字段</span>
                <span style="color:var(--muted);font-size:10px;line-height:1.6">高校学生数缺失 22%，只进入模型，不参与排序推荐</span>
              </div>
              <div class="compare-row" style="grid-template-columns: 86px 1fr">
                <span class="compare-label">口径</span>
                <span style="color:var(--muted);font-size:10px;line-height:1.6">城市人口密度、路网密度、GDP 均为年度截面，不做跨年比较</span>
              </div>
            </div>
          </div>
        </section>
        <section class="panel span-4">
          <div class="panel-head"><div><h2 class="panel-title">数据质量分布</h2><p class="panel-sub">按原始字段完整度分级</p></div><span class="tag green">96.0% 完整</span></div>
          <div class="panel-body" style="padding-top:6px"><div id="quality-chart" class="chart" style="height:148px"></div></div>
        </section>
        <section class="panel span-4">
          <div class="panel-head"><div><h2 class="panel-title">快捷切片</h2><p class="panel-sub">从极端值进入城市</p></div></div>
          <div class="panel-body" style="padding-top:10px">
            ${quickSlices(data)}
          </div>
        </section>
      </div>`;
  }

  function qualityCounts() {
    return state.data.cities.reduce((acc, c) => {
      acc[c.quality] = (acc[c.quality] || 0) + 1;
      return acc;
    }, { high: 0, medium: 0, low: 0 });
  }

  function quickSlices(data) {
    const n = data.national;
    return `
      <div class="peer-list">
        <div class="peer" data-quick-city="${n.topDistance[0].id}">
          <span><span class="peer-name">${esc(n.topDistance[0].name)}</span><span class="peer-meta"> · 通勤半径最长</span></span>
          <span class="peer-value">${fmtNum(n.topDistance[0].value, 1)} km</span>
        </div>
        <div class="peer" data-quick-city="${n.topDensity[0].id}">
          <span><span class="peer-name">${esc(n.topDensity[0].name)}</span><span class="peer-meta"> · 人口密度最高</span></span>
          <span class="peer-value">${fmtInt(n.topDensity[0].value)}</span>
        </div>
        <div class="peer" data-quick-city="${n.bottomIndex[0].id}">
          <span><span class="peer-name">${esc(n.bottomIndex[0].name)}</span><span class="peer-meta"> · 一小时通勤率最低</span></span>
          <span class="peer-value">${fmtPct(n.bottomIndex[0].value * 100, 1)}</span>
        </div>
      </div>`;
  }

  function filtered() {
    const t = state.table;
    const q = t.query.trim().toLowerCase();
    let rows = state.data.cities.filter((city) => {
      if (t.province !== "全部" && city.province !== t.province) return false;
      if (t.region !== "全部" && city.region !== t.region) return false;
      if (!q) return true;
      return `${city.name}${city.nameEn}${city.province}${city.region}`.toLowerCase().includes(q);
    });
    const direction = t.order === "desc" ? -1 : 1;
    rows = [...rows].sort((a, b) => {
      if (t.sort === "name") return a.name.localeCompare(b.name, "zh-Hans-CN") * direction;
      if (t.sort === "province") return a.province.localeCompare(b.province, "zh-Hans-CN") * direction;
      const av = a[t.sort], bv = b[t.sort];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return (av - bv) * direction;
    });
    return rows;
  }

  function sortIndicator(key) {
    if (state.table.sort !== key) return `<span class="sort-arrow">↕</span>`;
    return `<span class="sort-arrow">${state.table.order === "desc" ? "↓" : "↑"}</span>`;
  }

  function tableHTML() {
    const rows = filtered();
    const t = state.table;
    const totalPages = Math.max(1, Math.ceil(rows.length / t.pageSize));
    if (t.page > totalPages) t.page = totalPages;
    const start = (t.page - 1) * t.pageSize;
    const pageRows = rows.slice(start, start + t.pageSize);
    const countEl = document.getElementById("filter-count");
    if (countEl) countEl.textContent = `共 ${rows.length} 城`;
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:40px">#</th>
              <th><button class="sort-btn ${t.sort === "name" ? "is-active" : ""}" data-sort="name">城市${sortIndicator("name")}</button></th>
              <th><button class="sort-btn ${t.sort === "province" ? "is-active" : ""}" data-sort="province">省份${sortIndicator("province")}</button></th>
              <th class="num"><button class="sort-btn ${t.sort === "index1hr" ? "is-active" : ""}" data-sort="index1hr">通勤率（模型）${sortIndicator("index1hr")}</button></th>
              <th class="num"><button class="sort-btn ${t.sort === "distance" ? "is-active" : ""}" data-sort="distance">距离（模型）${sortIndicator("distance")}</button></th>
              <th class="num"><button class="sort-btn ${t.sort === "density" ? "is-active" : ""}" data-sort="density">人口密度${sortIndicator("density")}</button></th>
              <th class="num"><button class="sort-btn ${t.sort === "road" ? "is-active" : ""}" data-sort="road">路网密度${sortIndicator("road")}</button></th>
              <th class="num"><button class="sort-btn ${t.sort === "commuteTime" ? "is-active" : ""}" data-sort="commuteTime">通勤时间${sortIndicator("commuteTime")}</button></th>
              <th><button class="sort-btn ${t.sort === "completeness" ? "is-active" : ""}" data-sort="completeness">完整度${sortIndicator("completeness")}</button></th>
              <th style="width:34px"></th>
            </tr>
          </thead>
          <tbody>
            ${pageRows.length ? pageRows.map((city, index) => cityRow(city, start + index + 1)).join("") : `
              <tr><td colspan="10"><div class="empty"><strong>没有匹配的城市</strong>试试更短的搜索词，或重置筛选条件。</div></td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="pager">
        <span>显示 ${rows.length ? start + 1 : 0}–${Math.min(start + t.pageSize, rows.length)} / ${rows.length} 城 · 第 ${t.page} / ${totalPages} 页</span>
        <div class="pager-btns">
          <button class="page-btn" data-page="${t.page - 1}" ${t.page <= 1 ? "disabled" : ""} aria-label="上一页">${icon("chevron-left", "ico-sm")}</button>
          ${paginationNumbers(t.page, totalPages).map((page) => page === "…"
            ? `<span class="page-btn" style="border:0;background:transparent">…</span>`
            : `<button class="page-btn ${page === t.page ? "is-active" : ""}" data-page="${page}">${page}</button>`).join("")}
          <button class="page-btn" data-page="${t.page + 1}" ${t.page >= totalPages ? "disabled" : ""} aria-label="下一页">${icon("chevron-right", "ico-sm")}</button>
        </div>
      </div>`;
  }

  function paginationNumbers(current, total) {
    if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = new Set([1, total, current, current - 1, current + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const out = [];
    sorted.forEach((p, i) => {
      if (i && p - sorted[i - 1] > 1) out.push("…");
      out.push(p);
    });
    return out;
  }

  function cityRow(city, rank) {
    const indexWidth = city.index1hr == null ? 0 : clamp(((city.index1hr * 100 - 70) / 20) * 100, 3, 100);
    const distanceWidth = clamp((city.distance / 12) * 100, 3, 100);
    return `<tr data-city-id="${city.id}">
      <td class="mono" style="color:var(--faint);font-size:10px">${String(rank).padStart(2, "0")}</td>
      <td>
        <div class="city-cell">
          <span class="city-dot" style="background:${city.quality === "low" ? "var(--coral)" : city.quality === "medium" ? "var(--amber)" : "var(--green-3)"}"></span>
          <span><span class="city-title">${esc(city.name)}&nbsp;</span><span class="city-sub">${esc(city.nameEn)} · ${esc(city.region)}</span></span>
        </div>
      </td>
      <td style="color:var(--muted)">${esc(city.province)}</td>
      <td class="num">
        <div class="metric-cell"><span class="metric-mini-bar"><i style="width:${indexWidth}%"></i></span><span class="mono">${city.index1hr == null ? "—" : fmtPct(city.index1hr * 100, 1)}</span></div>
      </td>
      <td class="num"><div class="metric-cell"><span class="metric-mini-bar"><i style="width:${distanceWidth}%;background:var(--amber)"></i></span><span class="mono">${fmtNum(city.distance, 1)} <small style="color:var(--faint);font-size:8px">km</small></span></div></td>
      <td class="num mono">${fmtInt(city.density)}</td>
      <td class="num mono">${fmtNum(city.road, 1)}</td>
      <td class="num mono">${fmtNum(city.commuteTime, 0)} <small style="color:var(--faint);font-size:8px">min</small></td>
      <td><span class="quality ${city.quality}"><i></i>${fmtNum(city.completeness, 0)}%</span></td>
      <td><span class="row-action">${icon("arrow-up-right", "ico-sm")}</span></td>
    </tr>`;
  }

  function renderTable() {
    const host = document.getElementById("city-table-host");
    if (!host) return;
    host.innerHTML = tableHTML();
    const count = document.getElementById("filter-count");
    if (count) count.textContent = `共 ${filtered().length} 城`;
  }

  function init() {
    const search = document.getElementById("city-search");
    search?.addEventListener("input", ui.debounce(() => {
      state.table.query = search.value;
      state.table.page = 1;
      renderTable();
    }, 120));

    document.getElementById("filter-province")?.addEventListener("change", (event) => {
      state.table.province = event.target.value;
      state.table.page = 1;
      renderTable();
    });

    document.getElementById("region-chips")?.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-region]");
      if (!chip) return;
      state.table.region = chip.getAttribute("data-region");
      document.querySelectorAll("#region-chips .chip").forEach((el) => el.classList.toggle("is-active", el === chip));
      state.table.page = 1;
      renderTable();
    });

    document.getElementById("city-table-host")?.addEventListener("click", (event) => {
      const sort = event.target.closest("[data-sort]");
      if (sort) {
        const key = sort.getAttribute("data-sort");
        if (state.table.sort === key) {
          state.table.order = state.table.order === "desc" ? "asc" : "desc";
        } else {
          state.table.sort = key;
          state.table.order = key === "name" || key === "province" ? "asc" : "desc";
        }
        state.table.page = 1;
        renderTable();
        return;
      }
      const page = event.target.closest("[data-page]");
      if (page && !page.disabled) {
        state.table.page = Number(page.getAttribute("data-page"));
        renderTable();
        return;
      }
      const row = event.target.closest("[data-city-id]");
      if (row) JP.openCity(row.getAttribute("data-city-id"));
    });

    document.getElementById("reset-filters")?.addEventListener("click", () => {
      state.table = { ...state.table, query: "", province: "全部", region: "全部", sort: "index1hr", order: "desc", page: 1 };
      const input = document.getElementById("city-search");
      if (input) input.value = "";
      const select = document.getElementById("filter-province");
      if (select) select.value = "全部";
      document.querySelectorAll("#region-chips .chip").forEach((el) => el.classList.toggle("is-active", el.getAttribute("data-region") === "全部"));
      renderTable();
    });

    document.querySelectorAll("[data-quick-city]").forEach((el) => {
      el.addEventListener("click", () => JP.openCity(el.getAttribute("data-quick-city")));
    });

    const counts = qualityCounts();
    ui.chart("quality-chart", {
      animationDuration: 650,
      tooltip: { ...ui.tooltip, trigger: "item", formatter: (p) => `${esc(p.name)}：<b>${p.value}</b> 城（${fmtNum(p.percent, 1)}%）` },
      legend: {
        bottom: 0, left: "center", itemWidth: 7, itemHeight: 7, icon: "circle",
        textStyle: { color: "#6D6B60", fontSize: 8.5, fontFamily: "Manrope, Microsoft YaHei" },
      },
      series: [{
        type: "pie", radius: ["52%", "72%"], center: ["50%", "43%"],
        avoidLabelOverlap: true, label: { show: false }, labelLine: { show: false },
        data: [
          { name: "完整（≥90%）", value: counts.high, itemStyle: { color: "#123C32" } },
          { name: "可用（75–90%）", value: counts.medium, itemStyle: { color: "#B08A4F" } },
          { name: "需关注（<75%）", value: counts.low, itemStyle: { color: "#B2543B" } },
        ],
        emphasis: { scale: true, scaleSize: 2 },
      }],
    });
  }

  JP.views.cities = { render, init };
})();
