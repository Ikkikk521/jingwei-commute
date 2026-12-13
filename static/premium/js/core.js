/* ============================================================
   经纬 · 共享运行层
   State, formatting, icons, charts, routing, drawer, command palette
   ============================================================ */
(function () {
  "use strict";

  const JP = window.JP = window.JP || {};
  JP.views = JP.views || {};
  JP.charts = new Map();

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const state = JP.state = {
    data: null,
    route: "national",
    mapMetric: "index1hr",
    mapProvince: null,
    rankMode: "index1hr",
    table: {
      query: "",
      province: "全部",
      region: "全部",
      sort: "index1hr",
      order: "desc",
      page: 1,
      pageSize: 12,
    },
    modelTarget: "index",
    modelInput: {},
    campusId: "kust",
    scope: "campus",
    coverage: 60,
    calc: { distance: 3, mode: "bus", trips: 6 },
    currentCity: null,
    requestSeq: 0,
  };

  const ROUTES = {
    national: { label: "全国洞察", section: "工作台", render: "national" },
    cities: { label: "城市图谱", section: "工作台", render: "cities" },
    model: { label: "模型实验室", section: "工作台", render: "model" },
    yunnan: { label: "云南高校", section: "专题研究", render: "yunnan" },
    architecture: { label: "系统架构", section: "工程", render: "architecture" },
  };
  JP.ROUTES = ROUTES;

  const PALETTE = {
    green: "#123C32",
    green2: "#2C614F",
    green3: "#8AA99A",
    green4: "#DCE5DD",
    lime: "#D6B87A",
    amber: "#B08A4F",
    amberSoft: "#F0E4CF",
    coral: "#B2543B",
    blue: "#607888",
    blueSoft: "#E4E9EA",
    plum: "#7D6576",
    ink: "#111C17",
    muted: "#6D6B60",
    faint: "#999488",
    line: "#DED8CB",
    panel: "#F8F4EA",
    paper: "#EDE9DF",
    region: {
      "华北": "#123C32", "东北": "#607888", "华东": "#2C614F",
      "华中": "#B08A4F", "华南": "#B2543B", "西南": "#7D6576", "西北": "#8AA99A",
    },
  };
  JP.PALETTE = PALETTE;

  const METRICS = {
    index1hr: {
      label: "一小时通勤率", short: "通勤率", unit: "%", provKey: "avgIndex",
      format: (v) => fmtNum(v, 1) + "%", color: ["#E8E3D6", "#C8CFBA", "#7F9F8B", "#123C32"],
      min: 70, max: 90,
    },
    distance: {
      label: "平均通勤距离", short: "距离", unit: "km", provKey: "avgDistance",
      format: (v) => fmtNum(v, 1) + " km", color: ["#F0E7D5", "#DCC59E", "#B08A4F", "#6A4A2C"],
      min: 6, max: 12,
    },
    density: {
      label: "人口密度", short: "密度", unit: "人/km²", provKey: "avgDensity",
      format: (v) => fmtInt(v) + " 人/km²", color: ["#edf0e4", "#CBD0BD", "#8C9D84", "#4A5F4C"],
      min: 100, max: 2200,
    },
    road: {
      label: "路网密度", short: "路网", unit: "km/km²", provKey: "avgRoad",
      format: (v) => fmtNum(v, 1) + " km/km²", color: ["#E2E6E2", "#BCC9C7", "#71888A", "#3C5B5E"],
      min: 4, max: 9,
    },
  };
  JP.METRICS = METRICS;

  const CORR_SHORT = {
    "一小时通勤率": "通勤率",
    "平均通勤距离": "距离",
    "人口密度": "人口密度",
    "路网密度": "路网",
    "平均通勤时间": "通勤时间",
    "拥堵指数": "拥堵",
    "GDP": "GDP",
    "出行强度": "出行强度",
  };

  const ICONS = {
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/>',
    flask: '<path d="M9 3h6M10 3v5.6L5.4 17a2 2 0 0 0 1.8 3h9.6a2 2 0 0 0 1.8-3L14 8.6V3"/><path d="M7.4 15h9.2"/>',
    leaf: '<path d="M20 4C12 4 5 8 5 15c0 3 2 5 5 5 7 0 10-8 10-16Z"/><path d="M4 21c2-6 6-9 11-11"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 4.3 4.3"/>',
    download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 19h16"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    "arrow-right": '<path d="M4.5 12h15m-5.5-5.5 5.5 5.5-5.5 5.5"/>',
    "arrow-up-right": '<path d="M6.5 17.5 17.5 6.5M8 6.5h9.5V16"/>',
    "chevron-right": '<path d="m9 5 7 7-7 7"/>',
    "chevron-left": '<path d="m15 5-7 7 7 7"/>',
    "chevron-down": '<path d="m5 9 7 7 7-7"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.2-3.3 2.3-5.5 5.5-5.5s5.3 2.2 5.5 5.5"/><path d="M16 5.4a3 3 0 0 1 0 5.8M17.5 14.8c1.8.7 2.8 2.5 3 5.2"/>',
    bus: '<rect x="5" y="3.5" width="14" height="15" rx="3"/><path d="M5 10h14M8 18.5V21M16 18.5V21"/><circle cx="8.5" cy="15" r=".8"/><circle cx="15.5" cy="15" r=".8"/>',
    route: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h5.5a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7.5"/>',
    tree: '<path d="M12 21v-5"/><path d="M7 15.5c-2 0-3.5-1.3-3.5-3 0-1.6 1.2-2.8 2.6-3.1C6.4 7 8.3 5.2 11 5.2c2.6 0 4.5 1.8 4.9 4.2 1.4.3 2.6 1.5 2.6 3.1 0 1.7-1.5 3-3.5 3H7Z"/>',
    car: '<path d="m5 16 1.2-5.2A2.5 2.5 0 0 1 8.6 9h6.8a2.5 2.5 0 0 1 2.4 1.8L19 16"/><path d="M4 16h16v4H4z"/><circle cx="7" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M7 16h10"/>',
    database: '<ellipse cx="12" cy="5.5" rx="7" ry="2.8"/><path d="M5 5.5v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6"/><path d="M5 11.5v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6"/>',
    server: '<rect x="3.5" y="4" width="17" height="6" rx="2"/><rect x="3.5" y="14" width="17" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/><path d="M11 7h6M11 17h6"/>',
    shield: '<path d="M12 3 20 6v5.4c0 4.8-3.2 8-8 9.6-4.8-1.6-8-4.8-8-9.6V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
    code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    spark: '<path d="m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7L12 2Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    cloud: '<path d="M7 18c-2.2 0-4-1.7-4-3.8 0-1.9 1.5-3.5 3.4-3.8C6.7 7.5 9.1 5.5 12 5.5c3.2 0 5.8 2.3 6.2 5.3 1.6.2 2.8 1.5 2.8 3.2 0 1.7-1.5 3-3.5 3H7Z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.7-4L3 9.5"/><path d="M3 4.5v5h5"/><path d="M4 13a8 8 0 0 0 14.7 4L21 14.5"/><path d="M21 19.5v-5h-5"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
    building: '<path d="M4 21V5l8-3 8 3v16"/><path d="M4 21h16M8 8h1M8 12h1M8 16h1M15 8h1M15 12h1M15 16h1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.4l3.5 2"/>',
    gauge: '<path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="M12 17 16 10"/><circle cx="12" cy="17" r="1.2"/>',
    map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z"/><path d="M9 4v14M15 6v14"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
    building2: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h1M9 14h1M14 10h1M14 14h1"/>',
    wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
    dot: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  };

  function icon(name, cls = "") {
    return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.dot}</svg>`;
  }

  function hydrateIcons(root = document) {
    $$("[data-icon]", root).forEach((el) => {
      const name = el.getAttribute("data-icon");
      const size = el.getAttribute("data-size") || "";
      el.innerHTML = icon(name, size);
    });
  }

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));

  function fmtNum(value, digits = 1) {
    if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "—";
    return Number(value).toLocaleString("zh-CN", {
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
  }
  function fmtInt(value) { return fmtNum(value, 0); }
  function fmtPct(value, digits = 1) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
    return fmtNum(value, digits) + "%";
  }
  function fmtSigned(value, digits = 1, suffix = "") {
    if (!Number.isFinite(Number(value))) return "—";
    const n = Number(value);
    return (n > 0 ? "+" : "") + fmtNum(n, digits) + suffix;
  }
  function clamp(value, lo, hi) { return Math.min(hi, Math.max(lo, Number(value))); }
  function niceMax(values, fallback = 1) {
    const max = Math.max(...values.filter((v) => Number.isFinite(Number(v))).map(Number));
    return Number.isFinite(max) ? Math.max(max, fallback) : fallback;
  }
  function debounce(fn, wait = 180) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  const ui = JP.ui = {
    $, $$, icon, hydrateIcons, esc, fmtNum, fmtInt, fmtPct, fmtSigned, clamp, niceMax, debounce,
  };
  JP.fmt = { num: fmtNum, int: fmtInt, pct: fmtPct, signed: fmtSigned };

  function chart(id, option) {
    const el = document.getElementById(id);
    if (!el || !window.echarts) return null;
    if (JP.charts.has(id)) {
      JP.charts.get(id).dispose();
      JP.charts.delete(id);
    }
    const instance = window.echarts.init(el, null, { renderer: "canvas" });
    instance.setOption(option);
    JP.charts.set(id, instance);
    return instance;
  }

  function disposeCharts() {
    JP.charts.forEach((instance) => {
      try { instance.dispose(); } catch (err) { /* noop */ }
    });
    JP.charts.clear();
  }

  const tooltip = {
    backgroundColor: "rgba(8,19,15,.97)",
    borderWidth: 0,
    borderColor: "transparent",
    padding: [9, 11],
    textStyle: { color: "#F3EDE0", fontSize: 10, fontFamily: "Manrope, Microsoft YaHei, sans-serif" },
    extraCssText: "border-radius:9px;box-shadow:0 12px 30px -10px rgba(0,0,0,.4);",
  };
  const axisStyle = {
    axisLine: { lineStyle: { color: "#D8D2C5" } },
    axisTick: { show: false },
    axisLabel: { color: "#999488", fontSize: 9, fontFamily: "Manrope, Microsoft YaHei, sans-serif" },
    splitLine: { lineStyle: { color: "rgba(216,210,197,.6)", type: "dashed" } },
  };

  JP.ui.chart = chart;
  JP.ui.disposeCharts = disposeCharts;
  JP.ui.tooltip = tooltip;
  JP.ui.axisStyle = axisStyle;

  function toast(message, timeout = 2400) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(4px)";
      setTimeout(() => el.remove(), 250);
    }, timeout);
  }
  JP.ui.toast = toast;

  async function fetchJSON(url, options) {
    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
  JP.fetchJSON = fetchJSON;

  function cityById(id) {
    return (state.data?.cities || []).find((c) => c.id === id);
  }
  function provinceByName(name) {
    return (state.data?.provinces || []).find((p) => p.name === name);
  }
  JP.cityById = cityById;
  JP.provinceByName = provinceByName;

  function modelInputFromCity(city) {
    return {
      populationDensity: city.density,
      roadDensity: city.road,
      commuteTime: city.commuteTime,
      congestion: city.congestion,
      peakSpeed: city.peakSpeed,
      busCapacity: city.bus,
      gdp: city.gdp,
      travelIntensity: city.travel,
      agingRate: city.agingRate,
    };
  }
  JP.modelInputFromCity = modelInputFromCity;

  /* ---------------- Routing ---------------- */
  function routeName() {
    const raw = (location.hash || "").replace(/^#\/?/, "").split("?")[0];
    return ROUTES[raw] ? raw : "national";
  }

  function setNav(route) {
    $$("[data-route-link]").forEach((link) => {
      const active = link.getAttribute("data-route-link") === route;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const info = ROUTES[route];
    $("#crumb-section").textContent = info.section;
    $("#crumb-page").textContent = info.label;
  }

  function renderRoute() {
    if (!state.data) return;
    const route = routeName();
    state.route = route;
    const view = JP.views[route];
    if (!view) return;
    disposeCharts();
    closeDrawer(true);
    closeCommand();
    closeSidebar();
    const host = $("#view");
    host.innerHTML = view.render();
    hydrateIcons(host);
    setNav(route);
    if (typeof view.init === "function") view.init();
    window.scrollTo({ top: 0, behavior: "auto" });
    host.focus({ preventScroll: true });
  }
  JP.renderRoute = renderRoute;

  function navigate(route) {
    if (!ROUTES[route]) return;
    if (routeName() === route) renderRoute();
    else location.hash = `#/${route}`;
  }
  JP.navigate = navigate;

  /* ---------------- Sidebar ---------------- */
  function openSidebar() {
    $("#sidebar")?.classList.add("is-open");
    $("#sidebar-scrim")?.classList.add("is-visible");
  }
  function closeSidebar() {
    $("#sidebar")?.classList.remove("is-open");
    $("#sidebar-scrim")?.classList.remove("is-visible");
  }
  JP.closeSidebar = closeSidebar;

  /* ---------------- Command palette ---------------- */
  let commandOpen = false;
  const commandPages = [
    { route: "national", label: "全国洞察", desc: "全国城市地图、通勤象限与结构洞察", icon: "compass" },
    { route: "cities", label: "城市图谱", desc: "筛选、排序与查看 100 个城市的通勤画像", icon: "grid" },
    { route: "model", label: "模型实验室", desc: "17 个模型对比与在线通勤情景推演", icon: "flask" },
    { route: "yunnan", label: "云南高校", desc: "学生出行偏好、135 策略与减碳潜力", icon: "leaf" },
    { route: "architecture", label: "系统架构", desc: "四层架构、数据流与部署方案", icon: "layers" },
  ];

  function openCommand() {
    if (commandOpen || !state.data) return;
    commandOpen = true;
    const root = $("#command-root");
    const hot = ["beijing", "shanghai", "shenzhen", "chengdu", "kunming"]
      .map(cityById).filter(Boolean);
    root.innerHTML = `
      <div class="command-backdrop is-visible" data-close-command></div>
      <section class="command is-visible" role="dialog" aria-modal="true" aria-label="全局搜索">
        <div class="command-input-wrap">
          ${icon("search")}
          <input class="command-input" id="command-input" placeholder="搜索城市、省份或页面…" autocomplete="off" spellcheck="false">
          <span class="command-esc">ESC</span>
        </div>
        <div class="command-results" id="command-results">
          ${commandResults("", hot)}
        </div>
      </section>`;
    hydrateIcons(root);
    const input = $("#command-input");
    input.addEventListener("input", () => {
      $("#command-results").innerHTML = commandResults(input.value.trim(), hot);
    });
    root.onclick = (event) => {
      if (event.target.closest("[data-close-command]")) {
        closeCommand();
        return;
      }
      const page = event.target.closest("[data-command-page]");
      if (page) { closeCommand(); navigate(page.getAttribute("data-command-page")); return; }
      const city = event.target.closest("[data-command-city]");
      if (city) { closeCommand(); openCity(city.getAttribute("data-command-city")); }
    };
    setTimeout(() => input.focus(), 20);
  }

  function commandResults(query, hot) {
    const q = query.toLowerCase();
    const pages = commandPages.filter((p) => !q || `${p.label}${p.desc}`.toLowerCase().includes(q));
    const cities = (state.data?.cities || [])
      .filter((c) => !q || `${c.name}${c.nameEn}${c.province}${c.region}`.toLowerCase().includes(q))
      .sort((a, b) => (b.index1hr ?? 0) - (a.index1hr ?? 0))
      .slice(0, q ? 9 : 5);
    const hotCities = q ? cities : hot;
    if (!pages.length && !hotCities.length) {
      return `<div class="command-empty">没有找到与「${esc(query)}」相关的结果</div>`;
    }
    return `
      ${pages.length ? `<div class="command-group">页面</div>${pages.map((p) => `
        <button class="command-item" data-command-page="${p.route}">
          <span class="cmd-icon">${icon(p.icon)}</span>
          <span><strong>${p.label}</strong><small>${p.desc}</small></span>
          <span class="cmd-value">${icon("arrow-right", "ico-sm")}</span>
        </button>`).join("")}` : ""}
      ${hotCities.length ? `<div class="command-group">${q ? "城市" : "快速进入"}</div>${hotCities.map((c) => `
        <button class="command-item" data-command-city="${c.id}">
          <span class="cmd-icon">${icon("pin")}</span>
          <span><strong>${esc(c.name)}</strong><small>${esc(c.province)} · ${esc(c.region)}</small></span>
          <span class="cmd-value">${c.index1hr == null ? "—" : fmtPct(c.index1hr * 100, 1)}</span>
        </button>`).join("")}` : ""}`;
  }

  function closeCommand() {
    if (!commandOpen) return;
    commandOpen = false;
    const root = $("#command-root");
    const command = $(".command", root);
    const backdrop = $(".command-backdrop", root);
    if (command) command.classList.remove("is-visible");
    if (backdrop) backdrop.classList.remove("is-visible");
    setTimeout(() => { if (!commandOpen) root.innerHTML = ""; }, 220);
  }
  JP.openCommand = openCommand;
  JP.closeCommand = closeCommand;

  /* ---------------- City drawer ---------------- */
  let drawerTimer = null;

  function closeDrawer(immediate = false) {
    const root = $("#drawer-root");
    if (!root || !root.innerHTML) {
      document.body.classList.remove("drawer-open");
      return;
    }
    const drawer = $(".drawer", root);
    const backdrop = $(".drawer-backdrop", root);
    if (drawer) drawer.classList.remove("is-visible");
    if (backdrop) backdrop.classList.remove("is-visible");
    document.body.classList.remove("drawer-open");
    state.currentCity = null;
    clearTimeout(drawerTimer);
    drawerTimer = setTimeout(() => { root.innerHTML = ""; }, immediate ? 0 : 300);
  }
  JP.closeDrawer = closeDrawer;

  function openCity(id) {
    const city = cityById(id);
    if (!city) return;
    closeCommand();
    state.currentCity = city.id;
    clearTimeout(drawerTimer);
    const root = $("#drawer-root");
    const peers = findPeers(city, 4);
    const indexText = city.index1hr == null ? "—" : fmtPct(city.index1hr * 100, 1);
    const rank = city.ranks.index ? `全国第 ${city.ranks.index} / 100` : "目标值缺失";
    root.innerHTML = `
      <div class="drawer-backdrop" data-close-drawer></div>
      <aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(city.name)}城市画像">
        <header class="drawer-head">
          <button class="icon-btn drawer-close" data-close-drawer aria-label="关闭">${icon("close")}</button>
          <div class="drawer-eyebrow">${icon("pin", "ico-sm")} ${esc(city.province)} · ${esc(city.region)}</div>
          <div class="drawer-city"><h2>${esc(city.name)}</h2><span>${esc(city.nameEn)}</span></div>
          <div class="drawer-sub">模型预测 · ${rank} · 数据完整度 ${fmtNum(city.completeness, 0)}%</div>
        </header>
        <div class="drawer-body">
          <div class="drawer-kpis">
            <div class="drawer-kpi"><span>一小时通勤率 · 模型</span><strong>${indexText}</strong><small>预测值</small></div>
            <div class="drawer-kpi"><span>平均通勤距离 · 模型</span><strong>${fmtNum(city.distance, 1)}<small>km</small></strong></div>
            <div class="drawer-kpi"><span>人口密度</span><strong>${fmtInt(city.density)}<small>人/km²</small></strong></div>
            <div class="drawer-kpi"><span>路网密度</span><strong>${fmtNum(city.road, 1)}<small>km/km²</small></strong></div>
          </div>

          <section class="drawer-section">
            <div class="drawer-section-head"><h3>通勤画像 · 百分位</h3><span class="muted">相对 100 城</span></div>
            <div id="city-radar" class="radar-box"></div>
          </section>

          <section class="drawer-section">
            <div class="drawer-section-head"><h3>与全国均值对照</h3><span class="muted">虚线为全国均值</span></div>
            ${compareRows(city)}
          </section>

          <section class="drawer-section">
            <div class="drawer-section-head"><h3>相似城市</h3><span class="muted">按密度 / GDP / 距离</span></div>
            <div class="peer-list">
              ${peers.map((p) => `
                <div class="peer" data-peer-city="${p.id}">
                  <span><span class="peer-name">${esc(p.name)}</span><span class="peer-meta"> · ${esc(p.province)}</span></span>
                  <span class="peer-value">${p.index1hr == null ? "—" : fmtPct(p.index1hr * 100, 1)}</span>
                </div>`).join("")}
            </div>
          </section>

          <section class="drawer-section">
            <div class="drawer-section-head"><h3>模型预测 vs 实测</h3><span class="muted">对照</span></div>
            <div class="model-estimate" id="city-model-estimate">
              <div><span>一小时通勤率</span><strong>…</strong><small>推断中</small></div>
              <div><span>平均通勤距离</span><strong>…</strong><small>推断中</small></div>
            </div>
          </section>
        </div>
        <div class="drawer-foot">
          <button class="btn btn-primary" id="open-model-from-city">${icon("flask")} 在模型实验室中推演 ${icon("arrow-right")}</button>
        </div>
      </aside>`;
    hydrateIcons(root);
    document.body.classList.add("drawer-open");
    requestAnimationFrame(() => {
      $(".drawer", root)?.classList.add("is-visible");
      $(".drawer-backdrop", root)?.classList.add("is-visible");
    });
    root.onclick = (event) => {
      if (event.target.closest("[data-close-drawer]")) {
        closeDrawer();
        return;
      }
      const peer = event.target.closest("[data-peer-city]");
      if (peer) openCity(peer.getAttribute("data-peer-city"));
    };
    $("#open-model-from-city")?.addEventListener("click", () => {
      state.modelInput = modelInputFromCity(city);
      closeDrawer(true);
      navigate("model");
    });
    initCityRadar(city);
    requestCityEstimate(city);
  }
  JP.openCity = openCity;

  function compareRows(city) {
    const n = state.data.national;
    const rows = [
      { label: "一小时通勤率", value: city.index1hr == null ? null : city.index1hr * 100, avg: n.avgIndex, max: 100, unit: "%", digits: 1 },
      { label: "平均距离", value: city.distance, avg: n.avgDistance, max: 12, unit: " km", digits: 1 },
      { label: "人口密度", value: city.density, avg: n.avgDensity, max: 2500, unit: "", digits: 0 },
      { label: "路网密度", value: city.road, avg: n.avgRoad, max: 10, unit: "", digits: 1 },
      { label: "通勤时间", value: city.commuteTime, avg: n.avgTime, max: 55, unit: " min", digits: 0 },
    ];
    return `<div class="compare-list">${rows.map((row) => {
      const value = row.value == null ? 0 : row.value;
      const width = clamp((value / row.max) * 100, 2, 100);
      const avgWidth = clamp(((row.avg || 0) / row.max) * 100, 0, 100);
      return `<div class="compare-row">
        <span class="compare-label">${row.label}</span>
        <span class="compare-track"><i class="compare-fill" style="width:${width}%"></i><i style="position:absolute;left:${avgWidth}%;top:-2px;width:1px;height:9px;background:#999488"></i></span>
        <span class="compare-value">${row.value == null ? "—" : fmtNum(row.value, row.digits) + row.unit}<small> / ${fmtNum(row.avg, row.digits)}</small></span>
      </div>`;
    }).join("")}</div>`;
  }

  function initCityRadar(city) {
    const p = city.percentiles;
    const values = [
      p.index ?? 50,
      p.distance == null ? 50 : 100 - p.distance,
      p.bus ?? 50,
      p.road ?? 50,
      p.density ?? 50,
    ];
    chart("city-radar", {
      animationDuration: 600,
      tooltip: { ...tooltip, trigger: "item" },
      radar: {
        center: ["50%", "52%"],
        radius: "64%",
        splitNumber: 3,
        indicator: [
          { name: "一小时通勤", max: 100 },
          { name: "短途通勤", max: 100 },
          { name: "公交覆盖", max: 100 },
          { name: "路网供给", max: 100 },
          { name: "人口密度", max: 100 },
        ],
        axisName: { color: "#6D6B60", fontSize: 9, fontFamily: "Manrope, Microsoft YaHei" },
        splitLine: { lineStyle: { color: "#DED8CB" } },
        splitArea: { areaStyle: { color: ["rgba(252,251,247,.7)", "rgba(243,240,232,.5)"] } },
        axisLine: { lineStyle: { color: "#DED8CB" } },
      },
      series: [{
        type: "radar",
        symbolSize: 3,
        data: [
          {
            value: values,
            name: city.name,
            itemStyle: { color: PALETTE.green },
            lineStyle: { width: 2, color: PALETTE.green },
            areaStyle: { color: "rgba(47,122,99,.18)" },
          },
          {
            value: [50, 50, 50, 50, 50],
            name: "全国中位",
            itemStyle: { color: PALETTE.faint },
            lineStyle: { width: 1, type: "dashed", color: PALETTE.faint },
            areaStyle: { color: "rgba(150,155,146,.04)" },
          },
        ],
      }],
    });
  }

  function findPeers(city, count) {
    const cities = state.data.cities.filter((c) => c.id !== city.id && c.index1hr != null);
    const features = ["density", "gdp", "distance"];
    const scales = {};
    features.forEach((key) => {
      const values = state.data.cities.map((c) => c[key]).filter((v) => Number.isFinite(v));
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length) || 1;
      scales[key] = { mean, sd };
    });
    return cities.map((c) => {
      let score = 0;
      features.forEach((key) => {
        const a = (city[key] - scales[key].mean) / scales[key].sd;
        const b = (c[key] - scales[key].mean) / scales[key].sd;
        score += (a - b) ** 2;
      });
      return { city: c, score };
    }).sort((a, b) => a.score - b.score).slice(0, count).map((x) => x.city);
  }

  function requestCityEstimate(city) {
    const host = $("#city-model-estimate");
    if (!host) return;
    // 直接使用城市表同一套模型预测值，保证抽屉与表格口径一致；实测值仅作对照。
    host.innerHTML = `
      <div><span>一小时通勤率</span><strong>${city.index1hr == null ? "—" : fmtPct(city.index1hr * 100, 1)}</strong><small>实测 ${city.observedIndex1hr == null ? "—" : fmtPct(city.observedIndex1hr * 100, 1)}</small></div>
      <div><span>平均通勤距离</span><strong>${fmtNum(city.distance, 2)}<small> km</small></strong><small>实测 ${city.observedDistance == null ? "—" : fmtNum(city.observedDistance, 1) + " km"}</small></div>`;
  }

  /* ---------------- Shared chart fragments ---------------- */
  function baseGrid(extra = {}) {
    return {
      left: 46, right: 18, top: 24, bottom: 34,
      containLabel: false, ...extra,
    };
  }
  JP.ui.baseGrid = baseGrid;

  function makeGradient(color) {
    if (!window.echarts) return color;
    return new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color }, { offset: 1, color: "rgba(27,92,74,.35)" },
    ]);
  }

  /* ---------------- Boot ---------------- */
  function bindShell() {
    $("#menu-btn")?.addEventListener("click", openSidebar);
    $("#sidebar-scrim")?.addEventListener("click", closeSidebar);
    $("#search-trigger")?.addEventListener("click", openCommand);
    $$(".nav-item").forEach((item) => item.addEventListener("click", closeSidebar));
    window.addEventListener("hashchange", renderRoute);
    window.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (commandOpen) closeCommand(); else openCommand();
      }
      if (event.key === "Escape") {
        if (commandOpen) closeCommand();
        else if (state.currentCity) closeDrawer();
        else closeSidebar();
      }
    });
    const resize = debounce(() => {
      JP.charts.forEach((instance) => {
        try { instance.resize(); } catch (err) { /* noop */ }
      });
    }, 100);
    window.addEventListener("resize", resize);
  }

  function showBootError(error) {
    const boot = $("#boot");
    if (!boot) return;
    boot.innerHTML = `
      <div class="boot-mark">${icon("cloud")}</div>
      <div class="boot-copy" style="flex-direction:column;align-items:center;gap:4px">
        <strong style="font-size:20px;letter-spacing:.1em">数据连接中断</strong>
        <span style="max-width:320px;text-align:center;line-height:1.7">${esc(error.message || "无法加载数据，请确认 Flask 服务正在运行。")}</span>
      </div>
      <button class="btn btn-lime" id="boot-retry">重新连接</button>`;
    $("#boot-retry")?.addEventListener("click", () => boot());
  }

  async function boot() {
    try {
      const data = await fetchJSON("/api/bootstrap");
      state.data = data;
      $("#side-city-count").textContent = data.national.cityCount;
      $("#side-updated").textContent = data.generatedAt;
      $("#footer-generated").textContent = `数据版本 ${data.generatedAt}`;
      state.coverage = data.yunnan.scenario.defaultCoverage;
      state.modelInput = Object.fromEntries(
        Object.entries(data.model.online.formFields).map(([key, spec]) => [key, spec.default])
      );
      state.calc = { distance: 3, mode: "bus", trips: 6 };
      hydrateIcons(document);
      bindShell();
      if (!location.hash) history.replaceState(null, "", "#/national");
      renderRoute();
      $("#boot")?.classList.add("is-hidden");
      $("#app").removeAttribute("aria-hidden");
      $("#app").classList.add("is-ready");
      setTimeout(() => $("#boot")?.remove(), 700);
    } catch (error) {
      showBootError(error);
      // eslint-disable-next-line no-console
      console.error(error);
    }
  }

  JP.start = boot;
  JP.openSidebar = openSidebar;
  JP.CORR_SHORT = CORR_SHORT;
  JP.makeGradient = makeGradient;
})();
