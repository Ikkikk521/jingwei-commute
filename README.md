# 经纬 · 通勤研究平台

Flask + ECharts 的城市通勤与云南高校减碳数据产品。本目录是 Render 部署专用精简包。

## 本地验证

```bash
pip install -r requirements.txt
python app.py
```

## Render 部署

1. 新建 GitHub 仓库，把本目录全部文件上传；
2. Render → New → Blueprint，连接仓库；
3. Render 会读取 `render.yaml`，选择 Starter 计划；
4. 部署完成后访问 Render 分配的固定域名。

健康检查：`/api/health`
经典版：`/`
年鉴版：`/premium`
模型页：`/#/model`
