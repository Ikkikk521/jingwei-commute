/* ============================================================
   系统架构与部署
   ============================================================ */
(function () {
  "use strict";
  const JP = window.JP;
  const { ui, state } = JP;
  const { esc, fmtInt, icon } = ui;

  const LAYERS = [
    {
      num: "01", title: "数据采集层", desc: "问卷、统计年鉴与开放 API 统一接入",
      modules: [
        ["问卷星 / 校方问卷", "书"], ["城市统计年鉴", "数据库"], ["百度地图交通 API", "地图"],
        ["校园卡 / 门禁", "用户"], ["共享出行 API", "公交"], ["碳普惠平台", "叶子"],
      ],
      tech: "线上 + 线下问卷 · REST / CSV / Excel · 12,568 份有效样本",
    },
    {
      num: "02", title: "数据处理与存储层", desc: "ETL 清洗、质量校验、结构化存储",
      modules: [
        ["字段映射", "代码"], ["缺失与异常处理", "过滤"], ["口径校验", "检查"],
        ["SQLite / PostgreSQL", "数据库"], ["对象存储", "云"], ["Redis 缓存", "服务器"],
      ],
      tech: "Python pandas · openpyxl · Airflow / Cron · 规则校验 · 数据版本快照",
    },
    {
      num: "03", title: "分析与建模层", desc: "数据分析引擎与模型预测服务",
      modules: [
        ["数据分析引擎", "实验"], ["特征工程", "代码"], ["17 模型对比", "实验"],
        ["5×5 折交叉验证", "目标"], ["模型预测服务", "服务器"], ["碳排因子引擎", "叶子"],
        ["135 情景模拟", "风"],
      ],
      tech: "scikit-learn · CatBoost · XGBoost · joblib · 模型注册表",
    },
    {
      num: "04", title: "用户交互与展示层", desc: "Web 服务器 + 前端框架，承载浏览与推演",
      modules: [
        ["Flask REST API", "服务器"], ["Nginx 反向代理", "层"], ["ECharts SPA", "地图"],
        ["CSV / Excel 导出", "下载"], ["搜索与筛选", "搜索"], ["响应式布局", "网格"],
      ],
      tech: "Flask · ECharts 5 · 原生 ES2020 · 语义化 HTML / CSS",
    },
  ];

  const ICON_MAP = {
    "书": "book", "数据库": "database", "地图": "map", "用户": "users", "公交": "bus",
    "叶子": "leaf", "代码": "code", "过滤": "filter", "检查": "check", "云": "cloud",
    "服务器": "server", "实验": "flask", "目标": "target", "风": "wind", "层": "layers",
    "下载": "download", "搜索": "search", "网格": "grid",
  };

  const APIS = [
    ["GET", "/api/bootstrap", "一次性返回全国、城市、模型与云南专题的启动数据"],
    ["GET", "/api/cities", "分页 / 搜索 / 省份 / 区域 / 排序，服务端过滤"],
    ["GET", "/api/cities/{id}", "单城画像、百分位、相似城市与模型估计"],
    ["POST", "/api/predict", "输入城市条件，返回基线 / 优化情景、敏感度与单程碳排"],
    ["GET", "/api/yunnan", "云南省级样本、校区画像、碳排因子与情景参数"],
    ["GET", "/api/export/cities.csv", "导出 100 城全量指标，UTF-8 BOM 兼容 Excel"],
  ];

  function render() {
    const data = state.data;
    return `
      <section class="page-head">
        <div>
          <div class="eyebrow">System Architecture · 工程实现</div>
          <h1 class="page-title">让数据流，<span class="accent">穿过四层</span></h1>
          <p class="page-sub">从问卷与 API 的原始记录，到可交互的城市通勤与校园减碳界面。四层解耦、单机可跑、容器可扩，兼顾教学演示与后续生产化。</p>
        </div>
        <div class="page-actions">
          <span class="chip is-soft">${icon("layers", "ico-sm")} 4 层架构</span>
          <span class="chip is-soft">Flask + ECharts</span>
        </div>
      </section>

      <div class="arch-hero">
        <section class="arch-intro">
          <h2>一个可解释、可部署、<br>可继续生长的数据产品</h2>
          <p>数据采集层通过问卷、统计年鉴与地图/校园 API 接入；数据处理与存储层用 ETL 完成清洗、校验与入库；分析与建模层部署数据分析引擎、模型预测服务与碳排情景引擎；用户交互与展示层由 Web 服务器和前端框架承载。</p>
          <div class="arch-points">
            <span>本地优先 · 无外部 CDN</span>
            <span>静态数据资产 + REST API</span>
            <span>模型与展示解耦</span>
            <span>可替换为 PostgreSQL</span>
          </div>
        </section>
        <div class="arch-sla">
          <article class="panel"><span>城市样本</span><strong>${fmtInt(data.national.cityCount)}</strong><small>21 个原始字段 · 31 省</small></article>
          <article class="panel"><span>问卷样本</span><strong>12,568</strong><small>23 所本科高校</small></article>
          <article class="panel"><span>候选模型</span><strong>17 × 2</strong><small>5×5 折交叉验证</small></article>
          <article class="panel"><span>接口首屏</span><strong>&lt; 300<small>ms</small></strong><small>本地静态 JSON · 可缓存</small></article>
        </div>
      </div>

      <section class="layer-stack" aria-label="四层系统架构">
        ${LAYERS.map((layer) => `
          <article class="layer">
            <div class="layer-index">
              <span class="layer-num">${layer.num}</span>
              <div><h2 class="layer-title">${layer.title}</h2><p class="layer-desc">${layer.desc}</p></div>
            </div>
            <div class="module-row">
              ${layer.modules.map(([label, iconName]) => `<span class="module"><i></i>${icon(ICON_MAP[iconName] || "dot", "ico-sm")}${label}</span>`).join("")}
            </div>
            <div class="layer-tech">${layer.tech}</div>
          </article>`).join("")}
      </section>

      <div class="grid">
        <section class="panel span-12">
          <div class="panel-head">
            <div><h2 class="panel-title">一次请求如何走完数据流</h2><p class="panel-sub">从原始记录到可操作结论的五个步骤</p></div>
            <span class="tag green">Data flow</span>
          </div>
          <div class="panel-body">
            <div class="flow">
              <div class="flow-step"><span>01 / COLLECT</span><strong>多源采集</strong><p>问卷、年鉴、地图 API、校园卡与共享出行记录。</p></div>
              <div class="flow-step"><span>02 / TRANSFORM</span><strong>ETL 清洗</strong><p>字段映射、缺失策略、异常值与口径校验。</p></div>
              <div class="flow-step"><span>03 / STORE</span><strong>结构化存储</strong><p>SQLite / PostgreSQL 主数据，对象存储留存原始文件。</p></div>
              <div class="flow-step"><span>04 / MODEL</span><strong>特征与推断</strong><p>特征工程、模型服务、碳排因子与 135 情景引擎。</p></div>
              <div class="flow-step"><span>05 / SERVE</span><strong>API 与可视化</strong><p>Flask 输出 JSON，ECharts SPA 完成图层交互。</p></div>
            </div>
          </div>
        </section>
      </div>

      <div class="grid">
        <section class="panel span-7">
          <div class="panel-head">
            <div><h2 class="panel-title">API 设计</h2><p class="panel-sub">薄接口、强数据、同源部署</p></div>
            <span class="tag">REST / JSON</span>
          </div>
          <div class="table-wrap" style="padding-top:6px">
            <table class="api-table">
              <thead><tr><th>端点</th><th>方法</th><th>用途</th></tr></thead>
              <tbody>
                ${APIS.map(([method, path, desc]) => `<tr>
                  <td>${path}</td>
                  <td><span class="api-method ${method === "POST" ? "post" : ""}">${method}</span></td>
                  <td>${desc}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <p class="panel-note" style="padding:12px 18px 16px">所有 GET 接口返回 UTF-8 JSON；CSV 带 BOM，直接双击可被 Excel 正确识别。生产环境建议在 Nginx 层加 gzip、缓存与速率限制。</p>
        </section>
        <section class="panel span-5">
          <div class="panel-head"><div><h2 class="panel-title">技术栈与边界</h2><p class="panel-sub">选择简单、可维护的默认值</p></div><span class="tag amber">Stack</span></div>
          <div class="panel-body" style="padding-top:10px">
            <div class="tech-chips">
              <span>Python 3.12</span><span>Flask</span><span>Waitress</span><span>pandas</span>
              <span>scikit-learn</span><span>CatBoost</span><span>joblib</span><span>ECharts 5</span>
              <span>HTML5</span><span>CSS Grid</span><span>ES2020</span><span>SQLite</span>
              <span>PostgreSQL-ready</span><span>Docker</span><span>Nginx</span>
            </div>
            <div style="margin-top:15px;padding:12px 13px;border-radius:10px;background:var(--panel-soft);border:1px solid var(--line);color:var(--muted);font-size:10px;line-height:1.7">
              <b style="color:var(--ink-2)">为什么不做重型前端构建？</b><br>
              当前交付以“可运行、可讲解、可离线演示”为优先。原生 ES2020 + 本地 ECharts 避免了网络依赖与构建链，后续可平滑迁移到 Vite / React。
            </div>
          </div>
        </section>
      </div>

      <div class="grid">
        <section class="panel span-12">
          <div class="panel-head"><div><h2 class="panel-title">部署方案</h2><p class="panel-sub">从一台笔记本，到一台可观测的 Web 服务</p></div><span class="tag green">Deployment</span></div>
          <div class="panel-body">
            <div class="deploy-grid">
              <article class="deploy-card">
                <div class="deploy-head"><strong>方案 A · 本地演示</strong><span>Windows / macOS</span></div>
                <ol class="deploy-steps">
                  <li><i>1</i><span>创建 Python 3.12 虚拟环境，安装 requirements.txt。</span></li>
                  <li><i>2</i><span>运行 scripts/build_assets.py，生成静态 JSON 与 joblib 模型。</span></li>
                  <li><i>3</i><span>python app.py 启动 Waitress，访问 http://127.0.0.1:8000。</span></li>
                  <li><i>4</i><span>Flask 同时提供 /api 与 static，无需第二台服务器。</span></li>
                </ol>
                <div class="tech-chips"><span>venv</span><span>Waitress</span><span>SQLite / JSON</span><span>localhost:8000</span></div>
              </article>
              <article class="deploy-card dark">
                <div class="deploy-head"><strong>方案 B · 容器化生产</strong><span>Docker Compose</span></div>
                <ol class="deploy-steps">
                  <li><i>1</i><span>Nginx 终止 TLS、gzip、静态缓存与 /api 反向代理。</span></li>
                  <li><i>2</i><span>Gunicorn 多 worker 运行 Flask，模型服务与应用同镜像。</span></li>
                  <li><i>3</i><span>PostgreSQL 存业务主数据，Redis 缓存热点城市与模型结果。</span></li>
                  <li><i>4</i><span>Prometheus + Grafana 监控 QPS、P95、模型延迟与错误率。</span></li>
                </ol>
                <div class="tech-chips"><span>Nginx</span><span>Gunicorn</span><span>PostgreSQL</span><span>Redis</span><span>Prometheus</span></div>
              </article>
            </div>
          </div>
        </section>
      </div>

      <div class="grid">
        <section class="panel span-12">
          <div class="panel-head"><div><h2 class="panel-title">数据治理与长期运行</h2><p class="panel-sub">把“能展示”推进到“可维护”</p></div><span class="tag">Governance</span></div>
          <div class="panel-body" style="padding-top:10px">
            <div class="gov-grid">
              <div class="gov-card"><span>${icon("shield", "ico-sm")}</span><strong>数据质量</strong><p>字段级完整度、异常值规则、年份与口径版本；缺失值不臆造。</p></div>
              <div class="gov-card"><span>${icon("target", "ico-sm")}</span><strong>模型治理</strong><p>模型版本、训练数据快照、CV / 留出集双口径；在线推断标注非实测。</p></div>
              <div class="gov-card"><span>${icon("server", "ico-sm")}</span><strong>运行保障</strong><p>健康检查、结构化日志、每日备份、静态资产版本化与回滚。</p></div>
              <div class="gov-card"><span>${icon("users", "ico-sm")}</span><strong>隐私与合规</strong><p>问卷聚合后展示；校区级数据脱敏；不收集个人轨迹与身份信息。</p></div>
            </div>
            <div style="display:flex;align-items:center;gap:9px;margin-top:14px;padding:11px 13px;border-radius:9px;background:var(--green-4);color:var(--green);font-size:10px">
              ${icon("info", "ico-sm")}
              <span>本仓库已提供 <b>Dockerfile</b>、<b>docker-compose.yml</b>、<b>deploy/nginx.conf</b> 与 <b>requirements.txt</b>，可按方案 A 直接演示，按方案 B 扩展为生产部署。</span>
            </div>
          </div>
        </section>
      </div>`;
  }

  function init() {
    // Static view: no charts to bind. Kept for a uniform view contract.
  }

  JP.views.architecture = { render, init };
})();
