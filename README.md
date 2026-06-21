<div align="center">

# StepFun Image Studio

**基于 [StepFun](https://platform.stepfun.com) API 的 AI 图片生成 & 编辑工作室**

一个轻量、隐私优先的 Web 应用，用于 AI 图片生成和编辑。无需注册账号，只需配置你自己的 API Key。

[English](README_en.md) · [中文](README.md)

![Python](https://img.shields.io/badge/Python-3.10+-3776ab?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0+-000000?logo=flask&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)
![PWA](https://img.shields.io/badge/PWA-Ready-blue)

</div>

---

## 🖼️ 界面预览

### 文生图

![文生图界面](docs/screenshots/text2img-preview.png)

### 图片编辑

![图片编辑界面](docs/screenshots/image-edit-preview.png)

---

## ✨ 功能介绍

### 🎨 文生图

- **10 个类目**、**55 个模板**、52 张 AI 生成的示例图
- **AI 提示词优化** — 将简短描述自动扩展为专业生图提示词
- **智能类目检测** — 输入描述自动匹配最佳类目（300+ 中英文关键词）
- **批量生成** — 一次生成 1–4 张，自动递增种子
- **文字渲染模式** — 优化中英文文字生成效果
- **反向提示词** — 排除不想要的元素

### ✏️ 图片编辑

- **13 种风格预设**：画质增强、人像美颜、职业形象照、文艺头像、赛博朋克、国风古装、老照片上色、老照片修复、复古胶片、换背景、去背景、背景虚化
- 支持上传图片或从历史记录中选取

### 🛠 效率工具

- **后台任务队列** — 非阻塞 UI，支持取消/重试，3 分钟超时，显示上游错误码
- **生成历史** — IndexedDB 本地持久化，支持查看详情、复用提示词、下载、发送到编辑
- **批量操作** — 批量选择/删除历史记录
- **命令面板**（`Ctrl+K`）— 类 VS Code 的命令启动器，支持搜索
- **快捷键** — `Ctrl+Enter` 生成，`Ctrl+E` 优化，`Ctrl+D` 下载，`Esc` 关闭
- **深色/浅色主题** — 跟随系统或手动切换
- **PWA 支持** — 可安装为桌面应用

### 🎨 设计系统 "Obsidian Forge"

- 三栏布局：左侧功能面板 | 中央预览区 | 右侧历史栏
- 字体：DM Sans（UI）+ JetBrains Mono（数值/标签）
- 配色：深蓝黑 `#08090c` + 琥珀强调 `#ff7b4f` + 青色辅助 `#4ecdc4`
- 毛玻璃效果：操作栏/顶部导航使用 `backdrop-filter: blur`
- 响应式：960px / 720px / 480px 三档断点

---

## 🚀 快速开始

```bash
# 1. 克隆项目
git clone https://github.com/your-username/stepfun-image-studio.git
cd stepfun-image-studio

# 2. 安装依赖
pip install -r requirements.txt

# 3. 启动
python app.py
```

打开浏览器访问 **http://localhost:5000**

首次使用请点击右上角 **设置** 图标配置：
- **API Key** — 在 [platform.stepfun.com/interface-key](https://platform.stepfun.com/interface-key) 获取
- **BASE_URL** — 套餐计费 `https://api.stepfun.com/step_plan/v1`（默认）或 API 计费 `https://api.stepfun.com/v1/`

> API Key 仅存储在浏览器 `localStorage` 中，不会发送到除 StepFun 以外的任何服务器。

---

## ⚙️ 环境变量

所有配置均为可选，应用开箱即用。

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `STEP_API_BASE_URL` | `https://api.stepfun.com/step_plan/v1` | StepFun API 地址 |
| `FLASK_DEBUG` | `false` | Flask 调试模式 |
| `FLASK_HOST` | `0.0.0.0` | 服务绑定地址 |
| `FLASK_PORT` | `5000` | 服务端口 |

> `.env` 文件仅在开发时用于 `generate_templates.py` 脚本（批量生成模板示例图）。

---

## 📁 项目结构

```
├── app.py                      # Flask 入口
├── config.py                   # 配置（Settings dataclass，可通过环境变量覆盖）
├── errors.py                   # 统一错误处理（AppError 层级）
├── requirements.txt            # Python 依赖（4 个包）
├── generate_templates.py       # 开发脚本：批量生成模板示例图
│
├── routes/
│   └── api.py                  # API 路由（7 个端点，纯代理层）
│
├── services/
│   ├── stepfun_client.py       # StepFun API 客户端（OpenAI SDK + httpx）
│   ├── image_service.py        # 图片生成/编辑逻辑
│   ├── prompt_service.py       # 提示词优化 + 类目/模板管理
│   └── file_service.py         # MIME 推断 + 图片列表
│
├── utils/
│   └── validators.py           # 输入校验
│
├── static/
│   ├── manifest.json           # PWA 配置
│   ├── sw.js                   # Service Worker
│   ├── icons/                  # SVG 图标
│   ├── templates/              # 52 张模板示例图 + manifest.json
│   ├── css/
│   │   └── style.css           # 完整样式（2400+ 行）
│   └── js/
│       ├── api.js              # Fetch 封装，自动注入认证头
│       ├── main.js             # 入口文件
│       ├── core/               # 核心模块（state, db, modal, util）
│       └── features/           # 20 个功能模块
│
├── templates/
│   └── index.html              # 单页应用 HTML
│
└── docs/
    └── PROJECT_SUMMARY.md      # 内部项目文档
```

---

## 🔑 API 端点

后端是纯代理层，不存储任何用户数据。所有请求通过用户自己的 API Key 转发到 StepFun。

| 路由 | 方法 | 需要 Key | 说明 |
|------|------|----------|------|
| `/api/enhance-prompt` | POST | ✅ | AI 优化提示词 |
| `/api/text2img` | POST | ✅ | 文生图，返回 `{image_base64, seed}` |
| `/api/edit` | POST | ✅ | 图片编辑，返回 `{image_base64, seed}` |
| `/api/prompt-categories` | GET | ❌ | 类目 + 模板列表 |
| `/api/images` | GET | ❌ | 本地已生成图片列表，支持 `?limit=30&offset=0&prefix=` |
| `/api/images/<filename>` | GET | ❌ | 图片文件访问 |
| `/api/account` | GET | ✅ | StepFun 账户余额 |

认证通过自定义 Header 传递：`X-API-Key` 和 `X-Base-URL`。

**错误响应**会包含上游 HTTP 状态码：
```json
{
  "error": "请求失败",
  "code": "upstream_api_error",
  "upstream_status": 429
}
```

---

## 📐 技术栈

| 层 | 技术 |
|----|------|
| 后端 | Python 3.10+ / Flask 3.0+ / waitress（WSGI） |
| API 客户端 | OpenAI Python SDK / httpx |
| 前端 | 原生 ES6 模块（无框架、无打包工具） |
| 存储 | IndexedDB（历史）/ localStorage（设置） |
| 样式 | CSS Custom Properties，"Obsidian Forge" 设计系统 |
| 安装 | PWA + Service Worker |

**依赖** — 仅 4 个 Python 包：
```
Flask>=3.0
openai>=1.0
httpx>=0.27
waitress>=3.0
```

---

## ⌨️ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl/Cmd + Enter` | 生成图片 |
| `Ctrl/Cmd + E` | 优化提示词 |
| `Ctrl/Cmd + D` | 下载当前图片 |
| `Ctrl/Cmd + K` | 打开命令面板 |
| `Esc` | 关闭弹窗 / 失焦文本框 |

---

## 🛡 隐私说明

- API Key 仅存储在浏览器 `localStorage`，不会发送到除 StepFun 以外的任何服务器
- 生成的图片和历史记录存储在浏览器 IndexedDB（base64 格式）
- 后端不存储任何用户数据
- 所有 API 请求通过用户自己的 Key 直接访问 StepFun 服务

---

## 🤝 开发

欢迎贡献代码！

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'Add amazing feature'`)
4. 推送分支 (`git push origin feature/amazing-feature`)
5. 发起 Pull Request

---

## 📄 许可证

MIT
