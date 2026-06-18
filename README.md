# H3C Config Studio

> 基于 [`h3c-config-helper`](https://github.com/) Skill 数据的 **H3C 设备配置可视化生成工具**。
> 选型号 → 浏览命令目录 → 填参数 → 实时校验 → 加入配置篮 → 一键导出 H3C 配置脚本。
> **不下发到设备**，纯本地生成，安全。

![tech](https://img.shields.io/badge/stack-React%2018%20%2B%20Vite%205%20%2B%20antd%205%20%2B%20Express%204-blue)
![status](https://img.shields.io/badge/status-MVP%20ready-success)

---

## ✨ 功能特性

- 🎯 **52 条原子命令**：覆盖 H3C S5560X-EI/S6520X-EI 家族（R6636）的 VLAN + Interface 子系统
- 🔍 **智能搜索**：支持中英混合关键词（如 `新建VLAN`、`trunk`、`vlan-interface`）
- 📋 **结构化参数表单**：自动从模板解析 placeholder + 范围限制
- ✅ **实时校验**：基于 Skill 内置的 4 类规则（range / reserved / regex / dependency）
- 🛒 **配置篮**：多命令组合，按视图自动归组（避免重复 `system-view`）
- 💾 **一键导出**：复制到剪贴板 或下载 `.txt` 直接粘到 Console / SSH
- 📚 **官方文档锚点**：每条命令带 H3C 官网原文链接

---

## 🚀 快速开始

```bash
cd ~/dev/h3c-config-studio
npm install            # 首次安装（266 包，~17s）
npm run dev            # 同时启动 server :4000 + web :5173
```

浏览器访问 **http://localhost:5173**。

---

## 🏗️ 架构

```
h3c-config-studio/
├── package.json            # npm workspaces 根
├── server/                 # Express 4 + TypeScript（tsx 热更）
│   ├── src/
│   │   ├── index.ts
│   │   ├── routes/h3c.ts           # 5 个 REST API
│   │   └── services/skillClient.ts # 复用自 h3c-config-helper Skill
│   └── data/h3c-index-R6636.json   # 167 KB 原子命令索引
└── web/                    # React 18 + Vite 5 + antd 5
    └── src/
        ├── api/h3c.ts              # API 封装
        ├── store/                  # zustand（target + cart 持久化）
        ├── components/TargetSelector.tsx
        └── pages/
            ├── BrowsePage.tsx       # 主页（树 + 卡片 + 搜索）
            ├── CommandDetailPage.tsx # 详情（表单 + 校验 + 预览）
            └── CartPage.tsx         # 配置篮
```

---

## 🔌 后端 API

| 方法 | 路径 | 用途 |
|------|------|------|
| GET  | `/health` | 健康检查 |
| GET  | `/api/h3c/targets` | 列出 6 个支持的型号 |
| GET  | `/api/h3c/cmd/:id?model&version` | 取单条命令详情 |
| POST | `/api/h3c/list` | 全部命令简览（id/name/subsystem/context）|
| POST | `/api/h3c/query` | 关键词/intent/subsystem 检索 |
| POST | `/api/h3c/validate` | 参数实时校验 |

统一响应格式：`{ code: 0, data: ... }` 或 `{ code: !==0, message: ... }`

---

## 📂 数据来源

`server/data/h3c-index-R6636.json` 来自本机 Skill：

```
~/.codeflicker/remote-skills/h3c-config-helper/index/H3C/S6520X-EI_S5560X-EI/R6636/index.json
```

需要支持其它型号/版本时，把对应 `index.json` 拷贝到 `server/data/` 并通过环境变量切换：

```bash
H3C_INDEX_PATH=/abs/path/to/another-index.json npm run dev
```

---

## 🧪 烟雾测试

```bash
# 后端
curl http://localhost:4000/health
curl http://localhost:4000/api/h3c/targets
curl -X POST http://localhost:4000/api/h3c/query \
  -H 'Content-Type: application/json' \
  -d '{"model":"S5560X-EI","version":"R6636","intent":"新建VLAN","limit":3}'
```

---

## 🛣️ Roadmap

- [ ] 加入更多 H3C Skill 数据（QoS / ACL / Routing 子系统）
- [ ] 支持自定义命令模板片段
- [ ] 历史记录 / 配置版本对比
- [ ] 可选的 SSH 直接下发（需用户显式开启 + 凭证管理）

---

## 📄 License

MIT
