# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

StepFun Image Studio — 基于 StepFun API 的隐私优先 AI 图像生成/编辑 Web 应用。后端为纯代理层（零用户数据存储），API Key 由用户在浏览器中输入并仅存于 `localStorage`。Flask + 原生 ES6 模块单页应用，支持 PWA。

## 常用命令

```bash
# 安装依赖（建议使用虚拟环境）
pip install -r requirements.txt

# 开发运行（Flask 内置服务器，调试模式）
python app.py
# 或通过环境变量控制
FLASK_DEBUG=1 python app.py

# 生产运行（Waitress WSGI 服务器）
waitress-serve --host=0.0.0.0 --port=5000 app:app

# 生成模板预览图（需要 .env 中配置 STEPFUN_API_KEY）
python generate_templates.py          # 仅生成缺失的
python generate_templates.py --force  # 强制重新生成全部
```

无测试套件、无 linter 配置。

## 架构

### 后端（Python/Flask）

纯代理层，不存储任何用户数据。用户认证通过自定义 HTTP 头 `X-API-Key` 和 `X-Base-URL` 传递。

```
app.py                    # 入口，注册 Blueprint + 错误处理器，服务 index.html
config.py                 # frozen dataclass Settings，环境变量覆盖
errors.py                 # AppError 异常层级（ValidationError/NotFoundError/UpstreamAPIError/PayloadTooLargeError）
routes/api.py             # 单一 Blueprint /api，7 个端点
services/
  stepfun_client.py       # OpenAI SDK 客户端池（LRU 缓存 32 个，线程安全）
  image_service.py        # text2img / edit 业务逻辑，模型和尺寸白名单校验
  prompt_service.py       # 提示词增强（step-3.7-flash）+ 10 分类 55 模板
  file_service.py         # MIME 检测 + 图片列表
utils/validators.py       # 输入校验（cfg_scale/steps/seed/model/size）
```

关键点：
- StepFun API 兼容 OpenAI SDK，故使用 `openai` 包作为客户端
- `stepfun_client.py` 中 `get_client()` 以 `api_key|base_url` 为键做 LRU 缓存，`atexit` 时清理 httpx 连接池
- `image_service.py` 中尺寸格式转换：用户端 `WxH` → API 端 `HxW`
- `prompt_service.py` 中提示词增强会截断至 512 字符

### API 端点

| 路径 | 方法 | 说明 | 需认证 |
|------|------|------|--------|
| `/api/enhance-prompt` | POST | AI 提示词优化 | ✓ |
| `/api/prompt-categories` | GET | 分类和模板列表 | ✗ |
| `/api/text2img` | POST | 文生图 | ✓ |
| `/api/edit` | POST | 图片编辑 | ✓ |
| `/api/account` | GET | 账户余额 | ✓ |
| `/api/images` | GET | 已生成图片列表 | ✗ |
| `/api/images/<filename>` | GET | 图片文件服务 | ✗ |

### 前端（原生 ES6 模块）

无框架、无打包工具，ES6 模块直接加载。

```
templates/index.html      # 单页 HTML（343 行）
static/js/
  main.js                 # 启动入口，按序初始化各模块 + 注册 Service Worker
  api.js                  # fetch 封装，自动注入 X-API-Key / X-Base-URL 头
  core/
    state.js              # 全局状态对象
    db.js                 # IndexedDB 封装（stepfun-studio v1）
    modal.js              # 模态框管理（焦点捕获、ESC 关闭）
    util.js               # DOM 构建、Toast、防抖、blob URL 生命周期管理
  features/               # 20 个功能模块（text2img/edit/task-queue/history/settings 等）
static/css/style.css      # "Obsidian Forge" 设计系统（2400+ 行）
static/sw.js              # Service Worker（静态资源 cache-first，API network-only）
```

关键点：
- `main.js` 启动顺序：theme → settings → preview → tabs → styleChips → account → gallery → taskQueue → text2img → edit → dataManager → promptLibrary → commandPalette → shortcuts
- 历史记录存 IndexedDB（keyPath `id`，索引 `created_at` 和 `mode`）
- 设置（API Key、Base URL）存 localStorage
- `util.js` 中 blob URL 有跟踪创建和释放机制，防止内存泄漏

### 设计系统

"Obsidian Forge" 主题：深蓝黑 `#08090c` + 琥珀色 `#ff7b4f` + 青色 `#4ecdc4`。字体：DM Sans（UI）+ JetBrains Mono（数值）。三栏布局（侧边栏控制 | 中央预览 | 右侧历史）。响应式断点：960px / 720px / 480px。通过 `data-theme` 属性切换深色/浅色主题。

## 配置

`config.py` 中 `Settings` 为 frozen dataclass，环境变量覆盖：

| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| `STEP_API_BASE_URL` | `https://api.stepfun.com/step_plan/v1` | StepFun API 地址 |
| `FLASK_DEBUG` | `False` | 调试模式 |
| `FLASK_HOST` | `0.0.0.0` | 监听地址 |
| `FLASK_PORT` | `5000` | 监听端口 |
| `STEPFUN_API_KEY` | 无 | 仅 `generate_templates.py` 脚本使用 |

应用无需 `.env` 文件即可运行——API Key 通过浏览器 UI 配置。
